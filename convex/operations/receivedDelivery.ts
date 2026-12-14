import { ConvexError, v } from "convex/values";
import { mutation, query, type MutationCtx, type QueryCtx } from "../_generated/server";
import { hasOperationalRole } from "../auth/rolePermissions";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { currentReceipt } from "../catalog/requests";
import { formatSaleQuantity } from "../catalog/saleQuantity";
import { basketOrder, type BasketOrder } from "./basketContracts";
import { dispatchKey } from "./dispatchContracts";
import { receivedProblemReason } from "./receivedDeliveryContracts";
import { attachReasonMedia } from "./reasonMedia";
import { reasonAttachmentIds } from "./reasonMediaContracts";

type Ctx = QueryCtx | MutationCtx;
const access = { credential: v.string(), unit: v.string() };
const scope = { ...access, order: basketOrder };
const operation = { operationId: v.string() };

export async function receivedDeliveryActor(ctx: Ctx, args: { credential: string; unit: string }) {
  const session = await resolveOperatorSession(ctx, args.credential);
  if (args.unit !== "matriz" || !session || !session.units.some(unit => unit === args.unit || unit === "*") ||
      !hasOperationalRole(session.operator, ["gerente", "atendente"], args.unit)) return null;
  return session.operator;
}

export async function receivedDeliveryOrder(ctx: Ctx, unit: string, order: BasketOrder) {
  if (unit !== "matriz") return null;
  if (order.kind === "catalog") {
    const row = await ctx.db.get(order.requestId);
    if (!row || row.unit !== unit || row.acceptedOrderId || row.cancelled || row.status !== "aguardando_atendente") return null;
    const receipt = currentReceipt(row);
    if (receipt.delivery.fulfillment !== "delivery") return null;
    return { number: receipt.protocol, items: receipt.bag.items.map(item => ({
      key: item.itemKey, name: item.name, quantity: item.quantity, saleUnit: item.saleUnit,
    })) };
  }
  const row = await ctx.db.get(order.pedidoId);
  if (!row || row.unit !== unit || row.encomenda || row.adjustmentCancelled || row.statusEntidade !== "ativo" ||
      row.modalidadeAtendimento !== "delivery" || !["aberto", "reaberto"].includes(row.status)) return null;
  const pending = (await ctx.db.query("itensPedido").withIndex("by_pedido", q => q.eq("pedidoId", order.pedidoId)).collect())
    .filter(item => item.unit === unit && item.statusEntidade === "ativo" && item.quantidade > 0);
  if (!pending.length || pending.some(item => item.presencialSentAt !== undefined)) return null;
  return { number: row.numero, items: pending.map(item => ({
    key: item._id as string, name: item.nomeProdutoSnapshot, quantity: item.quantidade, saleUnit: undefined,
  })) };
}

export function receivedProblemRows(ctx: Ctx, unit: string, order: BasketOrder) {
  return ctx.db.query("receivedDeliveryProblems").withIndex("by_order", q =>
    q.eq("unit", unit).eq("orderKey", dispatchKey(order)));
}

export async function hasReceivedDeliveryProblems(ctx: Ctx, unit: string, order: BasketOrder) {
  return (await receivedProblemRows(ctx, unit, order).filter(q => q.neq(q.field("state"), "confirmed")).first()) !== null;
}

async function requireOrder(ctx: MutationCtx, args: { credential: string; unit: string; order: BasketOrder; operationId: string }) {
  const actor = await receivedDeliveryActor(ctx, args);
  if (!actor) throw new ConvexError("client_forbidden");
  const order = await receivedDeliveryOrder(ctx, args.unit, args.order);
  if (!order || !/^[a-f0-9]{64}$/.test(args.operationId)) throw new ConvexError("received_problem_unavailable");
  return { actor, order, fact: { actorId: actor._id, at: Date.now(), operationId: args.operationId } };
}

export const detail = query({
  args: scope,
  handler: async (ctx, args) => {
    const actor = await receivedDeliveryActor(ctx, args);
    if (!actor) return null;
    const order = await receivedDeliveryOrder(ctx, args.unit, args.order);
    if (!order) return null;
    const problems = await receivedProblemRows(ctx, args.unit, args.order)
      .filter(q => q.neq(q.field("state"), "confirmed")).collect();
    return { ...order, problems: problems.map(row => ({
      id: row._id, version: row.version, reason: row.reason, target: row.target, detail: row.detail,
      attachmentIds: row.attachmentIds, state: row.state,
    })) };
  },
});

