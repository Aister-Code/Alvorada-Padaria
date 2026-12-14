// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  chatFileKind,
  chatMediaEndpoint,
  fetchChatMedia,
  uploadChatMedia,
} from "./api";
const scope = { audience: "customer" as const, credential: "c".repeat(64) };
beforeEach(() => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("VITE_CONVEX_URL", "http://127.0.0.1:3210");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
describe("DEC-338 — mídia privada do chat", () => {
  it("mantém mobile no proxy da página e cloud no site HTTP sem credencial na URL", () => {
    expect(
      chatMediaEndpoint(
        "http://127.0.0.1:3210",
        true,
        "http://192.168.1.86:5173",
      ),
    ).toBe("http://192.168.1.86:5173/__chat_media");
    expect(
      chatMediaEndpoint("https://erp-example.convex.cloud?token=never", false),
    ).toBe("https://erp-example.convex.site/chat/media");
    expect(() =>
      chatMediaEndpoint(
        "https://user:password@erp-example.convex.cloud",
        false,
      ),
    ).toThrow();
    expect(() =>
      chatMediaEndpoint("https://other.example/path", false),
    ).toThrow();
  });
  it("valida MIME real e limites antes de reservar, sem aceitar HTML/SVG por extensão", () => {
    expect(chatFileKind({ type: "audio/webm;codecs=opus", size: 100 })).toBe(
      "audio",
    );
    expect(chatFileKind({ type: "video/mp4", size: 25 * 1024 * 1024 })).toBe(
      "video",
    );
    expect(() => chatFileKind({ type: "image/svg+xml", size: 100 })).toThrow();
    expect(() => chatFileKind({ type: "text/html", size: 100 })).toThrow();
    expect(() =>
      chatFileKind({ type: "image/png", size: 10 * 1024 * 1024 + 1 }),
    ).toThrow();
    expect(() =>
      chatFileKind({ type: "video/mp4", size: 25 * 1024 * 1024 + 1 }),
    ).toThrow();
    expect(() => chatFileKind({ type: "application/pdf", size: 0 })).toThrow();
  });
  it("leitura autenticada é POST e nunca recebe getUrl público", async () => {
    const blob = new Blob(["private"], { type: "audio/webm" });
    const read = vi
      .fn()
      .mockResolvedValue({ ok: true, blob: vi.fn().mockResolvedValue(blob) });
    vi.stubGlobal("fetch", read);
    expect(await fetchChatMedia(scope, "attachment" as never)).toBe(blob);
    const [url, request] = read.mock.calls[0];
    expect(url).not.toContain(scope.credential);
    expect(request.method).toBe("POST");
    expect(JSON.parse(request.body)).toEqual({
      scope,
      attachmentId: "attachment",
    });
    expect(request.cache).toBe("no-store");
  });
  it("upload transporta credencial no envelope privado e não envia mensagem", async () => {
    const request = vi
      .fn()
      .mockResolvedValue({
        ok: true,
        json: vi.fn().mockResolvedValue({ attachmentId: "attachment" }),
      });
    vi.stubGlobal("fetch", request);
    const file = new File(["%PDF-1.7"], "pedido.pdf", {
      type: "application/pdf",
    });
    await uploadChatMedia(scope, "attachment" as never, file, "a".repeat(64));
    const [url, options] = request.mock.calls[0];
    expect(url).not.toContain(scope.credential);
    expect(options.body).toBeInstanceOf(Blob);
    expect(options.headers["Content-Type"]).toBe(
      "application/x-alvorada-chat-upload",
    );
    const bytes = await options.body.arrayBuffer();
    const length = new DataView(bytes).getUint32(0, false);
    const metadata = JSON.parse(
      new TextDecoder().decode(bytes.slice(4, 4 + length)),
    );
    expect(metadata.scope).toEqual(scope);
    expect(metadata.operationId).toBe("a".repeat(64));
    expect(metadata.attachmentId).toBe("attachment");
    expect(new TextDecoder().decode(bytes.slice(4 + length))).toBe("%PDF-1.7");
  });
  it("resposta sem autorização não vira arquivo disponível", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    await expect(fetchChatMedia(scope, "private" as never)).rejects.toThrow(
      "acesso",
    );
  });
});
