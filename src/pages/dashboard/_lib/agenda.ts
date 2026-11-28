export type AgendaView = {
  period: "today" | "week" | "month";
  scope: "own" | "unit";
};
export const defaultAgendaView: AgendaView = { period: "today", scope: "own" };
export function agendaDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Manaus",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  return ["year", "month", "day"]
    .map((key) => parts.find((part) => part.type === key)!.value)
    .join("-");
}
export function agendaRange(view: AgendaView, now = new Date()) {
  const from = agendaDate(now);
  const base = new Date(from + "T12:00:00Z");
  if (view.period === "week") base.setUTCDate(base.getUTCDate() + 6);
  if (view.period === "month") base.setUTCMonth(base.getUTCMonth() + 1, 0);
  return { from, to: base.toISOString().slice(0, 10) };
}
export function readAgendaView(value: unknown, manager: boolean): AgendaView {
  const config = value as Partial<AgendaView> | null;
  return {
    period:
      config && ["today", "week", "month"].includes(config.period ?? "")
        ? config.period!
        : "today",
    scope: manager && config?.scope === "unit" ? "unit" : "own",
  };
}
