import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { mutation, query, type QueryCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { requireManagerSession } from "../auth/sessionUtils";
import { findCustomerContext } from "./customerContexts";
import { catalogCustomerUnit } from "./customerContextContracts";
import { getRuralCustomerCondition } from "./deliveryFeeUtils";
import {
  deliveryFulfillment,
  deliveryProjectionValidator,
  deliveryQuoteValidator,
  initialDeliveryRates,
  matchesDeliveryQuote,
  type DeliveryProjection,
  type DeliveryQuote,
} from "./deliveryContracts";

async function rates(ctx: QueryCtx) {
  const saved = await ctx.db
    .query("catalogDeliverySettings")
    .withIndex("by_unit", (q) => q.eq("unit", catalogCustomerUnit))
    .unique();
  return saved
    ? {
        version: saved.version,
        urbanCents: saved.urbanCents,
        ruralCents: saved.ruralCents,
      }
    : initialDeliveryRates;
}
// Only public amounts and version; no operator, reason or customer data.
export const getRates = query({ args: {}, handler: rates });
function assertRequestId(value: string) {
  if (!/^[a-f0-9]{64}$/.test(value))
    throw new ConvexError("delivery_invalid_request");
}
export const saveRates = mutation({
  args: {
    credential: v.string(),
    unit: v.string(),
    requestId: v.string(),
    expectedVersion: v.number(),
    urbanCents: v.number(),
    ruralCents: v.number(),
    reason: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, args.unit);
    if (args.unit !== catalogCustomerUnit)
      throw new ConvexError("delivery_forbidden");
    assertRequestId(args.requestId);
    const reason = args.reason.trim();
    if (!reason || reason.length > 300)
      throw new ConvexError("delivery_reason_required");
    if (
      ![args.urbanCents, args.ruralCents].every(
        (n) => Number.isSafeInteger(n) && n >= 0,
      ) ||
      !Number.isSafeInteger(args.expectedVersion)
    )
      throw new ConvexError("delivery_invalid_amount");
    const fingerprint = JSON.stringify([
      args.expectedVersion,
      args.urbanCents,
      args.ruralCents,
      reason,
    ]);
    const previous = await ctx.db
      .query("catalogDeliverySettingsEvents")
      .withIndex("by_request", (q) =>
        q.eq("actorId", actor.operatorId).eq("requestId", args.requestId),
      )
      .unique();
    if (previous) {
      if (previous.fingerprint !== fingerprint)
        throw new ConvexError("delivery_invalid_request");
      return previous.after;
    }
    const before = await rates(ctx);
    if (before.version !== args.expectedVersion)
      throw new ConvexError("delivery_settings_conflict");
    const after = {
      version: before.version + 1,
      urbanCents: args.urbanCents,
      ruralCents: args.ruralCents,
    };
    const timestamp = Date.now();
    const saved = await ctx.db
      .query("catalogDeliverySettings")
      .withIndex("by_unit", (q) => q.eq("unit", catalogCustomerUnit))
      .unique();
    if (saved)
      await ctx.db.patch(saved._id, { ...after, updatedAt: timestamp });
    else
      await ctx.db.insert("catalogDeliverySettings", {
        ...after,
        unit: catalogCustomerUnit,
        updatedAt: timestamp,
      });
    await ctx.db.insert("catalogDeliverySettingsEvents", {
      unit: catalogCustomerUnit,
      actorId: actor.operatorId,
      actorName: actor.name,
      requestId: args.requestId,
      fingerprint,
      reason,
      timestamp,
      before,
      after,
    });
    return after;
  },
});
export const history = query({
  args: {
    credential: v.string(),
    unit: v.string(),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, args.unit);
    if (args.unit !== catalogCustomerUnit)
      throw new ConvexError("delivery_forbidden");
    const result = await ctx.db
      .query("catalogDeliverySettingsEvents")
      .withIndex("by_unit_time", (q) => q.eq("unit", catalogCustomerUnit))
      .order("desc")
      .paginate(args.paginationOpts);
    return {
      ...result,
      page: result.page.map(
        ({ actorId, actorName, timestamp, reason, before, after }) => ({
          actorId,
          actorName,
          timestamp,
          reason,
          before,
          after,
        }),
      ),
    };
  },
});
async function project(
  ctx: QueryCtx,
  context: Doc<"catalogCustomerContexts">,
  fulfillment: "delivery" | "pickup",
  addressId: string | null,
): Promise<DeliveryProjection> {
  const configured = await rates(ctx);
  const destination =
    fulfillment === "delivery"
      ? context.addresses.find((a) => a.id === addressId)
      : null;
  if (
    fulfillment === "delivery" &&
    (!destination || addressId !== context.selectedAddressId)
  )
    throw new ConvexError("invalid_customer_data");
  const rural = getRuralCustomerCondition(
    context.ruralCustomer,
    context.addresses,
    context.ruralOverride,
  );
  return {
    unit: catalogCustomerUnit,
    contextVersion: context.version,
    ratesVersion: configured.version,
    fulfillment,
    destination: destination ?? null,
    rule: fulfillment === "pickup" ? "pickup" : rural ? "rural" : "urban",
    ruleSource:
      fulfillment === "pickup"
        ? "pickup"
        : context.ruralOverride !== undefined
          ? "manager"
          : "customer_condition",
    amountCents:
      fulfillment === "pickup"
        ? 0
        : rural
          ? configured.ruralCents
          : configured.urbanCents,
  };
}
export const preview = query({
  args: {
    credential: v.string(),
    fulfillment: deliveryFulfillment,
    addressId: v.union(v.string(), v.null()),
  },
  returns: v.union(deliveryProjectionValidator, v.null()),
  handler: async (ctx, args) => {
    const context = await findCustomerContext(ctx, args.credential);
    if (!context || context.revokedAt !== undefined) return null;
    // A saved selection may change in another tab. Return null, never another destination.
    if (
      args.fulfillment === "delivery" &&
      context.selectedAddressId !== args.addressId
    )
      return null;
    return project(ctx, context, args.fulfillment, args.addressId);
  },
});
function publicQuote(row: Doc<"catalogDeliveryQuotes">): DeliveryQuote {
  return {
    unit: row.unit,
    contextVersion: row.contextVersion,
    ratesVersion: row.ratesVersion,
    fulfillment: row.fulfillment,
    destination: row.destination,
    rule: row.rule,
    ruleSource: row.ruleSource,
    amountCents: row.amountCents,
    quoteId: row._id,
    issuedAt: row.issuedAt,
    confirmedAt: row.confirmedAt ?? null,
  };
}
export const quote = mutation({
  args: {
    credential: v.string(),
    requestId: v.string(),
    expectedContextVersion: v.number(),
    fulfillment: deliveryFulfillment,
    addressId: v.union(v.string(), v.null()),
    confirm: v.boolean(),
    expectedRatesVersion: v.number(),
    expectedAmountCents: v.number(),
  },
  returns: deliveryQuoteValidator,
  handler: async (ctx, args) => {
    assertRequestId(args.requestId);
    const context = await findCustomerContext(ctx, args.credential);
    if (!context || context.revokedAt !== undefined)
      throw new ConvexError("customer_context_unavailable");
    const fingerprint = JSON.stringify([
      args.expectedContextVersion,
      args.fulfillment,
      args.addressId,
      args.confirm,
      args.expectedRatesVersion,
      args.expectedAmountCents,
    ]);
    const previous = await ctx.db
      .query("catalogDeliveryQuotes")
      .withIndex("by_request", (q) =>
        q.eq("contextId", context._id).eq("requestId", args.requestId),
      )
      .unique();
    if (previous) {
      if (previous.fingerprint !== fingerprint)
        throw new ConvexError("delivery_invalid_request");
      return publicQuote(previous);
    }
    if (context.version !== args.expectedContextVersion)
      throw new ConvexError("customer_context_conflict");
    const current = await project(
      ctx,
      context,
      args.fulfillment,
      args.addressId,
    );
    const issuedAt = Date.now();
    const confirmed =
      args.confirm &&
      args.expectedRatesVersion === current.ratesVersion &&
      args.expectedAmountCents === current.amountCents;
    const id = await ctx.db.insert("catalogDeliveryQuotes", {
      ...current,
      contextId: context._id,
      requestId: args.requestId,
      fingerprint,
      issuedAt,
      ...(confirmed ? { confirmedAt: issuedAt } : {}),
    });
    const row = await ctx.db.get(id);
    if (!row) throw new ConvexError("customer_context_unavailable");
    return publicQuote(row);
  },
});
// To be reused inside the future submission transaction (5.5). It never changes old snapshots.
export async function requireConfirmedDeliveryQuote(
  ctx: QueryCtx,
  credential: string,
  quoteId: Id<"catalogDeliveryQuotes">,
) {
  const context = await findCustomerContext(ctx, credential);
  const saved = await ctx.db.get(quoteId);
  if (
    !context ||
    context.revokedAt !== undefined ||
    !saved ||
    saved.contextId !== context._id ||
    saved.contextVersion !== context.version ||
    saved.confirmedAt === undefined
  )
    throw new ConvexError("delivery_review_required");
  const current = await project(
    ctx,
    context,
    saved.fulfillment,
    saved.destination?.id ?? null,
  );
  if (!matchesDeliveryQuote(saved, current))
    throw new ConvexError("delivery_review_required");
  return publicQuote(saved);
}
