import { readQueuePage } from "./filteredQueuePage";
import { eligibleCourier, periodCandidates } from "./courierPeriods";
import { postCommission } from "./commissions";
import { approvedDeliveryLocation } from "./deliveryCorrections";
import { paymentEquipment } from "./terminals";
import {
  hasPixBalance,
  pixPlannedOnTerminal,
  terminalPixEnabled,
  terminalSupportsPix,
} from "./deliveryPaymentSettings";
import { cashHandoffSnapshot, requireCashHandoff } from "./cashHandoffHelpers";
import { recordSachetDeparture, sachetChecklist, sachetChecklistActions } from "./deliverySachets";
import {
  closeDeliveryPushAlerts,
  enqueueDeliveryPush,
} from "../notifications/deliveryPushModel";
import { currentReceipt } from "../catalog/requests";
import { pdvDeliveryStage } from "../venda/presencialClassification";
import { readOrderHistoryPrelude } from "./orderHistoryPrelude";
import { internalMutation, internalQuery } from "../_generated/server";
import { deliveryPreference } from "./orderDeliveryModel";
import { searchableQueue } from "../operations/filteredQueuePage";
import {
  operationalCardProjection,
  orderMatchesSearch,
} from "../operations/orderCardHelpers";
import {
  conferenceReleased,
  conferenceForOrder,
  conferenceReadyForCourier,
  conferenceSource,
} from "./fulfillment";
import {
  changeCorrection,
  correctionProblemItems,
} from "./conferenceCorrections";
import { productionStation } from "../production/contracts";
import { sectorReturnTarget } from "./returnsContracts";
import { allowedTargets, snapshot, returnSnapshotFingerprint } from "./returns";
import { orderNoticeToken } from "./queueNoticeModel";
import { ConvexError, v } from "convex/values";
import { effectiveReceipt, changeSource } from "./changesHelpers";
import { hasOperationalRole, hasSoloShiftAuthorization, isManagerRole } from "../auth/rolePermissions";
import { resolveOperatorSession } from "../auth/sessionUtils";
import {
  contextualPermission,
  consumeContextualPermission,
} from "./contextualAccess";
import { paginationOptsValidator, type PaginationOptions } from "convex/server";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import {
  authorizeDispatch as authorize,
  ownsDispatch as owns,
} from "./dispatchAccess";
import { attachReasonMedia } from "./reasonMedia";
import {
  hasOperationalReason,
  operationalReasonLabel,
  reasonAttachmentIds,
} from "./reasonMediaContracts";
import {
  financialCompletion,
  deliveryFollowUpStage,
  financialRecord,
  financialSource,
  syncFinancialCompletion,
} from "./financeHelpers";
import { netReceived, settlementRequired } from "./financeContracts";
import { courierSettlementPending } from "./finance";
import { operationalProgress } from "../catalog/trackingProgress";
import {
  deliveryQueueOrder as journeyOrderBy,
  orderedQueuePage,
  pdvArrival,
  queueKey,
  type QueueKey,
} from "./orderQueueOrdering";
import { basketOrder, type BasketOrder } from "./basketContracts";
import { readServiceJourney } from "./serviceJourney";
import { deliveryFilters } from "./deliveryFilterContracts";
import {
  matchesDeliveryFilters,
  validateDeliveryFilters,
} from "./deliveryFilters";
import {
  dispatchAction,
  departurePayments,
  dispatchForOrder,
  dispatchKey,
  dispatchResult,
  dispatchState,
} from "./dispatchContracts";

