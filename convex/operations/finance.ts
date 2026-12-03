import { readQueuePage } from "./filteredQueuePage";
import { readOrderHistoryPrelude } from "./orderHistoryPrelude";
import { currentReceipt } from "../catalog/requests";
import { internalMutation, internalQuery } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import { searchableQueue } from "../operations/filteredQueuePage";
import {
  operationalCardProjection,
  orderMatchesSearch,
} from "../operations/orderCardHelpers";
import { ConvexError, v, type Infer } from "convex/values";
import {
  tableParticipant,
  tableSplitProgress,
  validTableShares,
  participantReceived,
} from "./tableSplitContracts";
import { orderNoticeToken } from "./queueNoticeModel";
import { makeFunctionReference, paginationOptsValidator } from "convex/server";
import {
  mutation,
  query,
  type QueryCtx,
  type MutationCtx,
} from "../_generated/server";
import { resolveOperatorSession } from "../auth/sessionUtils";
import {
  paymentEquipment,
  resolvePaymentEquipment,
  settlementEquipmentStatus,
} from "./terminals";
import {
  deliveryPixConfigured,
  latestDeliveryPix,
  pendingDeliveryPix,
} from "./deliveryPixContracts";
import {
  receiptPolicy,
  requireReceivingMethods,
} from "../business/receivingSetup";
import { postAccounting, postPaymentFee } from "./accountingHelpers";
import { paymentAccount, pixAccounts, refundAccount } from "./accountingPaymentLinks";
import { assertDrawerAvailable, drawerIsClosing, isDrawerAction } from "./cashShiftLedger";
import {
  paymentFeeInput,
  originalCardPayments,
} from "./deliveryRefundContracts";
import { readOrderCharges } from "./orderDeliveryFees";
import { linkRefundCompletion, refundStage, refundCauses } from "./refundModel";
import { recordConferenceService } from "./fulfillment";
import { hasOperationalRole, isManagerRole } from "../auth/rolePermissions";
import { basketOrder, type BasketOrder } from "./basketContracts";
import { dispatchForOrder, dispatchKey } from "./dispatchContracts";
import { deliveryFilters } from "./deliveryFilterContracts";
import {
  matchesDeliveryFilters,
  validateDeliveryFilters,
} from "./deliveryFilters";
import {
  financeAction,
  paymentInput,
  expectedCash,
  settlementRequired,
  netReceived,
  totalFunds,
} from "./financeContracts";
import {
  financialRecord,
  financialSource,
  financialCompletion,
  deliveryFollowUpStage,
  postOrderSale,
  syncFinancialCompletion,
  validateComandaClosing,
} from "./financeHelpers";

const scope = {
  credential: v.string(),
  unit: v.string(),
  mode: v.union(
    v.literal("atendimento"),
    v.literal("delivery"),
    v.literal("caixa"),
  ),
};
type Scope = {
  credential: string;
  unit: string;
  mode: "atendimento" | "delivery" | "caixa";
};
type Ctx = QueryCtx | MutationCtx;
export async function authorize(ctx: Ctx, args: Scope, order?: BasketOrder) {
  const resolved = await resolveOperatorSession(ctx, args.credential);
  if (!resolved) throw new ConvexError("client_unauthenticated");
  const roles =
    args.mode === "caixa"
      ? ["gerente", "caixa"]
      : args.mode === "delivery"
        ? ["gerente", "delivery"]
        : ["gerente", "atendente"];
  if (
    !hasOperationalRole(resolved.operator, roles, args.unit) ||
    !args.unit ||
    args.unit === "*" ||
    (!resolved.units.includes(args.unit) && !resolved.units.includes("*"))
  )
    throw new ConvexError("client_forbidden");
  if (
    order &&
    args.mode === "delivery" &&
    !isManagerRole(resolved.operator.role)
  ) {
    const dispatch = await dispatchForOrder(ctx, args.unit, order);
    if (!dispatch || dispatch.assignedTo !== resolved.operator._id)
      throw new ConvexError("client_forbidden");
  }
  return resolved.operator;
}
function cents(value: number | undefined) {
  if (
    value === undefined ||
    !Number.isSafeInteger(value) ||
    value < 0 ||
    value > 1_000_000_000
  )
    throw new ConvexError("finance_invalid");
  return value;
}
async function details(ctx: Ctx, args: Scope, order: BasketOrder, includeSettlementBlocker = false) {
  await authorize(ctx, args, order);
  const source = await financialSource(ctx, args.unit, order);
  const record = await financialRecord(ctx, args.unit, order);
  const dispatch = source.delivery
    ? await dispatchForOrder(ctx, args.unit, order)
    : null;
  const pix = source.delivery
    ? await latestDeliveryPix(ctx, args.unit, order)
    : null;
  const completed = await financialCompletion(
    ctx,
    args.unit,
    order,
    record,
    source,
  );
  const bankAccounts = await pixAccounts(ctx);
  return {
    order,
    ...(bankAccounts.length ? { pixAccounts: bankAccounts } : {}),
    ...(await operationalCardProjection(ctx, args.unit, order)),
    noticeToken: await orderNoticeToken(ctx, args.unit, order),
    ...source,
    receivingPolicy: await receiptPolicy(
      ctx,
      args.unit,
      order,
      record,
      source.preference,
      source.paymentPlan,
    ),
    preference: record?.paymentPreference?.method ?? source.preference,
    paymentPlan: record?.paymentPreference?.portions ?? source.paymentPlan,
    record,
    splitProgress: tableSplitProgress(record, source.totalCents),
    balanceCents: source.totalCents - netReceived(record),
    charges: await readOrderCharges(ctx, args.unit, order),
    refundStatus: refundStage(record, source.totalCents),
    expectedCashCents: record ? expectedCash(record) : 0,
    settlementRequired: record ? settlementRequired(record) : false,
    ...(includeSettlementBlocker && args.mode === "caixa" && source.delivery && !completed ? {
      settlementBlocker: await drawerIsClosing(ctx, args.unit) ? "cash_shift_in_closing"
        : await readDeliverySettlementBlocker(ctx, args.unit, order, dispatch, record, source.cancelled),
    } : {}),
    assignedName: dispatch?.assignedName ?? null,
    physicalConfirmed: source.delivery
      ? dispatch?.state === "delivered"
      : Boolean(
          source.ready &&
          (source.conferenceRequired
            ? source.service
            : record?.served || source.service),
        ),
    dispatchState: dispatch?.state ?? null,
    ...(args.mode === "delivery" && dispatch?.outingKey ? { outingKey: dispatch.outingKey } : {}),
    returnRequired: Boolean(dispatch?.outingKey && !source.cancelled),
    storeReturn: dispatch?.storeReturn ?? null,
    deliveryFollowUp:
      completed || source.cancelled ? null : deliveryFollowUpStage(dispatch),
    basketPending: false,
    completion: { completed, at: record?.finalized?.at ?? null },
    dispatchIssue: dispatch?.issue ?? null,
    deliveryPix: pix
      ? { state: pix.state, account: pix.account, amountCents: pix.amountCents }
      : null,
    requiresLinkedTerminal: Boolean(
      args.unit === "matriz" && dispatch?.departed && !dispatch.storeReturn,
    ),
    equipment: await paymentEquipment(
      ctx,
      { ...args, order },
      record?.receipt?.courierId ??
        (dispatch?.departed && !dispatch.storeReturn
          ? dispatch.assignedTo
          : undefined),
    ),
  };
}
export const detail = query({
  args: { ...scope, order: basketOrder },
  handler: async (ctx, args) => {
    const detail = await details(ctx, args, args.order, true);
    return {
      ...detail,
      historyPrelude: await readOrderHistoryPrelude(ctx, args.unit, args.order),
    };
  },
});

export const paymentAttemptStatus = query({
  args: { ...scope, order: basketOrder, operationId: v.string() },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args, args.order);
    await financialSource(ctx, args.unit, args.order);
    if (!/^[a-f0-9]{64}$/.test(args.operationId)) throw new ConvexError("finance_invalid");
    const attempt = await ctx.db.query("orderFinancialOperations").withIndex("by_operation", q =>
      q.eq("actorId", actor._id).eq("unit", args.unit).eq("operationId", args.operationId)).unique();
    const orderKey = dispatchKey(args.order);
    if (attempt) {
      if (attempt.orderKey !== orderKey) throw new ConvexError("finance_operation_conflict");
      return { version: attempt.version };
    }
    const items = await ctx.db.query("orderItemSettlements").withIndex("by_operation", q =>
      q.eq("actorId", actor._id).eq("unit", args.unit).eq("operationId", args.operationId)).unique();
    if (!items) return null;
    if (items.orderKey !== orderKey) throw new ConvexError("finance_operation_conflict");
    return { version: items.throughVersion };
  },
});

