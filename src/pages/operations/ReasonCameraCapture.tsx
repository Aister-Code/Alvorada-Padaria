import { useEffect, useRef, useState } from "react";
import { Camera, Video, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { ChatMedia } from "../chat/ChatMedia";
import type { useReasonCamera } from "./useReasonCamera";

export function ReasonCameraCapture({
  camera,
  onUse,
  disabled = false,
}: {
  camera: ReturnType<typeof useReasonCamera>;
  onUse: () => void;
  disabled?: boolean;
}) {
  const video = useRef<HTMLVideoElement | null>(null);
  const [ready, setReady] = useState(false);
  const [previewError, setPreviewError] = useState("");
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    setReady(false);
    setPreviewError("");
    element.srcObject = camera.stream;
    let alive = true;
    if (camera.stream)
      void element.play().catch(() => {
        if (alive)
          setPreviewError(
            "Não foi possível exibir a câmera. Tente novamente ou use o clipe.",
          );
      });
    return () => {
      alive = false;
      element.srcObject = null;
    };
  }, [camera.stream]);
  if (!camera.kind) return null;
  const photo = camera.kind === "photo";
  const waiting = camera.starting || camera.processing;
  const blocked = disabled || waiting;
  return (
    <OperationalDialog
      open
      compact
      title={photo ? "Tirar foto" : "Gravar vídeo"}
      onClose={camera.cancel}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="contextual"
            className="min-h-11 rounded-xl"
            onClick={camera.cancel}
          >
            Cancelar
          </Button>
          {camera.file ? (
            <>
              <Button
                variant="contextual"
                className="min-h-11 rounded-xl"
                disabled={blocked}
                onClick={() => void camera.open(camera.kind!)}
              >
                Refazer
              </Button>
              <Button
                className="min-h-11 rounded-xl"
                disabled={blocked}
                onClick={onUse}
              >
                {photo ? "Usar foto" : "Usar vídeo"}
              </Button>
            </>
          ) : camera.error || previewError ? (
            <Button
              variant="contextual"
              className="min-h-11 rounded-xl"
              disabled={blocked}
              onClick={() => void camera.open(camera.kind!)}
            >
              Tentar novamente
            </Button>
          ) : (
            <Button
              className="min-h-11 gap-2 rounded-xl"
              disabled={blocked || !ready || !camera.stream}
              onClick={() =>
                photo
                  ? void camera.takePhoto(video.current)
                  : camera.recording
                    ? camera.stop()
                    : camera.record()
              }
            >
              {photo ? (
                <Camera className="size-5" aria-hidden="true" />
              ) : camera.recording ? (
                <Square className="size-5" aria-hidden="true" />
              ) : (
                <Video className="size-5" aria-hidden="true" />
              )}
              {photo
                ? "Tirar foto"
                : camera.recording
                  ? "Concluir vídeo"
                  : "Gravar vídeo"}
            </Button>
          )}
        </div>
      }
    >
      {camera.starting && <p role="status">Abrindo câmera…</p>}
      {camera.processing && (
        <p role="status">{photo ? "Preparando foto…" : "Preparando vídeo…"}</p>
      )}
      {!photo && (
        <div className="flex items-center justify-between gap-2 font-semibold">
          <span>
            {camera.recording ? "Gravando" : camera.file ? "Prévia" : "Vídeo"}
          </span>
          <output aria-label="Tempo de gravação" className="tabular-nums">
            {camera.seconds === 60
              ? "01:00"
              : `00:${String(camera.seconds).padStart(2, "0")}`}{" "}
            / 01:00
          </output>
        </div>
      )}
      {camera.file ? (
        <ChatMedia
          file={camera.file}
          compact={{
            title: photo ? "Foto" : "Vídeo",
            durationMs: camera.durationMs,
          }}
        />
      ) : (
        <video
          ref={video}
          autoPlay
          playsInline
          muted
          aria-label="Prévia da câmera"
          onLoadedMetadata={() => setReady(!!video.current?.videoWidth)}
          className="max-h-[45dvh] w-full rounded-xl bg-black object-contain"
        />
      )}
      {(camera.error || previewError) && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {camera.error || previewError}
        </p>
      )}
    </OperationalDialog>
  );
}
