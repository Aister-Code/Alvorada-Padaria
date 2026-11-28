import { ConvexError, v, type Infer } from "convex/values";
import type { Doc } from "../_generated/dataModel";
import { attendanceSector } from "./attendanceContracts";
import { preparationState } from "./preparationContracts";

export const sectorProgressValidator = v.object({
  sector: attendanceSector,
  state: preparationState,
  completedItems: v.number(),
  totalItems: v.number(),
});
export type SectorProgress = Infer<typeof sectorProgressValidator>;
export const workStateValidator = v.union(
  v.literal("cancelled"),
  v.literal("received"),
  v.literal("accepted"),
  v.literal("preparing"),
  v.literal("ready"),
);
export function operationalProgress(
  order: Doc<"catalogOperationalOrders"> | null,
) {
  if (!order)
    return { workState: "received" as const, sectors: [] as SectorProgress[] };
  if (order.cancelled)
    return { workState: "cancelled" as const, sectors: [] as SectorProgress[] };
  const states =
    order.workItems ??
    order.routes.map((route) => ({
      itemKey: route.itemKey,
      state: "pending" as const,
    }));
  if (
    !order.routes.length ||
    states.length !== order.routes.length ||
    new Set(states.map((item) => item.itemKey)).size !== states.length ||
    !order.routes.every((route) =>
      states.some((item) => item.itemKey === route.itemKey),
    )
  )
    throw new ConvexError("attendance_inconsistent_link");
  const sectors: SectorProgress[] = [];
  for (const sector of ["cozinha", "atendimento"] as const) {
    const routes = order.routes.filter((route) => route.sector === sector);
    if (!routes.length) continue;
    const items = routes.map((route) =>
      states.find((item) => item.itemKey === route.itemKey)!,
    );
    const completedItems = items.filter(
      (item) => item.state === "complete",
    ).length;
    sectors.push({
      sector,
      completedItems,
      totalItems: items.length,
      state:
        completedItems === items.length
          ? "complete"
          : items.some((item) => item.state !== "pending")
            ? "in_progress"
            : "pending",
    });
  }
  // Readiness is a recorded fact, never inferred solely from the destination.
  return {
    sectors,
    workState:
      order.preparationReadyAt !== undefined
        ? ("ready" as const)
        : sectors.some((sector) => sector.state !== "pending") ||
            order.preparationStartedAt !== undefined
          ? ("preparing" as const)
          : ("accepted" as const),
  };
}

export const orderUpdateValidator = v.object({
  key: v.string(),
  protocol: v.string(),
  timestamp: v.number(),
  kind: v.union(
    v.literal("changed"),
    v.literal("cancelled"),
    v.literal("received"),
    v.literal("accepted"),
    v.literal("start"),
    v.literal("complete"),
    v.literal("ready"),
  ),
  sector: v.union(attendanceSector, v.null()),
});
export type OrderUpdate = Infer<typeof orderUpdateValidator>;
export function latestOrderUpdate(
  row: Doc<"catalogOrderRequests">,
  order: Doc<"catalogOperationalOrders"> | null,
  protocol: string,
  event: Doc<"catalogPreparationEvents"> | null = null,
): OrderUpdate {
  let latest: OrderUpdate = {
    key: `${row._id}:received`,
    protocol,
    timestamp: row.submittedAt,
    kind: "received",
    sector: null,
  };
  if (!order) return latest;
  latest = {
    key: `${row._id}:accepted`,
    protocol,
    timestamp: order.acceptedAt,
    kind: "accepted",
    sector: null,
  };
  if (event) {
    const route = [...order.routes, ...(order.originalRoutes ?? [])].find(
      (route) => route.itemKey === event.itemKey,
    );
    if (
      event.unit !== row.unit ||
      event.requestId !== row._id ||
      event.orderId !== order._id ||
      route?.sector !== event.sector
    )
      throw new ConvexError("attendance_inconsistent_link");
    latest = {
      key: event._id,
      protocol,
      timestamp: event.timestamp,
      kind: event.action,
      sector: event.sector,
    };
  }
  if (
    order.preparationReadyAt !== undefined &&
    order.preparationReadyAt >= latest.timestamp
  )
    latest = {
      key: `${row._id}:ready`,
      protocol,
      timestamp: order.preparationReadyAt,
      kind: "ready",
      sector: null,
    };
  return latest;
}
