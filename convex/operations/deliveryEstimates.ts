import { ConvexError, v } from "convex/values";
import {
  query,
  mutation,
  type QueryCtx,
  type MutationCtx,
} from "../_generated/server";
import { requireManagerSession } from "../auth/sessionUtils";
import type { BasketOrder } from "./basketContracts";
import { readOrderHistoryPrelude } from "./orderHistoryPrelude";
import { conferenceForOrder, conferenceReleased } from "./fulfillment";
import { dispatchForOrder } from "./dispatchContracts";
import { currentReceipt } from "../catalog/requests";
import {
  estimateFromFacts,
  cartEstimate,
  estimatePeriod,
  preparationEstimate,
  stageEstimateRules,
  storeMinute,
  validateEstimatePeriods,
  withinPeriod,
} from "./deliveryEstimatesModel";
import { productByKey } from "../catalog/bagResolver";

export async function estimateSettings(
  ctx: QueryCtx | MutationCtx,
  unit: string,
) {
  return ctx.db
    .query("deliveryEstimateSettings")
    .withIndex("by_unit", (q) => q.eq("unit", unit))
    .unique();
}
export const settings = query({
  args: { credential: v.string(), unit: v.string() },
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, args.unit);
    const row = await estimateSettings(ctx, args.unit);
    const [categories, products] = await Promise.all([
      ctx.db.query("categories").filter(q => q.eq(q.field("active"), true)).collect(),
      ctx.db.query("products").filter(q => q.eq(q.field("active"), true)).collect(),
    ]);
    return {
      version: row?.version ?? 0, periods: row?.periods ?? [],
      rules: row?.rules ?? { categories: [], products: [], minutesPerQueuedOrder: 2 },
      categories: categories.map(({ _id, name }) => ({ id: _id, name })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
      products: products.map(({ _id, name }) => ({ id: _id, name })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    };
  },
});
export const save = mutation({
  args: {
    credential: v.string(),
    unit: v.string(),
    expectedVersion: v.number(),
    periods: v.array(estimatePeriod),
    rules: v.optional(stageEstimateRules),
  },
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, args.unit);
    validateEstimatePeriods(args.periods);
    const row = await estimateSettings(ctx, args.unit);
    const rules = args.rules ?? row?.rules;
    if (args.rules) {
      if (!Number.isInteger(args.rules.minutesPerQueuedOrder) || args.rules.minutesPerQueuedOrder < 0 || args.rules.minutesPerQueuedOrder > 30)
        throw new ConvexError("delivery_estimate_invalid");
      for (const overrides of [args.rules.categories, args.rules.products]) {
        if (overrides.length > 300 || new Set(overrides.map(({ id }) => id)).size !== overrides.length)
          throw new ConvexError("delivery_estimate_invalid");
        for (const { id, minutes } of overrides) {
          if (!Number.isInteger(minutes) || minutes < 0 || minutes > 240 || !await ctx.db.get(id))
            throw new ConvexError("delivery_estimate_invalid");
        }
      }
    }
    if ((row?.version ?? 0) !== args.expectedVersion) {
      if (row && JSON.stringify(row.periods) === JSON.stringify(args.periods) && JSON.stringify(row.rules) === JSON.stringify(rules))
        return row.version;
      throw new ConvexError("delivery_estimate_conflict");
    }
    const next = {
      unit: args.unit,
      periods: args.periods,
      ...(rules && { rules }),
      version: (row?.version ?? 0) + 1,
      updatedAt: Date.now(),
      updatedBy: actor._id,
    };
    if (row) await ctx.db.replace(row._id, next);
    else await ctx.db.insert("deliveryEstimateSettings", next);
    return next.version;
  },
});

async function kitchenQueue(ctx: QueryCtx, unit: "matriz", limit: number) {
  const [catalog, legacy, presencial] = await Promise.all([
    ctx.db.query("catalogOperationalOrders").withIndex("by_unit_kitchen", q =>
      q.eq("unit", unit).eq("kitchenActive", true)).filter(q => q.eq(q.field("cancelled"), undefined)).take(limit),
    ctx.db.query("catalogOperationalOrders").withIndex("by_unit_kitchen", q =>
      q.eq("unit", unit).eq("kitchenActive", undefined)).order("desc").take(120),
    ctx.db.query("itensPedido").withIndex("by_presencial_work", q =>
      q.eq("unit", unit).eq("presencialWorkSector", "cozinha").eq("statusProducao", "em_producao")).take(240),
  ]);
  const catalogOrders = new Set(catalog.map(row => row.requestId));
  for (const row of legacy) {
    if (!row.cancelled && row.routes.some(route => route.sector === "cozinha" &&
        row.workItems?.find(item => item.itemKey === route.itemKey)?.state !== "complete"))
      catalogOrders.add(row.requestId);
  }
  const orderIds = [...new Set(presencial.filter(item => item.statusEntidade === "ativo").map(item => item.pedidoId))];
  const nativeOrders = await Promise.all(orderIds.slice(0, 120).map(id => ctx.db.get(id)));
  const nativeCount = nativeOrders.filter(order => order?.unit === unit && order.statusEntidade === "ativo" &&
    order.status !== "cancelado" && !order.adjustmentCancelled).length;
  return Math.min(limit, catalogOrders.size + nativeCount);
}

