import { ConvexError } from "convex/values";
import type { Doc } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { manualCashLabels, type CashShiftRow } from "./cashShiftContracts";
import { expectedCash, settlementRequired, totalFunds } from "./financeContracts";

type Ctx = QueryCtx | MutationCtx;
type Financial = Doc<"orderFinancialRecords">;
type Method = CashShiftRow["method"];
const methods = ["cash", "pix", "credit", "debit"] as const;
const orderActions = new Set([
  "fund", "fund_delivered", "present", "receive", "receive_supplement", "correct_receipt",
  "correct_delivery_receipt", "check", "refund", "record_delivery_refund",
]);
const destinations = { handoff: "Repasse de turno", safe: "Envio ao cofre", deposit: "Depósito bancário" };

export async function drawerIsClosing(ctx: Ctx, unit: string) {
  return Boolean(await ctx.db.query("cashShifts").withIndex("by_status", q =>
    q.eq("unit", unit).eq("status", "closing")).first());
}

export async function assertDrawerAvailable(ctx: MutationCtx, unit: string) {
  if (await drawerIsClosing(ctx, unit))
    throw new ConvexError("cash_shift_in_closing");
}

export function isDrawerAction(action: string) {
  return orderActions.has(action);
}

function directReceived(record: Financial | null, method: Method) {
  return [record?.receipt, ...(record?.supplements ?? [])].reduce((sum, part) =>
    sum + (part?.method === method && (method !== "cash" || !part.courierId)
      ? part.amountCents + (part.tipCents ?? 0) : 0), 0);
}

function refunded(record: Financial | null, method: Method) {
  return (record?.refunds ?? []).reduce((sum, part) =>
    sum + (part.method === method ? part.amountCents : 0), 0);
}

type PaymentPart = NonNullable<Financial["receipt"]> | NonNullable<Financial["refunds"]>[number];
function digitalParts(record: Financial | null, method: Method, refund: boolean) {
  const groups = new Map<string, { cents: number; account?: NonNullable<PaymentPart["account"]>; terminal?: string }>();
  const parts: (PaymentPart | undefined)[] = refund ? record?.refunds ?? [] :
    [record?.receipt, ...(record?.supplements ?? [])];
  for (const part of parts) {
    if (part?.method !== method) continue;
    const terminal = "terminal" in part ? part.terminal ?? undefined : undefined;
    const key = JSON.stringify([part.account?.id ?? null, part.account?.version ?? null, terminal ?? null]);
    const cents = part.amountCents + (!refund && "tipCents" in part ? part.tipCents ?? 0 : 0);
    groups.set(key, { cents: (groups.get(key)?.cents ?? 0) + cents, account: part.account, terminal });
  }
  return groups;
}

function checkedDrawer(record: Financial, prior: Financial, remainingFund: number) {
  if (!settlementRequired(prior) || !record.checked) return null;
  const priorCount = prior.checked?.cashCents ?? 0;
  const loan = Math.min(remainingFund, expectedCash(prior));
  return {
    cash: Math.max(0, record.checked.cashCents - loan) - Math.max(0, priorCount - loan),
    fund: Math.min(loan, record.checked.cashCents) - Math.min(loan, priorCount),
  };
}

