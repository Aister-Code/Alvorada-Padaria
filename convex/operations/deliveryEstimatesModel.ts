import { v, type Infer, ConvexError } from "convex/values";
import { CATALOG_STORE_TIME_ZONE } from "../catalog/merchandisingUtils";

export const estimatePeriod = v.object({
  id: v.union(v.literal("day"), v.literal("night")),
  startMinute: v.number(),
  endMinute: v.number(),
  confirmationMinutes: v.optional(v.number()),
  preparationMinutes: v.number(),
  conferenceMinutes: v.number(),
  travelMinMinutes: v.number(),
  travelMaxMinutes: v.number(),
});
export type EstimatePeriod = Infer<typeof estimatePeriod>;
export const stageEstimateRules = v.object({
  categories: v.array(v.object({ id: v.id("categories"), minutes: v.number() })),
  products: v.array(v.object({ id: v.id("products"), minutes: v.number() })),
  minutesPerQueuedOrder: v.number(),
});
export type StageEstimateRules = Infer<typeof stageEstimateRules>;
export const deliveryEstimate = v.object({
  earliestAt: v.number(),
  latestAt: v.number(),
  period: v.union(v.literal("day"), v.literal("night")),
  basedAt: v.number(),
});
export type DeliveryEstimate = Infer<typeof deliveryEstimate>;

export function storeMinute(at: number) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CATALOG_STORE_TIME_ZONE,
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(at);
  return (
    Number(parts.find((p) => p.type === "hour")!.value) * 60 +
    Number(parts.find((p) => p.type === "minute")!.value)
  );
}

export function withinPeriod(minute: number, period: EstimatePeriod) {
  return period.startMinute < period.endMinute
    ? minute >= period.startMinute && minute < period.endMinute
    : minute >= period.startMinute || minute < period.endMinute;
}

export function validateEstimatePeriods(periods: EstimatePeriod[]) {
  if (
    !periods.length ||
    periods.length > 2 ||
    new Set(periods.map((p) => p.id)).size !== periods.length
  )
    throw new ConvexError("delivery_estimate_invalid");
  for (const period of periods) {
    if (
      Object.values(period).some(
        (value) => typeof value === "number" && !Number.isSafeInteger(value),
      ) ||
      period.startMinute < 0 ||
      period.startMinute >= 1440 ||
      period.endMinute < 0 ||
      period.endMinute >= 1440 ||
      period.startMinute === period.endMinute ||
      (period.confirmationMinutes ?? 0) < 0 ||
      (period.confirmationMinutes ?? 0) > 120 ||
      period.preparationMinutes < 0 ||
      period.preparationMinutes > 240 ||
      period.conferenceMinutes < 0 ||
      period.conferenceMinutes > 120 ||
      period.travelMinMinutes < 1 ||
      period.travelMaxMinutes > 240 ||
      period.travelMaxMinutes < period.travelMinMinutes
    )
      throw new ConvexError("delivery_estimate_invalid");
  }
  if (
    periods.length === 2 &&
    Array.from({ length: 1440 }, (_, minute) => minute).some((minute) =>
      periods.every((period) => withinPeriod(minute, period)),
    )
  )
    throw new ConvexError("delivery_estimate_overlap");
}

export function estimateFromFacts(
  periods: EstimatePeriod[],
  facts: {
    receivedAt: number;
    startedAt: number | null;
    confirmedAt?: number | null;
    readyAt: number | null;
    conferenceStartedAt?: number | null;
    releasedAt: number | null;
    departedAt: number | null;
    finished: boolean;
  },
  preparationOverride?: number,
): DeliveryEstimate | null {
  if (facts.finished) return null;
  const period = periods.find((p) =>
    withinPeriod(storeMinute(facts.receivedAt), p),
  );
  if (!period) return null;
  const basedAt =
    facts.departedAt ??
    facts.releasedAt ??
    (facts.conferenceStartedAt && facts.readyAt
      ? Math.max(facts.conferenceStartedAt, facts.readyAt)
      : null) ??
    facts.readyAt ??
    facts.startedAt ??
    facts.confirmedAt ??
    facts.receivedAt;
  const preparation =
    facts.readyAt === null &&
    facts.departedAt === null &&
    facts.releasedAt === null
      ? (preparationOverride ?? period.preparationMinutes)
      : 0;
  const conference =
    facts.departedAt === null && facts.releasedAt === null
      ? period.conferenceMinutes
      : 0;
  const confirmation = !facts.confirmedAt && !facts.startedAt && !facts.readyAt && !facts.releasedAt && !facts.departedAt
    ? (period.confirmationMinutes ?? 0) : 0;
  return {
    basedAt,
    period: period.id,
    earliestAt:
      basedAt + (confirmation + preparation + conference + period.travelMinMinutes) * 60_000,
    latestAt:
      basedAt + (confirmation + preparation + conference + period.travelMaxMinutes) * 60_000,
  };
}

export function preparationEstimate(
  rules: StageEstimateRules | undefined,
  items: { productId: string; categoryId?: string }[],
  fallback: number,
) {
  if (!rules || items.length === 0) return fallback;
  const products = new Map<string, number>(rules.products.map(row => [row.id, row.minutes]));
  const categories = new Map<string, number>(rules.categories.map(row => [row.id, row.minutes]));
  // Production stations can work in parallel; the longest configured item sets the preparation window.
  return Math.max(...items.map(({ productId, categoryId }) =>
    products.get(productId) ?? (categoryId ? categories.get(categoryId) : undefined) ?? fallback));
}

export function cartEstimate(period: EstimatePeriod, preparation: number, queued: number, minutesPerOrder: number) {
  const extraMinutes = Math.min(120, Math.max(0, queued) * minutesPerOrder);
  const beforeTravel = (period.confirmationMinutes ?? 0) + preparation + period.conferenceMinutes + extraMinutes;
  return { minMinutes: beforeTravel + period.travelMinMinutes, maxMinutes: beforeTravel + period.travelMaxMinutes, extraMinutes };
}
