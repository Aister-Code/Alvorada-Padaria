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
  estimatePeriod,
  validateEstimatePeriods,
} from "./deliveryEstimatesModel";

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
    return { version: row?.version ?? 0, periods: row?.periods ?? [] };
  },
});
export const save = mutation({
  args: {
    credential: v.string(),
    unit: v.string(),
    expectedVersion: v.number(),
    periods: v.array(estimatePeriod),
  },
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, args.unit);
    validateEstimatePeriods(args.periods);
    const row = await estimateSettings(ctx, args.unit);
    if ((row?.version ?? 0) !== args.expectedVersion) {
      if (row && JSON.stringify(row.periods) === JSON.stringify(args.periods))
        return row.version;
      throw new ConvexError("delivery_estimate_conflict");
    }
    const next = {
      unit: args.unit,
      periods: args.periods,
      version: (row?.version ?? 0) + 1,
      updatedAt: Date.now(),
      updatedBy: actor._id,
    };
    if (row) await ctx.db.replace(row._id, next);
    else await ctx.db.insert("deliveryEstimateSettings", next);
    return next.version;
  },
});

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
  const latest = (icon: "preparing" | "ready") => {
    const times = history.initial
      .filter((m) => m.icon === icon && m.at !== null)
      .map((m) => m.at!);
    return times.length ? Math.max(...times) : null;
  };
  const dispatch = await dispatchForOrder(ctx, unit, order);
  const conference = await conferenceForOrder(ctx, unit, order);
  return estimateFromFacts(settings.periods, {
    receivedAt,
    startedAt: latest("preparing"),
    readyAt: latest("ready"),
    conferenceStartedAt: conference?.owner?.at ?? null,
    releasedAt: (await conferenceReleased(ctx, unit, order))
      ? (conference?.released?.at ?? null)
      : null,
    departedAt: dispatch?.departed?.at ?? null,
    finished: dispatch?.state === "delivered",
  });
}
