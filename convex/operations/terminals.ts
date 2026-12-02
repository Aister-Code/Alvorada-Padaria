import { ConvexError, v, type Infer } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { requireManagerSession, resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole, isManagerRole } from "../auth/rolePermissions";
import { basketOrder, type BasketOrder } from "./basketContracts";
import { dispatchForOrder, dispatchKey } from "./dispatchContracts";
import { financialRecord, financialSource } from "./financeHelpers";
import { netReceived } from "./financeContracts";
import { hasPixBalance, pixPlannedOnTerminal, terminalSupportsPix, usesTerminalForBalance } from "./deliveryPaymentSettings";
import { eligibleCourier } from "./courierPeriods";
import {
  terminalAction,
  terminalDestination,
  terminalIdentity,
  terminalSector,
  terminalSectorLabels,
  type TerminalAction,
} from "./terminalsContracts";

type Context = QueryCtx | MutationCtx;
const scope = { credential: v.string(), unit: v.string() };
const paymentMode = v.union(v.literal("atendimento"), v.literal("delivery"), v.literal("caixa"));
type TerminalPaymentMode = "atendimento" | "delivery" | "caixa";

async function cashRequestTarget(
  ctx: Context,
  actor: Doc<"operators">,
  args: { unit: string; order: BasketOrder; paymentMode: TerminalPaymentMode },
) {
  const { unit, order, paymentMode: mode } = args;
  const role = mode === "atendimento" ? "atendente" : mode;
  if (unit !== "matriz" || !hasOperationalRole(actor, ["gerente", role], unit)) return null;
  const dispatch = await dispatchForOrder(ctx, unit, order);
  if (mode === "delivery" && !isManagerRole(actor.role) && dispatch?.assignedTo !== actor._id) return null;
  const source = await financialSource(ctx, unit, order);
  const record = await financialRecord(ctx, unit, order);
  if (source.cancelled || netReceived(record) >= source.totalCents) return null;
  const holder = record?.receipt?.courierId ??
    (dispatch?.departed && !dispatch.storeReturn ? dispatch.assignedTo : undefined);
  const equipment = await paymentEquipment(ctx, { unit, order, mode }, holder, actor._id);
  if (equipment.rows.length) return null;

  const recipients = (await ctx.db.query("operators").collect()).filter(person =>
    person.active && person._id !== actor._id &&
    (person.units.includes(unit) || person.units.includes("*")) &&
    hasOperationalRole(person, ["caixa"], unit));
  return recipients.length ? { number: source.number, recipients } : null;
}

async function eligibleOperator(ctx: Context, unit: string, id: Id<"operators">) {
  const person = await ctx.db.get(id);
  if (!person?.active || (!person.units.includes(unit) && !person.units.includes("*")))
    throw new ConvexError("client_forbidden");
  return person;
}

function terminalExtras(ctx: Context, unit: string, id: Id<"operators">) {
  return ctx.db.query("operationalExtras").withIndex("by_operator_action", q =>
    q.eq("unit", unit).eq("operatorId", id).eq("action", "link_delivery_terminal"));
}

function orderGrants(ctx: Context, unit: string, order: BasketOrder, id: Id<"operators">) {
  return ctx.db.query("orderTerminalGrants").withIndex("by_order_operator", q =>
    q.eq("unit", unit).eq("orderKey", dispatchKey(order)).eq("operatorId", id));
}

export const extraAccess = query({
  args: { ...scope, operatorId: v.id("operators") },
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, args.unit);
    const person = await eligibleOperator(ctx, args.unit, args.operatorId);
    const current = await terminalExtras(ctx, args.unit, person._id).order("desc").first();
    return { enabled: Boolean(current && current.revokedAt === undefined) };
  },
});

export const setExtraAccess = mutation({
  args: { ...scope, operatorId: v.id("operators"), enabled: v.boolean() },
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, args.unit);
    const person = await eligibleOperator(ctx, args.unit, args.operatorId);
    if (actor._id === person._id || isManagerRole(person.role) || args.unit !== "matriz")
      throw new ConvexError("client_forbidden");
    const current = await terminalExtras(ctx, args.unit, person._id).order("desc").first();
    const active = current && current.revokedAt === undefined;
    if (args.enabled && !active)
      await ctx.db.insert("operationalExtras", {
        unit: args.unit, operatorId: person._id, action: "link_delivery_terminal",
        grantedAt: Date.now(), grantedBy: actor._id,
      });
    if (!args.enabled && active)
      await ctx.db.patch(current._id, { revokedAt: Date.now(), revokedBy: actor._id });
  },
});

async function contextualDispatch(ctx: Context, unit: string, order: BasketOrder) {
  if (unit !== "matriz") return null;
  const dispatch = await dispatchForOrder(ctx, unit, order);
  if (!dispatch || (dispatch.state !== "assigned" && dispatch.state !== "en_route") ||
      dispatch.storeReturn || dispatch.cancelledReturn) return null;
  const source = await financialSource(ctx, unit, order);
  return source.delivery && !source.cancelled ? dispatch : null;
}

async function returnedDelivery(ctx: Context, unit: string, order: BasketOrder) {
  if (unit !== "matriz") return null;
  const dispatch = await dispatchForOrder(ctx, unit, order);
  if (dispatch?.state !== "delivered" || !dispatch.storeReturn || dispatch.cancelledReturn)
    return null;
  const source = await financialSource(ctx, unit, order);
  if (!source.delivery || source.cancelled ||
      netReceived(await financialRecord(ctx, unit, order)) >= source.totalCents) return null;
  return { dispatch, returnedAt: dispatch.storeReturn.at, number: source.number };
}

function matchesReturnedDelivery(
  terminal: Doc<"paymentTerminals">,
  delivery: NonNullable<Awaited<ReturnType<typeof returnedDelivery>>>,
) {
  const { dispatch, returnedAt } = delivery;
  return terminal.active && terminal.holderId === dispatch.assignedTo &&
    terminal.issued !== undefined && terminal.issued.at <= returnedAt &&
    (!dispatch.equipment?.length || dispatch.equipment.some(item => item.id === terminal._id));
}

