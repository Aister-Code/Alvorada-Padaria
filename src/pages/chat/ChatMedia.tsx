import { useEffect, useState } from "react";
import { FileText, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CompactMedia } from "./CompactMedia";
import {
  chatFileKind,
  fetchChatMedia,
  type ChatAttachment,
  type SharedChatScope,
} from "./api";

export function ChatMedia({
  file,
  attachment,
  scope,
  compact,
}: {
  file?: File;
  attachment?: ChatAttachment;
  scope?: SharedChatScope;
  compact?: {
    title: string;
    onRemove?: () => void;
    disabled?: boolean;
    durationMs?: number;
  };
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const kind = attachment?.kind ?? (file ? chatFileKind(file) : null);
  const name = attachment?.fileName ?? file?.name ?? "Arquivo";
  const attachmentId = attachment?.attachmentId;
  const scopeKey = JSON.stringify(scope);
  useEffect(() => {
    const controller = new AbortController();
    let alive = true;
    let objectUrl: string | null = null;
    setUrl(null);
    setError(false);
    const source = file
      ? Promise.resolve(file)
      : attachmentId && scopeKey !== undefined
        ? fetchChatMedia(
            JSON.parse(scopeKey) as SharedChatScope,
            attachmentId,
            controller.signal,
          )
        : Promise.reject(new Error("media_missing"));
    void source
      .then((blob) => {
        if (!alive) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (alive) setError(true);
      });
    return () => {
      alive = false;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file, attachmentId, scopeKey]);
  if (error) return <p role="alert">Não foi possível abrir o arquivo.</p>;
  if (!url) return <p role="status">Carregando arquivo...</p>;
  if (compact && kind && kind !== "document")
    return <CompactMedia url={url} kind={kind} name={name} {...compact} />;
  return (
    <figure className="min-w-0 space-y-2">
      {kind === "image" && (
        <img
          src={url}
          alt={name}
          className="max-h-80 max-w-full rounded-[10px] object-contain"
        />
      )}
      {kind === "audio" && (
        <audio
          controls
          preload="metadata"
          src={url}
          aria-label={`Áudio: ${name}`}
          className="max-w-full"
        />
      )}
      {kind === "video" && (
        <video
          controls
          preload="metadata"
          playsInline
          src={url}
          aria-label={`Vídeo: ${name}`}
          className="max-h-80 max-w-full rounded-[10px]"
        />
      )}
      {kind === "document" && (
        <div className="flex min-w-0 items-center gap-2">
          <FileText aria-hidden="true" className="h-6 w-6 shrink-0" />
          <span className="min-w-0 break-words">{name}</span>
        </div>
      )}
      <figcaption className="flex min-w-0 flex-wrap items-center gap-2 text-[length:var(--catalog-text-sm,14px)]">
        {kind !== "document" && (
          <span className="min-w-0 flex-1 break-words">{name}</span>
        )}
        <Button
          asChild
          variant="ghost"
          className="min-h-11 shrink-0 px-2 text-[length:inherit]"
        >
          <a
            href={url}
            download={name}
            rel="noopener noreferrer"
            aria-label={`Baixar ${name}`}
          >
            <Download aria-hidden="true" className="h-4 w-4" />
            Baixar
          </a>
        </Button>
      </figcaption>
    </figure>
  );
}
