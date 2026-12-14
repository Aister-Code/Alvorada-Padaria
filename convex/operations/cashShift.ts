import { ConvexError, v, type Infer } from "convex/values";
import { mutation, query, type MutationCtx, type QueryCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole, hasSoloShiftAuthorization, isManagerRole } from "../auth/rolePermissions";
import { cashShiftLedgerOrigin, shiftDestination, differenceLineInput, differencePresets,
  handoffTaskInput, handoffTaskLimit, handoffTaskTitleLimit,
  manualCashAccount, manualCashLabels, manualCashOperation,
  type DifferenceLineInput, type HandoffTaskInput, type ShiftDifference, type ShiftDestination } from "./cashShiftContracts";
import { drawerLedger } from "./cashShiftLedger";
import { dispatchKey } from "./dispatchContracts";
import { paymentAccount, pixAccounts } from "./accountingPaymentLinks";
import { deliveryPeriod, storeDay } from "./deliveryFilterContracts";
import type { CashShiftRow } from "./cashShiftContracts";
import { isFinancialAccount, planGroupFor, supportsCashDirection } from "./accountingContracts";
import { financialRecord } from "./financeHelpers";
import { readCashClosing } from "./cashShiftClosing";

const scope = { credential: v.string(), unit: v.string() };
type Scope = { credential: string; unit: string };
type Ctx = QueryCtx | MutationCtx;
const destinations = { handoff: "Repasse de turno", safe: "Envio ao cofre", deposit: "Depósito bancário" };
type Shift = Doc<"cashShifts">;
type Transfer = Shift["transfers"][number];
type Payout = Doc<"cashCardPayouts">;

async function authorizeSession(ctx: Ctx, args: Scope, deferredDelegatedAction?: string) {
  const session = await resolveOperatorSession(ctx, args.credential, deferredDelegatedAction);
  if (!session) throw new ConvexError("client_unauthenticated");
  if (args.unit !== "matriz" || (!session.units.includes(args.unit) && !session.units.includes("*")) ||
      !hasOperationalRole(session.operator, ["caixa", "gerente"], args.unit))
    throw new ConvexError("client_forbidden");
  return session;
}

async function authorize(ctx: Ctx, args: Scope) {
  return (await authorizeSession(ctx, args)).operator;
}

function actor(person: Doc<"operators">) {
  return { operatorId: person._id, name: person.name, role: person.role };
}

function canFinishSafeAlone(shift: Shift, actorId: Id<"operators">, authorized: boolean) {
  return authorized && shift.owner.operatorId === actorId &&
    shift.transfers.length === 1 && shift.transfers[0].destination === "safe";
}

function canReadShift(shift: Shift, person: Doc<"operators">) {
  return isManagerRole(person.role) || shift.owner.operatorId === person._id ||
    shift.transfers.some(item => item.recipient?.operatorId === person._id);
}

async function shiftsInPeriod(ctx: QueryCtx, unit: string, start: number, end: number) {
  const results = await Promise.all((["open", "closing", "closed"] as const).map(async status => {
    const previous = await ctx.db.query("cashShifts").withIndex("by_status", q =>
      q.eq("unit", unit).eq("status", status).lt("opened.at", start)).order("desc").first();
    const current = await ctx.db.query("cashShifts").withIndex("by_status", q =>
      q.eq("unit", unit).eq("status", status).gte("opened.at", start).lt("opened.at", end)).take(701);
    if (current.length > 700) throw new ConvexError("cash_shift_limit");
    return previous && (previous.closed?.at ?? Infinity) > start ? [previous, ...current] : current;
  }));
  return results.flat().sort((a, b) => a.opened.at - b.opened.at);
}

function payoutRow(payout: Payout): CashShiftRow {
  return {
    key: "payout:" + payout._id, name: "Repasse de cartão", at: payout.settledAt,
    cents: payout.netCents, method: "bank", destination: payout.account.name,
    ...(payout.sourceNumber ? { number: payout.sourceNumber } : {}),
    origin: { kind: "shift", shiftId: payout.shiftId },
    payout: { cents: payout.netCents, destination: payout.account.name, at: payout.settledAt, reference: payout.reference },
  };
}

async function displayedLedger(ctx: QueryCtx, shift: Shift, includeClosing = false) {
  const ledger = await drawerLedger(ctx, shift);
  const payouts = await ctx.db.query("cashCardPayouts").withIndex("by_shift", q => q.eq("shiftId", shift._id)).take(2001);
  if (payouts.length > 2000) throw new ConvexError("cash_shift_limit");
  const bySource = new Map(payouts.map(payout => [payout.sourceKey, payout]));
  const { rows, visibleCustodyRows, balanceCents, expectedCents, custodyCents, pendingCount, unknownCount } = ledger;
  const closingChecklist = includeClosing && shift.status !== "closed" ? await readCashClosing(ctx, shift, ledger.pendingOrderKeys) : undefined;
  const cashReceiptsCents = rows.filter(row => row.method === "cash" &&
    (row.origin.kind === "order" || row.origin.kind === "legacy")).reduce((sum, row) => sum + row.cents, 0);
  const withdrawalsCents = rows.filter(row => row.method === "cash" &&
    row.origin.kind === "manual" && row.origin.operation === "out").reduce((sum, row) => sum - row.cents, 0);
  return {
    balanceCents, expectedCents, custodyCents, pendingCount, unknownCount,
    ...(closingChecklist ? { closingChecklist } : {}),
    drawerSummary: { cashReceiptsCents, withdrawalsCents, otherCents: expectedCents - shift.openingCents - cashReceiptsCents + withdrawalsCents },
    rows: [...rows, ...visibleCustodyRows].sort((a, b) => a.at - b.at).map(row => {
      const payout = bySource.get(row.key);
      return payout ? { ...row, payout: payoutRow(payout).payout! } : row;
    }),
  };
}

