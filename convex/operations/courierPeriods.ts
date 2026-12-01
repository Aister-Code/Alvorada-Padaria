import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import {
  query,
  mutation,
  type QueryCtx,
  type MutationCtx,
} from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole, isManagerRole } from "../auth/rolePermissions";
import { dispatchForOrder, dispatchKey } from "./dispatchContracts";
import type { BasketOrder } from "./basketContracts";
import {
  courierShift,
  courierShiftHours,
  defaultCourierShiftHours,
  sameCourierShiftHours,
  validCourierHours,
  validCourierShiftHours,
  type CourierShiftHours,
} from "./courierShiftHours";
import {
  courierDateAdjustment,
  courierFrequency,
  courierScheduleTiming,
  courierWorkInputs,
  dayMillis,
  hasOccurrence,
  proportionalPeriodCents,
  scheduledWindow,
  scheduleDateEpoch,
  unitScheduleDay,
} from "./courierScheduleRules";
import { applyDeliveryScheduleEdits, type DeliveryWindow } from "./staffScheduleRules";

type Ctx = QueryCtx | MutationCtx;
const scope = { credential: v.string(), unit: v.string() };
async function access(
  ctx: Ctx,
  args: { credential: string; unit: string },
  manager = false,
) {
  const session = await resolveOperatorSession(ctx, args.credential);
  if (!session) throw new ConvexError("client_unauthenticated");
  if (
    !args.unit ||
    args.unit === "*" ||
    (!session.units.includes(args.unit) && !session.units.includes("*")) ||
    (manager
      ? !isManagerRole(session.operator.role)
      : !hasOperationalRole(
          session.operator,
          ["gerente", "atendente"],
          args.unit,
        ))
  )
    throw new ConvexError("client_forbidden");
  return session.operator;
}
export async function eligibleCourier(
  ctx: Ctx,
  unit: string,
  id: Id<"operators">,
) {
  const person = await ctx.db.get(id);
  if (
    !person?.active ||
    (!person.units.includes(unit) && !person.units.includes("*"))
  )
    return null;
  const assignment = await ctx.db
    .query("productionAssignments")
    .withIndex("by_unit_operator", (q) =>
      q.eq("unit", unit).eq("operatorRef", id),
    )
    .unique();
  return person.role === "delivery" ||
    assignment?.functions?.includes("delivery")
    ? person
    : null;
}

export function periodSetting(ctx: Ctx, unit: string) {
  return ctx.db.query("deliveryCourierSettings")
    .withIndex("by_unit", q => q.eq("unit", unit)).unique();
}

async function dateAdjustment(ctx: Ctx, scheduleId: Id<"deliveryCourierSchedules">, date: string) {
  return ctx.db.query("deliveryCourierScheduleDates")
    .withIndex("by_date", q => q.eq("scheduleId", scheduleId).eq("date", date))
    .order("desc").first();
}

async function datedParticipants(ctx: Ctx, schedule: Doc<"deliveryCourierSchedules">, date: string) {
  const rows = await ctx.db.query("deliveryCourierScheduleDates")
    .withIndex("by_date", q => q.eq("scheduleId", schedule._id).eq("date", date)).collect();
  return [...new Set([...schedule.courierIds, ...rows.flatMap(row =>
    row.adjustment.kind === "team" ? row.adjustment.courierIds : [])])];
}

function occurrenceWindow(
  schedule: Doc<"deliveryCourierSchedules">, date: string,
  hoursForUnit?: CourierShiftHours, saved?: Doc<"deliveryCourierScheduleDates">,
) {
  const timing = schedule.timing;
  const hours = timing.kind === "fixed" ? timing.hours : hoursForUnit?.business;
  if (!hours) return null;
  const base = scheduledWindow(date, hours);
  const adjustment = saved?.adjustment ?? ({ kind: "original" } as const);
  const endAt = adjustment.kind === "short" ? scheduledWindow(date, { ...hours, end: adjustment.end }).endAt : base.endAt;
  return {
    startAt: base.startAt, endAt, hours, adjustment,
    shift: timing.kind === "fixed" ? timing.shift : undefined,
    plannedMinutes: (base.endAt - base.startAt) / 60000,
    courierIds: adjustment.kind === "cancel" ? [] : adjustment.kind === "team" ? adjustment.courierIds : schedule.courierIds,
  };
}

