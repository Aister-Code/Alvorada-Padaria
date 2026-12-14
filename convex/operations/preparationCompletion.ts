import { v, type Infer } from "convex/values";
import type { QueryCtx, MutationCtx } from "../_generated/server";
import type { BasketOrder } from "./basketContracts";
export const preparationCompletion = v.object({
  orderKey: v.string(),
  protocol: v.string(),
  ready: v.boolean(),
});
export type PreparationCompletion = Infer<typeof preparationCompletion>;
/** Call only after the original authorized action; no permission or work-state writes. */
export async function readPreparationCompletion(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  order: BasketOrder,
): Promise<PreparationCompletion> {
  if (order.kind === "catalog") {
    const request = await ctx.db.get(order.requestId),
      work = request?.acceptedOrderId
        ? await ctx.db.get(request.acceptedOrderId)
        : null;
    const valid = Boolean(
      request &&
      request.unit === unit &&
      !request.cancelled &&
      work &&
      work.unit === unit &&
      work.requestId === request._id &&
      !work.cancelled,
    );
    return {
      orderKey: `catalog:${order.requestId}`,
      protocol: valid ? work!.receipt.protocol.replace(/^#+/, "") : "",
      ready: valid && work!.preparationReadyAt !== undefined,
    };
  }
  const row = await ctx.db.get(order.pedidoId),
    valid = Boolean(
      row &&
      row.unit === unit &&
      !row.adjustmentCancelled &&
      row.status !== "cancelado",
    );
  return {
    orderKey: `presencial:${order.pedidoId}`,
    protocol: valid ? row!.numero.replace(/^#+/, "") : "",
    ready: valid && ["pronto", "entregue", "pago"].includes(row!.status),
  };
}