async function activeShift(ctx: Ctx, unit: string) {
  for (const status of ["open", "closing"] as const) {
    const shift = await ctx.db.query("cashShifts").withIndex("by_status", q =>
      q.eq("unit", unit).eq("status", status)).first();
    if (shift) return shift;
  }
  return null;
}

export async function equipmentCashSummary(ctx: QueryCtx, unit: string, person: Doc<"operators">) {
  const shift = await activeShift(ctx, unit);
  if (!shift) return { state: "closed" as const };
  if (shift.owner.operatorId !== person._id && !isManagerRole(person.role))
    return { state: "restricted" as const };
  const ledger = await drawerLedger(ctx, shift);
  const orders = new Map(ledger.custodyRows.flatMap(({ origin }) =>
    origin.kind === "order" ? [[dispatchKey(origin.order), origin.order] as const] : []));
  const funds = new Map<Id<"operators">, { name: string; receivedCents: number; pendingCents: number }>();
  const records = await Promise.all([...orders.values()].map(order => financialRecord(ctx, unit, order)));
  for (const record of records) {
    if (!record) continue;
    let accounted = record.fundAccountedCents ?? 0;
    let received = record.fundReceived?.amountCents ?? 0;
    for (const fund of [record.fund, ...(record.additionalFunds ?? [])]) {
      if (!fund) continue;
      const paid = Math.min(accounted, fund.amountCents);
      const accepted = Math.min(received, fund.amountCents);
      accounted -= paid;
      received -= accepted;
      if (fund.amountCents === paid) continue;
      let courier = funds.get(fund.courierId);
      if (!courier) {
        courier = { name: (await ctx.db.get(fund.courierId))?.name ?? "Entregador", receivedCents: 0, pendingCents: 0 };
        funds.set(fund.courierId, courier);
      }
      courier.receivedCents += Math.max(0, accepted - paid);
      courier.pendingCents += fund.amountCents - Math.max(accepted, paid);
    }
  }
  const couriers = [...funds.entries()].map(([id, entry]) => ({ id, ...entry }));
  return {
    state: shift.status === "closing" ? "closing" as const : "open" as const,
    openingCents: shift.openingCents,
    drawerCents: ledger.balanceCents,
    circulatingCents: couriers.reduce((sum, row) => sum + row.receivedCents + row.pendingCents, 0),
    couriers,
  };
}

async function latestShift(ctx: Ctx, unit: string, person: Id<"operators">) {
  return ctx.db.query("cashShifts").withIndex("by_owner", q =>
    q.eq("unit", unit).eq("owner.operatorId", person)).order("desc").first();
}

function otherShiftOwner(shift: Shift | null, viewerId: Id<"operators">) {
  return shift && shift.owner.operatorId !== viewerId
    ? shift.owner.name.split(" · ", 1)[0]
    : null;
}

export async function attentionCashShift(ctx: QueryCtx, unit: string, person: Doc<"operators">) {
  if (unit !== "matriz" || !hasOperationalRole(person, ["caixa", "gerente"], unit)) return null;
  const shift = await activeShift(ctx, unit);
  if (!shift || !canReadShift(shift, person)) return null;
  const manager = isManagerRole(person.role);
  const solo = canFinishSafeAlone(shift, person._id, hasSoloShiftAuthorization(person, unit));
  return {
    shift,
    canApproveDifference: manager && shift.status === "open",
    canConfirm: (transfer: Transfer) => transfer.destination === "handoff"
      ? transfer.recipient?.operatorId === person._id
      : transfer.destination === "safe" && (manager || solo),
  };
}

export const headerShiftOwner = query({
  args: scope,
  handler: async (ctx, args) => {
    const person = await authorize(ctx, args);
    return otherShiftOwner(await activeShift(ctx, args.unit), person._id);
  },
});

export const workspace = query({
  args: scope,
  handler: async (ctx, args) => {
    const person = await authorize(ctx, args);
    const current = await activeShift(ctx, args.unit);
    const managed = isManagerRole(person.role);
    const owner = current?.owner.operatorId === person._id;
    const incoming = current?.transfers.some(transfer => transfer.recipient?.operatorId === person._id) ?? false;
    const shift = current && (owner || managed || incoming) ? current :
      !current && managed ? await ctx.db.query("cashShifts").withIndex("by_status", q =>
        q.eq("unit", args.unit).eq("status", "closed")).order("desc").first() :
      await latestShift(ctx, args.unit, person._id);
    const previous = shift && shift.status !== "closed" ? await latestClosedShift(ctx, args.unit, person._id) : null;
    const source = shift?.status === "open" && shift.previousShiftId &&
      (managed || shift.owner.operatorId === person._id) ? await ctx.db.get(shift.previousShiftId) : null;
    const received = source?.unit === args.unit && source.status === "closed" ? source.transfers.find(item =>
      item.destination === "handoff" && item.confirmed && item.recipient?.operatorId === shift?.owner.operatorId) : undefined;
    return {
      shift, previous, canOpen: !current, canClose: owner && current?.status === "open",
      canReceiveSafe: managed, viewerId: person._id,
      soloShiftAuthorized: hasSoloShiftAuthorization(person, args.unit),
      canConfirmSoloSafe: Boolean(current?.status === "closing" &&
        canFinishSafeAlone(current, person._id, hasSoloShiftAuthorization(person, args.unit))),
      activeOwner: current?.owner.name ?? null, otherShiftOwner: otherShiftOwner(current, person._id), incoming,
      ...(received?.tasks?.length && source ? { receivedHandoff: { from: source.owner, tasks: received.tasks } } : {}),
      ledger: shift ? await displayedLedger(ctx, shift, true) : null,
    };
  },
});

