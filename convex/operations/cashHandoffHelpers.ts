import { ConvexError } from "convex/values";
import type { QueryCtx, MutationCtx } from "../_generated/server";
import type { BasketOrder } from "./basketContracts";
import { changeSource, effectiveReceipt } from "./changesHelpers";
import { dispatchForOrder, dispatchKey } from "./dispatchContracts";
import { deliveryCashSummary, type CashPreference } from "./cashHandoffModel";

export async function cashHandoffSnapshot(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  order: BasketOrder,
) {
  const source = await changeSource(ctx, unit, order);
  const record = await ctx.db
    .query("orderFinancialRecords")
    .withIndex("by_order", (q) =>
      q.eq("unit", unit).eq("orderKey", dispatchKey(order)),
    )
    .unique();
  const dispatch = await dispatchForOrder(ctx, unit, order);
  let preference: CashPreference | null = record?.paymentPreference ?? null;
  let delivery = false;
  if (order.kind === "catalog") {
    const row = (await ctx.db.get(order.requestId))!;
    const receipt = effectiveReceipt(row);
    delivery = receipt.delivery.fulfillment === "delivery";
    preference ??= receipt.payment;
  } else {
    const row = (await ctx.db.get(order.pedidoId))!;
    delivery = row.modalidadeAtendimento === "delivery";
    const aliases = {
      dinheiro: "cash",
      cartao_credito: "credit",
      cartao_debito: "debit",
      cash: "cash",
      pix: "pix",
      credit: "credit",
      debit: "debit",
    } as const;
    const method = aliases[row.formaPagamento as keyof typeof aliases];
    // Legacy records without a verified tender never invent a change amount.
    if (!preference && method)
      preference = { method, cashChange: null, cashTenderCents: null };
  }
  const summary = deliveryCashSummary(source.totalCents, preference, record);
  const funds = [record?.fund, ...(record?.additionalFunds ?? [])].filter(
    Boolean,
  );
  const signature = JSON.stringify([
    unit,
    dispatchKey(order),
    source.totalCents,
    preference,
    record?.receipt ?? null,
    record?.supplements ?? [],
    record?.refunds ?? [],
    record?.fundAccountedCents ?? 0,
    dispatch?.assignedTo ?? null,
    dispatch?.assigned ?? null,
    funds,
  ]);
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(signature),
  );
  const fingerprint = Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  const required =
    delivery && (summary.changeCents > 0 || summary.fundCents > 0);
  const recipientValid = funds.every(
    (f) => f?.courierId === dispatch?.assignedTo,
  );
  const acknowledged = Boolean(
    record?.fundReceived?.fingerprint === fingerprint &&
    record.fundReceived.fact.actor.operatorId === dispatch?.assignedTo &&
    record.fundReceived.amountCents === summary.fundCents &&
    recipientValid,
  );
  const invalid = delivery && summary.invalid;
  return {
    source,
    record,
    dispatch,
    preference,
    ...summary,
    fingerprint,
    delivery,
    recipientValid,
    required,
    acknowledged,
    invalid,
    blocked:
      invalid ||
      (required && (!acknowledged || summary.fundCents < summary.changeCents)),
    delivered:
      record?.additionalFunds?.at(-1)?.fact ?? record?.fund?.fact ?? null,
    received: record?.fundReceived?.fact ?? null,
  };
}

export async function requireCashHandoff(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  order: BasketOrder,
) {
  if (unit !== "matriz") return;
  const data = await cashHandoffSnapshot(ctx, unit, order);
  if (data.blocked) throw new ConvexError("cash_handoff_required");
}
