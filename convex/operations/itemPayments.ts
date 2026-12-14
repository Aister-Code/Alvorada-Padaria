import { v, ConvexError } from "convex/values";
import { mutation, query } from "../_generated/server";
import { basketOrder } from "./basketContracts";
import { itemPaymentChoice } from "./dineInContracts";
import { paymentInput } from "./financeContracts";
import { authorize, changeFinancialRecord, confirmDeliveryWithReceipt } from "./finance";
import { itemPaymentContext, selectedItemAmounts } from "./itemPaymentModel";
import { dineInFact, requireDineInKey } from "./dineInAccess";
import { dispatchKey } from "./dispatchContracts";
import { isManagerRole } from "../auth/rolePermissions";
const scope = {
  credential: v.string(),
  unit: v.string(),
  mode: v.union(
    v.literal("atendimento"),
    v.literal("caixa"),
    v.literal("delivery"),
  ),
  order: basketOrder,
  participantId: v.optional(v.string()),
};
export const context = query({
  args: scope,
  handler: async (ctx, args) => {
    await authorize(ctx, args, args.order);
    const value = await itemPaymentContext(
      ctx,
      args.unit,
      args.order,
      args.participantId,
    );
    const { activeSettlements: _, ...result } = value;
    void _;
    return result;
  },
});
export const receive = mutation({
  args: {
    ...scope,
    operationId: v.string(),
    expectedVersion: v.number(),
    expectedFingerprint: v.string(),
    choices: v.array(itemPaymentChoice),
    creditCents: v.number(),
    payments: v.array(paymentInput),
    deliveryVersion: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args, args.order);
    requireDineInKey(args.operationId);
    const fingerprint = JSON.stringify({ ...args, credential: undefined });
    const prior = await ctx.db
      .query("orderItemSettlements")
      .withIndex("by_operation", (q) =>
        q
          .eq("actorId", actor._id)
          .eq("unit", args.unit)
          .eq("operationId", args.operationId),
      )
      .unique();
    if (prior) {
      if (prior.fingerprint !== fingerprint)
        throw new ConvexError("finance_operation_conflict");
      return { version: prior.throughVersion };
    }
    const data = await itemPaymentContext(
      ctx,
      args.unit,
      args.order,
      args.participantId,
    );
    if (
      data.cancelled ||
      data.finalized ||
      data.blocked ||
      data.needsReview ||
      data.version !== args.expectedVersion ||
      data.fingerprint !== args.expectedFingerprint
    )
      throw new ConvexError("item_payment_conflict");
    const items = selectedItemAmounts(data.lines, args.choices),
      total = items.reduce((s, i) => s + i.amountCents, 0);
    if (
      !Number.isSafeInteger(args.creditCents) ||
      args.creditCents < 0 ||
      args.creditCents > data.creditCents ||
      args.creditCents > total
    )
      throw new ConvexError("item_payment_invalid");
    const received = args.payments.reduce(
        (s, p) => s + (p.amountCents ?? 0),
        0,
      ),
      target = total - args.creditCents;
    if (
      args.payments.some(
        (p) => !Number.isSafeInteger(p.amountCents) || p.amountCents! <= 0,
      ) ||
      received < target ||
      (received > target &&
        !args.payments.some((p) => p.changeDestination === "balance"))
    )
      throw new ConvexError("item_payment_invalid");
    if (received > data.balanceCents || args.payments.length > 8)
      throw new ConvexError("item_payment_invalid");
    let version = data.version;
    const financial = await ctx.db
      .query("orderFinancialRecords")
      .withIndex("by_order", (q) =>
        q.eq("unit", args.unit).eq("orderKey", dispatchKey(args.order)),
      )
      .unique();
    if (
      financial?.tableSplit &&
      args.payments.some((p) => p.participantId !== args.participantId)
    )
      throw new ConvexError("item_payment_invalid");
    for (const [i, payment] of args.payments.entries()) {
      const result = await changeFinancialRecord(
        ctx,
        {
          credential: args.credential,
          unit: args.unit,
          mode: args.mode,
          order: args.order,
          action:
            i === 0 && !financial?.receipt ? "receive" : "receive_supplement",
          payment,
          expectedVersion: version,
          operationId: args.operationId,
        },
        false,
      );
      version = result.version;
    }
    if (args.payments.length) await confirmDeliveryWithReceipt(ctx, args);
    const fact = dineInFact(actor);
    await ctx.db.insert("orderItemSettlements", {
      ...(args.participantId ? { participantId: args.participantId } : {}),
      unit: args.unit,
      orderKey: dispatchKey(args.order),
      actorId: actor._id,
      operationId: args.operationId,
      fingerprint,
      fromVersion: data.version,
      throughVersion: version,
      receivedCents: total - args.creditCents,
      creditCents: args.creditCents,
      items,
      fact,
    });
    await ctx.db.insert("dineInEvents", {
      unit: args.unit,
      orderKey: dispatchKey(args.order),
      at: fact.at,
      action: "items_paid",
      summary: `Itens pagos: ${items.map((i) => `${i.quantity} ${i.name}`).join(" · ")}${args.creditCents ? ` · Crédito aplicado R$ ${(args.creditCents / 100).toFixed(2).replace(".", ",")}` : ""}`,
      fact,
    });
    return { version };
  },
});
export const reconcile = mutation({
  args: { ...scope, operationId: v.string(), expectedFingerprint: v.string() },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args, args.order);
    if (!isManagerRole(actor.role)) throw new ConvexError("client_forbidden");
    requireDineInKey(args.operationId);
    const data = await itemPaymentContext(
      ctx,
      args.unit,
      args.order,
      args.participantId,
    );
    if (!data.activeSettlements.length) return null;
    if (data.fingerprint !== args.expectedFingerprint || data.finalized)
      throw new ConvexError("item_payment_conflict");
    const fact = dineInFact(actor);
    for (const old of data.activeSettlements)
      await ctx.db.patch(old._id, { released: fact });
    await ctx.db.insert("dineInEvents", {
      unit: args.unit,
      orderKey: dispatchKey(args.order),
      at: fact.at,
      action: "item_payment_reconciled",
      summary:
        "Distribuição dos pagamentos revisada; recebimentos preservados como crédito da conta.",
      fact,
    });
    return null;
  },
});