/** DEC-CATALOGO-588/589: regularização autorizada do pedido 000002 da Matriz. */
export const closeReturnedPrepaid000002 = internalMutation({
  args: {
    expectedDispatchVersion: v.number(),
    expectedFinanceVersion: v.number(),
  },
  handler: async (ctx, args) => {
    const unit = "matriz";
    const request = await ctx.db
      .query("catalogOrderRequests")
      .withIndex("by_protocol", (q) =>
        q.eq("unit", unit).eq("protocolNumber", 2),
      )
      .unique();
    if (!request) throw new ConvexError("finance_unavailable");
    const order = { kind: "catalog" as const, requestId: request._id };
    const record = await financialRecord(ctx, unit, order);
    if (
      record?.prepaidClosed &&
      (await financialCompletion(ctx, unit, order, record))
    )
      return { completed: true, alreadyCompleted: true };

    const dispatch = await dispatchForOrder(ctx, unit, order);
    if (
      !dispatch?.storeReturn ||
      !record ||
      dispatch.version !== args.expectedDispatchVersion ||
      record.version !== args.expectedFinanceVersion
    )
      throw new ConvexError("finance_conflict");

    const existingSale = await ctx.db
      .query("orderFinancialSales")
      .withIndex("by_order", (q) =>
        q.eq("unit", unit).eq("orderKey", record.orderKey),
      )
      .first();
    if (existingSale) throw new ConvexError("finance_already_closed");

    await syncFinancialCompletion(ctx, unit, order, dispatch.storeReturn, true);
    const closed = await financialRecord(ctx, unit, order);
    if (
      !closed?.prepaidClosed ||
      !(await financialCompletion(ctx, unit, order, closed))
    )
      throw new ConvexError("finance_invalid_state");
    return { completed: true, alreadyCompleted: false };
  },
});
export const counts = query({
  args: { ...scope, filters: v.optional(deliveryFilters) },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args);
    await validateDeliveryFilters(ctx, args.unit, actor, args.filters);
    const courierId =
      args.mode === "delivery" && !isManagerRole(actor.role)
        ? actor._id
        : args.filters?.courierId;
    const rows = courierId
      ? await ctx.db
          .query("orderDispatches")
          .withIndex("by_courier_state_time", (q) =>
            q.eq("unit", args.unit).eq("assignedTo", courierId),
          )
          .collect()
      : await ctx.db
          .query("orderDispatches")
          .withIndex("by_unit_state_time", (q) => q.eq("unit", args.unit))
          .collect();
    const result = {
      assigned: 0,
      en_route: 0,
      delivered: 0,
      settlement: 0,
      finalized: 0,
    };
    for (const row of rows) {
      if (
        !(await matchesDeliveryFilters(
          ctx,
          args.unit,
          row.order,
          args.filters,
          row,
        ))
      )
        continue;
      if (row.state === "assigned") {
        const source = await financialSource(ctx, args.unit, row.order);
        if (source.conferenceRequired && !source.ready) continue;
      }
      if (row.state !== "delivered" && !row.cancelledReturn) {
        result[row.state]++;
      } else if (!(await financialCompletion(ctx, args.unit, row.order))) {
        const stage = deliveryFollowUpStage(row);
        if (stage === "returning") result.delivered++;
        else if (stage === "settlement" || row.cancelledReturn)
          result.settlement++;
      }
    }
    if (args.mode !== "delivery") {
      const catalog =
        args.unit === "matriz"
          ? await ctx.db
              .query("catalogOperationalOrders")
              .withIndex("by_unit_state_time", (q) =>
                q.eq("unit", "matriz").eq("state", "aceito"),
              )
              .collect()
          : [];
      const pdv = await ctx.db
        .query("pedidos")
        .withIndex("by_unit_status", (q) =>
          q.eq("unit", args.unit).eq("status", "pronto"),
        )
        .collect();
      for (const row of catalog) {
        const order = { kind: "catalog" as const, requestId: row.requestId };
        const request = await ctx.db.get(row.requestId);
        if (
          (request
            ? currentReceipt(request).delivery.fulfillment
            : undefined) === "delivery" &&
          (await matchesDeliveryFilters(
            ctx,
            args.unit,
            order,
            args.filters,
            null,
          )) &&
          (await financialSource(ctx, args.unit, order)).ready &&
          !(await dispatchForOrder(ctx, args.unit, order))
        )
          result.assigned++;
      }
      for (const row of pdv)
        if (
          row.statusEntidade === "ativo" &&
          row.modalidadeAtendimento === "delivery" &&
          (await matchesDeliveryFilters(
            ctx,
            args.unit,
            { kind: "presencial", pedidoId: row._id },
            args.filters,
            null,
          )) &&
          !(await dispatchForOrder(ctx, args.unit, {
            kind: "presencial",
            pedidoId: row._id,
          }))
        )
          result.assigned++;
      const finalized = await ctx.db
        .query("orderFinancialRecords")
        .withIndex("by_unit_state", (q) => q.eq("unit", args.unit))
        .filter((q) =>
          q.or(
            q.eq(q.field("state"), "settled"),
            q.eq(q.field("state"), "finalized"),
          ),
        )
        .collect();
      for (const row of finalized)
        if (
          (await matchesDeliveryFilters(
            ctx,
            args.unit,
            row.order,
            args.filters,
          )) &&
          (await financialCompletion(ctx, args.unit, row.order, row))
        )
          result.finalized++;
    } else {
      for (const row of rows)
        if (
          (await matchesDeliveryFilters(
            ctx,
            args.unit,
            row.order,
            args.filters,
            row,
          )) &&
          (await financialCompletion(ctx, args.unit, row.order))
        )
          result.finalized++;
    }
    return result;
  },
});
const queueSearchArgs = {
  ...scope,
  view: v.union(
    v.literal("receivable"),
    v.literal("check"),
    v.literal("settlement"),
    v.literal("finalized"),
    v.literal("comandas"),
    v.literal("completion"),
  ),
  paginationOpts: paginationOptsValidator,
  filters: v.optional(deliveryFilters),
  search: v.optional(v.string()),
  refundsOnly: v.optional(v.boolean()),
};
export const queueSource = internalQuery({
  args: { ...queueSearchArgs, readAllForNotices: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args);
    await validateDeliveryFilters(ctx, args.unit, actor, args.filters);
    if (args.refundsOnly && (args.view !== "check" || args.mode !== "caixa"))
      throw new ConvexError("client_forbidden");
    if (["comandas", "completion"].includes(args.view) && args.mode !== "caixa")
      throw new ConvexError("client_forbidden");
    const load = async (orders: BasketOrder[]) => {
      const selected = [];
      for (const order of orders)
        if (
          (await orderMatchesSearch(ctx, args.unit, order, args.search)) &&
          (await matchesDeliveryFilters(ctx, args.unit, order, args.filters))
        ) {
          const detail = await details(ctx, args, order);
          if (!args.refundsOnly || detail.refundStatus) selected.push(detail);
        }
      return selected;
    };
    if (
      !Number.isSafeInteger(args.paginationOpts.numItems) ||
      args.paginationOpts.numItems < 1 ||
      args.paginationOpts.numItems > 100
    )
      throw new ConvexError("tracking_invalid_pagination");
    // Couriers paginate only their own assignments, never a general ledger.
    if (args.mode === "delivery") {
      const page = await readQueuePage(
        ctx.db
          .query("orderDispatches")
          .withIndex("by_courier_state_time", (q) =>
            q.eq("unit", args.unit).eq("assignedTo", actor._id),
          )
          .order("desc"),
        args,
      );
      const rows = await load(
        page.page
          .filter((row) => row.state === "delivered" || row.cancelledReturn)
          .map((row) => row.order),
      );
      return {
        ...page,
        page: rows.filter((row) =>
          args.view === "finalized"
            ? row.completion.completed
            : !row.completion.completed &&
              (args.view !== "settlement" ||
                row.deliveryFollowUp !== "returning"),
        ),
      };
    }
    if (args.view === "comandas") {
      if (args.unit !== "matriz")
        return { page: [], continueCursor: "", isDone: true };
      const page = await readQueuePage(
        ctx.db
          .query("presencialComandas")
          .withIndex("by_unit", (q) => q.eq("unit", args.unit))
          .order("asc"),
        args,
      );
      return {
        ...page,
        page: await load(
          page.page
            .filter((row) => row.state === "fechamento" && !row.released)
            .map((row) => ({
              kind: "presencial" as const,
              pedidoId: row.pedidoId,
            })),
        ),
      };
    }
    if (args.view === "receivable") {
      if (args.unit !== "matriz")
        return { page: [], continueCursor: "", isDone: true };
      const page = await readQueuePage(
        ctx.db
          .query("catalogOrderRequests")
          .withIndex("by_unit_attendance_time", (q) =>
            q.eq("unit", "matriz").eq("attendanceState", "aceito"),
          )
          .order("asc"),
        args,
      );
      const rows = await load(
        page.page.map((row) => ({ kind: "catalog", requestId: row._id })),
      );
      return {
        ...page,
        page: rows.filter((row) => !row.cancelled && row.balanceCents > 0),
      };
    }
    if (args.view === "settlement") {
      const page = await readQueuePage(
        ctx.db
          .query("orderDispatches")
          .withIndex("by_unit_state_time", (q) => q.eq("unit", args.unit))
          .order("asc"),
        args,
      );
      const rows = await load(
        page.page
          .filter((row) => row.state === "delivered" || row.cancelledReturn)
          .map((row) => row.order),
      );
      return {
        ...page,
        page: rows.filter(
          (row) =>
            !row.completion.completed && row.deliveryFollowUp !== "returning",
        ),
      };
    }
    const selectedState =
      args.view === "finalized"
        ? null
        : args.view === "completion"
          ? "settled"
          : "pending";
    const query = ctx.db
      .query("orderFinancialRecords")
      .withIndex("by_unit_state", (q) =>
        selectedState === null
          ? q.eq("unit", args.unit)
          : q.eq("unit", args.unit).eq("state", selectedState),
      );
    const page = await readQueuePage(
      (selectedState === null
        ? query.filter((q) =>
            q.or(
              q.eq(q.field("state"), "settled"),
              q.eq(q.field("state"), "finalized"),
            ),
          )
        : query
      ).order("desc"),
      args,
    );
    const rows = await load(page.page.map((row) => row.order));
    return {
      ...page,
      page: rows.filter((row) =>
        args.view === "finalized"
          ? row.completion.completed
          : args.view === "completion"
            ? !row.completion.completed
            : Boolean(
                row.record?.receipt ||
                row.record?.fund ||
                row.cancelled ||
                (row.record?.adjustmentVersion && row.totalCents === 0),
              ),
      ),
    };
  },
});
export const queue = searchableQueue(
  queueSearchArgs,
  queueSource,
  "operations/finance:queueSource",
);

