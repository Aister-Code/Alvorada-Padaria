import { useCallback, useEffect, useRef, useState } from "react";
import { CHAT_VIDEO_MAX_BYTES } from "@/convex/chat/nativeContracts";
import { reasonFileKind } from "./reasonMediaApi";

export const REASON_VIDEO_MAX_MS = 60_000;
export type ReasonCameraKind = "photo" | "video";

/** A local draft only: confirmation and the existing private upload own persistence. */
export function useReasonCamera() {
  const [kind, setKind] = useState<ReasonCameraKind | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [starting, setStarting] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [durationMs, setDurationMs] = useState<number>();
  const [error, setError] = useState("");
  const live = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const generation = useRef(0);
  const requesting = useRef(false);
  const encoding = useRef(false);
  const startedAt = useRef(0);
  const interval = useRef<ReturnType<typeof setInterval> | null>(null);
  const deadline = useRef<ReturnType<typeof setTimeout> | null>(null);
  const release = useCallback(() => {
    if (interval.current !== null) clearInterval(interval.current);
    if (deadline.current !== null) clearTimeout(deadline.current);
    interval.current = null;
    deadline.current = null;
    live.current?.getTracks().forEach((track) => track.stop());
    live.current = null;
  }, []);
  const discard = useCallback(() => {
    generation.current += 1;
    requesting.current = false;
    encoding.current = false;
    const active = recorder.current;
    recorder.current = null;
    if (active) {
      active.onstop = null;
      active.ondataavailable = null;
      active.onerror = null;
      if (active.state !== "inactive") active.stop();
    }
    release();
  }, [release]);
  const cancel = useCallback(() => {
    discard();
    setKind(null);
    setStream(null);
    setStarting(false);
    setProcessing(false);
    setRecording(false);
    setFile(null);
    setDurationMs(undefined);
    setSeconds(0);
    setError("");
  }, [discard]);
  const fail = useCallback(
    (message: string) => {
      discard();
      setStream(null);
      setStarting(false);
      setProcessing(false);
      setRecording(false);
      setFile(null);
      setError(message);
    },
    [discard],
  );
  const open = useCallback(
    async (next: ReasonCameraKind) => {
      if (requesting.current) return;
      cancel();
      setKind(next);
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setError(
          "Para usar a câmera, abra o ERP em HTTPS. Você também pode anexar uma mídia existente pelo clipe.",
        );
        return;
      }
      if (next === "video" && typeof MediaRecorder === "undefined") {
        setError(
          "Este navegador não permite gravar vídeo. Escolha uma mídia existente pelo clipe.",
        );
        return;
      }
      const current = generation.current;
      requesting.current = true;
      setStarting(true);
      try {
        const captured = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 24, max: 30 },
          },
          audio: next === "video",
        });
        if (generation.current !== current) {
          captured.getTracks().forEach((track) => track.stop());
          return;
        }
        live.current = captured;
        setStream(captured);
      } catch (cause) {
        if (generation.current !== current) return;
        fail(
          cause instanceof DOMException && cause.name === "NotAllowedError"
            ? "A câmera ou o microfone não foram autorizados. Permita o acesso ou escolha uma mídia existente pelo clipe."
            : "Não foi possível acessar a câmera. Tente novamente ou escolha uma mídia existente pelo clipe.",
        );
      } finally {
        if (generation.current === current) {
          requesting.current = false;
          setStarting(false);
        }
      }
    },
    [cancel, fail],
  );
  const stop = useCallback(() => {
    const active = recorder.current;
    if (!active || active.state !== "recording") return;
    setProcessing(true);
    setRecording(false);
    try {
      active.stop();
    } catch {
      fail(
        "Não foi possível concluir o vídeo. Grave novamente ou use o clipe.",
      );
    }
    release();
    setStream(null);
  }, [fail, release]);
  const record = useCallback(() => {
    if (
      !live.current ||
      requesting.current ||
      recorder.current ||
      encoding.current
    )
      return;
    setError("");
    const current = generation.current;
    try {
      const mimeType = [
        "video/webm;codecs=vp8,opus",
        "video/webm",
        "video/mp4",
      ].find((type) => MediaRecorder.isTypeSupported(type));
      if (!mimeType) throw new Error("video_format_unavailable");
      const active = new MediaRecorder(live.current, {
        mimeType,
        videoBitsPerSecond: 1_500_000,
        audioBitsPerSecond: 64_000,
      });
      recorder.current = active;
      const chunks: Blob[] = [];
      let bytes = 0;
      active.ondataavailable = (event) => {
        if (generation.current !== current) return;
        bytes += event.data.size;
        if (bytes > CHAT_VIDEO_MAX_BYTES) {
          fail("O vídeo ultrapassou 25 MB. Grave um trecho menor.");
          return;
        }
        if (event.data.size) chunks.push(event.data);
      };
      active.onstop = () => {
        if (generation.current !== current) return;
        release();
        recorder.current = null;
        setStream(null);
        setRecording(false);
        setProcessing(false);
        try {
          const type = (active.mimeType || mimeType).split(";", 1)[0];
          const value = new File(
            chunks,
            `video-${Date.now()}.${type === "video/mp4" ? "mp4" : "webm"}`,
            { type },
          );
          reasonFileKind(value);
          const duration = Math.min(
            REASON_VIDEO_MAX_MS,
            Math.max(0, Date.now() - startedAt.current),
          );
          setDurationMs(duration);
          setSeconds(Math.floor(duration / 1000));
          setFile(value);
        } catch {
          setError(
            "O vídeo ficou vazio ou inválido. Grave novamente ou use o clipe.",
          );
        }
      };
      active.onerror = () => {
        if (generation.current === current)
          fail(
            "Não foi possível gravar o vídeo. Tente novamente ou use o clipe.",
          );
      };
      startedAt.current = Date.now();
      setSeconds(0);
      active.start(1000);
      setRecording(true);
      deadline.current = setTimeout(stop, REASON_VIDEO_MAX_MS);
      interval.current = setInterval(() => {
        const elapsed = Date.now() - startedAt.current;
        setSeconds(Math.min(60, Math.floor(elapsed / 1000)));
        if (elapsed >= REASON_VIDEO_MAX_MS) stop();
      }, 250);
    } catch {
      fail(
        "Este navegador não conseguiu gravar o vídeo. Tente novamente ou use o clipe.",
      );
    }
  }, [fail, release, stop]);
  const takePhoto = useCallback(
    async (video: HTMLVideoElement | null) => {
      if (!video || !live.current || encoding.current) return;
      const current = generation.current;
      if (!video.videoWidth || !video.videoHeight) {
        setError(
          "A câmera ainda está iniciando. Aguarde a imagem e tente novamente.",
        );
        return;
      }
      encoding.current = true;
      setProcessing(true);
      setError("");
      try {
        const canvas = document.createElement("canvas");
        const ratio = Math.min(
          1,
          1280 / Math.max(video.videoWidth, video.videoHeight),
        );
        canvas.width = Math.round(video.videoWidth * ratio);
        canvas.height = Math.round(video.videoHeight * ratio);
        const context = canvas.getContext("2d");
        if (!context) throw new Error("canvas_unavailable");
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", 0.85),
        );
        if (generation.current !== current) return;
        if (!blob) throw new Error("photo_empty");
        const value = new File([blob], `foto-${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        reasonFileKind(value);
        release();
        setStream(null);
        setFile(value);
      } catch {
        if (generation.current === current)
          setError(
            "Não foi possível tirar a foto. Tente novamente ou use o clipe.",
          );
      } finally {
        if (generation.current === current) {
          encoding.current = false;
          setProcessing(false);
        }
      }
    },
    [release],
  );
  useEffect(() => {
    const hidden = () => {
      if (document.visibilityState !== "hidden") return;
      if (recorder.current?.state === "recording") stop();
      else if (live.current || requesting.current) cancel();
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      discard();
    };
  }, [cancel, discard, stop]);
  return {
    kind,
    stream,
    starting,
    processing,
    recording,
    seconds,
    file,
    durationMs,
    error,
    open,
    record,
    stop,
    takePhoto,
    cancel,
  };
}
