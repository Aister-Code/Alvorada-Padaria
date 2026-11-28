import { ConvexError, v } from "convex/values";
import { readPreparationCompletion } from "./preparationCompletion";
import {
  query,
  mutation,
  type QueryCtx,
  type MutationCtx,
} from "../_generated/server";
import { basketOrder, type BasketOrder } from "./basketContracts";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole, isManagerRole } from "../auth/rolePermissions";
import {
  assignedStations,
  canWork,
  stationForItem,
} from "../production/stations";
import { canReadOperationalOrder } from "./orderCardHelpers";
import { advancePreparationItem } from "../catalog/preparation";
import {
  completePresencialItem,
  startPresencialItem,
} from "../venda/presencialPreparation";
import type { Id } from "../_generated/dataModel";
type Scope = { credential: string; unit: string; order: BasketOrder };
type Step = {
  sector: "cozinha" | "atendimento";
  state: "pending" | "in_progress";
  version: number;
  orderId?: Id<"catalogOperationalOrders">;
  itemKey?: string;
  itemId?: Id<"itensPedido">;
};
const scope = { credential: v.string(), unit: v.string(), order: basketOrder };
async function digest(text: string) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)),
    ),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
}
async function plan(ctx: QueryCtx | MutationCtx, args: Scope) {
  const session = await resolveOperatorSession(ctx, args.credential);
  if (!session) throw new ConvexError("client_unauthenticated");
  if (
    !args.unit ||
    args.unit === "*" ||
    (!session.units.includes(args.unit) && !session.units.includes("*"))
  )
    throw new ConvexError("client_forbidden");
  if (!(await canReadOperationalOrder(ctx, args))) return null;
  const actor = session.operator,
    stations = await assignedStations(ctx, actor, args.unit),
    manager = isManagerRole(actor.role);
  const permitted = async (
    productId: Id<"products">,
    station: Parameters<typeof stationForItem>[2],
    sector: Step["sector"],
  ) => {
    const roles =
      args.unit !== "matriz"
        ? sector === "cozinha"
          ? ["gerente", "producao"]
          : ["gerente", "atendente"]
        : sector === "cozinha"
          ? ["gerente", "producao", "atendente", "caixa"]
          : ["gerente", "atendente", "caixa"];
    return (
      hasOperationalRole(actor, roles, args.unit) &&
      hasOperationalRole(actor, roles) &&
      (args.unit !== "matriz" ||
        (stations.some(
          (s) => (s === "separacao" ? "atendimento" : "cozinha") === sector,
        ) &&
          canWork(
            stations,
            await stationForItem(ctx, productId, station),
            manager,
          )))
    );
  };
  const steps: Step[] = [];
  let remaining = 0,
    snapshot: unknown;
  if (args.order.kind === "catalog") {
    if (args.unit !== "matriz") return null;
    const request = await ctx.db.get(args.order.requestId),
      order = request?.acceptedOrderId
        ? await ctx.db.get(request.acceptedOrderId)
        : null;
    if (
      !request ||
      request.unit !== args.unit ||
      request.cancelled ||
      request.attendanceState !== "aceito" ||
      !order ||
      order.unit !== args.unit ||
      order.requestId !== request._id ||
      order.cancelled ||
      order.state !== "aceito" ||
      order.preparationReadyAt !== undefined
    )
      return null;
    snapshot = [request, order];
    for (const route of order.routes) {
      const progress = order.workItems?.find(
        (p) => p.itemKey === route.itemKey,
      ) ?? { state: "pending" as const, version: 0 };
      if (progress.state === "complete") continue;
      remaining++;
      const item = order.receipt.bag.items.find(
        (i) => i.itemKey === route.itemKey,
      );
      if (
        item &&
        (await permitted(item.productId, route.station, route.sector))
      )
        steps.push({
          sector: route.sector,
          state: progress.state,
          version: progress.version,
          orderId: order._id,
          itemKey: route.itemKey,
        });
    }
  } else {
    const order = await ctx.db.get(args.order.pedidoId);
    if (
      !order ||
      order.unit !== args.unit ||
      order.adjustmentCancelled ||
      order.status !== "em_producao"
    )
      return null;
    const items = await ctx.db
      .query("itensPedido")
      .withIndex("by_pedido", (q) => q.eq("pedidoId", order._id))
      .collect();
    if (items.some((i) => i.unit !== args.unit)) return null;
    snapshot = [order, items];
    for (const item of items) {
      if (item.statusEntidade !== "ativo" || item.statusProducao === "pronto")
        continue;
      remaining++;
      const sector = item.presencialWorkSector;
      if (
        item.presencialSentAt === undefined ||
        item.statusProducao !== "em_producao" ||
        !sector ||
        item.presencialWorkVersion === undefined
      )
        continue;
      if (await permitted(item.produtoId, item.presencialWorkStation, sector))
        steps.push({
          sector,
          state: item.presencialPreparationWaiting ? "pending" : "in_progress",
          version: item.presencialWorkVersion,
          itemId: item._id,
        });
    }
  }
  if (!steps.length) return null;
  const action = steps.some((s) => s.state === "pending")
    ? ("start" as const)
    : ("complete" as const);
  const selected = steps.filter(
    (s) => s.state === (action === "start" ? "pending" : "in_progress"),
  );
  return {
    action,
    partial: steps.length < remaining,
    count: selected.length,
    fingerprint: await digest(
      JSON.stringify([args.order, snapshot, selected, action]),
    ),
    steps: selected,
  };
}
export const action = query({
  args: scope,
  handler: async (ctx, args) => {
    const result = await plan(ctx, args);
    if (!result) return null;
    const { steps, ...projection } = result;
    void steps;
    return projection;
  },
});
export const advance = mutation({
  args: { ...scope, fingerprint: v.string(), requestId: v.string() },
  handler: async (ctx, args) => {
    if (
      !/^[a-f0-9]{64}$/.test(args.requestId) ||
      !/^[a-f0-9]{64}$/.test(args.fingerprint)
    )
      throw new ConvexError("production_invalid");
    const current = await plan(ctx, args);
    if (!current || current.fingerprint !== args.fingerprint)
      throw new ConvexError("preparation_review_required");
    // One transaction; every item reuses the original authorization and audit handler.
    for (const step of current.steps) {
      if (step.orderId && step.itemKey)
        await advancePreparationItem(ctx, {
          credential: args.credential,
          unit: "matriz",
          mode: step.sector === "cozinha" ? "producao" : "atendimento",
          sector: step.sector,
          orderId: step.orderId,
          itemKey: step.itemKey,
          expectedVersion: step.version,
          action: current.action,
        });
      else if (step.itemId)
        await (
          current.action === "start"
            ? startPresencialItem
            : completePresencialItem
        )(ctx, {
          credential: args.credential,
          unit: args.unit,
          sector: step.sector,
          itemId: step.itemId,
          expectedVersion: step.version,
          requestId: await digest(args.requestId + step.itemId + step.version),
        });
    }
    return {
      action: current.action,
      count: current.count,
      partial: current.partial,
      completion: await readPreparationCompletion(ctx, args.unit, args.order),
    };
  },
});
