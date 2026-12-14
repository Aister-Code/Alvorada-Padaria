import type { MouseEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import { LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { openOrderPendingCorrection, pendingOrderControl, revealOrderPendingControl, usePendingActionNotice } from "../operations/PendingActionNotice";

export type DeliveryReleaseBlocker = "correction" | "conference" | "pending" | "packaging";
const blockerMessage = {
  correction: "Corrija o item para liberar.",
  conference: "Confira os itens para liberar.",
  pending: "Resolva as pendências do pedido para liberar.",
  packaging: "Confira os sachês e as embalagens para liberar.",
};

export function ReadyDeliveryRelease({ blocker, blocked, blockedReason, busy, onRelease, supportHost, support, conferenceResponsible, compact = false }: {
  blocker?: DeliveryReleaseBlocker;
  blocked: boolean;
  blockedReason?: string;
  busy: boolean;
  onRelease: (event: MouseEvent<HTMLButtonElement>) => void;
  supportHost?: HTMLElement | null;
  support?: ReactNode;
  conferenceResponsible?: string;
  compact?: boolean;
}) {
  const notice = usePendingActionNotice();
  const label = busy ? "Salvando..." : "Liberar para entrega";
  const lock = blocker && <LockKeyhole aria-hidden="true" className="size-3.5 shrink-0" />;
  const hint = blocker ? blocker === "conference" && conferenceResponsible
    ? "Aguarde a conferência do pedido." : blockerMessage[blocker] : blocked ? blockedReason : undefined;
  return (
    <>
      <Button
        type="button"
        variant={blocker || blocked ? "outline" : "orderPrimary"}
        className={compact
          ? "h-auto min-h-[34px] min-w-0 bg-clip-content p-0 text-[length:var(--catalog-text-sm,12px)] font-bold whitespace-normal [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:py-[5px]"
          : "h-auto min-h-11 w-full min-w-0 whitespace-normal font-bold"}
        data-order-delivery-release
        data-ready-delivery-release
        data-operational-guide-unit="matriz" data-operational-guide-step={40}
        disabled={busy || (blocked && !blocker)}
        aria-disabled={blocker ? true : undefined}
        aria-busy={busy}
        aria-label={label}
        onClick={(event) => {
          if (busy) return;
          if (blocker) {
            const anchor = event.currentTarget;
            const order = anchor.closest("[data-operational-order-card]");
            const responsible = order?.getAttribute("data-pending-responsible") || undefined;
            if (blocker === "packaging") {
              notice.show(blockerMessage.packaging, () => revealOrderPendingControl(anchor, "[data-pending-stock-packaging]"), conferenceResponsible);
            } else if (blocker === "conference") {
              if (conferenceResponsible) {
                notice.show("Aguarde a conferência do pedido.", undefined, conferenceResponsible);
                return;
              }
              notice.show(blockerMessage[blocker], () => {
                if (pendingOrderControl(anchor, "[data-pending-conference-action]"))
                  return openOrderPendingCorrection(anchor, "[data-pending-conference-action]");
                return revealOrderPendingControl(anchor, "[data-pending-check]");
              });
            } else {
              notice.show(blockerMessage[blocker], responsible ? undefined : () => openOrderPendingCorrection(anchor), responsible);
            }
            return;
          }
          if (!blocked) onRelease(event);
        }}
      >
        {compact ? (
          <span className="inline-flex min-h-[34px] min-w-0 items-center justify-center gap-1 px-2 py-1 leading-[1.15]">
            {lock}{label}
          </span>
        ) : (
          <>
            {lock}
            <span data-ready-cta-label>{busy ? label : <><span>Liberar para</span>{" "}<span>entrega</span></>}</span>
          </>
        )}
      </Button>
      {notice.node}
      {supportHost ? createPortal(<>{hint && <p className="text-sm text-muted-foreground">{hint}</p>}{support}</>, supportHost)
        : <>{hint && <p className="text-sm text-muted-foreground">{hint}</p>}{support}</>}
    </>
  );
}
