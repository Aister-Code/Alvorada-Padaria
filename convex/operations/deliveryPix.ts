import { makeFunctionReference } from "convex/server";
import { ConvexError, v } from "convex/values";
import { internalMutation, internalQuery, mutation, query, type MutationCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { basketOrder } from "./basketContracts";
import { dispatchForOrder, dispatchKey } from "./dispatchContracts";
import { source as deliverySource } from "./dispatch";
import { authorize, changeFinancialRecord } from "./finance";
import { netReceived } from "./financeContracts";
import { financialRecord, financialSource } from "./financeHelpers";
import { deliveryPixConfigured, latestDeliveryPix, pendingDeliveryPix } from "./deliveryPixContracts";
import { terminalPixEnabled, terminalSupportsPix, usesTerminalForBalance } from "./deliveryPaymentSettings";
import { paymentEquipment } from "./terminals";
import { receivingServiceEnabled, orderReceivingPolicy } from "../business/receivingSetup";

const scope = {
  credential: v.string(), unit: v.string(), order: basketOrder,
  mode: v.union(v.literal("atendimento"), v.literal("delivery"), v.literal("caixa")),
};
const sync = makeFunctionReference<"action", { id: Id<"deliveryPixCharges"> }>("operations/deliveryPixProvider:sync");
const chargeId = { id: v.id("deliveryPixCharges") };
const durationMs = 15 * 60_000;

function publicCharge(charge: Doc<"deliveryPixCharges"> | null) {
  if (!charge) return null;
  return {
    id: charge._id, state: charge.state, amountCents: charge.amountCents,
    account: charge.account, expiresAt: charge.expiresAt,
    payload: charge.state === "pending" && charge.expiresAt > Date.now() ? charge.payload ?? null : null,
    paidAt: charge.paidAt ?? null,
  };
}

export const read = query({
  args: scope,
  handler: async (ctx, args) => {
    await authorize(ctx, args, args.order);
    const order = await financialSource(ctx, args.unit, args.order);
    if (!order.delivery) return null;
    const dispatch = await dispatchForOrder(ctx, args.unit, args.order);
    const charge = await latestDeliveryPix(ctx, args.unit, args.order);
    const configured = deliveryPixConfigured(args.unit);
    const newPixAllowed = await receivingServiceEnabled(ctx, args.unit, "pix") &&
      (await orderReceivingPolicy(ctx, args.unit, args.order)).methods.includes("pix");
    const terminal = dispatch?.departed && !dispatch.storeReturn && terminalPixEnabled(args.unit) &&
      await receivingServiceEnabled(ctx, args.unit, "terminal")
      ? (await paymentEquipment(ctx, args, dispatch.assignedTo)).rows.find((row) => terminalSupportsPix(args.unit, row))
      : undefined;
    const contact = (configured && dispatch?.departed && !order.cancelled)
      ? await deliverySource(ctx, args.unit, args.order, true).catch((error: unknown) => {
        if (error instanceof ConvexError && error.data === "dispatch_unavailable") return null;
        throw error;
      })
      : null;
    const record = await financialRecord(ctx, args.unit, args.order);
    return {
      configured,
      canGenerate: Boolean(configured && newPixAllowed && contact && !order.cancelled && !dispatch?.issue && !record?.issue),
      account: configured ? process.env.DELIVERY_PIX_ACCOUNT_LABEL! : null,
      balanceCents: order.totalCents - netReceived(record),
      confirmCard: usesTerminalForBalance(
        { totalCents: order.totalCents, payment: { method: order.preference, portions: order.paymentPlan } },
        record,
      ),
      number: order.number,
      phone: contact?.phone ?? null,
      terminal: terminal?.name ?? null,
      charge: publicCharge(charge),
    };
  },
});

export const generate = mutation({
  args: { ...scope, cardCleared: v.boolean() },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args, args.order);
    if (!deliveryPixConfigured(args.unit)) throw new ConvexError("delivery_pix_unconfigured");
    const [order, dispatch, record, current] = await Promise.all([
      financialSource(ctx, args.unit, args.order), dispatchForOrder(ctx, args.unit, args.order),
      financialRecord(ctx, args.unit, args.order), latestDeliveryPix(ctx, args.unit, args.order),
    ]);
    if (!order.delivery || order.cancelled || !dispatch?.departed || dispatch.issue || record?.issue)
      throw new ConvexError("delivery_pix_unavailable");
    if (pendingDeliveryPix(current?.state)) return publicCharge(current);
    if (!(await receivingServiceEnabled(ctx, args.unit, "pix")) ||
        !(await orderReceivingPolicy(ctx, args.unit, args.order)).methods.includes("pix"))
      throw new ConvexError("receiving_method_unavailable");
    const amountCents = order.totalCents - netReceived(record);
    if (!Number.isSafeInteger(amountCents) || amountCents < 1 || amountCents > 1_000_000_000)
      throw new ConvexError("delivery_pix_unavailable");
    if (!args.cardCleared && usesTerminalForBalance(
      { totalCents: order.totalCents, payment: { method: order.preference, portions: order.paymentPlan } }, record,
    )) throw new ConvexError("delivery_pix_confirm_card");
    const at = Date.now();
    const orderKey = dispatchKey(args.order);
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(
      JSON.stringify([args.unit, orderKey, at, current?._id ?? null]),
    ));
    const operationId = Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
    const id = await ctx.db.insert("deliveryPixCharges", {
      unit: args.unit, order: args.order, orderKey, txid: operationId.slice(0, 32),
      state: "creating", amountCents, expiresAt: at + durationMs, operationId,
      account: process.env.DELIVERY_PIX_ACCOUNT_LABEL!,
      receiverKey: process.env.DELIVERY_PIX_RECEIVER_KEY!,
      requested: { at, actor: { operatorId: actor._id, name: actor.name, role: actor.role } },
    });
    await ctx.scheduler.runAfter(0, sync, { id });
    return publicCharge(await ctx.db.get(id));
  },
});