export const dayLedger = query({
  args: { ...scope, day: v.string() },
  handler: async (ctx, args) => {
    const person = await authorize(ctx, args);
    const { start, end } = deliveryPeriod({ from: args.day, through: args.day })!;
    const shifts = await shiftsInPeriod(ctx, args.unit, start, end);
    const visible = shifts.filter(shift => canReadShift(shift, person));
    const ledgers = await Promise.all(visible.map(async shift => ({ shiftId: shift._id, ...await displayedLedger(ctx, shift) })));
    const payouts = await ctx.db.query("cashCardPayouts").withIndex("by_unit_settled", q =>
      q.eq("unit", args.unit).gte("settledAt", start).lt("settledAt", end)).take(2001);
    if (payouts.length > 2000) throw new ConvexError("cash_shift_limit");
    const rows = ledgers.flatMap(ledger => {
      let runningCents = 0;
      return ledger.rows.flatMap(row => {
        if (row.method === "cash") runningCents += row.cents;
        return row.at >= start && row.at < end ? [{ ...row, shiftId: ledger.shiftId, runningCents }] : [];
      });
    });
    const shiftVisibility = new Map(visible.map(s => [s._id, true]));
    for (const payout of payouts) {
      let allowed = shiftVisibility.get(payout.shiftId);
      if (allowed === undefined) {
        const source = await ctx.db.get(payout.shiftId);
        allowed = Boolean(source && canReadShift(source, person));
        shiftVisibility.set(payout.shiftId, allowed);
      }
      if (allowed) rows.push({ ...payoutRow(payout), shiftId: payout.shiftId, runningCents: 0 });
    }
    return { rows: rows.sort((a, b) => a.at - b.at), limited: visible.length !== shifts.length };
  },
});

export const reportShifts = query({
  args: { ...scope, from: v.string(), through: v.string() },
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    const { start, end } = deliveryPeriod(args)!;
    const shifts = await shiftsInPeriod(ctx, args.unit, start, end);
    const ordinals = new Map<string, number>();
    return Promise.all(shifts.map(async shift => {
      const day = storeDay(shift.opened.at);
      const ordinal = (ordinals.get(day) ?? 0) + 1;
      ordinals.set(day, ordinal);
      const finished = shift.closed?.at;
      const historical = finished !== undefined && shift.opened.at >= start && finished < end && shift.counted;
      const ledger = historical ? null : await drawerLedger(ctx, shift);
      const movementCents = historical
        ? historical.cents - shift.openingCents - shift.transfers.reduce((sum, item) =>
          sum + (item.confirmed && item.destination !== "handoff" ? item.amountCents : 0), 0)
        : [...(ledger?.rows ?? []), ...(ledger?.custodyRows ?? [])].reduce((sum, row) =>
          sum + (row.method === "cash" && row.key !== "opening" && row.key !== "transfer:handoff" &&
            row.at >= start && row.at < end ? row.cents : 0), 0);
      return { key: shift._id, start: shift.opened.at, end: finished ?? null, ordinal, movementCents };
    }));
  },
});

export const payoutAccounts = query({
  args: scope,
  handler: async (ctx, args) => isManagerRole((await authorize(ctx, args)).role) ? pixAccounts(ctx) : [],
});

export const recordPayout = mutation({
  args: {
    ...scope, shiftId: v.id("cashShifts"), sourceKey: v.string(), accountId: v.id("financialAccounts"),
    accountVersion: v.number(), netCents: v.number(), settledDay: v.string(), reference: v.string(),
  },
  handler: async (ctx, args) => {
    const person = await authorize(ctx, args);
    if (!isManagerRole(person.role)) throw new ConvexError("client_forbidden");
    const shift = await ctx.db.get(args.shiftId);
    if (!shift || shift.unit !== args.unit) throw new ConvexError("client_forbidden");
    const netCents = amount(args.netCents);
    const document = reference(args.reference);
    const day = deliveryPeriod({ from: args.settledDay, through: args.settledDay })!;
    if (day.start > Date.now() || !netCents) throw new ConvexError("cash_shift_payout");
    const existing = await ctx.db.query("cashCardPayouts").withIndex("by_source", q =>
      q.eq("unit", args.unit).eq("sourceKey", args.sourceKey)).unique();
    if (existing) {
      if (existing.shiftId === args.shiftId && existing.account.id === args.accountId &&
          existing.account.version === args.accountVersion && existing.netCents === netCents &&
          existing.reference === document && storeDay(existing.settledAt) === args.settledDay) return existing._id;
      throw new ConvexError("cash_shift_conflict");
    }
    const row = (await drawerLedger(ctx, shift)).rows.find(item => item.key === args.sourceKey);
    if (!row || !["credit", "debit"].includes(row.method) || !row.terminal || row.cents < netCents ||
        row.at >= day.end || (row.name !== "Recebimento de pedido" && row.name !== "Venda do PDV"))
      throw new ConvexError("cash_shift_payout");
    const account = await paymentAccount(ctx, { method: "pix", accountId: args.accountId, accountVersion: args.accountVersion });
    if (!account) throw new ConvexError("finance_account_unavailable");
    return ctx.db.insert("cashCardPayouts", {
      unit: args.unit, shiftId: shift._id, sourceKey: row.key, grossCents: row.cents, netCents,
      ...(row.number ? { sourceNumber: row.number } : {}),
      account, reference: document, settledAt: Math.max(day.start, row.at), fact: { at: Date.now(), actor: actor(person) },
    });
  },
});

