// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChatMedia } from "./ChatMedia";
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    open,
    title,
    onClose,
    children,
  }: {
    open: boolean;
    title: string;
    onClose: () => void;
    children: React.ReactNode;
  }) =>
    open ? (
      <div role="dialog" aria-label={title}>
        {children}
        <button onClick={onClose}>Fechar prévia</button>
      </div>
    ) : null,
}));
beforeEach(() => {
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: vi.fn(() => "blob:private"),
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: vi.fn(),
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.documentElement.classList.remove("dark");
});
describe("DEC406: apresentação compacta compartilhada", () => {
  it("obtém duração de WebM sem duração finita a partir do buffer local", async () => {
    const { container } = render(
      <ChatMedia
        file={new File(["audio"], "voz.webm", { type: "audio/webm" })}
        compact={{ title: "Áudio" }}
      />,
    );
    await screen.findByRole("button", { name: "Reproduzir áudio" });
    const audio = container.querySelector("audio")!;
    Object.defineProperty(audio, "duration", {
      configurable: true,
      value: Infinity,
    });
    Object.defineProperty(audio, "buffered", {
      configurable: true,
      value: { length: 1, end: () => 6 },
    });
    fireEvent.progress(audio);
    expect(screen.getByRole("slider").getAttribute("max")).toBe("6");
    expect(screen.getByText("0:00 / 0:06")).toBeTruthy();
  });
  it.each([false, true])(
    "reproduz, pausa, busca e baixa sem repetir nome técnico, noite=%s",
    async (night) => {
      document.documentElement.classList.toggle("dark", night);
      const play = vi
        .spyOn(HTMLMediaElement.prototype, "play")
        .mockResolvedValue();
      const pause = vi
        .spyOn(HTMLMediaElement.prototype, "pause")
        .mockImplementation(() => {});
      const { container, unmount } = render(
        <ChatMedia
          file={
            new File(["audio"], "pedido-123_cliente_audio.webm", {
              type: "audio/webm",
            })
          }
          compact={{ title: "Áudio · Pedido 123 · Maria", durationMs: 3000 }}
        />,
      );
      await screen.findByRole("button", { name: "Reproduzir áudio" });
      const audio = container.querySelector("audio")!;
      expect(audio.autoplay).toBe(false);
      expect(screen.queryByText("pedido-123_cliente_audio.webm")).toBeNull();
      expect(screen.getAllByText("Áudio · Pedido 123 · Maria")).toHaveLength(1);
      fireEvent.click(screen.getByRole("button", { name: "Reproduzir áudio" }));
      await waitFor(() => expect(play).toHaveBeenCalledOnce());
      fireEvent.play(audio);
      fireEvent.click(screen.getByRole("button", { name: "Pausar áudio" }));
      expect(pause).toHaveBeenCalledOnce();
      fireEvent.change(screen.getByRole("slider"), { target: { value: "2" } });
      expect(audio.currentTime).toBe(2);
      fireEvent.keyDown(screen.getByRole("button", { name: /^Opções/ }), {
        key: "Enter",
      });
      const download = await screen.findByRole("menuitem", { name: /^Baixar/ });
      expect(download.getAttribute("download")).toBe(
        "pedido-123_cliente_audio.webm",
      );
      expect(download.getAttribute("href")).toBe("blob:private");
      unmount();
      expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:private");
    },
  );
  it.each(["image/png", "video/mp4"])(
    "abre miniatura %s e fecha a reprodução",
    async (type) => {
      render(
        <ChatMedia
          file={new File(["midia"], "anexo", { type })}
          compact={{ title: "Pedido 123 · Maria" }}
        />,
      );
      fireEvent.click(
        await screen.findByRole("button", { name: "Abrir Pedido 123 · Maria" }),
      );
      expect(screen.getByRole("dialog")).toBeTruthy();
      if (type.startsWith("video"))
        expect(
          screen.getByRole("dialog").querySelector("video")?.controls,
        ).toBe(true);
      fireEvent.click(screen.getByRole("button", { name: "Fechar prévia" }));
      expect(screen.queryByRole("dialog")).toBeNull();
    },
  );
  it("remove pelo menu e bloqueia ações durante envio/gravação", async () => {
    const remove = vi.fn();
    const file = new File(["audio"], "voz.webm", { type: "audio/webm" });
    const { rerender } = render(
      <ChatMedia file={file} compact={{ title: "Áudio", onRemove: remove }} />,
    );
    const options = await screen.findByRole("button", {
      name: "Opções de Áudio",
    });
    fireEvent.keyDown(options, { key: "Enter" });
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "Remover voz.webm" }),
    );
    expect(remove).toHaveBeenCalledOnce();
    rerender(
      <ChatMedia
        file={file}
        compact={{ title: "Áudio", onRemove: remove, disabled: true }}
      />,
    );
    expect(
      (
        screen.getByRole("button", {
          name: "Opções de Áudio",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });
});