export const overview = query({
  args: access,
  handler: async (ctx, args) => {
    if (!await receivedDeliveryActor(ctx, args)) return { count: 0, orders: [] };
    const active = await Promise.all((["awaiting", "check", "returned"] as const).map(state =>
      ctx.db.query("receivedDeliveryProblems").withIndex("by_state", q => q.eq("unit", args.unit).eq("state", state)).collect()));
    const byOrder = new Map<string, { order: BasketOrder; count: number; actionable: boolean }>();
    for (const row of active.flat()) {
      const summary = byOrder.get(row.orderKey);
      byOrder.set(row.orderKey, { order: row.order, count: (summary?.count ?? 0) + 1,
        actionable: row.state === "check" || summary?.actionable === true });
    }
    const orders = (await Promise.all(Array.from(byOrder, async ([key, summary]) =>
      await receivedDeliveryOrder(ctx, args.unit, summary.order)
        ? { key, count: summary.count, actionable: summary.actionable } : null))).filter(row => row !== null);
    return { count: orders.reduce((total, row) => total + row.count, 0), orders };
  },
});

export const report = mutation({
  args: { ...scope, ...operation, reason: receivedProblemReason, itemKey: v.optional(v.string()),
    detail: v.string(), attachmentIds: reasonAttachmentIds },
  handler: async (ctx, args) => {
    const { actor, order, fact } = await requireOrder(ctx, args);
    const orderKey = dispatchKey(args.order);
    const previous = await ctx.db.query("receivedDeliveryProblems").withIndex("by_report", q =>
      q.eq("unit", args.unit).eq("orderKey", orderKey).eq("reported.actorId", actor._id).eq("reported.operationId", args.operationId)).unique();
    const detail = args.detail.trim();
    const item = args.itemKey ? order.items.find(item => item.key === args.itemKey) : undefined;
    const attachmentIds = args.attachmentIds ?? [];
    if (previous) {
      if (previous.reason !== args.reason || previous.itemKey !== args.itemKey || previous.detail !== detail ||
          JSON.stringify(previous.attachmentIds) !== JSON.stringify(attachmentIds)) throw new ConvexError("received_problem_conflict");
      return previous._id;
    }
    if (detail.length > 72 || (args.itemKey && !item) || (args.reason === "address" && item))
      throw new ConvexError("received_problem_invalid");
    await attachReasonMedia(ctx, { ids: attachmentIds, actor, unit: args.unit, order: args.order, purpose: "received_problem" });
    return ctx.db.insert("receivedDeliveryProblems", {
      unit: args.unit, order: args.order, orderKey, version: 1, reason: args.reason, itemKey: args.itemKey,
      target: item ? item.name + " · " + formatSaleQuantity(item.quantity, item.saleUnit) : "Pedido inteiro",
      detail, attachmentIds, reported: fact, state: "awaiting",
    });
  },
});

export const change = mutation({
  args: { ...scope, ...operation, action: v.union(v.literal("adjust"), v.literal("return"), v.literal("confirm")),
    selection: v.array(v.object({ id: v.id("receivedDeliveryProblems"), version: v.number() })) },
  handler: async (ctx, args) => {
    const { fact } = await requireOrder(ctx, args);
    const { action, selection } = args;
    if (!selection.length || (action !== "confirm" && selection.length !== 1) ||
        new Set(selection.map(item => item.id)).size !== selection.length)
      throw new ConvexError("received_problem_invalid");
    for (const choice of selection) {
      const row = await ctx.db.get(choice.id);
      if (!row || row.unit !== args.unit || row.orderKey !== dispatchKey(args.order))
        throw new ConvexError("received_problem_unavailable");
      const stamp = action === "confirm" ? row.confirmed : action === "return" ? row.returned : row.adjusted;
      if (stamp?.operationId === args.operationId && stamp.actorId === fact.actorId && row.version === choice.version + 1) continue;
      if (row.version !== choice.version || row.state === "confirmed" ||
          (action === "adjust" ? row.state === "check" : row.state !== "check"))
        throw new ConvexError("received_problem_conflict");
      await ctx.db.patch(row._id, {
        version: row.version + 1,
        ...(action === "confirm" ? { confirmed: fact, state: "confirmed" as const }
          : action === "return" ? { returned: fact, state: "returned" as const } : { adjusted: fact, state: "check" as const }),
      });
    }
    return { count: selection.length };
  },
});
