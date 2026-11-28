import { ConvexError, v } from "convex/values";
import {
  makeFunctionReference,
  paginationOptsValidator,
  paginationResultValidator,
  type PaginationOptions,
} from "convex/server";
import { query, type QueryCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole } from "../auth/rolePermissions";
import {
  conferenceForOrder,
  conferenceReleased,
} from "../operations/fulfillment";
import { dispatchForOrder } from "../operations/dispatchContracts";
import { financialRecord } from "../operations/financeHelpers";
import { financeState } from "../operations/financeContracts";
import { readServiceJourney, serviceStage } from "../operations/serviceJourney";
import {
  orderNoticeToken,
  queueNoticeToken,
} from "../operations/queueNoticeModel";
import { currentReceipt } from "./requests";
import { getAttendanceReview } from "./attendanceOrders";
import {
  operationalCardProjection,
  orderMatchesSearch,
} from "../operations/orderCardHelpers";
import {
  orderCardSummary,
  compactAcceptance,
} from "../operations/orderCardContracts";
import { publicPreparationStage } from "./preparationContracts";
import {
  operationalProgress,
  sectorProgressValidator,
  workStateValidator,
} from "./trackingProgress";
import {
  operationalSector,
  operationalSectorFor,
  operationalSectors,
  type OperationalSector,
} from "./operationalOverviewModel";

const scopeFields = {
  credential: v.string(),
  unit: v.literal("matriz"),
  mode: v.literal("atendimento"),
};
type Scope = {
  credential: string;
  unit: "matriz";
  mode: "atendimento";
  search?: string;
};
const summaryValidator = v.object({
  requestId: v.id("catalogOrderRequests"),
  protocol: v.string(),
  submittedAt: v.number(),
  fulfillment: v.union(v.literal("delivery"), v.literal("pickup")),
  totalCents: v.number(),
  quantity: v.number(),
  contactName: v.string(),
  stage: publicPreparationStage,
  workState: workStateValidator,
  sectors: v.array(sectorProgressValidator),
  financialState: v.optional(financeState),
  serviceConfirmed: v.boolean(),
  sector: operationalSector,
  cardSummary: v.optional(orderCardSummary),
  acceptance: v.optional(compactAcceptance),
});
type OverviewRow = Awaited<ReturnType<typeof summary>>;
type OverviewPage = {
  page: OverviewRow[];
  isDone: boolean;
  continueCursor: string;
};
const sourcePageRef = makeFunctionReference<
  "query",
  Scope & { paginationOpts: PaginationOptions },
  OverviewPage
>("catalog/operationalOverview:sourcePage");

async function authorize(ctx: QueryCtx, args: Scope) {
  const session = await resolveOperatorSession(ctx, args.credential);
  if (!session) throw new ConvexError("client_unauthenticated");
  if (
    !hasOperationalRole(
      session.operator,
      ["atendente", "gerente"],
      args.unit,
    ) ||
    (!session.units.includes(args.unit) && !session.units.includes("*"))
  )
    throw new ConvexError("client_forbidden");
}
function validatePagination(options: PaginationOptions) {
  if (
    !Number.isSafeInteger(options.numItems) ||
    options.numItems < 1 ||
    options.numItems > 100
  )
    throw new ConvexError("tracking_invalid_pagination");
}
async function summary(ctx: QueryCtx, row: Doc<"catalogOrderRequests">) {
  const ref = { kind: "catalog" as const, requestId: row._id };
  const order = row.acceptedOrderId
    ? await ctx.db.get(row.acceptedOrderId)
    : null;
  if (
    (row.attendanceState === "aceito" && !order) ||
    (row.acceptedOrderId && !order) ||
    (order &&
      (order.unit !== row.unit ||
        order.requestId !== row._id ||
        row.attendanceState !== "aceito"))
  )
    throw new ConvexError("attendance_inconsistent_link");
  const [conference, dispatch, financial] = await Promise.all([
    conferenceForOrder(ctx, row.unit, ref),
    dispatchForOrder(ctx, row.unit, ref),
    financialRecord(ctx, row.unit, ref),
  ]);
  const progress = operationalProgress(order);
  const cancelled = Boolean(row.cancelled || order?.cancelled);
  const released = order?.conferenceRequired
    ? await conferenceReleased(ctx, row.unit, ref)
    : true;
  const ready = progress.workState === "ready";
  const pickedUp = conference?.state === "picked_up" && released;
  const physicalComplete =
    currentReceipt(row).delivery.fulfillment === "delivery"
      ? dispatch?.state === "delivered"
      : pickedUp || Boolean(financial?.served);
  const receipt = currentReceipt(row);
  const review =
    !order && !cancelled ? await getAttendanceReview(ctx, row) : null;
  const stage = cancelled
    ? ("cancelled" as const)
    : pickedUp
      ? ("picked_up" as const)
      : currentReceipt(row).delivery.fulfillment === "delivery" &&
          (dispatch?.state === "en_route" || dispatch?.state === "delivered")
        ? dispatch.state
        : ready && released
          ? currentReceipt(row).delivery.fulfillment === "pickup"
            ? ("pickup_ready" as const)
            : ("ready" as const)
          : ready && order?.conferenceRequired
            ? ("separating" as const)
            : order?.preparationStartedAt !== undefined
              ? ("preparing" as const)
              : order
                ? ("accepted" as const)
                : ("submitted" as const);
  return {
    requestId: row._id,
    protocol: receipt.protocol,
    submittedAt: row.submittedAt,
    fulfillment: currentReceipt(row).delivery.fulfillment,
    totalCents: receipt.totalCents,
    quantity: receipt.bag.items.reduce((sum, item) => sum + item.quantity, 0),
    contactName: row.contact.name,
    ...(await operationalCardProjection(ctx, row.unit, ref)),
    ...(review
      ? { acceptance: { version: review.version, canAccept: review.canAccept } }
      : {}),
    stage,
    ...progress,
    ...(cancelled ? { workState: "cancelled" as const } : {}),
    financialState: financial?.state,
    serviceConfirmed: Boolean(financial?.served),
    sector: operationalSectorFor({
      cancelled,
      accepted: Boolean(order),
      sectors: progress.sectors,
      ready,
      released,
      physicalComplete,
      dispatchState: dispatch?.state,
      financialState: financial?.state,
    }),
  };
}

