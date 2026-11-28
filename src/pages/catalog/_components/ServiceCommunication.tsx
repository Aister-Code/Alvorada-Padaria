import type { ReactNode } from "react";
import {
  Clock,
  ClockAlert,
  CookingPot,
  ClipboardList,
  CircleAlert,
  CircleCheck,
} from "lucide-react";
import type {
  ServiceSummary,
  ServicePhase,
} from "@/convex/operations/dineInContracts";
import {
  serviceTimerPresentation,
  formatServiceDuration,
} from "@/convex/operations/dineInTiming";
import {
  formatSaleQuantity,
  type SaleUnit,
} from "@/convex/catalog/saleQuantity";
import {
  serviceLabels,
  serviceSurfaceTones,
  serviceSummaryPresentation,
} from "../../operations/dineInPresentation";
import { catalogReadingTextClassName } from "./CatalogChoicePrimitives";
import { usePreparationEmphasis } from "./usePreparationEmphasis";

type Timer = ServiceSummary["timers"][number];

const orderStatusPresentation = {
  success: { Icon: CircleCheck, colors: serviceSurfaceTones.green },
  warning: { Icon: CircleAlert, colors: serviceSurfaceTones.amber },
  danger: { Icon: CircleAlert, colors: serviceSurfaceTones.red },
  neutral: { Icon: Clock, colors: serviceSurfaceTones.neutral },
};

export type OrderCardStatusTone = keyof typeof orderStatusPresentation;

export function OrderCardStatus({
  tone,
  children,
  role,
  compact = false,
  counter,
  preparationEmphasis = false,
}: {
  tone: OrderCardStatusTone;
  children: ReactNode;
  role?: "alert";
  compact?: boolean;
  counter?: { checked: number | null; total: number | null };
  preparationEmphasis?: boolean;
}) {
  const { Icon, colors } = orderStatusPresentation[tone];
  const preparation = usePreparationEmphasis<HTMLSpanElement>(preparationEmphasis);
  return (
    <span
      ref={preparation}
      data-order-card-status-tone={tone}
      role={role ?? (counter ? "status" : undefined)}
      data-ready-conference-field={counter ? true : undefined}
      data-order-card-status-compact={compact || undefined}
      className={counter
        ? `inline-flex min-h-11 w-full min-w-0 items-center justify-between gap-1.5 rounded-[7px] px-2 py-1.5 text-[length:calc(12px*var(--catalog-text-scale,1))] font-semibold leading-[1.35] ${tone === "warning" ? "bg-[#f3ead7] text-[#76511d] dark:bg-[#4b422e] dark:text-[#f7dda8]" : tone === "success" ? "bg-[#e6f6ef] text-[#12604c] dark:bg-[#214536] dark:text-[#a8ead2]" : "bg-[#e9edde] text-[#55584a] dark:bg-[#414831] dark:text-[#c6c8b8]"}`
        : compact
        ? `inline-flex w-fit min-w-0 max-w-full items-center rounded-md px-[7px] py-1 text-[length:calc(12px*var(--catalog-text-scale,1))] font-semibold leading-snug ${tone === "warning" ? "bg-[#f3ead7] text-[#76511d] dark:bg-[#4b422e] dark:text-[#f7dda8]" : tone === "neutral" ? "bg-[#e7ecdf] text-[#475344] dark:bg-[#3b4634] dark:text-[#d1ddc8]" : colors}`
        : `inline-flex w-fit min-w-0 max-w-full items-start gap-1.5 rounded-lg border px-2 py-1 text-[length:var(--catalog-text-sm,15px)] font-bold leading-snug ${colors}`}
    >
      {!compact && !counter && <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />}
      <span data-preparation-emphasis-text={preparationEmphasis || undefined} className="min-w-0 break-words [overflow-wrap:anywhere]">{children}</span>
      {counter && <span data-order-conference-counter data-preparation-emphasis-text={preparationEmphasis || undefined} className="shrink-0 whitespace-nowrap text-[length:calc(11px*var(--catalog-text-scale,1))] font-medium tabular-nums">
        {counter.checked === null || counter.total === null ? "—" : `${counter.checked} de ${counter.total}`}
      </span>}
    </span>
  );
}

export function ServiceElapsedHistory({
  at,
  label = "Inclusão registrada há",
  now = Date.now(),
}: {
  at: number | null;
  label?: string;
  now?: number;
}) {
  if (at === null || !Number.isFinite(at) || at <= 0 || now < at) return null;
  return (
    <span
      data-service-elapsed
      className="block text-[length:var(--catalog-text-sm,15px)] text-muted-foreground"
    >
      {label} {formatServiceDuration(Math.floor((now - at) / 60000))}
    </span>
  );
}

function TimeValue({ value }: { value: string }) {
  const units = value.match(/\d+\s(?:min|h|d)/g);
  return units?.length ? (
    <>
      {units.map((unit, i) => (
        <span key={i} className="whitespace-nowrap">
          {unit}
          {i < units.length - 1 ? " " : ""}
        </span>
      ))}
    </>
  ) : (
    <>{value}</>
  );
}