export async function estimateForCart(ctx: QueryCtx, unit: "matriz", keys: string[], at: number) {
  if (!keys.length || keys.length > 100 || keys.some(key => !key || key.length > 200)) return null;
  const settings = await estimateSettings(ctx, unit);
  const period = settings?.periods.find(row => withinPeriod(storeMinute(at), row));
  if (!settings || !period) return null;
  const products = await Promise.all([...new Set(keys)].map(key => productByKey(ctx, key)));
  const active = products.flatMap(product => product?.active ?
    [{ productId: product._id, categoryId: product.categoryId }] : []);
  if (!active.length) return null;
  const preparation = preparationEstimate(settings.rules, active, period.preparationMinutes);
  const perOrder = settings.rules?.minutesPerQueuedOrder ?? 2;
  const queued = perOrder > 0 ? await kitchenQueue(ctx, unit, Math.ceil(120 / perOrder)) : 0;
  return cartEstimate(period, preparation, queued, perOrder);
}

/** Call only after authorization of the order and its unit. */
export async function estimateForOrder(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  order: BasketOrder,
) {
  const settings = await estimateSettings(ctx, unit);
  if (!settings) return null;
  const row =
    order.kind === "catalog"
      ? await ctx.db.get(order.requestId)
      : await ctx.db.get(order.pedidoId);
  if (!row || row.unit !== unit) return null;
  if (order.kind === "catalog") {
    const request = await ctx.db.get(order.requestId);
    if (
      !request ||
      currentReceipt(request).delivery.fulfillment !== "delivery" ||
      request.cancelled
    )
      return null;
  } else {
    const request = await ctx.db.get(order.pedidoId);
    if (
      !request ||
      request.modalidadeAtendimento !== "delivery" ||
      request.adjustmentCancelled ||
      request.statusEntidade !== "ativo"
    )
      return null;
  }
  const history = await readOrderHistoryPrelude(ctx, unit, order);
  if (!history) return null;
  const receivedAt = history.initial.find((m) => m.icon === "received")?.at;
  if (receivedAt === null || receivedAt === undefined) return null;
  const latest = (icon: "accepted" | "preparing" | "ready") => {
    const times = history.initial
      .filter((m) => m.icon === icon && m.at !== null)
      .map((m) => m.at!);
    return times.length ? Math.max(...times) : null;
  };
  const dispatch = await dispatchForOrder(ctx, unit, order);
  const conference = await conferenceForOrder(ctx, unit, order);
  const period = settings.periods.find(row => withinPeriod(storeMinute(receivedAt), row));
  if (!period) return null;
  let preparation: number | undefined;
  if (settings.rules) {
    const request = order.kind === "catalog" ? await ctx.db.get(order.requestId) : null;
    const items = request ? currentReceipt(request).bag.items : [];
    const productIds = request
      ? [...new Set(items.flatMap(item => item.pizza?.flavors.map(flavor => flavor.id) ?? [item.productId]))]
      : order.kind === "presencial" ? [...new Set((await ctx.db.query("itensPedido")
        .withIndex("by_pedido", q => q.eq("pedidoId", order.pedidoId)).collect())
        .filter(item => item.unit === unit && item.statusEntidade === "ativo").map(item => item.produtoId))] : [];
    const products = await Promise.all(productIds.map(id => ctx.db.get(id)));
    preparation = preparationEstimate(settings.rules, products.map((product, index) => ({
      productId: productIds[index], categoryId: product?.categoryId,
    })), period.preparationMinutes);
  }
  return estimateFromFacts(settings.periods, {
    receivedAt,
    confirmedAt: period.confirmationMinutes !== undefined ? latest("accepted") : undefined,
    startedAt: latest("preparing"),
    readyAt: latest("ready"),
    conferenceStartedAt: conference?.owner?.at ?? null,
    releasedAt: (await conferenceReleased(ctx, unit, order))
      ? (conference?.released?.at ?? null)
      : null,
    departedAt: dispatch?.departed?.at ?? null,
    finished: dispatch?.state === "delivered",
  }, preparation);
}
