import { useQuery } from "convex/react";
import { makeFunctionReference, type ApiFromModules, type FunctionReturnType } from "convex/server";
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Bell, ChevronRight, ListTodo } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { OperationalNavigationContext } from "@/auth/operationalNavigation";
import type { PendingEntry } from "@/convex/administration/pendingQueue";
import { attentionAreaLabels } from "@/convex/catalog/managerIssueContracts";
import { DispatchControl } from "../operations/DispatchPanel";
import { ContextualResolution } from "../operations/ContextualResolution";
import { DeliveryLocationControl } from "../operations/DeliveryLocationControl";
import { PaymentControl } from "../operations/PaymentControl";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { OperationalMenuHeader, operationalMenuRowClassName, operationalMenuSurfaceClassName } from "../dashboard/_components/OperationalMenuSection";
import { OperationalReadingSurface } from "../dashboard/_components/OperationalReadingSurface";
import { operationalStageGridActionClassName } from "../dashboard/_components/OperationalQueuePicker";
import { PendingResolution } from "../dashboard/_components/PendingEntryCard";
import { ReadyDeliveryCorrection } from "./ReadyDeliveryCorrection";

type Scope = { credential: string; unit: string };
type CentralApi = ApiFromModules<{ central: typeof import("@/convex/administration/central") }>["central"];
type Snapshot = FunctionReturnType<CentralApi["deliveryPendencies"]>;
export const deliveryPendenciesRef = makeFunctionReference<"query", Scope, Snapshot>(
  "administration/central:deliveryPendencies",
);

export const DeliveryPendenciesContext = createContext<{
  byOrder: ReadonlyMap<string, PendingEntry[]>;
  open: (items: PendingEntry[]) => void;
} | null>(null);
export const ReadyDeliveryScope = createContext(false);

export function isReadyCorrection(entry: PendingEntry) {
  return entry.source === "correction" && Boolean(entry.order) && !entry.requiresAuthorization &&
    (entry.status === "correction_working" || entry.status === "correction_check");
}

export function useDeliveryOrderPendencies(identity?: string) {
  const projection = useContext(DeliveryPendenciesContext);
  return identity && projection ? { items: projection.byOrder.get(identity) ?? [], open: projection.open } : null;
}

export function deliveryPendingAction(entry: PendingEntry) {
  if (entry.cancellationReply || entry.refundReply || entry.conferenceDifference) return "Dar ciência";
  switch (entry.source) {
    case "correction":
      if (entry.requiresAuthorization) return "Autorizar retorno";
      if (entry.status === "correction_check") return "Conferir correção";
      if (entry.status === "correction_delivery") return "Entregar correção";
      return "Corrigir";
    case "authorization": return "Analisar alteração";
    case "cancellation": return "Analisar cancelamento";
    case "fulfillment": return entry.status === "reconference" ? "Conferir correção" : "Conferir pedido";
    case "refund": return "Conferir devolução";
    case "delivery_pending":
      if (entry.status === "delivery_address_review") return "Revisar endereço";
      if (entry.status === "delivery_settlement_check") return "Conferir acerto";
      if (entry.status === "dispatch_issue") return "Resolver pendência";
      return "Ver recebimento";
    default: return "Ver pendência";
  }
}

function storeSeen(key: string, ids: string[]) {
  try {
    window.localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    // In-memory state keeps the signal usable when storage is unavailable.
  }
}

function loadSeen(key: string, initial: string[]): string[] {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(key) ?? "null");
    if (Array.isArray(saved) && saved.every((id) => typeof id === "string")) return saved;
  } catch {
    // An unreadable value is treated like the first visit to this unit.
  }
  return initial;
}