const settlementOutingArgs = {
  credential: v.string(),
  unit: v.string(),
  paginationOpts: paginationOptsValidator,
  filters: v.optional(deliveryFilters),
  search: v.optional(v.string()),
};

function returnedForSettlement(row: Doc<"orderDispatches">) {
  return Boolean(
    row.cancelledReturn ||
    (row.state === "delivered" && (row.storeReturn || !row.outingKey)),
  );
}

async function settlementMembers(ctx: Ctx, anchor: Doc<"orderDispatches">) {
  if (!anchor.outingKey) return [anchor];
  const members = await ctx.db
    .query("orderDispatches")
    .withIndex("by_outing", (q) =>
      q.eq("unit", anchor.unit).eq("outingKey", anchor.outingKey),
    )
    .collect();
  return members.filter((row) => row.assignedTo === anchor.assignedTo);
}

export const courierSettlementSummary = query({
  args: { credential: v.string(), unit: v.string(), order: basketOrder },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, { ...args, mode: "delivery" }, args.order);
    const anchor = await dispatchForOrder(ctx, args.unit, args.order);
    if (!anchor || anchor.assignedTo !== actor._id || !returnedForSettlement(anchor)) return null;
    const members = (await settlementMembers(ctx, anchor)).filter(returnedForSettlement);
    const orders = await Promise.all(members.map(async (member) => {
      const [source, record] = await Promise.all([
        financialSource(ctx, args.unit, member.order),
        financialRecord(ctx, args.unit, member.order),
      ]);
      const completed = await financialCompletion(ctx, args.unit, member.order, record, source);
      return {
        key: dispatchKey(member.order),
        number: source.number,
        customer: source.customer,
        cashToCheck: !completed && record && settlementRequired(record)
          ? expectedCash(record) : 0,
      };
    }));
    const departures = members.flatMap((member) => member.departed ? [member.departed.at] : []);
    return {
      departedAt: departures.length ? Math.min(...departures) : null,
      cashToCheck: orders.reduce((sum, order) => sum + order.cashToCheck, 0),
      orders,
    };
  },
});

/** DEC-CATALOGO-630: a courier can read their own outing before and after return. */
export const courierHomeSettlement = query({
  args: { credential: v.string(), unit: v.string(), order: basketOrder },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, { ...args, mode: "delivery" }, args.order);
    const anchor = await dispatchForOrder(ctx, args.unit, args.order);
    if (!anchor || anchor.assignedTo !== actor._id || anchor.state !== "delivered") return null;
    const members = (await settlementMembers(ctx, anchor))
      .filter((member) => member.departed || returnedForSettlement(member));
    const orders = await Promise.all(members.map(async (member) => {
      const [source, record] = await Promise.all([
        financialSource(ctx, args.unit, member.order),
        financialRecord(ctx, args.unit, member.order),
      ]);
      const completed = await financialCompletion(ctx, args.unit, member.order, record, source);
      const balanceCents = source.totalCents - netReceived(record);
      const pending = !completed && !source.cancelled;
      const cashCents = !completed && record && settlementRequired(record) ? expectedCash(record) : 0;
      const fundCents = record ? Math.min(cashCents, totalFunds(record)) : 0;
      return {
        order: member.order,
        number: source.number,
        customer: source.customer,
        equipmentNames: [
          ...(member.equipment ?? []),
          ...[record?.receipt, ...(record?.supplements ?? [])].flatMap((payment) =>
            payment?.equipment ? [payment.equipment] : []),
        ].map((terminal) => terminal.name),
        payments: receivedByMethod(record),
        balanceCents: pending ? balanceCents : 0,
        issue: pending
          ? record?.issue ?? (balanceCents > 0 ? member.paymentFailure?.note : undefined) ?? member.issue ?? null
          : null,
        needsAction: pending && member.state === "delivered" &&
          (balanceCents !== 0 || Boolean(record && settlementRequired(record))),
        presented: Boolean(record?.presented),
        cashCents,
        fundCents,
      };
    }));
    return {
      courier: anchor.assignedName,
      returned: Boolean(anchor.storeReturn || !anchor.outingKey),
      equipmentNames: [...new Set(orders.flatMap((order) => order.equipmentNames))],
      orders: orders.map(({ equipmentNames: _equipment, ...order }) => order),
    };
  },
});

function receivedByMethod(record: Doc<"orderFinancialRecords"> | null) {
  const received = new Map<"cash" | "pix" | "credit" | "debit", number>();
  for (const payment of [record?.receipt, ...(record?.supplements ?? [])]) {
    if (payment)
      received.set(
        payment.method,
        (received.get(payment.method) ?? 0) + payment.amountCents,
      );
  }
  for (const refund of record?.refunds ?? []) {
    received.set(
      refund.method,
      (received.get(refund.method) ?? 0) - refund.amountCents,
    );
  }
  return [...received].flatMap(([method, amountCents]) =>
    amountCents > 0 ? [{ method, amountCents }] : [],
  );
}

const outingReviewArgs = {
  credential: v.string(),
  unit: v.string(),
  order: basketOrder,
};
const waitingForEquipment = (
  item: Awaited<ReturnType<typeof settlementEquipmentStatus>>[number],
) =>
  item.orders.length > 0 &&
  item.status !== "kept" &&
  item.status !== "returned";

async function readDeliverySettlementBlocker(
  ctx: Ctx,
  unit: string,
  order: BasketOrder,
  dispatch: Doc<"orderDispatches"> | null,
  record: Doc<"orderFinancialRecords"> | null,
  cancelled: boolean,
) {
  if (dispatch?.outingKey && !dispatch.storeReturn && !cancelled)
    return "finance_settlement_return_pending";
  if (dispatch?.storeReturn) {
    const equipment = (await settlementEquipmentStatus(ctx, unit, order)).find(item =>
      waitingForEquipment(item) && item.orders.some(linked => linked.key === dispatch.orderKey));
    if (equipment?.status === "pending") return "finance_settlement_equipment_pending";
    if (equipment?.status === "ready") return "finance_settlement_equipment_decision";
    if (equipment) return "finance_settlement_equipment_unavailable";
  }
  if (record && settlementRequired(record) && !record.presented) return "finance_settlement_presentation_pending";
  return null;
}

