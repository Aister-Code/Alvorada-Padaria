import { useQuery } from "convex/react";
import { createPortal } from "react-dom";
import { useEffect } from "react";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { chatConversation } from "@/pages/chat/api";
import { useNativeChat } from "@/pages/chat/NativeChatProvider";
import { catalogReadingTextClassName } from "./CatalogChoicePrimitives";
import { useOrderCardControls } from "./OrderSummaryCard";
import { ConversationStatus } from "@/pages/chat/ConversationStatus";
import { operationalWhatsAppHref } from "./OperationalOrderFacts";
import {
  conversationState,
  conversationStyles,
} from "@/pages/chat/conversationPresentation";

export function OperationalOrderContact({
  credential,
  unit,
  order,
  protocol,
  presentation = "tools",
  expanded = false,
}: {
  credential: string;
  unit: string;
  order: BasketOrder;
  protocol: string;
  presentation?: "tools" | "status";
  expanded?: boolean;
}) {
  const scope = { audience: "operator" as const, credential, unit };
  const target = { kind: "order" as const, order };
  const data = useQuery(chatConversation, { scope, target });
  const { openChat } = useNativeChat();
  const card = useOrderCardControls();
  const phoneHost = presentation === "tools" ? card?.phoneHost : null;
  const reportVisible = card?.setContactVisible;
  const visible = presentation === "tools" && Boolean(data) && !phoneHost;
  useEffect(() => {
    if (!reportVisible || presentation !== "tools") return;
    reportVisible(visible);
    return () => reportVisible(false);
  }, [reportVisible, presentation, visible]);
  // The server proves context and order access; a phone never creates a bridge.
  if (!data) return null;
  // The phone line now opens WhatsApp explicitly; native chat retains its own
  // status and tools controls without replacing the number or its destination.
  if (
    presentation === "tools" &&
    phoneHost &&
    operationalWhatsAppHref(card?.phone)
  )
    return null;
  const pending = data.pending;
  const state = conversationState(data);
  if (presentation === "tools") {
    const button = (
      <Button
        type="button"
        size={phoneHost ? "default" : "icon"}
        variant={!phoneHost && card?.cleanReception ? "contextual" : "ghost"}
        className={
          phoneHost
            ? `relative h-auto min-h-11 max-w-full justify-start gap-2 whitespace-normal px-0 py-0 text-left text-[length:var(--catalog-text-sm,15px)] font-semibold ${conversationStyles[state].icon}`
            : `relative h-11 w-11 shrink-0 ${card?.cleanReception ? "rounded-xl" : `rounded-full ${conversationStyles[state].icon}`}`
        }
        aria-label={`Conversar com ${data.name} — ${protocol}${data.status ? `. ${conversationStyles[state].label}` : ""}`}
        title="Conversar com cliente"
        onClick={() => openChat(scope, target)}
      >
        <MessageCircle aria-hidden="true" className="h-5 w-5" />
        {phoneHost && (
          <span className="min-w-0 break-words">{card?.phone}</span>
        )}
        {data.unreadCount > 0 && (
          <span
            data-native-contact-pending="true"
            aria-hidden="true"
            className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-[#f04a2a] ring-2 ring-white dark:ring-card"
          />
        )}
      </Button>
    );
    const host = phoneHost ?? card?.contactHost;
    return host ? createPortal(button, host) : button;
  }
  if (!expanded && !pending) return null;
  return (
    <div className={`mt-2 min-w-0 ${catalogReadingTextClassName}`}>
      <Button
        type="button"
        variant="ghost"
        aria-label={`Conversa do pedido ${protocol}. ${conversationStyles[state].label}`}
        className="min-h-11 max-w-full justify-start gap-2 whitespace-normal px-2 text-left"
        onClick={() => openChat(scope, target)}
      >
        <ConversationStatus data={data} />
      </Button>
    </div>
  );
}
