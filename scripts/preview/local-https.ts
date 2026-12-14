import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import http, { type IncomingMessage } from "node:http";
import { X509Certificate } from "node:crypto";
import { createSecureContext, type TlsOptions } from "node:tls";
import type { Plugin } from "vite";

export const localHttpsOrigin = "https://padaria.local:5173";
export const certificateDownload = "http://padaria.local:5174/certificado.cer";
export const localHttpsStateDir = path.join(
  process.env.LOCALAPPDATA ?? path.join(os.homedir(), "AppData", "Local"),
  "AlvoradaERP",
  "PreviewHttps",
);
export const localHttpsConfigPath = path.join(
  localHttpsStateDir,
  "config.json",
);
type Interfaces = ReturnType<typeof os.networkInterfaces>;
function ipv4(value: string) {
  if (!/^(0|[1-9]\d{0,2})(\.(0|[1-9]\d{0,2})){3}$/.test(value)) return null;
  const parts = value.split(".").map(Number);
  return parts.some((v) => v > 255)
    ? null
    : parts.reduce((n, v) => ((n << 8) | v) >>> 0, 0);
}
function privateIPv4(value: number) {
  return (
    value >>> 24 === 10 || value >>> 20 === 0xac1 || value >>> 16 === 0xc0a8
  );
}
export function localPeerAllowed(
  address: string | undefined,
  interfaces: Interfaces = os.networkInterfaces(),
) {
  if (!address) return false;
  if (address === "::1") return true;
  const peer = ipv4(address.replace(/^::ffff:/i, ""));
  if (peer === null) return false;
  if (peer >>> 24 === 127) return true;
  if (!privateIPv4(peer)) return false;
  return Object.values(interfaces)
    .flat()
    .some((iface) => {
      if (!iface || iface.internal || iface.family !== "IPv4") return false;
      const local = ipv4(iface.address),
        mask = ipv4(iface.netmask);
      if (local === null || mask === null || !mask || !privateIPv4(local))
        return false;
      const inverse = ~mask >>> 0;
      return (
        (inverse & (inverse + 1)) === 0 && (local & mask) === (peer & mask)
      );
    });
}
export function localRequestAllowed(
  request: IncomingMessage,
  port: number,
  interfaces?: Interfaces,
) {
  const host = request.headers.host?.toLowerCase();
  const authority = request.headers[":authority"];
  if (authority !== undefined) {
    if (request.httpVersionMajor !== 2 || typeof authority !== "string")
      return false;
    if (host !== undefined && host !== authority.toLowerCase()) return false;
  }
  // HTTP/2 browsers send :authority instead of the HTTP/1.1 Host header.
  const destination =
    typeof authority === "string" ? authority.toLowerCase() : host;
  return (
    localPeerAllowed(request.socket.remoteAddress, interfaces) &&
    [
      `padaria.local:${port}`,
      `localhost:${port}`,
      `127.0.0.1:${port}`,
      `[::1]:${port}`,
    ].includes(destination ?? "") &&
    (!request.headers.origin || request.headers.origin === localHttpsOrigin)
  );
}
export type LocalHttps = {
  options: TlsOptions;
  publicCertificate: Buffer;
  fingerprint: string;
};
/** Read only private local configuration; never place key material in VITE_ variables. */
export function readLocalHttps(
  stateDir = localHttpsStateDir,
): LocalHttps | null {
  const file = path.join(stateDir, "config.json");
  if (!fs.existsSync(file)) {
    if (fs.existsSync(path.join(stateDir, "server-key.pem")))
      throw new Error(
        "Configuração de HTTPS local ausente. Execute a configuração local.",
      );
    return null;
  }
  const config = JSON.parse(fs.readFileSync(file, "utf8"));
  if (
    config.decision !== "DEC-CATALOGO-404" ||
    config.schemaVersion !== 1 ||
    config.hostname !== "padaria.local" ||
    config.httpsPort !== 5173 ||
    config.certificatePort !== 5174 ||
    typeof config.enabled !== "boolean"
  )
    throw new Error("Configuração de HTTPS local inválida.");
  if (!config.enabled) return null;
  const key = fs.readFileSync(path.join(stateDir, "server-key.pem"));
  const cert = fs.readFileSync(path.join(stateDir, "server-cert.pem"));
  const publicCertificate = fs.readFileSync(
    path.join(stateDir, "Alvorada-ERP-CA-local.cer"),
  );
  const root = new X509Certificate(publicCertificate),
    leaf = new X509Certificate(cert);
  const normalized = (value: string) => value.replaceAll(":", "").toUpperCase();
  if (
    !root.ca ||
    !root.verify(root.publicKey) ||
    !leaf.checkIssued(root) ||
    !leaf.verify(root.publicKey) ||
    leaf.ca ||
    leaf.subjectAltName !== "DNS:padaria.local" ||
    !leaf.checkHost("padaria.local") ||
    [root, leaf].some(
      (value) =>
        Date.parse(value.validFrom) > Date.now() ||
        Date.parse(value.validTo) <= Date.now(),
    ) ||
    normalized(root.fingerprint) !== config.caThumbprint ||
    normalized(leaf.fingerprint) !== config.serverThumbprint ||
    root.fingerprint256 !== config.fingerprint
  )
    throw new Error(
      "Certificado de HTTPS local inválido ou expirado. Execute a configuração local.",
    );
  const options: TlsOptions = { key, cert, minVersion: "TLSv1.2" };
  createSecureContext(options); // Reject a key/certificate mismatch before starting.
  return { options, publicCertificate, fingerprint: root.fingerprint256 };
}
export function createCertificateBootstrap(
  config: Pick<LocalHttps, "publicCertificate" | "fingerprint">,
  port = 5174,
  interfaces?: Interfaces,
) {
  return http.createServer((request, response) => {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    if (!localRequestAllowed(request, port, interfaces)) {
      response.writeHead(403);
      response.end();
      return;
    }
    if (!["GET", "HEAD"].includes(request.method ?? "")) {
      response.writeHead(405, { Allow: "GET, HEAD" });
      response.end();
      return;
    }
    if (request.url === "/certificado.cer") {
      response.writeHead(200, {
        "Content-Type": "application/x-x509-ca-cert",
        "Content-Disposition":
          'attachment; filename="Alvorada-ERP-CA-local.cer"',
        "Content-Length": config.publicCertificate.length,
      });
      response.end(
        request.method === "HEAD" ? undefined : config.publicCertificate,
      );
      return;
    }
    if (request.url === "/" || request.url === "/instrucoes") {
      response.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
      response.end(
        request.method === "HEAD"
          ? undefined
          : `Alvorada ERP — HTTPS do preview local\n\nBaixe somente o certificado público:\n${certificateDownload}\n\nAndroid: Configurações > pesquise Instalar certificado > Certificado CA. Selecione Alvorada-ERP-CA-local.cer na pasta Downloads. O menu pode estar em Segurança e privacidade ou Senhas e segurança.\n\nEm seguida, abra ${localHttpsOrigin} e faça login. Ao tocar em Gravar áudio, permita o microfone para este site.\n\nSHA-256 da CA:\n${config.fingerprint}\n\nInstale apenas esta CA nos aparelhos de teste. Nenhuma chave privada é compartilhada. Comunicação externa em espera.\n`,
      );
      return;
    }
    response.writeHead(404);
    response.end();
  });
}
/** HTTPS stays attached to the existing preview lifecycle, including configuration reloads. */
export function localHttpsPlugin(config: LocalHttps | null): Plugin {
  return {
    name: "alvorada-local-https",
    async configureServer(server) {
      const reload = (changed: string) => {
        if (
          path.resolve(changed).toLowerCase() ===
          localHttpsConfigPath.toLowerCase()
        )
          void server
            .restart()
            .catch(() =>
              server.config.logger.error("Falha ao reiniciar HTTPS local."),
            );
      };
      server.watcher.add(localHttpsConfigPath);
      server.watcher.on("change", reload);
      server.httpServer?.once("close", () =>
        server.watcher.off("change", reload),
      );
      if (!config || !server.httpServer) return;
      server.httpServer.prependListener("connection", (socket) => {
        if (!localPeerAllowed(socket.remoteAddress)) socket.destroy();
      });
      server.httpServer.prependListener("upgrade", (request, socket) => {
        if (!localRequestAllowed(request, 5173)) socket.destroy();
      });
      server.middlewares.use((request, response, next) => {
        if (localRequestAllowed(request, 5173)) next();
        else {
          response.writeHead(403);
          response.end();
        }
      });
      const bootstrap = createCertificateBootstrap(config);
      await new Promise<void>((resolve, reject) => {
        bootstrap.once("error", reject);
        bootstrap.listen(5174, "0.0.0.0", () => {
          bootstrap.off("error", reject);
          resolve();
        });
      });
      server.httpServer.once("close", () => {
        bootstrap.closeAllConnections();
        bootstrap.close();
      });
      server.config.logger.info(
        `HTTPS local: ${localHttpsOrigin}\nCertificado público: ${certificateDownload}`,
      );
    },
  };
}