async function readOutingReview(ctx: Ctx, unit: string, order: BasketOrder) {
  const anchor = await dispatchForOrder(ctx, unit, order);
  if (!anchor || !returnedForSettlement(anchor)) return null;
  const members = await settlementMembers(ctx, anchor);
  const returned = members.filter(returnedForSettlement);
  const terminalOrder = returned.find(
    (row) => row.storeReturn && !row.cancelledReturn,
  );
  const equipment = terminalOrder
    ? await settlementEquipmentStatus(ctx, unit, terminalOrder.order)
    : [];
  const waitingEquipment = equipment.filter(waitingForEquipment);
  const orders = await Promise.all(
    members.map(async (member) => {
      const [source, record, pix] = await Promise.all([
        financialSource(ctx, unit, member.order).catch((error: unknown) => {
          if (
            error instanceof ConvexError &&
            error.data === "finance_unavailable"
          )
            return null;
          throw error;
        }),
        financialRecord(ctx, unit, member.order),
        latestDeliveryPix(ctx, unit, member.order),
      ]);
      if (!source) return null;
      const completed = await financialCompletion(
        ctx,
        unit,
        member.order,
        record,
        source,
      );
      const balanceCents = source.totalCents - netReceived(record);
      const checkCashCents = record && !completed ? expectedCash(record) : 0;
      const cashCents =
        record && settlementRequired(record) ? checkCashCents : 0;
      const received = receivedByMethod(record);
      const equipmentPending = waitingEquipment.some((item) =>
        item.orders.some((linked) => linked.key === member.orderKey),
      );
      const differenceCents = record?.checked?.differenceCents ?? 0;
      const problem = completed
        ? null
        : !returnedForSettlement(member)
          ? "Aguardando volta à loja"
          : equipmentPending
            ? "Aguardando decisão ou devolução da maquineta"
            : member.issue || record?.issue
              ? "Problema registrado no pedido"
              : balanceCents > 0
                ? "Pagamento pendente"
                : balanceCents < 0
                  ? "Devolução de valor pendente"
                  : pendingDeliveryPix(pix?.state)
                    ? "Pix em verificação"
                    : differenceCents
                      ? "Diferença no acerto"
                      : record &&
                          settlementRequired(record) &&
                          !record.presented
                        ? "Aguardando apresentação do acerto"
                        : !source.delivery ||
                            source.cancelled ||
                            source.credit?.needsReview ||
                            source.comanda ||
                            (checkCashCents > 0 && cashCents === 0) ||
                            !record?.receipt ||
                            record.paymentReview ||
                            record.adjustmentVersion ||
                            record.saleId
                          ? "Conferência individual necessária"
                          : null;
      return {
        order: member.order,
        number: source.number,
        customer: source.customer,
        version: record?.version ?? 0,
        dispatchVersion: member.version,
        received,
        cashCents,
        cashFund: record && !completed ? totalFunds(record) : 0,
        differenceCents,
        completed,
        problem,
      };
    }),
  );
  const availableOrders = orders.filter((row) => row !== null);
  if (!availableOrders.length) return null;
  const allReturned = members.every(returnedForSettlement);
  return {
    courier: anchor.assignedName,
    label: availableOrders[0].number,
    orders: availableOrders,
    equipment,
    equipmentOrder: terminalOrder?.order ?? null,
    equipmentPending: waitingEquipment.length > 0,
    released:
      allReturned &&
      availableOrders.every((row) => row.completed) &&
      !waitingEquipment.length,
    snapshot: JSON.stringify([
      anchor.outingKey ?? anchor._id,
      allReturned,
      availableOrders.map((row) => [
        dispatchKey(row.order),
        row.version,
        row.dispatchVersion,
        row.completed,
        row.problem,
        row.cashCents,
        row.received,
      ]),
      equipment.map(({ id, version, status }) => [id, version, status]),
    ]),
  };
}

export const settlementOutingReview = query({
  args: outingReviewArgs,
  handler: async (ctx, args) => {
    await authorize(ctx, { ...args, mode: "caixa" });
    return readOutingReview(ctx, args.unit, args.order);
  },
});

export async function courierSettlementPending(
  ctx: Ctx,
  departure: Doc<"orderDispatches">,
) {
  const { unit, assignedTo } = departure;
  const active = await ctx.db
    .query("orderDispatches")
    .withIndex("by_courier_return", (q) =>
      q.eq("unit", unit).eq("assignedTo", assignedTo).eq("returnOpen", true),
    )
    .first();
  if (active) return false;
  const latest = await ctx.db
    .query("orderDispatches")
    .withIndex("by_courier_store_return", (q) =>
      q.eq("unit", unit).eq("assignedTo", assignedTo).gt("storeReturn.at", 0),
    )
    .order("desc")
    .first();
  if (!latest?.outingKey) return false;
  const review = await readOutingReview(ctx, unit, latest.order);
  return review !== null && !review.released;
}