async function latestClosedShift(ctx: Ctx, unit: string, person: Id<"operators">) {
  return ctx.db.query("cashShifts").withIndex("by_owner", q =>
    q.eq("unit", unit).eq("owner.operatorId", person))
    .filter(q => q.eq(q.field("status"), "closed")).order("desc").first();
}

export const recipients = query({
  args: scope,
  handler: async (ctx, args) => {
    const person = await authorize(ctx, args);
    const active = await activeShift(ctx, args.unit);
    if (active?.owner.operatorId !== person._id || active.status !== "open") return [];
    return (await ctx.db.query("operators").collect())
      .filter(item => item._id !== person._id && eligible(item, args.unit))
      .map(item => ({ id: item._id, name: item.name, code: item.operatorId }))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  },
});

function eligible(person: Doc<"operators">, unit: string) {
  return person.active && (person.units.includes(unit) || person.units.includes("*")) &&
    hasOperationalRole(person, ["caixa", "gerente"], unit);
}

function amount(value: number | undefined) {
  if (value === undefined || !Number.isSafeInteger(value) || value < 0 || value > 100_000_000)
    throw new ConvexError("cash_shift_amount");
  return value;
}

function reference(value: string | undefined) {
  const label = value?.trim();
  if (!label || label.length > 120) throw new ConvexError("cash_shift_reference");
  return label;
}

const closingLedger = async (ctx: MutationCtx, shift: Shift) => {
  const ledger = await drawerLedger(ctx, shift);
  if (ledger.pendingCount || ledger.custodyCents < 0 || ledger.unknownCount) throw new ConvexError("cash_shift_pending");
  const checklist = await readCashClosing(ctx, shift, ledger.pendingOrderKeys);
  if (checklist.returns.length || checklist.equipment.length || checklist.settlements.length)
    throw new ConvexError("cash_shift_pending");
  return ledger;
};

function supportsDifference(account: Doc<"financialAccounts">, delta: number) {
  return account.active && !account.defaultKey && account.kind === (delta > 0 ? "revenue" : "expense");
}

function snapshot(account: Doc<"financialAccounts">) {
  return { id: account._id, code: account.code, name: account.name, version: account.version };
}

function manualFinancial(account: Doc<"financialAccounts">) {
  return isFinancialAccount(account) && account.defaultKey !== "sipag" && account.defaultKey !== "cielo";
}

export const manualMovementOptions = query({
  args: scope,
  handler: async (ctx, args) => {
    const person = await authorize(ctx, args);
    const shift = await activeShift(ctx, args.unit);
    const owner = shift?.owner.operatorId === person._id;
    if (!shift || shift.status !== "open" || (!owner && !isManagerRole(person.role)))
      return { shiftId: null, financial: [], classifications: [] };
    const accounts = (await ctx.db.query("financialAccounts").collect()).filter(account => account.active);
    return {
      shiftId: shift._id,
      financial: accounts.filter(account => manualFinancial(account) && (owner || account.defaultKey !== "cash")).map(snapshot),
      classifications: accounts.flatMap(account => {
        const group = planGroupFor(account);
        return group ? [{ ...snapshot(account), group, incoming: supportsCashDirection(account, "in"), outgoing: supportsCashDirection(account, "out") }] : [];
      }),
    };
  },
});

export const recordManualMovement = mutation({
  args: { ...scope, shiftId: v.id("cashShifts"), operationId: v.string(), operation: manualCashOperation,
    cents: v.number(), from: v.optional(manualCashAccount), to: v.optional(manualCashAccount),
    classification: v.optional(manualCashAccount), reference: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const person = await authorize(ctx, args);
    if (!/^[a-f0-9]{64}$/.test(args.operationId)) throw new ConvexError("cash_shift_invalid");
    const { shiftId, operation, from, to, classification } = args;
    const cents = amount(args.cents);
    if (!cents) throw new ConvexError("cash_shift_amount");
    const memo = args.reference?.trim() ?? "";
    if (memo.length > 120) throw new ConvexError("cash_shift_reference");
    const fingerprint = JSON.stringify([shiftId, operation, cents, from?.id, from?.version, to?.id, to?.version, classification?.id, classification?.version, memo]);
    const written = await ctx.db.query("cashManualMovements").withIndex("by_operation", q =>
      q.eq("unit", args.unit).eq("fact.actor.operatorId", person._id).eq("operationId", args.operationId)).unique();
    if (written) {
      if (written.fingerprint !== fingerprint) throw new ConvexError("cash_shift_conflict");
      return written._id;
    }
    const shift = await activeShift(ctx, args.unit);
    if (!shift || shift._id !== shiftId || shift.status !== "open") throw new ConvexError("cash_shift_conflict");
    const owner = shift.owner.operatorId === person._id;
    if (!owner && !isManagerRole(person.role)) throw new ConvexError("client_forbidden");
    if (Boolean(from) !== (operation !== "in") || Boolean(to) !== (operation !== "out") ||
        Boolean(classification) !== (operation !== "transfer") || (from && to && from.id === to.id))
      throw new ConvexError("cash_movement_accounts");
    const [source, destination, category] = await Promise.all([from, to, classification].map(async input => {
      if (!input) return null;
      const row = await ctx.db.get(input.id);
      if (!row?.active || row.version !== input.version) throw new ConvexError("cash_movement_accounts");
      return row;
    }));
    if ((source && !manualFinancial(source)) || (destination && !manualFinancial(destination)) ||
        (operation !== "transfer" && (!category || !supportsCashDirection(category, operation))))
      throw new ConvexError("cash_movement_accounts");
    const drawerDeltaCents = (destination?.defaultKey === "cash" ? cents : 0) - (source?.defaultKey === "cash" ? cents : 0);
    if (drawerDeltaCents && !owner) throw new ConvexError("client_forbidden");
    if (drawerDeltaCents < 0 && (await drawerLedger(ctx, shift)).expectedCents + drawerDeltaCents < 0)
      throw new ConvexError("cash_movement_balance");
    return ctx.db.insert("cashManualMovements", {
      unit: args.unit, shiftId, operationId: args.operationId, fingerprint, operation, cents, drawerDeltaCents, reference: memo,
      fact: { at: Date.now(), actor: actor(person) },
      ...(source ? { from: snapshot(source) } : {}), ...(destination ? { to: snapshot(destination) } : {}),
      ...(category ? { classification: snapshot(category) } : {}),
    });
  },
});

