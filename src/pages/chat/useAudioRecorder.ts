import { useCallback, useEffect, useRef, useState } from "react";
import {
  CHAT_AUDIO_MAX_MS,
  CHAT_MEDIA_MAX_BYTES,
} from "@/convex/chat/nativeContracts";

export function useAudioRecorder() {
  const [recording, setRecording] = useState(false);
  const [starting, setStarting] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [durationMs, setDurationMs] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const generation = useRef(0);
  const requesting = useRef(false);
  const startedAt = useRef(0);
  const clear = useCallback(() => {
    if (timer.current !== null) clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  }, []);
  const stop = useCallback(() => {
    if (recorder.current?.state === "recording") recorder.current.stop();
    clear();
  }, [clear]);
  const cancel = useCallback(() => {
    generation.current += 1;
    requesting.current = false;
    if (recorder.current) {
      recorder.current.onstop = null;
      recorder.current.ondataavailable = null;
      if (recorder.current.state === "recording") recorder.current.stop();
    }
    recorder.current = null;
    clear();
    setRecording(false);
    setStarting(false);
    setFile(null);
    setSeconds(0);
    setError(null);
  }, [clear]);
  const start = useCallback(async () => {
    if (requesting.current || recorder.current?.state === "recording") return;
    setError(null);
    if (
      !window.isSecureContext ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setError(
        "Para gravar, abra o ERP em HTTPS. Você também pode escolher um arquivo de áudio.",
      );
      return;
    }
    const current = ++generation.current;
    requesting.current = true;
    setStarting(true);
    setFile(null);
    try {
      const captured = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });
      if (generation.current !== current) {
        captured.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = captured;
      const choices = [
        "audio/webm;codecs=opus",
        "audio/ogg;codecs=opus",
        "audio/mp4",
        "audio/webm",
      ];
      const mimeType = choices.find((type) =>
        MediaRecorder.isTypeSupported(type),
      );
      if (!mimeType) throw new Error("audio_format_unavailable");
      const active = new MediaRecorder(
        captured,
        mimeType ? { mimeType } : undefined,
      );
      recorder.current = active;
      const chunks: Blob[] = [];
      active.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      active.onstop = () => {
        clear();
        if (generation.current !== current) return;
        const duration = Math.min(
          CHAT_AUDIO_MAX_MS,
          Math.max(0, Date.now() - startedAt.current),
        );
        const type = (active.mimeType || mimeType || "audio/webm").split(
          ";",
        )[0];
        const blob = new Blob(chunks, { type });
        recorder.current = null;
        setRecording(false);
        setDurationMs(duration);
        if (!blob.size || blob.size > CHAT_MEDIA_MAX_BYTES) {
          setError(
            !blob.size
              ? "O áudio ficou vazio. Grave novamente ou escolha um arquivo."
              : "O áudio ultrapassou 10 MB. Grave um trecho menor ou escolha outro arquivo.",
          );
          return;
        }
        const extension =
          type === "audio/mp4" ? "m4a" : type === "audio/ogg" ? "ogg" : "webm";
        setFile(new File([blob], `audio-${Date.now()}.${extension}`, { type }));
      };
      active.onerror = () => {
        if (generation.current !== current) return;
        generation.current += 1;
        active.onstop = null;
        active.ondataavailable = null;
        if (active.state === "recording") active.stop();
        recorder.current = null;
        clear();
        requesting.current = false;
        setStarting(false);
        setRecording(false);
        setError(
          "Não foi possível gravar. Tente novamente ou escolha um arquivo de áudio.",
        );
      };
      startedAt.current = Date.now();
      setSeconds(0);
      active.start();
      setRecording(true);
      timer.current = setInterval(() => {
        const elapsed = Math.min(
          CHAT_AUDIO_MAX_MS / 1000,
          Math.floor((Date.now() - startedAt.current) / 1000),
        );
        setSeconds(elapsed);
        if (elapsed >= CHAT_AUDIO_MAX_MS / 1000) stop();
      }, 250);
    } catch (cause) {
      clear();
      if (generation.current === current)
        setError(
          cause instanceof DOMException && cause.name === "NotAllowedError"
            ? "O microfone não foi autorizado. Você pode permitir o acesso ou escolher um arquivo de áudio."
            : "Não foi possível acessar o microfone. Escolha um arquivo de áudio ou tente novamente.",
        );
    } finally {
      if (generation.current === current) {
        requesting.current = false;
        setStarting(false);
      }
    }
  }, [clear, stop]);
  useEffect(
    () => () => {
      generation.current += 1;
      if (recorder.current) {
        recorder.current.onstop = null;
        recorder.current.ondataavailable = null;
        if (recorder.current.state === "recording") recorder.current.stop();
      }
      clear();
    },
    [clear],
  );
  return {
    recording,
    starting,
    seconds,
    file,
    durationMs,
    error,
    start,
    stop,
    cancel,
  };
}
