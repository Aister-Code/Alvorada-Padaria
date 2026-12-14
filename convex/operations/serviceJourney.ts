import { deliveryFollowUpStage, financialCompletion } from "./financeHelpers";
import { v } from "convex/values";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { BasketOrder } from "./basketContracts";
import { dispatchForOrder, dispatchKey } from "./dispatchContracts";
import { conferenceForOrder, conferenceReleased } from "./fulfillment";
import { currentReceipt } from "../catalog/requests";
import { isOpenOrderDraft } from "../venda/orderDraft";

export const serviceStage = v.union(
  v.literal("draft"),
  v.literal("received"),
  v.literal("open"),
  v.literal("preparing"),
  v.literal("ready"),
  v.literal("delivery"),
  v.literal("delivered"),
  v.literal("served"),
  v.literal("completed"),
  v.literal("cancelled"),
);
export type ServiceStage = typeof serviceStage.type;
export function serviceStageFor(facts: {
  cancelled: boolean;
  accepted: boolean;
  catalog: boolean;
  ready: boolean;
  released: boolean;
  delivery: boolean;
  table: boolean;
  physicalComplete: boolean;
  finalized: boolean;
  draft?: boolean;
}): ServiceStage {
  if (facts.cancelled) return "cancelled";
  if (facts.finalized && facts.physicalComplete) return "completed";
  if (facts.draft && !facts.accepted && !facts.catalog) return "draft";
  if (!facts.accepted) return facts.catalog ? "received" : "open";
  if (!facts.ready) return "preparing";
  if (facts.physicalComplete)
    return facts.delivery ? "delivery" : facts.table ? "served" : "delivered";
  if (facts.delivery && facts.released) return "delivery";
  return "ready";
}

/** Projection only. No physical, payment or notification acknowledgement writes. */
export async function readServiceJourney(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  order: BasketOrder,
) {
  const [record, conference, dispatch] = await Promise.all([
    ctx.db
      .query("orderFinancialRecords")
      .withIndex("by_order", (q) =>
        q.eq("unit", unit).eq("orderKey", dispatchKey(order)),
      )
      .unique(),
    conferenceForOrder(ctx, unit, order),
    dispatchForOrder(ctx, unit, order),
  ]);
  let cancelled = false,
    accepted = false,
    ready = false,
    delivery = false,
    table = false,
    required = false,
    draft = false;
  if (order.kind === "catalog") {
    const request = await ctx.db.get(order.requestId);
    if (!request || request.unit !== unit) return null;
    const work = request.acceptedOrderId
      ? await ctx.db.get(request.acceptedOrderId)
      : null;
    cancelled = Boolean(request.cancelled || work?.cancelled);
    accepted = Boolean(work);
    required = work?.conferenceRequired === true;
    ready = work?.preparationReadyAt !== undefined;
    delivery = currentReceipt(request).delivery.fulfillment === "delivery";
  } else {
    const request = await ctx.db.get(order.pedidoId);
    if (!request || request.unit !== unit) return null;
    if (request.status === "pago" && !record) return null;
    cancelled =
      request.status === "cancelado" || Boolean(request.adjustmentCancelled);
    accepted = !["aberto", "reaberto"].includes(request.status);
    draft = await isOpenOrderDraft(ctx, request);
    ready = ["pronto", "entregue", "pago"].includes(request.status);
    delivery = request.modalidadeAtendimento === "delivery";
    table = request.modalidadeAtendimento === "mesa";
    required = request.conferenceRequired === true;
  }
  const released =
    ready && !cancelled && (await conferenceReleased(ctx, unit, order));
  const physicalComplete = delivery
    ? dispatch?.state === "delivered"
    : released &&
      Boolean(
        required ? conference?.service : conference?.service || record?.served,
      );
  const stage = serviceStageFor({
      cancelled,
      accepted,
      catalog: order.kind === "catalog",
      ready,
      released,
      delivery,
      table,
      physicalComplete,
      finalized: await financialCompletion(ctx, unit, order, record),
      draft,
  });
  const deliveryFollowUp = stage === "delivery" ? deliveryFollowUpStage(dispatch) : null;
  return {
    stage,
    ...(deliveryFollowUp ? { deliveryFollowUp } : {}),
    released,
    physicalComplete,
  };
}
