import { ConvexError, v } from "convex/values";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { authorize } from "./presencialUtils";

export const legacyScope = { credential: v.string(), unit: v.string() };
export type LegacyScope = { credential: string; unit: string };
type Ctx = QueryCtx | MutationCtx;

// Compatibility IDs can only confirm the session actor, never choose one.
export async function authorizeLegacy(
  ctx: Ctx,
  scope: LegacyScope,
  claimedActor?: Id<"operators">,
  manager = false,
) {
  const actor = await authorize(ctx, scope, manager);
  if (claimedActor !== undefined && claimedActor !== actor._id)
    throw new ConvexError("client_forbidden");
  return actor;
}

export async function scopedLegacyOrder(
  ctx: Ctx,
  unit: string,
  id: Id<"pedidos">,
) {
  const order = await ctx.db.get(id);
  if (!order)
    throw new ConvexError({
      message: "Pedido não encontrado",
      code: "NOT_FOUND",
    });
  if (order.unit !== unit) throw new ConvexError("client_forbidden");
  return order;
}

export async function scopedLegacyItem(
  ctx: Ctx,
  unit: string,
  id: Id<"itensPedido">,
) {
  const item = await ctx.db.get(id);
  if (!item)
    throw new ConvexError({
      message: "Item não encontrado",
      code: "NOT_FOUND",
    });
  if (item.unit !== unit) throw new ConvexError("client_forbidden");
  return scopedLegacyOrder(ctx, unit, item.pedidoId);
}

// Modern workflows retain their own authorization, facts and version checks.
export async function assertLegacyWorkflow(
  ctx: Ctx,
  order: Doc<"pedidos">,
  allowSent = false,
) {
  if (order.presencialComandaId) throw new ConvexError("mesas_registered");
  if (order.adjustmentCancelled)
    throw new ConvexError("change_authorization_required");
  const orderKey = `presencial:${order._id}`;
  for (const table of [
    "orderDispatches",
    "orderFinancialRecords",
    "orderBasketControls",
    "orderConferences",
  ] as const) {
    const control = await ctx.db
      .query(table)
      .withIndex("by_order", (q) =>
        q.eq("unit", order.unit).eq("orderKey", orderKey),
      )
      .unique();
    if (control) throw new ConvexError("change_authorization_required");
  }
  const items = await ctx.db
    .query("itensPedido")
    .withIndex("by_pedido", (q) => q.eq("pedidoId", order._id))
    .collect();
  if (items.some((item) => item.unit !== order.unit))
    throw new ConvexError("client_forbidden");
  if (!allowSent) {
    if (
      items.some(
        (item) =>
          item.statusEntidade === "ativo" &&
          item.presencialSentAt !== undefined,
      )
    )
      throw new ConvexError("mesas_registered");
  }
}

export function legacyOrderSummary(order: Doc<"pedidos">) {
  return {
    _id: order._id,
    numero: order.numero,
    unit: order.unit,
    status: order.status,
    modalidadeAtendimento: order.modalidadeAtendimento,
    canalOrigem: order.canalOrigem,
    dataAbertura: order.dataAbertura,
    totalBruto: order.totalBruto,
    totalLiquido: order.totalLiquido,
  };
}