async function manualReversalContext(ctx: Ctx, person: Doc<"operators">, unit: string, id: Id<"cashManualMovements">) {
  const movement = await ctx.db.get(id);
  if (!movement || movement.unit !== unit || movement.reversalOf) return null;
  const [sourceShift, current, reversal] = await Promise.all([
    ctx.db.get(movement.shiftId), activeShift(ctx, unit),
    ctx.db.query("cashManualMovements").withIndex("by_reversal", q => q.eq("reversalOf", id)).unique(),
  ]);
  if (!sourceShift || !canReadShift(sourceShift, person)) return null;
  const canReverse = current?.status === "open" && (current.owner.operatorId === person._id ||
    (!movement.drawerDeltaCents && isManagerRole(person.role)));
  return { movement, reversal, current, canReverse };
}

export const manualReversal = query({
  args: { ...scope, movementId: v.id("cashManualMovements") },
  handler: async (ctx, args) => {
    const person = await authorize(ctx, args);
    const data = await manualReversalContext(ctx, person, args.unit, args.movementId);
    return data?.canReverse && !data.reversal && data.current ? { shiftId: data.current._id } : null;
  },
});

export const reverseManualMovement = mutation({
  args: { ...scope, movementId: v.id("cashManualMovements"), shiftId: v.id("cashShifts"), operationId: v.string(), reason: v.string() },
  handler: async (ctx, args) => {
    const person = await authorize(ctx, args);
    if (!/^[a-f0-9]{64}$/.test(args.operationId)) throw new ConvexError("cash_shift_invalid");
    const reason = reference(args.reason);
    if (reason.length < 3) throw new ConvexError("cash_shift_reference");
    const fingerprint = JSON.stringify(["manual_reversal", args.movementId, args.shiftId, reason]);
    const written = await ctx.db.query("cashManualMovements").withIndex("by_operation", q =>
      q.eq("unit", args.unit).eq("fact.actor.operatorId", person._id).eq("operationId", args.operationId)).unique();
    if (written) {
      if (written.fingerprint !== fingerprint) throw new ConvexError("cash_shift_conflict");
      return written._id;
    }
    const data = await manualReversalContext(ctx, person, args.unit, args.movementId);
    if (!data) throw new ConvexError("client_forbidden");
    if (data.reversal) throw new ConvexError("cash_movement_already_reversed");
    if (!data.current || data.current._id !== args.shiftId || data.current.status !== "open") throw new ConvexError("cash_shift_conflict");
    if (!data.canReverse) throw new ConvexError("client_forbidden");
    const { movement } = data;
    const drawerDeltaCents = -movement.drawerDeltaCents;
    if (drawerDeltaCents < 0 && (await drawerLedger(ctx, data.current)).expectedCents + drawerDeltaCents < 0)
      throw new ConvexError("cash_movement_balance");
    return ctx.db.insert("cashManualMovements", {
      unit: args.unit, shiftId: args.shiftId, operationId: args.operationId, fingerprint, reversalOf: movement._id,
      operation: movement.operation === "in" ? "out" : movement.operation === "out" ? "in" : "transfer",
      cents: movement.cents, drawerDeltaCents, reference: reason, fact: { at: Date.now(), actor: actor(person) },
      ...(movement.to ? { from: movement.to } : {}), ...(movement.from ? { to: movement.from } : {}),
      ...(movement.classification ? { classification: movement.classification } : {}),
    });
  },
});

export const differenceOptions = query({
  args: { ...scope, shiftId: v.id("cashShifts") },
  handler: async (ctx, args) => {
    const person = await authorize(ctx, args);
    const shift = await ctx.db.get(args.shiftId);
    if (!shift || shift.unit !== args.unit || shift.status !== "open" || shift.owner.operatorId !== person._id)
      throw new ConvexError("client_forbidden");
    return {
      accounts: (await ctx.db.query("financialAccounts").collect())
        .filter(account => supportsDifference(account, 1) || supportsDifference(account, -1))
        .map(account => ({ ...snapshot(account), kind: account.kind }))
        .sort((a, b) => a.code.localeCompare(b.code)),
      employees: (await ctx.db.query("operators").collect())
        .filter(person => person.active && (person.units.includes(args.unit) || person.units.includes("*")))
        .map(person => ({ id: person._id, name: person.name, code: person.operatorId }))
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    };
  },
});

