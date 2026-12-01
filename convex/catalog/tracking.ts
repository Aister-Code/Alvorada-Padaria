import { readQueuePage } from "../operations/filteredQueuePage";
import { estimateForOrder } from "../operations/deliveryEstimates";
import { deliveryEstimate } from "../operations/deliveryEstimatesModel";
import {
  conferenceForOrder,
  conferenceReleased,
} from "../operations/fulfillment";
import { conferenceActionNames } from "../operations/fulfillmentContracts";
import {
  orderNoticeToken,
  queueNoticeToken,
} from "../operations/queueNoticeModel";
import { hasOperationalRole } from "../auth/rolePermissions";
import { ConvexError, v, type Infer } from "convex/values";
import {
  paginationOptsValidator,
  paginationResultValidator,
  type PaginationOptions,
} from "convex/server";
import { query, internalQuery, type QueryCtx } from "../_generated/server";
import {
  operationalCardProjection,
  orderMatchesSearch,
} from "../operations/orderCardHelpers";
import {
  orderCardSummary,
  compactAcceptance,
} from "../operations/orderCardContracts";
import { filteredQueuePage } from "../operations/filteredQueuePage";
import {
  makeFunctionReference,
  type FunctionArgs,
  type FunctionReturnType,
} from "convex/server";
import type { Doc, Id } from "../_generated/dataModel";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { findCustomerContext } from "./customerContexts";
import { receipt, currentReceipt } from "./requests";
import { requestReceiptValidator } from "./requestContracts";
import { attendanceReviewValidator } from "./attendanceContracts";
import { financialRecord } from "../operations/financeHelpers";
import { financeState, netReceived } from "../operations/financeContracts";
import { readServiceJourney, serviceStage } from "../operations/serviceJourney";
import { pdvDeliveryStage } from "../venda/presencialClassification";
import { getAttendanceReview } from "./attendanceOrders";
import { publicPreparationStage } from "./preparationContracts";
import {
  dispatchForOrder,
  dispatchKey,
  dispatchState,
} from "../operations/dispatchContracts";
import type { BasketOrder } from "../operations/basketContracts";
import { orderedDispatchRow } from "../operations/dispatch";
import { orderedQueuePage, pdvArrival, queueKey, queueOrder, type QueueKey } from "../operations/orderQueueOrdering";
import {
  operationalProgress,
  latestOrderUpdate,
  sectorProgressValidator,
  workStateValidator,
  orderUpdateValidator,
  type OrderUpdate,
} from "./trackingProgress";

const summaryValidator = v.object({
  requestId: v.id("catalogOrderRequests"),
  protocol: v.string(),
  submittedAt: v.number(),
  fulfillment: v.union(v.literal("delivery"), v.literal("pickup")),
  totalCents: v.number(),
  quantity: v.number(),
  stage: publicPreparationStage,
});
const eventValidator = v.object({
  kind: publicPreparationStage,
  version: v.number(),
  timestamp: v.number(),
});
const operatorSummaryValidator = v.object({
  ...summaryValidator.fields,
  noticeToken: queueNoticeToken,
  contactName: v.string(),
  internalStatus: v.literal("aguardando_atendente"),
  sectors: v.array(sectorProgressValidator),
  workState: workStateValidator,
  cardSummary: v.optional(orderCardSummary),
  acceptance: v.optional(compactAcceptance),
});
const operatorArgs = {
  credential: v.string(),
  unit: v.literal("matriz"),
  mode: v.literal("atendimento"),
};