async function occurrence(ctx: Ctx, schedule: Doc<"deliveryCourierSchedules">, date: string) {
  if (!hasOccurrence(schedule, date)) return null;
  const [saved, settings] = await Promise.all([
    dateAdjustment(ctx, schedule._id, date),
    schedule.timing.kind === "business" ? unitShiftHours(ctx, schedule.unit) : undefined,
  ]);
  return occurrenceWindow(schedule, date, settings?.hours, saved ?? undefined);
}

async function activeOccurrences(ctx: Ctx, unit: string, now: number) {
  const today = unitScheduleDay(now);
  const yesterday = unitScheduleDay(now - dayMillis);
  const rows = await ctx.db.query("deliveryCourierSchedules")
    .withIndex("by_unit", q => q.eq("unit", unit).lte("startsOn", today)).collect();
  const occurrences = await Promise.all(rows.flatMap(row => [today, yesterday].map(day => occurrence(ctx, row, day))));
  return occurrences.filter((window): window is NonNullable<typeof window> =>
    window !== null && window.startAt <= now && now < window.endAt && window.courierIds.length > 0);
}
export async function courierCalendarWindows(ctx: Ctx, unit: string, dates: string[]): Promise<DeliveryWindow[]> {
  const first = dates[0];
  const last = dates[dates.length - 1];
  const [periods, recurring, settings] = await Promise.all([
    ctx.db.query("deliveryCourierPeriods").withIndex("by_unit_start", q => q.eq("unit", unit)
      .gte("startAt", Date.parse(first + "T00:00:00-04:00"))
      .lt("startAt", Date.parse(last + "T00:00:00-04:00") + dayMillis)).collect(),
    ctx.db.query("deliveryCourierSchedules").withIndex("by_unit", q => q.eq("unit", unit)
      .lte("startsOn", last)).collect(),
    unitShiftHours(ctx, unit),
  ]);
  const windows: DeliveryWindow[] = periods.flatMap(({ cancelled, courierId, startAt, endAt, shift }) => {
    return !cancelled ? [{ courierId, startAt, endAt, ...(shift ? { shift } : {}) }] : [];
  });
  const history = await Promise.all(recurring.filter(row => !row.endsOn || row.endsOn >= first)
    .map(async row => {
      const adjustments = await ctx.db.query("deliveryCourierScheduleDates").withIndex("by_date", q =>
        q.eq("scheduleId", row._id).gte("date", first).lte("date", last)).collect();
      const latestByDate = new Map(adjustments.map(adjustment => [adjustment.date, adjustment]));
      return dates.filter(date => hasOccurrence(row, date))
        .map(date => occurrenceWindow(row, date, settings?.hours, latestByDate.get(date)));
    }));
  for (const entry of history.flat()) {
    if (!entry) continue;
    const { startAt, endAt, shift } = entry;
    for (const courierId of entry.courierIds) windows.push({ courierId, startAt, endAt, ...(shift ? { shift } : {}) });
  }
  return windows;
}

async function activeCourierWindows(ctx: Ctx, unit: string, now: number) {
  const [periods, recurring, changes] = await Promise.all([
    ctx.db.query("deliveryCourierPeriods").withIndex("by_unit_end", q => q.eq("unit", unit).gt("endAt", now)).collect(),
    activeOccurrences(ctx, unit, now),
    ctx.db.query("staffScheduleChanges").withIndex("by_delivery_end", q => q.eq("unit", unit).gt("deliveryEndsAt", now)).collect(),
  ]);
  const windows = [
    ...periods.filter(period => !period.cancelled && period.startAt <= now),
    ...recurring.flatMap(({ courierIds, startAt, endAt, shift }) =>
      courierIds.map(courierId => ({ courierId, startAt, endAt, shift }))),
  ];
  const edits = changes.sort((a, b) => a._creationTime - b._creationTime)
    .flatMap(change => change.deliveryEdit ? [change.deliveryEdit] : []);
  return applyDeliveryScheduleEdits(windows, edits).filter(window => window.startAt <= now && now < window.endAt);
}

