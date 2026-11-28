import { v, type Infer, ConvexError } from "convex/values";
import { CATALOG_STORE_TIME_ZONE } from "../catalog/merchandisingUtils";

export const estimatePeriod = v.object({
  id: v.union(v.literal("day"), v.literal("night")),
  startMinute: v.number(),
  endMinute: v.number(),
  preparationMinutes: v.number(),
  conferenceMinutes: v.number(),
  travelMinMinutes: v.number(),
  travelMaxMinutes: v.number(),
});
export type EstimatePeriod = Infer<typeof estimatePeriod>;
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
    readyAt: number | null;
    conferenceStartedAt?: number | null;
    releasedAt: number | null;
    departedAt: number | null;
    finished: boolean;
  },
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
    facts.receivedAt;
  const preparation =
    facts.readyAt === null &&
    facts.departedAt === null &&
    facts.releasedAt === null
      ? period.preparationMinutes
      : 0;
  const conference =
    facts.departedAt === null && facts.releasedAt === null
      ? period.conferenceMinutes
      : 0;
  return {
    basedAt,
    period: period.id,
    earliestAt:
      basedAt + (preparation + conference + period.travelMinMinutes) * 60_000,
    latestAt:
      basedAt + (preparation + conference + period.travelMaxMinutes) * 60_000,
  };
}