function validatePage(options: PaginationOptions) {
  if (
    !Number.isSafeInteger(options.numItems) ||
    options.numItems < 1 ||
    options.numItems > 100
  )
    throw new ConvexError("tracking_invalid_pagination");
}
async function customer(ctx: QueryCtx, credential: string) {
  const context = await findCustomerContext(ctx, credential);
  return context?.revokedAt === undefined && context?.unit === "matriz"
    ? context
    : null;
}
async function authorizeAttendance(ctx: QueryCtx, credential: string) {
  const session = await resolveOperatorSession(ctx, credential);
  if (!session) throw new ConvexError("client_unauthenticated");
  if (
    !hasOperationalRole(session.operator, ["atendente", "gerente"]) ||
    (!session.units.includes("matriz") && !session.units.includes("*"))
  )
    throw new ConvexError("client_forbidden");
}
async function summary(ctx: QueryCtx, row: Doc<"catalogOrderRequests">) {
  const dispatch = await dispatchForOrder(ctx, row.unit, {
    kind: "catalog",
    requestId: row._id,
  });
  const order = row.acceptedOrderId
    ? await ctx.db.get(row.acceptedOrderId)
    : null;
  if (
    (row.acceptedOrderId && !order) ||
    (order && (order.requestId !== row._id || order.unit !== row.unit))
  )
    throw new ConvexError("attendance_inconsistent_link");
  const conference = await conferenceForOrder(ctx, row.unit, {
    kind: "catalog",
    requestId: row._id,
  });
  const released = order?.conferenceRequired
    ? await conferenceReleased(ctx, row.unit, {
        kind: "catalog",
        requestId: row._id,
      })
    : true;
  return {
    requestId: row._id,
    protocol: receipt(row).protocol,
    submittedAt: row.submittedAt,
    fulfillment: currentReceipt(row).delivery.fulfillment,
    totalCents: currentReceipt(row).totalCents,
    quantity: currentReceipt(row).bag.items.reduce(
      (sum, item) => sum + item.quantity,
      0,
    ),
    stage: row.cancelled
      ? ("cancelled" as const)
      : conference?.state === "picked_up" && released
        ? ("picked_up" as const)
        : currentReceipt(row).delivery.fulfillment === "delivery" &&
            (dispatch?.state === "en_route" || dispatch?.state === "delivered")
          ? dispatch.state
          : order?.preparationReadyAt !== undefined && released
            ? currentReceipt(row).delivery.fulfillment === "pickup"
              ? ("pickup_ready" as const)
              : ("ready" as const)
            : order?.conferenceRequired &&
                order.preparationReadyAt !== undefined
              ? ("separating" as const)
              : order?.preparationStartedAt !== undefined
                ? ("preparing" as const)
                : order?.conferenceRequired
                  ? ("accepted" as const)
                  : publicStage(row.status),
  };
}
function unexpectedState(value: never): never {
  throw new Error(`Unsupported tracking state: ${String(value)}`);
}
function publicStage(status: Doc<"catalogOrderRequests">["status"]) {
  switch (status) {
    case "aguardando_atendente":
      return "submitted" as const;
    default:
      return unexpectedState(status);
  }
}
function publicEvent(event: Doc<"catalogOrderRequestEvents">) {
  switch (event.kind) {
    case "request_submitted":
      return {
        kind: "submitted" as const,
        version: event.version,
        timestamp: event.timestamp,
      };
    case "preparation_started":
    case "preparation_ready":
    case "delivery_departed":
    case "delivery_delivered":
      return {
        kind: event.nextStatus,
        version: event.version,
        timestamp: event.timestamp,
      };
    default:
      return unexpectedState(event);
  }
}
async function events(
  ctx: QueryCtx,
  requestId: Id<"catalogOrderRequests">,
  options: PaginationOptions,
) {
  validatePage(options);
  const result = await ctx.db
    .query("catalogOrderRequestEvents")
    .withIndex("by_request_version", (q) => q.eq("requestId", requestId))
    .order("asc")
    .paginate(options);
  const publicConferenceEvents: {
    kind: "accepted" | "separating" | "ready" | "pickup_ready" | "picked_up";
    version: number;
    timestamp: number;
  }[] = [];
  if (result.isDone) {
    const request = await ctx.db.get(requestId);
    const order = request?.acceptedOrderId
      ? await ctx.db.get(request.acceptedOrderId)
      : null;
    if (request && order?.conferenceRequired) {
      publicConferenceEvents.push({
        kind: "accepted",
        version: 1,
        timestamp: order.acceptedAt,
      });
      const conferenceEvents = await ctx.db
        .query("orderConferenceEvents")
        .withIndex("by_order", (q) =>
          q.eq("unit", request.unit).eq("orderKey", "catalog:" + request._id),
        )
        .collect();
      for (const e of conferenceEvents) {
        if (e.action === "claim")
          publicConferenceEvents.push({
            kind: "separating",
            version: e.version,
            timestamp: e.fact.at,
          });
        if (e.action === "release")
          publicConferenceEvents.push({
            kind:
              currentReceipt(request).delivery.fulfillment === "pickup"
                ? "pickup_ready"
                : "ready",
            version: e.version,
            timestamp: e.fact.at,
          });
        if (e.action === "service")
          publicConferenceEvents.push({
            kind: "picked_up",
            version: e.version,
            timestamp: e.fact.at,
          });
      }
    }
  }
  return {
    ...result,
    // Internal states, actor/context identities and technical IDs stay private.
    page: [
      ...result.page.map(publicEvent),
      ...publicConferenceEvents,
      ...(result.isDone
        ? (
            await ctx.db
              .query("orderChanges")
              .withIndex("by_order", (q) =>
                q.eq("unit", "matriz").eq("orderKey", `catalog:${requestId}`),
              )
              .collect()
          )
            .filter((c) => c.state === "approved" && c.decided)
            .map((c) => ({
              kind: c.cancelAll ? ("cancelled" as const) : ("changed" as const),
              version: c.version,
              timestamp: c.decided!.at,
            }))
        : []),
    ].sort((a, b) => a.timestamp - b.timestamp),
  };
}

export const customerHistory = query({
  args: { credential: v.string(), paginationOpts: paginationOptsValidator },
  returns: v.union(paginationResultValidator(summaryValidator), v.null()),
  handler: async (ctx, args) => {
    const context = await customer(ctx, args.credential);
    if (!context) return null;
    validatePage(args.paginationOpts);
    const result = await ctx.db
      .query("catalogOrderRequests")
      .withIndex("by_context_time", (q) => q.eq("contextId", context._id))
      .order("desc")
      .paginate(args.paginationOpts);
    return {
      ...result,
      page: await Promise.all(result.page.map((row) => summary(ctx, row))),
    };
  },
});