export const settlementOutingSource = internalQuery({
  args: settlementOutingArgs,
  handler: async (ctx, args) => {
    const cashScope = { ...args, mode: "caixa" as const };
    const actor = await authorize(ctx, cashScope);
    await validateDeliveryFilters(ctx, args.unit, actor, args.filters);
    if (
      !Number.isSafeInteger(args.paginationOpts.numItems) ||
      args.paginationOpts.numItems < 1 ||
      args.paginationOpts.numItems > 20
    )
      throw new ConvexError("tracking_invalid_pagination");
    const page = await ctx.db
      .query("orderDispatches")
      .withIndex("by_unit_state_time", (q) => q.eq("unit", args.unit))
      .filter((q) =>
        q.or(
          q.neq(q.field("cancelledReturn"), undefined),
          q.and(
            q.eq(q.field("state"), "delivered"),
            q.or(
              q.neq(q.field("storeReturn"), undefined),
              q.eq(q.field("outingKey"), undefined),
            ),
          ),
        ),
      )
      .order("desc")
      .paginate(args.paginationOpts);
    const outings = new Map<string, Doc<"orderDispatches">[]>();
    const groups = [];
    for (const dispatch of page.page) {
      const key = dispatch.outingKey ?? dispatch._id;
      let members = outings.get(key);
      if (!members) {
        members = await settlementMembers(ctx, dispatch);
        outings.set(key, members);
      }
      const returned = members.filter(returnedForSettlement);
      if (returned[0]?._id !== dispatch._id) continue;
      if (args.search?.trim() || args.filters) {
        let match = false;
        for (const member of returned) {
          if (
            (await orderMatchesSearch(
              ctx,
              args.unit,
              member.order,
              args.search,
            )) &&
            (await matchesDeliveryFilters(
              ctx,
              args.unit,
              member.order,
              args.filters,
            ))
          ) {
            match = true;
            break;
          }
        }
        if (!match) continue;
      }
      const orders = await Promise.all(
        returned.map(async (member) => {
          const row = await details(ctx, cashScope, member.order);
          const legacyPayments = [
            row.record?.receipt,
            ...(row.record?.supplements ?? []),
          ].flatMap((part) =>
            part &&
            part.courierId === member.assignedTo &&
            (!member.departed || part.fact.at >= member.departed.at)
              ? [{ method: part.method, amountCents: part.amountCents }]
              : [],
          );
          const issue = Boolean(
            row.dispatchIssue ||
            row.record?.issue ||
            row.record?.checked?.differenceCents,
          );
          const completed = row.completion.completed && !issue;
          return {
            order: row.order,
            number: row.number,
            customer: row.customer,
            noticeToken: row.noticeToken,
            completed,
            issue,
            received: receivedByMethod(row.record),
            paymentFailure:
              row.balanceCents > 0
                ? (member.paymentFailure?.note ?? null)
                : null,
            balanceCents: row.balanceCents,
            prepaid:
              completed &&
              Boolean(
                row.record?.prepaidClosed ||
                (member.paymentAtDeparture?.length === 0 &&
                  !row.record?.checked),
              ),
            planned: member.paymentAtDeparture ?? null,
            receivedInRoute: legacyPayments,
            cashToCheck:
              completed || !row.settlementRequired ? 0 : row.expectedCashCents,
            cashFund:
              completed || !row.settlementRequired
                ? 0
                : totalFunds(row.record ?? {}),
          };
        }),
      );
      const starts = members.flatMap((member) =>
        member.departed ? [member.departed.at] : [],
      );
      const returns = returned.flatMap((member) => {
        const fact = member.storeReturn ?? member.cancelledReturn;
        return fact ? [fact.at] : [];
      });
      groups.push({
        id: key,
        courier: dispatch.assignedName,
        label: orders[0].number,
        equipmentPending: (
          await settlementEquipmentStatus(
            ctx,
            args.unit,
            returned.find((row) => row.storeReturn && !row.cancelledReturn)
              ?.order ?? dispatch.order,
          )
        ).some(waitingForEquipment),
        departedAt: starts.length ? Math.min(...starts) : null,
        returnedAt: returns.length ? Math.max(...returns) : null,
        orders,
      });
    }
    return { ...page, page: groups };
  },
});
export const settlementOutings = searchableQueue(
  settlementOutingArgs,
  settlementOutingSource,
  "operations/finance:settlementOutingSource",
);
export const events = query({
  args: {
    ...scope,
    order: basketOrder,
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    await authorize(ctx, args, args.order);
    await financialSource(ctx, args.unit, args.order);
    if (
      !Number.isSafeInteger(args.paginationOpts.numItems) ||
      args.paginationOpts.numItems < 1 ||
      args.paginationOpts.numItems > 100
    )
      throw new ConvexError("tracking_invalid_pagination");
    return ctx.db
      .query("orderFinancialEvents")
      .withIndex("by_order_version", (q) =>
        q.eq("unit", args.unit).eq("orderKey", dispatchKey(args.order)),
      )
      .order("desc")
      .paginate(args.paginationOpts);
  },
});
const changeArgs = v.object({
  ...scope,
  order: basketOrder,
  action: financeAction,
  expectedVersion: v.number(),
  operationId: v.string(),
  payment: v.optional(paymentInput),
  receiptIndex: v.optional(v.number()),
  fee: v.optional(paymentFeeInput),
  cashCents: v.optional(v.number()),
  note: v.optional(v.string()),
  expectedComandaVersion: v.optional(v.number()),
  participants: v.optional(v.array(tableParticipant)),
});
export async function changeFinancialRecord(
  ctx: MutationCtx,
  args: Infer<typeof changeArgs>,
  recordOperation = true,
  verifiedPix?: Doc<"deliveryPixCharges">,
) {
  const actor = verifiedPix
    ? await ctx.db.get(verifiedPix.requested.actor.operatorId)
    : await authorize(ctx, args, args.order);
  if (!actor) throw new ConvexError("delivery_pix_invalid_settlement");
  const source = await financialSource(ctx, args.unit, args.order);
  if (
    source.delivery &&
    [
      "receive",
      "receive_supplement",
      "correct_receipt",
      "correct_delivery_receipt",
      "record_delivery_refund",
    ].includes(args.action)
  ) {
    const charge = await latestDeliveryPix(ctx, args.unit, args.order);
    if (verifiedPix) {
      if (
        !charge ||
        charge._id !== verifiedPix._id ||
        charge.state !== "pending" ||
        args.payment?.method !== "pix" ||
        args.payment.amountCents !== charge.amountCents
      )
        throw new ConvexError("delivery_pix_invalid_settlement");
    } else if (pendingDeliveryPix(charge?.state)) {
      throw new ConvexError("delivery_pix_confirmation_pending");
    }
  }
  if (
    source.credit?.needsReview &&
    [
      "receive",
      "receive_supplement",
      "check",
      "release_table",
      "split_account",
    ].includes(args.action)
  )
    throw new ConvexError("credit_order_changed");
  if (
    !/^[a-f0-9]{64}$/.test(args.operationId) ||
    !Number.isSafeInteger(args.expectedVersion) ||
    args.expectedVersion < 0
  )
    throw new ConvexError("finance_invalid");
  if (args.fee && args.action !== "refund" && args.action !== "reconcile_fee")
    throw new ConvexError("finance_invalid");
  const note = args.note?.trim();
  if (note && note.length > 500) throw new ConvexError("finance_invalid");
  const requireNote = () => {
    if (!note || note.length < 3)
      throw new ConvexError("finance_note_required");
  };
  const cashier = args.mode === "caixa";
  if (
    [
      "fund",
      "check",
      "refund",
      "reconcile_fee",
      "correct_delivery_receipt",
      "record_delivery_refund",
    ].includes(args.action) &&
    !cashier
  )
    throw new ConvexError("client_forbidden");
  if (args.action === "correct_receipt" && !isManagerRole(actor.role))
    throw new ConvexError("client_forbidden");
  if (
    args.action === "resolve_issue" &&
    args.mode === "delivery" &&
    !isManagerRole(actor.role)
  )
    throw new ConvexError("client_forbidden");
  const fingerprint = JSON.stringify({
    orderKey: dispatchKey(args.order),
    mode: args.mode,
    action: args.action,
    version: args.expectedVersion,
    payment: args.payment ?? null,
    ...(args.receiptIndex !== undefined
      ? { receiptIndex: args.receiptIndex }
      : {}),
    ...(args.fee ? { fee: args.fee } : {}),
    cashCents: args.cashCents ?? null,
    note: note ?? null,
    ...(args.participants ? { participants: args.participants } : {}),
    ...(args.expectedComandaVersion !== undefined
      ? { comandaVersion: args.expectedComandaVersion }
      : {}),
  });
  const previous = recordOperation
    ? await ctx.db
        .query("orderFinancialOperations")
        .withIndex("by_operation", (q) =>
          q
            .eq("actorId", actor._id)
            .eq("unit", args.unit)
            .eq("operationId", args.operationId),
        )
        .unique()
    : null;
  if (previous) {
    if (previous.fingerprint !== fingerprint)
      throw new ConvexError("finance_operation_conflict");
    return { version: previous.version };
  }
  if (!verifiedPix && isDrawerAction(args.action))
    await assertDrawerAvailable(ctx, args.unit);
  if (
    [
      "receive",
      "receive_supplement",
      "correct_receipt",
      "check",
      "release_table",
    ].includes(args.action)
  )
    await validateComandaClosing(
      ctx,
      args.order,
      source,
      ["receive", "receive_supplement", "correct_receipt"].includes(args.action)
        ? "receipt"
        : "closing",
    );
  let record = await financialRecord(ctx, args.unit, args.order);
  if ((record?.version ?? 0) !== args.expectedVersion)
    throw new ConvexError("finance_conflict");
  const dispatch = source.delivery
    ? await dispatchForOrder(ctx, args.unit, args.order)
    : null;
  const fact = {
    actor: { operatorId: actor._id, name: actor.name, role: actor.role },
    at: Date.now(),
  };
  if (!record) {
    if (args.order.kind === "presencial") {
      const pedidoId = args.order.pedidoId;
      if (
        await ctx.db
          .query("vendas")
          .withIndex("by_pedido", (q) => q.eq("pedidoId", pedidoId))
          .first()
      )
        throw new ConvexError("finance_already_closed");
    }
    const id = await ctx.db.insert("orderFinancialRecords", {
      order: args.order,
      orderKey: dispatchKey(args.order),
      unit: args.unit,
      version: 0,
      state: "pending",
      updatedAt: fact.at,
      served: source.service,
    });
    record = (await ctx.db.get(id))!;
  }
  const before = JSON.stringify(record);
  const after = {
    ...record,
    version: record.version + 1,
    updatedAt: fact.at,
  };
  switch (args.action) {
    case "correct_delivery_receipt":
    case "record_delivery_refund": {
      requireNote();
      const payment = args.payment;
      const index = args.receiptIndex ?? 0;
      const receipts = [record.receipt, ...(record.supplements ?? [])];
      const receipt = receipts[index];
      if (
        !source.delivery ||
        source.cancelled ||
        source.credit?.needsReview ||
        dispatch?.state !== "delivered" ||
        !dispatch.storeReturn ||
        !receipt ||
        record.tableSplit ||
        !payment ||
        !Number.isSafeInteger(index) ||
        index < 0
      )
        throw new ConvexError("finance_invalid_state");
      const amount = cents(payment.amountCents);
      const refunds = record.refunds ?? [];
      const ofReceipt = refunds.filter(
        (part) =>
          part.receiptIndex === index ||
          (part.receiptIndex === undefined && part.method === receipt.method),
      );
      if (args.action === "record_delivery_refund") {
        const reference = payment.reference?.trim();
        const card = receipt.method === "credit" || receipt.method === "debit";
        const remaining =
          receipt.amountCents -
          ofReceipt.reduce((sum, part) => sum + part.amountCents, 0);
        if (
          !card ||
          receipt.method !== payment.method ||
          !amount ||
          amount > remaining ||
          !reference ||
          reference.length > 120 ||
          refunds.some(
            (part) => part.reference.toLowerCase() === reference.toLowerCase(),
          )
        )
          throw new ConvexError("finance_invalid_state");
        if (!payment.confirmedExternalRefund)
          throw new ConvexError("finance_refund_confirmation_required");
        after.refunds = [
          ...refunds,
          {
            method: receipt.method,
            ...(receipt.account ? { account: receipt.account } : {}),
            amountCents: amount,
            receiptIndex: index,
            reference,
            fact,
          },
        ];
        after.paymentReview = { kind: "refund", fact };
      } else {
        const card = payment.method === "credit" || payment.method === "debit";
        const equipment = payment.equipmentId
          ? [receipt.equipment, ...(dispatch.equipment ?? [])].find(
              (item) => item?.id === payment.equipmentId,
            )
          : card || payment.method === "pix"
            ? receipt.equipment
            : undefined;
        if (
          ofReceipt.length ||
          (receipt.tipCents && payment.method !== "cash") ||
          (payment.equipmentId && (!card || !equipment)) ||
          (amount === receipt.amountCents &&
            payment.method === receipt.method &&
            equipment?.id === receipt.equipment?.id) ||
          netReceived(record) - receipt.amountCents + amount >
            source.totalCents ||
          netReceived(record) - receipt.amountCents + amount < 0
        )
          throw new ConvexError("finance_invalid_state");
        const sameCash =
          payment.method === "cash" &&
          receipt.method === "cash" &&
          amount === receipt.amountCents;
        const corrected = {
          ...receipt,
          account: await paymentAccount(ctx, { ...payment, terminal: equipment?.brand ?? (card ? receipt.terminal : null) }),
          method: payment.method,
          amountCents: amount,
          ...(sameCash ? {} : { tenderCents: null, changeCents: null }),
          equipment,
          terminal: equipment?.brand ?? (card ? receipt.terminal : null),
          reference:
            payment.method === receipt.method ? receipt.reference : null,
          ...(payment.method !== "cash"
            ? { changeDestination: undefined }
            : {}),
        };
        if (index === 0) after.receipt = corrected;
        else
          after.supplements = record.supplements?.map((part, position) =>
            position + 1 === index ? corrected : part,
          );
        after.paymentReview =
          record.paymentReview?.kind === "refund" && refunds.length
            ? record.paymentReview
            : { kind: "receipt", fact };
      }
      if (record.saleId) {
        after.cashAccountedCents =
          record.cashAccountedCents ?? expectedCash(record);
        after.settlementPending = false;
      } else {
        after.presented = undefined;
        after.settlementPending = settlementRequired(record);
      }
      after.checked = undefined;
      after.finalized = undefined;
      after.state = "pending";
      break;
    }
    case "split_account": {
      if (
        !source.table ||
        args.mode === "delivery" ||
        source.cancelled ||
        record.finalized ||
        !args.participants ||
        !validTableShares(args.participants, source.totalCents, record)
      )
        throw new ConvexError("finance_invalid_split");
      after.tableSplit = {
        totalCents: source.totalCents,
        participants: args.participants.map((p) => ({
          ...p,
          name: p.name.trim(),
        })),
        fact,
      };
      break;
    }
    case "fund": {
      const additional = Boolean(
        record.adjustmentVersion &&
        record.receipt &&
        source.totalCents > netReceived(record),
      );
      if (
        !dispatch ||
        dispatch.state !== "assigned" ||
        (source.conferenceRequired && !source.ready) ||
        source.cancelled ||
        (!additional && (record.receipt || record.presented || record.saleId))
      )
        throw new ConvexError("finance_invalid_state");
      const amountCents = cents(args.cashCents);
      if (record.fund || additional) requireNote();
      if (additional) {
        after.additionalFunds = [
          ...(record.additionalFunds ?? []),
          { amountCents, courierId: dispatch.assignedTo, fact },
        ];
        after.checked = undefined;
        after.presented = undefined;
        after.finalized = undefined;
        after.state = "pending";
      } else after.fund = { amountCents, courierId: dispatch.assignedTo, fact };
      after.settlementPending = true;
      break;
    }
    case "receive":
    case "receive_supplement":
    case "correct_receipt": {
      if (
        args.order.kind === "presencial" &&
        !record.saleId &&
        (await ctx.db
          .query("vendas")
          .withIndex("by_pedido", (q) =>
            q.eq(
              "pedidoId",
              args.order.kind === "presencial"
                ? args.order.pedidoId
                : ("" as never),
            ),
          )
          .first())
      )
        throw new ConvexError("finance_already_closed");
      if (
        (record.saleId && args.action !== "receive_supplement") ||
        (args.action === "receive" && record.receipt) ||
        (args.action === "correct_receipt" &&
          (!record.receipt || record.adjustmentVersion)) ||
        (args.action === "receive_supplement" &&
          (!record.receipt || source.cancelled)) ||
        (args.action === "correct_receipt" &&
          Boolean(record.supplements?.length))
      )
        throw new ConvexError("finance_invalid_state");
      if (args.action === "correct_receipt") requireNote();
      const payment = args.payment;
      if (payment && !verifiedPix && args.action !== "correct_receipt")
        requireReceivingMethods(
          await receiptPolicy(
            ctx,
            args.unit,
            args.order,
            record,
            source.preference,
            source.paymentPlan,
          ),
          [
            payment.method,
            ...[record.receipt, ...(record.supplements ?? [])].flatMap(
              (part) => (part ? [part.method] : []),
            ),
          ],
        );
      if (
        !verifiedPix &&
        payment?.method === "pix" &&
        args.action !== "correct_receipt" &&
        dispatch?.departed &&
        !dispatch.storeReturn &&
        deliveryPixConfigured(args.unit)
      )
        throw new ConvexError("delivery_pix_confirmation_required");
      const availableCents =
        args.action === "receive_supplement"
          ? source.totalCents - netReceived(record)
          : args.action === "correct_receipt"
            ? record.receipt!.amountCents
            : source.totalCents;
      const dueCents = payment?.amountCents ?? availableCents;
      if (record.tableSplit) {
        const participant = record.tableSplit.participants.find(
          (p) => p.id === payment?.participantId,
        );
        if (
          !source.table ||
          record.tableSplit.totalCents !== source.totalCents ||
          !participant ||
          participant.id === "previous" ||
          dueCents >
            (args.action === "correct_receipt"
              ? record.receipt!.amountCents
              : participant.amountCents -
                participantReceived(record, participant.id)) ||
          (args.action === "correct_receipt" &&
            payment?.participantId !== record.receipt?.participantId)
        )
          throw new ConvexError("finance_invalid_split");
      } else if (payment?.participantId)
        throw new ConvexError("finance_invalid_split");
      if (
        !payment ||
        dueCents <= 0 ||
        !Number.isSafeInteger(dueCents) ||
        dueCents > availableCents ||
        (args.action === "correct_receipt" && dueCents !== availableCents) ||
        source.cancelled
      )
        throw new ConvexError("finance_invalid");
      const tender =
        payment.method === "cash" ? cents(payment.tenderCents) : null;
      const change =
        payment.method === "cash" ? cents(payment.changeCents) : null;
      const tip = cents(payment.tipCents ?? 0);
      if (
        (tip > 0 &&
          (payment.method !== "cash" || payment.changeDestination !== "tip")) ||
        (payment.changeDestination && payment.method !== "cash") ||
        (payment.changeDestination === "balance" && tip !== 0)
      )
        throw new ConvexError("finance_invalid_payment");
      if (
        tender !== null &&
        (tender < dueCents + tip || tender - change! !== dueCents + tip)
      )
        throw new ConvexError("finance_invalid_payment");
      if (payment.reference && payment.reference.trim().length > 120)
        throw new ConvexError("finance_invalid");
      const receivingCourierId =
        args.action === "correct_receipt" && record.receipt?.courierId
          ? record.receipt.courierId
          : args.mode === "delivery"
            ? dispatch?.assignedTo
            : undefined;
      const equipmentCourierId =
        receivingCourierId ??
        (dispatch?.departed && !dispatch.storeReturn
          ? dispatch.assignedTo
          : undefined);
      const linkedTerminal = Boolean(
        args.unit === "matriz" && dispatch?.departed && !dispatch.storeReturn,
      );
      const available = await paymentEquipment(ctx, args, equipmentCourierId);
      if (payment.method === "cash" && payment.equipmentId)
        throw new ConvexError("finance_invalid");
      if (
        ["credit", "debit"].includes(payment.method) &&
        (available.configured || linkedTerminal) &&
        !payment.equipmentId
      )
        throw new ConvexError("terminal_payment_required");
      const equipment = payment.equipmentId
        ? await resolvePaymentEquipment(
            ctx,
            args,
            payment.equipmentId,
            payment.equipmentVersion,
            equipmentCourierId,
          )
        : undefined;
      if (
        ["credit", "debit"].includes(payment.method) &&
        !equipment &&
        !payment.terminal
      )
        throw new ConvexError("finance_terminal_required");
      if (equipment && payment.terminal && equipment.brand !== payment.terminal)
        throw new ConvexError("terminal_payment_unavailable");
      if (
        (args.mode === "delivery" && !dispatch) ||
        (receivingCourierId &&
          change !== null &&
          change >
            Math.max(0, totalFunds(record) - (record.fundAccountedCents ?? 0)))
      )
        throw new ConvexError("finance_fund_required");
      const received = {
        account: await paymentAccount(ctx, {
          ...payment,
          terminal: equipment?.brand ?? payment.terminal,
        }),
        ...(tip > 0 ? { tipCents: tip } : {}),
        ...(payment.changeDestination
          ? { changeDestination: payment.changeDestination }
          : {}),
        ...(payment.participantId
          ? { participantId: payment.participantId }
          : {}),
        method: payment.method,
        amountCents: dueCents,
        tenderCents: tender,
        changeCents: change,
        terminal: equipment?.brand ?? payment.terminal ?? null,
        ...(equipment ? { equipment } : {}),
        reference: payment.reference?.trim() || null,
        fact,
        ...(receivingCourierId ? { courierId: receivingCourierId } : {}),
      };
      if (args.action === "receive_supplement")
        after.supplements = [...(record.supplements ?? []), received];
      else after.receipt = received;
      if (tip > 0)
        await ctx.db.insert("dineInEvents", {
          unit: args.unit,
          orderKey: dispatchKey(args.order),
          at: fact.at,
          action: "tip_received",
          summary: `Gorjeta recebida · R$ ${(tip / 100).toFixed(2).replace(".", ",")} · Separada do consumo.`,
          fact,
        });
      after.checked = undefined;
      after.presented = undefined;
      after.state = "pending";
      after.settlementPending = Boolean(
        receivingCourierId || settlementRequired(record),
      );
      break;
    }
    case "reconcile_fee": {
      if (!args.fee) throw new ConvexError("finance_invalid");
      after.paymentFees = await postPaymentFee(
        ctx,
        record,
        args.fee,
        fact,
        after.version,
      );
      break;
    }
    case "refund": {
      requireNote();
      const due = netReceived(record) - source.totalCents,
        payment = args.payment;
      if (!record.tableSplit && payment?.participantId)
        throw new ConvexError("finance_invalid_split");
      if (
        record.tableSplit &&
        (!payment?.participantId ||
          !record.tableSplit.participants.some(
            (p) => p.id === payment.participantId,
          ) ||
          (payment.amountCents ?? due) >
            participantReceived(record, payment.participantId))
      )
        throw new ConvexError("finance_invalid_split");
      if (
        !record.adjustmentVersion ||
        due <= 0 ||
        !payment ||
        !payment.reference?.trim() ||
        (payment.amountCents !== undefined &&
          (!Number.isSafeInteger(payment.amountCents) ||
            payment.amountCents <= 0 ||
            payment.amountCents > due)) ||
        payment.reference.trim().length > 120 ||
        !record.receipt
      )
        throw new ConvexError("finance_invalid_state");
      if (
        payment.deliveryRefund &&
        (payment.method === "credit" || payment.method === "debit") &&
        !originalCardPayments(record).some(
          (part) => part.method === payment.method,
        )
      )
        throw new ConvexError("finance_invalid_state");
      if (
        payment.deliveryRefund &&
        (payment.method === "credit" || payment.method === "debit")
      ) {
        const available =
          originalCardPayments(record)
            .filter((part) => part.method === payment.method)
            .reduce((sum, part) => sum + part.amountCents, 0) -
          (record.refunds ?? [])
            .filter((part) => part.method === payment.method)
            .reduce((sum, part) => sum + part.amountCents, 0);
        if ((payment.amountCents ?? due) > available)
          throw new ConvexError("finance_invalid_state");
      }
      if (payment.deliveryRefund && !payment.confirmedExternalRefund)
        throw new ConvexError("finance_refund_confirmation_required");
      if (args.fee)
        after.paymentFees = await postPaymentFee(
          ctx,
          record,
          args.fee,
          fact,
          after.version,
        );
      after.refunds = [
        ...(record.refunds ?? []),
        {
          ...(payment.participantId
            ? { participantId: payment.participantId }
            : {}),
          amountCents: payment.amountCents ?? due,
          method: payment.method,
          account: await refundAccount(ctx, record, payment),
          reference: payment.reference.trim(),
          fact,
        },
      ];
      if (!record.refundNotice)
        after.refundNotice = {
          changes: (await refundCauses(ctx, record)).map(
            (change) => change._id,
          ),
          refundOffset: record.refunds?.length ?? 0,
        };
      after.checked = undefined;
      after.state = "pending";
      after.finalized = undefined;
      break;
    }
    case "present": {
      if (
        (dispatch?.outingKey && !dispatch.storeReturn && !source.cancelled) ||
        !dispatch ||
        (dispatch.state !== "delivered" && !source.cancelled) ||
        (!record.receipt &&
          !source.cancelled &&
          !(record.adjustmentVersion && source.totalCents === 0)) ||
        (record.saleId && !record.adjustmentVersion) ||
        !settlementRequired(record)
      )
        throw new ConvexError("finance_invalid_state");
      if (args.mode !== "delivery" && !isManagerRole(actor.role))
        throw new ConvexError("client_forbidden");
      if (record.presented) requireNote();
      after.presented = { cashCents: cents(args.cashCents), fact };
      after.checked = undefined;
      break;
    }
    case "check": {
      if (source.delivery) {
        const blocker = await readDeliverySettlementBlocker(ctx, args.unit, args.order, dispatch, record, source.cancelled);
        if (blocker) throw new ConvexError(blocker);
      }
      if (
        (!record.receipt &&
          !(record.adjustmentVersion && source.totalCents === 0)) ||
        (record.saleId &&
          ((!record.adjustmentVersion && !record.paymentReview) ||
            record.state !== "pending")) ||
        record.issue ||
        (!source.delivery && settlementRequired(record) && !record.presented)
      )
        throw new ConvexError("finance_invalid_state");
      if (netReceived(record) !== source.totalCents)
        throw new ConvexError("finance_conflict");
      const cashCents = cents(args.cashCents),
        differenceCents = cashCents - expectedCash(record);
      if (differenceCents !== 0 || record.checked?.differenceCents)
        requireNote();
      after.checked = {
        cashCents,
        differenceCents,
        fact,
        ...(note ? { note } : {}),
      };
      if (differenceCents === 0) {
        after.paymentReview = undefined;
        after.settlementPending = false;
        after.cashRefundAccountedCents = (record.refunds ?? [])
          .filter((r) => r.method === "cash")
          .reduce((sum, r) => sum + r.amountCents, 0);
        if (record.adjustmentVersion) {
          after.fundAccountedCents = totalFunds(record);
          after.cashAccountedCents =
            (record.cashAccountedCents ?? 0) +
            cashCents +
            Math.max(
              0,
              expectedCash({ ...record, refunds: undefined }) -
                expectedCash(record),
            );
          after.settledThroughAt = fact.at;
        } else if (record.paymentReview) {
          after.cashAccountedCents = expectedCash({
            ...record,
            settlementPending: false,
            cashAccountedCents: 0,
            cashRefundAccountedCents: after.cashRefundAccountedCents,
          });
          after.fundAccountedCents = totalFunds(record);
          after.settledThroughAt = fact.at;
        }
        if (record.saleId) {
          const sale = (await ctx.db.get(record.saleId))!;
          const previousCents = record.accountedTotalCents ?? sale.totalCents;
          if (previousCents !== source.totalCents) {
            const adjustmentId = await ctx.db.insert(
              "orderFinancialSaleAdjustments",
              {
                unit: args.unit,
                orderKey: record.orderKey,
                saleId: record.saleId,
                previousCents,
                totalCents: source.totalCents,
                deltaCents: source.totalCents - previousCents,
                fact,
                note: note ?? "Alteração autorizada do pedido",
              },
            );
            await postAccounting(ctx, {
              unit: args.unit,
              order: args.order,
              saleId: record.saleId,
              sourceKey: `adjustment:${adjustmentId}`,
              kind: "adjustment",
              total: source.totalCents,
              previous: previousCents,
              fact,
            });
          }
          if (
            previousCents === source.totalCents &&
            (record.adjustmentVersion || record.paymentReview)
          )
            await postAccounting(ctx, {
              unit: args.unit,
              order: args.order,
              saleId: record.saleId,
              sourceKey: `reclassification:${record._id}:${after.version}`,
              kind: "reclassification",
              total: source.totalCents,
              previous: previousCents,
              fact,
            });
          after.accountedTotalCents = source.totalCents;
          after.state = "settled";
          break;
        }
        if (!record.receipt || source.totalCents === 0) {
          after.state = "settled";
          break;
        }
        after.saleId = await postOrderSale(ctx, record, source, fact);
        after.state = "settled";
      }
      break;
    }
    case "serve":
      if (
        args.mode === "delivery" ||
        source.delivery ||
        !source.ready ||
        record.served
      )
        throw new ConvexError("finance_invalid_state");
      after.served = fact;
      await recordConferenceService(ctx, args.unit, args.order, fact);
      break;
    case "release_table": {
      if (
        args.order.kind !== "presencial" ||
        args.mode === "delivery" ||
        !source.comanda ||
        (!source.ready && !source.cancelled) ||
        (!record.served && !source.cancelled) ||
        (!record.receipt &&
          !source.cancelled &&
          !(record.adjustmentVersion && source.totalCents === 0)) ||
        !record.checked ||
        record.checked.differenceCents !== 0 ||
        netReceived(record) !== source.totalCents ||
        (!record.saleId &&
          !source.cancelled &&
          !(record.adjustmentVersion && source.totalCents === 0)) ||
        record.issue
      )
        throw new ConvexError("finance_invalid_state");
      if (args.expectedComandaVersion !== source.comanda.version)
        throw new ConvexError("finance_conflict");
      await ctx.db.patch(source.comanda.id, {
        released: fact,
        version: source.comanda.version + 1,
      });
      await ctx.db.patch(args.order.pedidoId, { status: "entregue" });
      await ctx.db.insert("eventosPedido", {
        unit: args.unit,
        pedidoId: args.order.pedidoId,
        tipo: "comanda_mesa_liberada",
        categoria: "operacional",
        operadorId: actor._id,
        operadorNomeSnapshot: actor.name,
        timestamp: new Date(fact.at).toISOString(),
        payload: JSON.stringify({
          comandaId: source.comanda.id,
          tableKey: source.comanda.tableKey,
          before: { released: null, version: source.comanda.version },
          after: { released: fact, version: source.comanda.version + 1 },
          decision: "DEC-CATALOGO-279",
        }),
      });
      break;
    }
    case "report_issue":
    case "resolve_issue":
      requireNote();
      if (
        args.action === "report_issue" ? Boolean(record.issue) : !record.issue
      )
        throw new ConvexError("finance_invalid_state");
      after.issue = args.action === "report_issue" ? note : undefined;
      break;
  }
  await ctx.db.patch(record._id, {
    version: after.version,
    updatedAt: after.updatedAt,
    state: after.state,
    fund: after.fund,
    receipt: after.receipt,
    checked: after.checked,
    presented: after.presented,
    served: after.served,
    finalized: after.finalized,
    issue: after.issue,
    saleId: after.saleId,
    supplements: after.supplements,
    refunds: after.refunds,
    paymentReview: after.paymentReview,
    paymentFees: after.paymentFees,
    cashRefundAccountedCents: after.cashRefundAccountedCents,
    refundNotice: after.refundNotice,
    cashAccountedCents: after.cashAccountedCents,
    accountedTotalCents: after.accountedTotalCents,
    settledThroughAt: after.settledThroughAt,
    settlementPending: after.settlementPending,
    fundAccountedCents: after.fundAccountedCents,
    additionalFunds: after.additionalFunds,
    tableSplit: after.tableSplit,
  });
  const financialEventId = await ctx.db.insert("orderFinancialEvents", {
    unit: args.unit,
    orderKey: record.orderKey,
    actor: fact.actor,
    version: after.version,
    at: fact.at,
    action: args.action,
    before,
    after: JSON.stringify(after),
    ...(note ? { note } : {}),
  });
  if (args.action === "check")
    await linkRefundCompletion(
      ctx,
      record,
      after,
      source.totalCents,
      financialEventId,
    );
  await syncFinancialCompletion(ctx, args.unit, args.order, fact);
  const version = (await ctx.db.get(record._id))!.version;
  if (recordOperation)
    await ctx.db.insert("orderFinancialOperations", {
      actorId: actor._id,
      unit: args.unit,
      operationId: args.operationId,
      orderKey: dispatchKey(args.order),
      fingerprint,
      version,
    });
  return { version };
}
export const change = mutation({
  args: changeArgs,
  handler: (ctx, args) => changeFinancialRecord(ctx, args),
});

