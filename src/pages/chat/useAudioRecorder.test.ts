// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAudioRecorder } from "./useAudioRecorder";
const stopTrack = vi.fn(),
  getUserMedia = vi.fn();
const captured = {
  getTracks: () => [{ stop: stopTrack }],
} as unknown as MediaStream;
let devicesDescriptor: PropertyDescriptor | undefined;
class Recorder {
  static isTypeSupported = vi.fn((type: string) => type === "audio/mp4");
  state = "inactive";
  mimeType: string;
  onstop: (() => void) | null = null;
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(_stream: MediaStream, options?: MediaRecorderOptions) {
    this.mimeType = options?.mimeType ?? "audio/mp4";
  }
  start() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({
      data: new Blob(["real recording"], { type: this.mimeType }),
    });
    this.onstop?.();
  }
}
beforeEach(() => {
  vi.clearAllMocks();
  devicesDescriptor = Object.getOwnPropertyDescriptor(
    navigator,
    "mediaDevices",
  );
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia },
  });
  vi.stubGlobal("isSecureContext", true);
  vi.stubGlobal("MediaRecorder", Recorder);
  getUserMedia.mockResolvedValue(captured);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  if (devicesDescriptor)
    Object.defineProperty(navigator, "mediaDevices", devicesDescriptor);
  else Reflect.deleteProperty(navigator, "mediaDevices");
});
describe("DEC-338 — captura real de áudio", () => {
  it("solicita permissão somente por ação, cria arquivo reproduzível e libera o microfone", async () => {
    const { result } = renderHook(useAudioRecorder);
    expect(getUserMedia).not.toHaveBeenCalled();
    await act(async () => {
      await result.current.start();
    });
    expect(getUserMedia).toHaveBeenCalledWith({ audio: true });
    expect(result.current.recording).toBe(true);
    act(() => result.current.stop());
    expect(result.current.file).toBeInstanceOf(File);
    expect(result.current.file?.type).toBe("audio/mp4");
    expect(result.current.file?.size).toBeGreaterThan(0);
    expect(stopTrack).toHaveBeenCalled();
  });
  it("cancelamento e fechamento liberam tracks e não criam áudio de sucesso", async () => {
    const { result, unmount } = renderHook(useAudioRecorder);
    await act(async () => {
      await result.current.start();
    });
    act(() => result.current.cancel());
    expect(result.current.file).toBeNull();
    expect(result.current.recording).toBe(false);
    expect(stopTrack).toHaveBeenCalled();
    await act(async () => {
      await result.current.start();
    });
    unmount();
    expect(stopTrack.mock.calls.length).toBeGreaterThanOrEqual(2);
  });
  it("permissão respondida depois de fechar não mantém captura ativa", async () => {
    let resolve!: (stream: MediaStream) => void;
    getUserMedia.mockReturnValue(
      new Promise<MediaStream>((done) => {
        resolve = done;
      }),
    );
    const { result, unmount } = renderHook(useAudioRecorder);
    let request!: Promise<void>;
    act(() => {
      request = result.current.start();
    });
    unmount();
    await act(async () => {
      resolve(captured);
      await request;
    });
    expect(stopTrack).toHaveBeenCalled();
  });
  it("HTTP de rede informa HTTPS e permite fallback sem simular gravação", async () => {
    vi.stubGlobal("isSecureContext", false);
    const { result } = renderHook(useAudioRecorder);
    await act(async () => {
      await result.current.start();
    });
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(result.current.error).toContain("HTTPS");
    expect(result.current.file).toBeNull();
  });
  it("negativa de microfone mantém erro e nenhum arquivo", async () => {
    getUserMedia.mockRejectedValue(
      new DOMException("permission", "NotAllowedError"),
    );
    const { result } = renderHook(useAudioRecorder);
    await act(async () => {
      await result.current.start();
    });
    expect(result.current.error).toContain("não foi autorizado");
    expect(result.current.file).toBeNull();
  });
});
