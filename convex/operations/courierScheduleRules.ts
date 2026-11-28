import { v, type Infer } from "convex/values";
import { courierHours, courierShift, type CourierHours } from "./courierShiftHours";

export const courierFrequency = v.union(v.literal("daily"), v.literal("weekly"));
export const courierScheduleTiming = v.union(
  v.object({ kind: v.literal("business") }),
  v.object({ kind: v.literal("fixed"), hours: courierHours, shift: v.optional(courierShift) }),
);
export const courierDateAdjustment = v.union(
  v.object({ kind: v.literal("original") }),
  v.object({ kind: v.literal("team"), courierIds: v.array(v.id("operators")) }),
  v.object({ kind: v.literal("short"), end: v.string() }),
  v.object({ kind: v.literal("cancel") }),
);
export const courierWorkInputs = v.object({
  courierId: v.id("operators"),
  agreedCents: v.number(),
  workedMinutes: v.number(),
});
type Schedule = {
  startsOn: string;
  endsOn?: string;
  frequency: Infer<typeof courierFrequency>;
  days: number[];
};

// Rondônia stays on UTC−4. Schedule dates identify the date the period starts.
export const dayMillis = 86_400_000;
const unitOffset = 4 * 60 * 60 * 1000;
export const unitScheduleDay = (epoch: number) => new Date(epoch - unitOffset).toISOString().slice(0, 10);

export function scheduleDateEpoch(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NaN;
  const epoch = Date.parse(`${date}T00:00:00Z`);
  return Number.isFinite(epoch) && new Date(epoch).toISOString().slice(0, 10) === date ? epoch : NaN;
}

export function hasOccurrence(schedule: Schedule, date: string) {
  const epoch = scheduleDateEpoch(date);
  return Number.isFinite(epoch) && schedule.startsOn <= date &&
    (!schedule.endsOn || date <= schedule.endsOn) &&
    (schedule.frequency === "daily" || schedule.days.includes(new Date(epoch).getUTCDay()));
}

export function scheduledWindow(date: string, hours: CourierHours) {
  const startAt = Date.parse(`${date}T${hours.start}:00-04:00`);
  const endAt = Date.parse(`${date}T${hours.end}:00-04:00`);
  return { startAt, endAt: endAt < startAt ? endAt + dayMillis : endAt };
}

export function proportionalPeriodCents(agreedCents: number, workedMinutes: number, plannedMinutes: number) {
  return Math.round(agreedCents * workedMinutes / plannedMinutes);
}
