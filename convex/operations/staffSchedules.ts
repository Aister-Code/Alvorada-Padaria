import { ConvexError, v } from "convex/values";
import { mutation, query, type MutationCtx, type QueryCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import { requireManagerSession } from "../auth/sessionUtils";
import { verifyPin } from "../auth/pins";
import { bumpPeriodVersion, courierCalendarWindows, eligibleCourier, periodSetting, unitShiftHours } from "./courierPeriods";
import { defaultCourierShiftHours } from "./courierShiftHours";
import { dayMillis, scheduleDateEpoch, scheduledWindow, unitScheduleDay } from "./courierScheduleRules";
import {
  applyDeliveryScheduleEdits, deliveryWindowShift, sameAssignmentTime, staffAssignmentInput, staffAssignmentTime,
  staffCalendarDates, staffScheduleSource, staffShift, type StaffAssignmentRef, type DeliveryWindow, type StaffScheduleMember,
} from "./staffScheduleRules";

const scope = { credential: v.string(), unit: v.string() };
const inUnit = (person: Doc<"operators">, unit: string) =>
  person.units.includes(unit) || person.units.includes("*");
const assignable = (person: Doc<"operators">, unit: string) =>
  inUnit(person, unit) && Number(person.operatorId) < 700 && person.role !== "superadmin";

async function calendar(ctx: QueryCtx, unit: string, dates: string[]) {
  const [windows, changes, settings, version] = await Promise.all([
    courierCalendarWindows(ctx, unit, dates),
    ctx.db.query("staffScheduleChanges").withIndex("by_unit_date", q => q.eq("unit", unit)
      .gte("date", dates[0]).lte("date", dates[dates.length - 1])).collect(),
    unitShiftHours(ctx, unit),
    periodSetting(ctx, unit),
  ]);
  const effective = applyDeliveryScheduleEdits(windows, changes.flatMap(row => row.deliveryEdit ? [row.deliveryEdit] : []));
  const currentStaff = new Map<string, Doc<"staffScheduleChanges">>();
  for (const row of changes) {
    if (row.source === "staff") currentStaff.set(row.date + ":" + row.shift, row);
  }
  return {
    effective, changes, currentStaff,
    hours: settings?.hours ?? defaultCourierShiftHours,
    version: version?.version ?? 0,
  };
}

function revision(changes: Doc<"staffScheduleChanges">[], version: number, date: string, shift: string) {
  const latest = changes.filter(row => row.date === date && row.shift === shift).at(-1);
  return JSON.stringify([latest?._id ?? "", version]);
}

async function members(ctx: QueryCtx, windows: DeliveryWindow[]) {
  const ids = [...new Set(windows.map(row => row.courierId))];
  const names = new Map(await Promise.all(ids.map(async id => [id, (await ctx.db.get(id))?.name ?? "Entregador"] as const)));
  return windows.map(({ courierId, startAt, endAt }) => ({
    id: courierId, name: names.get(courierId)!, startAt, endAt, function: "delivery" as const,
  }));
}

export async function requireStaffAssignment(ctx: QueryCtx, unit: string, slot: StaffAssignmentRef) {
  if (!staffCalendarDates(slot.date, slot.date).length || slot.date.slice(0, 7) < unitScheduleDay(Date.now()).slice(0, 7))
    throw new ConvexError("staff_schedule_closed");
  const data = await calendar(ctx, unit, [slot.date]);
  const rows = slot.source === "staff"
    ? data.currentStaff.get(slot.date + ":" + slot.shift)?.after ?? []
    : await members(ctx, data.effective.filter(window => deliveryWindowShift(window.shift) === slot.shift));
  if (!rows.some(row => row.id === slot.id && sameAssignmentTime(row, slot)))
    throw new ConvexError("dispatch_conflict");
}

async function verifyRetroactivePin(ctx: MutationCtx, actor: Doc<"operators">, unit: string, pin: string, now: number) {
  const prior = await ctx.db.query("staffSchedulePinAttempts").withIndex("by_operator_unit", q =>
    q.eq("operatorId", actor._id).eq("unit", unit)).unique();
  const windowMs = 15 * 60 * 1000;
  const startedAt = prior && now - prior.startedAt < windowMs ? prior.startedAt : now;
  const failed = prior?.startedAt === startedAt ? prior.failed : 0;
  if (failed >= 5) return false;
  if (await verifyPin("pin_" + pin, actor.pinHash)) {
    if (prior) await ctx.db.delete(prior._id);
    return true;
  }
  if (prior) await ctx.db.patch(prior._id, { failed: failed + 1, startedAt });
  else await ctx.db.insert("staffSchedulePinAttempts", { operatorId: actor._id, unit, failed: 1, startedAt });
  return false;
}

export const directory = query({
  args: scope,
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, args.unit);
    const [operators, assignments] = await Promise.all([
      ctx.db.query("operators").collect(),
      ctx.db.query("productionAssignments").withIndex("by_unit_operator", q => q.eq("unit", args.unit)).collect(),
    ]);
    const functionsByPerson = new Map(assignments.map(row => [row.operatorRef, row.functions ?? []]));
    return operators.filter(row => assignable(row, args.unit)).map(row => {
      const functions = functionsByPerson.get(row._id) ?? [];
      return {
        id: row._id, name: row.name, code: row.operatorId, role: row.role, active: row.active, functions,
        delivery: row.role === "delivery" || functions.includes("delivery"),
      };
    }).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  },
});

