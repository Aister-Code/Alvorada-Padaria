import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { ConvexError } from "convex/values";

export async function recordSaleConfirmation(ctx: MutationCtx, sale: {
  unit: string;
  pedidoId: Id<"pedidos">;
  vendaId: Id<"vendas">;
  at: number;
}) {
  const prior = await ctx.db.query("saleConfirmations")
    .withIndex("by_order", (q) => q.eq("unit", sale.unit).eq("pedidoId", sale.pedidoId))
    .unique();
  if (prior) {
    if (prior.vendaId !== sale.vendaId) throw new ConvexError("finance_already_closed");
    return prior._id;
  }
  const rows = await ctx.db.query("itensPedido")
    .withIndex("by_pedido", (q) => q.eq("pedidoId", sale.pedidoId)).collect();
  const items = rows
    .filter((row) => row.unit === sale.unit && row.statusEntidade === "ativo" &&
      Number.isFinite(row.quantidade) && row.quantidade > 0)
    .map((row) => ({ itemId: row._id, productId: row.produtoId, quantity: row.quantidade }));
  return ctx.db.insert("saleConfirmations", { ...sale, items });
}
