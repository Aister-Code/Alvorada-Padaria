import type { ChatConversation } from "@/convex/chat/nativeContracts";

export type ConversationState = "unstarted" | "pending" | "active" | "done";
export const conversationStyles = {
  unstarted: {
    label: "Não iniciada",
    icon: "text-[#65675d] dark:text-[#bbbcae]",
    badge: "bg-[#efeee7] text-[#65675d] dark:bg-[#292b23] dark:text-[#bbbcae]",
  },
  pending: {
    label: "A responder",
    icon: "text-[#a34319] dark:text-[#ffb68c]",
    badge: "bg-[#fff0e4] text-[#a34319] dark:bg-[#3a291e] dark:text-[#ffb68c]",
  },
  active: {
    label: "Em atendimento",
    icon: "text-[#245e98] dark:text-[#9bc5fb]",
    badge: "bg-[#e9f1fa] text-[#245e98] dark:bg-[#1b2b3b] dark:text-[#9bc5fb]",
  },
  done: {
    label: "Atendido",
    icon: "text-[#2e6b4b] dark:text-[#9dd7b2]",
    badge: "bg-[#e9f4ec] text-[#2e6b4b] dark:bg-[#203729] dark:text-[#9dd7b2]",
  },
} as const;
export function conversationState(
  data: Pick<ChatConversation, "status"> &
    Partial<Pick<ChatConversation, "unreadCount">>,
): ConversationState {
  if ((data.unreadCount ?? 0) > 0) return "pending";
  return data.status ?? "unstarted";
}
