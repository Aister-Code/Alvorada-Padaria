// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useReasonCamera } from "./useReasonCamera";
const getUserMedia = vi.fn(),
  stopTrack = vi.fn(),
  drawImage = vi.fn();
const captured = {
  getTracks: () => [{ stop: stopTrack }],
} as unknown as MediaStream;
let devices: PropertyDescriptor | undefined;
class Recorder {
  static instances: Recorder[] = [];
  static supported = true;
  static bytes = 10;
  static isTypeSupported(type: string) {
    return Recorder.supported && type === "video/mp4";
  }
  state: RecordingState = "inactive";
  mimeType: string;
  onstop: (() => void) | null = null;
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(_stream: MediaStream, options: MediaRecorderOptions) {
    this.mimeType = options.mimeType!;
    Recorder.instances.push(this);
  }
  start() {
    this.state = "recording";
  }
  stop = vi.fn(() => {
    this.state = "inactive";
    this.ondataavailable?.({
      data: new Blob([new Uint8Array(Recorder.bytes)], { type: this.mimeType }),
    });
    this.onstop?.();
  });
}
const video = { videoWidth: 1920, videoHeight: 1080 } as HTMLVideoElement;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-10-20T12:00:00Z"));
  vi.clearAllMocks();
  Recorder.instances = [];
  Recorder.supported = true;
  Recorder.bytes = 10;
  devices = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia },
  });
  getUserMedia.mockResolvedValue(captured);
  vi.stubGlobal("isSecureContext", true);
  vi.stubGlobal("MediaRecorder", Recorder);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage,
  } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
    (callback) => callback(new Blob(["photo"], { type: "image/jpeg" })),
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  if (devices) Object.defineProperty(navigator, "mediaDevices", devices);
  else Reflect.deleteProperty(navigator, "mediaDevices");
});
describe("DEC411: câmera local com ciclo de vida controlado", () => {
  it("só pede acesso no clique e gera foto JPEG para revisão liberando câmera", async () => {
    const { result } = renderHook(useReasonCamera);
    expect(getUserMedia).not.toHaveBeenCalled();
    await act(async () => {
      await result.current.open("photo");
    });
    expect(getUserMedia).toHaveBeenCalledWith(
      expect.objectContaining({
        audio: false,
        video: expect.objectContaining({
          facingMode: { ideal: "environment" },
        }),
      }),
    );
    await act(async () => {
      await result.current.takePhoto(video);
    });
    expect(drawImage).toHaveBeenCalledWith(video, 0, 0, 1280, 720);
    expect(result.current.file?.type).toBe("image/jpeg");
    expect(result.current.file?.size).toBeGreaterThan(0);
    expect(result.current.kind).toBe("photo");
    expect(result.current.stream).toBeNull();
    expect(stopTrack).toHaveBeenCalled();
  });
  it("conta e para vídeo exatamente no prazo de 60s sem anexar nem enviar", async () => {
    const { result } = renderHook(useReasonCamera);
    await act(async () => {
      await result.current.open("video");
    });
    expect(getUserMedia.mock.calls[0][0].audio).toBe(true);
    act(() => result.current.record());
    act(() => vi.advanceTimersByTime(59_000));
    expect(result.current.recording).toBe(true);
    expect(result.current.seconds).toBe(59);
    act(() => vi.advanceTimersByTime(1000));
    expect(Recorder.instances[0].stop).toHaveBeenCalledTimes(1);
    expect(result.current.recording).toBe(false);
    expect(result.current.seconds).toBe(60);
    expect(result.current.durationMs).toBe(60_000);
    expect(result.current.file?.type).toBe("video/mp4");
    expect(result.current.file?.name).toMatch(/.mp4$/);
    act(() => vi.advanceTimersByTime(60_000));
    expect(Recorder.instances[0].stop).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
  it("conclui antes do prazo e refaz sem conservar o arquivo anterior", async () => {
    const { result } = renderHook(useReasonCamera);
    await act(async () => {
      await result.current.open("video");
    });
    act(() => result.current.record());
    act(() => vi.advanceTimersByTime(3500));
    act(() => result.current.stop());
    expect(result.current.durationMs).toBe(3500);
    expect(result.current.file).toBeInstanceOf(File);
    await act(async () => {
      await result.current.open("video");
    });
    expect(result.current.file).toBeNull();
    expect(result.current.seconds).toBe(0);
    expect(getUserMedia).toHaveBeenCalledTimes(2);
    act(() => result.current.cancel());
    expect(result.current.kind).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });
  it("cancelamento e desmontagem não criam arquivo de sucesso", async () => {
    const { result, unmount } = renderHook(useReasonCamera);
    await act(async () => {
      await result.current.open("video");
    });
    act(() => result.current.record());
    act(() => result.current.cancel());
    expect(result.current.file).toBeNull();
    expect(stopTrack).toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
    await act(async () => {
      await result.current.open("video");
    });
    act(() => result.current.record());
    unmount();
    expect(vi.getTimerCount()).toBe(0);
    expect(stopTrack.mock.calls.length).toBeGreaterThanOrEqual(2);
  });
  it("libera permissão respondida depois de fechar e ignora abertura duplicada", async () => {
    let finish!: (stream: MediaStream) => void;
    getUserMedia.mockReturnValue(
      new Promise<MediaStream>((resolve) => {
        finish = resolve;
      }),
    );
    const { result } = renderHook(useReasonCamera);
    let request!: Promise<void>;
    act(() => {
      request = result.current.open("photo");
    });
    await act(async () => {
      await result.current.open("photo");
    });
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    act(() => result.current.cancel());
    await act(async () => {
      finish(captured);
      await request;
    });
    expect(result.current.stream).toBeNull();
    expect(result.current.file).toBeNull();
    expect(stopTrack).toHaveBeenCalled();
  });
  it("ignora codificação de foto concluída depois de cancelar", async () => {
    let finish!: BlobCallback;
    vi.mocked(HTMLCanvasElement.prototype.toBlob).mockImplementation(
      (callback) => {
        finish = callback;
      },
    );
    const { result } = renderHook(useReasonCamera);
    await act(async () => {
      await result.current.open("photo");
    });
    let request!: Promise<void>;
    act(() => {
      request = result.current.takePhoto(video);
    });
    act(() => result.current.cancel());
    await act(async () => {
      finish(new Blob(["late"], { type: "image/jpeg" }));
      await request;
    });
    expect(result.current.file).toBeNull();
    expect(result.current.kind).toBeNull();
  });
  it.each(["permission", "https", "unsupported"] as const)(
    "exibe erro útil e preserva alternativa do clipe: %s",
    async (issue) => {
      if (issue === "permission")
        getUserMedia.mockRejectedValue(
          new DOMException("denied", "NotAllowedError"),
        );
      if (issue === "https") vi.stubGlobal("isSecureContext", false);
      if (issue === "unsupported") vi.stubGlobal("MediaRecorder", undefined);
      const { result } = renderHook(useReasonCamera);
      await act(async () => {
        await result.current.open(issue === "permission" ? "photo" : "video");
      });
      expect(result.current.error).toContain("clipe");
      expect(result.current.file).toBeNull();
      expect(result.current.starting).toBe(false);
    },
  );
  it("recusa gravação vazia e vídeo maior que 25MB", async () => {
    const { result } = renderHook(useReasonCamera);
    await act(async () => {
      await result.current.open("video");
    });
    Recorder.bytes = 0;
    act(() => result.current.record());
    act(() => result.current.stop());
    expect(result.current.file).toBeNull();
    expect(result.current.error).toContain("vazio");
    await act(async () => {
      await result.current.open("video");
    });
    Recorder.bytes = 26 * 1024 * 1024;
    act(() => result.current.record());
    act(() => result.current.stop());
    expect(result.current.file).toBeNull();
    expect(result.current.error).toContain("25 MB");
    expect(vi.getTimerCount()).toBe(0);
  });
  it("erro de gravação ou formato incompatível libera recursos", async () => {
    const { result } = renderHook(useReasonCamera);
    await act(async () => {
      await result.current.open("video");
    });
    act(() => result.current.record());
    act(() => Recorder.instances[0].onerror?.());
    expect(result.current.error).toContain("gravar");
    expect(result.current.file).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
    await act(async () => {
      await result.current.open("video");
    });
    Recorder.supported = false;
    act(() => result.current.record());
    expect(result.current.stream).toBeNull();
    expect(result.current.error).toContain("clipe");
  });
  it("ocultar a página conclui o vídeo e libera câmera", async () => {
    const { result } = renderHook(useReasonCamera);
    await act(async () => {
      await result.current.open("video");
    });
    act(() => result.current.record());
    act(() => vi.advanceTimersByTime(5000));
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(result.current.durationMs).toBe(5000);
    expect(result.current.stream).toBeNull();
    expect(result.current.recording).toBe(false);
  });
});
