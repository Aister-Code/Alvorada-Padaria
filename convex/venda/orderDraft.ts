import type { Doc } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

/** Read-only classification. Keep the editable order and all its events intact. */
export async function isOpenOrderDraft(
  ctx: QueryCtx | MutationCtx,
  order: Doc<"pedidos">,
) {
  if (
    !["aberto", "reaberto"].includes(order.status) ||
    order.statusEntidade !== "ativo" ||
    order.adjustmentCancelled
  )
    return false;
  const item = await ctx.db
    .query("itensPedido")
    .withIndex("by_pedido", (q) => q.eq("pedidoId", order._id))
    .filter((q) =>
      q.and(
        q.eq(q.field("unit"), order.unit),
        q.eq(q.field("statusEntidade"), "ativo"),
        q.gt(q.field("quantidade"), 0),
      ),
    )
    .first();
  return item === null;
}
