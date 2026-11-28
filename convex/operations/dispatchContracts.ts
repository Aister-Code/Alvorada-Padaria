import { v, type Infer } from "convex/values";
import type { QueryCtx, MutationCtx } from "../_generated/server";
import { reasonAttachmentIds } from "./reasonMediaContracts";
import { terminalSnapshot } from "./terminalsContracts";
import { paymentMethod, remainingPaymentPlan, type PaymentPortion } from "./paymentPlan";
import { deliveryPreference } from "./orderDeliveryModel";
import {
  basketOrder,
  basketActor,
  basketFact,
  type BasketOrder,
} from "./basketContracts";

export const dispatchState = v.union(
  v.literal("assigned"),
  v.literal("en_route"),
  v.literal("delivered"),
);
export type DispatchState = Infer<typeof dispatchState>;
export const dispatchAction = v.union(
  v.literal("return_store"),
  v.literal("return_cancelled"),
  v.literal("assign"),
  v.literal("depart"),
  v.literal("deliver"),
  v.literal("report_issue"),
  v.literal("resolve_issue"),
);
export type DispatchAction = Infer<typeof dispatchAction>;
const departurePayment = v.object({
  method: v.union(paymentMethod, v.literal("unknown")),
  amountCents: v.number(),
});

export function departurePayments(
  totalCents: number,
  preference: string,
  plan: PaymentPortion[] | undefined,
  before: { receipt?: PaymentPortion; supplements?: PaymentPortion[]; refunds?: PaymentPortion[] },
) {
  type Part = Infer<typeof departurePayment>;
  const paid = (before.receipt?.amountCents ?? 0) +
    (before.supplements ?? []).reduce((sum, part) => sum + part.amountCents, 0) -
    (before.refunds ?? []).reduce((sum, part) => sum + part.amountCents, 0);
  let balance = Math.max(0, totalCents - paid);
  const parts: Part[] = [];
  for (const part of remainingPaymentPlan(plan, before) ?? []) {
    const amountCents = Math.min(balance, part.amountCents);
    if (amountCents > 0) parts.push({ method: part.method, amountCents });
    balance -= amountCents;
  }
  if (balance > 0) {
    const method = (!plan?.length && deliveryPreference({
      method: preference, cashChange: null, cashTenderCents: null,
    })?.method) || "unknown";
    parts.push({ method, amountCents: balance });
  }
  return parts;
}

export const dispatchFields = {
  equipment: v.optional(v.array(terminalSnapshot)),
  paymentFailure: v.optional(v.object({ note: v.string(), fact: basketFact })),
  paymentAtDeparture: v.optional(v.array(departurePayment)),
  outingKey: v.optional(v.string()),
  returnOpen: v.optional(v.boolean()),
  storeReturn: v.optional(basketFact),
  cancelledReturn: v.optional(basketFact),
  order: basketOrder,
  orderKey: v.string(),
  unit: v.string(),
  state: dispatchState,
  version: v.number(),
  assignedTo: v.id("operators"),
  assignedName: v.string(),
  assigned: basketFact,
  departed: v.optional(basketFact),
  delivered: v.optional(basketFact),
  issue: v.optional(v.string()),
  issueAttachmentIds: reasonAttachmentIds,
};
export const dispatchResult = v.object({
  equipment: v.optional(v.array(terminalSnapshot)),
  paymentFailure: v.optional(v.object({ note: v.string(), fact: basketFact })),
  outingKey: v.optional(v.string()),
  storeReturn: v.optional(basketFact),
  cancelledReturn: v.optional(basketFact),
  id: v.id("orderDispatches"),
  state: dispatchState,
  version: v.number(),
  assignedTo: v.id("operators"),
  assignedName: v.string(),
  assigned: basketFact,
  departed: v.union(basketFact, v.null()),
  delivered: v.union(basketFact, v.null()),
  issue: v.union(v.string(), v.null()),
  issueAttachmentIds: reasonAttachmentIds,
});
export const dispatchEvent = {
  dispatchId: v.id("orderDispatches"),
  unit: v.string(),
  order: basketOrder,
  actor: basketActor,
  action: v.union(dispatchAction, v.literal("reopen_delivery")),
  timestamp: v.number(),
  version: v.number(),
  before: v.union(dispatchResult, v.null()),
  after: dispatchResult,
  note: v.optional(v.string()),
  attachmentIds: reasonAttachmentIds,
};
export function dispatchKey(order: BasketOrder) {
  return order.kind === "catalog"
    ? `catalog:${order.requestId}`
    : `pdv:${order.pedidoId}`;
}
export async function dispatchForOrder(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  order: BasketOrder,
) {
  return ctx.db
    .query("orderDispatches")
    .withIndex("by_order", (q) =>
      q.eq("unit", unit).eq("orderKey", dispatchKey(order)),
    )
    .unique();
}
