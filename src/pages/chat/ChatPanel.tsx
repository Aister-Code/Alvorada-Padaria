import {
  Component,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { useMutation, useQuery } from "convex/react";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { Dialog } from "radix-ui";
import { Mic, Paperclip, Send, Square, Trash2 } from "lucide-react";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import {
  CatalogReadingSurface,
  HeaderSurfaceCloseButton,
} from "../catalog/page";
import { CatalogPanelHeader } from "../catalog/_components/CatalogPanelHeader";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { ChatMedia } from "./ChatMedia";
import { ConversationStatus } from "./ConversationStatus";
import { useAudioRecorder } from "./useAudioRecorder";
import {
  chatCancelUpload,
  chatContentType,
  chatConversation,
  chatFileKind,
  chatMarkRead,
  chatMessages,
  chatOperationId,
  chatPrepareUpload,
  chatSend,
  chatSetStatus,
  nativeChatFileAccept,
  uploadChatMedia,
  type ChatMessage,
  type ChatTarget,
  type SharedChatScope,
} from "./api";

type Props = {
  scope: SharedChatScope;
  target: ChatTarget;
  onClose: () => void;
};
type FileDraft = {
  file: File;
  durationMs?: number;
  attachmentId?: Id<"erpChatAttachments">;
  uploaded?: boolean;
  uploadOperationId: string;
};
const CHAT_AUDIO_ACCEPT = nativeChatFileAccept
  .split(",")
  .filter((type) => type.startsWith("audio/"))
  .join(",");
function readingStyle(): CSSProperties {
  const source =
    document.activeElement instanceof Element
      ? getComputedStyle(document.activeElement)
      : getComputedStyle(document.body);
  const names = [
    "--catalog-text-scale",
    "--catalog-reading-text",
    "--catalog-reading-leading",
    "--catalog-text-sm",
    "--catalog-text-lg",
    "--catalog-text-title",
    "--catalog-text-body",
  ];
  return Object.fromEntries(
    names
      .map((name) => [name, source.getPropertyValue(name)])
      .filter(([, value]) => value.trim()),
  ) as CSSProperties;
}
class ChatReadBoundary extends Component<
  { children: ReactNode; onFailure: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFailure();
  }
  render() {
    return this.state.failed ? (
      <p role="alert" className="p-4">
        Não foi possível abrir a conversa. Feche o painel e confira seu acesso.
      </p>
    ) : (
      this.props.children
    );
  }
}