export async function periodCandidates(
  ctx: Ctx,
  unit: string,
  legacyManual = true,
) {
  const setting = await periodSetting(ctx, unit);
  const people = new Map<
    Id<"operators">,
    { id: Id<"operators">; name: string }
  >();
  if (setting) {
    for (const { courierId } of await activeCourierWindows(ctx, unit, Date.now())) {
      if (people.has(courierId)) continue;
      const person = await eligibleCourier(ctx, unit, courierId);
      if (person) people.set(person._id, { id: person._id, name: person.name });
    }
  } else if (legacyManual) {
    // Compatibility before the manager first configures periods: manual only.
    for (const person of await ctx.db.query("operators").collect()) {
      if (await eligibleCourier(ctx, unit, person._id))
        people.set(person._id, { id: person._id, name: person.name });
    }
  }
  return {
    configured: !!setting,
    version: setting?.version ?? 0,
    people: [...people.values()].sort((a, b) =>
      a.name.localeCompare(b.name, "pt-BR"),
    ),
  };
}
export const available = query({
  args: { ...scope, refreshMinute: v.optional(v.number()) },
  handler: async (ctx, args) => {
    await access(ctx, args);
    return periodCandidates(ctx, args.unit);
  },
});

export const activeWindow = query({
  args: { ...scope, currentCourierId: v.optional(v.id("operators")), refreshMinute: v.number() },
  handler: async (ctx, args) => {
    await access(ctx, args, true);
    const windows = await activeCourierWindows(ctx, args.unit, Date.now());
    const preferred = windows.filter((row) => row.courierId === args.currentCourierId);
    const candidates = preferred.length ? preferred : windows;
    const first = candidates[0];
    if (!first || candidates.some((row) =>
      row.startAt !== first.startAt || row.endAt !== first.endAt || row.shift !== first.shift,
    )) return null;
    return { startAt: first.startAt, endAt: first.endAt, shift: first.shift };
  },
});

export function unitShiftHours(ctx: Ctx, unit: string) {
  return ctx.db
    .query("deliveryCourierShiftHours")
    .withIndex("by_unit", (q) => q.eq("unit", unit))
    .unique();
}

export const shiftHours = query({
  args: scope,
  handler: async (ctx, args) => {
    await access(ctx, args, true);
    const row = await unitShiftHours(ctx, args.unit);
    return {
      hours: row?.hours ?? defaultCourierShiftHours,
      version: row?.version ?? 0,
    };
  },
});

export const saveShiftHours = mutation({
  args: { ...scope, hours: courierShiftHours, expectedVersion: v.number() },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args, true);
    if (!validCourierShiftHours(args.hours))
      throw new ConvexError("dispatch_invalid");

    const row = await unitShiftHours(ctx, args.unit);
    if (row && sameCourierShiftHours(row.hours, args.hours)) {
      return { version: row.version };
    }
    if ((row?.version ?? 0) !== args.expectedVersion)
      throw new ConvexError("dispatch_conflict");

    const version = args.expectedVersion + 1;
    const next = {
      hours: args.hours,
      version,
      fact: {
        actor: { operatorId: actor._id, name: actor.name, role: actor.role },
        at: Date.now(),
      },
    };
    if (row) await ctx.db.patch(row._id, next);
    else await ctx.db.insert("deliveryCourierShiftHours", { ...next, unit: args.unit });
    return { version };
  },
});