export function useDeliveryPendencies(scope: Scope) {
  const snapshot = useQuery(deliveryPendenciesRef, scope);
  const [selection, select] = useState<{ keys: string[]; active?: string; readyEntry?: PendingEntry } | null>(null);
  const [seen, setSeen] = useState<{ key: string; ids: string[] }>();
  const storageKey = snapshot && `alvorada:delivery:pendent-seen:${scope.unit}:${snapshot.actorId}`;
  const other = snapshot?.other;
  const otherIds = useMemo(() => other?.map((entry) => entry.key) ?? [], [other]);

  useEffect(() => {
    if (!storageKey) return;
    const existing = seen?.key === storageKey ? seen.ids : loadSeen(storageKey, otherIds);
    const open = new Set(otherIds);
    const ids = existing.filter((id) => open.has(id));
    if (seen?.key !== storageKey || ids.length !== existing.length) {
      storeSeen(storageKey, ids);
      setSeen({ key: storageKey, ids });
    }
  }, [storageKey, otherIds, seen]);

  const markViewed = useCallback(() => {
    if (!storageKey || !otherIds.length) return;
    storeSeen(storageKey, otherIds);
    setSeen((current) => current?.key === storageKey &&
      current.ids.length === otherIds.length &&
      current.ids.every((id, index) => id === otherIds[index])
      ? current
      : { key: storageKey, ids: otherIds });
  }, [storageKey, otherIds]);
  const hasNew = Boolean(storageKey && seen?.key === storageKey &&
    otherIds.some((id) => !seen.ids.includes(id)));
  const projection = useMemo(() => {
    if (!snapshot) return null;
    const counts = new Map<string, number>();
    const byOrder = new Map<string, PendingEntry[]>();
    const byKey = new Map(snapshot.other.map((entry) => [entry.key, entry]));
    for (const { entry, stage } of snapshot.byStage) {
      if (stage === "ready" && entry.source === "fulfillment") continue;
      const order = entry.order;
      if (!order) continue;
      const identity = order.kind === "catalog" ? `catalog:${order.requestId}` : `presencial:${order.pedidoId}`;
      const items = byOrder.get(identity) ?? [];
      items.push(entry);
      byOrder.set(identity, items);
      byKey.set(entry.key, entry);
      counts.set(stage, (counts.get(stage) ?? 0) + 1);
    }
    return { counts, byOrder, byKey };
  }, [snapshot]);
  const open = (items: PendingEntry[]) => {
    if (!items.length) return;
    const first = items[0];
    const readyEntry = items.every((entry) => entry.orderSectorLabel === "Delivery" && isReadyCorrection(entry)) ? first : undefined;
    select({ keys: items.map((item) => item.key), active: items.length === 1 ? first.key : undefined, readyEntry });
  };
  const dialogItems = selection?.keys.flatMap((key) => {
    const entry = projection?.byKey.get(key);
    return entry ? [entry] : [];
  }) ?? [];
  return {
    other: other ?? [],
    hasNew,
    markViewed,
    count: (stage: string) => projection?.counts.get(stage) ?? 0,
    orderContext: projection ? { byOrder: projection.byOrder, open } : null,
    open,
    dialog: selection ? {
      items: dialogItems,
      selected: dialogItems.find((entry) => entry.key === selection.active),
      readyEntry: selection.readyEntry,
      choose: (active: string) => {
        const entry = dialogItems.find((item) => item.key === active);
        select({ ...selection, active, readyEntry: entry?.orderSectorLabel === "Delivery" && isReadyCorrection(entry) ? entry : undefined });
      },
      close: () => select(null),
    } : null,
  };
}

type OtherSectorPendenciesProps = {
  items: PendingEntry[];
  onOpen: (entry: PendingEntry) => void;
  onView: () => void;
};

export function OtherSectorPendenciesAction({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <Button type="button" variant="ghost" className={operationalMenuRowClassName}
      aria-label={`Pendências de outros setores, ${count} ${count === 1 ? "pendência" : "pendências"}`}
      aria-haspopup="dialog" onClick={onClick}>
      <Bell aria-hidden="true" />
      <span>Pendências de outros setores</span>
      <strong className="ml-auto tabular-nums">{count}</strong>
    </Button>
  );
}

export function OtherSectorPendenciesDialog({ items, onOpen, onView, onClose }: OtherSectorPendenciesProps & {
  onClose: () => void;
}) {
  return (
    <OperationalDialog open title="Pendências de outros setores" onClose={onClose}>
      <OtherSectorPendencies items={items} onView={onView} showHeading={false} onOpen={onOpen} />
    </OperationalDialog>
  );
}