export const contextual = query({
  args: { ...scope, order: basketOrder, paymentMode: v.optional(paymentMode) },
  handler: async (ctx, args) => {
    const resolved = await resolveOperatorSession(ctx, args.credential);
    if (!resolved || (!resolved.units.includes(args.unit) && !resolved.units.includes("*"))) return null;
    const actor = resolved.operator;
    const canRequest = args.paymentMode
      ? Boolean(await cashRequestTarget(ctx, actor, { ...args, paymentMode: args.paymentMode }))
      : false;
    const manager = isManagerRole(actor.role);
    const returned = manager && args.paymentMode
      ? await returnedDelivery(ctx, args.unit, args.order) : null;
    const returnable = returned ? (await ctx.db.query("paymentTerminals")
      .withIndex("by_holder", q => q.eq("unit", args.unit).eq("holderId", returned.dispatch.assignedTo)).collect())
      .filter(row => matchesReturnedDelivery(row, returned))
      .map(row => ({ id: row._id, name: row.name, version: row.version, holder: returned.dispatch.assignedName })) : [];
    const fallback = canRequest || returnable.length
      ? { canRequest, courier: null, terminals: [], operators: [], canLink: false, returnable }
      : null;
    const cashier = hasOperationalRole(actor, ["gerente", "caixa"], args.unit);
    const extra = await terminalExtras(ctx, args.unit, actor._id).order("desc").first();
    const grant = await orderGrants(ctx, args.unit, args.order, actor._id).order("desc").first();
    const activeGrant = grant && grant.usedAt === undefined && grant.revokedAt === undefined && grant.expiresAt > Date.now() ? grant : null;
    if (!cashier && (!extra || extra.revokedAt !== undefined) && !activeGrant) return fallback;
    const dispatch = await contextualDispatch(ctx, args.unit, args.order);
    if (!dispatch) return fallback;
    const recurring = cashier || (extra && extra.revokedAt === undefined);
    if (!recurring && activeGrant?.courierId !== dispatch.assignedTo) return fallback;
    const terminals = await ctx.db.query("paymentTerminals")
      .withIndex("by_unit", q => q.eq("unit", args.unit)).collect();
    const operators = manager ? (await ctx.db.query("operators").collect())
      .filter(p => p.active && p._id !== actor._id && !isManagerRole(p.role) &&
        (p.units.includes(args.unit) || p.units.includes("*")))
      .map(p => ({ id: p._id, name: p.name })) : [];
    return {
      canRequest,
      canLink: true,
      courier: dispatch.assignedName,
      terminals: terminals.filter(row => row.active && !row.issue && !row.holderId &&
        (recurring || row._id === activeGrant?.terminalId))
        .map(row => ({ id: row._id, name: row.name, version: row.version })),
      operators,
      returnable,
    };
  },
});

export const requestFromCashier = mutation({
  args: { ...scope, order: basketOrder, paymentMode, operationId: v.string() },
  handler: async (ctx, args) => {
    const session = await resolveOperatorSession(ctx, args.credential);
    if (!session || (!session.units.includes(args.unit) && !session.units.includes("*")))
      throw new ConvexError("client_forbidden");
    if (!/^[a-f0-9]{64}$/.test(args.operationId)) throw new ConvexError("terminal_invalid");
    const actor = session.operator;
    const fingerprint = JSON.stringify(["payment_terminal", args.unit, dispatchKey(args.order)]);
    const prior = await ctx.db.query("administrativeMessages")
      .withIndex("by_sender_operation", q => q.eq("senderId", actor._id).eq("operationId", args.operationId))
      .unique();
    if (prior) {
      if (prior.operationFingerprint !== fingerprint) throw new ConvexError("terminal_invalid");
      return;
    }
    const target = await cashRequestTarget(ctx, actor, args);
    if (!target) throw new ConvexError("terminal_payment_unavailable");
    const now = new Date().toISOString();
    await ctx.db.insert("administrativeMessages", {
      unit: args.unit,
      senderId: actor._id,
      senderName: actor.name,
      recipientIds: target.recipients.map(person => person._id),
      recipientNames: target.recipients.map(person => person.name),
      kind: "notice",
      area: "financeiro",
      title: "Maquineta solicitada",
      note: `Pedido ${target.number} precisa de uma maquineta para receber o pagamento.`,
      status: "pending",
      reason: "",
      version: 1,
      createdAt: now,
      updatedAt: now,
      operationId: args.operationId,
      operationFingerprint: fingerprint,
    });
  },
});

export const grantContextualLink = mutation({
  args: { ...scope, order: basketOrder, operatorId: v.id("operators"), terminalId: v.id("paymentTerminals"), reason: v.string() },
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, args.unit);
    const person = await eligibleOperator(ctx, args.unit, args.operatorId);
    const dispatch = await contextualDispatch(ctx, args.unit, args.order);
    const terminal = await ctx.db.get(args.terminalId);
    const reason = args.reason.trim();
    if (!dispatch || person._id === actor._id || isManagerRole(person.role) ||
        terminal?.unit !== args.unit || !terminal.active || terminal.issue || terminal.holderId ||
        reason.length < 3 || reason.length > 500) throw new ConvexError("terminal_invalid");
    const now = Date.now();
    const prior = await orderGrants(ctx, args.unit, args.order, person._id).order("desc").first();
    if (prior && prior.usedAt === undefined && prior.revokedAt === undefined && prior.expiresAt > now)
      await ctx.db.patch(prior._id, { revokedAt: now, revokedBy: actor._id });
    await ctx.db.insert("orderTerminalGrants", {
      unit: args.unit, orderKey: dispatchKey(args.order), operatorId: person._id,
      courierId: dispatch.assignedTo, terminalId: terminal._id, reason,
      grantedBy: actor._id, grantedAt: now, expiresAt: now + 15 * 60_000,
    });
  },
});
export async function terminalAccess(
  ctx: Context,
  args: { credential: string; unit: string },
) {
  const resolved = await resolveOperatorSession(ctx, args.credential);
  if (!resolved) throw new ConvexError("client_unauthenticated");
  if (
    args.unit !== "matriz" ||
    (!resolved.units.includes(args.unit) && !resolved.units.includes("*")) ||
    !hasOperationalRole(resolved.operator, [
      "gerente",
      "caixa",
      "delivery",
    ], args.unit)
  )
    throw new ConvexError("client_forbidden");
  return {
    actor: resolved.operator,
    manager: isManagerRole(resolved.operator.role),
    cashier: hasOperationalRole(resolved.operator, ["gerente", "caixa"], args.unit),
    custodyRestricted: Boolean(resolved.delegatedBy),
  };
}
function publicTerminal(row: Doc<"paymentTerminals">) {
  return {
    id: row._id,
    name: row.name,
    brand: row.brand,
    terminalNumber: row.terminalNumber,
    active: row.active,
    version: row.version,
    sector: row.sector,
    holderId: row.holderId,
    holderName: row.holderName,
    holderShift: row.holderShift,
    issued: row.issued,
    custody: row.custody,
    returned: row.returned,
    issue: row.issue,
    issueFact: row.issueFact,
    updated: row.updated,
  };
}
async function custodyDispatches(ctx: Context, unit: string, holderId: Id<"operators">) {
  const results = await Promise.all([true, false, undefined].map((returnOpen) =>
    ctx.db.query("orderDispatches").withIndex("by_courier_return", (q) =>
      q.eq("unit", unit).eq("assignedTo", holderId).eq("returnOpen", returnOpen),
    ).order("desc").take(30),
  ));
  return results.flat();
}