/** Same projection and access as the sector queue, without its membership filter. */
export const selectedSummary = query({
  args: { ...scopeFields, requestId: v.id("catalogOrderRequests") },
  returns: v.union(
    v.object({
      ...summaryValidator.fields,
      noticeToken: queueNoticeToken,
      journeyStage: serviceStage,
      deliveryAssigned: v.boolean(),
    }),
    v.null(),
  ),
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    const row = await ctx.db.get(args.requestId);
    if (!row || row.unit !== args.unit) return null;
    const ref = { kind: "catalog" as const, requestId: row._id };
    return {
      ...(await summary(ctx, row)),
      noticeToken: await orderNoticeToken(ctx, row.unit, ref),
      journeyStage: (await readServiceJourney(ctx, row.unit, ref))!.stage,
      deliveryAssigned:
        currentReceipt(row).delivery.fulfillment === "delivery" &&
        Boolean(await dispatchForOrder(ctx, row.unit, ref)),
    };
  },
});

// Same origin and permission boundary as tracking.operatorOverview. The native
// cursor is chronological; a timestamp/offset fabricated by the UI is never used.
export const sourcePage = query({
  args: {
    ...scopeFields,
    paginationOpts: paginationOptsValidator,
    search: v.optional(v.string()),
  },
  returns: paginationResultValidator(summaryValidator),
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    validatePagination(args.paginationOpts);
    const result = await ctx.db
      .query("catalogOrderRequests")
      .withIndex("by_unit_status_time", (q) => q.eq("unit", args.unit))
      .order("asc")
      .paginate(args.paginationOpts);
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
    return {
      ...result,
      page: await Promise.all(visible.map((row) => summary(ctx, row))),
    };
  },
});

export const counts = query({
  args: scopeFields,
  returns: v.array(v.object({ sector: operationalSector, count: v.number() })),
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    const counts = new Map<OperationalSector, number>(
      operationalSectors.map((sector) => [sector, 0]),
    );
    let cursor: string | null = null;
    for (;;) {
      const result: OverviewPage = await ctx.runQuery(sourcePageRef, {
        ...args,
        paginationOpts: { numItems: 100, cursor },
      });
      for (const row of result.page)
        counts.set(row.sector, (counts.get(row.sector) ?? 0) + 1);
      if (result.isDone)
        return operationalSectors.map((sector) => ({
          sector,
          count: counts.get(sector)!,
        }));
      if (!result.continueCursor || result.continueCursor === cursor)
        throw new ConvexError("tracking_invalid_pagination");
      cursor = result.continueCursor;
    }
  },
});

export const page = query({
  args: {
    ...scopeFields,
    sector: operationalSector,
    paginationOpts: paginationOptsValidator,
    search: v.optional(v.string()),
  },
  returns: paginationResultValidator(summaryValidator),
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    validatePagination(args.paginationOpts);
    const rows: OverviewRow[] = [];
    let cursor = args.paginationOpts.cursor;
    for (;;) {
      const result: OverviewPage = await ctx.runQuery(sourcePageRef, {
        credential: args.credential,
        unit: args.unit,
        mode: args.mode,
        ...(args.search === undefined ? {} : { search: args.search }),
        paginationOpts: {
          numItems: args.paginationOpts.numItems - rows.length,
          cursor,
        },
      });
      rows.push(...result.page.filter((row) => row.sector === args.sector));
      if (result.isDone || rows.length === args.paginationOpts.numItems)
        return {
          page: rows,
          isDone: result.isDone,
          continueCursor: result.continueCursor,
        };
      if (!result.continueCursor || result.continueCursor === cursor)
        throw new ConvexError("tracking_invalid_pagination");
      cursor = result.continueCursor;
    }
  },
});
