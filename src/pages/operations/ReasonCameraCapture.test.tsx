// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useState, type ReactNode } from "react";
import { getFunctionName } from "convex/server";
import { ReasonMediaComposer } from "./ReasonMedia";
import { useReasonMedia } from "./useReasonMedia";
const requests = vi.hoisted(() => ({
  write: vi.fn(),
  fetch: vi.fn(),
  sequence: 0,
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      requests.write(getFunctionName(ref), args),
  }),
  clientRequestId: () => String(++requests.sequence).padStart(64, "0"),
}));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    title,
    children,
    footer,
    onClose,
  }: {
    title: string;
    children: ReactNode;
    footer: ReactNode;
    onClose: () => void;
  }) => (
    <div role="dialog" aria-label={title}>
      <button aria-label="Fechar câmera" onClick={onClose}>
        ×
      </button>
      {children}
      {footer}
    </div>
  ),
}));
vi.mock("../chat/ChatMedia", () => ({
  ChatMedia: ({ file }: { file: File }) => <p>Prévia: {file.name}</p>,
}));
const getUserMedia = vi.fn(),
  stopTrack = vi.fn();
const captured = {
  getTracks: () => [{ stop: stopTrack }],
} as unknown as MediaStream;
let devices: PropertyDescriptor | undefined;
class Recorder {
  static isTypeSupported(type: string) {
    return type === "video/mp4";
  }
  state = "inactive";
  mimeType = "video/mp4";
  onstop: (() => void) | null = null;
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onerror: (() => void) | null = null;
  start() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({
      data: new Blob(["clip"], { type: this.mimeType }),
    });
    this.onstop?.();
  }
}
function Example({ solution = false }: { solution?: boolean }) {
  const purpose = solution ? "dispatch_solution" : "dispatch_issue";
  const media = useReasonMedia(
    {
      credential: "a".repeat(64),
      unit: "matriz",
      mode: "atendimento",
      purpose,
      order: { kind: "presencial", pedidoId: "order" as never },
    },
    { number: "#1234", customer: "Maria Silva", purpose },
  );
  const [note, setNote] = useState("");
  return (
    <>
      <textarea
        aria-label={solution ? "Solução" : "Problema"}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <ReasonMediaComposer
        compact
        files={media.drafts}
        onChange={media.changeDrafts}
        onRecordingChange={media.setRecording}
      />
      <button
        disabled={!media.validReason(note)}
        onClick={() => void media.upload()}
      >
        Salvar
      </button>
    </>
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  requests.sequence = 0;
  requests.write.mockResolvedValue({ attachmentId: "evidence" });
  requests.fetch.mockResolvedValue({
    ok: true,
    json: async () => ({ attachmentId: "evidence" }),
  });
  vi.stubGlobal("fetch", requests.fetch);
  vi.stubGlobal("isSecureContext", true);
  vi.stubGlobal("MediaRecorder", Recorder);
  devices = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia },
  });
  getUserMedia.mockResolvedValue(captured);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  vi.spyOn(HTMLVideoElement.prototype, "videoWidth", "get").mockReturnValue(
    1280,
  );
  vi.spyOn(HTMLVideoElement.prototype, "videoHeight", "get").mockReturnValue(
    720,
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage: vi.fn(),
  } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((cb) =>
    cb(new Blob(["photo"], { type: "image/jpeg" })),
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove("dark");
  if (devices) Object.defineProperty(navigator, "mediaDevices", devices);
  else Reflect.deleteProperty(navigator, "mediaDevices");
});
async function openCamera(label: string) {
  fireEvent.click(screen.getByRole("button", { name: label }));
  const dialog = await screen.findByRole("dialog");
  await waitFor(() => expect(getUserMedia).toHaveBeenCalled());
  await act(async () => {});
  fireEvent.loadedMetadata(within(dialog).getByLabelText("Prévia da câmera"));
  return within(dialog);
}
describe("DEC411: captura no compositor canônico", () => {
  it.each(
    ([false, true] as const).flatMap((night) =>
      [false, true].map((solution) => [night, solution] as const),
    ),
  )(
    "foto só entra ao usar e conserva nomes e motivo obrigatório: noite=%s solução=%s",
    async (night, solution) => {
      document.documentElement.classList.toggle("dark", night);
      render(<Example solution={solution} />);
      expect(getUserMedia).not.toHaveBeenCalled();
      const dialog = await openCamera("Tirar foto");
      expect(
        (screen.getByRole("button", { name: "Salvar" }) as HTMLButtonElement)
          .disabled,
      ).toBe(true);
      fireEvent.click(dialog.getByRole("button", { name: "Tirar foto" }));
      await dialog.findByRole("button", { name: "Usar foto" });
      expect(requests.write).not.toHaveBeenCalled();
      expect(requests.fetch).not.toHaveBeenCalled();
      expect(dialog.getByText(/^Prévia:/).textContent).toContain("foto-");
      fireEvent.click(dialog.getByRole("button", { name: "Usar foto" }));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(screen.getByText(/^Prévia:/).textContent).toContain(
        "pedido-1234_maria-silva_" +
          (solution ? "solucao-entrega" : "problema-entrega") +
          "_foto_",
      );
      expect(
        (screen.getByRole("button", { name: "Salvar" }) as HTMLButtonElement)
          .disabled,
      ).toBe(true);
      fireEvent.change(
        screen.getByLabelText(solution ? "Solução" : "Problema"),
        { target: { value: "Ocorrência descrita" } },
      );
      fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
      await waitFor(() => expect(requests.fetch).toHaveBeenCalledTimes(1));
      expect(requests.write).toHaveBeenCalledWith(
        "operations/reasonMedia:prepareUpload",
        expect.objectContaining({
          fileName: expect.stringContaining("maria-silva"),
          scope: expect.objectContaining({
            purpose: solution ? "dispatch_solution" : "dispatch_issue",
          }),
        }),
      );
    },
  );
  it("clipe aceita imagem áudio vídeo sem abrir câmera ou forçar captura", () => {
    render(<Example />);
    const input = screen.getByLabelText(
      "Arquivo do motivo",
    ) as HTMLInputElement;
    const click = vi.spyOn(input, "click");
    fireEvent.click(screen.getByRole("button", { name: "Anexar mídia" }));
    expect(click).toHaveBeenCalledOnce();
    expect(input.accept).toContain("image/jpeg");
    expect(input.accept).toContain("audio/ogg");
    expect(input.accept).toContain("video/mp4");
    expect(input.hasAttribute("capture")).toBe(false);
    expect(getUserMedia).not.toHaveBeenCalled();
    fireEvent.change(input, {
      target: {
        files: [new File(["sound"], "audio.ogg", { type: "audio/ogg" })],
      },
    });
    expect(
      (screen.getByRole("button", { name: "Salvar" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
  });
  it("vídeo mostra contador para aos 60s e só anexa após usar", async () => {
    vi.useFakeTimers();
    render(<Example solution />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Gravar vídeo" }));
    });
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.loadedMetadata(dialog.getByLabelText("Prévia da câmera"));
    fireEvent.click(dialog.getByRole("button", { name: "Gravar vídeo" }));
    act(() => vi.advanceTimersByTime(59_000));
    expect(dialog.getByLabelText("Tempo de gravação").textContent).toBe(
      "00:59 / 01:00",
    );
    act(() => vi.advanceTimersByTime(1000));
    expect(dialog.getByLabelText("Tempo de gravação").textContent).toBe(
      "01:00 / 01:00",
    );
    expect(dialog.getByRole("button", { name: "Usar vídeo" })).toBeTruthy();
    expect(requests.fetch).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole("button", { name: "Usar vídeo" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText(/^Prévia:/).textContent).toContain(
      "pedido-1234_maria-silva_solucao-entrega_video_",
    );
    expect(
      (screen.getByRole("button", { name: "Salvar" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });
  it("refazer e fechar não anexam e liberam câmera", async () => {
    render(<Example />);
    let dialog = await openCamera("Tirar foto");
    fireEvent.click(dialog.getByRole("button", { name: "Tirar foto" }));
    await dialog.findByRole("button", { name: "Usar foto" });
    fireEvent.click(dialog.getByRole("button", { name: "Refazer" }));
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(2));
    dialog = within(screen.getByRole("dialog"));
    fireEvent.click(dialog.getByRole("button", { name: "Fechar câmera" }));
    expect(screen.queryByText(/^Prévia:/)).toBeNull();
    expect(stopTrack).toHaveBeenCalled();
    expect(requests.write).not.toHaveBeenCalled();
  });
  it("erro de permissão permite cancelar e usar clipe sem perder rascunho", async () => {
    getUserMedia.mockRejectedValue(
      new DOMException("denied", "NotAllowedError"),
    );
    render(<Example />);
    fireEvent.change(screen.getByLabelText("Arquivo do motivo"), {
      target: {
        files: [new File(["sound"], "original.ogg", { type: "audio/ogg" })],
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Tirar foto" }));
    const dialog = within(await screen.findByRole("dialog"));
    expect((await dialog.findByRole("alert")).textContent).toContain(
      "não foram autorizados",
    );
    fireEvent.click(dialog.getByRole("button", { name: "Cancelar" }));
    expect(screen.getByText(/^Prévia:/).textContent).toContain("_audio_");
    expect(
      (screen.getByRole("button", { name: "Salvar" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
  });
  it("cinco anexos bloqueiam nova captura e clipe", () => {
    render(<Example />);
    const input = screen.getByLabelText("Arquivo do motivo");
    for (let i = 0; i < 5; i++)
      fireEvent.change(input, {
        target: {
          files: [
            new File(["img"], "foto" + i + ".jpg", { type: "image/jpeg" }),
          ],
        },
      });
    for (const label of [
      "Tirar foto",
      "Gravar vídeo",
      "Anexar mídia",
      "Gravar áudio",
    ])
      expect(
        (screen.getByRole("button", { name: label }) as HTMLButtonElement)
          .disabled,
      ).toBe(true);
    expect(getUserMedia).not.toHaveBeenCalled();
  });
});