function terminalDispatches(row: Doc<"paymentTerminals">, dispatches: Doc<"orderDispatches">[]) {
  return dispatches.filter((dispatch) =>
    (dispatch.returnOpen || dispatch.storeReturn) &&
    (dispatch.departed?.at ?? 0) >= (row.issued?.at ?? 0) &&
    dispatch.equipment?.some((item) => item.id === row._id),
  );
}

async function dispatchProtocol(ctx: Context, unit: string, reference: Doc<"orderDispatches">["order"]) {
  if (reference.kind === "presencial") {
    const order = await ctx.db.get(reference.pedidoId);
    return order?.unit === unit ? order.numero : null;
  }
  const request = await ctx.db.get(reference.requestId);
  return request?.unit === unit ? String(request.protocolNumber).padStart(6, "0") : null;
}

export const list = query({
  args: scope,
  handler: async (ctx, args) => {
    const { actor, manager, cashier, custodyRestricted } = await terminalAccess(ctx, args);
    const rows = cashier
      ? await ctx.db
          .query("paymentTerminals")
          .withIndex("by_unit", (q) => q.eq("unit", args.unit))
          .collect()
      : await ctx.db
          .query("paymentTerminals")
          .withIndex("by_holder", (q) =>
            q.eq("unit", args.unit).eq("holderId", actor._id),
          )
          .collect();
    const assignments = await ctx.db.query("productionAssignments").withIndex("by_unit_operator", q => q.eq("unit", args.unit)).collect();
    const operators = cashier ? (await ctx.db.query("operators").collect()).filter(person =>
      person.active && person.role !== "superadmin" && person.role !== "admin" &&
      (person.units.includes(args.unit) || person.units.includes("*"))) : [];
    const custodyPeople = operators.map(person => ({
      id: person._id, name: person.name, code: person.operatorId,
      delivery: person.role === "delivery" || assignments.some(grant =>
        grant.operatorRef === person._id && grant.functions?.includes("delivery")),
    }));
    const people = custodyPeople.filter(person => person.delivery).map(({ id, name, code }) => ({ id, name, code }));
    const holders = new Set(rows.flatMap((row) => row.holderId ? [row.holderId] : []));
    const outingsByHolder = new Map(await Promise.all([...holders].map(async (holderId) =>
      [holderId, await custodyDispatches(ctx, args.unit, holderId)] as const,
    )));
    const withOuting = await Promise.all(rows.map(async (row) => {
      const shift = row.holderShift
        ? await ctx.db.get(row.holderShift.periodId)
        : null;
      const terminal = {
        ...publicTerminal(row),
        handoff: row.handoff,
        shiftCancelled: Boolean(shift?.cancelled),
      };
      const outings = row.holderId ? outingsByHolder.get(row.holderId) ?? [] : [];
      const deliveries = [];
      for (const dispatch of terminalDispatches(row, outings)) {
        const reference = dispatch.order;
        const number = await dispatchProtocol(ctx, args.unit, reference);
        if (number === null) continue;
        const record = await financialRecord(ctx, args.unit, reference);
        const amounts = [record?.receipt, ...(record?.supplements ?? [])].filter((payment) => payment?.equipment?.id === row._id);
        deliveries.push({
          number: "#" + number,
          state: dispatch.state,
          returnedToStore: Boolean(dispatch.storeReturn),
          cardCents: amounts.length ? amounts.reduce((sum, payment) => sum + (payment?.amountCents ?? 0), 0) : null,
        });
      }
      const returnedAt = row.returned?.at;
      const returnEvent = cashier && !row.holderId && returnedAt !== undefined
        ? await ctx.db.query("paymentTerminalEvents")
            .withIndex("by_terminal_version", (q) => q.eq("terminalId", row._id))
            .filter(q => q.and(q.or(q.eq(q.field("action"), "return"), q.eq(q.field("action"), "custody_collected")),
              q.eq(q.field("at"), returnedAt)))
            .order("desc").first()
        : null;
      return { ...terminal, deliveries, lastOutingOrders: returnEvent?.orderNumbers ?? [] };
    }));
    return {
      manager,
      cashier,
      custodyRestricted,
      actorId: actor._id,
      rows: withOuting
        .sort((a, b) => a.name.localeCompare(b.name)),
      people,
      custodyPeople,
    };
  },
});

export const activeShifts = query({
  args: {
    ...scope,
    courierId: v.id("operators"),
    refreshMinute: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { cashier } = await terminalAccess(ctx, args);
    if (!cashier) throw new ConvexError("client_forbidden");
    if (!(await eligibleCourier(ctx, args.unit, args.courierId))) return [];
    const now = Date.now();
    const rows = await ctx.db
      .query("deliveryCourierPeriods")
      .withIndex("by_unit_end", (q) => q.eq("unit", args.unit).gt("endAt", now))
      .filter((q) =>
        q.and(
          q.eq(q.field("courierId"), args.courierId),
          q.lte(q.field("startAt"), now),
          q.eq(q.field("cancelled"), undefined),
        ),
      )
      .collect();
    return rows.map(({ _id, startAt, endAt }) => ({
      periodId: _id,
      startAt,
      endAt,
    }));
  },
});

export const history = query({
  args: {
    ...scope,
    terminalId: v.id("paymentTerminals"),
    paginationOpts: paginationOptsValidator,
    custodyOnly: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const { cashier } = await terminalAccess(ctx, args);
    const terminal = await ctx.db.get(args.terminalId);
    if (!cashier || terminal?.unit !== args.unit)
      throw new ConvexError("client_forbidden");
    if (
      !Number.isSafeInteger(args.paginationOpts.numItems) ||
      args.paginationOpts.numItems < 1 ||
      args.paginationOpts.numItems > 100
    )
      throw new ConvexError("tracking_invalid_pagination");
    const events = ctx.db
      .query("paymentTerminalEvents")
      .withIndex("by_terminal_version", (q) =>
        q.eq("terminalId", args.terminalId),
      );
    const filtered = args.custodyOnly
      ? events.filter((q) =>
          q.or(
            q.eq(q.field("action"), "issue"),
            q.eq(q.field("action"), "transfer"),
            q.eq(q.field("action"), "accept"),
            q.eq(q.field("action"), "request_return"),
            q.eq(q.field("action"), "keep_for_outing"),
            q.eq(q.field("action"), "undo_return_request"),
            q.eq(q.field("action"), "return"),
            q.eq(q.field("action"), "correct_return"),
            q.eq(q.field("action"), "custody_requested"),
            q.eq(q.field("action"), "custody_approved"),
            q.eq(q.field("action"), "custody_transferred"),
            q.eq(q.field("action"), "custody_collected"),
            q.eq(q.field("action"), "custody_cancelled"),
          ),
        )
      : events;
    return filtered.order("desc").paginate(args.paginationOpts);
  },
});

