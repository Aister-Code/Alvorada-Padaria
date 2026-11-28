import { v, type Infer } from "convex/values";

export const courierShift = v.union(
  v.literal("morning"),
  v.literal("afternoon"),
  v.literal("night"),
);
export type CourierShift = Infer<typeof courierShift>;

export const courierShifts = ["morning", "afternoon", "night"] as const;
export const courierShiftNames = {
  morning: "Manhã",
  afternoon: "Tarde",
  night: "Noite",
} satisfies Record<CourierShift, string>;

export const courierHours = v.object({ start: v.string(), end: v.string() });
export type CourierHours = Infer<typeof courierHours>;
export const courierShiftHours = v.object({
  morning: courierHours,
  afternoon: courierHours,
  night: courierHours,
  business: v.optional(courierHours),
});
export type CourierShiftHours = Infer<typeof courierShiftHours>;

export const defaultCourierShiftHours: CourierShiftHours = {
  morning: { start: "06:00", end: "12:00" },
  afternoon: { start: "12:00", end: "18:00" },
  night: { start: "18:00", end: "00:00" },
};

export function validCourierShiftHours(value: CourierShiftHours) {
  return courierShifts.every(shift => validCourierHours(value[shift])) &&
    (!value.business || validCourierHours(value.business));
}

export function validCourierHours(value: CourierHours) {
  const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  return time.test(value.start) && time.test(value.end) && value.start !== value.end;
}

export function sameCourierShiftHours(a: CourierShiftHours, b: CourierShiftHours) {
  return [...courierShifts, "business" as const].every((shift) =>
    a[shift]?.start === b[shift]?.start && a[shift]?.end === b[shift]?.end,
  );
}