export const customerEvents = query({
  args: {
    credential: v.string(),
    requestId: v.id("catalogOrderRequests"),
    paginationOpts: paginationOptsValidator,
  },
  returns: v.union(paginationResultValidator(eventValidator), v.null()),
  handler: async (ctx, args) => {
    const context = await customer(ctx, args.credential);
    if (!context) return null;
    const row = await ctx.db.get(args.requestId);
    if (!row || row.contextId !== context._id || row.unit !== "matriz")
      return null;
    return events(ctx, row._id, args.paginationOpts);
  },
});

// DEC-320: compact public projection of recorded milestones. No operational
// actors, item routing details or elapsed-time assumptions leave this query.
const progressValidator = v.union(
  v.object({
    estimate: v.optional(v.union(deliveryEstimate, v.null())),
    stage: publicPreparationStage,
    cancelledAt: v.union(v.number(), v.null()),
    steps: v.array(
      v.object({
        kind: publicPreparationStage,
        startedAt: v.union(v.number(), v.null()),
        completedAt: v.union(v.number(), v.null()),
      }),
    ),
  }),
  v.null(),
);
export async function projectCustomerProgress(
  ctx: QueryCtx,
  row: Doc<"catalogOrderRequests">,
) {
  const current = await summary(ctx, row);
  const order = row.acceptedOrderId
    ? await ctx.db.get(row.acceptedOrderId)
    : null;
  const ref = { kind: "catalog" as const, requestId: row._id };
  const conference = await conferenceForOrder(ctx, row.unit, ref);
  const released = order?.conferenceRequired
    ? await conferenceReleased(ctx, row.unit, ref)
    : true;
  const dispatch = await dispatchForOrder(ctx, row.unit, ref);
  const hasKitchen =
    !order || order.routes.some((route) => route.sector === "cozinha");
  const stage =
    !hasKitchen && current.stage === "preparing"
      ? ("separating" as const)
      : current.stage;
  const preparedAt = order?.preparationReadyAt ?? null;
  // A later cancellation stops future progress, but recorded past releases
  // remain facts. A refreshed/invalid release on an active order stays pending.
  const conferenceCompletedAt =
    released || row.cancelled ? (conference?.released?.at ?? null) : null;
  const releasedAt = order?.conferenceRequired
    ? conferenceCompletedAt
    : preparedAt;
  const readyAt =
    preparedAt !== null && releasedAt !== null
      ? Math.max(preparedAt, releasedAt)
      : null;
  const steps: {
    kind: Exclude<
      Infer<typeof publicPreparationStage>,
      "changed" | "cancelled"
    >;
    startedAt: number | null;
    completedAt: number | null;
  }[] = [
    { kind: "submitted", startedAt: null, completedAt: row.submittedAt },
    {
      kind: "accepted",
      startedAt: null,
      completedAt: order?.acceptedAt ?? null,
    },
  ];
  // Before acceptance, show the planned flow; afterwards use the actual routes.
  if (hasKitchen)
    steps.push({
      kind: "preparing",
      startedAt: order?.preparationStartedAt ?? null,
      completedAt: preparedAt,
    });
  if (!order || order.conferenceRequired)
    steps.push({
      kind: "separating",
      startedAt:
        !hasKitchen && order?.preparationStartedAt !== undefined
          ? order.preparationStartedAt
          : preparedAt === null
            ? null
            : Math.max(preparedAt, conference?.owner?.at ?? preparedAt),
      completedAt: order?.conferenceRequired ? conferenceCompletedAt : null,
    });
  steps.push({
    kind:
      currentReceipt(row).delivery.fulfillment === "pickup"
        ? "pickup_ready"
        : "ready",
    startedAt: null,
    completedAt: readyAt,
  });
  if (currentReceipt(row).delivery.fulfillment === "delivery") {
    steps.push({
      kind: "en_route",
      startedAt: dispatch?.departed?.at ?? null,
      completedAt: dispatch?.delivered?.at ?? null,
    });
    steps.push({
      kind: "delivered",
      startedAt: null,
      completedAt: dispatch?.delivered?.at ?? null,
    });
  } else {
    steps.push({
      kind: "picked_up",
      startedAt: null,
      completedAt:
        current.stage === "picked_up"
          ? (conference?.service?.at ?? null)
          : null,
    });
  }
  const estimate = await estimateForOrder(ctx, row.unit, ref);
  return {
    stage,
    cancelledAt: row.cancelled?.at ?? null,
    steps,
    ...(estimate ? { estimate } : {}),
  };
}
export const customerProgress = query({
  args: { credential: v.string(), requestId: v.id("catalogOrderRequests") },
  returns: progressValidator,
  handler: async (ctx, args) => {
    const context = await customer(ctx, args.credential);
    if (!context) return null;
    const row = await ctx.db.get(args.requestId);
    if (!row || row.contextId !== context._id || row.unit !== "matriz")
      return null;
    return projectCustomerProgress(ctx, row);
  },
});
export const operatorProgress = query({
  args: { ...operatorArgs, requestId: v.id("catalogOrderRequests") },
  returns: progressValidator,
  handler: async (ctx, args) => {
    await authorizeAttendance(ctx, args.credential);
    const row = await ctx.db.get(args.requestId);
    if (!row || row.unit !== args.unit) return null;
    return projectCustomerProgress(ctx, row);
  },
});