export const load = internalQuery({ args: chargeId, handler: (ctx, { id }) => ctx.db.get(id) });

export const terminalTarget = internalMutation({
  args: scope,
  handler: async (ctx, args) => {
    await authorize(ctx, args, args.order);
    const dispatch = await dispatchForOrder(ctx, args.unit, args.order);
    const order = await financialSource(ctx, args.unit, args.order);
    const charge = await latestDeliveryPix(ctx, args.unit, args.order);
    if (!order.delivery || order.cancelled || !dispatch?.departed || dispatch.storeReturn ||
        !terminalPixEnabled(args.unit) || !(await receivingServiceEnabled(ctx, args.unit, "terminal")) ||
        charge?.state !== "pending" || !charge.payload ||
        charge.expiresAt <= Date.now())
      throw new ConvexError("delivery_pix_terminal_unavailable");
    const equipment = await paymentEquipment(ctx, args, dispatch.assignedTo);
    const machine = equipment.rows.find((row) => terminalSupportsPix(args.unit, row));
    if (!machine) throw new ConvexError("delivery_pix_terminal_unavailable");
    return { terminalNumber: machine.terminalNumber, txid: charge.txid, payload: charge.payload, amountCents: charge.amountCents };
  },
});

export const observe = internalMutation({
  args: {
    ...chargeId,
    kind: v.union(v.literal("pending"), v.literal("paid"), v.literal("expired"), v.literal("review"), v.literal("retry")),
    payload: v.optional(v.string()), expiresAt: v.optional(v.number()),
    endToEndId: v.optional(v.string()), paidAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const charge = await ctx.db.get(args.id);
    if (!charge || !["creating", "pending"].includes(charge.state)) return;
    if (args.kind === "expired" || args.kind === "review") {
      await ctx.db.patch(charge._id, {
        state: args.kind, payload: undefined,
        ...(args.endToEndId && args.paidAt ? { endToEndId: args.endToEndId, paidAt: args.paidAt } : {}),
      });
      return;
    }
    if (args.kind === "paid") {
      if (!args.endToEndId || !args.paidAt) throw new ConvexError("delivery_pix_invalid_settlement");
      const duplicate = await ctx.db.query("deliveryPixCharges")
        .withIndex("by_end_to_end", (q) => q.eq("endToEndId", args.endToEndId)).first();
      if (duplicate) {
        await ctx.db.patch(charge._id, { state: "review", payload: undefined });
        return;
      }
      await settle(ctx, charge, args.endToEndId, args.paidAt);
      return;
    }
    if (args.kind === "pending" && args.payload && args.expiresAt) {
      await ctx.db.patch(charge._id, { state: "pending", payload: args.payload, expiresAt: args.expiresAt });
    }
    await ctx.scheduler.runAfter(args.kind === "retry" ? 30_000 : 12_000, sync, { id: charge._id });
  },
});

async function settle(ctx: MutationCtx, charge: Doc<"deliveryPixCharges">, endToEndId: string, paidAt: number) {
  const order = await financialSource(ctx, charge.unit, charge.order);
  const record = await financialRecord(ctx, charge.unit, charge.order);
  if (order.cancelled || !order.delivery || order.totalCents - netReceived(record) !== charge.amountCents ||
      (await latestDeliveryPix(ctx, charge.unit, charge.order))?._id !== charge._id) {
    await ctx.db.patch(charge._id, { state: "review", payload: undefined, endToEndId, paidAt });
    return;
  }
  if (charge.state === "creating") await ctx.db.patch(charge._id, { state: "pending" });
  await changeFinancialRecord(ctx, {
    credential: "", unit: charge.unit, mode: "caixa", order: charge.order,
    expectedVersion: record?.version ?? 0, operationId: charge.operationId,
    action: record?.receipt ? "receive_supplement" : "receive",
    payment: { method: "pix", amountCents: charge.amountCents, reference: endToEndId },
  }, true, charge);
  await ctx.db.patch(charge._id, { state: "paid", payload: undefined, endToEndId, paidAt });
}