type Ctx = QueryCtx | MutationCtx;
async function receiptHash(value: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
const scope = {
  credential: v.string(),
  unit: v.string(),
  mode: v.union(v.literal("atendimento"), v.literal("delivery")),
};
function page(options: PaginationOptions) {
  if (
    !Number.isSafeInteger(options.numItems) ||
    options.numItems < 1 ||
    options.numItems > 100
  )
    throw new ConvexError("tracking_invalid_pagination");
}
export async function source(
  ctx: Ctx,
  unit: string,
  ref: BasketOrder,
  historical = false,
) {
  if (ref.kind === "catalog") {
    const row = await ctx.db.get(ref.requestId);
    const accepted = row?.acceptedOrderId
      ? await ctx.db.get(row.acceptedOrderId)
      : null;
    if (
      !row ||
      row.unit !== unit ||
      unit !== "matriz" ||
      (!historical &&
        currentReceipt(row).delivery.fulfillment !== "delivery") ||
      !accepted ||
      accepted.requestId !== row._id ||
      accepted.unit !== unit ||
      row.attendanceState !== "aceito"
    )
      throw new ConvexError("dispatch_unavailable");
    return {
      currentDelivery: currentReceipt(row).delivery.fulfillment === "delivery",
      cancelled: Boolean(row.cancelled),
      ready:
        !row.cancelled &&
        operationalProgress(accepted).workState === "ready" &&
        (await conferenceReleased(ctx, unit, ref)),
      number: `#${String(row.protocolNumber ?? 0).padStart(6, "0")}`,
      customer: row.contact.name,
      phone: row.contact.phone,
      destination: currentReceipt(row).delivery.destination
        ? {
            logradouro: currentReceipt(row).delivery.destination!.logradouro,
            numero: currentReceipt(row).delivery.destination!.numero,
            bairro: currentReceipt(row).delivery.destination!.bairro,
            complemento: currentReceipt(row).delivery.destination!.complemento,
            referencia: currentReceipt(row).delivery.destination!.referencia,
          }
        : null,
      totalCents: effectiveReceipt(row).totalCents,
      payment: currentReceipt(row).payment,
      origin: "catalog" as const,
      items: effectiveReceipt(row).bag.items.map((item) => ({
        name: item.name,
        quantity: item.quantity,
      })),
    };
  }
  const row = await ctx.db.get(ref.pedidoId);
  if (
    !row ||
    row.unit !== unit ||
    (row.statusEntidade !== "ativo" && !row.adjustmentCancelled) ||
    (!historical && row.modalidadeAtendimento !== "delivery")
  )
    throw new ConvexError("dispatch_unavailable");
  return {
    currentDelivery: row.modalidadeAtendimento === "delivery",
    cancelled: Boolean(row.adjustmentCancelled),
    ready:
      !row.adjustmentCancelled &&
      row.status === "pronto" &&
      (await conferenceReleased(ctx, unit, ref)),
    number: `#${row.numero}`,
    customer: row.clienteNomeSnapshot ?? "",
    phone: row.clienteTelefoneSnapshot ?? "",
    destination: row.enderecoEntrega
      ? {
          logradouro: row.enderecoEntrega.logradouro,
          numero: row.enderecoEntrega.numero,
          bairro: row.enderecoEntrega.bairro,
          complemento: row.enderecoEntrega.complemento ?? "",
          referencia: row.enderecoEntrega.referencia ?? "",
        }
      : null,
    totalCents: Math.round(row.totalLiquido * 100),
    payment: row.formaPagamento
      ? {
          method: row.formaPagamento,
          cashTenderCents: null,
          changeCents:
            row.troco === undefined ? null : Math.round(row.troco * 100),
        }
      : null,
    origin: "pdv" as const,
    items: (
      await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", row._id))
        .collect()
    )
      .filter(
        (item) => item.unit === unit && item.statusEntidade !== "cancelado",
      )
      .map((item) => ({
        name: item.nomeProdutoSnapshot,
        quantity: item.quantidade,
      })),
  };
}
function result(row: Doc<"orderDispatches">) {
  return {
    ...(row.paymentFailure ? { paymentFailure: row.paymentFailure } : {}),
    ...(row.equipment ? { equipment: row.equipment } : {}),
    ...(row.outingKey ? { outingKey: row.outingKey } : {}),
    ...(row.storeReturn ? { storeReturn: row.storeReturn } : {}),
    ...(row.cancelledReturn ? { cancelledReturn: row.cancelledReturn } : {}),
    id: row._id,
    state: row.state,
    version: row.version,
    assignedTo: row.assignedTo,
    assignedName: row.assignedName,
    assigned: row.assigned,
    departed: row.departed ?? null,
    delivered: row.delivered ?? null,
    issue: row.issue ?? null,
    ...(row.issueAttachmentIds
      ? { issueAttachmentIds: row.issueAttachmentIds }
      : {}),
  };
}
export const couriers = query({
  args: { ...scope, includeHistory: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    if (args.mode !== "atendimento") throw new ConvexError("client_forbidden");
    const assignments = await ctx.db
      .query("productionAssignments")
      .withIndex("by_unit_operator", (q) => q.eq("unit", args.unit))
      .collect();
    const rows = (await ctx.db.query("operators").collect())
      .filter(
        (op) =>
          op.active &&
          (op.role === "delivery" ||
            assignments.some(
              (a) =>
                a.operatorRef === op._id && a.functions?.includes("delivery"),
            )) &&
          (op.units.includes(args.unit) || op.units.includes("*")),
      )
      .map((op) => ({ id: op._id, code: op.operatorId, name: op.name }));
    if (!args.includeHistory) return rows;
    const people = new Map(rows.map((row) => [row.id, row]));
    for (const row of await ctx.db
      .query("orderDispatches")
      .withIndex("by_unit_state_time", (q) => q.eq("unit", args.unit))
      .collect()) {
      if (people.has(row.assignedTo)) continue;
      const person = await ctx.db.get(row.assignedTo);
      if (person)
        people.set(person._id, {
          id: person._id,
          code: person.operatorId,
          name: person.name,
        });
    }
    return [...people.values()].sort((a, b) => a.code.localeCompare(b.code));
  },
});
async function outingRows(ctx: Ctx, row: Doc<"orderDispatches">) {
  return row.outingKey
    ? ctx.db
        .query("orderDispatches")
        .withIndex("by_outing", (q) =>
          q.eq("unit", row.unit).eq("outingKey", row.outingKey),
        )
        .collect()
    : [row];
}

function outingHasPendingReturn(
  rows: Doc<"orderDispatches">[],
  owner: Doc<"orderDispatches">["assignedTo"],
) {
  return rows.some(
    (row) =>
      row.assignedTo !== owner ||
      (row.state !== "delivered" && !row.cancelledReturn),
  );
}

async function departureTerminal(ctx: Ctx, current: Doc<"orderDispatches">) {
  const { unit, assignedTo } = current;
  if (unit !== "matriz") return null;
  const [assigned, open, equipment] = await Promise.all([
    ctx.db
      .query("orderDispatches")
      .withIndex("by_courier_state_time", (q) =>
        q.eq("unit", unit).eq("assignedTo", assignedTo).eq("state", "assigned"),
      )
      .collect(),
    ctx.db
      .query("orderDispatches")
      .withIndex("by_courier_return", (q) =>
        q.eq("unit", unit).eq("assignedTo", assignedTo).eq("returnOpen", true),
      )
      .collect(),
    paymentEquipment(
      ctx,
      { unit, order: current.order, mode: "delivery" },
      assignedTo,
    ),
  ]);
  const orders = new Map([...assigned, ...open].map((row) => [row._id, row]));
  const balances = await Promise.all(
    [...orders.values()].map(async (row) => {
      if (row.storeReturn || row.cancelledReturn) return null;
      const [original, record] = await Promise.all([
        source(ctx, unit, row.order, true).catch((error) => {
          if (
            error instanceof ConvexError &&
            error.data === "dispatch_unavailable"
          )
            return null;
          throw error;
        }),
        financialRecord(ctx, unit, row.order),
      ]);
      if (!original?.currentDelivery || original.cancelled) return null;
      const balance = Math.max(
        0,
        (await financialSource(ctx, unit, row.order)).totalCents -
          netReceived(record),
      );
      const pix =
        balance > 0 &&
        hasPixBalance(original, record) &&
        (await pixPlannedOnTerminal(ctx, unit, row.order));
      return { balance, pix };
    }),
  );
  const balanceCents = balances.reduce(
    (sum, item) => sum + (item?.balance ?? 0),
    0,
  );
  const requiresPix = balances.some((item) => item?.pix);
  const compatible = equipment.rows.filter(
    (item) => item.issued && (!requiresPix || terminalSupportsPix(unit, item)),
  );
  return {
    balanceCents,
    ordersWithBalance: balances.filter((item) => (item?.balance ?? 0) > 0)
      .length,
    blocked: balanceCents > 0 && compatible.length === 0,
    awaitingAcceptance: Boolean(
      equipment.awaitingAcceptance?.some(
        (terminal) => !requiresPix || terminalSupportsPix(unit, terminal),
      ),
    ),
    equipment: compatible,
  };
}

export const detail = query({
  args: { ...scope, order: basketOrder },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args);
    const row = await dispatchForOrder(ctx, args.unit, args.order);
    owns(actor, row, args.mode);
    const orderSource = await source(ctx, args.unit, args.order, true);
    const financial = await financialRecord(ctx, args.unit, args.order);
    const selectedPayment = deliveryPreference({
      method:
        financial?.paymentPreference?.method ??
        orderSource.payment?.method ??
        "",
      portions:
        financial?.paymentPreference?.portions ??
        (orderSource.payment && "portions" in orderSource.payment
          ? orderSource.payment.portions
          : undefined),
      cashChange: null,
      cashTenderCents: null,
    });
    const departure =
      row?.state === "assigned" ? await departureTerminal(ctx, row) : null;
    const equipment =
      departure?.equipment ??
      (
        await paymentEquipment(
          ctx,
          { ...args, mode: "delivery" },
          row?.assignedTo,
        )
      ).rows;
    const hasPix = hasPixBalance(orderSource, financial);
    const pixOnTerminal =
      hasPix && (await pixPlannedOnTerminal(ctx, args.unit, args.order));
    const terminalRequired = Boolean(departure?.balanceCents);
    const departureCashBlocked = departure
      ? (await cashHandoffSnapshot(ctx, args.unit, args.order)).blocked
      : null;
    const conference = await conferenceForOrder(ctx, args.unit, args.order);
    const sachets =
      row?.state === "assigned" ? await sachetChecklist(ctx, row) : null;
    const reviewSource =
      conference && row?.state === "assigned"
        ? await conferenceSource(ctx, args.unit, args.order)
        : null;
    const receipt = await handoff(ctx, args.unit, args.order, row);
    const courierCorrections =
      args.mode === "delivery" && row?.assignedTo === actor._id &&
      row.state === "assigned" && orderSource.ready && !receipt.confirmed
        ? (conference?.corrections ?? []).flatMap((issue) =>
            issue.reported.actor.operatorId === actor._id && issue.corrected && issue.verified
              ? [{ id: issue.id, item: issue.itemName, reason: issue.reason, at: issue.verified.at }]
              : [],
          )
        : [];
    return {
      ...orderSource,
      ...(row?.assignedTo === actor._id && hasSoloShiftAuthorization(actor, args.unit)
        ? { soloShiftCourier: true } : {}),
      selectedPayment: selectedPayment
        ? {
            method: selectedPayment.method,
            portions: selectedPayment.portions ?? [],
          }
        : null,
      ...(sachets && row
        ? {
            sachets: {
              version: sachets.prior?.version ?? 0,
              mayonnaise: {
                count: sachets.mayonnaise.count,
                refused: sachets.mayonnaise.refused,
              },
              ketchup: {
                count: sachets.ketchup.count,
                refused: sachets.ketchup.refused,
              },
              check: sachets.check
                ? {
                    counts: sachets.check.counts,
                    refused: sachets.check.refused,
                    prepared: sachets.check.prepared,
                    confirmed: sachets.check.confirmed ?? null,
                    adjustment: sachets.check.adjustment ?? null,
                    ...(sachets.check.soloShift ? { soloShift: sachets.check.soloShift } : {}),
                  }
                : null,
              ...sachetChecklistActions(actor, row, sachets.check),
            },
          }
        : {}),
      prepaidClosedAt:
        financial?.prepaidClosed && !financial.adjustmentVersion
          ? financial.prepaidClosed.at
          : null,
      equipment: row?.departed && row.equipment ? row.equipment : equipment,
      terminalRequired,
      terminalBlocked: departure?.blocked ?? false,
      terminalAcceptancePending: Boolean(
        departure?.blocked && departure.awaitingAcceptance,
      ),
      terminalOptional: false,
      departureBalance: departure
        ? { cents: departure.balanceCents, orders: departure.ordersWithBalance }
        : null,
      departureCashBlocked,
      departureSettlementBlocked:
        row?.state === "assigned" && (await courierSettlementPending(ctx, row)),
      courierEligible:
        row?.state === "assigned"
          ? Boolean(await eligibleCourier(ctx, args.unit, row.assignedTo))
          : null,
      pixOnTerminal,
      canPlanTerminalPix:
        row?.state === "assigned" && terminalPixEnabled(args.unit) && hasPix,
      returnBlocked:
        row?.state === "delivered" && !row.storeReturn && Boolean(row.outingKey)
          ? outingHasPendingReturn(await outingRows(ctx, row), row.assignedTo)
          : false,
      ...(await operationalCardProjection(
        ctx,
        args.unit,
        args.order,
        orderSource.items,
      )),
      conference:
        conference?.released && orderSource.ready
          ? (conference.confirmation?.fact ?? conference.released)
          : null,
      historyPrelude: await readOrderHistoryPrelude(ctx, args.unit, args.order),
      dispatch: row ? result(row) : null,
      completion: {
        completed: await financialCompletion(
          ctx,
          args.unit,
          args.order,
          financial,
        ),
        at: financial?.finalized?.at ?? null,
      },
      handoff: receipt,
      ...(courierCorrections.length ? { courierCorrections } : {}),
      refusalReview:
        reviewSource && conference
          ? {
              version: conference.version,
              fingerprint: await receiptHash(reviewSource.fingerprint),
              items: await correctionProblemItems(ctx, reviewSource),
            }
          : null,
      paymentProgress: {
        balanceCents: orderSource.totalCents - netReceived(financial),
        confirmed:
          Boolean(financial?.receipt) &&
          orderSource.totalCents === netReceived(financial),
        receivedAt:
          Math.max(
            financial?.receipt?.fact.at ?? 0,
            ...(financial?.supplements ?? []).map((s) => s.fact.at),
          ) || null,
        settlementRequired: settlementRequired(financial ?? {}),
        presentedAt: financial?.presented?.fact.at ?? null,
        checkedAt:
          financial?.checked?.differenceCents === 0 &&
          financial.saleId &&
          !settlementRequired(financial)
            ? financial.checked.fact.at
            : null,
      },
      basketProgress: null as {
        issued: Doc<"orderBasketControls">["issued"];
        returned: Doc<"orderBasketControls">["issued"] | null;
        received: Doc<"orderBasketControls">["issued"] | null;
        issue: string | null;
      } | null,
    };
  },
});
export async function handoff(
  ctx: Ctx,
  unit: string,
  order: BasketOrder,
  row: Doc<"orderDispatches"> | null,
) {
  const conference = await conferenceForOrder(ctx, unit, order);
  const numbers: string[] = [];
  if (!row)
    return {
      fingerprint: "",
      confirmed: null,
      checked: null,
      refused: null,
      numbers,
    };
  const source = await changeSource(ctx, unit, order);
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(
      JSON.stringify([
        source.fingerprint,
        conference?.version,
        numbers,
        row.assignedTo,
        row.assigned.at,
      ]),
    ),
  );
  const fingerprint = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  const confirmation = await ctx.db
    .query("orderDispatchConfirmations")
    .withIndex("by_dispatch_fingerprint", (q) =>
      q.eq("dispatchId", row._id).eq("fingerprint", fingerprint),
    )
    .unique();
  const refusals = await ctx.db
    .query("orderDispatchConfirmations")
    .withIndex("by_dispatch_fingerprint", (q) => q.eq("dispatchId", row._id))
    .order("desc")
    .take(100);
  const refusal = refusals.find(
    (value) =>
      value.outcome === "refused" &&
      conference?.corrections?.some(
        (issue) => issue.id === value.correctionId && !issue.verified,
      ),
  );
  return {
    fingerprint,
    confirmed:
      confirmation &&
      (!confirmation.outcome || confirmation.outcome === "received")
        ? confirmation.fact
        : null,
    checked:
      confirmation?.checked ??
      (confirmation && !confirmation.outcome ? confirmation.fact : null),
    refused: refusal
      ? {
          fact: refusal.refused!,
          correctionId: refusal.correctionId!,
          reason:
            conference?.corrections?.find(
              (value) => value.id === refusal.correctionId,
            )?.reason ?? "",
          target: conference?.corrections?.find(
            (value) => value.id === refusal.correctionId,
          )?.target,
          attachmentIds: conference?.corrections?.find(
            (value) => value.id === refusal.correctionId,
          )?.attachmentIds,
        }
      : null,
    numbers,
  };
}
const receiptArgs = {
  ...scope,
  order: basketOrder,
  expectedVersion: v.number(),
  expectedFingerprint: v.string(),
};
async function receiptContext(
  ctx: MutationCtx,
  args: {
    credential: string;
    unit: string;
    mode: "atendimento" | "delivery";
    order: BasketOrder;
    expectedVersion: number;
    expectedFingerprint: string;
  },
) {
  const actor = await authorize(ctx, args);
  if (args.mode !== "delivery") throw new ConvexError("client_forbidden");
  const row = await dispatchForOrder(ctx, args.unit, args.order);
  owns(actor, row, args.mode);
  const current = await source(ctx, args.unit, args.order);
  if (
    !row ||
    row.state !== "assigned" ||
    row.issue ||
    !current.ready ||
    current.cancelled
  )
    throw new ConvexError("dispatch_invalid_state");
  if (row.version !== args.expectedVersion)
    throw new ConvexError("dispatch_conflict");
  const proof = await handoff(ctx, args.unit, args.order, row);
  if (proof.fingerprint !== args.expectedFingerprint)
    throw new ConvexError("dispatch_conflict");
  const confirmation = await ctx.db
    .query("orderDispatchConfirmations")
    .withIndex("by_dispatch_fingerprint", (q) =>
      q.eq("dispatchId", row._id).eq("fingerprint", proof.fingerprint),
    )
    .unique();
  return { actor, row, proof, confirmation };
}
async function checkReceiptFact(
  ctx: MutationCtx,
  args: Parameters<typeof receiptContext>[1],
) {
  const { actor, row, proof } = await receiptContext(ctx, args);
  if (proof.checked) return proof.checked;
  const fact = {
    actor: { operatorId: actor._id, name: actor.name, role: actor.role },
    at: Date.now(),
  };
  await ctx.db.insert("orderDispatchConfirmations", {
    unit: args.unit,
    order: args.order,
    dispatchId: row._id,
    fingerprint: proof.fingerprint,
    fact,
    checked: fact,
    outcome: "checked",
  });
  return fact;
}
export const checkReceipt = mutation({
  args: receiptArgs,
  handler: checkReceiptFact,
});
async function confirmReceiptFact(
  ctx: MutationCtx,
  args: Parameters<typeof receiptContext>[1],
) {
  const { actor, row, proof, confirmation } = await receiptContext(ctx, args);
  if (proof.confirmed) return proof.confirmed;
  if (!proof.checked || !confirmation)
    throw new ConvexError("dispatch_check_required");
  const fact = {
    actor: { operatorId: actor._id, name: actor.name, role: actor.role },
    at: Date.now(),
  };
  await ctx.db.patch(confirmation._id, { fact, outcome: "received" });
  await closeDeliveryPushAlerts(ctx, row._id);
  return fact;
}
export const confirmReceipt = mutation({
  args: receiptArgs,
  handler: confirmReceiptFact,
});
export const checkAndConfirmReceipt = mutation({
  args: receiptArgs,
  handler: async (ctx, args) => {
    await checkReceiptFact(ctx, args);
    return confirmReceiptFact(ctx, args);
  },
});
// The assigned courier has already checked every item in the paper handoff.
// Reuse the existing receipt gates and facts, without confirming client delivery.
export async function receivePaperOrder(
  ctx: MutationCtx,
  args: {
    credential: string;
    unit: string;
    order: BasketOrder;
  },
) {
  const row = await dispatchForOrder(ctx, args.unit, args.order);
  if (!row) throw new ConvexError("dispatch_invalid_state");
  const proof = await handoff(ctx, args.unit, args.order, row);
  const receipt = {
    ...args,
    mode: "delivery" as const,
    expectedVersion: row.version,
    expectedFingerprint: proof.fingerprint,
  };
  await checkReceiptFact(ctx, receipt);
  return confirmReceiptFact(ctx, receipt);
}
export const refuseReceipt = mutation({
  args: {
    ...receiptArgs,
    operationId: v.string(),
    conferenceVersion: v.number(),
    reviewFingerprint: v.string(),
    itemKey: v.string(),
    target: sectorReturnTarget,
    station: v.optional(productionStation),
    requiresReturn: v.boolean(),
    note: v.string(),
    recipientId: v.optional(v.id("operators")),
    routingVersion: v.optional(v.literal(1)),
    attachmentIds: reasonAttachmentIds,
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args);
    if (args.mode !== "delivery" || !/^[a-f0-9]{64}$/.test(args.operationId))
      throw new ConvexError("client_forbidden");
    const row = await dispatchForOrder(ctx, args.unit, args.order);
    owns(actor, row, args.mode);
    const payload = JSON.stringify([
      "refuse_receipt",
      args.order,
      args.expectedVersion,
      args.expectedFingerprint,
      args.conferenceVersion,
      args.reviewFingerprint,
      args.itemKey,
      args.target,
      args.station,
      args.requiresReturn,
      args.note,
      args.attachmentIds,
      ...(args.routingVersion || args.recipientId
        ? [args.routingVersion, args.recipientId]
        : []),
    ]);
    const prior = await ctx.db
      .query("orderDispatchOperations")
      .withIndex("by_operation", (q) =>
        q
          .eq("actorId", actor._id)
          .eq("unit", args.unit)
          .eq("operationId", args.operationId),
      )
      .unique();
    if (prior) {
      if (prior.fingerprint !== payload)
        throw new ConvexError("dispatch_conflict");
      return prior.result;
    }
    const { proof, confirmation } = await receiptContext(ctx, args);
    if (
      !row ||
      !proof.checked ||
      !confirmation ||
      proof.confirmed ||
      proof.refused
    )
      throw new ConvexError("dispatch_invalid_state");
    await changeCorrection(
      ctx,
      {
        credential: args.credential,
        unit: args.unit,
        order: args.order,
        action: "report",
        expectedVersion: args.conferenceVersion,
        expectedFingerprint: args.reviewFingerprint,
        operationId: args.operationId,
        itemKey: args.itemKey,
        target: args.target,
        station: args.station,
        requiresReturn: args.requiresReturn,
        recipientId: args.recipientId,
        routingVersion: args.routingVersion,
        note: args.note,
        attachmentIds: args.attachmentIds,
      },
      actor,
      { dispatchRefusal: true },
    );
    const refused = {
      actor: { operatorId: actor._id, name: actor.name, role: actor.role },
      at: Date.now(),
    };
    await ctx.db.patch(confirmation._id, {
      outcome: "refused",
      refused,
      correctionId: args.operationId,
    });
    await ctx.db.patch(row._id, { version: row.version + 1 });
    if (isManagerRole(actor.role) && args.requiresReturn) {
      const data = await snapshot(ctx, args.unit, args.order);
      const src = await conferenceSource(ctx, args.unit, args.order);
      const item = src.items.find((i) => i.key === args.itemKey);
      if (
        item &&
        allowedTargets(data).targets.some((t) => t.value === item.sector)
      ) {
        const current = (await conferenceForOrder(ctx, args.unit, args.order))!;
        await changeCorrection(
          ctx,
          {
            credential: args.credential,
            unit: args.unit,
            order: args.order,
            action: "authorize",
            expectedVersion: current.version,
            expectedFingerprint: await receiptHash(src.fingerprint),
            operationId: await receiptHash(args.operationId + ":return"),
            correctionId: args.operationId,
            returnFingerprint: await returnSnapshotFingerprint(data),
          },
          actor,
        );
      }
    }
    await closeDeliveryPushAlerts(ctx, row._id);
    const after = result((await ctx.db.get(row._id))!);
    await ctx.db.insert("orderDispatchOperations", {
      unit: args.unit,
      actorId: actor._id,
      operationId: args.operationId,
      fingerprint: payload,
      result: after,
    });
    return after;
  },
});
const readySearchArgs = {
  ...scope,
  origin: v.union(v.literal("catalog"), v.literal("pdv")),
  paginationOpts: paginationOptsValidator,
  filters: v.optional(deliveryFilters),
  search: v.optional(v.string()),
};
export const readySource = internalQuery({
  args: { ...readySearchArgs, readAllForNotices: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args);
    page(args.paginationOpts);
    await validateDeliveryFilters(ctx, args.unit, actor, args.filters);
    if (args.mode !== "atendimento") throw new ConvexError("client_forbidden");
    if (args.filters?.courierId)
      return { page: [], isDone: true, continueCursor: "" };
    if (args.origin === "catalog" && args.unit !== "matriz")
      return { page: [], isDone: true, continueCursor: "" };
    const data =
      args.origin === "catalog"
        ? await readQueuePage(
            ctx.db
              .query("catalogOperationalOrders")
              .withIndex("by_unit_state_time", (q) =>
                q.eq("unit", "matriz").eq("state", "aceito"),
              )
              .order("asc"),
            args,
          )
        : await readQueuePage(
            ctx.db
              .query("pedidos")
              .withIndex("by_unit_status", (q) =>
                q.eq("unit", args.unit).eq("status", "pronto"),
              )
              .order("asc"),
            args,
          );
    const rows = [];
    for (const row of data.page) {
      const order: BasketOrder =
        "requestId" in row
          ? { kind: "catalog", requestId: row.requestId }
          : { kind: "presencial", pedidoId: row._id };
      if (
        "requestId" in row &&
        (row.receipt.delivery.fulfillment !== "delivery" ||
          operationalProgress(row).workState !== "ready")
      )
        continue;
      if (
        !("requestId" in row) &&
        (row.modalidadeAtendimento !== "delivery" ||
          row.statusEntidade !== "ativo")
      )
        continue;
      const dispatch = await dispatchForOrder(ctx, args.unit, order);
      if (
        dispatch &&
        (dispatch.state !== "assigned" ||
          (await conferenceReleased(ctx, args.unit, order)))
      )
        continue;
      if (!(await orderMatchesSearch(ctx, args.unit, order, args.search)))
        continue;
      if (
        !(await matchesDeliveryFilters(
          ctx,
          args.unit,
          order,
          args.filters,
          null,
        ))
      )
        continue;
      rows.push({
        order,
        noticeToken: await orderNoticeToken(ctx, args.unit, order),
        ...(await source(ctx, args.unit, order)),
        dispatch: dispatch ? result(dispatch) : null,
        ...(await operationalCardProjection(ctx, args.unit, order)),
      });
    }
    return { ...data, page: rows };
  },
});
export const ready = searchableQueue(
  readySearchArgs,
  readySource,
  "operations/dispatch:readySource",
);
const journeyArgs = {
  ...scope,
  origin: v.union(v.literal("catalog"), v.literal("pdv")),
  stage: v.union(
    v.literal("received"),
    v.literal("preparing"),
    v.literal("ready"),
    v.literal("delivery"),
    v.literal("returning"),
    v.literal("settlement"),
    v.literal("completed"),
  ),
  paginationOpts: paginationOptsValidator,
  search: v.optional(v.string()),
  includeReturns: v.optional(v.boolean()),
};
export const journeySource = internalQuery({
  args: { ...journeyArgs, readAllForNotices: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    page(args.paginationOpts);
    if (args.mode !== "atendimento") throw new ConvexError("client_forbidden");
    if (args.origin === "catalog" && args.unit !== "matriz")
      return { page: [], isDone: true, continueCursor: "" };
    const data =
      args.origin === "catalog"
        ? await readQueuePage(
            ctx.db
              .query("catalogOperationalOrders")
              .withIndex("by_unit_state_time", (q) =>
                q.eq("unit", "matriz").eq("state", "aceito"),
              )
              .order("asc"),
            args,
          )
        : await readQueuePage(
            ctx.db
              .query("pedidos")
              .withIndex("by_unit_data", (q) => q.eq("unit", args.unit))
              .order("asc"),
            args,
          );
    const rows = [];
    for (const row of data.page) {
      if (
        !("requestId" in row) &&
        (row.modalidadeAtendimento !== "delivery" ||
          row.statusEntidade !== "ativo")
      )
        continue;
      const order: BasketOrder =
        "requestId" in row
          ? { kind: "catalog", requestId: row.requestId }
          : { kind: "presencial", pedidoId: row._id };
      const journey = await readServiceJourney(ctx, args.unit, order);
      if (!journey) continue;
      const stage =
        order.kind === "presencial"
          ? pdvDeliveryStage(row as Doc<"pedidos">, journey.stage)
          : journey.stage === "delivered"
            ? "ready"
            : journey.stage;
      const visibleStage =
        stage === "delivery" ? (journey.deliveryFollowUp ?? stage) : stage;
      const includesReturningOrder =
        args.includeReturns && args.stage === "settlement" && visibleStage === "returning";
      if (visibleStage !== args.stage && !includesReturningOrder) continue;
      if (!(await orderMatchesSearch(ctx, args.unit, order, args.search)))
        continue;
      const dispatch = await dispatchForOrder(ctx, args.unit, order);
      const financial =
        args.stage === "completed"
          ? await financialRecord(ctx, args.unit, order)
          : null;
      rows.push({
        order,
        noticeToken: await orderNoticeToken(ctx, args.unit, order),
        ...(await source(ctx, args.unit, order, true)),
        dispatch: dispatch ? result(dispatch) : null,
        prepaidClosedAt:
          financial?.prepaidClosed && !financial.adjustmentVersion
            ? financial.prepaidClosed.at
            : null,
        ...(await operationalCardProjection(ctx, args.unit, order)),
      });
    }
    return { ...data, page: rows };
  },
});
export const journey = searchableQueue(
  journeyArgs,
  journeySource,
  "operations/dispatch:journeySource",
);