async function returnedOuting(ctx: Context, unit: string, order: BasketOrder) {
  const dispatch = await dispatchForOrder(ctx, unit, order);
  if (dispatch?.state !== "delivered" || !dispatch.storeReturn || dispatch.cancelledReturn)
    return null;
  const outingKey = dispatch.outingKey ?? `order:${dispatch._id}`;
  const rows = dispatch.outingKey
    ? await ctx.db.query("orderDispatches").withIndex("by_outing", q =>
        q.eq("unit", unit).eq("outingKey", outingKey)).collect()
    : [dispatch];
  const equipment = new Map<Id<"paymentTerminals">, {
    id: Id<"paymentTerminals">; name: string; orders: { key: string; number: string }[];
  }>();
  for (const row of rows) {
    if (row.assignedTo !== dispatch.assignedTo || row.state !== "delivered" ||
        !row.storeReturn || row.cancelledReturn) continue;
    const leftAt = row.departed?.at ?? row.assigned.at;
    const returnedAt = row.storeReturn.at;
    for (const terminal of row.equipment ?? []) {
      if (!equipment.has(terminal.id))
        equipment.set(terminal.id, { id: terminal.id, name: terminal.name, orders: [] });
    }
    const record = await financialRecord(ctx, unit, row.order);
    const payments = [record?.receipt, ...(record?.supplements ?? [])];
    // The Caixa can register a card receipt for a terminal held by the courier.
    const used = new Map(payments.flatMap(payment =>
      payment?.equipment &&
      (payment.courierId ?? payment.equipment.holderId) === dispatch.assignedTo &&
      payment.fact.at >= leftAt && payment.fact.at <= returnedAt &&
      payment.amountCents > 0 && payment.method !== "cash"
        ? [[payment.equipment.id, payment.equipment] as const] : [],
    ));
    if (!used.size) continue;
    const number = row.order.kind === "catalog"
      ? (await ctx.db.get(row.order.requestId))?.protocolNumber?.toString().padStart(6, "0")
      : (await ctx.db.get(row.order.pedidoId))?.numero;
    if (!number) continue;
    for (const [id, terminal] of used) {
      const group = equipment.get(id) ?? { id, name: terminal.name, orders: [] };
      group.orders.push({ key: row.orderKey, number });
      equipment.set(id, group);
    }
  }
  return { dispatch, outingKey, equipment };
}

type ReturnedOuting = NonNullable<Awaited<ReturnType<typeof returnedOuting>>>;

function outingEvents(ctx: Context, terminalId: Id<"paymentTerminals">, outingKey: string) {
  return ctx.db.query("paymentTerminalEvents").withIndex("by_terminal_outing", q =>
    q.eq("terminalId", terminalId).eq("outingKey", outingKey)).order("desc");
}

function heldForOuting(terminal: Doc<"paymentTerminals">, outing: ReturnedOuting) {
  return terminal.active && terminal.holderId === outing.dispatch.assignedTo &&
    (!terminal.issued || terminal.issued.at <= outing.dispatch.storeReturn!.at);
}

async function restorableReturn(ctx: Context, terminal: Doc<"paymentTerminals">, outing: ReturnedOuting) {
  if (!terminal.active || terminal.holderId || !terminal.returned ||
      terminal.returned.at < outing.dispatch.storeReturn!.at) return null;
  const event = await ctx.db.query("paymentTerminalEvents")
    .withIndex("by_terminal_version", q => q.eq("terminalId", terminal._id))
    .filter(q => q.or(q.eq(q.field("action"), "return"), q.eq(q.field("action"), "issue"),
      q.eq(q.field("action"), "transfer"), q.eq(q.field("action"), "correct_return")))
    .order("desc").first();
  if (event?.action !== "return" || event.at !== terminal.returned.at ||
      (event.outingKey && event.outingKey !== outing.outingKey)) return null;
  const previous: ReturnType<typeof publicTerminal> | null = JSON.parse(event.before);
  return previous?.holderId === outing.dispatch.assignedTo &&
    (!previous.issued || previous.issued.at <= outing.dispatch.storeReturn!.at)
      ? previous : null;
}

export const settlement = query({
  args: { ...scope, order: basketOrder, includeHistory: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const { actor, cashier } = await terminalAccess(ctx, args);
    const outing = await returnedOuting(ctx, args.unit, args.order);
    if (!outing) return null;
    if (!cashier && outing.dispatch.assignedTo !== actor._id)
      throw new ConvexError("client_forbidden");
    const equipment = await outingEquipmentStatus(ctx, outing, actor._id, cashier, args.includeHistory);
    return { courier: outing.dispatch.assignedName, equipment };
  },
});

export async function settlementEquipmentStatus(ctx: Context, unit: string, order: BasketOrder) {
  const outing = await returnedOuting(ctx, unit, order);
  return outing ? outingEquipmentStatus(ctx, outing, undefined, true) : [];
}

async function outingEquipmentStatus(
  ctx: Context,
  outing: ReturnedOuting,
  actorId: Id<"operators"> | undefined,
  cashier: boolean,
  includeHistory = false,
) {
    const equipment = await Promise.all([...outing.equipment.values()].map(async (group) => {
      const terminal = await ctx.db.get(group.id);
      if (!terminal || terminal.unit !== outing.dispatch.unit) return null;
      const events = () => outingEvents(ctx, terminal._id, outing.outingKey);
      const last = await events().first();
      const held = heldForOuting(terminal, outing);
      const pending = held && Boolean(terminal.custody?.returnRequested);
      const restore = cashier && await restorableReturn(ctx, terminal, outing);
      const kept = !pending && (last?.action === "keep_for_outing" ||
        ((last?.action === "undo_return_request" || last?.action === "correct_return") &&
          (await events().filter(q => q.eq(q.field("action"), "keep_for_outing")).first()) !== null));
      const status = pending ? "pending" : kept ? "kept" : held ? "ready"
        : restore || last?.action === "return" || (terminal.returned &&
          terminal.returned.at >= outing.dispatch.storeReturn!.at && !terminal.holderId)
          ? "returned" : "unavailable";
      return {
        ...group, version: terminal.version, status,
        canChoose: held && !pending && actorId === terminal.holderId &&
          (!terminal.custody || Boolean(terminal.custody.accepted)),
        canKeep: !terminal.issue,
        canUndo: pending && actorId === terminal.holderId &&
          (!last || last.action === "request_return"),
        canConfirm: pending && cashier,
        canCorrect: Boolean(restore),
        history: includeHistory ? (await events().take(30)).map(event => ({
          id: event._id, action: event.action, at: event.at, actor: event.actor.name,
          note: event.note, orderNumbers: event.orderNumbers ?? [],
        })) : [],
      };
    }));
    return equipment.filter(row => row !== null);
}

