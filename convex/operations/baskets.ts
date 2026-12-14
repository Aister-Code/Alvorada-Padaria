import { readOrderHistoryPrelude } from "./orderHistoryPrelude";
import { internalQuery } from "../_generated/server";
import { searchableQueue } from "../operations/filteredQueuePage";
import {
  operationalCardProjection,
  orderMatchesSearch,
} from "../operations/orderCardHelpers";
import { hasOperationalRole } from "../auth/rolePermissions";
import { orderNoticeToken } from "./queueNoticeModel";
import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { presencialSection } from "../venda/presencialClassification";

import { dispatchForOrder } from "./dispatchContracts";
import {
  basketAction,
  basketCompletionGate,
  basketOrder,
  type BasketOrder,
} from "./basketContracts";

const access = { credential: v.string(), unit: v.string() };
type Context = QueryCtx | MutationCtx;
type Scope = { credential: string; unit: string };
async function authorize(ctx: Context, args: Scope, order?: BasketOrder) {
  const resolved = await resolveOperatorSession(ctx, args.credential);
  if (!resolved) throw new ConvexError("client_unauthenticated");
  const standard = hasOperationalRole(
    resolved.operator,
    ["gerente", "atendente", "caixa", "separacao"],
    args.unit,
  );
  const dispatch =
    !standard && order ? await dispatchForOrder(ctx, args.unit, order) : null;
  const courierOnly =
    !standard &&
    hasOperationalRole(resolved.operator, ["delivery"], args.unit) &&
    dispatch?.assignedTo === resolved.operator._id;
  if (
    !args.unit ||
    args.unit === "*" ||
    (!resolved.units.includes(args.unit) && !resolved.units.includes("*")) ||
    (!standard && !courierOnly)
  )
    throw new ConvexError("client_forbidden");
  return {
    operatorId: resolved.operator._id,
    name: resolved.operator.name,
    role: resolved.operator.role,
    courierOnly,
  };
}
function key(ref: BasketOrder) {
  return ref.kind === "catalog"
    ? `catalog:${ref.requestId}`
    : `presencial:${ref.pedidoId}`;
}
async function order(ctx: Context, unit: string, ref: BasketOrder) {
  if (ref.kind === "catalog") {
    const row = await ctx.db.get(ref.requestId);
    if (!row || row.unit !== unit) throw new ConvexError("basket_unavailable");
    const accepted = row.acceptedOrderId
      ? await ctx.db.get(row.acceptedOrderId)
      : null;
    if (
      (row.acceptedOrderId || row.attendanceState) &&
      (!accepted ||
        accepted.requestId !== row._id ||
        accepted.unit !== unit ||
        row.attendanceState !== "aceito")
    )
      throw new ConvexError("basket_unavailable");
    return {
      eligible: accepted !== null && !row.cancelled,
      number: `#${String(row.protocolNumber ?? 0).padStart(6, "0")}`,
      origin: "delivery" as const,
      customer: row.contact.name,
    };
  }
  const row = await ctx.db.get(ref.pedidoId);
  if (
    !row ||
    row.unit !== unit ||
    (!presencialSection(row) && row.modalidadeAtendimento !== "delivery")
  )
    throw new ConvexError("basket_unavailable");
  return {
    eligible:
      row.statusEntidade === "ativo" &&
      !row.adjustmentCancelled &&
      [
        "aberto",
        "reaberto",
        "enviado_producao",
        "em_producao",
        "pronto",
      ].includes(row.status),
    number: `#${row.numero}`,
    origin: presencialSection(row) ?? "delivery",
    customer: row.clienteNomeSnapshot ?? "",
  };
}
async function control(ctx: Context, unit: string, ref: BasketOrder) {
  return ctx.db
    .query("orderBasketControls")
    .withIndex("by_order", (q) => q.eq("unit", unit).eq("orderKey", key(ref)))
    .unique();
}
function publicControl(row: Doc<"orderBasketControls"> | null) {
  return row
    ? {
        id: row._id,
        state: row.state,
        version: row.version,
        numbers: row.numbers ?? [],
        issue: row.issue ?? null,
        issued: row.issued,
        returned: row.returned ?? null,
        received: row.received ?? null,
      }
    : null;
}
export const status = query({
  args: { ...access, order: basketOrder },
  handler: async (ctx, args) => {
    await authorize(ctx, args, args.order);
    const source = await order(ctx, args.unit, args.order);
    const row = await control(ctx, args.unit, args.order);
    return {
      ...source,
      historyPrelude: await readOrderHistoryPrelude(ctx, args.unit, args.order),
      basket: publicControl(row),
      basketComplete: basketCompletionGate(row),
      canManage: false,
      canReceive: false,
      canReturn: false,
      retired: true,
    };
  },
});
const listSearchArgs = {
  ...access,
  view: v.union(v.literal("pending"), v.literal("received")),
  paginationOpts: paginationOptsValidator,
  search: v.optional(v.string()),
};
export const listSource = internalQuery({
  args: listSearchArgs,
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    const result = await ctx.db
      .query("orderBasketControls")
      .withIndex("by_unit_time", (q) => q.eq("unit", args.unit))
      .order("desc")
      .paginate(args.paginationOpts);
    const searchMatches = await Promise.all(
      result.page.map((row) =>
        orderMatchesSearch(ctx, args.unit, row.order, args.search),
      ),
    );
    const rows = result.page.filter(
      (row, index) => args.view === "received" && searchMatches[index],
    );
    return {
      ...result,
      page: await Promise.all(
        rows.map(async (row) => ({
          order: row.order,
          noticeToken: await orderNoticeToken(ctx, args.unit, row.order),
          ...(await order(ctx, args.unit, row.order)),
          basket: publicControl(row)!,
          ...(await operationalCardProjection(ctx, args.unit, row.order)),
        })),
      ),
    };
  },
});
export const list = searchableQueue(
  listSearchArgs,
  listSource,
  "operations/baskets:listSource",
);
export const events = query({
  args: {
    ...access,
    order: basketOrder,
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    await authorize(ctx, args, args.order);
    await order(ctx, args.unit, args.order);
    const result = await ctx.db
      .query("orderBasketEvents")
      .withIndex("by_order_time", (q) =>
        q.eq("unit", args.unit).eq("orderKey", key(args.order)),
      )
      .order("desc")
      .paginate(args.paginationOpts);
    return {
      ...result,
      page: result.page.map((row) => ({
        id: row._id,
        action: row.action,
        actor: row.actor.name,
        at: row.at,
        note: row.note,
        previousState: row.previousState,
        nextState: row.nextState,
      })),
    };
  },
});

// Compatibility entry point: validate the order, without reading retired controls.
export async function requireBasketReceipt(
  ctx: Context,
  unit: string,
  ref: BasketOrder,
) {
  await order(ctx, unit, ref);
}
export const change = mutation({
  args: {
    ...access,
    order: basketOrder,
    action: basketAction,
    expectedVersion: v.number(),
    operationId: v.string(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await authorize(ctx, args, args.order);
    await order(ctx, args.unit, args.order);
    throw new ConvexError("basket_retired");
  },
});