type QueuePoint = { latitude: number; longitude: number };
function storePoint(unit: string): QueuePoint | null {
  try {
    const point = JSON.parse(process.env.ORDER_QUEUE_STORE_POINTS ?? "{}")[unit] as QueuePoint | undefined;
    return point && Number.isFinite(point.latitude) && Math.abs(point.latitude) <= 90 &&
      Number.isFinite(point.longitude) && Math.abs(point.longitude) <= 180 ? point : null;
  } catch {
    return null;
  }
}

export const queueOrderOptions = query({
  args: scope,
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    return { distance: Boolean(storePoint(args.unit)) };
  },
});

function distanceToStore(start: QueuePoint, end: QueuePoint) {
  const rad = Math.PI / 180;
  const lat = Math.sin((end.latitude - start.latitude) * rad / 2);
  const lon = Math.sin((end.longitude - start.longitude) * rad / 2);
  return lat * lat + lon * lon * Math.cos(start.latitude * rad) * Math.cos(end.latitude * rad);
}

export async function orderedDispatchRow(ctx: QueryCtx, unit: string, order: BasketOrder, completed: boolean) {
  const dispatch = await dispatchForOrder(ctx, unit, order);
  const financial = completed ? await financialRecord(ctx, unit, order) : null;
  return {
    order,
    noticeToken: await orderNoticeToken(ctx, unit, order),
    ...(await source(ctx, unit, order, true)),
    dispatch: dispatch ? result(dispatch) : null,
    prepaidClosedAt: financial?.prepaidClosed && !financial.adjustmentVersion ? financial.prepaidClosed.at : null,
    ...(await operationalCardProjection(ctx, unit, order)),
  };
}