export const change = mutation({
  args: {
    ...scope,
    terminalId: v.optional(v.id("paymentTerminals")),
    action: terminalAction,
    identity: v.optional(terminalIdentity),
    sector: v.optional(terminalSector),
    courierId: v.optional(v.id("operators")),
    shiftId: v.optional(v.id("deliveryCourierPeriods")),
    note: v.optional(v.string()),
    expectedVersion: v.number(),
    operationId: v.string(),
    order: v.optional(basketOrder),
    settlementOrder: v.optional(basketOrder),
  },
  handler: async (ctx, args) => {
    const contextual = args.order !== undefined;
    const settlementAction = args.action === "keep_for_outing" ||
      args.action === "undo_return_request" || args.action === "correct_return";
    if ((settlementAction && !args.settlementOrder) ||
        (args.settlementOrder && (contextual ||
          (!settlementAction && args.action !== "request_return" && args.action !== "return"))))
      throw new ConvexError("terminal_invalid");
    const holderAction = args.action === "accept" || args.action === "request_return" ||
      args.action === "keep_for_outing" || args.action === "undo_return_request";
    const contextualReturn = contextual && args.action === "return";
    const resolved = contextual ? await resolveOperatorSession(ctx, args.credential) : null;
    if (contextual && (!resolved || (!resolved.units.includes(args.unit) && !resolved.units.includes("*")) ||
        (args.action !== "issue" && !contextualReturn) || args.shiftId || args.courierId || args.identity))
      throw new ConvexError("client_forbidden");
    const { actor, manager, cashier } = resolved
      ? { actor: resolved.operator, manager: isManagerRole(resolved.operator.role), cashier: hasOperationalRole(resolved.operator, ["gerente", "caixa"], args.unit) }
      : await terminalAccess(ctx, args);
    if (contextualReturn && !manager) throw new ConvexError("client_forbidden");
    if (
      !/^[a-f0-9]{64}$/.test(args.operationId) ||
      !Number.isSafeInteger(args.expectedVersion) ||
      args.expectedVersion < 0
    )
      throw new ConvexError("terminal_invalid");
    const note = args.note?.trim();
    if (note && note.length > 500) throw new ConvexError("terminal_invalid");
    const identity = args.identity
      ? {
          ...args.identity,
          name: args.identity.name.trim(),
          terminalNumber: args.identity.terminalNumber.trim(),
        }
      : undefined;
    if (
      identity &&
      (!identity.name ||
        identity.name.length > 60 ||
        !identity.terminalNumber ||
        identity.terminalNumber.length > 80)
    )
      throw new ConvexError("terminal_invalid");
    if (
      args.action === "save"
        ? !manager || !identity
        : !contextual && !cashier && !holderAction && args.action !== "report_issue"
    )
      throw new ConvexError("client_forbidden");
    if (args.action !== "save" && !args.terminalId)
      throw new ConvexError("terminal_invalid");
    if (args.shiftId && args.action !== "issue" && args.action !== "transfer")
      throw new ConvexError("terminal_invalid");
    if (args.sector && (args.action !== "save" || args.terminalId))
      throw new ConvexError("terminal_invalid");
    const current = args.terminalId ? await ctx.db.get(args.terminalId) : null;
    if (args.terminalId && current?.unit !== args.unit)
      throw new ConvexError("client_forbidden");
    const requireNote = () => {
      if (!note || note.length < 3)
        throw new ConvexError("terminal_note_required");
    };
    const fingerprint = JSON.stringify([
      args.terminalId ?? null,
      args.action,
      identity ?? null,
      args.courierId ?? null,
      note ?? null,
      args.expectedVersion,
      ...(args.shiftId ? [args.shiftId] : []),
      ...(args.order ? [dispatchKey(args.order)] : []),
      ...(args.settlementOrder ? [dispatchKey(args.settlementOrder)] : []),
      ...(args.sector ? [args.sector] : []),
    ]);
    const previous = await ctx.db
      .query("paymentTerminalOperations")
      .withIndex("by_operation", (q) =>
        q
          .eq("actorId", actor._id)
          .eq("unit", args.unit)
          .eq("operationId", args.operationId),
      )
      .unique();
    if (previous) {
      if (previous.fingerprint !== fingerprint)
        throw new ConvexError("terminal_operation_conflict");
      return { id: previous.terminalId, version: previous.version };
    }
    if ((holderAction || (!contextual && !cashier)) && current?.holderId !== actor._id)
      throw new ConvexError("client_forbidden");
    if ((current?.version ?? 0) !== args.expectedVersion)
      throw new ConvexError("terminal_conflict");
    if (current?.handoff && args.action !== "report_issue" && args.action !== "resolve_issue")
      throw new ConvexError("terminal_handoff_pending");
    const outing = args.settlementOrder ? await returnedOuting(ctx, args.unit, args.settlementOrder) : null;
    const outingEquipment = current && outing?.equipment.get(current._id);
    if (args.settlementOrder && (!outing || !outingEquipment || !current ||
        (args.action !== "correct_return" && !heldForOuting(current, outing))))
      throw new ConvexError("terminal_invalid_state");
    const lastOutingEvent = outing && current
      ? await outingEvents(ctx, current._id, outing.outingKey).first()
      : null;
    const returned = args.order && contextualReturn ? await returnedDelivery(ctx, args.unit, args.order) : null;
    if (contextualReturn && (!returned || !current || !matchesReturnedDelivery(current, returned)))
      throw new ConvexError("client_forbidden");
    const issueOrder = args.action === "issue" ? args.order : undefined;
    const dispatch = issueOrder ? await contextualDispatch(ctx, args.unit, issueOrder) : null;
    if (issueOrder && !dispatch) throw new ConvexError("client_forbidden");
    const grant = issueOrder && !cashier
      ? await orderGrants(ctx, args.unit, issueOrder, actor._id).order("desc").first()
      : null;
    if (issueOrder && !cashier) {
      const extra = await terminalExtras(ctx, args.unit, actor._id).order("desc").first();
      if (!(extra && extra.revokedAt === undefined) &&
          (!grant || grant.usedAt !== undefined || grant.revokedAt !== undefined ||
            grant.expiresAt <= Date.now() || grant.courierId !== dispatch?.assignedTo ||
            grant.terminalId !== args.terminalId))
        throw new ConvexError("client_forbidden");
    }
    const fact = {
      actor: { operatorId: actor._id, name: actor.name, role: actor.role },
      at: Date.now(),
    };
    const next = current
      ? {
          unit: current.unit,
          name: current.name,
          brand: current.brand,
          terminalNumber: current.terminalNumber,
          active: current.active,
          sector: current.sector,
          holderId: current.holderId,
          holderName: current.holderName,
          holderShift: current.holderShift,
          issued: current.issued,
          custody: current.custody,
          returned: current.returned,
          issue: current.issue,
          issueFact: current.issueFact,
          version: current.version + 1,
          updated: fact,
        }
      : {
          ...identity!,
          sector: args.sector,
          unit: args.unit,
          version: 1,
          updated: fact,
          holderId: undefined as Id<"operators"> | undefined,
          holderName: undefined as string | undefined,
          holderShift: undefined as Doc<"paymentTerminals">["holderShift"],
          issued: undefined as typeof fact | undefined,
          custody: undefined as Doc<"paymentTerminals">["custody"],
          returned: undefined as typeof fact | undefined,
          issue: undefined as string | undefined,
          issueFact: undefined as typeof fact | undefined,
        };
    switch (args.action) {
      case "save": {
        if (current) requireNote();
        if (current?.holderId && !identity!.active)
          throw new ConvexError("terminal_invalid_state");
        const duplicate = await ctx.db
          .query("paymentTerminals")
          .withIndex("by_number", (q) =>
            q
              .eq("unit", args.unit)
              .eq("brand", identity!.brand)
              .eq("terminalNumber", identity!.terminalNumber),
          )
          .unique();
        if (duplicate && duplicate._id !== current?._id)
          throw new ConvexError("terminal_duplicate");
        Object.assign(next, identity!);
        break;
      }
      case "issue":
      case "transfer": {
        if (
          !current?.active ||
          current.issue ||
          (args.action === "transfer" && current.custody !== undefined) ||
          (args.action === "issue"
            ? Boolean(current.holderId)
            : !current.holderId)
        )
          throw new ConvexError("terminal_invalid_state");
        const courierId = dispatch?.assignedTo ?? args.courierId;
        const person = courierId
          ? await eligibleCourier(ctx, args.unit, courierId)
          : null;
        if (!person) throw new ConvexError("client_forbidden");
        if (person._id === current.holderId)
          throw new ConvexError("terminal_invalid_state");
        if (args.action === "transfer") requireNote();
        const shift = args.shiftId ? await ctx.db.get(args.shiftId) : null;
        if (
          args.shiftId &&
          (!shift ||
            shift.unit !== args.unit ||
            shift.courierId !== person._id ||
            shift.cancelled ||
            shift.startAt > fact.at ||
            shift.endAt <= fact.at)
        ) {
          throw new ConvexError("terminal_shift_unavailable");
        }
        next.holderId = person._id;
        next.holderName = person.name;
        next.sector = "delivery";
        next.holderShift = shift
          ? { periodId: shift._id, startAt: shift.startAt, endAt: shift.endAt }
          : undefined;
        next.issued = fact;
        next.custody = {};
        next.returned = undefined;
        break;
      }
      case "accept":
        if (!current?.custody || current.custody.accepted || current.custody.returnRequested)
          throw new ConvexError("terminal_invalid_state");
        next.custody = { accepted: fact };
        break;
      case "request_return":
        if (!current?.holderId || current.custody?.returnRequested ||
            (current.custody && !current.custody.accepted))
          throw new ConvexError("terminal_invalid_state");
        next.custody = { ...current.custody, returnRequested: fact };
        break;
      case "keep_for_outing":
        if (!current?.holderId || current.issue || current.custody?.returnRequested ||
            (current.custody && !current.custody.accepted) ||
            lastOutingEvent?.action === "keep_for_outing")
          throw new ConvexError("terminal_invalid_state");
        break;
      case "undo_return_request":
        if (!current?.custody?.returnRequested ||
            (lastOutingEvent && lastOutingEvent.action !== "request_return"))
          throw new ConvexError("terminal_invalid_state");
        next.custody = current.custody.accepted ? { accepted: current.custody.accepted } : undefined;
        break;
      case "return": {
        if (!current?.holderId || ((current.custody?.accepted || outing) && !current.custody?.returnRequested))
          throw new ConvexError("terminal_invalid_state");
        next.holderId = undefined;
        next.holderName = undefined;
        next.sector = "caixa";
        next.holderShift = undefined;
        next.custody = undefined;
        next.returned = fact;
        break;
      }
      case "correct_return": {
        requireNote();
        const previous = current && outing && await restorableReturn(ctx, current, outing);
        if (!previous) throw new ConvexError("terminal_invalid_state");
        next.holderId = previous.holderId;
        next.holderName = previous.holderName;
        next.sector = "delivery";
        next.holderShift = previous.holderShift;
        next.issued = previous.issued;
        next.custody = previous.custody?.accepted ? { accepted: previous.custody.accepted } : undefined;
        next.returned = undefined;
        break;
      }
      case "report_issue":
        requireNote();
        if (current!.issue) throw new ConvexError("terminal_invalid_state");
        next.issue = note;
        next.issueFact = fact;
        break;
      case "resolve_issue":
        requireNote();
        if (!current!.issue) throw new ConvexError("terminal_invalid_state");
        next.issue = undefined;
        next.issueFact = undefined;
        break;
    }
    if (current && (args.action === "transfer" || args.action === "return" || args.action === "request_return"))
      await ensureTerminalCanLeaveHolder(ctx, current);
    const requestedAt = current?.custody?.returnRequested?.at;
    const requestEvent = args.action === "return" && current && requestedAt !== undefined
      ? await ctx.db.query("paymentTerminalEvents")
          .withIndex("by_terminal_version", q => q.eq("terminalId", current._id))
          .filter(q => q.and(q.eq(q.field("action"), "request_return"), q.eq(q.field("at"), requestedAt)))
          .order("desc").first()
      : null;
    const lastOrders = args.action === "return" && current && !requestEvent?.outingKey && !outing
      ? await lastReturnedOrders(ctx, current) : [];
    const linkedOuting = requestEvent?.outingKey
      ? { outingKey: requestEvent.outingKey, orderNumbers: requestEvent.orderNumbers }
      : outing && outingEquipment
        ? { outingKey: outing.outingKey, orderNumbers: outingEquipment.orders.map(({ number }) => number) }
        : lastOrders.length
          ? { orderNumbers: lastOrders }
          : {};
    const id = current
      ? (await ctx.db.patch(current._id, next), current._id)
      : await ctx.db.insert("paymentTerminals", next);
    await ctx.db.insert("paymentTerminalEvents", {
      unit: args.unit,
      terminalId: id,
      actor: fact.actor,
      action: args.action,
      version: next.version,
      at: fact.at,
      before: JSON.stringify(current ? publicTerminal(current) : null),
      after: JSON.stringify(next),
      ...linkedOuting,
      ...(returned ? { note: `Devolução conferida no pagamento do pedido ${returned.number}.` } : note ? { note } : {}),
    });
    await ctx.db.insert("paymentTerminalOperations", {
      unit: args.unit,
      actorId: actor._id,
      operationId: args.operationId,
      fingerprint,
      terminalId: id,
      version: next.version,
    });
    if (grant && grant.usedAt === undefined && grant.revokedAt === undefined &&
        grant.expiresAt > fact.at && grant.terminalId === id && grant.courierId === dispatch?.assignedTo)
      await ctx.db.patch(grant._id, { usedAt: fact.at });
    return { id, version: next.version };
  },
});

