// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChatMedia } from "./ChatMedia";
const transport = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock("./api", async (original) => ({
  ...(await original<typeof import("./api")>()),
  fetchChatMedia: transport.read,
}));
const scope = { audience: "customer" as const, credential: "c".repeat(64) };
beforeEach(() => {
  vi.clearAllMocks();
  transport.read.mockResolvedValue(new Blob(["audio"], { type: "audio/webm" }));
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: vi.fn(() => "blob:private-object"),
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: vi.fn(),
  });
});
afterEach(cleanup);
describe("DEC-338 — prévias e reprodução reais", () => {
  it("gravação local tem controles reais, sem autoplay e sem leitura pública", async () => {
    const result = render(
      <ChatMedia
        file={new File(["audio"], "voz.webm", { type: "audio/webm" })}
      />,
    );
    await waitFor(() =>
      expect(
        result.container.querySelector("audio")?.hasAttribute("controls"),
      ).toBe(true),
    );
    expect(
      result.container.querySelector("audio")?.hasAttribute("autoplay"),
    ).toBe(false);
    expect(transport.read).not.toHaveBeenCalled();
    result.unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:private-object");
  });
  it("mídia enviada obtém blob com autorização e revoga ao trocar o escopo", async () => {
    const attachment = {
      attachmentId: "media" as never,
      kind: "video" as const,
      fileName: "video.mp4",
      contentType: "video/mp4",
      size: 8,
    };
    const result = render(<ChatMedia scope={scope} attachment={attachment} />);
    await waitFor(() =>
      expect(
        result.container.querySelector("video")?.hasAttribute("controls"),
      ).toBe(true),
    );
    expect(transport.read).toHaveBeenCalledWith(
      scope,
      "media",
      expect.any(AbortSignal),
    );
    result.unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:private-object");
  });
  it("PDF possui download e não é executado em iframe", async () => {
    const result = render(
      <ChatMedia
        file={new File(["%PDF-1.7"], "pedido.pdf", { type: "application/pdf" })}
      />,
    );
    expect(
      await screen.findByRole("link", { name: "Baixar pedido.pdf" }),
    ).toBeTruthy();
    expect(result.container.querySelector("iframe, embed, object")).toBeNull();
  });
  it("negação do backend mostra erro, sem URL de arquivo", async () => {
    transport.read.mockRejectedValue(new Error("denied"));
    render(
      <ChatMedia
        scope={scope}
        attachment={{
          attachmentId: "private" as never,
          kind: "image",
          fileName: "private.png",
          contentType: "image/png",
          size: 8,
        }}
      />,
    );
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