export const orderedJourney = query({
  args: {
    ...scope,
    stage: journeyArgs.stage,
    search: journeyArgs.search,
    paginationOpts: paginationOptsValidator,
    orderBy: journeyOrderBy,
  },
  handler: async (ctx, args) => {
    await authorize(ctx, args);
    page(args.paginationOpts);
    if (args.mode !== "atendimento") throw new ConvexError("client_forbidden");
    if ((args.search?.trim().length ?? 0) > 100) throw new ConvexError("tracking_invalid_search");
    const reference = args.orderBy === "distance" && args.stage === "delivery" ? storePoint(args.unit) : null;
    const [catalog, pdv] = await Promise.all([
      args.unit === "matriz" ? ctx.db.query("catalogOperationalOrders")
        .withIndex("by_unit_state_time", q => q.eq("unit", "matriz").eq("state", "aceito")).collect() : [],
      ctx.db.query("pedidos").withIndex("by_unit_data", q => q.eq("unit", args.unit)).collect(),
    ]);
    const ranked: Array<QueueKey & { order: BasketOrder }> = [];
    for (const row of [...catalog, ...pdv]) {
      const request = "requestId" in row ? await ctx.db.get(row.requestId) : null;
      if ("requestId" in row && (!request || request.unit !== args.unit)) continue;
      if (!("requestId" in row) && (row.modalidadeAtendimento !== "delivery" || row.statusEntidade !== "ativo")) continue;
      const order: BasketOrder = "requestId" in row ? { kind: "catalog", requestId: row.requestId } : { kind: "presencial", pedidoId: row._id };
      const journey = await readServiceJourney(ctx, args.unit, order);
      if (!journey) continue;
      const stage = "requestId" in row ? (journey.stage === "delivered" ? "ready" : journey.stage) : pdvDeliveryStage(row, journey.stage);
      if ((stage === "delivery" ? journey.deliveryFollowUp ?? stage : stage) !== args.stage) continue;
      if (!(await orderMatchesSearch(ctx, args.unit, order, args.search))) continue;
      const arrived = "requestId" in row ? request?.submittedAt ?? row.acceptedAt : pdvArrival(row);
      const rawNumber = "requestId" in row ? request?.protocolNumber : row.numero;
      const point = reference ? (await approvedDeliveryLocation(ctx, args.unit, order))?.point : null;
      const key = queueKey(dispatchKey(order), arrived, rawNumber, args.orderBy === "number");
      if (reference) key.sort = point ? distanceToStore(reference, point) : Number.MAX_SAFE_INTEGER;
      ranked.push({ ...key, order });
    }
    const sorted = orderedQueuePage(ranked, args.paginationOpts);
    const rows = await Promise.all(sorted.page.map(({ order }) =>
      orderedDispatchRow(ctx, args.unit, order, args.stage === "completed")));
    return { ...sorted, page: rows };
  },
});
const listSearchArgs = {
  ...scope,
  state: dispatchState,
  paginationOpts: paginationOptsValidator,
  filters: v.optional(deliveryFilters),
  search: v.optional(v.string()),
  orderBy: v.optional(journeyOrderBy),
};
export const listSource = internalQuery({
  args: { ...listSearchArgs, readAllForNotices: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args);
    page(args.paginationOpts);
    await validateDeliveryFilters(ctx, args.unit, actor, args.filters);
    const courierId =
      args.mode === "delivery" && !isManagerRole(actor.role)
        ? actor._id
        : args.filters?.courierId;
    const ordered = args.orderBy !== undefined && !args.readAllForNotices;
    const pagination = ordered ? { ...args, readAllForNotices: true } : args;
    const data = courierId
      ? await readQueuePage(
          ctx.db
            .query("orderDispatches")
            .withIndex("by_courier_state_time", (q) =>
              q
                .eq("unit", args.unit)
                .eq("assignedTo", courierId)
                .eq("state", args.state),
            )
            .order("desc"),
          pagination,
        )
      : await readQueuePage(
          ctx.db
            .query("orderDispatches")
            .withIndex("by_unit_state_time", (q) =>
              q.eq("unit", args.unit).eq("state", args.state),
            )
            .order("desc"),
          pagination,
        );
    const selected: (typeof data.page)[number][] = [];
    const ranked: Array<QueueKey & { row: (typeof data.page)[number] }> = [];
    const reference = ordered && args.orderBy === "distance" ? storePoint(args.unit) : null;
    for (const row of data.page) {
      if (
        row.state === "assigned" &&
        !(await conferenceReleased(ctx, args.unit, row.order)) &&
        !(await conferenceReadyForCourier(ctx, args.unit, row.order))
      )
        continue;
      const original =
        row.order.kind === "catalog"
          ? await ctx.db.get(row.order.requestId)
          : await ctx.db.get(row.order.pedidoId);
      if (
        !original ||
        original.unit !== args.unit ||
        ("submittedAt" in original
          ? currentReceipt(original).delivery.fulfillment !== "delivery"
          : original.modalidadeAtendimento !== "delivery")
      )
        continue;
      if (
        (await orderMatchesSearch(ctx, args.unit, row.order, args.search)) &&
        !(await financialCompletion(ctx, args.unit, row.order)) &&
        (args.state !== "delivered" ||
          deliveryFollowUpStage(row) === "returning") &&
        (await matchesDeliveryFilters(
          ctx,
          args.unit,
          row.order,
          args.filters,
          row,
        ))
      ) {
        selected.push(row);
        if (ordered) {
          const arrived = "submittedAt" in original ? original.submittedAt : pdvArrival(original);
          const number = "submittedAt" in original ? original.protocolNumber : original.numero;
          const point = reference ? (await approvedDeliveryLocation(ctx, args.unit, row.order))?.point : null;
          const key = queueKey(dispatchKey(row.order), arrived, number, args.orderBy === "number");
          if (reference) key.sort = point ? distanceToStore(reference, point) : Number.MAX_SAFE_INTEGER;
          ranked.push({ ...key, row });
        }
      }
    }
    const sorted = ordered ? orderedQueuePage(ranked, args.paginationOpts) : null;
    return {
      ...(sorted ?? data),
      page: await Promise.all(
        (sorted ? sorted.page.map(({ row }) => row) : selected).map(async (row) => ({
          order: row.order,
          noticeToken: await orderNoticeToken(ctx, args.unit, row.order),
          ...(await source(ctx, args.unit, row.order)),
          dispatch: result(row),
          ...(await operationalCardProjection(ctx, args.unit, row.order)),
        })),
      ),
    };
  },
});
export const list = searchableQueue(
  listSearchArgs,
  listSource,
  "operations/dispatch:listSource",
);