async function prepareDifference(ctx: MutationCtx, shift: Shift, expectedCents: number, countedCents: number,
  requested: DifferenceLineInput[] | undefined) {
  const delta = countedCents - expectedCents;
  if (!delta || !requested?.length || requested.length > 50 ||
      requested.reduce((total, line) => total + amount(line.cents), 0) !== Math.abs(delta) ||
      requested.some(line => line.cents === 0)) throw new ConvexError("cash_shift_difference_total");
  return Promise.all(requested.map(async (line): Promise<ShiftDifference["lines"][number]> => {
    if ("accountId" in line) {
      const account = await ctx.db.get(line.accountId);
      if (!account || account.version !== line.accountVersion || !supportsDifference(account, delta))
        throw new ConvexError("cash_shift_difference_account");
      return { cents: line.cents, name: account.name, account: snapshot(account) };
    }
    if (line.preset === "employee") {
      const person = line.employeeId ? await ctx.db.get(line.employeeId) : null;
      if (delta > 0 || !person?.active || (!person.units.includes(shift.unit) && !person.units.includes("*")))
        throw new ConvexError("cash_shift_difference_employee");
      return { cents: line.cents, name: differencePresets.employee.name, preset: line.preset, employee: actor(person) };
    }
    if ((delta > 0 ? line.preset !== "surplus" : line.preset !== "shortage") || line.employeeId)
      throw new ConvexError("cash_shift_difference_account");
    return { cents: line.cents, name: differencePresets[line.preset].name, preset: line.preset };
  }));
}

async function approveDifference(ctx: MutationCtx, shift: Shift, review: ShiftDifference, fact: ShiftDifference["submitted"]) {
  const ledger = await closingLedger(ctx, shift);
  if (review.expectedCents !== ledger.expectedCents) throw new ConvexError("cash_shift_difference_stale");
  const lines = await prepareDifference(ctx, shift, review.expectedCents, review.countedCents, review.lines.map(line =>
    line.account
      ? { accountId: line.account.id, accountVersion: line.account.version, cents: line.cents }
      : { preset: line.preset!, cents: line.cents, ...(line.employee ? { employeeId: line.employee.operatorId } : {}) },
  ));
  const accounts = await ctx.db.query("financialAccounts").collect();
  const reservedCodes = new Set(accounts.flatMap(account => account.reservedCodes));
  for (const line of lines) {
    if (!line.preset) continue;
    const preset = differencePresets[line.preset];
    const candidates = accounts.filter(account => !account.defaultKey && account.kind === preset.kind &&
      (account.name.localeCompare(preset.name, "pt-BR", { sensitivity: "base" }) === 0 ||
        account.reservedCodes.some(code => code === preset.code || code.startsWith(preset.code + "-"))));
    const existing = candidates.find(account => account.active);
    if (existing) {
      line.account = snapshot(existing);
      line.name = existing.name;
      continue;
    }
    if (candidates.length) throw new ConvexError("cash_shift_difference_account");
    let code: string = preset.code;
    for (let suffix = 2; reservedCodes.has(code); suffix++) code = preset.code + "-" + suffix;
    const fields = { code, reservedCodes: [code], name: preset.name, kind: preset.kind,
      active: true, version: 1, created: fact, updated: fact };
    const id = await ctx.db.insert("financialAccounts", fields);
    const account = (await ctx.db.get(id))!;
    await ctx.db.insert("financialAccountEvents", {
      accountId: id, fact, version: account.version, before: "null",
      after: JSON.stringify(account), reason: "Conta de diferença autorizada no Caixa · DEC-CATALOGO-656",
    });
    accounts.push(account);
    reservedCodes.add(code);
    line.account = snapshot(account);
  }
  return { ...review, lines, approved: fact };
}