export const customerAdjustment = query({
  args: { credential: v.string(), requestId: v.id("catalogOrderRequests") },
  handler: async (ctx, args) => {
    const context = await customer(ctx, args.credential);
    if (!context) return null;
    const row = await ctx.db.get(args.requestId);
    if (!row || row.unit !== "matriz" || row.contextId !== context._id)
      return null;
    if (!row.adjusted) return null;
    const record = await financialRecord(ctx, row.unit, {
      kind: "catalog",
      requestId: row._id,
    });
    return {
      originalTotalCents: row.totalCents,
      totalCents: currentReceipt(row).totalCents,
      cancelled: Boolean(row.cancelled),
      balanceCents: record?.receipt
        ? currentReceipt(row).totalCents - netReceived(record)
        : null,
      refundedCents: (record?.refunds ?? []).reduce(
        (sum, r) => sum + r.amountCents,
        0,
      ),
    };
  },
});

const queueArgs = {
  ...operatorArgs,
  paginationOpts: paginationOptsValidator,
  search: v.optional(v.string()),
  orderBy: v.optional(queueOrder),
};

async function earlyCatalogCard(
  ctx: QueryCtx,
  row: Doc<"catalogOrderRequests">,
  accepted: Doc<"catalogOperationalOrders"> | null,
) {
  const order = { kind: "catalog" as const, requestId: row._id };
  const review = accepted ? null : await getAttendanceReview(ctx, row);
  return {
    ...(await summary(ctx, row)),
    noticeToken: await orderNoticeToken(ctx, row.unit, order),
    contactName: row.contact.name,
    ...operationalProgress(accepted),
    ...(await operationalCardProjection(ctx, row.unit, order)),
    ...(review ? { acceptance: { version: review.version, canAccept: review.canAccept } } : {}),
  };
}

export const orderedEarlyJourney = query({
  args: {
    ...operatorArgs,
    stage: v.union(v.literal("received"), v.literal("preparing")),
    search: v.optional(v.string()),
    paginationOpts: paginationOptsValidator,
    orderBy: queueOrder,
  },
  handler: async (ctx, args) => {
    await authorizeAttendance(ctx, args.credential);
    validatePage(args.paginationOpts);
    if ((args.search?.trim().length ?? 0) > 100) throw new ConvexError("tracking_invalid_search");
    const [catalog, pdv] = await Promise.all([
      ctx.db.query("catalogOrderRequests")
        .withIndex("by_unit_attendance_time", q => q.eq("unit", "matriz")
          .eq("attendanceState", args.stage === "preparing" ? "aceito" : undefined)).collect(),
      ctx.db.query("pedidos").withIndex("by_unit_data", q => q.eq("unit", args.unit))
        .filter(q => q.and(q.eq(q.field("modalidadeAtendimento"), "delivery"),
          q.eq(q.field("statusEntidade"), "ativo"))).collect(),
    ]);
    type Candidate = { kind: "catalog"; row: Doc<"catalogOrderRequests">; accepted: Doc<"catalogOperationalOrders"> | null }
      | { kind: "pdv"; order: Extract<BasketOrder, { kind: "presencial" }> };
    const ranked: Array<QueueKey & Candidate> = [];
    const byNumber = args.orderBy === "number";
    for (const row of catalog) {
      if (row.cancelled) continue;
      const order = { kind: "catalog" as const, requestId: row._id };
      const accepted = row.acceptedOrderId ? await ctx.db.get(row.acceptedOrderId) : null;
      if (args.stage === "preparing") {
        if (!accepted || accepted.requestId !== row._id || accepted.unit !== args.unit) continue;
        const { workState } = operationalProgress(accepted);
        if (workState !== "accepted" && workState !== "preparing") continue;
      }
      if (!(await orderMatchesSearch(ctx, args.unit, order, args.search))) continue;
      ranked.push({ ...queueKey(dispatchKey(order), row.submittedAt, row.protocolNumber, byNumber),
        kind: "catalog", row, accepted });
    }
    for (const row of pdv) {
      const order = { kind: "presencial" as const, pedidoId: row._id };
      const journey = await readServiceJourney(ctx, args.unit, order);
      if (!journey || pdvDeliveryStage(row, journey.stage) !== args.stage) continue;
      if (!(await orderMatchesSearch(ctx, args.unit, order, args.search))) continue;
      ranked.push({ ...queueKey(dispatchKey(order), pdvArrival(row), row.numero, byNumber), kind: "pdv", order });
    }
    const sorted = orderedQueuePage(ranked, args.paginationOpts);
    const rows = await Promise.all(sorted.page.map(async row => row.kind === "catalog"
      ? { kind: row.kind, id: row.id, card: await earlyCatalogCard(ctx, row.row, row.accepted) }
      : { kind: row.kind, id: row.id, card: await orderedDispatchRow(ctx, args.unit, row.order, false) }));
    return { ...sorted, page: rows };
  },
});