export function AttentionOtherSectorPendencies({ scope }: { scope: Scope }) {
  const [showList, setShowList] = useState(false);
  const pendencies = useDeliveryPendencies(scope);
  return <>
    <OtherSectorPendenciesAction count={pendencies.other.length} onClick={() => setShowList(true)} />
    {showList && (
      <OtherSectorPendenciesDialog items={pendencies.other} onView={pendencies.markViewed}
        onClose={() => setShowList(false)}
        onOpen={(entry) => {
          setShowList(false);
          pendencies.open([entry]);
        }} />
    )}
    {pendencies.dialog && <DeliveryPendingDialog scope={scope} manager {...pendencies.dialog} />}
  </>;
}

export function OtherSectorPendenciesPanel({ items, onOpen, onView, unseen, children }: OtherSectorPendenciesProps & {
  unseen: boolean;
  children: (trigger: ReactNode) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const openingResolution = useRef(false);
  const title = "Pendências de outros setores";
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Anchor asChild>
        <div className="w-full min-w-0">
          {children(
            <Popover.Trigger asChild>
              <Button
                type="button"
                variant="ghost"
                aria-label={`${title}, ${items.length}`}
                title={title}
                data-unseen={unseen || undefined}
                className={cn(operationalStageGridActionClassName,
                  "relative flex-col gap-0.5 px-0.5 py-1 text-[#ffe4ac] hover:text-[#ffe4ac] aria-expanded:border-[#ffe4ac] aria-expanded:bg-[#ffe4ac] aria-expanded:text-[#4e3318] dark:aria-expanded:bg-[#ffe4ac]")}
              >
                {unseen && <span aria-hidden="true" className="absolute right-1 top-1 size-1.5 rounded-full bg-current motion-safe:animate-[delivery-correction-pulse_2.6s_ease-in-out_infinite]" />}
                <ListTodo aria-hidden="true" className="size-[19px]" />
                <strong aria-hidden="true" className="rounded-[5px] bg-[#fff3d6] px-1 text-[11.5px] leading-[15px] text-[#4e3318] tabular-nums">{items.length}</strong>
              </Button>
            </Popover.Trigger>,
          )}
        </div>
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content
          side="bottom"
          align="end"
          sideOffset={5}
          collisionPadding={8}
          aria-label={title}
          className={cn(operationalMenuSurfaceClassName, "z-[180] w-[min(335px,calc(100vw-16px))] max-h-[min(60dvh,var(--radix-popover-content-available-height))]")}
          onCloseAutoFocus={(event) => {
            if (openingResolution.current) {
              event.preventDefault();
              openingResolution.current = false;
            }
          }}
        >
          <OperationalReadingSurface>
            <OperationalMenuHeader title={title} onClose={() => setOpen(false)} />
            <div className="px-3 py-2">
              <OtherSectorPendencies items={items} onView={onView} showHeading={false} onOpen={(entry) => {
                openingResolution.current = true;
                setOpen(false);
                onOpen(entry);
              }} />
            </div>
          </OperationalReadingSurface>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function OtherSectorPendencies({ items, onOpen, onView, showHeading = true }: OtherSectorPendenciesProps & {
  showHeading?: boolean;
}) {
  const heading = useId();
  useEffect(() => { onView(); }, [onView]);
  if (!items.length) return showHeading ? null : <p className="p-1 text-sm">Nenhuma pendência de outros setores.</p>;
  return (
    <section aria-labelledby={showHeading ? heading : undefined} className={showHeading ? "border-b border-[#d1d7c6] dark:border-[#535f49]" : undefined}>
      {showHeading && <div className="flex items-center justify-between gap-2 text-[#74450b] dark:text-[#ffdc9c]">
        <h3 id={heading} className="text-sm font-bold">Pendências de outros setores</h3>
        <strong className="min-w-[22px] rounded-[5px] bg-[#f6ead2] px-1 text-center text-xs leading-[22px] tabular-nums dark:bg-[#4b3920]">
          {items.length}
        </strong>
      </div>}
      <ul className="mt-0.5 divide-y divide-[#d1d7c6] dark:divide-[#535f49]">
        {items.map((entry) => (
          <li key={entry.key}>
            <Button type="button" variant="ghost" onClick={() => onOpen(entry)} className="h-auto min-h-11 w-full flex-col items-start justify-center gap-0 whitespace-normal rounded-md px-1 py-1 text-left text-sm">
              <strong className="leading-tight">{entry.title}</strong>
              <span className="text-xs font-normal text-muted-foreground">
                {entry.orderSectorLabel ?? entry.responsibleSectorLabel ?? attentionAreaLabels[entry.area]}
                {entry.orderNumber && ` · Pedido ${entry.orderNumber}`}
              </span>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function DeliveryPendingDialog({ scope, manager, items, selected, choose, close, readyReview = false, readyEntry }: {
  scope: Scope;
  manager: boolean;
  items: PendingEntry[];
  selected?: PendingEntry;
  choose: (entry: string) => void;
  close: () => void;
  readyReview?: boolean;
  readyEntry?: PendingEntry;
}) {
  const navigation = useContext(OperationalNavigationContext);
  const [busy, setBusy] = useState(false);
  const correction = readyReview ? readyEntry : undefined;
  if (correction?.order) {
    return <ReadyDeliveryCorrection key={correction.key} scope={scope} entry={correction}
      entries={items} order={correction.order} onClose={close} />;
  }
  return (
    <OperationalDialog
      open
      abovePage
      title={selected ? deliveryPendingAction(selected) : "Pendências do pedido"}
      subtitle={selected?.orderNumber ? `Pedido ${selected.orderNumber}` : undefined}
      onClose={close}
      busy={busy}
    >
      {selected ? (
        selected.source === "delivery_pending" && selected.order ? (
          <DeliveryResolution key={selected.key} entry={selected} order={selected.order} scope={scope} close={close} setBusy={setBusy} />
        ) : (
          <PendingResolution
            key={selected.key}
            entry={selected}
            scope={scope}
            manager={manager}
            onOpen={() => { close(); navigation?.openHistory?.(); }}
            onBusyChange={setBusy}
            onClose={close}
          />
        )
      ) : items.length ? (
        <ul className="divide-y divide-border">
          {items.map((entry) => (
            <li key={entry.key}>
              <Button type="button" variant="ghost" onClick={() => choose(entry.key)} className="h-auto min-h-11 w-full justify-between whitespace-normal px-2 py-2 text-left">
                <span className="flex min-w-0 flex-col">
                  <strong>{deliveryPendingAction(entry)}</strong>
                  <span className="text-xs text-muted-foreground">{entry.title}</span>
                </span>
                <ChevronRight aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      ) : <p role="status">Pendência atualizada.</p>}
    </OperationalDialog>
  );
}

export function DeliveryResolution({ entry, order, scope, close, setBusy }: {
  entry: PendingEntry;
  order: NonNullable<PendingEntry["order"]>;
  scope: Scope;
  close: () => void;
  setBusy: (busy: boolean) => void;
}) {
  if (entry.status === "delivery_address_review")
    return <DeliveryLocationControl scope={{ ...scope, mode: "atendimento" }} order={order} placement="review" />;
  if (entry.status === "delivery_settlement_check")
    return <PaymentControl scope={{ ...scope, mode: "caixa" }} order={order} showProgress={false} showHistory={false} embedded onBusyChange={setBusy} />;
  if (entry.status === "dispatch_issue")
    return (
      <>
        <ContextualResolution scope={scope} order={order} action="resolve_delivery_issue" />
        <DispatchControl {...scope} order={order} issueOnly showChanges={false} showProgress={false} showHistory={false} showPayment={false} onBusyChange={setBusy} onReasonSaved={close} />
      </>
    );
  return (
    <div className="space-y-2">
      <p>{entry.note}</p>
      <DispatchControl {...scope} order={order} receiptOnly showHistory={false} showPayment={false} onBusyChange={setBusy} />
    </div>
  );
}