export const list = query({
  args: { ...scope, paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await access(ctx, args, true);
    if (
      !Number.isSafeInteger(args.paginationOpts.numItems) ||
      args.paginationOpts.numItems < 1 ||
      args.paginationOpts.numItems > 50
    )
      throw new ConvexError("dispatch_invalid");
    const rows = await ctx.db
      .query("deliveryCourierPeriods")
      .withIndex("by_unit_end", (q) => q.eq("unit", args.unit))
      .order("desc")
      .paginate(args.paginationOpts);
    return {
      ...rows,
      page: await Promise.all(
        rows.page.map(async (row) => ({
          ...row,
          name: (await ctx.db.get(row.courierId))?.name ?? "Entregador",
        })),
      ),
    };
  },
});
export const save = mutation({
  args: {
    ...scope,
    courierId: v.id("operators"),
    additionalCourierIds: v.optional(v.array(v.id("operators"))),
    startAt: v.number(),
    endAt: v.number(),
    shift: v.optional(courierShift),
    expectedVersion: v.number(),
    operationId: v.string(),
    cancelId: v.optional(v.id("deliveryCourierPeriods")),
    editId: v.optional(v.id("deliveryCourierPeriods")),
  },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args, true);
    const additional = args.additionalCourierIds ?? [];
    if (
      !/^[a-f0-9]{64}$/.test(args.operationId) ||
      ((args.cancelId || args.editId) && additional.length > 0) ||
      (args.editId && (args.cancelId || args.shift))
    )
      throw new ConvexError("dispatch_invalid");
    const courierIds = [...new Set([args.courierId, ...additional])].sort();
    const fingerprint = JSON.stringify([
      courierIds.length > 1 ? courierIds : args.courierId,
      args.startAt,
      args.endAt,
      args.expectedVersion,
      args.cancelId ?? null,
      ...(args.shift ? [args.shift] : []),
      ...(args.editId ? [args.editId] : []),
    ]);
    const previous = await ctx.db
      .query("deliveryCourierPeriodOperations")
      .withIndex("by_operation", (q) =>
        q
          .eq("unit", args.unit)
          .eq("actorId", actor._id)
          .eq("operationId", args.operationId),
      )
      .unique();
    if (previous) {
      if (previous.fingerprint !== fingerprint)
        throw new ConvexError("dispatch_conflict");
      return { version: previous.version };
    }
    const setting = await ctx.db
      .query("deliveryCourierSettings")
      .withIndex("by_unit", (q) => q.eq("unit", args.unit))
      .unique();
    if ((setting?.version ?? 0) !== args.expectedVersion)
      throw new ConvexError("dispatch_conflict");
    const fact = {
      actor: { operatorId: actor._id, name: actor.name, role: actor.role },
      at: Date.now(),
    };
    let periodId = args.cancelId ?? args.editId;
    let edit: Doc<"deliveryCourierPeriodOperations">["edit"];
    if (args.cancelId) {
      const row = await ctx.db.get(args.cancelId);
      if (
        !row ||
        row.unit !== args.unit ||
        row.cancelled ||
        row.courierId !== args.courierId ||
        row.startAt !== args.startAt ||
        row.endAt !== args.endAt
      )
        throw new ConvexError("dispatch_conflict");
      await ctx.db.patch(row._id, { cancelled: fact });
    } else {
      if (
        !Number.isSafeInteger(args.startAt) ||
        !Number.isSafeInteger(args.endAt) ||
        !Number.isFinite(new Date(args.startAt).getTime()) ||
        !Number.isFinite(new Date(args.endAt).getTime()) ||
        args.startAt >= args.endAt ||
        args.endAt <= fact.at
      )
        throw new ConvexError("dispatch_invalid");
      if (args.editId) {
        const row = await ctx.db.get(args.editId);
        if (!row || row.unit !== args.unit || row.cancelled || row.endAt <= fact.at)
          throw new ConvexError("dispatch_conflict");
        const { courierId, startAt, endAt } = args;
        if (row.startAt <= fact.at) {
          if (courierId !== row.courierId || startAt !== row.startAt)
            throw new ConvexError("dispatch_conflict");
        } else if (startAt < fact.at || !(await eligibleCourier(ctx, args.unit, courierId))) {
          throw new ConvexError("dispatch_invalid");
        }
        if (courierId === row.courierId && startAt === row.startAt && endAt === row.endAt)
          throw new ConvexError("dispatch_invalid");
        edit = {
          before: { courierId: row.courierId, startAt: row.startAt, endAt: row.endAt },
          after: { courierId, startAt, endAt },
        };
        await ctx.db.patch(row._id, edit.after);
      } else {
        const eligible = await Promise.all(courierIds.map((id) => eligibleCourier(ctx, args.unit, id)));
        if (eligible.some((person) => !person)) throw new ConvexError("dispatch_invalid");
        for (const courierId of courierIds) {
          const id = await ctx.db.insert("deliveryCourierPeriods", {
            unit: args.unit,
            courierId,
            startAt: args.startAt,
            endAt: args.endAt,
            shift: args.shift,
            created: fact,
          });
          periodId ??= id;
        }
      }
    }
    const version = (setting?.version ?? 0) + 1;
    if (setting) await ctx.db.patch(setting._id, { version, fact });
    else
      await ctx.db.insert("deliveryCourierSettings", {
        unit: args.unit,
        version,
        fact,
      });
    await ctx.db.insert("deliveryCourierPeriodOperations", {
      unit: args.unit,
      actorId: actor._id,
      operationId: args.operationId,
      fingerprint,
      version,
      periodId: periodId!,
      fact,
      ...(edit && { edit }),
    });
    return { version };
  },
});

function scheduleActor(actor: Doc<"operators">) {
  return { actor: { operatorId: actor._id, name: actor.name, role: actor.role }, at: Date.now() };
}

