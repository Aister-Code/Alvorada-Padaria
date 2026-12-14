// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { validateChatMedia } from "@/convex/chat/nativeMedia";
import {
  reasonFileKind,
  uploadReasonMedia,
  type ReasonMediaScope,
  type ReasonAttachmentId,
} from "./reasonMediaApi";
vi.mock("../chat/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../chat/api")>();
  return {
    ...actual,
    chatMediaEndpoint: () => "https://padaria.local:5173/__chat_media",
  };
});
const scope = {
  credential: "a".repeat(64),
  unit: "matriz",
  mode: "delivery",
  purpose: "dispatch_issue",
  order: { kind: "presencial", pedidoId: "order" },
} as ReasonMediaScope;
async function bytes(blob: Blob) {
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}
afterEach(() => vi.unstubAllGlobals());
describe("DEC411: metadados do upload compatíveis com validador real", () => {
  it.each(["video/webm", "video/mp4", "image/jpeg", "audio/webm"] as const)(
    "envia %s com duração somente quando aceita pelo servidor",
    async (type) => {
      const file = new File(
        ["conteudo"],
        type.startsWith("image")
          ? "foto.jpg"
          : type === "video/mp4"
            ? "gravacao.mp4"
            : "gravacao.webm",
        { type },
      );
      const draft = {
        key: "draft",
        file,
        durationMs: type.startsWith("audio") ? 120_000 : 60_000,
      };
      const kind = reasonFileKind(file);
      const duration = kind === "audio" ? draft.durationMs : undefined;
      const fetch = vi.fn(async (_url: string, options: RequestInit) => {
        const payload = await bytes(options.body as Blob);
        const view = new DataView(payload);
        const length = view.getUint32(0, false);
        const metadata = JSON.parse(
          new TextDecoder().decode(new Uint8Array(payload, 4, length)),
        ) as {
          scope: ReasonMediaScope;
          attachmentId: string;
          operationId: string;
          contentType: string;
          durationMs?: number;
        };
        expect(metadata.durationMs).toBe(duration);
        expect(metadata.scope).toEqual(scope);
        expect(metadata.attachmentId).toBe("attachment");
        expect(metadata.operationId).toBe("b".repeat(64));
        expect(
          validateChatMedia(
            kind,
            metadata.contentType,
            payload.byteLength - 4 - length,
            metadata.durationMs,
          ),
        ).toBe(type);
        expect(
          new TextDecoder().decode(new Uint8Array(payload, 4 + length)),
        ).toBe("conteudo");
        return {
          ok: true,
          json: async () => ({
            attachmentId: "attachment",
            kind,
            contentType: type,
            size: file.size,
          }),
        };
      });
      vi.stubGlobal("fetch", fetch);
      await expect(
        uploadReasonMedia(
          scope,
          "attachment" as ReasonAttachmentId,
          draft,
          "b".repeat(64),
        ),
      ).resolves.toMatchObject({ attachmentId: "attachment", kind });
      expect(fetch).toHaveBeenCalledOnce();
      expect(draft.durationMs).toBe(
        type.startsWith("audio") ? 120_000 : 60_000,
      );
    },
  );
  it("mantém a rejeição de duração em vídeo no servidor", () => {
    expect(() =>
      validateChatMedia("video", "video/webm", 100, 60_000),
    ).toThrow();
    expect(validateChatMedia("video", "video/webm", 100)).toBe("video/webm");
  });
  it("mantém erros de transporte como falha e não confirma anexo", async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: false, status: 503 });
    vi.stubGlobal("fetch", fetch);
    await expect(
      uploadReasonMedia(
        scope,
        "attachment" as ReasonAttachmentId,
        {
          key: "draft",
          file: new File(["video"], "video.webm", { type: "video/webm" }),
          durationMs: 60_000,
        },
        "b".repeat(64),
      ),
    ).rejects.toThrow("Não foi possível anexar");
  });
});