export const operatorQueueSource = internalQuery({
  args: { ...queueArgs, readAllForNotices: v.optional(v.boolean()) },
  returns: paginationResultValidator(operatorSummaryValidator),
  handler: async (ctx, args) => {
    await authorizeAttendance(ctx, args.credential);
    validatePage(args.paginationOpts);
    const ordered = Boolean(args.orderBy && !args.readAllForNotices);
    const result = await readQueuePage(
      ctx.db
        .query("catalogOrderRequests")
        .withIndex("by_unit_attendance_time", (q) =>
          q.eq("unit", args.unit).eq("attendanceState", undefined),
        )
        .order("asc"),
      { ...args, readAllForNotices: ordered || args.readAllForNotices },
    );
    const matching = [];
    for (const row of result.page) {
      const order = { kind: "catalog" as const, requestId: row._id };
      if (
        row.cancelled ||
        !(await orderMatchesSearch(ctx, row.unit, order, args.search))
      )
        continue;
      matching.push({ ...queueKey(row._id, row.submittedAt, row.protocolNumber, args.orderBy === "number"), row });
    }
    const selected = ordered ? orderedQueuePage(matching, args.paginationOpts) : { ...result, page: matching };
    return { ...selected, page: await Promise.all(selected.page.map(async ({ row }) => ({
        ...(await earlyCatalogCard(ctx, row, null)),
        internalStatus: row.status,
    }))) };
  },
});
type OperatorQueueSourceReference = import("convex/server").ApiFromModules<{
  source: { operatorQueueSource: typeof operatorQueueSource };
}>["source"]["operatorQueueSource"];
export const operatorQueue = query({
  args: queueArgs,
  returns: paginationResultValidator(operatorSummaryValidator),
  handler: async (
    ctx,
    args,
  ): Promise<FunctionReturnType<OperatorQueueSourceReference>> => {
    const source = makeFunctionReference<
      "query",
      FunctionArgs<OperatorQueueSourceReference>,
      FunctionReturnType<OperatorQueueSourceReference>
    >("catalog/tracking:operatorQueueSource");
    if ((args.search?.trim().length ?? 0) > 100) throw new ConvexError("tracking_invalid_search");
    return args.search?.trim() && !args.orderBy
      ? filteredQueuePage(args.paginationOpts, (paginationOpts) =>
          ctx.runQuery(source, { ...args, paginationOpts }),
        )
      : ctx.runQuery(source, args);
  },
});

// Same pending scope as the reception queue, without pagination or private data.
export const operatorPendingCount = query({
  args: operatorArgs,
  returns: v.number(),
  handler: async (ctx, args) => {
    await authorizeAttendance(ctx, args.credential);
    const pending = await ctx.db
      .query("catalogOrderRequests")
      .withIndex("by_unit_attendance_time", (q) =>
        q.eq("unit", args.unit).eq("attendanceState", undefined),
      )
      .collect();
    return pending.filter((row) => !row.cancelled).length;
  },
});

const operatorViewValidator = v.union(
  v.literal("all"),
  v.literal("preparing"),
  v.literal("accepted"),
  v.literal("started"),
  v.literal("ready"),
  v.literal("delivery"),
  v.literal("completed"),
  v.literal("history"),
);

