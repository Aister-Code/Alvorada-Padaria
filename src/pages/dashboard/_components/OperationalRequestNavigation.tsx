/* eslint-disable react-refresh/only-export-components -- Tabs and order links consume the same module navigation context. */
import { createContext, useContext, useId, type ReactNode } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Bell, ChevronRight, CircleAlert, ListChecks } from "lucide-react";
import { serviceSurfaceTones } from "@/pages/operations/dineInPresentation";
import { operationalMenuRowClassName } from "./OperationalMenuSection";

type OrderRequestStatus = "active" | "closed";

export const OperationalRequestNavigation = createContext<{
  activeQueue: "all" | "urgent" | null;
  credential: string;
  unit: string;
  disabled: boolean;
  regularNew: number;
  openCount?: number;
  urgentCount: number;
  urgentNew: boolean;
  openOrder: (order: BasketOrder, status: OrderRequestStatus) => void;
  openQueue: (filter: "all" | "urgent") => void;
} | null>(null);

export const operationalHeaderRowControlClassName =
  "h-auto min-h-11 min-w-0 items-center justify-center gap-1 rounded-[9px] px-1.5 py-1 text-[length:calc(12px*var(--catalog-text-scale,1))] font-semibold leading-tight max-[359px]:gap-0.5 max-[359px]:px-1 sm:text-[length:calc(13px*var(--catalog-text-scale,1))]";

const urgentRequestControlClassName =
  "border-[#edc2b2] bg-[#fae9e4] text-[#982e26] hover:bg-[#f9dace] hover:text-[#982e26] dark:border-[#88625a] dark:bg-[#3e2c2c] dark:text-[#ffb0aa]";

export function OperationalRequestsIcon() {
  const navigation = useContext(OperationalRequestNavigation);
  const descriptionId = useId();
  if (!navigation) return null;
  const { activeQueue, disabled, openQueue, regularNew, urgentCount, urgentNew } = navigation;
  const urgent = urgentCount > 0;
  const count = navigation.openCount ?? (urgent ? urgentCount : regularNew);
  const description = navigation.openCount !== undefined ? `${count} pendências em aberto` : urgent
    ? `${count} ${count === 1 ? "urgência em aberto" : "urgências em aberto"}`
    : count > 0
      ? `${count} ${count === 1 ? "pendência nova" : "pendências novas"}`
      : undefined;
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label="Pendências"
      aria-describedby={description ? descriptionId : undefined}
      aria-haspopup="dialog"
      aria-expanded={activeQueue !== null}
      disabled={disabled}
      title={description ? `Pendências · ${description}` : "Pendências"}
      className={cn(
        "relative size-11 shrink-0 rounded-[9px] border",
        urgent
          ? urgentRequestControlClassName
          : "border-white/30 text-current hover:bg-white/15 hover:text-current",
      )}
      onClick={() => openQueue("all")}
    >
      <Bell aria-hidden="true" className="size-5" />
      {description && <span id={descriptionId} className="sr-only">{description}</span>}
      {count > 0 && (
        <span aria-hidden="true" className="absolute right-0.5 top-0.5 inline-flex">
          <RequestIndicator count={count} fresh={urgent ? urgentNew : regularNew > 0} urgent={urgent} compact />
        </span>
      )}
    </Button>
  );
}

