import { ConvexError, v } from "convex/values";
import { mutation, query, type QueryCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import { requireManagerSession } from "../auth/sessionUtils";
import { bumpPeriodVersion, courierCalendarWindows, eligibleCourier, periodSetting, unitShiftHours } from "./courierPeriods";
import { defaultCourierShiftHours } from "./courierShiftHours";
import { scheduledWindow, unitScheduleDay } from "./courierScheduleRules";
import {
  applyDeliveryScheduleEdits, deliveryWindowShift, staffCalendarDates, staffScheduleSource, staffShift,
  type DeliveryWindow, type StaffScheduleMember,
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
    id: courierId, name: names.get(courierId)!, startAt, endAt,
  }));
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
      changes: changes.map(({ _id, date, shift, source, before, after, fact }) => ({
        id: _id, date, shift, source, before, after, actor: fact.actor.name, at: fact.at,
      })),
    };
  },
});

export const change = mutation({
  args: {
    ...scope, date: v.string(), shift: staffShift, source: staffScheduleSource,
    addId: v.id("operators"), removeId: v.optional(v.id("operators")),
    expectedRevision: v.string(), operationId: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, args.unit);
    const dates = staffCalendarDates(args.date, args.date);
    if (!dates.length || !/^[a-f0-9]{64}$/.test(args.operationId) || args.addId === args.removeId)
      throw new ConvexError("staff_schedule_invalid");
    const fingerprint = JSON.stringify([actor._id, args.date, args.shift, args.source, args.addId, args.removeId, args.expectedRevision]);
    const saved = await ctx.db.query("staffScheduleChanges")
      .withIndex("by_operation", q => q.eq("unit", args.unit).eq("operationId", args.operationId)).unique();
    if (saved) {
      if (saved.fingerprint !== fingerprint) throw new ConvexError("dispatch_conflict");
      return saved._id;
    }
    const data = await calendar(ctx, args.unit, dates);
    if (revision(data.changes, data.version, args.date, args.shift) !== args.expectedRevision)
      throw new ConvexError("dispatch_conflict");
    const newPerson = await ctx.db.get(args.addId);
    if (!newPerson?.active || !assignable(newPerson, args.unit)) throw new ConvexError("staff_schedule_invalid");
    const fact = { actor: { operatorId: actor._id, name: actor.name, role: actor.role }, at: Date.now() };
    let before: StaffScheduleMember[];
    let after: StaffScheduleMember[];
    let deliveryEdit: { remove: DeliveryWindow[]; add: DeliveryWindow[] } | undefined;
    let deliveryEndsAt: number | undefined;
    if (args.source === "delivery") {
      if (!(await eligibleCourier(ctx, args.unit, args.addId))) throw new ConvexError("staff_schedule_invalid");
      const windows = data.effective.filter(window => deliveryWindowShift(window.shift) === args.shift);
      const remove = windows.filter(row => row.courierId === args.removeId);
      if (windows.some(row => row.courierId === args.addId) || (args.removeId && !remove.length))
        throw new ConvexError("dispatch_conflict");
      const shift = args.shift === "custom" ? undefined : args.shift;
      const existing = remove.length ? remove : windows;
      if (!existing.length && !shift) throw new ConvexError("staff_schedule_invalid");
      const template = existing.length ? existing : [scheduledWindow(args.date, data.hours[shift!])];
      const add = template.map(({ startAt, endAt }) => ({ courierId: args.addId, startAt, endAt, ...(shift ? { shift } : {}) }));
      deliveryEdit = { remove, add: applyDeliveryScheduleEdits([], [{ remove: [], add }]) };
      before = await members(ctx, windows);
      after = await members(ctx, applyDeliveryScheduleEdits(windows, [deliveryEdit]));
      deliveryEndsAt = Math.max(...[...deliveryEdit.remove, ...deliveryEdit.add].map(row => row.endAt));
      if (deliveryEndsAt > fact.at) await bumpPeriodVersion(ctx, args.unit, data.version, fact);
    } else {
      if (args.shift === "custom") throw new ConvexError("staff_schedule_invalid");
      before = data.currentStaff.get(args.date + ":" + args.shift)?.after ?? [];
      if (before.some(row => row.id === args.addId) || (args.removeId && !before.some(row => row.id === args.removeId)))
        throw new ConvexError("dispatch_conflict");
      const window = before[0] ?? scheduledWindow(args.date, data.hours[args.shift]);
      const person = { id: args.addId, name: newPerson.name, startAt: window.startAt, endAt: window.endAt };
      after = args.removeId ? before.map(row => row.id === args.removeId ? person : row) : [...before, person];
    }
    return ctx.db.insert("staffScheduleChanges", {
      unit: args.unit, date: args.date, shift: args.shift, source: args.source, before, after, fact,
      operationId: args.operationId, fingerprint,
      ...(deliveryEdit ? { deliveryEdit, deliveryEndsAt } : {}),
    });
  },
});
