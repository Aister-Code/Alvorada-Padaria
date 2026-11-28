import type { PendingType } from "@/convex/administration/pendingQueue";
import type { RequestTrackingFilters } from "@/convex/administration/requestTrackingFilters";

export const pendingTypeLabels: Record<PendingType, string> = {
  all: "Todos os tipos",
  correction: "Retornos e correções",
  authorization: "Alterações",
  cancellation: "Cancelamentos",
  refund: "Devoluções",
  other: "Outras pendências",
};
export const pendingPeriodLabels = {
  all: "Todo o período",
  today: "Hoje",
  week: "Últimos 7 dias",
  custom: "Personalizado",
};
export type PendingPeriod = keyof typeof pendingPeriodLabels;
export type PendingFilterSelection = {
  unit: string;
  sector?: string;
  view: "mine" | "sector";
  urgent: boolean;
  type?: PendingType;
  period?: PendingPeriod;
  personLabel?: string;
  filters: RequestTrackingFilters;
};
export function pendingToday(now = new Date()): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Manaus",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}
export function pendingPeriod(
  selection: PendingFilterSelection,
): PendingPeriod {
  return (
    selection.period ??
    (selection.filters.from || selection.filters.through ? "custom" : "all")
  );
}
export function pendingQueryFilters(
  selection: PendingFilterSelection,
  status: "active" | "closed" | "all",
  today = pendingToday(),
): RequestTrackingFilters {
  const period = pendingPeriod(selection),
    start = new Date(today + "T12:00:00Z");
  start.setUTCDate(start.getUTCDate() - 6);
  return {
    ...selection.filters,
    status,
    result: status === "closed" ? selection.filters.result : undefined,
    from:
      period === "today"
        ? today
        : period === "week"
          ? start.toISOString().slice(0, 10)
          : period === "custom"
            ? selection.filters.from
            : undefined,
    through:
      period === "today" || period === "week"
        ? today
        : period === "custom"
          ? selection.filters.through
          : undefined,
  };
}
export type PendingFilterKey =
  "type" | "stage" | "period" | "person" | "date" | "result" | "urgent";
export function pendingFilterChips(
  selection: PendingFilterSelection,
  status: "active" | "closed" | "all",
) {
  const chips: { key: PendingFilterKey; label: string }[] = [],
    f = selection.filters,
    period = pendingPeriod(selection);
  if (selection.type && selection.type !== "all")
    chips.push({ key: "type", label: pendingTypeLabels[selection.type] });
  if (f.stage) chips.push({ key: "stage", label: f.stage });
  if (period !== "all")
    chips.push({
      key: "period",
      label:
        period === "custom" && (f.from || f.through)
          ? [
              f.from ? f.from.split("-").reverse().join("/") : "Início",
              f.through
                ? f.through.split("-").reverse().join("/")
                : "Sem limite final",
            ].join(" a ")
          : pendingPeriodLabels[period],
    });
  if (f.person)
    chips.push({
      key: "person",
      label: `${selection.personLabel || "Colaborador selecionado"} · ${{ requester: "Quem solicitou", owner: "Quem ficou responsável", decider: "Quem decidiu" }[f.role ?? "requester"]}`,
    });
  if (f.date === "updated")
    chips.push({ key: "date", label: "Última atualização" });
  if (f.result && status === "closed")
    chips.push({
      key: "result",
      label: {
        applied: "Aplicadas",
        rejected: "Recusadas",
        corrected: "Correções concluídas",
      }[f.result],
    });
  if (selection.urgent)
    chips.push({ key: "urgent", label: "Somente urgentes" });
  return chips;
}
export function removePendingFilter(
  selection: PendingFilterSelection,
  key: PendingFilterKey,
): PendingFilterSelection {
  const next = { ...selection, filters: { ...selection.filters } };
  if (key === "type") next.type = "all";
  else if (key === "urgent") next.urgent = false;
  else if (key === "period") {
    next.period = "all";
    delete next.filters.from;
    delete next.filters.through;
  } else if (key === "person") {
    delete next.filters.person;
    delete next.filters.role;
    delete next.personLabel;
  } else delete next.filters[key];
  return next;
}