async function ensureTerminalCanLeaveHolder(ctx: Context, current: Doc<"paymentTerminals">) {
  const { holderId, unit } = current;
  if (!holderId || (current.sector && current.sector !== "delivery")) return;
  const [otherTerminals, routes] = await Promise.all([
    ctx.db.query("paymentTerminals").withIndex("by_holder", q =>
      q.eq("unit", unit).eq("holderId", holderId)).collect(),
    ctx.db.query("orderDispatches").withIndex("by_courier_return", q =>
      q.eq("unit", unit).eq("assignedTo", holderId).eq("returnOpen", true)).collect(),
  ]);
  for (const route of routes) {
    const source = await financialSource(ctx, unit, route.order).catch((error: unknown) => {
      if (error instanceof ConvexError && error.data === "finance_unavailable") return null;
      throw error;
    });
    if (!source?.delivery || source.cancelled) continue;
    const balance = { totalCents: source.totalCents, payment: { method: source.preference, portions: source.paymentPlan } };
    const record = await financialRecord(ctx, unit, route.order);
    const pix = hasPixBalance(balance, record) && await pixPlannedOnTerminal(ctx, unit, route.order);
    if (usesTerminalForBalance(balance, record, pix) &&
        (!pix || terminalSupportsPix(unit, current)) &&
        !otherTerminals.some(item =>
          item._id !== current._id && item.active && !item.issue &&
          (!item.sector || item.sector === "delivery") &&
          (!item.custody || (item.custody.accepted && !item.custody.returnRequested)) &&
          (!pix || terminalSupportsPix(unit, item)),
        )) throw new ConvexError("terminal_needed_on_route");
  }
}

