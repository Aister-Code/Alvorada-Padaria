import { enqueueConference } from "../operations/fulfillment";
import { startPaperCatalogWork } from "../operations/paperPreparationModel";
import { printProductionOnSend } from "../operations/productionPrints";
import { dispatchKey } from "../operations/dispatchContracts";
import { hasReceivedDeliveryProblems } from "../operations/receivedDelivery";
import { productionStationFor } from "../production/contracts";
import { hasOperationalRole } from "../auth/rolePermissions";
import { ConvexError, v } from "convex/values";
import { mutation, type QueryCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { resolveBag } from "./bagResolver";
import { receipt, currentReceipt } from "./requests";
import {
  acceptanceResultValidator,
  type AttendanceReview,
  type CatalogAcceptanceResult,
  productionSectorFor,
} from "./attendanceContracts";

function acceptance(
  row: Doc<"catalogOperationalOrders">,
): CatalogAcceptanceResult {
  return {
    orderId: row._id,
    version: row.version,
    sourceVersion: row.sourceVersion,
    state: row.state,
    acceptedAt: row.acceptedAt,
    acceptedBy: row.acceptedBy,
    routes: row.routes,
  };
}
// Canonical categories/subcategory, never product-name guesses or browser routes.
async function routesFor(ctx: QueryCtx, row: Doc<"catalogOrderRequests">) {
  const routes: AttendanceReview["routes"] = [];
  for (const item of currentReceipt(row).bag.items) {
    const product = await ctx.db.get(item.productId);
    const category = await ctx.db.get(item.categoryId);
    if (!product || !category || product.categoryId !== category._id)
      return null;
    const sector = productionSectorFor(product, category);
    if (!sector) return null;
    routes.push({
      itemKey: item.itemKey,
      name: item.name,
      quantity: item.quantity,
      sector,
      ...(productionStationFor(product, category)
        ? { station: productionStationFor(product, category)! }
        : {}),
    });
  }
  return routes;
}

export async function getAttendanceReview(
  ctx: QueryCtx,
  row: Doc<"catalogOrderRequests">,
): Promise<AttendanceReview> {
  const existing = await ctx.db
    .query("catalogOperationalOrders")
    .withIndex("by_request", (q) => q.eq("requestId", row._id))
    .unique();
  const version = row.attendanceVersion ?? 1;
  if (row.cancelled && !existing)
    return { version, canAccept: false, routes: [], accepted: null };
  if (existing) {
    if (
      existing.unit !== row.unit ||
      row.acceptedOrderId !== existing._id ||
      row.attendanceState !== "aceito"
    )
      throw new ConvexError("attendance_inconsistent_link");
    return {
      version,
      canAccept: false,
      routes: existing.routes,
      accepted: acceptance(existing),
    };
  }
  if (row.acceptedOrderId || row.attendanceState)
    throw new ConvexError("attendance_inconsistent_link");
  if (currentReceipt(row).delivery.fulfillment === "delivery") {
    const pendingChange = await ctx.db.query("orderChanges")
      .withIndex("by_order", (q) => q.eq("unit", row.unit)
        .eq("orderKey", dispatchKey({ kind: "catalog", requestId: row._id })))
      .filter((q) => q.and(q.eq(q.field("state"), "pending"),
        q.eq(q.field("input.deliveryRevision.customerConfirmed"), true)))
      .first();
    if (pendingChange) return { version, canAccept: false, routes: [], accepted: null };
  }
  const quote = await ctx.db.get(row.bagQuoteId);
  if (
    !quote ||
    quote.contextId !== row.contextId ||
    quote.confirmedAt === undefined
  )
    return { version, canAccept: false, routes: [], accepted: null };
  if (row.adjusted) {
    const routes = await routesFor(ctx, row);
    const available = await Promise.all(
      currentReceipt(row).bag.items.map(async (item) => {
        const product = await ctx.db.get(item.productId),
          category = await ctx.db.get(item.categoryId);
        return Boolean(product?.active && category?.active);
      }),
    );
    return {
      version,
      canAccept: Boolean(routes?.length) && available.every(Boolean),
      routes: routes ?? [],
      accepted: null,
    };
  }
  // Reuse immutable submission inputs/version, including after Sair or contact/rate edits.
  const current = await resolveBag(ctx, quote.inputs, row.contextVersion);
  const routes = await routesFor(ctx, row);
  return {
    version,
    canAccept:
      routes !== null &&
      current.issues.length === 0 &&
      current.conditionsHash === row.bag.conditionsHash,
    routes: routes ?? [],
    accepted: null,
  };
}

export const accept = mutation({
  args: {
    credential: v.string(),
    unit: v.literal("matriz"),
    mode: v.literal("atendimento"),
    requestId: v.id("catalogOrderRequests"),
    expectedVersion: v.number(),
  },
  returns: acceptanceResultValidator,
  handler: async (ctx, args) => {
    const resolved = await resolveOperatorSession(ctx, args.credential);
    if (!resolved) throw new ConvexError("client_unauthenticated");
    const { operator, units } = resolved;
    const role = operator.role;
    if (
      !hasOperationalRole(operator, ["atendente", "gerente"] as const) ||
      (!units.includes("matriz") && !units.includes("*"))
    )
      throw new ConvexError("client_forbidden");
    if (!Number.isSafeInteger(args.expectedVersion) || args.expectedVersion < 1)
      throw new ConvexError("attendance_review_required");
    const row = await ctx.db.get(args.requestId);
    if (!row || row.unit !== args.unit)
      throw new ConvexError("attendance_unavailable");
    if (row.cancelled) throw new ConvexError("attendance_review_required");
    const review = await getAttendanceReview(ctx, row);
    // Retry/double operator returns the committed result before changed catalog conditions.
    if (review.accepted) {
      if (args.expectedVersion !== review.accepted.sourceVersion)
        throw new ConvexError("attendance_review_required");
      return review.accepted;
    }
    if (currentReceipt(row).delivery.fulfillment === "delivery" &&
        await hasReceivedDeliveryProblems(ctx, args.unit, { kind: "catalog", requestId: row._id }))
      throw new ConvexError("received_delivery_pending");
    if (
      review.version !== args.expectedVersion ||
      !review.canAccept ||
      !Number.isSafeInteger(review.version + 1)
    )
      throw new ConvexError("attendance_review_required");
    const acceptedAt = Date.now();
    const acceptedBy: CatalogAcceptanceResult["acceptedBy"] = {
      operatorId: operator._id,
      name: operator.name,
      role,
    };
    const orderId = await ctx.db.insert("catalogOperationalOrders", {
      requestId: row._id,
      unit: "matriz",
      mode: "atendimento",
      version: 1,
      sourceVersion: review.version,
      state: "aceito",
      receipt: currentReceipt(row),
      ...(row.adjusted ? { originalReceipt: receipt(row) } : {}),
      routes: review.routes,
      acceptedAt,
      acceptedBy,
      workVersion: 0,
      workItems: review.routes.map((route) => ({
        itemKey: route.itemKey,
        state: "pending" as const,
        version: 0,
      })),
      kitchenActive: review.routes.some((route) => route.sector === "cozinha"),
      conferenceRequired: true,
      separationActive: review.routes.some(
        (route) => route.sector === "atendimento",
      ),
    });
    await ctx.db.patch(row._id, {
      acceptedOrderId: orderId,
      attendanceState: "aceito",
      attendanceVersion: review.version + 1,
    });
    await ctx.db.insert("catalogOperationalOrderEvents", {
      orderId,
      requestId: row._id,
      unit: "matriz",
      mode: "atendimento",
      actor: acceptedBy,
      kind: "order_accepted",
      version: 1,
      sourceVersion: review.version,
      previousState: "aguardando_atendente",
      nextState: "aceito",
      routes: review.routes,
      timestamp: acceptedAt,
    });
    const saved = await ctx.db.get(orderId);
    if (!saved) throw new ConvexError("attendance_unavailable");
    await startPaperCatalogWork(ctx, saved, operator);
    await enqueueConference(
      ctx,
      args.unit,
      { kind: "catalog", requestId: row._id },
      operator,
    );
    await printProductionOnSend(
      ctx,
      args.unit,
      { kind: "catalog", requestId: row._id },
      operator,
    );
    return acceptance(saved);
  },
});
