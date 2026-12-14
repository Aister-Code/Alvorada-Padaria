import { ConvexError, v, type Infer } from "convex/values";
import { CATALOG_STORE_TIME_ZONE } from "../catalog/merchandisingUtils";

export const deliveryFilters = v.object({
  from: v.optional(v.string()),
  through: v.optional(v.string()),
  courierId: v.optional(v.id("operators")),
});
export type DeliveryFilters = Infer<typeof deliveryFilters>;

export function storeDay(at: number): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CATALOG_STORE_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(at);
  const part = (key: string) => parts.find((p) => p.type === key)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function dayUTC(day: string): number {
  const value = Date.parse(`${day}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    !Number.isFinite(value) ||
    value < 0 ||
    new Date(value).toISOString().slice(0, 10) !== day
  )
    throw new ConvexError("delivery_invalid_filter");
  return value;
}

function midnight(utc: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CATALOG_STORE_TIME_ZONE,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hourCycle: "h23",
  }).formatToParts(utc);
  const n = (key: string) => Number(parts.find((p) => p.type === key)!.value);
  const wall = Date.UTC(
    n("year"),
    n("month") - 1,
    n("day"),
    n("hour"),
    n("minute"),
    n("second"),
  );
  return utc + (utc - wall);
}

export function deliveryPeriod(filters?: DeliveryFilters) {
  if (filters?.from === undefined && filters?.through === undefined)
    return null;
  if (!filters.from || !filters.through)
    throw new ConvexError("delivery_invalid_filter");
  const first = dayUTC(filters.from),
    last = dayUTC(filters.through);
  if (first > last) throw new ConvexError("delivery_invalid_filter");
  return { start: midnight(first), end: midnight(last + 86_400_000) };
}