export async function bumpPeriodVersion(ctx: MutationCtx, unit: string, version: number, fact: ReturnType<typeof scheduleActor>) {
  const setting = await periodSetting(ctx, unit);
  if ((setting?.version ?? 0) !== version) throw new ConvexError("dispatch_conflict");
  const next = { version: version + 1, fact };
  if (setting) await ctx.db.patch(setting._id, next);
  else await ctx.db.insert("deliveryCourierSettings", { unit, ...next });
}

export const schedules = query({
  args: scope,
  handler: async (ctx, args) => {
    await access(ctx, args, true);
    const [rows, setting] = await Promise.all([
      ctx.db.query("deliveryCourierSchedules").withIndex("by_unit", q => q.eq("unit", args.unit)).order("desc").collect(),
      periodSetting(ctx, args.unit),
    ]);
    return { rows, version: setting?.version ?? 0 };
  },
});

export const saveSchedule = mutation({
  args: {
    ...scope,
    frequency: courierFrequency,
    days: v.array(v.number()),
    startsOn: v.string(),
    endsOn: v.optional(v.string()),
    timing: courierScheduleTiming,
    courierIds: v.array(v.id("operators")),
    expectedVersion: v.number(),
    operationId: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args, true);
    const { credential, expectedVersion, ...input } = args;
    void credential;
    const courierIds = [...new Set(input.courierIds)].sort();
    const days = input.frequency === "daily" ? [] : [...new Set(input.days)].sort();
    const data = { ...input, courierIds, days };
    if (!/^[a-f0-9]{64}$/.test(data.operationId) ||
      !Number.isFinite(scheduleDateEpoch(data.startsOn)) ||
      (data.endsOn !== undefined && (!Number.isFinite(scheduleDateEpoch(data.endsOn)) || data.endsOn < data.startsOn)) ||
      (data.frequency === "weekly" && (!days.length || days.some(day => !Number.isInteger(day) || day < 0 || day > 6))) ||
      (data.frequency === "daily" && data.timing.kind !== "business") ||
      !courierIds.length || courierIds.length > 50) throw new ConvexError("dispatch_invalid");
    const saved = await ctx.db.query("deliveryCourierSchedules")
      .withIndex("by_operation", q => q.eq("unit", data.unit).eq("operationId", data.operationId)).unique();
    if (saved) {
      if (saved.created.actor.operatorId !== actor._id || saved.frequency !== data.frequency ||
        saved.startsOn !== data.startsOn || saved.endsOn !== data.endsOn ||
        JSON.stringify([saved.days, saved.courierIds, saved.timing]) !== JSON.stringify([days, courierIds, data.timing]))
        throw new ConvexError("dispatch_conflict");
      return saved._id;
    }
    if (data.timing.kind === "business" ? !(await unitShiftHours(ctx, args.unit))?.hours.business
      : !validCourierHours(data.timing.hours)) throw new ConvexError("dispatch_invalid");
    if ((await Promise.all(courierIds.map(id => eligibleCourier(ctx, args.unit, id)))).some(person => !person))
      throw new ConvexError("dispatch_invalid");
    const fact = scheduleActor(actor);
    await bumpPeriodVersion(ctx, args.unit, expectedVersion, fact);
    return ctx.db.insert("deliveryCourierSchedules", { ...data, created: fact });
  },
});

const dateArgs = { ...scope, scheduleId: v.id("deliveryCourierSchedules"), date: v.string() };
async function scheduleForUnit(ctx: Ctx, unit: string, id: Id<"deliveryCourierSchedules">) {
  const row = await ctx.db.get(id);
  if (!row || row.unit !== unit) throw new ConvexError("client_unavailable");
  return row;
}

export const scheduleDate = query({
  args: dateArgs,
  handler: async (ctx, args) => {
    await access(ctx, args, true);
    const row = await scheduleForUnit(ctx, args.unit, args.scheduleId);
    const window = await occurrence(ctx, row, args.date);
    if (!window) return null;
    const history = await ctx.db.query("deliveryCourierScheduleWork")
      .withIndex("by_date", q => q.eq("scheduleId", row._id).eq("date", args.date)).order("desc").collect();
    const latest = new Map<Id<"operators">, (typeof history)[number]>();
    for (const work of history) if (!latest.has(work.courierId)) latest.set(work.courierId, work);
    return { ...window, work: [...latest.values()], participants: await datedParticipants(ctx, row, args.date) };
  },
});