export const change = mutation({
  args: {
    ...scope,
    operationId: v.string(),
    action: v.union(v.literal("open"), v.literal("close"), v.literal("confirm"), v.literal("cancel"),
      v.literal("request_difference"), v.literal("approve_difference")),
    shiftId: v.optional(v.id("cashShifts")),
    cashCents: v.optional(v.number()),
    destination: v.optional(shiftDestination),
    soloClose: v.optional(v.boolean()),
    recipientId: v.optional(v.id("operators")),
    openingCents: v.optional(v.number()),
    reference: v.optional(v.string()),
    differenceId: v.optional(v.string()),
    expectedCents: v.optional(v.number()),
    differenceLines: v.optional(v.array(differenceLineInput)),
    handoffTasks: v.optional(v.array(handoffTaskInput)),
  },
  handler: async (ctx, args) => {
    const { action, destination, shiftId, cashCents, recipientId, openingCents } = args;
    const delegatedAction = action === "confirm" && destination === "handoff" ? "Aceitar repasse" : undefined;
    const { operator: person, recordDelegatedAction } = await authorizeSession(ctx, args, delegatedAction);
    const soloAuthorized = hasSoloShiftAuthorization(person, args.unit);
    if (!/^[a-f0-9]{64}$/.test(args.operationId)) throw new ConvexError("cash_shift_invalid");
    const fingerprint = JSON.stringify([action, shiftId, cashCents, destination, recipientId, openingCents, args.reference,
      ...(args.differenceId !== undefined || args.expectedCents !== undefined || args.differenceLines !== undefined
        ? [args.differenceId, args.expectedCents, args.differenceLines] : []),
      ...(args.handoffTasks !== undefined ? [{ handoffTasks: args.handoffTasks }] : []),
      ...(args.soloClose ? [{ soloClose: true }] : []),
    ]);
    const operation = await ctx.db.query("cashShiftOperations").withIndex("by_operation", q =>
      q.eq("unit", args.unit).eq("actorId", person._id).eq("operationId", args.operationId)).unique();
    if (operation) {
      if (operation.fingerprint !== fingerprint) throw new ConvexError("cash_shift_conflict");
      return operation.shiftId;
    }
    if (args.soloClose && (action !== "close" || destination !== "safe" || !soloAuthorized))
      throw new ConvexError("client_forbidden");
    if (args.handoffTasks?.length && (action !== "close" || destination !== "handoff" || !cashCents))
      throw new ConvexError("cash_shift_handoff_tasks");
    const fact = { at: Date.now(), actor: actor(person) };
    const active = await activeShift(ctx, args.unit);
    let result: Id<"cashShifts">;
    if (action === "open") {
      if (active) throw new ConvexError("cash_shift_conflict");
      result = await ctx.db.insert("cashShifts", {
        unit: args.unit, owner: fact.actor, status: "open", opened: fact, openingCents: amount(cashCents), transfers: [],
      });
    } else {
      if (!active || active._id !== shiftId) throw new ConvexError("cash_shift_conflict");
      if (action === "request_difference") {
        if (active.status !== "open" || active.owner.operatorId !== person._id) throw new ConvexError("client_forbidden");
        const ledger = await closingLedger(ctx, active);
        if (args.expectedCents !== ledger.expectedCents) throw new ConvexError("cash_shift_difference_stale");
        const countedCents = amount(cashCents);
        const existing = active.differenceReview;
        if ((existing?.id ?? undefined) !== args.differenceId) throw new ConvexError("cash_shift_conflict");
        const differenceReview = {
          id: args.operationId, submitted: fact, reason: reference(args.reference),
          expectedCents: ledger.expectedCents, countedCents,
          lines: await prepareDifference(ctx, active, ledger.expectedCents, countedCents, args.differenceLines),
        };
        await ctx.db.patch(active._id, { differenceReview });
      } else if (action === "approve_difference") {
        if (active.status !== "open" || !isManagerRole(person.role)) throw new ConvexError("client_forbidden");
        const review = active.differenceReview;
        if (!review || review.id !== args.differenceId || review.approved) throw new ConvexError("cash_shift_conflict");
        await ctx.db.patch(active._id, { differenceReview: await approveDifference(ctx, active, review, fact) });
      } else if (action === "close") {
        if (active.status !== "open" || active.owner.operatorId !== person._id) throw new ConvexError("client_forbidden");
        const ledger = await closingLedger(ctx, active);
        const counted = amount(cashCents);
        const review = counted !== ledger.expectedCents ? active.differenceReview : undefined;
        if (counted !== ledger.expectedCents && (!review?.approved || review.id !== args.differenceId ||
            review.expectedCents !== ledger.expectedCents || review.countedCents !== counted))
          throw new ConvexError("cash_shift_mismatch");
        const transfers = await prepareTransfers(ctx, args, active, counted, fact);
        const closed = transfers.every(transfer => transfer.confirmed);
        await ctx.db.patch(active._id, {
          counted: { cents: counted, fact }, transfers, differenceReview: review,
          status: closed ? "closed" : "closing", ...(closed ? { closed: fact } : {}),
        });
      } else if (action === "cancel") {
        if (active.status !== "closing" || active.transfers.some(item => item.confirmed) ||
            (active.owner.operatorId !== person._id && !isManagerRole(person.role))) throw new ConvexError("client_forbidden");
        const reason = reference(args.reference);
        await ctx.db.patch(active._id, { status: "open", counted: undefined, transfers: [], differenceReview: undefined,
          recounts: [...(active.recounts ?? []), { fact, reason, ...(active.differenceReview ? { difference: active.differenceReview } : {}) }],
        });
      } else {
        if (active.status !== "closing") throw new ConvexError("cash_shift_conflict");
        const transfer = active.transfers.find(item => item.destination === destination);
        if (!transfer || transfer.confirmed) throw new ConvexError("cash_shift_conflict");
        const soloConfirm = transfer.destination === "safe" &&
          canFinishSafeAlone(active, person._id, soloAuthorized);
        if (transfer.destination === "handoff") {
          if (person._id !== transfer.recipient?.operatorId) throw new ConvexError("client_forbidden");
        } else if (transfer.destination !== "safe" || (!isManagerRole(person.role) && !soloConfirm)) {
          throw new ConvexError("client_forbidden");
        }
        if (amount(cashCents) !== transfer.amountCents) throw new ConvexError("cash_shift_mismatch");
        const transfers = active.transfers.map(item => item === transfer
          ? { ...item, confirmed: fact, ...(soloConfirm ? { soloShift: true as const } : {}) } : item);
        const complete = transfers.every(item => item.confirmed);
        await ctx.db.patch(active._id, { transfers, status: complete ? "closed" : "closing", ...(complete ? { closed: fact } : {}) });
        const next = transfers.find(item => item.destination === "handoff");
        if (complete && next?.recipient && next.confirmed) {
          await ctx.db.insert("cashShifts", {
            unit: args.unit, owner: next.recipient, status: "open", opened: fact,
            openingCents: next.amountCents, previousShiftId: active._id, transfers: [],
          });
        }
      }
      result = active._id;
    }
    await ctx.db.insert("cashShiftOperations", { unit: args.unit, actorId: person._id, operationId: args.operationId, fingerprint, shiftId: result });
    await recordDelegatedAction?.();
    return result;
  },
});

