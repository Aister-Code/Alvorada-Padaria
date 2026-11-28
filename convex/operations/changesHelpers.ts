import { ConvexError } from "convex/values";
import type { Doc } from "../_generated/dataModel";
import type { QueryCtx, MutationCtx } from "../_generated/server";
import type { BasketOrder } from "./basketContracts";
import type { ChangedItem } from "./changesContracts";
import { currentReceipt } from "../catalog/requests";

export function effectiveReceipt(row: Doc<"catalogOrderRequests">) {
  return currentReceipt(row);
}
export async function changeSource(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  ref: BasketOrder,
) {
  if (unit !== "matriz") throw new ConvexError("client_forbidden");
  if (ref.kind === "catalog") {
    const row = await ctx.db.get(ref.requestId);
    if (!row || row.unit !== unit) throw new ConvexError("change_unavailable");
    const current = effectiveReceipt(row),
      order = row.acceptedOrderId
        ? await ctx.db.get(row.acceptedOrderId)
        : null;
    if (
      row.acceptedOrderId &&
      (!order || order.unit !== unit || order.requestId !== row._id)
    )
      throw new ConvexError("change_unavailable");
    return {
      number: current.protocol,
      customer: row.contact.name,
      cancelled: Boolean(row.cancelled),
      totalCents: current.totalCents,
      deliveryCents: current.deliveryCents,
      discountCents: 0,
      items: current.bag.items.map((item): ChangedItem => ({
        key: item.itemKey,
        productId: item.productId,
        name: item.name,
        quantity: item.quantity,
        unitCents: item.unitCents,
        note: item.note,
        configuration: item,
      })),
      fingerprint: JSON.stringify({ row, order }),
      before: JSON.stringify({ row, order }),
      comanda: null,
      financeAvailable: Boolean(order || row.cancelled),
    };
  }
  const row = await ctx.db.get(ref.pedidoId);
  if (!row || row.unit !== unit) throw new ConvexError("change_unavailable");
  const items = await ctx.db
    .query("itensPedido")
    .withIndex("by_pedido", (q) => q.eq("pedidoId", row._id))
    .collect();
  if (items.some((i) => i.unit !== unit))
    throw new ConvexError("change_unavailable");
  const comanda = row.presencialComandaId
    ? await ctx.db.get(row.presencialComandaId)
    : null;
  if (
    row.presencialComandaId &&
    (!comanda || comanda.unit !== unit || comanda.pedidoId !== row._id)
  )
    throw new ConvexError("change_unavailable");
  return {
    number: `#${row.numero}`,
    customer: row.clienteNomeSnapshot ?? "Consumidor final",
    cancelled: Boolean(row.adjustmentCancelled) || row.status === "cancelado",
    totalCents: Math.round(row.totalLiquido * 100),
    deliveryCents: row.fulfillmentAdjustment?.amountCents ?? 0,
    discountCents: Math.round((row.desconto ?? 0) * 100),
    items: items
      .filter((i) => i.statusEntidade === "ativo")
      .map((item): ChangedItem => ({
        key: item._id,
        productId: item.produtoId,
        name: item.nomeProdutoSnapshot,
        quantity: item.quantidade,
        unitCents: Math.round((item.subtotal * 100) / item.quantidade),
        note: item.observacaoItem ?? item.configurationSnapshot?.note ?? "",
        ...(item.configurationSnapshot
          ? { configuration: item.configurationSnapshot }
          : {}),
      })),
    fingerprint: JSON.stringify({ row, items, comanda }),
    before: JSON.stringify({ row, items, comanda }),
    comanda,
    financeAvailable: true,
  };
}
