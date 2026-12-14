import { useEffect, useRef, useState } from "react";
import { DropdownMenu } from "radix-ui";
import { Download, Ellipsis, Pause, Play, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";

const clock = (seconds: number) =>
  Number.isFinite(seconds) && seconds > 0
    ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`
    : "0:00";

function AudioMessage({
  url,
  title,
  durationMs,
}: {
  url: string;
  title: string;
  durationMs?: number;
}) {
  const player = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false),
    [duration, setDuration] = useState((durationMs ?? 0) / 1000),
    [position, setPosition] = useState(0),
    [error, setError] = useState("");
  function syncDuration() {
    const element = player.current;
    if (!element) return;
    // Some recorder WebM files report Infinity until their local blob is buffered.
    const seconds = Number.isFinite(element.duration)
      ? element.duration
      : element.buffered.length
        ? element.buffered.end(element.buffered.length - 1)
        : 0;
    if (Number.isFinite(seconds) && seconds > 0) setDuration(seconds);
  }
  return (
    <div className="min-w-0">
      <audio
        ref={player}
        src={url}
        preload="metadata"
        aria-label={title}
        onLoadedMetadata={syncDuration}
        onDurationChange={syncDuration}
        onProgress={syncDuration}
        onCanPlay={syncDuration}
        onTimeUpdate={() => setPosition(player.current?.currentTime ?? 0)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          if (player.current && player.current.currentTime > 0)
            setDuration(player.current.currentTime);
        }}
        onError={() => setError("Não foi possível reproduzir o áudio.")}
      />
      <div className="flex min-w-0 items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-11 shrink-0 rounded-full bg-primary/10"
          aria-label={playing ? "Pausar áudio" : "Reproduzir áudio"}
          onClick={async () => {
            if (!player.current) return;
            if (playing) player.current.pause();
            else {
              setError("");
              try {
                await player.current.play();
              } catch {
                setError(
                  "Não foi possível reproduzir o áudio. Tente novamente.",
                );
              }
            }
          }}
        >
          {playing ? <Pause className="size-5" /> : <Play className="size-5" />}
        </Button>
        <div className="min-w-0 flex-1">
          <input
            type="range"
            aria-label="Posição do áudio"
            min={0}
            max={Number.isFinite(duration) && duration > 0 ? duration : 0}
            step={0.1}
            value={position}
            disabled={!Number.isFinite(duration) || duration <= 0}
            className="h-11 w-full accent-primary"
            onChange={(event) => {
              const value = Number(event.target.value);
              if (player.current) player.current.currentTime = value;
              setPosition(value);
            }}
          />
          <p className="-mt-2 pb-1 text-xs tabular-nums text-muted-foreground">
            {clock(position)} / {duration > 0 ? clock(duration) : "--:--"}
          </p>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

/** Shared compact presentation; URL ownership and private fetching stay in ChatMedia. */
export function CompactMedia({
  url,
  kind,
  name,
  title,
  onRemove,
  disabled = false,
  durationMs,
}: {
  url: string;
  kind: "image" | "audio" | "video";
  name: string;
  title: string;
  onRemove?: () => void;
  disabled?: boolean;
  durationMs?: number;
}) {
  const [expanded, setExpanded] = useState(false);
  useEffect(() => setExpanded(false), [url]);
  return (
    <figure
      className="min-w-0 rounded-2xl bg-black/[0.035] p-3 dark:bg-white/[0.06]"
      data-compact-media
    >
      <div className="flex min-w-0 items-start gap-1">
        <figcaption className="min-w-0 flex-1 self-center break-words text-[length:var(--catalog-text-sm,14px)] font-medium">
          {title}
        </figcaption>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-11 shrink-0"
              aria-label={`Opções de ${title}`}
              disabled={disabled}
            >
              <Ellipsis className="size-5" />
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={4}
              className="z-[100] min-w-44 rounded-xl bg-popover p-1 text-popover-foreground shadow-lg"
            >
              <DropdownMenu.Item asChild>
                <a
                  href={url}
                  download={name}
                  className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm outline-none focus:bg-accent"
                  aria-label={`Baixar ${name}`}
                >
                  <Download className="size-4" /> Baixar
                </a>
              </DropdownMenu.Item>
              {onRemove && (
                <DropdownMenu.Item
                  disabled={disabled}
                  onSelect={onRemove}
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm outline-none focus:bg-accent"
                  aria-label={`Remover ${name}`}
                >
                  <Trash2 className="size-4" /> Remover
                </DropdownMenu.Item>
              )}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
      {kind === "audio" ? (
        <AudioMessage
          key={url}
          url={url}
          title={title}
          durationMs={durationMs}
        />
      ) : (
        <>
          <button
            type="button"
            className="relative block min-h-11 w-full overflow-hidden rounded-xl focus-visible:outline-2 focus-visible:outline-primary"
            onClick={() => setExpanded(true)}
            aria-label={`Abrir ${title}`}
          >
            {kind === "image" ? (
              <img
                src={url}
                alt={title}
                className="max-h-36 w-full object-cover"
              />
            ) : (
              <>
                <video
                  src={url}
                  preload="metadata"
                  playsInline
                  muted
                  className="max-h-36 w-full object-cover"
                />
                <span className="absolute inset-0 flex items-center justify-center">
                  <Play className="size-11 rounded-full bg-black/50 p-3 text-white" />
                </span>
              </>
            )}
          </button>
          <OperationalDialog
            open={expanded}
            title={title}
            onClose={() => setExpanded(false)}
            compact
          >
            {expanded &&
              (kind === "image" ? (
                <img
                  src={url}
                  alt={title}
                  className="max-h-[65dvh] w-full object-contain"
                />
              ) : (
                <video
                  src={url}
                  controls
                  playsInline
                  preload="metadata"
                  aria-label={title}
                  className="max-h-[65dvh] w-full"
                />
              ))}
          </OperationalDialog>
        </>
      )}
    </figure>
  );
}