export const cashDepartureQueue = query({
  args: {
    credential: v.string(),
    unit: v.string(),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const session = await resolveOperatorSession(ctx, args.credential);
    if (!session) throw new ConvexError("client_unauthenticated");
    if (
      args.unit !== "matriz" ||
      (!session.units.includes(args.unit) && !session.units.includes("*")) ||
      !hasOperationalRole(session.operator, ["caixa", "gerente"], args.unit)
    )
      throw new ConvexError("client_forbidden");

    page(args.paginationOpts);
    const assigned = await ctx.db
      .query("orderDispatches")
      .withIndex("by_unit_state_time", (q) =>
        q.eq("unit", args.unit).eq("state", "assigned"),
      )
      .order("desc")
      .paginate(args.paginationOpts);
    const departures = new Map<string, ReturnType<typeof departureTerminal>>();
    const orders = await Promise.all(
      assigned.page.map(async (row) => {
        let original;
        try {
          original = await source(ctx, args.unit, row.order, true);
        } catch (error) {
          if (
            error instanceof ConvexError &&
            error.data === "dispatch_unavailable"
          )
            return null;
          throw error;
        }
        if (!original.currentDelivery || original.cancelled || row.issue)
          return null;
        const cash = await cashHandoffSnapshot(ctx, args.unit, row.order);
        const pixOnTerminal =
          hasPixBalance(original, cash.record) &&
          (await pixPlannedOnTerminal(ctx, args.unit, row.order));
        if (!departures.has(row.assignedTo))
          departures.set(row.assignedTo, departureTerminal(ctx, row));
        const departure = await departures.get(row.assignedTo);
        const terminalRequired = Boolean(departure?.balanceCents);
        if (!terminalRequired && !cash.required && !cash.invalid) return null;
        return {
          order: row.order,
          number: original.number,
          customer: original.customer,
          courierId: row.assignedTo,
          courierName: row.assignedName,
          terminalRequired,
          terminalPending: departure?.blocked ?? false,
          pixOnTerminal,
          cashRequired: cash.required || cash.invalid,
          cashPending: cash.invalid || cash.changeCents > cash.fundCents,
          paymentParts: cash.parts,
        };
      }),
    );
    return { ...assigned, page: orders.filter((row) => row !== null) };
  },
});
export const courierRoute = query({
  args: { credential: v.string(), unit: v.string() },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, { ...args, mode: "delivery" });
    const limit = 100;
    const [groups, open] = await Promise.all([
      Promise.all(
        (["en_route", "assigned"] as const).map((state) =>
          ctx.db
            .query("orderDispatches")
            .withIndex("by_courier_state_time", (q) =>
              q
                .eq("unit", args.unit)
                .eq("assignedTo", actor._id)
                .eq("state", state),
            )
            .take(limit + 1),
        ),
      ),
      ctx.db
        .query("orderDispatches")
        .withIndex("by_courier_return", (q) =>
          q
            .eq("unit", args.unit)
            .eq("assignedTo", actor._id)
            .eq("returnOpen", true),
        )
        .take(limit + 1),
    ]);
    const stops = await Promise.all(
      groups
        .flatMap((group) => group.slice(0, limit))
        .map(async (dispatch) => {
          if (dispatch.issue) return null;
          const ref = dispatch.order;
          const location = await approvedDeliveryLocation(ctx, args.unit, ref);
          if (ref.kind === "catalog") {
            const row = await ctx.db.get(ref.requestId);
            if (
              !row ||
              row.unit !== args.unit ||
              row.cancelled ||
              row.attendanceState !== "aceito"
            )
              return null;
            const { fulfillment, destination } = currentReceipt(row).delivery;
            if (fulfillment !== "delivery") return null;
            return {
              id: dispatch._id,
              order: ref,
              customer: row.contact.name,
              protocol: "#" + String(row.protocolNumber ?? 0).padStart(6, "0"),
              state: dispatch.state,
              point: location?.point ?? null,
              at: dispatch.departed?.at ?? dispatch.assigned.at,
              address: destination
                ? {
                    logradouro: destination.logradouro,
                    numero: destination.numero,
                    bairro: destination.bairro,
                    complemento: destination.complemento,
                    referencia: location?.reference || destination.referencia,
                  }
                : null,
            };
          }
          const row = await ctx.db.get(ref.pedidoId);
          if (
            !row ||
            row.unit !== args.unit ||
            row.adjustmentCancelled ||
            row.statusEntidade !== "ativo" ||
            row.status === "cancelado" ||
            row.modalidadeAtendimento !== "delivery"
          )
            return null;
          const address = row.enderecoEntrega;
          return {
            id: dispatch._id,
            order: ref,
            customer: row.clienteNomeSnapshot ?? "",
            protocol: "#" + row.numero,
            state: dispatch.state,
            point: location?.point ?? null,
            at: dispatch.departed?.at ?? dispatch.assigned.at,
            address: address
              ? {
                  logradouro: address.logradouro,
                  numero: address.numero,
                  bairro: address.bairro,
                  complemento: address.complemento,
                  referencia: location?.reference || address.referencia,
                  cidade: address.cidade,
                  uf: address.uf,
                }
              : null,
          };
        }),
    );
    const openOrders = await Promise.all(
      open.slice(0, limit).map(async (dispatch) => {
        const ref = dispatch.order;
        const catalog =
          ref.kind === "catalog" ? await ctx.db.get(ref.requestId) : null;
        const native =
          ref.kind === "presencial" ? await ctx.db.get(ref.pedidoId) : null;
        if ((catalog ?? native)?.unit !== args.unit) return null;
        return {
          id: dispatch._id,
          outing: dispatch.outingKey ?? dispatch._id,
          order: ref,
          customer: catalog?.contact.name ?? native?.clienteNomeSnapshot ?? "",
          protocol: catalog
            ? "#" + String(catalog.protocolNumber ?? 0).padStart(6, "0")
            : "#" + native!.numero,
          delivered: dispatch.state === "delivered",
          eligible:
            dispatch.state === "delivered" &&
            !dispatch.issue &&
            (catalog
              ? !catalog.cancelled &&
                currentReceipt(catalog).delivery.fulfillment === "delivery"
              : !native?.adjustmentCancelled &&
                native?.statusEntidade === "ativo" &&
                native.modalidadeAtendimento === "delivery"),
        };
      }),
    );
    const outings = new Map<
      string,
      NonNullable<(typeof openOrders)[number]>[]
    >();
    for (const order of openOrders) {
      if (!order) continue;
      const group = outings.get(order.outing);
      if (group) group.push(order);
      else outings.set(order.outing, [order]);
    }
    return {
      limited: groups.some((group) => group.length > limit),
      returnsLimited: open.length > limit,
      outings: Array.from(outings, ([id, orders]) => ({ id, orders })),
      stops: stops
        .filter((stop) => stop !== null)
        .sort(
          (a, b) =>
            Number(b.state === "en_route") - Number(a.state === "en_route") ||
            a.at - b.at ||
            a.id.localeCompare(b.id),
        )
        .map(({ id, order, customer, protocol, state, address, point }) => ({
          id,
          order,
          customer,
          protocol,
          state,
          address,
          point,
        })),
    };
  },
});
export const events = query({
  args: {
    ...scope,
    order: basketOrder,
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args);
    page(args.paginationOpts);
    const row = await dispatchForOrder(ctx, args.unit, args.order);
    owns(actor, row, args.mode);
    await source(ctx, args.unit, args.order, true);
    if (!row) return { page: [], isDone: true, continueCursor: "" };
    const data = await ctx.db
      .query("orderDispatchEvents")
      .withIndex("by_dispatch_version", (q) => q.eq("dispatchId", row._id))
      .order("asc")
      .paginate(args.paginationOpts);
    return {
      ...data,
      page: data.page.map((event) => ({
        id: event._id,
        action: event.action,
        actorName: event.actor.name,
        timestamp: event.timestamp,
        note: event.note ?? null,
        ...(event.attachmentIds ? { attachmentIds: event.attachmentIds } : {}),
        assignedName: event.after.assignedName,
      })),
    };
  },
});
export const change = mutation({
  args: {
    ...scope,
    order: basketOrder,
    action: dispatchAction,
    expectedVersion: v.number(),
    operationId: v.string(),
    courierId: v.optional(v.id("operators")),
    expectedScheduleVersion: v.optional(v.number()),
    note: v.optional(v.string()),
    attachmentIds: reasonAttachmentIds,
    contextual: v.optional(v.literal(true)),
    paidConfirmation: v.optional(v.literal(true)),
    paymentFailureNote: v.optional(v.string()),
    cashShiftId: v.optional(v.id("cashShifts")),
  },
  returns: dispatchResult,
  handler: async (ctx, args) => {
    const session = args.contextual || args.cashShiftId
      ? await resolveOperatorSession(ctx, args.credential)
      : null;
    if (args.cashShiftId) {
      const shift = await ctx.db.get(args.cashShiftId);
      if (!session || session.delegatedBy || args.contextual || args.mode !== "atendimento" ||
          args.action !== "return_store" || args.unit !== "matriz" ||
          (!session.units.includes(args.unit) && !session.units.includes("*")) ||
          !hasOperationalRole(session.operator, ["caixa", "gerente"], args.unit) ||
          shift?.unit !== args.unit ||
          (shift.owner.operatorId !== session.operator._id && !isManagerRole(session.operator.role)))
        throw new ConvexError("client_forbidden");
    }
    if (
      args.contextual &&
      (!session ||
        args.action !== "resolve_issue" ||
        args.mode !== "atendimento" ||
        !args.unit ||
        args.unit === "*" ||
        (!session.units.includes(args.unit) && !session.units.includes("*")) ||
        args.courierId ||
        args.expectedScheduleVersion !== undefined ||
        args.attachmentIds?.length)
    )
      throw new ConvexError("client_forbidden");
    const actor = session?.operator ?? (await authorize(ctx, args));
    const failureNote = args.paymentFailureNote?.trim();
    if (
      args.paymentFailureNote !== undefined &&
      (args.action !== "deliver" ||
        !failureNote ||
        failureNote.length > 2000 ||
        args.paidConfirmation)
    )
      throw new ConvexError("dispatch_invalid");
    const operational = args.action === "depart" || args.action === "deliver";
    const issueAction =
      args.action === "report_issue" || args.action === "resolve_issue";
    if (args.attachmentIds?.length && !issueAction)
      throw new ConvexError("dispatch_invalid");
    if (
      ((operational || (args.action === "return_store" && !args.cashShiftId)) &&
        args.mode !== "delivery") ||
      ((args.action === "assign" || args.action === "resolve_issue") &&
        args.mode !== "atendimento")
    )
      throw new ConvexError("client_forbidden");
    if (
      !/^[a-f0-9]{64}$/.test(args.operationId) ||
      !Number.isSafeInteger(args.expectedVersion) ||
      args.expectedVersion < 0
    )
      throw new ConvexError("dispatch_invalid");
    const fingerprint = JSON.stringify({
      order: args.order,
      action: args.action,
      version: args.expectedVersion,
      courierId: args.courierId ?? null,
      note: args.note ?? null,
      ...(args.contextual ? { contextual: true } : {}),
      ...(args.cashShiftId ? { cashShiftId: args.cashShiftId } : {}),
      ...(args.paidConfirmation ? { paidConfirmation: true } : {}),
      ...(failureNote ? { paymentFailureNote: failureNote } : {}),
      ...(args.attachmentIds?.length
        ? { attachmentIds: args.attachmentIds }
        : {}),
      ...(args.expectedScheduleVersion === undefined
        ? {}
        : { scheduleVersion: args.expectedScheduleVersion }),
    });
    const current = await dispatchForOrder(ctx, args.unit, args.order);
    owns(actor, current, args.mode);
    const financial = await financialRecord(ctx, args.unit, args.order);
    if (
      args.action === "assign" &&
      financial?.fund &&
      args.courierId !== financial.fund.courierId
    )
      throw new ConvexError("finance_fund_pending");
    const prior = await ctx.db
      .query("orderDispatchOperations")
      .withIndex("by_operation", (q) =>
        q
          .eq("actorId", actor._id)
          .eq("unit", args.unit)
          .eq("operationId", args.operationId),
      )
      .unique();
    if (prior) {
      if (prior.fingerprint !== fingerprint)
        throw new ConvexError("dispatch_conflict");
      return prior.result;
    }
    if (args.cashShiftId && (await ctx.db.get(args.cashShiftId))?.status !== "open")
      throw new ConvexError("cash_shift_in_closing");
    const original = await source(ctx, args.unit, args.order);
    if (
      ["assign", "depart", "deliver", "return_store"].includes(args.action) &&
      original.cancelled
    )
      throw new ConvexError("dispatch_invalid_state");
    if ((current?.version ?? 0) !== args.expectedVersion)
      throw new ConvexError("dispatch_conflict");
    const permission =
      args.contextual && current
        ? await contextualPermission(
            ctx,
            {
              unit: args.unit,
              order: args.order,
              action: "resolve_delivery_issue",
              subject: "",
            },
            actor._id,
            current.version,
          )
        : null;
    if (
      args.contextual &&
      (!current?.issue ||
        original.cancelled ||
        (!isManagerRole(actor.role) && !permission))
    )
      throw new ConvexError("client_forbidden");
    const before = current ? result(current) : null;
    const fact = {
      actor: { operatorId: actor._id, name: actor.name, role: actor.role },
      at: Date.now(),
    };
    let dispatchId = current?._id;
    if (args.action === "assign") {
      if (
        (!original.ready &&
          !(await conferenceReadyForCourier(ctx, args.unit, args.order))) ||
        (current && current.state !== "assigned") ||
        !args.courierId
      )
        throw new ConvexError("dispatch_invalid_state");
      const candidates = await periodCandidates(ctx, args.unit, false);
      if (
        candidates.configured &&
        (args.expectedScheduleVersion !== candidates.version ||
          !candidates.people.some((p) => p.id === args.courierId))
      )
        throw new ConvexError("dispatch_schedule_changed");
      const courier = await ctx.db.get(args.courierId);
      if (
        !courier ||
        !courier.active ||
        !(
          courier.role === "delivery" ||
          (
            await ctx.db
              .query("productionAssignments")
              .withIndex("by_unit_operator", (q) =>
                q.eq("unit", args.unit).eq("operatorRef", courier._id),
              )
              .unique()
          )?.functions?.includes("delivery")
        ) ||
        (!courier.units.includes(args.unit) && !courier.units.includes("*"))
      )
        throw new ConvexError("dispatch_unavailable");
      if (current)
        await ctx.db.patch(current._id, {
          assignedTo: courier._id,
          assignedName: courier.name,
          assigned: fact,
          version: current.version + 1,
        });
      else
        dispatchId = await ctx.db.insert("orderDispatches", {
          unit: args.unit,
          order: args.order,
          orderKey: dispatchKey(args.order),
          state: "assigned",
          version: 1,
          assignedTo: courier._id,
          assignedName: courier.name,
          assigned: fact,
        });
    } else {
      if (!current) throw new ConvexError("dispatch_invalid_state");
      if (args.action === "return_store") {
        if (
          current.state !== "delivered" ||
          current.storeReturn ||
          !original.ready ||
          Boolean(financial?.finalized)
        )
          throw new ConvexError("dispatch_invalid_state");
        const outing = await outingRows(ctx, current);
        if (outingHasPendingReturn(outing, current.assignedTo))
          throw new ConvexError("dispatch_outing_pending");
        for (const row of outing) {
          if (row.storeReturn || row.cancelledReturn) continue;
          // Validate every order in the outing; never revive a cancelled/changed delivery.
          const itemSource = await source(ctx, args.unit, row.order, true);
          if (
            itemSource.cancelled ||
            !itemSource.currentDelivery ||
            !itemSource.ready
          )
            throw new ConvexError("dispatch_outing_pending");
          await ctx.db.patch(row._id, {
            storeReturn: fact,
            returnOpen: false,
            version: row.version + 1,
          });
          if (row._id !== current._id) {
            const returned = (await ctx.db.get(row._id))!;
            await ctx.db.insert("orderDispatchEvents", {
              dispatchId: row._id,
              unit: args.unit,
              order: row.order,
              actor: fact.actor,
              action: "return_store",
              timestamp: fact.at,
              version: returned.version,
              before: result(row),
              after: result(returned),
            });
            await syncFinancialCompletion(
              ctx,
              args.unit,
              row.order,
              fact,
              true,
            );
          }
        }
      } else if (args.action === "return_cancelled") {
        if (
          !original.cancelled ||
          current.cancelledReturn ||
          (args.mode !== "delivery" && !isManagerRole(actor.role))
        )
          throw new ConvexError("dispatch_invalid_state");
        await ctx.db.patch(current._id, {
          cancelledReturn: fact,
          returnOpen: false,
          version: current.version + 1,
        });
      } else if (operational) {
        if (
          !original.ready ||
          (args.action === "depart"
            ? current.state !== "assigned" || !!current.issue
            : current.state !== "en_route")
        )
          throw new ConvexError("dispatch_invalid_state");
        if (
          args.action === "depart" &&
          (await courierSettlementPending(ctx, current))
        )
          throw new ConvexError("dispatch_settlement_pending");
        if (
          args.action === "depart" &&
          !(await handoff(ctx, args.unit, args.order, current)).confirmed
        )
          throw new ConvexError("dispatch_receipt_required");
        const departure =
          args.action === "depart"
            ? await departureTerminal(ctx, current)
            : null;
        if (departure?.blocked)
          throw new ConvexError("dispatch_terminal_required");
        if (args.action === "deliver") {
          const balance =
            (await financialSource(ctx, args.unit, args.order)).totalCents -
            netReceived(financial);
          if (current.issue) throw new ConvexError("dispatch_invalid_state");
          if (balance > 0 && !failureNote)
            throw new ConvexError("dispatch_payment_required");
          if (balance <= 0 && failureNote)
            throw new ConvexError("dispatch_invalid_state");
        }
        if (args.action === "depart") {
          await requireCashHandoff(ctx, args.unit, args.order);
          await recordSachetDeparture(ctx, current, fact);
        }
        const courier = await ctx.db.get(current.assignedTo);
        if (
          !courier ||
          !courier.active ||
          !(
            courier.role === "delivery" ||
            (
              await ctx.db
                .query("productionAssignments")
                .withIndex("by_unit_operator", (q) =>
                  q.eq("unit", args.unit).eq("operatorRef", courier._id),
                )
                .unique()
            )?.functions?.includes("delivery")
          ) ||
          (!courier.units.includes(args.unit) && !courier.units.includes("*"))
        )
          throw new ConvexError("dispatch_unavailable");
        const state = args.action === "depart" ? "en_route" : "delivered";
        const departureSource =
          args.action === "depart"
            ? await financialSource(ctx, args.unit, args.order)
            : null;
        const activeOuting =
          args.action === "depart"
            ? await ctx.db
                .query("orderDispatches")
                .withIndex("by_courier_return", (q) =>
                  q
                    .eq("unit", args.unit)
                    .eq("assignedTo", current.assignedTo)
                    .eq("returnOpen", true),
                )
                .first()
            : null;
        await ctx.db.patch(current._id, {
          state,
          version: current.version + 1,
          ...(args.action === "depart"
            ? {
                departed: fact,
                ...(departureSource
                  ? {
                      paymentAtDeparture: departurePayments(
                        departureSource.totalCents,
                        financial?.paymentPreference?.method ??
                          departureSource.preference,
                        financial?.paymentPreference?.portions ??
                          departureSource.paymentPlan,
                        financial ?? {},
                      ),
                    }
                  : {}),
                equipment: (departure?.equipment ?? []).map((terminal) => ({
                  id: terminal.id,
                  name: terminal.name,
                  brand: terminal.brand,
                  terminalNumber: terminal.terminalNumber,
                  version: terminal.version,
                  ...(terminal.holderId
                    ? {
                        holderId: terminal.holderId,
                        holderName: terminal.holderName!,
                      }
                    : {}),
                })),
                outingKey:
                  activeOuting?.outingKey ??
                  `${current._id}:${current.version}`,
                returnOpen: true,
              }
            : {
                delivered: fact,
                ...(failureNote
                  ? { paymentFailure: { note: failureNote, fact } }
                  : {}),
                ...(!current.outingKey
                  ? {
                      outingKey: `${current._id}:${current.version}`,
                      returnOpen: true,
                    }
                  : {}),
              }),
        });
        if (args.order.kind === "catalog")
          await ctx.db.insert("catalogOrderRequestEvents", {
            requestId: args.order.requestId,
            unit: "matriz",
            origin: "catalog",
            actor: { kind: "operator", ...fact.actor },
            kind:
              args.action === "depart"
                ? "delivery_departed"
                : "delivery_delivered",
            version: args.action === "depart" ? 4 : 5,
            timestamp: fact.at,
            previousStatus: args.action === "depart" ? "ready" : "en_route",
            nextStatus: state,
          });
      } else {
        const note = args.note?.trim() ?? "";
        const hasAudio = await attachReasonMedia(ctx, {
          ids: args.attachmentIds,
          actor,
          unit: args.unit,
          order: args.order,
          purpose:
            args.action === "report_issue"
              ? "dispatch_issue"
              : "dispatch_solution",
        });
        if (
          !hasOperationalReason(note, hasAudio) ||
          (args.action === "report_issue" ? !!current.issue : !current.issue)
        )
          throw new ConvexError("dispatch_invalid");
        await ctx.db.patch(current._id, {
          issue:
            args.action === "report_issue"
              ? operationalReasonLabel(note)
              : undefined,
          issueAttachmentIds:
            args.action === "report_issue" && args.attachmentIds?.length
              ? args.attachmentIds
              : undefined,
          version: current.version + 1,
        });
      }
    }
    const saved = await ctx.db.get(dispatchId!);
    if (!saved) throw new ConvexError("dispatch_unavailable");
    if (args.action === "deliver" && saved.delivered) {
      const originalDelivery = await ctx.db
        .query("orderDispatchEvents")
        .withIndex("by_dispatch_version", (q) => q.eq("dispatchId", saved._id))
        .filter((q) => q.eq(q.field("action"), "deliver"))
        .first();
      await postCommission(ctx, {
        unit: saved.unit,
        order: saved.order,
        origin: `delivery:${saved._id}:${originalDelivery?.version ?? saved.version}`,
        kind: "delivery",
        collaboratorId: saved.assignedTo,
        fact: saved.delivered,
      });
    }
    const after = result(saved);
    await ctx.db.insert("orderDispatchEvents", {
      dispatchId: saved._id,
      unit: args.unit,
      order: args.order,
      actor: fact.actor,
      action: args.action,
      timestamp: fact.at,
      version: after.version,
      before,
      after,
      note: failureNote ?? args.note?.trim(),
      ...(args.attachmentIds?.length
        ? { attachmentIds: args.attachmentIds }
        : {}),
    });
    await ctx.db.insert("orderDispatchOperations", {
      actorId: actor._id,
      unit: args.unit,
      operationId: args.operationId,
      fingerprint,
      result: after,
    });
    await consumeContextualPermission(ctx, permission);
    await syncFinancialCompletion(
      ctx,
      args.unit,
      args.order,
      fact,
      args.action === "return_store",
    );
    if (args.action === "assign" || args.action === "resolve_issue")
      await enqueueDeliveryPush(ctx, args.unit, args.order);
    return after;
  },
});