export const checkSettlementOuting = mutation({
  args: {
    ...outingReviewArgs,
    snapshot: v.string(),
    cashCounted: v.optional(v.number()),
    reviewOrder: v.optional(basketOrder),
    note: v.optional(v.string()),
    operationId: v.string(),
  },
  handler: async (ctx, args) => {
    const cashScope = {
      credential: args.credential,
      unit: args.unit,
      mode: "caixa" as const,
    };
    const actor = await authorize(ctx, cashScope);
    if (
      !/^[a-f0-9]{64}$/.test(args.operationId) ||
      args.snapshot.length > 80_000
    )
      throw new ConvexError("finance_invalid");
    const counted =
      args.cashCounted === undefined ? undefined : cents(args.cashCounted);
    const reviewedKey = args.reviewOrder ? dispatchKey(args.reviewOrder) : null;
    const note = args.note?.trim();
    if (note && note.length > 500) throw new ConvexError("finance_invalid");
    const fingerprint = JSON.stringify([
      "check_outing",
      dispatchKey(args.order),
      args.snapshot,
      counted ?? null,
      reviewedKey,
      note ?? null,
    ]);
    const previous = await ctx.db
      .query("orderFinancialOperations")
      .withIndex("by_operation", (q) =>
        q
          .eq("actorId", actor._id)
          .eq("unit", args.unit)
          .eq("operationId", args.operationId),
      )
      .unique();
    if (previous) {
      if (previous.fingerprint !== fingerprint)
        throw new ConvexError("finance_operation_conflict");
      return { confirmed: previous.version };
    }
    const outing = await readOutingReview(ctx, args.unit, args.order);
    if (!outing || outing.snapshot !== args.snapshot)
      throw new ConvexError("finance_conflict");
    const pending = outing.orders.filter((row) => !row.completed);
    const cashOrders = pending.filter((row) => row.cashCents > 0);
    const expected = cashOrders.reduce(
      (total, row) => total + row.cashCents,
      0,
    );
    const cashMatches =
      counted === expected && cashOrders.every((row) => !row.problem);
    const reviewed = reviewedKey
      ? pending.find((row) => dispatchKey(row.order) === reviewedKey)
      : undefined;
    if (
      reviewedKey &&
      (!reviewed ||
        reviewed.cashCents <= 0 ||
        (reviewed.problem && reviewed.problem !== "Diferença no acerto") ||
        counted !== reviewed.cashCents)
    )
      throw new ConvexError("finance_invalid_state");
    if (reviewed && (!note || note.length < 3))
      throw new ConvexError("finance_note_required");
    const eligible = reviewed
      ? [reviewed]
      : pending.filter(
          (row) => !row.problem && (row.cashCents === 0 || cashMatches),
        );
    const [cashOrder] = cashOrders;
    const reportDifference =
      !reviewed &&
      counted !== undefined &&
      counted !== expected &&
      cashOrders.length === 1 &&
      !cashOrder.problem;
    if (!eligible.length && !reportDifference)
      throw new ConvexError("finance_invalid_state");
    for (const row of eligible) {
      await changeFinancialRecord(
        ctx,
        {
          ...cashScope,
          order: row.order,
          action: "check",
          expectedVersion: row.version,
          operationId: args.operationId,
          cashCents: row.cashCents,
          ...(reviewed ? { note } : {}),
        },
        false,
      );
    }
    // A single cash order identifies the difference. An aggregate discrepancy with multiple
    // cash orders must be attributed through the individual reviews.
    if (reportDifference) {
      await changeFinancialRecord(
        ctx,
        {
          ...cashScope,
          order: cashOrder.order,
          action: "check",
          expectedVersion: cashOrder.version,
          operationId: args.operationId,
          cashCents: counted,
          note: "Diferença na conferência da saída",
        },
        false,
      );
    }
    await ctx.db.insert("orderFinancialOperations", {
      actorId: actor._id,
      unit: args.unit,
      operationId: args.operationId,
      fingerprint,
      version: eligible.length,
    });
    return { confirmed: eligible.length };
  },
});