/** Projection from immutable source events. A completed fund loan nets to zero. */
export async function drawerLedger(ctx: Ctx, shift: Doc<"cashShifts">) {
  const end = shift.closed?.at;
  const [events, legacy, movements] = await Promise.all([
    ctx.db.query("orderFinancialEvents").withIndex("by_unit_at", q =>
      q.eq("unit", shift.unit).gte("at", shift.opened.at).lt("at", end ?? Number.MAX_SAFE_INTEGER)).take(2001),
    ctx.db.query("vendas").withIndex("by_unit_data", q => q.eq("unit", shift.unit)
      .gte("dataVenda", new Date(shift.opened.at).toISOString())
      .lt("dataVenda", end === undefined ? "9999" : new Date(end).toISOString())).take(1001),
    ctx.db.query("cashManualMovements").withIndex("by_shift", q => q.eq("shiftId", shift._id)).take(2001),
  ]);
  if (events.length > 2000 || legacy.length > 1000 || movements.length > 2000) throw new ConvexError("cash_shift_limit");
  const rows: CashShiftRow[] = [{
    key: "opening", name: "Fundo de abertura", at: shift.opened.at,
    cents: shift.openingCents, method: "cash", origin: { kind: "shift", shiftId: shift._id },
  }];
  const pending = new Set<string>();
  const checks = new Map<string, NonNullable<Financial["checked"]>>();
  const matchedOrders = new Set<string>();
  const custodyEntries: { orderKey: string; row: CashShiftRow }[] = [];
  const custodyByOrder = new Map<string, number>();
  let custodyCents = 0;
  for (const event of events) {
    if (!orderActions.has(event.action)) continue;
    const after = JSON.parse(event.after) as Financial | null;
    if (!after?.order) continue;
    const before = JSON.parse(event.before) as Financial | null;
    const origin = { kind: "order" as const, order: after.order, eventId: event._id };
    const receipts = [after.receipt, ...(after.supplements ?? [])];
    const priorReceipts = [before?.receipt, ...(before?.supplements ?? [])];
    const changedReceipts = event.action.startsWith("receive") || event.action.startsWith("correct")
      ? receipts.flatMap((part, index) => part && JSON.stringify(part) !== JSON.stringify(priorReceipts[index]) ? [index] : []) : [];
    const custody = (cents: number, key: "fund" | "returned") => {
      if (!cents) return;
      custodyCents += cents;
      custodyByOrder.set(event.orderKey, (custodyByOrder.get(event.orderKey) ?? 0) + cents);
      custodyEntries.push({ orderKey: event.orderKey, row: {
        key: event._id + ":" + key + ":custody", name: cents < 0 ? "Troco de PC entregue" : "Troco de PC recebido",
        at: event.at, cents, method: "cash", origin,
      } });
    };
    const add = (key: string, name: string, method: typeof methods[number], cents: number, detail?: Pick<CashShiftRow, "account" | "terminal">) => {
      const candidates = key === "settlement" ? receipts.flatMap((part, index) => part?.method === "cash" ? [index] : []) :
        changedReceipts.filter(index => {
          const part = receipts[index];
          return part?.method === method && (method === "cash" ||
            part.account?.id === detail?.account?.id && part.account?.version === detail?.account?.version &&
            (part.terminal ?? undefined) === detail?.terminal);
        });
      const index = candidates.length === 1 ? candidates[0] : undefined;
      const part = index === undefined ? undefined : receipts[index];
      if (cents) rows.push({ key: event._id + ":" + key, name, at: event.at, cents, method, paymentMethod: method, origin,
        ...(part?.method === method && part.fact?.at !== undefined && cents > 0 && index !== undefined && !key.includes(":refund")
          ? { paymentReceipt: { index, amountCents: part.amountCents, at: part.fact.at } } : {}),
        ...(detail?.account ? { account: detail.account, destination: detail.account.name } : {}),
        ...(detail?.terminal ? { terminal: detail.terminal } : {}),
      });
    };
    for (const method of methods) {
      if (method !== "cash") {
        for (const isRefund of [false, true]) {
          const prior = digitalParts(before, method, isRefund);
          const next = digitalParts(after, method, isRefund);
          for (const key of new Set([...prior.keys(), ...next.keys()])) {
            const detail = next.get(key) ?? prior.get(key);
            const delta = (next.get(key)?.cents ?? 0) - (prior.get(key)?.cents ?? 0);
            add(method + (isRefund ? ":refund:" : ":") + key,
              isRefund ? "Devolução ao cliente" : delta < 0 || event.action.startsWith("correct") ? "Correção de recebimento" : "Recebimento de pedido",
              method, isRefund ? -delta : delta, detail);
          }
        }
        continue;
      }
      const delta = directReceived(after, method) - directReceived(before, method);
      add(method, delta < 0 ? "Correção de recebimento" : "Recebimento de pedido", method, delta);
      const refund = refunded(after, method) - refunded(before, method);
      add(method + ":refund", "Devolução ao cliente", method, -refund);
    }
    if (event.action !== "check" && event.action !== "fund" && event.action !== "fund_delivered" && event.action !== "present")
      matchedOrders.add(event.orderKey);
    const remainingFund = Math.max(0, totalFunds(before ?? {}) - (before?.fundAccountedCents ?? 0));
    custody(totalFunds(before ?? {}) - totalFunds(after), "fund");
    if (event.action === "check" && before) {
      // A new presentation may clear a divergent check on the order. Its
      // observed cash is still in the drawer until a new count corrects it.
      const earlier = before.checked ?? checks.get(event.orderKey);
      const result = checkedDrawer(after, { ...before, checked: earlier }, remainingFund);
      if (result) {
        custody(result.fund, "returned");
        add("settlement", result.cash < 0 ? "Correção do acerto em dinheiro" : "Acerto em dinheiro", "cash", result.cash);
      }
      if (after.checked?.differenceCents) checks.set(event.orderKey, after.checked);
      else checks.delete(event.orderKey);
    }
    if (settlementRequired(after) || after.checked?.differenceCents) pending.add(event.orderKey);
    else pending.delete(event.orderKey);
  }
  for (const sale of legacy) {
    if (sale.statusEntidade !== "ativo") continue;
    const orderKey = "pdv:" + sale.pedidoId;
    if (matchedOrders.has(orderKey) || await ctx.db.query("orderFinancialSales").withIndex("by_order", q =>
      q.eq("unit", shift.unit).eq("orderKey", orderKey)).first()) continue;
    const byMethod: Record<string, Method> = {
      cash: "cash", dinheiro: "cash", pix: "pix", credit: "credit", credito: "credit",
      cartao_credito: "credit", debit: "debit", debito: "debit", cartao_debito: "debit",
    };
    const method = byMethod[sale.formaPagamento.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replaceAll(" ", "_")] ?? "unknown";
    for (const [index, part] of (sale.payments ?? [{ method, amountCents: Math.round(sale.totalLiquido * 100) }]).entries())
      rows.push({
        key: sale._id + ":" + index, name: "Venda do PDV", number: sale.numero,
        at: Date.parse(sale.dataVenda), cents: part.amountCents, method: part.method,
        ...(part.method === "cash" || part.method === "pix" || part.method === "credit" || part.method === "debit" ? { paymentMethod: part.method } : {}),
        ...("terminal" in part && typeof part.terminal === "string" ? { terminal: part.terminal } : {}),
        origin: { kind: "legacy", saleId: sale._id, order: { kind: "presencial", pedidoId: sale.pedidoId } },
      });
  }
  const custodyRows = custodyEntries.map(({ row }) => row);
  const orders = new Map<string, string | undefined>();
  for (const row of [...rows, ...custodyRows]) {
    if (row.origin.kind !== "order") continue;
    const order = row.origin.order;
    const id = order.kind === "catalog" ? order.requestId : order.pedidoId;
    if (!orders.has(id)) {
      const number = order.kind === "presencial" ? (await ctx.db.get(order.pedidoId))?.numero :
        (await ctx.db.get(order.requestId))?.protocolNumber;
      orders.set(id, number === undefined ? undefined : String(number).padStart(6, "0"));
    }
    const number = orders.get(id);
    if (number) row.number = number;
  }
  for (const movement of movements) {
    const financialAccounts = [movement.from?.name, movement.to?.name].filter((name): name is string => !!name);
    rows.push({ key: "manual:" + movement._id, name: movement.reversalOf ? "Estorno de lançamento avulso" : manualCashLabels[movement.operation], at: movement.fact.at,
      cents: movement.drawerDeltaCents || (movement.operation === "out" ? -movement.cents : movement.cents),
      method: movement.drawerDeltaCents ? "cash" : "movement",
      destination: [financialAccounts.join(" → "), movement.classification?.name].filter(Boolean).join(" · "),
      financialAccounts,
      ...(movement.reversalOf ? { reversalOf: movement.reversalOf } : {}),
      origin: { kind: "manual", movementId: movement._id, operation: movement.operation },
    });
  }
  const difference = shift.differenceReview;
  if (shift.counted && difference?.approved) {
    const sign = Math.sign(difference.countedCents - difference.expectedCents);
    const title = sign > 0 ? "Crédito por sobra de caixa" : "Débito por falta de caixa";
    for (const [line, item] of difference.lines.entries()) rows.push({
      key: difference.id + ":difference:" + line, name: title, at: shift.counted.fact.at,
      cents: sign * item.cents, method: "cash", destination: item.name,
      ...(item.employee ? { employee: item.employee.name } : {}),
      origin: { kind: "difference", shiftId: shift._id, line },
    });
  }
  const beforeTransferCents = rows.reduce((sum, row) => sum + (row.method === "cash" ? row.cents : 0), custodyCents);
  const confirmed = shift.transfers.filter(transfer => transfer.confirmed);
  for (const transfer of confirmed) rows.push({
    key: "transfer:" + transfer.destination, name: destinations[transfer.destination],
    at: transfer.confirmed!.at, cents: -transfer.amountCents, method: "cash",
    origin: { kind: "shift", shiftId: shift._id, destination: transfer.destination },
  });
  rows.sort((a, b) => a.at - b.at);
  // A completed loan in this shift has no effect on the visible drawer ledger.
  const visibleCustodyRows = custodyEntries.filter(({ orderKey }) => custodyByOrder.get(orderKey) !== 0 || pending.has(orderKey))
    .map(({ row }) => row);
  return {
    rows, custodyRows, visibleCustodyRows, custodyCents, pendingCount: pending.size, pendingOrderKeys: [...pending],
    unknownCount: rows.filter(row => row.method === "unknown").length,
    expectedCents: beforeTransferCents,
    balanceCents: beforeTransferCents - confirmed.reduce((sum, transfer) => sum + transfer.amountCents, 0),
  };
}
