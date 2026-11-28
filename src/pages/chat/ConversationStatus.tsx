import { CheckCheck } from "lucide-react";
import type { ChatConversation } from "@/convex/chat/nativeContracts";
import {
  conversationState,
  conversationStyles,
} from "./conversationPresentation";

export function ConversationStatus({
  data,
  reply = true,
}: {
  data: Pick<ChatConversation, "status"> &
    Partial<
      Pick<ChatConversation, "unreadCount" | "lastReply" | "responsibleName">
    >;
  reply?: boolean;
}) {
  const state = conversationState(data);
  return (
    <span className="block min-w-0 space-y-1" data-conversation-state={state}>
      <span
        className={`inline-flex max-w-full items-center gap-1.5 rounded-md px-2 py-1 text-[length:var(--catalog-text-sm)] font-bold ${conversationStyles[state].badge}`}
      >
        {(data.unreadCount ?? 0) > 0 && (
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 shrink-0 rounded-full bg-current"
          />
        )}
        {conversationStyles[state].label}
      </span>
      {reply && data.lastReply ? (
        <span className="block break-words text-[length:var(--catalog-text-sm)] text-[#65675d] dark:text-[#bbbcae]">
          {data.lastReply.authorName} respondeu ·{" "}
          {data.lastReply.seen ? (
            <>
              <CheckCheck
                aria-hidden="true"
                className="inline h-4 w-4 text-[#2e6b4b] dark:text-[#9dd7b2]"
              />{" "}
              visualizada pelo cliente
            </>
          ) : (
            "aguardando leitura do cliente"
          )}
        </span>
      ) : reply && data.responsibleName ? (
        <span className="block break-words text-[length:var(--catalog-text-sm)]">
          {data.responsibleName}
        </span>
      ) : null}
    </span>
  );
}