// Complete private counts use the same predicates as the lists, not a loaded page.
export const operatorDashboard = query({
  args: operatorArgs,
  returns: v.object({
    received: v.number(),
    accepted: v.number(),
    started: v.number(),
    preparing: v.number(),
    ready: v.number(),
    delivery: v.number(),
    completed: v.number(),
    separation: v.number(),
    latest: v.union(orderUpdateValidator, v.null()),
  }),
  handler: async (ctx, args) => {
    await authorizeAttendance(ctx, args.credential);
    const rows = await ctx.db
      .query("catalogOrderRequests")
      .withIndex("by_unit_status_time", (q) => q.eq("unit", args.unit))
      .collect();
    const counts = {
      received: 0,
      accepted: 0,
      started: 0,
      preparing: 0,
      ready: 0,
      delivery: 0,
      completed: 0,
      separation: 0,
    };
    let latest: OrderUpdate | null = null;
    for (const row of rows) {
      const order = row.acceptedOrderId
        ? await ctx.db.get(row.acceptedOrderId)
        : null;
      if (
        (row.acceptedOrderId && !order) ||
        (order &&
          (order.unit !== row.unit ||
            order.requestId !== row._id ||
            row.attendanceState !== "aceito")) ||
        (row.attendanceState === "aceito" && !order)
      )
        throw new ConvexError("attendance_inconsistent_link");
      const progress = operationalProgress(order);
      const journey = await readServiceJourney(ctx, row.unit, {
        kind: "catalog",
        requestId: row._id,
      });
      if (row.cancelled) {
        /* No active work for an authorized cancellation. */
      } else if (journey?.stage === "completed") counts.completed++;
      else if (progress.workState === "received") counts.received++;
      else if (progress.workState === "ready") {
        if (journey?.stage === "ready" || journey?.stage === "delivered")
          counts.ready++;
        if (journey?.stage === "delivery") counts.delivery++;
      } else {
        counts.preparing++;
        if (progress.workState === "accepted") counts.accepted++;
        else counts.started++;
      }
      if (
        progress.sectors.some(
          (sector) =>
            sector.sector === "atendimento" && sector.state !== "complete",
        )
      )
        counts.separation++;
      const event = order
        ? await ctx.db
            .query("catalogPreparationEvents")
            .withIndex("by_order_version", (q) => q.eq("orderId", order._id))
            .order("desc")
            .first()
        : null;
      if (order && (order.workVersion ?? 0) > 0 && !event && !row.adjusted)
        throw new ConvexError("attendance_inconsistent_link");
      let update = latestOrderUpdate(row, order, receipt(row).protocol, event);
      const change = await ctx.db
        .query("orderChanges")
        .withIndex("by_order", (q) =>
          q.eq("unit", args.unit).eq("orderKey", `catalog:${row._id}`),
        )
        .filter((q) => q.eq(q.field("state"), "approved"))
        .order("desc")
        .first();
      if (change?.decided && change.decided.at >= update.timestamp)
        update = {
          key: change._id,
          protocol: receipt(row).protocol,
          timestamp: change.decided.at,
          kind: change.cancelAll ? "cancelled" : "changed",
          sector: null,
        };
      if (
        !latest ||
        update.timestamp > latest.timestamp ||
        (update.timestamp === latest.timestamp && update.key > latest.key)
      )
        latest = update;
    }
    const pdv = await ctx.db
      .query("pedidos")
      .withIndex("by_unit_data", (q) => q.eq("unit", args.unit))
      .collect();
    for (const row of pdv) {
      if (
        row.modalidadeAtendimento !== "delivery" ||
        row.statusEntidade !== "ativo"
      )
        continue;
      const journey = await readServiceJourney(ctx, args.unit, {
        kind: "presencial",
        pedidoId: row._id,
      });
      const stage = pdvDeliveryStage(row, journey?.stage);
      if (stage) counts[stage]++;
      if (stage === "preparing") {
        if (row.status === "em_producao") counts.started++;
        else counts.accepted++;
      }
    }
    return { ...counts, latest };
  },
});