async function prepareTransfers(
  ctx: MutationCtx,
  args: { destination?: ShiftDestination; recipientId?: Id<"operators">; openingCents?: number; reference?: string; soloClose?: boolean;
    handoffTasks?: HandoffTaskInput[] },
  shift: Shift,
  counted: number,
  fact: NonNullable<Shift["closed"]>,
): Promise<Transfer[]> {
  if (!counted) return [];
  if (args.destination === "deposit") return [{ destination: "deposit", amountCents: counted, reference: reference(args.reference), confirmed: fact }];
  if (args.destination === "safe") return [{
    destination: "safe",
    amountCents: counted,
    reference: reference(args.reference),
    ...(args.soloClose ? { confirmed: fact, soloShift: true as const } : {}),
  }];
  if (args.destination !== "handoff") throw new ConvexError("cash_shift_invalid");
  const recipient = args.recipientId ? await ctx.db.get(args.recipientId) : null;
  const fund = amount(args.openingCents);
  if (!recipient || recipient._id === shift.owner.operatorId || !eligible(recipient, shift.unit))
    throw new ConvexError("cash_shift_recipient");
  if (!fund || fund > counted) throw new ConvexError("cash_shift_amount");
  const nextOwner = actor(recipient);
  if ((args.handoffTasks?.length ?? 0) > handoffTaskLimit) throw new ConvexError("cash_shift_handoff_tasks");
  const tasks = args.handoffTasks?.map(task => {
    const title = task.title.trim();
    const responsible = task.responsibleId === nextOwner.operatorId ? nextOwner
      : task.responsibleId === shift.owner.operatorId ? shift.owner : null;
    if (!title || title.length > handoffTaskTitleLimit || !responsible ||
        !Number.isSafeInteger(task.dueAt) || task.dueAt <= 0 || task.dueAt > 8.64e15)
      throw new ConvexError("cash_shift_handoff_tasks");
    return { title, responsible, dueAt: task.dueAt };
  });
  const transfers: Transfer[] = [{
    destination: "handoff", amountCents: fund, recipient: nextOwner, ...(tasks?.length ? { tasks } : {}),
  }];
  if (counted > fund) transfers.push({ destination: "safe", amountCents: counted - fund, reference: reference(args.reference) });
  return transfers;
}

export const origin = query({
  args: { ...scope, shiftId: v.id("cashShifts"), origin: cashShiftLedgerOrigin },
  handler: async (ctx, args) => {
    const person = await authorize(ctx, args);
    const shift = await ctx.db.get(args.shiftId);
    if (!shift || shift.unit !== args.unit || (shift.owner.operatorId !== person._id &&
        !isManagerRole(person.role) && !shift.transfers.some(item => item.recipient?.operatorId === person._id)))
      throw new ConvexError("client_forbidden");
    const link: Infer<typeof cashShiftLedgerOrigin> = args.origin;
    if (link.kind === "manual") {
      const movement = await ctx.db.get(link.movementId);
      if (!movement || movement.shiftId !== shift._id || movement.unit !== args.unit || movement.operation !== link.operation) return null;
      const original = movement.reversalOf ? await ctx.db.get(movement.reversalOf) : null;
      const reverse = !movement.reversalOf && await ctx.db.query("cashManualMovements")
        .withIndex("by_reversal", q => q.eq("reversalOf", movement._id)).unique();
      return {
        title: movement.reversalOf ? "Estorno de lançamento avulso" : manualCashLabels[movement.operation],
        fact: movement.fact, reference: movement.reference,
        ...(original ? { reversalLink: { at: original.fact.at, title: manualCashLabels[original.operation], reference: original.reference, direction: "original" as const } } : {}),
        ...(reverse ? { reversalLink: { at: reverse.fact.at, title: "Estorno vinculado", reference: reverse.reference, direction: "reverse" as const } } : {}),
      };
    }
    if (link.kind === "difference") {
      const review = shift.differenceReview;
      if (link.shiftId !== shift._id || !shift.counted || !review?.approved || !review.lines[link.line]) return null;
      return { title: "Diferença de caixa no fechamento", fact: review.approved, reference: review.reason };
    }
    if (link.kind === "shift") {
      if (link.shiftId !== shift._id) return null;
      const transfer = shift.transfers.find(item => item.destination === link.destination);
      return transfer ? { title: destinations[transfer.destination], fact: transfer.confirmed ?? shift.counted?.fact ?? shift.opened,
        reference: transfer.reference ?? transfer.recipient?.name ?? null } :
        { title: "Abertura do turno", fact: shift.opened, reference: null };
    }
    const time = (at: number) => at >= shift.opened.at && at < (shift.closed?.at ?? Infinity);
    if (link.kind === "order") {
      const event = await ctx.db.get(link.eventId);
      if (!event || event.unit !== shift.unit || event.orderKey !== dispatchKey(link.order) || !time(event.at)) return null;
      return { title: "Histórico financeiro do pedido", fact: { actor: event.actor, at: event.at }, reference: event.note ?? null };
    }
    const sale = await ctx.db.get(link.saleId);
    if (!sale || sale.unit !== shift.unit || !time(Date.parse(sale.dataVenda))) return null;
    return { title: "Venda #" + sale.numero, fact: { actor: { name: sale.operadorCaixaNomeSnapshot }, at: Date.parse(sale.dataVenda) }, reference: null };
  },
});
