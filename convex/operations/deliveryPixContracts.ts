import { v } from "convex/values";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { basketFact, basketOrder, type BasketOrder } from "./basketContracts";
import { dispatchKey } from "./dispatchContracts";

export const deliveryPixState = v.union(
  v.literal("creating"), v.literal("pending"), v.literal("paid"),
  v.literal("expired"), v.literal("review"),
);
export const deliveryPixFields = {
  unit: v.string(), order: basketOrder, orderKey: v.string(), txid: v.string(),
  state: deliveryPixState, amountCents: v.number(), account: v.string(), receiverKey: v.string(),
  requested: basketFact, expiresAt: v.number(), operationId: v.string(),
  payload: v.optional(v.string()), endToEndId: v.optional(v.string()),
  paidAt: v.optional(v.number()), issue: v.optional(v.string()),
};

export function latestDeliveryPix(ctx: QueryCtx | MutationCtx, unit: string, order: BasketOrder) {
  return ctx.db.query("deliveryPixCharges")
    .withIndex("by_order", (q) => q.eq("unit", unit).eq("orderKey", dispatchKey(order)))
    .order("desc").first();
}

export function pendingDeliveryPix(state: string | undefined) {
  return state === "creating" || state === "pending" || state === "review";
}

export function pixCents(value: unknown) {
  if (typeof value !== "string" || !/^\d{1,8}\.\d{2}$/.test(value)) return null;
  const [whole, fraction] = value.split(".");
  return Number(whole) * 100 + Number(fraction);
}

export function deliveryPixConfigured(unit: string) {
  return unit === "matriz" && Boolean(
    process.env.DELIVERY_PIX_CLIENT_ID && process.env.DELIVERY_PIX_CERT_B64 &&
    process.env.DELIVERY_PIX_KEY_B64 && process.env.DELIVERY_PIX_RECEIVER_KEY &&
    process.env.DELIVERY_PIX_ACCOUNT_LABEL && process.env.DELIVERY_PIX_API_URL
  );
}
