import { currentReceipt } from "../catalog/requests";
import { hasOperationalRole } from "../auth/rolePermissions";
import { ConvexError } from "convex/values";
import type { QueryCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import type { BasketOrder } from "./basketContracts";
import { dispatchForOrder } from "./dispatchContracts";
import {
  deliveryPeriod,
  type DeliveryFilters,
} from "./deliveryFilterContracts";

export async function validateDeliveryFilters(
  ctx: QueryCtx,
  unit: string,
  actor: Doc<"operators">,
  filters?: DeliveryFilters,
) {
  deliveryPeriod(filters);
  if (!filters?.courierId) return;
  if (
    hasOperationalRole(actor, ["delivery"], unit) &&
    !hasOperationalRole(actor, ["atendente", "gerente"], unit)
  ) {
    if (filters.courierId !== actor._id)
      throw new ConvexError("client_forbidden");
    return;
  }
  const courier = await ctx.db.get(filters.courierId);
  const historic = await ctx.db
    .query("orderDispatches")
    .withIndex("by_courier_state_time", (q) =>
      q.eq("unit", unit).eq("assignedTo", filters.courierId!),
    )
    .first();
  if (
    !courier ||
    (!historic &&
      (!(
        courier.role === "delivery" ||
        (
          await ctx.db
            .query("productionAssignments")
            .withIndex("by_unit_operator", (q) =>
              q.eq("unit", unit).eq("operatorRef", courier._id),
            )
            .unique()
        )?.functions?.includes("delivery")
      ) ||
        (!courier.units.includes(unit) && !courier.units.includes("*"))))
  )
    throw new ConvexError("client_forbidden");
}

// Read the original order date in every stage; assigning or paying never changes the period.
export async function matchesDeliveryFilters(
  ctx: QueryCtx,
  unit: string,
  order: BasketOrder,
  filters?: DeliveryFilters,
  dispatch?: Doc<"orderDispatches"> | null,
) {
  if (filters === undefined) return true;
  const period = deliveryPeriod(filters);
  if (filters.courierId) {
    const row =
      dispatch === undefined
        ? await dispatchForOrder(ctx, unit, order)
        : dispatch;
    if (row?.assignedTo !== filters.courierId) return false;
  }
  const row =
    order.kind === "catalog"
      ? await ctx.db.get(order.requestId)
      : await ctx.db.get(order.pedidoId);
  if (!row || row.unit !== unit) return false;
  const delivery =
    "submittedAt" in row
      ? currentReceipt(row).delivery.fulfillment === "delivery"
      : row.modalidadeAtendimento === "delivery";
  if (!delivery) return false;
  if (!period) return true;
  const at =
    "submittedAt" in row ? row.submittedAt : Date.parse(row.dataAbertura);
  return Number.isFinite(at) && at >= period.start && at < period.end;
}