const operationalEventValidator = v.object({
  key: v.string(),
  kind: v.union(
    v.literal("conference"),
    v.literal("changed"),
    v.literal("cancelled"),
    v.literal("received"),
    v.literal("accepted"),
    v.literal("start"),
    v.literal("complete"),
    v.literal("ready"),
    v.literal("en_route"),
    v.literal("delivered"),
  ),
  timestamp: v.number(),
  actorName: v.union(v.string(), v.null()),
  sector: v.union(v.literal("cozinha"), v.literal("atendimento"), v.null()),
  itemName: v.union(v.string(), v.null()),
});
type OperationalEvent = Infer<typeof operationalEventValidator>;
export const operatorTimeline = query({
  args: {
    ...operatorArgs,
    requestId: v.id("catalogOrderRequests"),
    paginationOpts: paginationOptsValidator,
  },
  returns: v.union(
    paginationResultValidator(operationalEventValidator),
    v.null(),
  ),
  handler: async (ctx, args) => {
    await authorizeAttendance(ctx, args.credential);
    validatePage(args.paginationOpts);
    const row = await ctx.db.get(args.requestId);
    if (!row || row.unit !== args.unit) return null;
    const order = row.acceptedOrderId
      ? await ctx.db.get(row.acceptedOrderId)
      : null;
    if (
      (row.acceptedOrderId && !order) ||
      (order &&
        (order.unit !== row.unit ||
          order.requestId !== row._id ||
          row.attendanceState !== "aceito")) ||
      (row.attendanceState === "aceito" && !order)
    )
      throw new ConvexError("attendance_inconsistent_link");
    const first = args.paginationOpts.cursor === null;
    const prefix: OperationalEvent[] = first
      ? [
          {
            key: `${row._id}:received`,
            kind: "received",
            timestamp: row.submittedAt,
            actorName: null,
            sector: null,
            itemName: null,
          },
        ]
      : [];
    if (!order) {
      const changes = await ctx.db
        .query("orderChanges")
        .withIndex("by_order", (q) =>
          q.eq("unit", row.unit).eq("orderKey", `catalog:${row._id}`),
        )
        .collect();
      for (const change of changes)
        if (change.state === "approved" && change.decided)
          prefix.push({
            key: change._id,
            kind: change.cancelAll ? "cancelled" : "changed",
            timestamp: change.decided.at,
            actorName: change.decided.actor.name,
            sector: null,
            itemName: null,
          });
      return {
        page: prefix.sort((a, b) => b.timestamp - a.timestamp),
        isDone: true,
        continueCursor: "",
      };
    }
    if (first)
      prefix.push({
        key: `${order._id}:accepted`,
        kind: "accepted",
        timestamp: order.acceptedAt,
        actorName: order.acceptedBy.name,
        sector: null,
        itemName: null,
      });
    const result = await ctx.db
      .query("catalogPreparationEvents")
      .withIndex("by_order_version", (q) => q.eq("orderId", order._id))
      .order("desc")
      .paginate(args.paginationOpts);
    const page = result.page.map((event) => {
      const route = [...order.routes, ...(order.originalRoutes ?? [])].find(
        (route) => route.itemKey === event.itemKey,
      );
      if (
        event.unit !== args.unit ||
        event.requestId !== row._id ||
        !route ||
        route.sector !== event.sector
      )
        throw new ConvexError("attendance_inconsistent_link");
      return {
        key: event._id as string,
        kind: event.action,
        timestamp: event.timestamp,
        actorName: event.actor.name,
        sector: event.sector,
        itemName: route.name,
      };
    });
    const timeline: OperationalEvent[] = [...prefix, ...page];
    if (first && order.preparationReadyAt !== undefined)
      timeline.push({
        key: `${order._id}:ready`,
        kind: "ready",
        timestamp: order.preparationReadyAt,
        actorName: null,
        sector: null,
        itemName: null,
      });
    if (first) {
      const conferenceEvents = await ctx.db
        .query("orderConferenceEvents")
        .withIndex("by_order", (q) =>
          q.eq("unit", row.unit).eq("orderKey", "catalog:" + row._id),
        )
        .collect();
      for (const e of conferenceEvents)
        timeline.push({
          key: e._id,
          kind: "conference",
          timestamp: e.fact.at,
          actorName: e.fact.actor.name,
          sector: "atendimento",
          itemName:
            e.note ||
            conferenceActionNames[e.action] ||
            "Conferência atualizada",
        });
      const changes = await ctx.db
        .query("orderChanges")
        .withIndex("by_order", (q) =>
          q.eq("unit", row.unit).eq("orderKey", `catalog:${row._id}`),
        )
        .collect();
      for (const change of changes)
        if (change.state === "approved" && change.decided)
          timeline.push({
            key: change._id,
            kind: change.cancelAll ? "cancelled" : "changed",
            timestamp: change.decided.at,
            actorName: change.decided.actor.name,
            sector: null,
            itemName: null,
          });
      const dispatch = await dispatchForOrder(ctx, row.unit, {
        kind: "catalog",
        requestId: row._id,
      });
      for (const [kind, fact] of [
        ["en_route", dispatch?.departed],
        ["delivered", dispatch?.delivered],
      ] as const)
        if (fact)
          timeline.push({
            key: `${dispatch!._id}:${kind}`,
            kind,
            timestamp: fact.at,
            actorName: fact.actor.name,
            sector: null,
            itemName: null,
          });
    }
    return {
      ...result,
      page: timeline.sort((a, b) => b.timestamp - a.timestamp),
    };
  },
});
const operatorOverviewSummaryValidator = v.object({
  ...summaryValidator.fields,
  noticeToken: queueNoticeToken,
  contactName: v.string(),
  workState: workStateValidator,
  sectors: v.array(sectorProgressValidator),
  financialState: v.optional(financeState),
  serviceConfirmed: v.boolean(),
  journeyStage: serviceStage,
  cardSummary: v.optional(orderCardSummary),
  acceptance: v.optional(compactAcceptance),
});

