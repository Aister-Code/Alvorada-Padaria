import { v, type Infer } from "convex/values";
import type { Doc } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { BasketOrder } from "./basketContracts";
import { dispatchKey } from "./dispatchContracts";

export const queueNoticeToken = v.object({
  key: v.string(),
  revision: v.string(),
});
export type QueueNoticeToken = Infer<typeof queueNoticeToken>;
type Ctx = QueryCtx | MutationCtx;

// Reading an exact revision cannot acknowledge an update that arrives later.
export async function noticeToken(
  key: string,
  facts: unknown,
): Promise<QueueNoticeToken> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(facts)),
  );
  return {
    key,
    revision: Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join(""),
  };
}

export async function orderNoticeToken(
  ctx: Ctx,
  unit: string,
  order: BasketOrder,
): Promise<QueueNoticeToken> {
  const key = dispatchKey(order);
  const conferenceKey =
    order.kind === "catalog" ? key : `presencial:${order.pedidoId}`;
  const source =
    order.kind === "catalog"
      ? await ctx.db.get(order.requestId)
      : await ctx.db.get(order.pedidoId);
  const accepted =
    order.kind === "catalog" &&
    source &&
    "acceptedOrderId" in source &&
    source.acceptedOrderId
      ? await ctx.db.get(source.acceptedOrderId)
      : null;
  const dispatch = await ctx.db
    .query("orderDispatches")
    .withIndex("by_order", (q) => q.eq("unit", unit).eq("orderKey", key))
    .unique();
  const finance = await ctx.db
    .query("orderFinancialRecords")
    .withIndex("by_order", (q) => q.eq("unit", unit).eq("orderKey", key))
    .unique();
  const conference = await ctx.db
    .query("orderConferences")
    .withIndex("by_order", (q) =>
      q.eq("unit", unit).eq("orderKey", conferenceKey),
    )
    .unique();
  const lastEvent =
    order.kind === "presencial"
      ? await ctx.db
          .query("eventosPedido")
          .withIndex("by_pedido", (q) => q.eq("pedidoId", order.pedidoId))
          .order("desc")
          .first()
      : null;
  return noticeToken(`order:${key}`, {
    source,
    accepted,
    dispatch,
    finance,
    conference,
    basket: null, // Keep existing no-basket revision tokens stable, without reading archives.
    lastEvent,
  });
}

export function catalogWorkNoticeToken(
  order: Doc<"catalogOperationalOrders">,
  sector: "cozinha" | "atendimento",
) {
  const keys = order.routes
    .filter((route) => route.sector === sector)
    .map((route) => route.itemKey);
  return noticeToken(`preparation:${order._id}:${sector}`, {
    acceptedAt: order.acceptedAt,
    cancelled: order.cancelled,
    receipt: order.receipt,
    routes: order.routes.filter((route) => route.sector === sector),
    workItems: order.workItems?.filter((item) => keys.includes(item.itemKey)),
  });
}

export function presencialWorkNoticeToken(item: Doc<"itensPedido">) {
  return noticeToken(`item:${item._id}`, item);
}
