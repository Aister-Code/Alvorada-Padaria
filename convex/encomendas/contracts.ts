import { v, type Infer } from "convex/values";

export const encomendaStage = v.union(
  v.literal("confirm"),
  v.literal("scheduled"),
  v.literal("preparing"),
  v.literal("ready"),
  v.literal("completed"),
  v.literal("cancelled"),
);
export type EncomendaStage = Infer<typeof encomendaStage>;
export const encomendaStageNames: Record<EncomendaStage, string> = {
  confirm: "A confirmar",
  scheduled: "Agendadas",
  preparing: "Em preparo",
  ready: "Prontas",
  completed: "Concluídas",
  cancelled: "Canceladas",
};
export const encomendaDetails = v.object({
  flavors: v.string(),
  measure: v.string(),
  decoration: v.string(),
  note: v.string(),
});
export const encomendaFields = v.object({
  dueAt: v.number(),
  version: v.number(),
  details: encomendaDetails,
  confirmedAt: v.optional(v.number()),
  confirmedBy: v.optional(v.id("operators")),
  startedAt: v.optional(v.number()),
  startedBy: v.optional(v.id("operators")),
});
export const encomendaPeriod = v.union(
  v.literal("today"),
  v.literal("tomorrow"),
  v.literal("upcoming"),
  v.literal("all"),
);
export type EncomendaPeriod = Infer<typeof encomendaPeriod>;
export function encomendaDayStart(now: number) {
  return Math.floor((now - 4 * 3600000) / 86400000) * 86400000 + 4 * 3600000;
}
export function encomendaRange(period: EncomendaPeriod, now: number) {
  const start = encomendaDayStart(now),
    tomorrow = start + 86400000;
  if (period === "today") return { from: 1, to: tomorrow };
  if (period === "tomorrow") return { from: tomorrow, to: tomorrow + 86400000 };
  if (period === "upcoming")
    return { from: tomorrow + 86400000, to: Number.MAX_SAFE_INTEGER };
  return { from: 1, to: Number.MAX_SAFE_INTEGER };
}
