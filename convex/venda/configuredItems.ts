import { addSaleQuantities, saleTotalCents } from "../catalog/saleQuantity";
import {
  orderTotalsWithDelivery,
  storedDeliveryCents,
} from "../operations/orderDeliveryFees";
import { ConvexError, v } from "convex/values";
import {
  mutation,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import {
  bagInputValidator,
  type BagInput,
  type BagResolvedItem,
} from "../catalog/bagContracts";
import { resolveOperationalItem } from "../catalog/bagResolver";
import { supportsInternalSupplies } from "../catalog/productClassContracts";
import { authorize, operation, event } from "./presencialUtils";

// Shared commercial resolution; no independent operational pricing policy.
export async function resolveConfiguredItems(
  ctx: QueryCtx,
  inputs: BagInput[],
  unit: string,
  allowSupplies = false,
) {
  if (
    !inputs.length ||
    inputs.length > 100 ||
    new Set(inputs.map((item) => item.itemKey)).size !== inputs.length
  )
    throw new ConvexError("bag_invalid_items");
  const resolved = [];
  for (const input of inputs) {
    const item = await resolveOperationalItem(ctx, input, unit, allowSupplies);
    if (item.unitCents !== input.expectedUnitCents)
      throw new ConvexError("bag_review_required");
    resolved.push(item);
  }
  return resolved;
}
export function configuredItemFields(
  order: Doc<"pedidos">,
  item: BagResolvedItem,
) {
  return {
    pedidoId: order._id,
    unit: order.unit,
    produtoId: item.productId,
    nomeProdutoSnapshot: item.name,
    categoriaProdutoSnapshot: item.categoryName,
    quantidade: item.quantity,
    precoProdutoSnapshot: item.unitCents / 100,
    subtotal: item.totalCents / 100,
    configurationSnapshot: item,
    observacaoItem: item.note || undefined,
    statusProducao: "aguardando",
    statusEntidade: "ativo",
    dataAdicionado: new Date().toISOString(),
  };
}
export async function insertConfiguredItems(
  ctx: MutationCtx,
  order: Doc<"pedidos">,
  resolved: BagResolvedItem[],
  roundId?: Id<"presencialRounds">,
) {
  const rows = await ctx.db
    .query("itensPedido")
    .withIndex("by_pedido", (q) => q.eq("pedidoId", order._id))
    .collect();
  const stable = (value: unknown): unknown =>
    Array.isArray(value)
      ? value.map(stable)
      : value && typeof value === "object"
        ? Object.fromEntries(
            Object.entries(value)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([key, part]) => [key, stable(part)]),
          )
        : value;
  const key = (item: BagResolvedItem) =>
    JSON.stringify(
      stable({ ...item, itemKey: null, quantity: null, totalCents: null }),
    );
  const itemIds = [];
  for (const item of resolved) {
    const matching = rows.find(
      (row) =>
        row.unit === order.unit &&
        row.statusEntidade === "ativo" &&
        row.presencialRoundId === roundId &&
        row.configurationSnapshot &&
        key(row.configurationSnapshot) === key(item),
    );
    if (matching) {
      const quantity = addSaleQuantities(
          matching.quantidade,
          item.quantity,
          item.saleUnit,
        ),
        totalCents = saleTotalCents(item.unitCents, quantity, item.saleUnit);
      const updates = {
        quantidade: quantity,
        subtotal: totalCents / 100,
        configurationSnapshot: {
          ...matching.configurationSnapshot!,
          quantity,
          totalCents,
        },
      };
      await ctx.db.patch(matching._id, updates);
      Object.assign(matching, updates);
      itemIds.push(matching._id);
    } else {
      const id = await ctx.db.insert("itensPedido", {
        ...configuredItemFields(order, item),
        presencialRoundId: roundId,
      });
      rows.push((await ctx.db.get(id))!);
      itemIds.push(id);
    }
  }
  return itemIds;
}
export async function configuredOrderTotal(
  ctx: MutationCtx,
  order: Doc<"pedidos">,
) {
  const rows = await ctx.db
    .query("itensPedido")
    .withIndex("by_pedido", (q) => q.eq("pedidoId", order._id))
    .collect();
  if (rows.some((item) => item.unit !== order.unit))
    throw new ConvexError("client_unavailable");
  const total = rows
    .filter((item) => item.statusEntidade === "ativo")
    .reduce((sum, item) => sum + Math.round(item.subtotal * 100), 0);
  if (!Number.isSafeInteger(total)) throw new ConvexError("bag_invalid_price");
  await ctx.db.patch(
    order._id,
    orderTotalsWithDelivery(
      total,
      Math.round((order.desconto ?? 0) * 100),
      storedDeliveryCents(order),
    ),
  );
}
export const add = mutation({
  args: {
    credential: v.string(),
    unit: v.string(),
    requestId: v.string(),
    pedidoId: v.id("pedidos"),
    expectedItems: v.array(
      v.object({ id: v.id("itensPedido"), quantity: v.number() }),
    ),
    items: v.array(bagInputValidator),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args),
      op = await operation(ctx, args, actor, "itens_configurados_adicionados");
    if (op.previous) return op.previous;
    const order = await ctx.db.get(args.pedidoId);
    if (
      !order ||
      order.unit !== args.unit ||
      order.presencialComandaId ||
      !["aberto", "reaberto"].includes(order.status)
    )
      throw new ConvexError("client_unavailable");
    const rows = await ctx.db
      .query("itensPedido")
      .withIndex("by_pedido", (q) => q.eq("pedidoId", order._id))
      .collect();
    if (rows.some((item) => item.unit !== args.unit))
      throw new ConvexError("client_unavailable");
    const state = (items: { id: Id<"itensPedido">; quantity: number }[]) =>
      JSON.stringify([...items].sort((a, b) => a.id.localeCompare(b.id)));
    const active = rows.filter((item) => item.statusEntidade === "ativo");
    if (
      state(
        active.map((item) => ({ id: item._id, quantity: item.quantidade })),
      ) !== state(args.expectedItems)
    )
      throw new ConvexError("mesas_conflict");
    const resolved = await resolveConfiguredItems(ctx, args.items, args.unit, supportsInternalSupplies(order));
    const itemIds = await insertConfiguredItems(ctx, order, resolved);
    await configuredOrderTotal(ctx, order);
    await event(ctx, order, actor, "item_adicionado", {
      itemIds,
      configuration: resolved,
    });
    return op.record(
      { version: active.length + resolved.length },
      args.expectedItems,
      { itemIds },
    );
  },
});
