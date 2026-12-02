import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { ConvexError } from "convex/values";
import { applySaleStock, stockOrderLines } from "../stock/orderUsage";
import { captureSaleResults } from "../management/resultsModel";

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
  const order = { kind: "presencial" as const, pedidoId: sale.pedidoId };
  const lines = (await stockOrderLines(ctx, sale.unit, order)).filter(row => Number.isFinite(row.quantity) && row.quantity > 0);
  const items = lines.map(({ itemId, productId, quantity }) => ({ itemId, productId, quantity }));
  const financial = await ctx.db.get(sale.vendaId);
  const results = await captureSaleResults(ctx, sale.unit, order, lines, sale.at,
    financial ? Math.round(financial.totalLiquido * 100) : undefined);
  const id = await ctx.db.insert("saleConfirmations", { ...sale, items, results });
  await applySaleStock(ctx, sale.unit, order, id, sale.at, lines);
  return id;
}

export async function recordCatalogSaleConfirmation(ctx: MutationCtx, sale: {
  unit: string; catalogRequestId: Id<"catalogOrderRequests">;
  financialSaleId: Id<"orderFinancialSales">; at: number;
}) {
  const prior = await ctx.db.query("saleConfirmations").withIndex("by_catalog_order", q =>
    q.eq("unit", sale.unit).eq("catalogRequestId", sale.catalogRequestId)).unique();
  if (prior) {
    if (prior.financialSaleId !== sale.financialSaleId) throw new ConvexError("finance_already_closed");
    return prior._id;
  }
  const order = { kind: "catalog" as const, requestId: sale.catalogRequestId };
  const lines = (await stockOrderLines(ctx, sale.unit, order)).filter(row => Number.isFinite(row.quantity) && row.quantity > 0);
  const items = lines.map(({ itemId, productId, quantity }) => ({ itemId, productId, quantity }));
  const financial = await ctx.db.get(sale.financialSaleId);
  const results = await captureSaleResults(ctx, sale.unit, order, lines, sale.at, financial?.totalCents);
  const id = await ctx.db.insert("saleConfirmations", { ...sale, items, results });
  await applySaleStock(ctx, sale.unit, order, id, sale.at, lines);
  return id;
}
