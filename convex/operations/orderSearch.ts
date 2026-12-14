import { ConvexError, v } from "convex/values";
import { paginationOptsValidator, type PaginationResult } from "convex/server";
import { internalQuery, query, type QueryCtx } from "../_generated/server";
import { basketOrder, type BasketOrder } from "./basketContracts";
import { authorize } from "../venda/presencialUtils";
import { authorizeDispatch, ownsDispatch } from "./dispatchAccess";
import {
  assignedOrderSector,
  presencialSection,
} from "../venda/presencialClassification";
import {
  customerSource,
  operationalCardSummary,
  matchOrderContact,
  normalizeOrderSearch,
  cardOrderKey,
} from "./orderCardHelpers";
import { readServiceJourney } from "./serviceJourney";
import { stageFor } from "../encomendas/orders";
import { encomendaStageNames } from "../encomendas/contracts";
import { currentReceipt } from "../catalog/requests";
import { dispatchForOrder } from "./dispatchContracts";
import { searchableQueue } from "./filteredQueuePage";
import { nameSearchPhase, type NameSearchPhase } from "../textSearch";
import {
  matchOrderProducts,
  readOrderSearchProducts,
} from "./orderProductSearch";
import {
  orderSearchScope,
  orderSearchSource,
  orderSearchEntry,
  orderSearchSources,
  orderSearchUsesNativePages,
  type OrderSearchScope,
  type OrderSearchTarget,
  type OrderSearchEntry,
} from "./orderSearchContracts";

async function access(ctx: QueryCtx, scope: OrderSearchScope) {
  const catalog = scope.context === "catalog" || scope.context === "deliveryQueue";
  if (catalog || scope.context === "dispatch") {
    if (
      catalog &&
      (scope.mode !== "atendimento" || scope.unit !== "matriz")
    )
      throw new ConvexError("client_forbidden");
    return authorizeDispatch(ctx, scope);
  }
  return authorize(ctx, scope);
}
const labels: Record<string, string> = {
  open: "Abertos",
  received: "Recebidos",
  preparing: "Em preparo",
  ready: "Prontos",
  delivery: "Entrega",
  returning: "Volta à loja",
  settlement: "Acerto",
  delivered: "Entregues",
  served: "Servidos",
  completed: "Concluídos",
  history: "Histórico",
  confirm: "A confirmar",
  scheduled: "Agendadas",
  cancelled: "Cancelados",
  assigned: "Prontos",
  en_route: "A caminho",
  finalized: "Finalizados",
};