const confirmDispatch = makeFunctionReference<
  "mutation",
  {
    credential: string;
    unit: string;
    mode: "delivery";
    order: BasketOrder;
    action: "deliver";
    expectedVersion: number;
    operationId: string;
  }
>("operations/dispatch:change");

export async function confirmDeliveryWithReceipt(
  ctx: MutationCtx,
  args: Scope & {
    order: BasketOrder;
    operationId: string;
    deliveryVersion?: number;
  },
) {
  if (args.deliveryVersion === undefined) return;
  const dispatch = await dispatchForOrder(ctx, args.unit, args.order);
  if (
    args.mode !== "delivery" ||
    dispatch?.state !== "en_route" ||
    dispatch.version !== args.deliveryVersion ||
    dispatch.issue
  )
    throw new ConvexError("dispatch_invalid_state");
  const source = await financialSource(ctx, args.unit, args.order);
  const record = await financialRecord(ctx, args.unit, args.order);
  if (!source.delivery || source.cancelled)
    throw new ConvexError("dispatch_invalid_state");
  if (netReceived(record) !== source.totalCents) return;
  await ctx.runMutation(confirmDispatch, {
    credential: args.credential,
    unit: args.unit,
    mode: "delivery",
    order: args.order,
    action: "deliver",
    expectedVersion: args.deliveryVersion,
    operationId: args.operationId,
  });
}