export function ServicePriorityCard({
  summary,
  now,
}: {
  summary: ServiceSummary;
  now: number;
}) {
  const presentation = serviceSummaryPresentation(summary, now);
  const Icon =
    presentation.kind === "late"
      ? ClockAlert
      : presentation.kind === "served"
        ? CircleCheck
        : Clock;
  return (
    <section
      data-service-priority
      data-service-tone={presentation.tone}
      aria-label={
        presentation.title === presentation.text
          ? presentation.text
          : `${presentation.title}: ${presentation.text}`
      }
      className={`min-w-0 rounded-xl border p-4 ${serviceSurfaceTones[presentation.tone]}`}
    >
      <p className="flex min-w-0 items-center gap-2 text-[length:var(--catalog-text-sm,15px)] font-semibold">
        <Icon className="size-5 shrink-0" aria-hidden="true" />
        {presentation.title}
      </p>
      <p
        data-service-priority-value
        className={`mt-1 flex min-w-0 flex-wrap gap-x-2 font-extrabold leading-tight tabular-nums ${["late", "remaining"].includes(presentation.kind) ? "text-[length:calc(34px*var(--catalog-text-scale,1))]" : "text-[length:calc(23px*var(--catalog-text-scale,1))]"}`}
      >
        <TimeValue value={presentation.value} />
      </p>
      {presentation.suffix && (
        <p className="mt-1 text-[length:var(--catalog-text-sm,15px)]">
          {presentation.suffix}
        </p>
      )}
    </section>
  );
}

export function ServiceStageCounts({ summary }: { summary: ServiceSummary }) {
  const counts = {
    requested: summary.timers
      .filter((t) => t.stage === "requested")
      .reduce((n, t) => n + t.quantity, 0),
    preparing: summary.timers
      .filter((t) => t.stage === "preparing")
      .reduce((n, t) => n + t.quantity, 0),
    ready: summary.ready,
    served: summary.served,
  };
  const labels: Record<ServicePhase, string> = {
    requested: "a confirmar",
    preparing: "em preparo",
    ready: counts.ready === 1 ? "pronto" : "prontos",
    served: counts.served === 1 ? "entregue" : "entregues",
  };
  const rows = (Object.keys(counts) as ServicePhase[]).filter(
    (key) => counts[key] > 0,
  );
  if (rows.length < 2) return null;
  return (
    <p
      aria-label="Resumo por etapa"
      className="flex flex-wrap gap-x-3 gap-y-1 border-b border-border pb-3 text-[length:var(--catalog-text-sm,15px)]"
    >
      {rows.map((stage) => (
        <span className="whitespace-nowrap" key={stage}>
          <strong className="tabular-nums">
            {counts[stage].toLocaleString("pt-BR")}
          </strong>{" "}
          {labels[stage]}
        </span>
      ))}
    </p>
  );
}

export function ServiceItemProgress({
  name,
  quantity,
  saleUnit,
  timer,
  now,
  consumption,
  servedQuantity = 0,
  showTiming = false,
  historyHint = false,
  children,
}: {
  name: string;
  quantity: number;
  saleUnit?: SaleUnit;
  timer: Pick<Timer, "stage" | "startedAt" | "dueAt">;
  now: number;
  consumption?: string | null;
  servedQuantity?: number;
  showTiming?: boolean;
  historyHint?: boolean;
  children?: ReactNode;
}) {
  const timing = serviceTimerPresentation(timer, now),
    Icon =
      timer.stage === "served"
        ? CircleCheck
        : timer.stage === "preparing"
          ? CookingPot
          : ClipboardList;
  const quantityText = formatSaleQuantity(quantity, saleUnit);
  return (
    <section
      data-service-item
      className={`min-w-0 space-y-3 border-t border-border py-4 ${catalogReadingTextClassName}`}
    >
      <div className="flex min-w-0 items-start gap-3">
        <strong
          data-service-item-quantity
          className="shrink-0 whitespace-nowrap rounded-md bg-muted px-2 py-1 font-extrabold tabular-nums"
        >
          {quantityText}
        </strong>
        <h3 className="min-w-0 break-words pt-1 font-extrabold leading-snug">
          {name}
        </h3>
      </div>
      {consumption && (
        <p className="text-[length:var(--catalog-text-sm,15px)] text-muted-foreground">
          {consumption}
        </p>
      )}
      <p
        data-service-item-stage
        className="flex min-w-0 flex-wrap items-center gap-2 font-semibold"
      >
        <Icon className="size-5 shrink-0" aria-hidden="true" />
        {serviceLabels[timer.stage]}
        {servedQuantity > 0 && timer.stage !== "served" && (
          <span className="text-[length:var(--catalog-text-sm,15px)]">
            · {formatSaleQuantity(servedQuantity, saleUnit)} entregues
          </span>
        )}
      </p>
      {showTiming && (
        <p
          data-service-item-time
          className={`font-bold ${timing.kind === "late" ? "text-red-800 dark:text-red-200" : "text-muted-foreground"}`}
        >
          {timing.text}
        </p>
      )}
      {historyHint && ["unconfigured", "unrecorded"].includes(timing.kind) && (
        <p className="text-[length:var(--catalog-text-sm,15px)] text-muted-foreground">
          Horário de inclusão disponível no histórico.
        </p>
      )}
      {children}
    </section>
  );
}