/** Both list and opening resolve the same current facts and the same access gate. */
export async function projectOrderSearch(
  ctx: QueryCtx,
  scope: OrderSearchScope,
  order: BasketOrder,
  search?: string,
  match?: NameSearchPhase,
): Promise<OrderSearchEntry | null> {
  const actor = await access(ctx, scope);
  const inDeliveryQueue = scope.context === "deliveryQueue";
  const contact = await customerSource(ctx, scope.unit, order);
  if (!contact) return null;
  const contactMatch = matchOrderContact(
    search,
    contact.name,
    contact.phone,
    contact.protocol,
    inDeliveryQueue,
  );
  let target: OrderSearchTarget;
  const native =
    order.kind === "presencial" ? await ctx.db.get(order.pedidoId) : null;
  const journey =
    native?.status === "cancelado" && !native.adjustmentCancelled
      ? {
          stage: "cancelled" as const,
          released: false,
          physicalComplete: false,
          deliveryFollowUp: undefined,
        }
      : await readServiceJourney(ctx, scope.unit, order);
  if (order.kind === "presencial") {
    const row = await ctx.db.get(order.pedidoId);
    if (!row || row.unit !== scope.unit) return null;
    const section = presencialSection(row);
    // The Delivery attendance gate is at least as strict as the native
    // Presencial and Encomendas gate. Classification still uses the order's unit and sector.
    const context = inDeliveryQueue ? assignedOrderSector(row) : scope.context;
    if (context === "encomendas") {
      if (!row.encomenda) return null;
      target = { kind: "encomenda", stage: await stageFor(ctx, row) };
    } else if (context === "balcao" || context === "mesa" || context === "presencial") {
      if (
        !section ||
        (context !== "presencial" && section !== context)
      )
        return null;
      const stage = journey?.stage;
      target = {
        kind: "presencial",
        section,
        stage:
          stage === "open" ||
          stage === "preparing" ||
          stage === "ready" ||
          stage === "delivered" ||
          stage === "served" ||
          stage === "completed"
            ? stage
            : "history",
      };
    } else {
      if (assignedOrderSector(row) !== "delivery") return null;
      target = {
        kind: "catalog",
        stage:
          journey?.stage === "open"
            ? "received"
            : journey?.stage === "preparing" ||
                journey?.stage === "ready" ||
                journey?.stage === "delivery" ||
                journey?.stage === "completed"
              ? journey.deliveryFollowUp ?? journey.stage
              : "history",
      };
    }
  } else {
    if (
      (!inDeliveryQueue && !["catalog", "dispatch"].includes(scope.context)) ||
      scope.unit !== "matriz"
    )
      return null;
    const row = await ctx.db.get(order.requestId);
    if (!row || row.unit !== scope.unit) return null;
    if (
      scope.context === "dispatch" &&
      currentReceipt(row).delivery.fulfillment !== "delivery"
    )
      return null;
    const stage = journey?.stage;
    target = {
      kind: "catalog",
      stage:
        stage === "delivered"
          ? "ready"
          : stage === "received" ||
              stage === "preparing" ||
              stage === "ready" ||
              stage === "delivery" ||
              stage === "completed"
            ? journey?.deliveryFollowUp ?? stage
            : "history",
    };
  }
  if (scope.context === "dispatch") {
    const dispatch = await dispatchForOrder(ctx, scope.unit, order);
    ownsDispatch(actor, dispatch, scope.mode);
    if (
      scope.mode === "delivery" ||
      (dispatch && !["received", "preparing", "history"].includes(target.stage))
    ) {
      target = {
        kind: "dispatch",
        stage:
          journey?.stage === "completed"
            ? "finalized"
            : journey?.deliveryFollowUp === "settlement"
              ? "settlement"
              : (dispatch?.state ?? "assigned"),
      };
    } else if (
      (target.stage === "ready" || target.stage === "delivery") &&
      journey?.released
    ) {
      target = { kind: "dispatch", stage: "assigned" };
    }
    // Pending reception/conference belongs to the existing Matriz attendance
    // page. Never navigate a branch order into that different unit.
    if (target.kind === "catalog" && scope.unit !== "matriz") return null;
  }
  const contactRank = contactMatch?.rank ?? null;
  const productMatch =
    contactRank !== null && contactRank <= 1
      ? null
      : matchOrderProducts(
          await readOrderSearchProducts(ctx, scope.unit, order),
          search ?? "",
        );
  const productWins =
    productMatch !== null &&
    (contactRank === null || productMatch.rank < contactRank);
  const rank = productWins ? productMatch.rank : contactRank;
  if (rank === null || (match && nameSearchPhase(rank) !== match)) return null;
  const summary = await operationalCardSummary(ctx, scope.unit, order);
  if (inDeliveryQueue) delete summary.phone;
  return {
    key: cardOrderKey(order),
    order,
    protocol: contact.protocol,
    name: contact.name,
    submittedAt: contact.submittedAt,
    summary,
    target,
    stageLabel:
      target.kind === "encomenda"
        ? encomendaStageNames[target.stage]
        : journey?.stage === "draft"
          ? "Rascunho"
          : journey?.stage === "cancelled"
            ? "Cancelado"
            : target.kind === "dispatch" && target.stage === "delivered"
              ? "Volta à loja"
              : target.kind === "dispatch" && target.stage === "finalized"
                ? "Concluídos"
                : labels[target.stage],
    rank,
    ...(productWins ? { matchedProduct: productMatch.product } : {}),
    ...(inDeliveryQueue && { matchedField: productWins ? "product" as const : contactMatch?.field }),
    active: !["history", "completed", "finalized", "cancelled"].includes(
      target.stage,
    ),
    sortAt: contact.submittedAt ?? 0,
  };
}
const args = {
  ...orderSearchScope,
  source: orderSearchSource,
  search: v.optional(v.string()),
  match: v.optional(
    v.union(v.literal("direct"), v.literal("similar"), v.literal("other")),
  ),
  paginationOpts: paginationOptsValidator,
};
export const searchSource = internalQuery({
  args,
  handler: async (ctx, args) => {
    const actor = await access(ctx, args);
    normalizeOrderSearch(args.search);
    if (!orderSearchSources(args).includes(args.source))
      throw new ConvexError("client_forbidden");
    const options = { ...args.paginationOpts, maximumBytesRead: 2_000_000 };
    const orders: BasketOrder[] = [];
    let sourcePage: PaginationResult<unknown>;
    if (args.source === "presencial") {
      const data = await ctx.db
        .query("pedidos")
        .withIndex("by_unit_data", (q) => q.eq("unit", args.unit))
        .order("desc")
        .paginate(options);
      orders.push(
        ...data.page.map((row) => ({
          kind: "presencial" as const,
          pedidoId: row._id,
        })),
      );
      sourcePage = data;
    } else if (args.source === "catalog") {
      if (args.unit !== "matriz")
        return { page: [], isDone: true, continueCursor: "" };
      const data = await ctx.db
        .query("catalogOrderRequests")
        .withIndex("by_unit_status_time", (q) => q.eq("unit", "matriz"))
        .order("desc")
        .paginate(options);
      orders.push(
        ...data.page.map((row) => ({
          kind: "catalog" as const,
          requestId: row._id,
        })),
      );
      sourcePage = data;
    } else {
      const data = await ctx.db
        .query("orderDispatches")
        .withIndex("by_courier_state_time", (q) =>
          q.eq("unit", args.unit).eq("assignedTo", actor._id),
        )
        .order("desc")
        .paginate(options);
      orders.push(...data.page.map((row) => row.order));
      sourcePage = data;
    }
    const page: OrderSearchEntry[] = [];
    for (const order of orders) {
      const entry = await projectOrderSearch(
        ctx,
        args,
        order,
        args.search,
        args.match,
      );
      if (entry) page.push(entry);
    }
    if (orderSearchUsesNativePages(args)) return { ...sourcePage, page };
    return {
      page,
      isDone: sourcePage.isDone,
      continueCursor: sourcePage.continueCursor,
    };
  },
});
export const search = searchableQueue(
  args,
  searchSource,
  "operations/orderSearch:searchSource",
  orderSearchUsesNativePages,
);
export const resolve = query({
  args: { ...orderSearchScope, order: basketOrder },
  returns: v.union(orderSearchEntry, v.null()),
  handler: async (ctx, args) => {
    await access(ctx, args);
    try {
      return await projectOrderSearch(ctx, args, args.order);
    } catch (error) {
      if (error instanceof ConvexError && error.data === "client_forbidden")
        return null;
      throw error;
    }
  },
});
