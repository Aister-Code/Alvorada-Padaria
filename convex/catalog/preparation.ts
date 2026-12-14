import { readQueuePage } from "../operations/filteredQueuePage";
import { internalQuery } from "../_generated/server";
import { canCoordinatePaperItem } from "../operations/paperPreparationModel";
import {
  preparationCompletion,
  readPreparationCompletion,
} from "../operations/preparationCompletion";
import { searchableQueue } from "../operations/filteredQueuePage";
import {
  operationalCardProjection,
  orderMatchesSearch,
} from "../operations/orderCardHelpers";
import { orderCardSummary } from "../operations/orderCardContracts";
import { basketOrder } from "../operations/basketContracts";
import {
  assignedStations,
  canWork,
  stationForItem,
} from "../production/stations";
import { isManagerRole } from "../auth/rolePermissions";
import { hasOperationalRole } from "../auth/rolePermissions";
import { recipe } from "./preparationRecipe";
import {
  catalogWorkNoticeToken,
  queueNoticeToken,
} from "../operations/queueNoticeModel";
import { ConvexError, v } from "convex/values";
import {
  paginationOptsValidator,
  paginationResultValidator,
  type PaginationOptions,
} from "convex/server";
import {
  query,
  mutation,
  type QueryCtx,
  type MutationCtx,
} from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { attendanceSector } from "./attendanceContracts";
import {
  preparationMode,
  preparationDetail,
  preparationEvent,
  type PreparationEvent,
} from "./preparationContracts";
import {
  operationalProgress,
  sectorProgressValidator,
} from "./trackingProgress";