export function ChatPanel(props: Props) {
  const [busy, setBusy] = useState(false);
  const [style] = useState(readingStyle);
  const [viewport, setViewport] = useState<{
    top: number;
    height: number;
  } | null>(null);
  const previousFocus = useRef(
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null,
  );
  useEffect(() => {
    const visual = window.visualViewport;
    const refresh = () =>
      setViewport(
        visual && window.innerWidth < 640
          ? { top: visual.offsetTop, height: visual.height }
          : null,
      );
    refresh();
    visual?.addEventListener("resize", refresh);
    visual?.addEventListener("scroll", refresh);
    window.addEventListener("resize", refresh);
    return () => {
      visual?.removeEventListener("resize", refresh);
      visual?.removeEventListener("scroll", refresh);
      window.removeEventListener("resize", refresh);
    };
  }, []);
  const close = () => {
    if (!busy) props.onClose();
  };
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[200] bg-black/40" />
        <CatalogReadingSurface>
          <Dialog.Content
            aria-describedby={undefined}
            aria-busy={busy}
            onEscapeKeyDown={(event) => {
              if (busy) event.preventDefault();
            }}
            onPointerDownOutside={(event) => {
              if (busy) event.preventDefault();
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              if (previousFocus.current?.isConnected)
                previousFocus.current.focus();
            }}
            style={{
              ...style,
              ...(viewport
                ? {
                    top: viewport.top,
                    height: viewport.height,
                    maxHeight: viewport.height,
                  }
                : {}),
            }}
            className={`fixed inset-y-0 left-1/2 z-[201] flex h-dvh w-full max-w-2xl -translate-x-1/2 flex-col overflow-hidden bg-[#fbfaf7] text-[#26281f] shadow-2xl outline-none sm:inset-y-4 sm:h-[calc(100dvh-2rem)] sm:rounded-[16px] sm:border sm:border-[#aaa995] dark:bg-card dark:text-[#f7f2ec] ${catalogReadingTextClassName}`}
          >
            <Dialog.Title className="sr-only">Conversa</Dialog.Title>
            <div className="shrink-0 bg-[#515735] text-[#f7c6a8]">
              <CatalogPanelHeader
                title="Conversa"
                onBack={close}
                backLabel="Fechar conversa"
                backDisabled={busy}
                actions={
                  <div
                    inert={busy || undefined}
                    className="[&_button]:text-[#f7c6a8]"
                  >
                    <HeaderSurfaceCloseButton onClose={close} />
                  </div>
                }
              />
            </div>
            <ChatReadBoundary
              key={JSON.stringify([props.scope, props.target])}
              onFailure={() => setBusy(false)}
            >
              <Conversation {...props} onBusy={setBusy} />
            </ChatReadBoundary>
          </Dialog.Content>
        </CatalogReadingSurface>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Conversation({
  scope,
  target,
  onBusy,
}: Props & { onBusy: (value: boolean) => void }) {
  const feedback = useCatalogOperationFeedback();
  const data = useQuery(chatConversation, { scope, target });
  const page = useQuery(
    chatMessages,
    data?.threadId
      ? {
          scope,
          threadId: data.threadId,
          paginationOpts: { numItems: 30, cursor: null },
        }
      : "skip",
  );
  const send = useMutation(chatSend),
    markRead = useMutation(chatMarkRead),
    setStatus = useMutation(chatSetStatus);
  const prepare = useMutation(chatPrepareUpload),
    cancelUpload = useMutation(chatCancelUpload);
  const [text, setText] = useState("");
  const [attachment, setAttachment] = useState<FileDraft | null>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<string | null>(null);
  const [cursors, setCursors] = useState<string[]>([]);
  const [olderPages, setOlderPages] = useState<
    Record<
      string,
      { page: ChatMessage[]; isDone: boolean; continueCursor: string }
    >
  >({});
  const fileInput = useRef<HTMLInputElement>(null),
    scroll = useRef<HTMLDivElement>(null),
    end = useRef<HTMLDivElement>(null);
  const mounted = useRef(true),
    inFlight = useRef(false),
    abort = useRef<AbortController | null>(null);
  const scopeKey = JSON.stringify(scope);
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const atBottom = useRef(true);
  const positionedThread = useRef<string | null>(null);
  const currentAttachment = useRef<FileDraft | null>(null);
  const lastRead = useRef(0);
  const intent = useRef<{ payload: string; operationId: string } | null>(null);
  const audio = useAudioRecorder();
  currentAttachment.current = attachment;
  useEffect(() => {
    onBusy(busy);
  }, [busy, onBusy]);
  useEffect(() => {
    mounted.current = true;
    const activeScope = scopeRef.current;
    return () => {
      mounted.current = false;
      abort.current?.abort();
      const item = currentAttachment.current;
      if (item?.attachmentId)
        void cancelUpload({
          scope: activeScope,
          attachmentId: item.attachmentId,
        }).catch(() => {});
    };
  }, [cancelUpload, scopeKey]);
  useEffect(() => {
    setCursors([]);
    setOlderPages({});
    lastRead.current = 0;
  }, [data?.threadId]);
  useEffect(() => {
    if (audio.file) {
      setAttachment({
        file: audio.file,
        durationMs: audio.durationMs,
        uploadOperationId: chatOperationId(),
      });
      setError(null);
    }
  }, [audio.file, audio.durationMs]);
  const visibleMessages = new Map<string, ChatMessage>();
  for (const message of [
    ...Object.values(olderPages).flatMap((item) => item.page),
    ...(page?.page ?? []),
  ])
    visibleMessages.set(message.messageId, message);
  const messages = [...visibleMessages.values()].sort((a, b) => a.seq - b.seq);
  const lastSeq = page?.page[0]?.seq ?? 0;
  useEffect(() => {
    const container = scroll.current;
    if (
      container &&
      (positionedThread.current !== data?.threadId || atBottom.current)
    ) {
      end.current?.scrollIntoView?.({ block: "end" });
      positionedThread.current = data?.threadId ?? null;
      atBottom.current = true;
    }
  }, [data?.threadId, lastSeq]);
  useEffect(() => {
    const read = () => {
      if (
        !data?.threadId ||
        !lastSeq ||
        !atBottom.current ||
        document.visibilityState !== "visible" ||
        lastSeq <= lastRead.current
      )
        return;
      const previous = lastRead.current;
      lastRead.current = lastSeq;
      void markRead({
        scope,
        threadId: data.threadId,
        throughSeq: lastSeq,
      }).catch(() => {
        if (lastRead.current === lastSeq) lastRead.current = previous;
      });
    };
    const onScroll = () => {
      const container = scroll.current;
      atBottom.current =
        !container ||
        container.scrollHeight - container.scrollTop - container.clientHeight <
          100;
      read();
    };
    read();
    document.addEventListener("visibilitychange", read);
    scroll.current?.addEventListener("scroll", onScroll);
    const container = scroll.current;
    return () => {
      document.removeEventListener("visibilitychange", read);
      container?.removeEventListener("scroll", onScroll);
    };
  }, [data?.threadId, lastSeq, markRead, scope]);
  async function removeAttachment() {
    const item = currentAttachment.current;
    setAttachment(null);
    audio.cancel();
    if (item?.attachmentId) {
      try {
        await cancelUpload({ scope, attachmentId: item.attachmentId });
      } catch {
        /* An acknowledged send may already own this file; it is never deleted from a message. */
      }
    }
  }
  function pickFile(file: File | undefined) {
    if (!file) return;
    try {
      chatFileKind(file);
      void removeAttachment();
      setAttachment({ file, uploadOperationId: chatOperationId() });
      setError(null);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível escolher o arquivo.",
      );
    }
  }
  async function submit() {
    if (
      inFlight.current ||
      audio.recording ||
      audio.starting ||
      (!text.trim() && !attachment) ||
      !data
    )
      return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    const body = text.trim();
    const selected = attachment;
    const payload = JSON.stringify([
      body,
      selected?.file.name,
      selected?.file.size,
      selected?.file.lastModified,
      selected?.uploadOperationId,
    ]);
    if (intent.current?.payload !== payload)
      intent.current = { payload, operationId: chatOperationId() };
    try {
      let attachmentId = selected?.attachmentId;
      if (selected) {
        if (!attachmentId) {
          const reservation = await prepare({
            scope,
            target,
            kind: chatFileKind(selected.file),
            contentType: chatContentType(selected.file.type),
            size: selected.file.size,
            fileName: selected.file.name,
          });
          attachmentId = reservation.attachmentId;
          selected.attachmentId = attachmentId;
          if (!mounted.current) {
            void cancelUpload({ scope, attachmentId }).catch(() => {});
            return;
          }
          if (mounted.current) setAttachment({ ...selected });
        }
        if (!selected.uploaded) {
          abort.current = new AbortController();
          await uploadChatMedia(
            scope,
            attachmentId,
            selected.file,
            selected.uploadOperationId,
            selected.durationMs,
            abort.current.signal,
          );
          selected.uploaded = true;
          if (!mounted.current) return;
          if (mounted.current) setAttachment({ ...selected });
        }
      }
      await send({
        scope,
        target,
        text: body,
        ...(attachmentId ? { attachmentId } : {}),
        operationId: intent.current!.operationId,
      });
      if (mounted.current) {
        setText("");
        setAttachment(null);
        audio.cancel();
        intent.current = null;
      }
    } catch (cause) {
      if (mounted.current)
        feedback.show({
          kind: "error",
          message:
            cause instanceof Error && !cause.message.includes("[CONVEX")
              ? cause.message
              : "Não foi possível enviar. Confira a conexão e tente novamente.",
        });
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  async function changeStatus(status: "pending" | "active" | "done") {
    if (!data?.threadId || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      await setStatus({
        scope,
        threadId: data.threadId,
        status,
        expectedVersion: data.version,
      });
    } catch {
      if (mounted.current)
        feedback.show({
          kind: "error",
          message:
            "Não foi possível atualizar o atendimento. Confira o responsável e tente novamente.",
        });
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  if (data === undefined)
    return (
      <p role="status" className="p-4">
        Abrindo conversa...
      </p>
    );
  if (data === null)
    return (
      <p role="alert" className="p-4">
        Esta conversa não está disponível para seu acesso.
      </p>
    );
  const lastHistory = cursors.length ? olderPages[cursors.at(-1)!] : page;
  const historyCursor =
    lastHistory && !lastHistory.isDone ? lastHistory.continueCursor : null;
  return (
    <>
      {feedback.node}
      <div className="flex min-w-0 shrink-0 flex-wrap items-center gap-2 border-b border-[#b9b6a7] px-3 py-2 dark:border-[#777465]">
        <div className="min-w-0 flex-1">
          <p className="break-words font-bold">
            {scope.audience === "customer" ? "Alvorada" : data.name}
          </p>
          <ConversationStatus
            data={data}
            reply={scope.audience === "operator"}
          />
        </div>
        {scope.audience === "operator" && data.threadId && (
          <div className="flex flex-wrap gap-1">
            <Button
              variant="ghost"
              disabled={busy}
              className="min-h-11 text-[length:inherit]"
              onClick={() => void changeStatus("active")}
            >
              Assumir
            </Button>
            <Button
              variant="ghost"
              disabled={busy || data.status !== "active"}
              className="min-h-11 text-[length:inherit]"
              onClick={() => void changeStatus("done")}
            >
              Atendido
            </Button>
          </div>
        )}
      </div>
      <div
        ref={scroll}
        role="log"
        aria-label="Mensagens da conversa"
        aria-live="polite"
        aria-relevant="additions"
        className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3"
      >
        {historyCursor && (
          <Button
            variant="ghost"
            className="min-h-11 w-full text-[length:inherit]"
            onClick={() =>
              setCursors((current) =>
                current.includes(historyCursor)
                  ? current
                  : [...current, historyCursor],
              )
            }
          >
            Mensagens anteriores
          </Button>
        )}
        {cursors.map((cursor) => (
          <HistoryPage
            key={cursor}
            scope={scope}
            threadId={data.threadId!}
            cursor={cursor}
            onData={(result) =>
              setOlderPages((current) =>
                JSON.stringify(current[cursor]) === JSON.stringify(result)
                  ? current
                  : { ...current, [cursor]: result },
              )
            }
          />
        ))}
        {data.threadId && page === undefined && (
          <p role="status">Carregando mensagens...</p>
        )}
        {!data.threadId && (
          <p className="py-6 text-center">
            {scope.audience === "operator"
              ? "Envie uma mensagem para conversar com o cliente."
              : "Envie uma mensagem para falar com o atendimento."}
          </p>
        )}
        {messages.map((message) => (
          <article
            key={message.messageId}
            className={`max-w-[92%] space-y-2 rounded-[14px] border p-3 ${message.authorKind === scope.audience ? "ml-auto border-[#515735] bg-[#515735] text-[#fff4e8]" : "mr-auto border-[#b9b6a7] bg-white dark:border-[#777465] dark:bg-[#26291f]"}`}
          >
            <p className="font-bold text-[length:var(--catalog-text-sm)]">
              {message.authorName}
            </p>
            {message.text && (
              <p className="whitespace-pre-wrap break-words">{message.text}</p>
            )}
            {message.attachment && (
              <ChatMedia scope={scope} attachment={message.attachment} />
            )}
            <time
              dateTime={new Date(message.createdAt).toISOString()}
              className="block text-right text-[length:var(--catalog-text-sm)] tabular-nums"
            >
              {new Date(message.createdAt).toLocaleTimeString("pt-BR", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </time>
          </article>
        ))}
        <div ref={end} />
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        className="shrink-0 space-y-2 border-t border-[#b9b6a7] bg-[#fbfaf7] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-[#777465] dark:bg-card"
      >
        {attachment && (
          <section
            aria-label="Arquivo antes do envio"
            className="max-h-[35dvh] space-y-2 overflow-y-auto rounded-[12px] border border-[#b9b6a7] p-2 dark:border-[#777465]"
          >
            <div className="flex items-center justify-between gap-2">
              <strong>Prévia</strong>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={busy}
                className="h-11 w-11"
                aria-label="Remover arquivo"
                onClick={() => void removeAttachment()}
              >
                <Trash2 aria-hidden="true" className="h-5 w-5" />
              </Button>
            </div>
            <ChatMedia file={attachment.file} />
          </section>
        )}
        {audio.recording && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2"
          >
            <span>Gravando · {audio.seconds}s / 120s</span>
            <Button
              type="button"
              variant="ghost"
              className="min-h-11 text-[length:inherit]"
              onClick={audio.cancel}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 text-[length:inherit]"
              onClick={audio.stop}
            >
              <Square aria-hidden="true" className="h-4 w-4" />
              Concluir gravação
            </Button>
          </div>
        )}
        {(error || audio.error) && (
          <p
            role="alert"
            className="break-words font-semibold text-red-700 dark:text-red-300"
          >
            {error ?? audio.error}
          </p>
        )}
        {audio.error && (
          <Button
            type="button"
            variant="ghost"
            disabled={busy}
            className="min-h-11 text-[length:inherit]"
            onClick={() => {
              if (fileInput.current) {
                fileInput.current.accept = CHAT_AUDIO_ACCEPT;
                fileInput.current.click();
              }
            }}
          >
            Escolher arquivo de áudio
          </Button>
        )}
        <input
          ref={fileInput}
          type="file"
          accept={nativeChatFileAccept}
          className="sr-only"
          tabIndex={-1}
          aria-label="Escolher arquivo para a conversa"
          disabled={busy || audio.recording}
          onChange={(event) => {
            pickFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <label className="sr-only" htmlFor="native-chat-message">
          Mensagem
        </label>
        <textarea
          id="native-chat-message"
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={2}
          maxLength={4000}
          placeholder="Mensagem"
          disabled={busy}
          className="max-h-32 min-h-14 w-full resize-none rounded-[10px] border border-[#aaa995] bg-white px-3 py-2 text-[length:max(16px,var(--catalog-reading-text,17px))] leading-snug outline-none focus:ring-2 focus:ring-[#515735]/35 dark:border-[#898776] dark:bg-[#26291f]"
        />
        <div className="flex min-w-0 items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={busy || audio.recording || audio.starting}
            className="h-11 w-11 shrink-0"
            aria-label="Anexar arquivo"
            onClick={() => {
              if (fileInput.current) {
                fileInput.current.accept = nativeChatFileAccept;
                fileInput.current.click();
              }
            }}
          >
            <Paperclip aria-hidden="true" className="h-5 w-5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={busy || audio.recording || audio.starting}
            className="h-11 w-11 shrink-0"
            aria-label="Gravar áudio"
            onClick={() => {
              void removeAttachment();
              void audio.start();
            }}
          >
            <Mic aria-hidden="true" className="h-5 w-5" />
          </Button>
          <Button
            type="submit"
            disabled={
              busy ||
              audio.recording ||
              audio.starting ||
              (!text.trim() && !attachment)
            }
            className="ml-auto min-h-11 min-w-0 flex-1 bg-[#f04a2a] text-[length:inherit] font-bold text-white hover:bg-[#df3e21]"
          >
            <Send aria-hidden="true" className="h-5 w-5" />
            {busy ? "Enviando..." : "Enviar"}
          </Button>
        </div>
      </form>
    </>
  );
}
function HistoryPage({
  scope,
  threadId,
  cursor,
  onData,
}: {
  scope: SharedChatScope;
  threadId: Id<"erpChatThreads">;
  cursor: string;
  onData: (page: {
    page: ChatMessage[];
    isDone: boolean;
    continueCursor: string;
  }) => void;
}) {
  const result = useQuery(chatMessages, {
    scope,
    threadId,
    paginationOpts: { numItems: 30, cursor },
  });
  const callback = useRef(onData);
  callback.current = onData;
  const payload = JSON.stringify(result);
  useEffect(() => {
    if (payload) callback.current(JSON.parse(payload));
  }, [payload]);
  return result === undefined ? (
    <p role="status">Carregando mensagens anteriores...</p>
  ) : null;
}