export function OperationalRequestTabs({
  leading,
  only,
  inQueue = false,
  homeRow = false,
}: { leading?: ReactNode; only?: "all" | "urgent"; inQueue?: boolean; homeRow?: boolean } = {}) {
  const navigation = useContext(OperationalRequestNavigation);
  if (!navigation) return leading ?? null;
  if (homeRow && !navigation.regularNew) return leading ?? null;
  const integrated = leading != null;
  return (
    <nav
      aria-label={
        integrated ? "Etapa e pendências do módulo" : "Pendências do módulo"
      }
      data-operational-request-line={integrated ? "" : undefined}
      className={
        homeRow
          ? "group flex min-w-0 items-center gap-1"
          : inQueue
          ? cn(
              "grid min-w-0 items-center gap-1",
              navigation.urgentCount
                ? "grid-cols-[minmax(0,1fr)_auto_auto]"
                : "grid-cols-[minmax(0,1fr)_auto]",
            )
          : integrated
            ? "grid w-full min-w-0 max-w-[420px] grid-cols-[minmax(0,1fr)_minmax(max-content,1.06fr)_minmax(max-content,.81fr)] items-stretch gap-1"
            : "flex min-w-0 flex-wrap items-center gap-1"
      }
    >
      {integrated && (
        <div data-operational-request-stage className={cn("grid min-w-0", homeRow && "mr-auto")}>
          {leading}
        </div>
      )}
      {(
        [
          {
            queue: "all",
            label: "Pendências",
            Icon: ListChecks,
            count: navigation.regularNew,
            fresh: navigation.regularNew > 0,
          },
          {
            queue: "urgent",
            label: "Urgente",
            Icon: Bell,
            count: navigation.urgentCount,
            fresh: navigation.urgentNew,
          },
        ] as const
      )
        .filter(
          ({ queue, count }) =>
            (!only || queue === only) &&
            (!homeRow || (queue === "all" && count > 0)) &&
            (!inQueue || queue !== "urgent" || count > 0),
        )
        .map(({ queue, label, Icon, count, fresh }) => (
          <Button
            key={queue}
            type="button"
            variant="outline"
            aria-pressed={navigation.activeQueue === queue}
            disabled={navigation.disabled}
            className={cn(
              "h-auto min-h-11 rounded-[9px] px-2 aria-pressed:border-[#f7c6a8] aria-pressed:bg-[#f7c6a8] aria-pressed:text-[#303720]",
              queue === "urgent"
                ? urgentRequestControlClassName
                : homeRow
                  ? "border-[#dde2d3] bg-[#eef0e4] text-[#454d31] hover:bg-[#e7eadc] hover:text-[#454d31] dark:border-[#58604e] dark:bg-[#343e2e] dark:text-[#dce6cc]"
                  : inQueue
                  ? "border-border text-foreground"
                  : "border-white/30 bg-white/10 text-current hover:bg-white/20 hover:text-current",
              integrated &&
                `${operationalHeaderRowControlClassName} has-[>svg]:px-1.5 max-[359px]:has-[>svg]:px-1`,
              homeRow && "shrink-0 whitespace-nowrap text-xs sm:text-xs",
            )}
            onClick={() => navigation.openQueue(queue)}
          >
            {((!homeRow && !inQueue) || queue === "urgent") && (
              <Icon
                aria-hidden="true"
                className={cn(
                  integrated ? "size-3.5" : "size-4",
                  fresh && "motion-safe:animate-pulse",
                )}
              />
            )}
            <span>{only === "all" ? "Minhas pendências" : label}</span>
            <RequestIndicator
              count={count}
              fresh={!homeRow && fresh}
              urgent={queue === "urgent"}
              compact={integrated}
            />
          </Button>
        ))}
    </nav>
  );
}

export function RequestIndicator({
  count,
  fresh,
  urgent,
  compact = false,
}: {
  count: number;
  fresh: boolean;
  urgent?: boolean;
  compact?: boolean;
}) {
  if (!count) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full font-semibold tabular-nums",
        compact
          ? "min-w-4 shrink-0 justify-center px-1 text-[11px] leading-4 motion-reduce:flex-col"
          : "gap-1 px-2 text-sm",
        urgent
          ? "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200"
          : "bg-secondary text-secondary-foreground",
        fresh && "motion-safe:animate-pulse",
      )}
    >
      <span className="sr-only">· </span>
      {count}
      {fresh && <span className="hidden motion-reduce:inline">Novo</span>}
    </span>
  );
}

