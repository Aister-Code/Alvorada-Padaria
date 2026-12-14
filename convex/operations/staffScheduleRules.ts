import { v, type Infer } from "convex/values";
import { courierShift, type CourierShift } from "./courierShiftHours";
import { dayMillis, scheduleDateEpoch } from "./courierScheduleRules";
import { functionNames, functionRole } from "../production/functions";

const normalizeSearch = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function staffNameMatches(query: string, name: string, code?: string) {
  const normalizedName = normalizeSearch(name);
  return normalizeSearch(query).trim().split(/\s+/).every(word => normalizedName.includes(word) || code?.includes(word));
}

export const staffShift = v.union(courierShift, v.literal("custom"));
export type StaffShift = Infer<typeof staffShift>;
export const staffScheduleSource = v.union(v.literal("staff"), v.literal("delivery"));
export const deliveryWindow = v.object({
  courierId: v.id("operators"),
  startAt: v.number(),
  endAt: v.number(),
  shift: v.optional(courierShift),
});
export type DeliveryWindow = Infer<typeof deliveryWindow>;

export const staffScheduleMember = v.object({
  id: v.id("operators"),
  name: v.string(),
  startAt: v.number(),
  endAt: v.number(),
  function: v.optional(functionRole),
});
export type StaffScheduleMember = Infer<typeof staffScheduleMember>;
export const staffAssignmentTime = v.object({
  function: v.optional(functionRole),
  startAt: v.number(),
  endAt: v.number(),
});
export const staffAssignmentInput = v.object({
  function: functionRole,
  startAt: v.number(),
  endAt: v.number(),
});
export const staffAssignmentRef = v.object({
  ...staffAssignmentTime.fields,
  id: v.id("operators"),
  date: v.string(),
  shift: staffShift,
  source: staffScheduleSource,
});
export type StaffAssignmentRef = Infer<typeof staffAssignmentRef>;
export function staffFunctionLabel(role?: StaffScheduleMember["function"]) {
  if (role === "atendente") return "Balcão";
  if (role === "producao") return "Apoio no preparo";
  return role ? functionNames[role] : "Equipe da loja";
}
export function sameAssignmentTime(a: Infer<typeof staffAssignmentTime>, b: Infer<typeof staffAssignmentTime>) {
  return a.startAt === b.startAt && a.endAt === b.endAt && a.function === b.function;
}

export function staffCalendarDate(epoch: number) {
  return new Date(epoch).toISOString().slice(0, 10);
}

export function staffCalendarDates(from: string, to: string) {
  const start = scheduleDateEpoch(from);
  const end = scheduleDateEpoch(to);
  const count = (end - start) / dayMillis + 1;
  if (!Number.isInteger(count) || count < 1 || count > 31) return [];
  return Array.from({ length: count }, (_, day) => staffCalendarDate(start + day * dayMillis));
}

export const deliveryWindowShift = (shift?: CourierShift): StaffShift => shift ?? "custom";
const windowKey = ({ courierId, startAt, endAt, shift }: DeliveryWindow) => JSON.stringify([courierId, startAt, endAt, shift]);
const timingKey = ({ startAt, endAt, shift }: DeliveryWindow) => JSON.stringify([startAt, endAt, shift]);

export function applyDeliveryScheduleEdits(windows: DeliveryWindow[], edits: ReadonlyArray<{
  remove: DeliveryWindow[];
  add: DeliveryWindow[];
}>) {
  const effective = new Map(windows.map(window => [windowKey(window), window]));
  for (const edit of edits) {
    const replaced = new Set(edit.remove.filter(window => effective.delete(windowKey(window))).map(timingKey));
    for (const window of edit.add) {
      if (!edit.remove.length || replaced.has(timingKey(window))) effective.set(windowKey(window), window);
    }
  }
  return [...effective.values()];
}
