import { CatalogPanelHeader } from "./CatalogPanelHeader";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { useQuery } from "convex/react";
import { useNativeChat } from "@/pages/chat/NativeChatProvider";
import { OperationalActionReadBoundary } from "@/pages/dashboard/_components/OperationalActionReadBoundary";
import { useEffect, useRef, useState } from "react";
import type { CatalogRequestReceipt } from "@/convex/catalog/requestContracts";
import { catalogSectionTitleClassName } from "./CatalogChoicePrimitives";
import {
  OrderDetail,
  OrderHistoryPage,
  TrackingBoundary,
} from "./OrderTracking";

type RequestId = CatalogRequestReceipt["requestId"];

function CustomerOrderSupport({ credential, selected }: {
  credential: string;
  selected: RequestId | null;
}) {
  const { openChat } = useNativeChat();
  const phone = useQuery(api.catalog.attendance.supportPhone, {});
  const receipt = useQuery(api.catalog.requests.read, phone && selected
    ? { credential, requestId: selected }
    : "skip");
  const protocol = receipt?.protocol.replace(/^#+\s*/, "").trim();
  const label = selected ? "Conversar sobre este pedido" : "Falar com atendente";
  const icon = <MessageCircle aria-hidden="true" className="h-5 w-5" />;
  const button = { variant: "ghost", size: "icon", className: "h-11 w-11 shrink-0", "aria-label": label } as const;
  if (phone && (!selected || protocol)) {
    const message = protocol ? `Olá! Preciso de ajuda com o pedido #${protocol}` : "Olá! Preciso de ajuda.";
    const href = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
    return (
      <Button {...button} asChild>
        <a href={href} target="_blank" rel="noopener noreferrer">{icon}</a>
      </Button>
    );
  }
  return (
    <Button {...button} type="button" disabled={phone !== null} onClick={() => openChat(
      { credential, audience: "customer" },
      selected ? { kind: "order", order: { kind: "catalog", requestId: selected } } : { kind: "help" },
    )}>{icon}</Button>
  );
}

export function CustomerOrdersSheet({
  credential,
  onClose,
  initialRequestId = null,
}: {
  credential: string;
  onClose: () => void;
  initialRequestId?: CatalogRequestReceipt["requestId"] | null;
}) {
  const [selected, setSelected] = useState<
    CatalogRequestReceipt["requestId"] | null
  >(initialRequestId);
  const title = useRef<HTMLHeadingElement>(null);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    return () => {
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  useEffect(() => {
    title.current?.focus();
    body.current?.scrollTo?.(0, 0);
  }, [selected]);
  const scope = { credential, audience: "customer" as const };
  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-black/40"
        onClick={onClose}
        aria-hidden="true"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-orders-title"
        className="fixed bottom-0 left-1/2 z-[60] flex h-dvh max-h-dvh w-full max-w-md -translate-x-1/2 flex-col overflow-hidden bg-[#fbfaf7] text-[#171717] shadow-2xl dark:bg-card dark:text-card-foreground"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            if (selected) setSelected(null);
            else onClose();
          }
          if (event.key !== "Tab") return;
          const controls = Array.from(
            event.currentTarget.querySelectorAll<HTMLElement>(
              'button:not(:disabled), [href], input:not(:disabled), summary, [tabindex="0"]',
            ),
          );
          const first = controls[0],
            last = controls.at(-1);
          if (
            event.shiftKey &&
            (document.activeElement === first ||
              document.activeElement === title.current)
          ) {
            event.preventDefault();
            last?.focus();
          } else if (
            !event.shiftKey &&
            (document.activeElement === last ||
              document.activeElement === title.current)
          ) {
            event.preventDefault();
            first?.focus();
          }
        }}
      >
        <CatalogPanelHeader
          title={selected ? "Seu pedido" : "Meus pedidos"}
          titleId="customer-orders-title"
          titleRef={title}
          onBack={selected ? () => setSelected(null) : onClose}
          backLabel={
            selected ? "Voltar para Meus pedidos" : "Voltar ao cardápio"
          }
          actions={
            <OperationalActionReadBoundary key={`${credential}:${selected ?? "help"}`} fallback={null}>
              <CustomerOrderSupport credential={credential} selected={selected} />
            </OperationalActionReadBoundary>
          }
        />
        <div
          ref={body}
          className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3 py-3"
        >
          <TrackingBoundary
            key={`${credential}:${selected ?? "history"}`}
            audience="customer"
          >
            {selected ? (
              <OrderDetail key={selected} scope={scope} requestId={selected} />
            ) : (
              <div className="space-y-3">
                <h3 className={catalogSectionTitleClassName}>Em andamento</h3>
                <OrderHistoryPage scope={scope} onSelect={setSelected} />
              </div>
            )}
          </TrackingBoundary>
        </div>
      </section>
    </>
  );
}