export function OperationalRequestRows({ sector, compact = false }: { sector: string; compact?: boolean }) {
  const navigation = useContext(OperationalRequestNavigation);
  if (!navigation) return null;
  return (
    <nav aria-label={`Pendências · ${sector}`}>
      {(
        [
          {
            filter: "all",
            label: "Pendências",
            Icon: ListChecks,
            count: navigation.regularNew,
            fresh: navigation.regularNew > 0,
          },
          {
            filter: "urgent",
            label: "Urgente",
            Icon: Bell,
            count: navigation.urgentCount,
            fresh: navigation.urgentNew,
          },
        ] as const
      ).filter(({ filter }) => !compact || filter === "all").map(({ filter, label, Icon, count, fresh }) => (
        <Button
          key={filter}
          type="button"
          variant="ghost"
          disabled={navigation.disabled}
          className={compact
            ? operationalMenuRowClassName
            : "h-auto min-h-[62px] w-full justify-start gap-2 rounded-none border-b border-border/60 px-2 text-left font-semibold"}
          onClick={() => navigation.openQueue(filter)}
        >
          <Icon
            className={`size-5 shrink-0 ${fresh ? "motion-safe:animate-pulse" : ""}`}
            aria-hidden="true"
          />
          {compact ? <span className="min-w-0 flex-1">{label}</span> : label}
          <RequestIndicator
            count={count}
            fresh={fresh}
            urgent={filter === "urgent"}
          />
          <ChevronRight
            className="ml-auto size-4 shrink-0"
            aria-hidden="true"
          />
        </Button>
      ))}
    </nav>
  );
}

function asOrder(identity: string | undefined): BasketOrder | null {
  if (identity?.startsWith("catalog:"))
    return {
      kind: "catalog",
      requestId: identity.slice(8) as Id<"catalogOrderRequests">,
    };
  if (identity?.startsWith("presencial:"))
    return {
      kind: "presencial",
      pedidoId: identity.slice(11) as Id<"pedidos">,
    };
  return null;
}

export type OrderRequestAccess = {
  pending: string | null;
  hasResolved: boolean;
  disabled: boolean;
  open: (status: OrderRequestStatus) => void;
};

export function OrderRequestPlacement({
  identity,
  children,
}: {
  identity?: string;
  children: (access: OrderRequestAccess | null) => ReactNode;
}) {
  const navigation = useContext(OperationalRequestNavigation);
  const order = asOrder(identity);
  return navigation && order ? (
    <TrackedOrderRequests order={order} navigation={navigation}>
      {children}
    </TrackedOrderRequests>
  ) : children(null);
}

function TrackedOrderRequests({
  order,
  navigation,
  children,
}: {
  order: BasketOrder;
  navigation: NonNullable<React.ContextType<typeof OperationalRequestNavigation>>;
  children: (access: OrderRequestAccess | null) => ReactNode;
}) {
  const requests = useQuery(api.administration.central.requestTrackingCard, {
    credential: navigation.credential,
    unit: navigation.unit,
    order,
  });
  return children(
    requests
      ? {
          ...requests,
          disabled: navigation.disabled,
          open: (status) => navigation.openOrder(order, status),
        }
      : null,
  );
}

export function OrderRequestPendingButton({
  status,
  disabled,
  onOpen,
}: {
  status: string;
  disabled: boolean;
  onOpen: () => void;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      data-order-card-request-pending
      className={cn(
        "h-auto min-h-11 min-w-0 max-w-full basis-32 justify-start gap-1.5 whitespace-normal rounded-lg px-2 py-1 text-left text-[length:var(--catalog-text-sm,13px)] leading-snug font-bold",
        serviceSurfaceTones.amber,
      )}
      disabled={disabled}
      onClick={onOpen}
    >
      <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
      <span className="min-w-0 [overflow-wrap:anywhere]">{status}</span>
    </Button>
  );
}

export function OrderRequestHistoryButton({
  onOpen,
  disabled,
}: {
  onOpen: () => void;
  disabled?: boolean;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      className="h-auto min-h-11 w-full justify-start gap-3 whitespace-normal py-3 text-left text-[length:var(--catalog-choice-label,14px)]"
      disabled={disabled}
      onClick={onOpen}
    >
      <ListChecks aria-hidden="true" className="size-5 shrink-0" />
      Pendências deste pedido
    </Button>
  );
}
