import { useRef, useEffect, useState } from "react";
import { useQuery } from "convex/react";
import { ChevronRight, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { ConversationStatus } from "./ConversationStatus";
import {
  conversationState,
  conversationStyles,
} from "./conversationPresentation";
import {
  chatInbox,
  type ChatConversation,
  type ChatTarget,
  type SharedChatScope,
} from "./api";

export function Inbox({
  credential,
  unit,
  onOpen,
}: {
  credential: string;
  unit: string;
  onOpen: (target: ChatTarget) => void;
}) {
  return (
    <InboxContents
      key={`${credential}:${unit}`}
      scope={{ audience: "operator", credential, unit }}
      onOpen={onOpen}
    />
  );
}
function InboxContents({
  scope,
  onOpen,
}: {
  scope: SharedChatScope;
  onOpen: (target: ChatTarget) => void;
}) {
  const [cursors, setCursors] = useState<Array<string | null>>([null]);
  const [pages, setPages] = useState<
    Record<
      number,
      { page: ChatConversation[]; isDone: boolean; continueCursor: string }
    >
  >({});
  const rows = new Map<string, ChatConversation>();
  Object.entries(pages)
    .sort(([a], [b]) => Number(a) - Number(b))
    .forEach(([, page]) =>
      page.page.forEach((row) => {
        if (row.threadId) rows.set(row.threadId, row);
      }),
    );
  const last = pages[cursors.length - 1];
  return (
    <section
      aria-label="Conversas com clientes"
      className={`min-w-0 space-y-2 ${catalogReadingTextClassName}`}
    >
      {cursors.map((cursor, index) => (
        <InboxPage
          key={`${index}:${cursor}`}
          scope={scope}
          cursor={cursor}
          onData={(data) =>
            setPages((current) =>
              JSON.stringify(current[index]) === JSON.stringify(data)
                ? current
                : { ...current, [index]: data },
            )
          }
        />
      ))}
      {last && !rows.size && (
        <p className="py-4">Nenhuma conversa nesta unidade.</p>
      )}
      {[...rows.values()].map((row) => (
        <button
          type="button"
          key={row.threadId}
          onClick={() => {
            if (row.threadId)
              onOpen({ kind: "thread", threadId: row.threadId });
          }}
          className="flex min-h-11 w-full min-w-0 items-center gap-3 rounded-[14px] border-[1.5px] border-[#aaa995] bg-white p-3 text-left focus-visible:outline-2 focus-visible:outline-primary dark:border-[#898776] dark:bg-card"
        >
          <MessageCircle
            aria-hidden="true"
            className={`h-5 w-5 shrink-0 ${conversationStyles[conversationState(row)].icon}`}
          />
          <span className="min-w-0 flex-1">
            <strong className="block break-words">{row.name}</strong>
            <ConversationStatus data={row} />
            {row.lastMessage && (
              <span className="mt-1 block line-clamp-2 break-words">
                {row.lastMessage.text ||
                  {
                    image: "Imagem",
                    audio: "Áudio",
                    video: "Vídeo",
                    document: "Documento",
                    text: "Mensagem",
                  }[row.lastMessage.kind]}
              </span>
            )}
          </span>
          {row.unreadCount > 0 && (
            <span
              aria-label="Resposta pendente"
              className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#f04a2a]"
            />
          )}
          {row.unreadCount > 0 && (
            <span
              aria-label={`${row.unreadCount} mensagens não lidas`}
              className="shrink-0 font-bold tabular-nums text-[#b43b17] dark:text-[#ff9f77]"
            >
              {row.unreadCount}
            </span>
          )}
          <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0" />
        </button>
      ))}
      {last && !last.isDone && (
        <Button
          type="button"
          variant="ghost"
          className="min-h-11 w-full text-[length:inherit]"
          onClick={() =>
            setCursors((current) => [...current, last.continueCursor])
          }
        >
          Mais conversas
        </Button>
      )}
    </section>
  );
}
function InboxPage({
  scope,
  cursor,
  onData,
}: {
  scope: SharedChatScope;
  cursor: string | null;
  onData: (data: {
    page: ChatConversation[];
    isDone: boolean;
    continueCursor: string;
  }) => void;
}) {
  const data = useQuery(chatInbox, {
    scope,
    paginationOpts: { numItems: 20, cursor },
  });
  const callback = useRef(onData);
  callback.current = onData;
  const payload = JSON.stringify(data);
  useEffect(() => {
    if (payload) callback.current(JSON.parse(payload));
  }, [payload]);
  return data === undefined ? (
    <p role="status">Carregando conversas...</p>
  ) : null;
}