export const saveScheduleDate = mutation({
  args: {
    ...dateArgs,
    adjustment: v.optional(courierDateAdjustment),
    work: v.optional(courierWorkInputs),
    expectedVersion: v.number(),
  },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args, true);
    const row = await scheduleForUnit(ctx, args.unit, args.scheduleId);
    const window = await occurrence(ctx, row, args.date);
    if (!window || (!args.adjustment && !args.work)) throw new ConvexError("dispatch_invalid");
    let adjustment = args.adjustment ?? window.adjustment;
    if (args.adjustment && adjustment.kind === "team") {
      const ids = [...new Set(adjustment.courierIds)].sort();
      if (!ids.length || ids.length > 50 ||
        (await Promise.all(ids.map(id => eligibleCourier(ctx, args.unit, id)))).some(person => !person))
        throw new ConvexError("dispatch_invalid");
      adjustment = { kind: "team", courierIds: ids };
    }
    if (args.adjustment && adjustment.kind === "short") {
      const hours = { ...window.hours, end: adjustment.end };
      const shortened = scheduledWindow(args.date, hours);
      if (!validCourierHours(hours) || shortened.endAt >= window.startAt + window.plannedMinutes * 60_000 ||
        shortened.endAt <= window.startAt) throw new ConvexError("dispatch_invalid");
    }
    const previousWork = args.work ? await ctx.db.query("deliveryCourierScheduleWork")
      .withIndex("by_date", q => q.eq("scheduleId", row._id).eq("date", args.date)
        .eq("courierId", args.work!.courierId)).order("desc").first() : null;
    const newWork = args.work && (!previousWork || previousWork.workedMinutes !== args.work.workedMinutes ||
      previousWork.agreedCents !== args.work.agreedCents) ? args.work : null;
    const fact = scheduleActor(actor);
    if (newWork && (
      !Number.isSafeInteger(newWork.workedMinutes) || newWork.workedMinutes < 0 || newWork.workedMinutes > 1440 ||
      !Number.isSafeInteger(newWork.agreedCents) || newWork.agreedCents < 0 || newWork.agreedCents > 99_999_999 ||
      fact.at < window.startAt ||
      !([...(await datedParticipants(ctx, row, args.date)), ...(adjustment.kind === "team" ? adjustment.courierIds : [])]
        .includes(newWork.courierId) || previousWork)
    )) throw new ConvexError("dispatch_invalid");
    const changed = JSON.stringify(adjustment) !== JSON.stringify(window.adjustment);
    if (!changed && !newWork) return;
    await bumpPeriodVersion(ctx, args.unit, args.expectedVersion, fact);
    if (changed) await ctx.db.insert("deliveryCourierScheduleDates", {
      scheduleId: row._id, date: args.date, adjustment, fact,
    });
    if (newWork) {
      const plannedMinutes = previousWork?.plannedMinutes ?? window.plannedMinutes;
      await ctx.db.insert("deliveryCourierScheduleWork", {
        scheduleId: row._id, date: args.date, ...newWork, plannedMinutes, fact,
        amountCents: proportionalPeriodCents(newWork.agreedCents, newWork.workedMinutes, plannedMinutes),
      });
    }
  },
});
// Only a physical forwarding mutation can auto-assign. Reads and schedule edits never move orders.
export async function assignPeriodCourier(
  ctx: MutationCtx,
  unit: string,
  order: BasketOrder,
  fact: Doc<"orderConferences">["sender"],
) {
  if (await dispatchForOrder(ctx, unit, order)) return;
  const candidates = await periodCandidates(ctx, unit, false);
  if (!candidates.configured || candidates.people.length !== 1) return;
  const person = candidates.people[0];
  const id = await ctx.db.insert("orderDispatches", {
    unit,
    order,
    orderKey: dispatchKey(order),
    state: "assigned",
    version: 1,
    assignedTo: person.id,
    assignedName: person.name,
    assigned: fact,
  });
  await ctx.db.insert("orderDispatchEvents", {
    dispatchId: id,
    unit,
    order,
    actor: fact.actor,
    action: "assign",
    timestamp: fact.at,
    version: 1,
    before: null,
    after: {
      id,
      state: "assigned",
      version: 1,
      assignedTo: person.id,
      assignedName: person.name,
      assigned: fact,
      departed: null,
      delivered: null,
      issue: null,
    },
    note: `Entregador do período · configuração ${candidates.version}`,
  });
}
