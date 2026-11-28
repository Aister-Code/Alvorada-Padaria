import { afterEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import http, { type IncomingMessage } from "node:http";
import http2 from "node:http2";
import {
  localPeerAllowed,
  localRequestAllowed,
  readLocalHttps,
  createCertificateBootstrap,
} from "./local-https";

const interfaces: ReturnType<typeof os.networkInterfaces> = {
  wifi: [
    {
      address: "192.168.1.136",
      netmask: "255.255.255.0",
      family: "IPv4",
      internal: false,
      mac: "00:00:00:00:00:00",
      cidr: "192.168.1.136/24",
    },
  ],
};
const directories: string[] = [];
function temporary() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "alvorada-https-test-"));
  directories.push(dir);
  return dir;
}
afterEach(() => {
  for (const directory of directories.splice(0)) {
    const resolved = path.resolve(directory);
    if (
      path.dirname(resolved) !== path.resolve(os.tmpdir()) ||
      !path.basename(resolved).startsWith("alvorada-https-test-")
    )
      throw Error("Unexpected test path");
    fs.rmSync(resolved, { recursive: true, force: true });
  }
});
describe("DEC404: HTTPS limitado à rede local", () => {
  it.each([
    "127.0.0.1",
    "::1",
    "::ffff:127.0.0.1",
    "192.168.1.45",
    "::ffff:192.168.1.45",
  ])("aceita par local %s", (address) =>
    expect(localPeerAllowed(address, interfaces)).toBe(true),
  );
  it.each([
    undefined,
    "192.168.2.45",
    "10.0.0.3",
    "8.8.8.8",
    "2001:db8::1",
    "192.168.1.999",
    "192.168.01.45",
  ])("recusa par fora do enlace %s", (address) =>
    expect(localPeerAllowed(address, interfaces)).toBe(false),
  );
  it("acompanha nova sub-rede e ignora interface pública ou máscara irrestrita", () => {
    const moved = {
      wifi: interfaces.wifi!.map((i) => ({
        ...i,
        address: "10.20.30.4",
        netmask: "255.255.255.0",
      })),
    };
    expect(localPeerAllowed("10.20.30.6", moved)).toBe(true);
    expect(localPeerAllowed("192.168.1.45", moved)).toBe(false);
    expect(
      localPeerAllowed("10.20.30.6", {
        wifi: moved.wifi.map((i) => ({ ...i, netmask: "0.0.0.0" })),
      }),
    ).toBe(false);
    expect(
      localPeerAllowed("8.8.8.8", {
        wifi: moved.wifi.map((i) => ({ ...i, address: "8.8.8.7" })),
      }),
    ).toBe(false);
  });
  it("valida Host e Origin também para upgrade sem afrouxar nomes ou portas", () => {
    const request = (host: string, origin?: string, address = "192.168.1.45") =>
      ({
        headers: { host, origin },
        socket: { remoteAddress: address },
      }) as IncomingMessage;
    expect(
      localRequestAllowed(
        request("padaria.local:5173", "https://padaria.local:5173"),
        5173,
        interfaces,
      ),
    ).toBe(true);
    for (const host of [
      "externo.com:5173",
      "padaria.local.externo.com:5173",
      "padaria.local:5174",
    ])
      expect(localRequestAllowed(request(host), 5173, interfaces)).toBe(false);
    expect(
      localRequestAllowed(
        request("padaria.local:5173", "https://externo.com"),
        5173,
        interfaces,
      ),
    ).toBe(false);
    expect(
      localRequestAllowed(
        request("padaria.local:5173", undefined, "192.168.2.45"),
        5173,
        interfaces,
      ),
    ).toBe(false);
  });
  it("valida :authority no HTTP/2 sem aceitar nomes, portas, origens ou Host conflitantes", () => {
    const request = (
      headers: IncomingMessage["headers"],
      httpVersionMajor = 2,
      address = "192.168.1.45",
    ) =>
      ({
        headers,
        httpVersionMajor,
        socket: { remoteAddress: address },
      }) as IncomingMessage;
    const allowed = { ":authority": "padaria.local:5173" };
    expect(localRequestAllowed(request(allowed), 5173, interfaces)).toBe(true);
    expect(
      localRequestAllowed(
        request({ ...allowed, host: "PADARIA.LOCAL:5173" }),
        5173,
        interfaces,
      ),
    ).toBe(true);
    for (const headers of [
      { ":authority": "externo.com:5173" },
      { ":authority": "padaria.local.externo.com:5173" },
      { ":authority": "padaria.local:5174" },
      { ":authority": ["padaria.local:5173", "externo.com:5173"] },
      { ...allowed, host: "externo.com:5173" },
      { ":authority": "externo.com:5173", host: "padaria.local:5173" },
      { ...allowed, origin: "https://externo.com" },
    ])
      expect(localRequestAllowed(request(headers), 5173, interfaces)).toBe(
        false,
      );
    expect(localRequestAllowed(request(allowed, 1), 5173, interfaces)).toBe(
      false,
    );
    expect(
      localRequestAllowed(
        request(allowed, 2, "192.168.2.45"),
        5173,
        interfaces,
      ),
    ).toBe(false);
  });
  it("aceita uma requisição HTTP/2 real sem Host e mantém os bloqueios", async () => {
    const server = http2.createServer((request, response) => {
      response.writeHead(
        localRequestAllowed(request as unknown as IncomingMessage, 5173)
          ? 200
          : 403,
      );
      response.end();
    });
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const address = server.address();
    if (!address || typeof address === "string")
      throw Error("Missing test server");
    const query = (headers: http2.OutgoingHttpHeaders = {}) =>
      new Promise<number>((resolve, reject) => {
        const client = http2.connect(`http://127.0.0.1:${address.port}`);
        client.on("error", reject);
        client.setTimeout(5000, () => {
          client.destroy();
          reject(Error("HTTP/2 test timed out"));
        });
        const request = client.request({
          ":path": "/",
          ":authority": "padaria.local:5173",
          ...headers,
        });
        let status = 0;
        request.on("response", (response) => {
          status = Number(response[":status"]);
        });
        request.on("error", (error) => {
          client.destroy();
          reject(error);
        });
        request.resume();
        request.on("end", () => client.close(() => resolve(status)));
        request.end();
      });
    try {
      expect(await query()).toBe(200);
      expect(await query({ origin: "https://padaria.local:5173" })).toBe(200);
      expect(await query({ ":authority": "externo.com:5173" })).toBe(403);
      expect(await query({ ":authority": "padaria.local:5174" })).toBe(403);
      expect(await query({ host: "externo.com:5173" })).toBe(403);
      expect(await query({ origin: "https://externo.com" })).toBe(403);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
  it("configuração ausente/desabilitada preserva HTTP; habilitada inválida falha sem fallback", () => {
    const dir = temporary(),
      file = path.join(dir, "config.json");
    expect(readLocalHttps(dir)).toBeNull();
    const config = {
      schemaVersion: 1,
      decision: "DEC-CATALOGO-404",
      hostname: "padaria.local",
      httpsPort: 5173,
      certificatePort: 5174,
      enabled: false,
    };
    fs.writeFileSync(file, JSON.stringify(config));
    expect(readLocalHttps(dir)).toBeNull();
    fs.writeFileSync(file, JSON.stringify({ ...config, enabled: true }));
    expect(() => readLocalHttps(dir)).toThrow();
    fs.writeFileSync(
      file,
      JSON.stringify({ ...config, hostname: "externo.com" }),
    );
    expect(() => readLocalHttps(dir)).toThrow("inválida");
    fs.writeFileSync(file, "not-json");
    expect(() => readLocalHttps(dir)).toThrow();
    fs.unlinkSync(file);
    fs.writeFileSync(path.join(dir, "server-key.pem"), "fixture, not a key");
    expect(() => readLocalHttps(dir)).toThrow("ausente");
  });
  it("bootstrap entrega só CA pública, bloqueia chaves/origem/método e encerra sem manter porta", async () => {
    const bytes = Buffer.from("public DER fixture"),
      server = createCertificateBootstrap({
        publicCertificate: bytes,
        fingerprint: "PUBLIC-FINGERPRINT",
      });
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const address = server.address();
    if (!address || typeof address === "string")
      throw Error("Missing test server");
    const query = (
      url: string,
      headers: Record<string, string> = {},
      method = "GET",
    ) =>
      new Promise<{
        status: number;
        body: Buffer;
        headers: http.IncomingHttpHeaders;
      }>((resolve, reject) => {
        const request = http.request(
          {
            hostname: "127.0.0.1",
            port: address.port,
            path: url,
            method,
            headers: { Host: "padaria.local:5174", ...headers },
          },
          (response) => {
            const chunks: Buffer[] = [];
            response.on("data", (chunk) => chunks.push(chunk));
            response.on("end", () =>
              resolve({
                status: response.statusCode!,
                body: Buffer.concat(chunks),
                headers: response.headers,
              }),
            );
          },
        );
        request.on("error", reject);
        request.end();
      });
    try {
      const certificate = await query("/certificado.cer");
      expect(certificate.status).toBe(200);
      expect(certificate.body.equals(bytes)).toBe(true);
      expect(certificate.headers["content-type"]).toBe(
        "application/x-x509-ca-cert",
      );
      expect((await query("/certificado.cer", {}, "HEAD")).body.length).toBe(0);
      expect((await query("/instrucoes")).body.toString()).toContain(
        "PUBLIC-FINGERPRINT",
      );
      for (const url of [
        "/server-key.pem",
        "/root-ca-key.pem",
        "/config.json",
        "/../server-key.pem",
        "/certificado.cer?file=server-key.pem",
        "/@fs/C:/private",
      ])
        expect((await query(url)).status).toBe(404);
      expect(
        (await query("/certificado.cer", { Origin: "https://externo.com" }))
          .status,
      ).toBe(403);
      expect(
        (await query("/certificado.cer", { Host: "externo.com:5174" })).status,
      ).toBe(403);
      expect((await query("/certificado.cer", {}, "POST")).status).toBe(405);
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    expect(server.listening).toBe(false);
  });
});