export const reopenUnpaid000004 = internalMutation({
  args: { requestId: v.id("catalogOrderRequests") },
  handler: async (ctx, { requestId }) => {
    const unit = "matriz";
    const order = { kind: "catalog" as const, requestId };
    const request = await ctx.db.get(requestId);
    const row = await dispatchForOrder(ctx, unit, order);
    if (
      !request ||
      request.unit !== unit ||
      request.protocolNumber !== 4 ||
      request.cancelled ||
      !row
    )
      throw new ConvexError("dispatch_invalid_state");
    const events = ctx.db
      .query("orderDispatchEvents")
      .withIndex("by_dispatch_version", (q) => q.eq("dispatchId", row._id));
    const prior = await events
      .filter((q) => q.eq(q.field("action"), "reopen_delivery"))
      .first();
    if (prior)
      return { state: row.state, version: row.version, alreadyApplied: true };
    const financial = await financialRecord(ctx, unit, order);
    const balance =
      (await financialSource(ctx, unit, order)).totalCents -
      netReceived(financial);
    if (
      row.state !== "delivered" ||
      row.version !== 4 ||
      row.paymentFailure ||
      !row.departed ||
      !row.delivered ||
      !row.storeReturn ||
      row.cancelledReturn ||
      row.issue ||
      financial ||
      balance !== 2700
    )
      throw new ConvexError("dispatch_invalid_state");
    const before = result(row);
    await ctx.db.patch(row._id, {
      state: "en_route",
      delivered: undefined,
      storeReturn: undefined,
      returnOpen: true,
      version: row.version + 1,
    });
    const after = result((await ctx.db.get(row._id))!);
    await ctx.db.insert("orderDispatchEvents", {
      dispatchId: row._id,
      unit,
      order,
      actor: { operatorId: row.assignedTo, name: "Sistema", role: "system" },
      action: "reopen_delivery",
      timestamp: Date.now(),
      version: after.version,
      before,
      after,
      note: "DEC-CATALOGO-594 · Entrega reaberta. Sem registro de pagamento ou relato de falha.",
    });
    return {
      state: after.state,
      version: after.version,
      alreadyApplied: false,
    };
  },
});