const custodyAction = v.union(v.literal("request"), v.literal("approve"), v.literal("collect"), v.literal("cancel"));
type Terminal = Doc<"paymentTerminals">;
type Handoff = NonNullable<Terminal["handoff"]>;

async function custodySession(ctx: Context, args: { credential: string; unit: string }) {
  const session = await resolveOperatorSession(ctx, args.credential);
  if (!session || session.delegatedBy || args.unit !== "matriz" ||
      !session.units.some(unit => unit === args.unit || unit === "*"))
    throw new ConvexError("client_forbidden");
  return session.operator;
}

export const custodyRequests = query({
  args: scope,
  handler: async (ctx, args) => {
    const actor = await custodySession(ctx, args);
    const rows = await ctx.db.query("paymentTerminals").withIndex("by_holder", q =>
      q.eq("unit", args.unit).eq("holderId", actor._id)).collect();
    return rows.filter(row => row.handoff && !row.handoff.approved).map(row => ({
      id: row._id, name: row.name, version: row.version, handoff: row.handoff!,
    }));
  },
});

async function custodyRecipient(ctx: Context, unit: string, destination: Infer<typeof terminalDestination>) {
  if (!destination.operatorId) return null;
  const person = destination.sector === "delivery"
    ? await eligibleCourier(ctx, unit, destination.operatorId)
    : await eligibleOperator(ctx, unit, destination.operatorId);
  if (!person || person.role === "admin" || person.role === "superadmin")
    throw new ConvexError("client_forbidden");
  return person;
}

async function notifyCustody(
  ctx: MutationCtx, row: Terminal, actor: Doc<"operators">, operationId: string,
  title: string, note: string, recipients: Doc<"operators">[],
) {
  const others = recipients.filter(person => person._id !== actor._id && person.active &&
    person.units.some(unit => unit === row.unit || unit === "*"));
  if (!others.length) return;
  const now = new Date().toISOString();
  await ctx.db.insert("administrativeMessages", {
    unit: row.unit, senderId: actor._id, senderName: actor.name,
    recipientIds: others.map(person => person._id), recipientNames: others.map(person => person.name),
    kind: "notice", area: "financeiro", title, note, status: "pending", reason: "",
    version: 1, createdAt: now, updatedAt: now, operationId,
    operationFingerprint: JSON.stringify(["terminal_custody", row._id, row.version]),
  });
}

async function lastReturnedOrders(ctx: Context, row: Terminal) {
  if (!row.holderId) return [];
  const dispatches = terminalDispatches(row, await custodyDispatches(ctx, row.unit, row.holderId))
    .filter(dispatch => dispatch.storeReturn)
    .sort((a, b) => b.storeReturn!.at - a.storeReturn!.at);
  const last = dispatches[0];
  if (!last) return [];
  const orderNumbers = await Promise.all(dispatches
    .filter(dispatch => dispatch._id === last._id || (last.outingKey && dispatch.outingKey === last.outingKey))
    .map(dispatch => dispatchProtocol(ctx, row.unit, dispatch.order)));
  return orderNumbers.filter((number): number is string => number !== null);
}