const accessArgs = {
  credential: v.string(),
  unit: v.literal("matriz"),
  mode: preparationMode,
  sector: attendanceSector,
};
type Access = {
  credential: string;
  unit: "matriz";
  mode: "producao" | "atendimento";
  sector: "cozinha" | "atendimento";
};
async function authorize(ctx: QueryCtx, args: Access) {
  const session = await resolveOperatorSession(ctx, args.credential);
  if (!session) throw new ConvexError("client_unauthenticated");
  const role = session.operator;
  const permitted =
    args.sector === "cozinha"
      ? args.mode === "producao" &&
        hasOperationalRole(role, ["producao", "gerente", "atendente", "caixa"])
      : args.mode === "atendimento" &&
        hasOperationalRole(role, ["atendente", "gerente", "caixa"]);
  if (
    !permitted ||
    (!session.units.includes(args.unit) && !session.units.includes("*"))
  )
    throw new ConvexError("client_forbidden");
  if (
    args.unit === "matriz" &&
    !(await assignedStations(ctx, session.operator, args.unit)).some(
      (station) =>
        (station === "separacao" ? "atendimento" : "cozinha") === args.sector,
    )
  )
    throw new ConvexError("client_forbidden");
  return session.operator;
}
async function visibleRoutes(
  ctx: QueryCtx,
  order: Doc<"catalogOperationalOrders">,
  sector: Access["sector"],
  operator: Doc<"operators">,
) {
  const stations = await assignedStations(ctx, operator, order.unit);
  const routes = [];
  for (const route of order.routes) {
    if (route.sector !== sector) continue;
    const item = order.receipt.bag.items.find(
      (item) => item.itemKey === route.itemKey,
    );
    if (
      item &&
      canWork(
        stations,
        await stationForItem(ctx, item.productId, route.station),
        isManagerRole(operator.role),
      )
    )
      routes.push(route);
  }
  return routes;
}
function validatePage(options: PaginationOptions) {
  if (
    !Number.isSafeInteger(options.numItems) ||
    options.numItems < 1 ||
    options.numItems > 100
  )
    throw new ConvexError("tracking_invalid_pagination");
}
function progress(order: Doc<"catalogOperationalOrders">) {
  return (
    order.workItems ??
    order.routes.map((route) => ({
      itemKey: route.itemKey,
      state: "pending" as const,
      version: 0,
    }))
  );
}
async function linkedOrder(
  ctx: QueryCtx,
  orderId: Id<"catalogOperationalOrders">,
) {
  const order = await ctx.db.get(orderId);
  if (
    !order ||
    order.unit !== "matriz" ||
    order.state !== "aceito" ||
    order.cancelled
  )
    return null;
  const request = await ctx.db.get(order.requestId);
  if (
    !request ||
    request.unit !== order.unit ||
    request.acceptedOrderId !== order._id ||
    request.attendanceState !== "aceito"
  )
    throw new ConvexError("attendance_inconsistent_link");
  const states = progress(order);
  if (
    !order.routes.length ||
    order.receipt.requestId !== order.requestId ||
    order.receipt.unit !== order.unit ||
    order.receipt.bag.items.length !== order.routes.length ||
    !order.receipt.bag.items.every((item) =>
      order.routes.some(
        (route) =>
          route.itemKey === item.itemKey &&
          route.name === item.name &&
          route.quantity === item.quantity,
      ),
    ) ||
    states.length !== order.routes.length ||
    new Set(states.map((item) => item.itemKey)).size !== states.length ||
    !order.routes.every((route) =>
      states.some((item) => item.itemKey === route.itemKey),
    )
  )
    throw new ConvexError("attendance_inconsistent_link");
  return order;
}
const workSummaryValidator = v.object({
  noticeToken: queueNoticeToken,
  orderId: v.id("catalogOperationalOrders"),
  protocol: v.string(),
  acceptedAt: v.number(),
  fulfillment: v.union(v.literal("delivery"), v.literal("pickup")),
  quantity: v.number(),
  progress: sectorProgressValidator,
  cardSummary: v.optional(orderCardSummary),
  order: v.optional(basketOrder),
});
async function workSummary(
  ctx: QueryCtx,
  row: Doc<"catalogOperationalOrders">,
  routes: Awaited<ReturnType<typeof visibleRoutes>>,
  sector: Access["sector"],
) {
  const order = { kind: "catalog" as const, requestId: row.requestId };
  const projection = await operationalCardProjection(ctx, row.unit, order, routes);
  // The preparation queue may identify the order but does not need its destination.
  if (projection.cardSummary) delete projection.cardSummary.deliveryAddress;
  return {
    noticeToken: await catalogWorkNoticeToken(row, sector),
    orderId: row._id,
    order,
    protocol: row.receipt.protocol,
    acceptedAt: row.acceptedAt,
    fulfillment: row.receipt.delivery.fulfillment,
    quantity: routes.reduce((sum, route) => sum + route.quantity, 0),
    ...projection,
    progress: operationalProgress(row).sectors.find(
      (part) => part.sector === sector,
    )!,
  };
}
const queueSearchArgs = {
  ...accessArgs,
  paginationOpts: paginationOptsValidator,
  search: v.optional(v.string()),
};
export const queueSource = internalQuery({
  args: { ...queueSearchArgs, readAllForNotices: v.optional(v.boolean()) },
  returns: paginationResultValidator(workSummaryValidator),
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args);
    validatePage(args.paginationOpts);
    // Native pagination also includes pre-6.4 accepted orders lacking the optional fields.
    const active =
      args.sector === "cozinha" ? "kitchenActive" : "separationActive";
    const rows = await readQueuePage(
      ctx.db
        .query("catalogOperationalOrders")
        .withIndex("by_unit_state_time", (q) =>
          q.eq("unit", args.unit).eq("state", "aceito"),
        )
        .filter((q) => q.neq(q.field(active), false))
        .order("asc"),
      args,
    );
    const page = [];
    for (const row of rows.page) {
      const orderRef = { kind: "catalog" as const, requestId: row.requestId };
      if (!(await orderMatchesSearch(ctx, args.unit, orderRef, args.search)))
        continue;
      const routes = await visibleRoutes(ctx, row, args.sector, actor);
      if (!routes.length) continue;
      if (!(await linkedOrder(ctx, row._id)))
        throw new ConvexError("attendance_inconsistent_link");
      page.push(await workSummary(ctx, row, routes, args.sector));
    }
    return { ...rows, page };
  },
});
export const queue = searchableQueue(
  queueSearchArgs,
  queueSource,
  "catalog/preparation:queueSource",
);
export const pendingCount = query({
  args: accessArgs,
  returns: v.number(),
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args);
    const rows = await ctx.db
      .query("catalogOperationalOrders")
      .withIndex("by_unit_state_time", (q) =>
        q.eq("unit", args.unit).eq("state", "aceito"),
      )
      .collect();
    let count = 0;
    for (const row of rows) {
      const routes = await visibleRoutes(ctx, row, args.sector, actor);
      if (!routes.length) continue;
      const order = await linkedOrder(ctx, row._id);
      if (!order) throw new ConvexError("attendance_inconsistent_link");
      if (
        operationalProgress(order).sectors.some(
          (sector) =>
            sector.sector === args.sector &&
            routes.some(
              (route) =>
                progress(order).find((p) => p.itemKey === route.itemKey)
                  ?.state !== "complete",
            ),
        )
      )
        count++;
    }
    return count;
  },
});
export const detail = query({
  args: { ...accessArgs, orderId: v.id("catalogOperationalOrders") },
  returns: v.union(
    v.object({ ...preparationDetail.fields, summary: workSummaryValidator }),
    v.null(),
  ),
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args);
    const order = await linkedOrder(ctx, args.orderId);
    if (!order) return null;
    const routes = await visibleRoutes(ctx, order, args.sector, actor);
    if (!routes.length) return null;
    const states = progress(order);
    return {
      orderId: order._id,
      protocol: order.receipt.protocol,
      acceptedAt: order.acceptedAt,
      fulfillment: order.receipt.delivery.fulfillment,
      sector: args.sector,
      workVersion: order.workVersion ?? 0,
      summary: await workSummary(ctx, order, routes, args.sector),
      items: routes.map((route) => {
        const item = order.receipt.bag.items.find(
          (item) => item.itemKey === route.itemKey,
        );
        if (!item) throw new ConvexError("attendance_inconsistent_link");
        return {
          product: recipe(item),
          progress: states.find((item) => item.itemKey === route.itemKey)!,
        };
      }),
    };
  },
});
function eventResult(row: Doc<"catalogPreparationEvents">): PreparationEvent {
  const { _id, _creationTime, ...event } = row;
  void _id;
  void _creationTime;
  return event;
}
export const advance = mutation({
  args: {
    ...accessArgs,
    orderId: v.id("catalogOperationalOrders"),
    itemKey: v.string(),
    action: v.union(v.literal("start"), v.literal("complete")),
    expectedVersion: v.number(),
  },
  returns: v.object({
    ...preparationEvent.fields,
    completion: preparationCompletion,
  }),
  handler: async (ctx, args) => {
    const result = await advancePreparationItem(ctx, args);
    return {
      ...result,
      completion: await readPreparationCompletion(ctx, args.unit, {
        kind: "catalog",
        requestId: result.requestId,
      }),
    };
  },
});
export async function advancePreparationItem(
  ctx: MutationCtx,
  args: Access & {
    orderId: Id<"catalogOperationalOrders">;
    itemKey: string;
    action: "start" | "complete";
    expectedVersion: number;
  },
  coordinator?: Doc<"operators">,
): Promise<PreparationEvent> {
  const operator = coordinator ?? (await authorize(ctx, args));
  const order = await linkedOrder(ctx, args.orderId);
  if (!order) throw new ConvexError("preparation_unavailable");
  if (coordinator) {
    const access = await resolveOperatorSession(ctx, args.credential);
    if (
      !access ||
      access.operator._id !== coordinator._id ||
      (!access.units.includes(args.unit) && !access.units.includes("*")) ||
      (!isManagerRole(coordinator.role) &&
        !(await assignedStations(ctx, coordinator, args.unit)).includes(
          "separacao",
        ) &&
        !(await canCoordinatePaperItem(
          ctx,
          args.unit,
          { kind: "catalog", requestId: order.requestId },
          coordinator,
          args.itemKey,
          args.sector,
        )))
    )
      throw new ConvexError("client_forbidden");
  }
  const route = order.routes.find((route) => route.itemKey === args.itemKey);
  if (!route || route.sector !== args.sector)
    throw new ConvexError("client_forbidden");
  if (
    !coordinator &&
    !canWork(
      await assignedStations(ctx, operator, args.unit),
      await stationForItem(
        ctx,
        order.receipt.bag.items.find((item) => item.itemKey === route.itemKey)!
          .productId,
        route.station,
      ),
      isManagerRole(operator.role),
    )
  )
    throw new ConvexError("client_forbidden");
  if (!Number.isSafeInteger(args.expectedVersion) || args.expectedVersion < 0)
    throw new ConvexError("preparation_review_required");
  const previous = await ctx.db
    .query("catalogPreparationEvents")
    .withIndex("by_item_action_version", (q) =>
      q
        .eq("orderId", order._id)
        .eq("itemKey", args.itemKey)
        .eq("action", args.action)
        .eq("sourceVersion", args.expectedVersion),
    )
    .unique();
  if (previous) {
    if (previous.sourceVersion !== args.expectedVersion)
      throw new ConvexError("preparation_review_required");
    return eventResult(previous);
  }
  const states = progress(order);
  const current = states.find((item) => item.itemKey === args.itemKey)!;
  const expectedState = args.action === "start" ? "pending" : "in_progress";
  const workVersion = (order.workVersion ?? 0) + 1;
  if (
    current.version !== args.expectedVersion ||
    current.state !== expectedState ||
    !Number.isSafeInteger(workVersion)
  )
    throw new ConvexError("preparation_review_required");
  const role = operator.role;
  if (
    !coordinator &&
    !hasOperationalRole(operator, [
      "producao",
      "atendente",
      "caixa",
      "gerente",
    ] as const)
  )
    throw new ConvexError("client_forbidden");
  const actor: PreparationEvent["actor"] = {
    operatorId: operator._id,
    name: operator.name,
    role,
  };
  const timestamp = Date.now();
  const nextState =
    args.action === "start" ? ("in_progress" as const) : ("complete" as const);
  const next = states.map((item) =>
    item.itemKey !== args.itemKey
      ? item
      : {
          ...item,
          state: nextState,
          version: current.version + 1,
          ...(args.action === "start"
            ? { startedAt: timestamp, startedBy: actor }
            : { completedAt: timestamp, completedBy: actor }),
        },
  );
  const hasKitchen = order.routes.some((route) => route.sector === "cozinha");
  const starts =
    order.preparationStartedAt === undefined &&
    args.action === "start" &&
    (args.sector === "cozinha" || !hasKitchen);
  const ready =
    order.preparationReadyAt === undefined &&
    next.every((item) => item.state === "complete");
  if (ready && order.preparationStartedAt === undefined && !starts)
    throw new ConvexError("attendance_inconsistent_link");
  const active = (sector: "cozinha" | "atendimento") =>
    order.routes.some(
      (route) =>
        route.sector === sector &&
        next.find((item) => item.itemKey === route.itemKey)!.state !==
          "complete",
    );
  await ctx.db.patch(order._id, {
    workItems: next,
    workVersion,
    kitchenActive: active("cozinha"),
    separationActive: active("atendimento"),
    ...(starts ? { preparationStartedAt: timestamp } : {}),
    ...(ready ? { preparationReadyAt: timestamp } : {}),
  });
  const event: PreparationEvent = {
    orderId: order._id,
    requestId: order.requestId,
    itemKey: args.itemKey,
    unit: args.unit,
    origin: "catalog",
    sector: args.sector,
    mode: args.mode,
    actor,
    action: args.action,
    previousState: current.state,
    nextState,
    sourceVersion: current.version,
    version: current.version + 1,
    workVersion,
    timestamp,
  };
  await ctx.db.insert("catalogPreparationEvents", event);
  if (starts || (ready && !order.conferenceRequired))
    await ctx.db.insert("catalogOrderRequestEvents", {
      requestId: order.requestId,
      unit: args.unit,
      origin: "catalog",
      actor: { kind: "operator", ...actor },
      kind: starts ? "preparation_started" : "preparation_ready",
      version: starts ? 2 : 3,
      timestamp,
      previousStatus: starts ? "submitted" : "preparing",
      nextStatus: starts
        ? "preparing"
        : order.receipt.delivery.fulfillment === "pickup"
          ? "pickup_ready"
          : "ready",
    });
  return event;
}