// These views read the same requests and operational orders. No dispatch or
// payment state is inferred from readiness, and no legacy order is created.
const overviewArgs = {
  ...operatorArgs,
  view: operatorViewValidator,
  paginationOpts: paginationOptsValidator,
  search: v.optional(v.string()),
};
export const operatorOverviewSource = internalQuery({
  args: { ...overviewArgs, readAllForNotices: v.optional(v.boolean()) },
  returns: paginationResultValidator(operatorOverviewSummaryValidator),
  handler: async (ctx, args) => {
    await authorizeAttendance(ctx, args.credential);
    validatePage(args.paginationOpts);
    const result =
      args.view === "history" || args.view === "all"
        ? await readQueuePage(
            ctx.db
              .query("catalogOrderRequests")
              .withIndex("by_unit_status_time", (q) => q.eq("unit", args.unit))
              .order("desc"),
            args,
          )
        : await readQueuePage(
            ctx.db
              .query("catalogOrderRequests")
              .withIndex("by_unit_attendance_time", (q) =>
                q.eq("unit", args.unit).eq("attendanceState", "aceito"),
              )
              .order("asc"),
            args,
          );
    const visible = [];
    for (const row of result.page)
      if (
        await orderMatchesSearch(
          ctx,
          row.unit,
          { kind: "catalog", requestId: row._id },
          args.search,
        )
      )
        visible.push(row);
    const page = await Promise.all(
      visible.map(async (row) => {
        if (row.attendanceState === "aceito" && !row.acceptedOrderId)
          throw new ConvexError("attendance_inconsistent_link");
        const item = await summary(ctx, row);
        const order = row.acceptedOrderId
          ? await ctx.db.get(row.acceptedOrderId)
          : null;
        const financial = await financialRecord(ctx, row.unit, {
          kind: "catalog",
          requestId: row._id,
        });
        const review =
          !order && !row.cancelled ? await getAttendanceReview(ctx, row) : null;
        return {
          ...item,
          noticeToken: await orderNoticeToken(ctx, row.unit, {
            kind: "catalog",
            requestId: row._id,
          }),
          contactName: row.contact.name,
          ...operationalProgress(order),
          ...(row.cancelled ? { workState: "cancelled" as const } : {}),
          financialState: financial?.state,
          journeyStage: (await readServiceJourney(ctx, row.unit, {
            kind: "catalog",
            requestId: row._id,
          }))!.stage,
          deliveryAssigned:
            currentReceipt(row).delivery.fulfillment === "delivery" &&
            Boolean(
              await dispatchForOrder(ctx, row.unit, {
                kind: "catalog",
                requestId: row._id,
              }),
            ),
          serviceConfirmed: Boolean(financial?.served),
          ...(await operationalCardProjection(ctx, row.unit, {
            kind: "catalog",
            requestId: row._id,
          })),
          ...(review
            ? {
                acceptance: {
                  version: review.version,
                  canAccept: review.canAccept,
                },
              }
            : {}),
        };
      }),
    );
    return {
      ...result,
      page: page
        .filter((row) => {
          switch (args.view) {
            case "all":
              return true;
            case "preparing":
              return (
                row.workState === "accepted" || row.workState === "preparing"
              );
            case "accepted":
              return row.workState === "accepted";
            case "started":
              return row.workState === "preparing";
            case "ready":
              return (
                row.journeyStage === "ready" || row.journeyStage === "delivered"
              );
            case "delivery":
              return row.journeyStage === "delivery";
            case "completed":
              return row.journeyStage === "completed";
            case "history":
              return true;
          }
        })
        .map(({ deliveryAssigned, ...row }) => {
          void deliveryAssigned;
          return row;
        }),
    };
  },
});
type OperatorOverviewSourceReference = import("convex/server").ApiFromModules<{
  source: { operatorOverviewSource: typeof operatorOverviewSource };
}>["source"]["operatorOverviewSource"];
export const operatorOverview = query({
  args: overviewArgs,
  returns: paginationResultValidator(operatorOverviewSummaryValidator),
  handler: async (
    ctx,
    args,
  ): Promise<FunctionReturnType<OperatorOverviewSourceReference>> => {
    const source = makeFunctionReference<
      "query",
      FunctionArgs<OperatorOverviewSourceReference>,
      FunctionReturnType<OperatorOverviewSourceReference>
    >("catalog/tracking:operatorOverviewSource");
    return args.search?.trim()
      ? filteredQueuePage(args.paginationOpts, (paginationOpts) =>
          ctx.runQuery(source, { ...args, paginationOpts }),
        )
      : ctx.runQuery(source, args);
  },
});

export const operatorDetail = query({
  args: { ...operatorArgs, requestId: v.id("catalogOrderRequests") },
  returns: v.union(
    v.object({
      receipt: requestReceiptValidator,
      noticeToken: queueNoticeToken,
      registrationId: v.union(v.id("clientRegistrations"), v.null()),
      attendance: attendanceReviewValidator,
      deliveryStage: v.optional(dispatchState),
      progress: v.object({
        workState: workStateValidator,
        sectors: v.array(sectorProgressValidator),
      }),
    }),
    v.null(),
  ),
  handler: async (ctx, args) => {
    await authorizeAttendance(ctx, args.credential);
    const row = await ctx.db.get(args.requestId);
    return row?.unit === args.unit
      ? {
          receipt: currentReceipt(row),
          noticeToken: await orderNoticeToken(ctx, row.unit, {
            kind: "catalog",
            requestId: row._id,
          }),
          registrationId: row.registrationId ?? null,
          attendance: await getAttendanceReview(ctx, row),
          deliveryStage: (
            await dispatchForOrder(ctx, row.unit, {
              kind: "catalog",
              requestId: row._id,
            })
          )?.state,
          progress: operationalProgress(
            row.acceptedOrderId ? await ctx.db.get(row.acceptedOrderId) : null,
          ),
        }
      : null;
  },
});

export const operatorEvents = query({
  args: {
    ...operatorArgs,
    requestId: v.id("catalogOrderRequests"),
    paginationOpts: paginationOptsValidator,
  },
  returns: v.union(paginationResultValidator(eventValidator), v.null()),
  handler: async (ctx, args) => {
    await authorizeAttendance(ctx, args.credential);
    const row = await ctx.db.get(args.requestId);
    return row?.unit === args.unit
      ? events(ctx, row._id, args.paginationOpts)
      : null;
  },
});
