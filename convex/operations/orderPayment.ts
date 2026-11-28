import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import type { Doc } from "../_generated/dataModel";
import { refundOrderInfo } from "./refundModel";
import {
  mutation,
  query,
  type QueryCtx,
  type MutationCtx,
} from "../_generated/server";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole, isManagerRole } from "../auth/rolePermissions";
import { basketOrder, type BasketOrder } from "./basketContracts";
import { dispatchForOrder, dispatchKey } from "./dispatchContracts";
import { financialRecord } from "./financeHelpers";
import { effectiveReceipt } from "./changesHelpers";
import { paymentPreference, validatePaymentPreference } from "./paymentPlan";
import { orderReceivingPolicy, requireReceivingMethods } from "../business/receivingSetup";
import { netReceived } from "./financeContracts";
import { readOrderCharges } from "./orderDeliveryFees";

const scope = {
  credential: v.string(),
  unit: v.string(),
  mode: v.union(
    v.literal("atendimento"),
    v.literal("caixa"),
    v.literal("delivery"),
  ),
  order: basketOrder,
};
type Scope = {
  credential: string;
  unit: string;
  mode: "atendimento" | "caixa" | "delivery";
  order: BasketOrder;
};
type Ctx = QueryCtx | MutationCtx;
async function snapshot(ctx: Ctx, args: Scope) {
  const session = await resolveOperatorSession(ctx, args.credential);
  if (!session) throw new ConvexError("client_unauthenticated");
  const roles =
    args.mode === "caixa"
      ? ["gerente", "caixa"]
      : args.mode === "delivery"
        ? ["gerente", "delivery"]
        : ["gerente", "atendente"];
  if (
    !args.unit ||
    args.unit === "*" ||
    (!session.units.includes(args.unit) && !session.units.includes("*")) ||
    !hasOperationalRole(session.operator, roles, args.unit)
  )
    throw new ConvexError("client_forbidden");
  if (
    args.mode === "delivery" &&
    !isManagerRole(session.operator.role) &&
    (await dispatchForOrder(ctx, args.unit, args.order))?.assignedTo !==
      session.operator._id
  )
    throw new ConvexError("client_forbidden");
  const record = await financialRecord(ctx, args.unit, args.order);
  if (args.order.kind === "catalog") {
    const row = await ctx.db.get(args.order.requestId);
    if (!row || args.unit !== "matriz" || row.unit !== args.unit)
      throw new ConvexError("finance_unavailable");
    const receipt = effectiveReceipt(row);
    return {
      actor: session.operator,
      record,
      number: receipt.protocol,
      customer: row.contact.name,
      totalCents: receipt.totalCents,
      totalBrutoCents: receipt.totalCents,
      discountCents: 0,
      cancelled: Boolean(row.cancelled),
      closed: Boolean(record?.saleId || record?.finalized),
      canReceive:
        row.attendanceState === "aceito" &&
        !(
          args.mode === "delivery" &&
          receipt.delivery.fulfillment !== "delivery"
        ),
      fulfillment: receipt.delivery.fulfillment,
      collectionAt:
        receipt.delivery.fulfillment === "delivery"
          ? ("delivery" as const)
          : ("counter" as const),
      preference: record?.paymentPreference ?? receipt.payment,
      fingerprint: JSON.stringify([row.cancelled, receipt, record]),
    };
  }
  const row = await ctx.db.get(args.order.pedidoId);
  if (!row || row.unit !== args.unit || row.statusEntidade !== "ativo")
    throw new ConvexError("finance_unavailable");
  const methods = ["cash", "credit", "debit", "pix"] as const;
  const aliases: Record<string, (typeof methods)[number]> = {
    dinheiro: "cash",
    cartao_credito: "credit",
    cartao_debito: "debit",
  };
  const method =
    aliases[row.formaPagamento ?? ""] ??
    (methods.includes(row.formaPagamento as (typeof methods)[number])
      ? (row.formaPagamento as (typeof methods)[number])
      : "credit");
  const comanda = row.presencialComandaId
    ? await ctx.db.get(row.presencialComandaId)
    : null;
  const cancelled =
    row.status === "cancelado" || Boolean(row.adjustmentCancelled);
  const closed =
    row.status === "pago" || Boolean(record?.saleId || record?.finalized);
  const financialComplement = Boolean(
    record?.receipt && record.adjustmentVersion,
  );
  return {
    actor: session.operator,
    record,
    number: `#${row.numero}`,
    customer: row.clienteNomeSnapshot ?? "Consumidor final",
    totalCents: Math.round(row.totalLiquido * 100),
    totalBrutoCents: Math.round(row.totalBruto * 100),
    discountCents: Math.round((row.desconto ?? 0) * 100),
    cancelled,
    closed,
    canReceive:
      cancelled ||
      (closed && !record?.receipt) ||
      (args.mode === "delivery" && row.modalidadeAtendimento !== "delivery")
        ? false
        : comanda
          ? comanda.unit === args.unit &&
            comanda.pedidoId === row._id &&
            (comanda.state === "aberta" || comanda.state === "fechamento") &&
            (!comanda.released || financialComplement)
          : true,
    fulfillment:
      row.modalidadeAtendimento === "delivery"
        ? ("delivery" as const)
        : ("pickup" as const),
    collectionAt:
      row.modalidadeAtendimento === "delivery"
        ? ("delivery" as const)
        : row.presencialComandaId || row.modalidadeAtendimento === "mesa"
          ? ("table" as const)
          : ("counter" as const),
    preference: record?.paymentPreference ?? {
      method,
      cashChange: method === "cash" ? ("exact" as const) : null,
      cashTenderCents: null,
    },
    fingerprint: JSON.stringify([
      row.status,
      row.statusEntidade,
      row.totalLiquido,
      row.totalBruto,
      row.desconto,
      row.formaPagamento,
      record,
    ]),
  };
}
export const detail = query({
  args: scope,
  handler: async (ctx, args) => {
    const { actor, ...data } = await snapshot(ctx, args);
    void actor;
    return {
      ...data,
      canEdit:
        !(args.mode === "delivery" && data.fulfillment !== "delivery") &&
        !data.cancelled &&
        !data.closed &&
        !data.record?.receipt &&
        !data.record?.saleId &&
        !data.record?.finalized,
      charges: await readOrderCharges(ctx, args.unit, args.order),
      receivedCents: netReceived(data.record),
    };
  },
});
export const save = mutation({
  args: {
    ...scope,
    preference: paymentPreference,
    expectedFingerprint: v.string(),
    operationId: v.string(),
    discountCents: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const data = await snapshot(ctx, args);
    if (!/^[a-f0-9]{64}$/.test(args.operationId))
      throw new ConvexError("finance_invalid");
    const fingerprint = JSON.stringify([
      "payment_preference",
      args.order,
      args.expectedFingerprint,
      args.preference,
      args.discountCents ?? null,
    ]);
    const previous = await ctx.db
      .query("orderFinancialOperations")
      .withIndex("by_operation", (q) =>
        q
          .eq("actorId", data.actor._id)
          .eq("unit", args.unit)
          .eq("operationId", args.operationId),
      )
      .unique();
    if (previous) {
      if (previous.fingerprint !== fingerprint)
        throw new ConvexError("finance_operation_conflict");
      return { version: previous.version };
    }
    if (data.fingerprint !== args.expectedFingerprint)
      throw new ConvexError("finance_conflict");
    if (
      data.cancelled ||
      data.closed ||
      data.record?.receipt ||
      data.record?.saleId ||
      data.record?.finalized
    )
      throw new ConvexError("finance_invalid_state");
    if (
      args.mode === "delivery" &&
      data.fulfillment !== "delivery" &&
      !isManagerRole(data.actor.role)
    )
      throw new ConvexError("client_forbidden");
    let total = data.totalCents;
    if (args.discountCents !== undefined) {
      if (
        args.unit === "matriz" ||
        args.mode !== "caixa" ||
        args.order.kind !== "presencial" ||
        !Number.isSafeInteger(args.discountCents) ||
        args.discountCents < 0 ||
        args.discountCents > data.totalBrutoCents
      )
        throw new ConvexError("finance_invalid");
      const row = (await ctx.db.get(args.order.pedidoId))!;
      if (row.status !== "entregue")
        throw new ConvexError("finance_invalid_state");
      total = data.totalBrutoCents - args.discountCents;
      await ctx.db.patch(row._id, {
        desconto: args.discountCents / 100,
        totalLiquido: total / 100,
      });
    }
    validatePaymentPreference(args.preference, total);
    requireReceivingMethods(await orderReceivingPolicy(ctx, args.unit, args.order),
      args.preference.portions?.map((part) => part.method) ?? [args.preference.method]);
    const at = Date.now(),
      version = (data.record?.version ?? 0) + 1;
    const after = {
      unit: args.unit,
      order: args.order,
      orderKey: dispatchKey(args.order),
      version,
      state: "pending" as const,
      updatedAt: at,
      paymentPreference: args.preference,
    };
    const recordId = data.record
      ? data.record._id
      : await ctx.db.insert("orderFinancialRecords", after);
    if (data.record) await ctx.db.patch(recordId, after);
    const actor = {
      operatorId: data.actor._id,
      name: data.actor.name,
      role: data.actor.role,
    };
    await ctx.db.insert("orderFinancialEvents", {
      unit: args.unit,
      orderKey: dispatchKey(args.order),
      actor,
      version,
      at,
      action: "payment_preference",
      before: JSON.stringify({
        record: data.record,
        totalCents: data.totalCents,
      }),
      after: JSON.stringify({
        record: await ctx.db.get(recordId),
        totalCents: total,
      }),
    });
    await ctx.db.insert("orderFinancialOperations", {
      actorId: data.actor._id,
      unit: args.unit,
      operationId: args.operationId,
      fingerprint,
      version,
    });
    return { version };
  },
});