export const changeCustody = mutation({
  args: {
    ...scope, terminalId: v.id("paymentTerminals"), action: custodyAction,
    expectedVersion: v.number(), operationId: v.string(),
    destination: v.optional(terminalDestination), received: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const actor = await custodySession(ctx, args);
    const manager = isManagerRole(actor.role);
    const cashier = manager || hasOperationalRole(actor, ["caixa"], args.unit);
    const row = await ctx.db.get(args.terminalId);
    if (row?.unit !== args.unit) throw new ConvexError("client_forbidden");
    const holder = row.holderId === actor._id;
    if (!/^[a-f0-9]{64}$/.test(args.operationId) ||
        !Number.isSafeInteger(args.expectedVersion) || args.expectedVersion < 1 ||
        Boolean(args.destination) !== (args.action === "request") ||
        (args.received && args.action !== "collect" && !(manager && args.action === "request")))
      throw new ConvexError("terminal_invalid");
    const fingerprint = JSON.stringify(["custody", args.terminalId, args.action, args.expectedVersion, args.destination, args.received]);
    const previous = await ctx.db.query("paymentTerminalOperations").withIndex("by_operation", q =>
      q.eq("actorId", actor._id).eq("unit", args.unit).eq("operationId", args.operationId)).unique();
    if (previous) {
      if (previous.fingerprint !== fingerprint) throw new ConvexError("terminal_operation_conflict");
      return { version: previous.version };
    }
    if (args.action === "approve" ? !manager && !holder
        : args.action === "cancel" ? !cashier && !holder : !cashier)
      throw new ConvexError("client_forbidden");
    if (row.version !== args.expectedVersion) throw new ConvexError("terminal_conflict");
    if (!row.active) throw new ConvexError("terminal_invalid_state");
    const pending = row.handoff;
    if (args.action === "request" ? pending : !pending) throw new ConvexError("terminal_invalid_state");
    if (args.action === "cancel" && !manager && !holder && pending?.requested.actor.operatorId !== actor._id)
      throw new ConvexError("client_forbidden");
    const fact = { at: Date.now(), actor: { operatorId: actor._id, name: actor.name, role: actor.role } };
    const destination = (args.destination ?? pending?.destination)!;
    const collecting = destination.sector === "caixa" && !destination.operatorId;
    const sector = row.sector ?? (row.holderId ? "delivery" : "caixa");
    if (args.action === "request" && destination.sector === "delivery" && !destination.operatorId)
      throw new ConvexError("terminal_invalid");
    if (args.action === "request" && sector === destination.sector && row.holderId === destination.operatorId)
      throw new ConvexError("terminal_invalid_state");
    const next: Partial<Terminal> = { version: row.version + 1, updated: fact };
    let action: Doc<"paymentTerminalEvents">["action"];
    let orderNumbers: string[] | undefined;
    let note: string | undefined;
    const physical = args.action === "collect" || (args.action === "request" && manager && collecting);
    const immediate = args.action === "request" && manager;
    const confirm = physical || (immediate && !collecting) || (args.action === "approve" && !collecting);
    if (args.action === "approve" && pending?.approved) throw new ConvexError("terminal_invalid_state");
    if (physical && (!collecting || !args.received || (args.action === "collect" && !pending?.approved)))
      throw new ConvexError("terminal_physical_confirmation_required");
    if (args.action === "cancel") {
      action = "custody_cancelled";
      next.handoff = undefined;
    } else {
      const person = await custodyRecipient(ctx, args.unit, destination);
      if (!collecting && row.issue) throw new ConvexError("terminal_invalid_state");
      const destinationLabel = [person?.name, terminalSectorLabels[destination.sector]].filter(Boolean).join(" · ");
      note = destinationLabel;
      if (confirm) {
        await ensureTerminalCanLeaveHolder(ctx, row);
        action = collecting ? "custody_collected" : "custody_transferred";
        Object.assign(next, {
          sector: destination.sector, holderId: person?._id, holderName: person?.name,
          holderShift: undefined, custody: person ? { accepted: fact } : undefined,
          issued: collecting ? row.issued : fact, returned: collecting ? fact : undefined, handoff: undefined,
        });
        orderNumbers = await lastReturnedOrders(ctx, row);
        const priorHolder = row.holderId ? await ctx.db.get(row.holderId) : null;
        if (manager && priorHolder) await notifyCustody(ctx, row, actor, args.operationId,
          "Custódia de maquineta atualizada", row.name + " · " + destinationLabel, [priorHolder]);
      } else if (args.action === "approve") {
        action = "custody_approved";
        next.handoff = { ...pending!, approved: fact };
      } else {
        action = "custody_requested";
        next.handoff = { destination, destinationName: person?.name, requested: fact } satisfies Handoff;
        const priorHolder = row.holderId ? await ctx.db.get(row.holderId) : null;
        const recipients = priorHolder?.active && priorHolder._id !== actor._id ? [priorHolder] :
          (await ctx.db.query("operators").collect()).filter(person => isManagerRole(person.role));
        await notifyCustody(ctx, row, actor, args.operationId,
          "Solicitação de troca de maquineta", row.name + " · " + destinationLabel, recipients);
      }
    }
    await ctx.db.patch(row._id, next);
    await ctx.db.insert("paymentTerminalEvents", {
      unit: args.unit, terminalId: row._id, version: row.version + 1,
      actor: fact.actor, at: fact.at, action, note, orderNumbers,
      before: JSON.stringify({ ...publicTerminal(row), handoff: row.handoff }),
      after: JSON.stringify({ ...publicTerminal({ ...row, ...next }), handoff: "handoff" in next ? next.handoff : row.handoff }),
    });
    await ctx.db.insert("paymentTerminalOperations", {
      unit: args.unit, actorId: actor._id, terminalId: row._id, operationId: args.operationId,
      version: row.version + 1, fingerprint,
    });
    return { version: row.version + 1 };
  },
});

// A payment freezes the equipment and custodian facts at receipt time. Later
// transfers or identity edits do not rewrite the payment or its reconciliation.
export async function paymentEquipment(
  ctx: Context,
  args: { unit: string; mode: string; order: BasketOrder; credential?: string },
  receivingCourierId?: Id<"operators">,
  receivingOperatorId?: Id<"operators">,
) {
  const rows =
    args.unit === "matriz"
      ? await ctx.db
          .query("paymentTerminals")
          .withIndex("by_unit", (q) => q.eq("unit", args.unit))
          .collect()
      : [];
  const dispatch =
    args.mode === "delivery"
      ? await dispatchForOrder(ctx, args.unit, args.order)
      : null;
  const holderId = receivingCourierId ?? dispatch?.assignedTo;
  const internalActor = receivingOperatorId ?? (!holderId && args.credential &&
    rows.some(row => row.holderId && row.sector && row.sector !== "delivery")
    ? (await resolveOperatorSession(ctx, args.credential))?.operator._id : undefined);
  const usable = rows.filter((row) =>
    row.active && !row.issue && (holderId
      ? row.holderId === holderId && (!row.sector || row.sector === "delivery")
      : !row.holderId || (row.holderId === internalActor && row.sector && row.sector !== "delivery")));
  return {
    configured: rows.length > 0,
    ...(holderId ? {
      awaitingAcceptance: usable
        .filter((row) => row.custody && !row.custody.accepted && !row.custody.returnRequested)
        .map(publicTerminal),
    } : {}),
    rows: usable
      .filter((row) => !row.custody || (row.custody.accepted && !row.custody.returnRequested))
      .map(publicTerminal),
  };
}
export async function resolvePaymentEquipment(
  ctx: Context,
  args: { unit: string; mode: string; order: BasketOrder; credential?: string },
  id: Id<"paymentTerminals">,
  version: number | undefined,
  receivingCourierId?: Id<"operators">,
) {
  const row = (await paymentEquipment(ctx, args, receivingCourierId)).rows.find(
    (r) => r.id === id,
  );
  if (!row || row.version !== version)
    throw new ConvexError("terminal_payment_unavailable");
  return {
    id: row.id,
    name: row.name,
    brand: row.brand,
    terminalNumber: row.terminalNumber,
    version: row.version,
    ...(row.holderId
      ? { holderId: row.holderId, holderName: row.holderName! }
      : {}),
  };
}

export type { TerminalAction };