export const list = query({
  args: { ...scope, from: v.string(), to: v.string() },
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, args.unit);
    const dates = staffCalendarDates(args.from, args.to);
    if (!dates.length) throw new ConvexError("staff_schedule_range");
    const { effective, currentStaff, changes, hours, version } = await calendar(ctx, args.unit, dates);
    const deliveryPeople = await members(ctx, effective);
    return {
      hours, today: unitScheduleDay(Date.now()), version,
      entries: [
        ...[...currentStaff.values()].flatMap(row => row.after.map(person => ({
          ...person, date: row.date, shift: row.shift, source: "staff" as const,
        }))),
        ...effective.map((window, index) => ({
          ...deliveryPeople[index], date: unitScheduleDay(window.startAt),
          shift: deliveryWindowShift(window.shift), source: "delivery" as const,
        })),
      ],
      changes: changes.map(({ _id, date, shift, source, before, after, fact, authorizedBy }) => ({
        id: _id, date, shift, source, before, after, actor: fact.actor.name, at: fact.at,
        authorizedBy: authorizedBy?.name,
      })),
    };
  },
});

export const change = mutation({
  args: {
    ...scope, date: v.string(), shift: staffShift, source: staffScheduleSource,
    addId: v.optional(v.id("operators")), removeId: v.optional(v.id("operators")),
    assignment: v.optional(staffAssignmentInput), selected: v.optional(staffAssignmentTime),
    pin: v.optional(v.string()),
    expectedRevision: v.string(), operationId: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, args.unit);
    const dates = staffCalendarDates(args.date, args.date);
    if (!dates.length || !/^[a-f0-9]{64}$/.test(args.operationId) || args.addId === args.removeId ||
      (!args.addId && !args.selected) || (args.selected && !args.removeId) || (args.assignment && args.removeId))
      throw new ConvexError("staff_schedule_invalid");
    const now = Date.now();
    const today = unitScheduleDay(now);
    if (args.date.slice(0, 7) < today.slice(0, 7)) throw new ConvexError("staff_schedule_closed");
    const priorFingerprint = [actor._id, args.date, args.shift, args.source, args.addId, args.removeId, args.expectedRevision];
    const fingerprint = JSON.stringify(args.assignment || args.selected ? [...priorFingerprint, args.assignment, args.selected] : priorFingerprint);
    const saved = await ctx.db.query("staffScheduleChanges")
      .withIndex("by_operation", q => q.eq("unit", args.unit).eq("operationId", args.operationId)).unique();
    if (saved) {
      if (saved.fingerprint !== fingerprint) throw new ConvexError("dispatch_conflict");
      return saved._id;
    }
    const data = await calendar(ctx, args.unit, dates);
    if (revision(data.changes, data.version, args.date, args.shift) !== args.expectedRevision)
      throw new ConvexError("dispatch_conflict");
    const newPerson = args.addId ? await ctx.db.get(args.addId) : null;
    if (args.addId && (!newPerson?.active || !assignable(newPerson, args.unit))) throw new ConvexError("staff_schedule_invalid");
    const assignment = args.assignment;
    if (assignment && (!Number.isSafeInteger(assignment.startAt) || !Number.isSafeInteger(assignment.endAt) ||
      Math.abs(assignment.startAt - scheduleDateEpoch(args.date)) > 2 * dayMillis ||
      assignment.startAt >= assignment.endAt || assignment.endAt - assignment.startAt > dayMillis ||
      unitScheduleDay(assignment.startAt) !== args.date || (assignment.function === "delivery") !== (args.source === "delivery")))
      throw new ConvexError("staff_schedule_invalid");
    const fact = { actor: { operatorId: actor._id, name: actor.name, role: actor.role }, at: now };
    let before: StaffScheduleMember[];
    let after: StaffScheduleMember[];
    let deliveryEdit: { remove: DeliveryWindow[]; add: DeliveryWindow[] } | undefined;
    let deliveryEndsAt: number | undefined;
    if (args.source === "delivery") {
      if (args.addId && !(await eligibleCourier(ctx, args.unit, args.addId))) throw new ConvexError("staff_schedule_invalid");
      const windows = data.effective.filter(window => deliveryWindowShift(window.shift) === args.shift);
      const remove = windows.filter(row => row.courierId === args.removeId &&
        (!args.selected || sameAssignmentTime({ ...row, function: "delivery" }, args.selected)));
      if ((args.removeId && !remove.length) || (!args.selected && !assignment && windows.some(row => row.courierId === args.addId)))
        throw new ConvexError("dispatch_conflict");
      const shift = args.shift === "custom" ? undefined : args.shift;
      const existing = remove.length ? remove : windows;
      if (!assignment && !existing.length && !shift) throw new ConvexError("staff_schedule_invalid");
      const template = assignment ? [assignment] : existing.length ? existing : [scheduledWindow(args.date, data.hours[shift!])];
      const add = newPerson ? template.map(({ startAt, endAt }) => ({ courierId: newPerson._id, startAt, endAt, ...(shift ? { shift } : {}) })) : [];
      if (add.some(row => windows.some(existing => existing.courierId === row.courierId &&
        existing.startAt === row.startAt && existing.endAt === row.endAt))) throw new ConvexError("dispatch_conflict");
      deliveryEdit = { remove, add: applyDeliveryScheduleEdits([], [{ remove: [], add }]) };
      before = await members(ctx, windows);
      after = await members(ctx, applyDeliveryScheduleEdits(windows, [deliveryEdit]));
      deliveryEndsAt = Math.max(...[...deliveryEdit.remove, ...deliveryEdit.add].map(row => row.endAt));
    } else {
      if (args.shift === "custom") throw new ConvexError("staff_schedule_invalid");
      before = data.currentStaff.get(args.date + ":" + args.shift)?.after ?? [];
      const original = before.find(row => row.id === args.removeId && (!args.selected || sameAssignmentTime(row, args.selected)));
      if ((args.removeId && !original) || (!args.selected && !assignment && before.some(row => row.id === args.addId)))
        throw new ConvexError("dispatch_conflict");
      const window = assignment ?? original ?? scheduledWindow(args.date, data.hours[args.shift]);
      const role = assignment?.function ?? original?.function;
      const remaining = before.filter(row => row !== original);
      const person = newPerson && { id: newPerson._id, name: newPerson.name, startAt: window.startAt, endAt: window.endAt,
        ...(role ? { function: role } : {}) };
      if (person && remaining.some(row => row.id === person.id && sameAssignmentTime(row, person)))
        throw new ConvexError("dispatch_conflict");
      after = person ? [...remaining, person] : remaining;
    }
    const retroactive = args.date < today;
    if (retroactive && (!args.pin || !(await verifyRetroactivePin(ctx, actor, args.unit, args.pin, now)))) return null;
    if (deliveryEndsAt !== undefined && deliveryEndsAt > now) await bumpPeriodVersion(ctx, args.unit, data.version, fact);
    return ctx.db.insert("staffScheduleChanges", {
      unit: args.unit, date: args.date, shift: args.shift, source: args.source, before, after, fact,
      operationId: args.operationId, fingerprint,
      ...(retroactive ? { authorizedBy: fact.actor } : {}),
      ...(deliveryEdit ? { deliveryEdit, deliveryEndsAt } : {}),
    });
  },
});