/** All selected receipts commit together, using the same gates and ledger facts. */
export const receivePayments = mutation({
  args: {
    ...scope,
    order: basketOrder,
    expectedVersion: v.number(),
    operationId: v.string(),
    firstAction: v.union(v.literal("receive"), v.literal("receive_supplement")),
    payments: v.array(paymentInput),
    deliveryVersion: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args, args.order);
    if (!args.payments.length || !/^[a-f0-9]{64}$/.test(args.operationId))
      throw new ConvexError("finance_invalid");
    const fingerprint = JSON.stringify([
      dispatchKey(args.order),
      args.mode,
      args.expectedVersion,
      args.firstAction,
      args.payments.map((payment) => [
        payment.participantId ?? null,
        payment.method,
        payment.amountCents ?? null,
        payment.tenderCents ?? null,
        payment.changeCents ?? null,
        payment.terminal ?? null,
        payment.equipmentId ?? null,
        payment.equipmentVersion ?? null,
        payment.reference ?? null,
        payment.tipCents ?? null,
        payment.changeDestination ?? null,
        ...(payment.accountId || payment.accountVersion !== undefined
          ? [payment.accountId ?? null, payment.accountVersion ?? null]
          : []),
      ]),
      ...(args.deliveryVersion === undefined ? [] : [args.deliveryVersion]),
    ]);
    const previous = await ctx.db
      .query("orderFinancialOperations")
      .withIndex("by_operation", (q) =>
        q
          .eq("actorId", actor._id)
          .eq("unit", args.unit)
          .eq("operationId", args.operationId),
      )
      .unique();
    if (previous) {
      if (previous.fingerprint !== fingerprint)
        throw new ConvexError("finance_operation_conflict");
      return { version: previous.version };
    }
    const source = await financialSource(ctx, args.unit, args.order);
    const record = await financialRecord(ctx, args.unit, args.order);
    requireReceivingMethods(
      await receiptPolicy(
        ctx,
        args.unit,
        args.order,
        record,
        source.preference,
        source.paymentPlan,
      ),
      args.payments.map(({ method }) => method),
    );
    let version = args.expectedVersion;
    for (const [index, payment] of args.payments.entries()) {
      // A batch always carries explicit amounts; an omitted amount cannot absorb the remainder.
      if (
        !Number.isSafeInteger(payment.amountCents) ||
        payment.amountCents! <= 0
      )
        throw new ConvexError("finance_invalid");
      const result = await changeFinancialRecord(
        ctx,
        {
          credential: args.credential,
          unit: args.unit,
          mode: args.mode,
          order: args.order,
          expectedVersion: version,
          operationId: args.operationId,
          action: index === 0 ? args.firstAction : "receive_supplement",
          payment,
        },
        false,
      );
      version = result.version;
    }
    await confirmDeliveryWithReceipt(ctx, args);
    await ctx.db.insert("orderFinancialOperations", {
      actorId: actor._id,
      unit: args.unit,
      operationId: args.operationId,
      orderKey: dispatchKey(args.order),
      fingerprint,
      version,
    });
    return { version };
  },
});
