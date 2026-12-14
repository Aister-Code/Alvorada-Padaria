import { describe, expect, it } from "vitest";
import {
  chatFileName,
  chatMediaSignature,
  validateChatMedia,
} from "./nativeMedia";
import {
  CHAT_MEDIA_MAX_BYTES,
  CHAT_VIDEO_MAX_BYTES,
  type ChatMediaKind,
} from "./nativeContracts";
const ascii = (value: string) => new TextEncoder().encode(value);
describe("DEC-338 limites e assinatura de mídia", () => {
  it.each([
    ["image/jpeg", Uint8Array.from([255, 216, 255])],
    ["image/png", Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10])],
    ["image/gif", ascii("GIF89a")],
    ["image/webp", ascii("RIFF0000WEBP")],
    ["application/pdf", ascii("%PDF-1.7")],
    ["audio/ogg", ascii("OggS")],
    ["audio/mpeg", ascii("ID3")],
    ["audio/wav", ascii("RIFF0000WAVE")],
    ["audio/x-wav", ascii("RIFF0000WAVE")],
    ["audio/mp4", ascii("0000ftyp")],
    ["video/mp4", ascii("0000ftyp")],
    ["audio/webm", Uint8Array.from([0x1a, 0x45, 0xdf, 0xa3])],
    ["video/webm", Uint8Array.from([0x1a, 0x45, 0xdf, 0xa3])],
  ])(
    "%s aceita sua assinatura e recusa HTML/SVG disfarçados",
    (mime, bytes) => {
      expect(chatMediaSignature(bytes as Uint8Array, mime as string)).toBe(
        true,
      );
      expect(
        chatMediaSignature(
          ascii("<html><svg onload='x'></svg></html>"),
          mime as string,
        ),
      ).toBe(false);
    },
  );
  it.each([
    "text/html",
    "image/svg+xml",
    "application/javascript",
    "application/octet-stream",
    "application/x-msdownload",
  ])("recusa MIME não autorizado %s", (mime) => {
    expect(() => validateChatMedia("image", mime, 100)).toThrow();
    expect(chatMediaSignature(ascii("%PDF-1.7"), mime)).toBe(false);
  });
  it.each([0, -1, 0.5, NaN, Infinity, CHAT_MEDIA_MAX_BYTES + 1])(
    "recusa tamanho de imagem inválido %s",
    (size) =>
      expect(() => validateChatMedia("image", "image/png", size)).toThrow(),
  );
  it("mantém limites distintos e áudio com MIME do gravador normalizado", () => {
    expect(validateChatMedia("video", "video/mp4", CHAT_VIDEO_MAX_BYTES)).toBe(
      "video/mp4",
    );
    expect(() =>
      validateChatMedia("video", "video/mp4", CHAT_VIDEO_MAX_BYTES + 1),
    ).toThrow();
    expect(
      validateChatMedia(
        "audio",
        "audio/webm;codecs=opus",
        CHAT_MEDIA_MAX_BYTES,
        120000,
      ),
    ).toBe("audio/webm");
    expect(() => validateChatMedia("audio", "audio/webm", 5, 120001)).toThrow();
    expect(() => validateChatMedia("image", "image/png", 5, 1000)).toThrow();
    expect(() => validateChatMedia("document", "image/png", 5)).toThrow();
  });
  it("remove caminhos e caracteres de controle do nome e recusa nomes vazios", () => {
    expect(chatFileName("C:\\pasta\\foto\r\n.png")).toBe("foto.png");
    expect(chatFileName("../../nota.pdf")).toBe("nota.pdf");
    for (const name of ["", "/", ".", "..", "\u0000"])
      expect(() => chatFileName(name)).toThrow();
  });
  it.each(["image", "audio", "video", "document"] as ChatMediaKind[])(
    "recusa MIME de outro tipo declarado %s",
    (kind) => {
      const mime = kind === "image" ? "application/pdf" : "image/jpeg";
      expect(() => validateChatMedia(kind, mime, 5)).toThrow();
    },
  );
});
