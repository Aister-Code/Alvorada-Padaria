import { useEffect, useRef, useState } from "react";
import { Camera, Video, Mic, Paperclip, Trash2, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CHAT_MIME_TYPES } from "@/convex/chat/nativeContracts";
import { REASON_ATTACHMENT_LIMIT } from "@/convex/operations/reasonMediaContracts";
import { ChatMedia } from "../chat/ChatMedia";
import { useAudioRecorder } from "../chat/useAudioRecorder";
import { clientRequestId } from "../clientes/clientRequests";
import { reasonMediaTitle } from "./reasonMediaNaming";
import { useReasonCamera } from "./useReasonCamera";
import { ReasonCameraCapture } from "./ReasonCameraCapture";
import {
  reasonFileKind,
  fetchReasonMedia,
  type ReasonDraft,
  type ReasonMediaScope,
  type ReasonAttachmentId,
} from "./reasonMediaApi";

export function ReasonMediaComposer({
  files,
  onChange,
  onRecordingChange,
  disabled = false,
  compact = true,
}: {
  files: ReasonDraft[];
  onChange: (files: ReasonDraft[]) => void;
  onRecordingChange: (busy: boolean) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null),
    audio = useAudioRecorder();
  const camera = useReasonCamera();
  const [error, setError] = useState("");
  const {
    file: recordedFile,
    durationMs: recordedDuration,
    cancel: cancelAudio,
  } = audio;
  useEffect(() => {
    onRecordingChange(
      audio.recording || audio.starting || camera.kind !== null,
    );
    return () => onRecordingChange(false);
  }, [audio.recording, audio.starting, camera.kind, onRecordingChange]);
  useEffect(() => {
    if (!recordedFile) return;
    if (files.length < REASON_ATTACHMENT_LIMIT)
      onChange([
        ...files,
        {
          key: clientRequestId(),
          file: recordedFile,
          durationMs: recordedDuration,
        },
      ]);
    else setError("Use até cinco anexos por motivo.");
    cancelAudio();
  }, [recordedFile, recordedDuration, cancelAudio, files, onChange]);
  const locked =
    disabled ||
    audio.recording ||
    audio.starting ||
    camera.kind !== null ||
    files.length >= REASON_ATTACHMENT_LIMIT;
  function pick(kind?: "audio") {
    if (!input.current) return;
    input.current.accept = (
      kind
        ? CHAT_MIME_TYPES[kind]
        : [
            ...CHAT_MIME_TYPES.image,
            ...CHAT_MIME_TYPES.audio,
            ...CHAT_MIME_TYPES.video,
          ]
    ).join(",");
    input.current.removeAttribute("capture");
    input.current.click();
  }
  return (
    <div className="relative min-w-0 space-y-2" aria-label="Anexos do motivo">
      <div className="flex flex-wrap items-center gap-1">
        {(
          [
            { label: "Tirar foto", kind: "photo", Icon: Camera },
            { label: "Gravar vídeo", kind: "video", Icon: Video },
            { label: "Anexar mídia", kind: "existing", Icon: Paperclip },
          ] as const
        ).map(({ label, kind, Icon }) => (
          <Button
            key={kind}
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 shrink-0"
            aria-label={label}
            title={label}
            disabled={locked}
            onClick={() => {
              setError("");
              if (kind === "existing") pick();
              else void camera.open(kind);
            }}
          >
            <Icon className="size-5" aria-hidden="true" />
          </Button>
        ))}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-11 shrink-0"
          aria-label="Gravar áudio"
          title="Gravar áudio"
          disabled={locked}
          onClick={() => {
            setError("");
            void audio.start();
          }}
        >
          <Mic className="size-5" aria-hidden="true" />
        </Button>
      </div>
      <input
        ref={input}
        type="file"
        className="sr-only"
        tabIndex={-1}
        aria-label="Arquivo do motivo"
        accept={[
          ...CHAT_MIME_TYPES.image,
          ...CHAT_MIME_TYPES.audio,
          ...CHAT_MIME_TYPES.video,
        ].join(",")}
        disabled={locked}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          try {
            if (locked) return;
            reasonFileKind(file);
            onChange([...files, { key: clientRequestId(), file }]);
            setError("");
          } catch (cause) {
            setError(
              cause instanceof Error ? cause.message : "Arquivo indisponível.",
            );
          }
        }}
      />
      <ReasonCameraCapture
        camera={camera}
        disabled={disabled || files.length >= REASON_ATTACHMENT_LIMIT}
        onUse={() => {
          if (!camera.file || disabled) return;
          try {
            if (files.length >= REASON_ATTACHMENT_LIMIT)
              throw new Error("Use até cinco anexos por motivo.");
            reasonFileKind(camera.file);
            onChange([
              ...files,
              {
                key: clientRequestId(),
                file: camera.file,
                ...(camera.durationMs === undefined
                  ? {}
                  : { durationMs: camera.durationMs }),
              },
            ]);
            setError("");
            camera.cancel();
          } catch (cause) {
            setError(
              cause instanceof Error ? cause.message : "Arquivo indisponível.",
            );
            camera.cancel();
          }
        }}
      />
      {audio.recording && (
        <div role="status" className="flex flex-wrap items-center gap-2">
          <span>Gravando · {audio.seconds}s / 120s</span>
          <Button type="button" variant="ghost" onClick={audio.cancel}>
            Cancelar
          </Button>
          <Button type="button" variant="outline" onClick={audio.stop}>
            <Square className="size-4" aria-hidden="true" />
            Concluir gravação
          </Button>
        </div>
      )}
      {(error || audio.error) && (
        <p
          role="alert"
          className="break-words text-sm text-red-700 dark:text-red-300"
        >
          {error || audio.error}
        </p>
      )}
      {audio.error && (
        <Button
          type="button"
          variant="ghost"
          disabled={locked}
          onClick={() => pick("audio")}
        >
          Escolher arquivo de áudio
        </Button>
      )}
      <div className="flex min-w-0 flex-wrap items-start gap-2">
        {files.map((draft) =>
          compact ? (
            <div
              key={draft.key}
              data-operational-reveal
              className={
                draft.file.type.startsWith("audio/")
                  ? "min-w-0 w-full"
                  : "min-w-0 w-[132px] shrink-0"
              }
            >
              <ChatMedia
                file={draft.file}
                compact={{
                  title: draft.file.type.startsWith("audio/")
                    ? "Áudio"
                    : draft.file.type.startsWith("video/")
                      ? "Vídeo"
                      : "Foto",
                  durationMs: draft.durationMs,
                  disabled:
                    disabled ||
                    audio.recording ||
                    audio.starting ||
                    camera.kind !== null,
                  onRemove: () =>
                    onChange(files.filter((item) => item.key !== draft.key)),
                }}
              />
            </div>
          ) : (
            <details
              key={draft.key}
              data-operational-reveal
              className="min-w-0 rounded-[12px] border border-[#b9b6a7] p-2 dark:border-[#777465]"
            >
              <summary className="break-words">{draft.file.name}</summary>
              <div className="space-y-2 pt-2">
                <ChatMedia file={draft.file} />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-11"
                  disabled={
                    disabled ||
                    audio.recording ||
                    audio.starting ||
                    camera.kind !== null
                  }
                  aria-label={`Remover ${draft.file.name}`}
                  onClick={() =>
                    onChange(files.filter((item) => item.key !== draft.key))
                  }
                >
                  <Trash2 className="size-5" aria-hidden="true" />
                </Button>
              </div>
            </details>
          ),
        )}
      </div>
    </div>
  );
}
function ReasonMediaFile({
  scope,
  id,
  compact = false,
}: {
  scope: ReasonMediaScope;
  id: ReasonAttachmentId;
  compact?: boolean;
}) {
  const [file, setFile] = useState<File | null>(null),
    [error, setError] = useState(false),
    [attempt, setAttempt] = useState(0);
  const key = JSON.stringify(scope);
  useEffect(() => {
    const controller = new AbortController();
    let alive = true;
    setFile(null);
    setError(false);
    void fetchReasonMedia(
      JSON.parse(key) as ReasonMediaScope,
      id,
      controller.signal,
    )
      .then((value) => {
        if (alive) setFile(value);
      })
      .catch(() => {
        if (alive) setError(true);
      });
    return () => {
      alive = false;
      controller.abort();
    };
  }, [key, id, attempt]);
  if (error)
    return (
      <div>
        <p role="alert">Arquivo indisponível para este acesso.</p>
        <Button
          type="button"
          variant="ghost"
          onClick={() => setAttempt((value) => value + 1)}
        >
          Tentar novamente
        </Button>
      </div>
    );
  return file ? (
    <ChatMedia
      file={file}
      compact={compact ? { title: reasonMediaTitle(file.name) } : undefined}
    />
  ) : (
    <p role="status">Carregando arquivo...</p>
  );
}
export function ReasonMediaList({
  ids,
  scope,
  compact = false,
  openLabel,
}: {
  ids?: ReasonAttachmentId[];
  scope: ReasonMediaScope;
  compact?: boolean;
  openLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  if (!ids?.length) return null;
  const files = ids.map((id) => <ReasonMediaFile key={id} scope={scope} id={id} compact={compact} />);
  if (compact)
    return (
      <div className="grid min-w-0 gap-3" aria-label="Anexos do motivo">
        {files}
      </div>
    );
  if (openLabel)
    return (
      <div className="min-w-0 space-y-2">
        <Button type="button" variant="ghost" aria-expanded={open}
          className="min-h-11 max-w-full justify-start gap-1.5 whitespace-normal px-0 text-left font-semibold text-[#515735] dark:text-[#dce5c1]"
          onClick={() => setOpen((value) => !value)}>
          <Paperclip className="size-4 shrink-0" aria-hidden="true" />
          {openLabel}
        </Button>
        {open && files}
      </div>
    );
  return (
    <details
      className="min-w-0 space-y-2"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="font-semibold">
        Anexos do motivo · {ids.length}
      </summary>
      {open && files}
    </details>
  );
}