export const report = query({
  args: {
    credential: v.string(),
    unit: v.string(),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const session = await resolveOperatorSession(ctx, args.credential);
    if (!session) throw new ConvexError("client_unauthenticated");
    if (
      !args.unit ||
      args.unit === "*" ||
      (!session.units.includes(args.unit) && !session.units.includes("*")) ||
      !hasOperationalRole(session.operator, ["gerente", "caixa", "financeiro"], args.unit)
    )
      throw new ConvexError("client_forbidden");
    if (
      !Number.isSafeInteger(args.paginationOpts.numItems) ||
      args.paginationOpts.numItems < 1 ||
      args.paginationOpts.numItems > 100
    )
      throw new ConvexError("finance_invalid");
    const page = await ctx.db
      .query("orderFinancialEvents")
      .withIndex("by_unit_at", (q) => q.eq("unit", args.unit))
      .filter((q) =>
        q.or(
          ...["receive", "receive_supplement", "refund", "correct_receipt"].map(
            (action) => q.eq(q.field("action"), action),
          ),
        ),
      )
      .order("desc")
      .paginate(args.paginationOpts);
    const rows = [];
    for (const event of page.page) {
      let record: Doc<"orderFinancialRecords">;
      try {
        record = JSON.parse(event.after) as Doc<"orderFinancialRecords">;
      } catch {
        continue;
      }
      if (!record || typeof record !== "object") continue;
      if (
        record.unit !== args.unit ||
        record.orderKey !== event.orderKey ||
        !record.order ||
        record.version !== event.version
      )
        continue;
      const part =
        event.action === "refund"
          ? record.refunds?.at(-1)
          : event.action === "receive_supplement"
            ? record.supplements?.at(-1)
            : record.receipt;
      if (
        !part ||
        !Number.isSafeInteger(part.amountCents) ||
        part.amountCents <= 0 ||
        part.fact?.at !== event.at ||
        !(["cash", "pix", "credit", "debit"] as string[]).includes(part.method)
      )
        continue;
      const info = await refundOrderInfo(ctx, record);
      if (!info) continue;
      rows.push({
        id: event._id,
        number: info.number,
        customer: info.customer,
        method: part.method,
        amountCents: part.amountCents,
        kind:
          event.action === "refund"
            ? ("refund" as const)
            : event.action === "correct_receipt"
              ? ("correction" as const)
              : ("received" as const),
        actor: event.actor.name,
        at: event.at,
        reference: part.reference ?? null,
      });
    }
    return { ...page, page: rows };
  },
});
