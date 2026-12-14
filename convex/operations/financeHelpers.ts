import { conferenceForOrder, conferenceReleased } from "./fulfillment";
import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Infer } from "convex/values";
import {
  basketFact,
  canFinalizeService,
  type BasketOrder,
} from "./basketContracts";
import { dispatchForOrder, dispatchKey } from "./dispatchContracts";
import { operationalProgress } from "../catalog/trackingProgress";
import type { Doc } from "../_generated/dataModel";
import { effectiveReceipt } from "./changesHelpers";
import { netReceived, settlementRequired, totalFunds } from "./financeContracts";
import { postAccounting } from "./accountingHelpers";
import { recordCatalogSaleConfirmation, recordSaleConfirmation } from "./saleConfirmation";
import { latestDeliveryPix, pendingDeliveryPix } from "./deliveryPixContracts";
import { paymentBreakdown, paymentSetMethod } from "./paymentPlan";
import {
  creditInstallments,
  remainingInstallments,
} from "../clients/creditModel";

type Ctx = MutationCtx | QueryCtx;
export async function financialBasket(
  ctx: Ctx,
  unit: string,
  order: BasketOrder,
) {
  // Archived basket records remain stored but are absent from the active workflow.
  void ctx;
  void unit;
  void order;
  return null as Doc<"orderBasketControls"> | null;
}
export async function financialRecord(
  ctx: Ctx,
  unit: string,
  order: BasketOrder,
) {
  return ctx.db
    .query("orderFinancialRecords")
    .withIndex("by_order", (q) =>
      q.eq("unit", unit).eq("orderKey", dispatchKey(order)),
    )
    .unique();
}
async function baseFinancialSource(ctx: Ctx, unit: string, order: BasketOrder) {
  const conference = await conferenceForOrder(ctx, unit, order);
  const service =
    conference && (await conferenceReleased(ctx, unit, order))
      ? conference.service
      : undefined;
  if (order.kind === "catalog") {
    const request = await ctx.db.get(order.requestId);
    const accepted = request?.acceptedOrderId
      ? await ctx.db.get(request.acceptedOrderId)
      : null;
    if (
      !request ||
      unit !== "matriz" ||
      request.unit !== unit ||
      (request.attendanceState !== "aceito" && !request.cancelled) ||
      (!accepted && !request.cancelled) ||
      (accepted &&
        (accepted.unit !== unit || accepted.requestId !== request._id))
    )
      throw new ConvexError("finance_unavailable");
    return {
      service,
      conferenceRequired: accepted?.conferenceRequired === true,
      cancelled: Boolean(request.cancelled),
      number: `#${String(request.protocolNumber ?? 0).padStart(6, "0")}`,
      customer: request.contact.name,
      totalCents: effectiveReceipt(request).totalCents,
      preference: effectiveReceipt(request).payment.method,
      paymentPlan: effectiveReceipt(request).payment.portions,
      delivery: effectiveReceipt(request).delivery.fulfillment === "delivery",
      ready:
        !request.cancelled &&
        operationalProgress(accepted).workState === "ready" &&
        (await conferenceReleased(ctx, unit, order)),
      comanda: null,
      table: false,
    };
  }
  const row = await ctx.db.get(order.pedidoId);
  if (
    !row ||
    row.unit !== unit ||
    (row.statusEntidade !== "ativo" && !row.adjustmentCancelled) ||
    (row.status === "cancelado" && !row.adjustmentCancelled)
  )
    throw new ConvexError("finance_unavailable");
  let comanda: Doc<"presencialComandas"> | null = null;
  if (unit === "matriz" && row.presencialComandaId) {
    comanda = await ctx.db.get(row.presencialComandaId);
    if (!comanda || comanda.unit !== unit || comanda.pedidoId !== row._id)
      throw new ConvexError("finance_unavailable");
  }
  let ready = ["pronto", "entregue", "pago"].includes(row.status);
  if (comanda) {
    const active = (
      await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", row._id))
        .collect()
    ).filter((item) => item.statusEntidade === "ativo");
    ready =
      ready &&
      active.length > 0 &&
      active.every(
        (item) =>
          item.unit === unit &&
          item.statusProducao === "pronto" &&
          item.presencialSentAt !== undefined,
      );
  }
  return {
    service,
    conferenceRequired: row.conferenceRequired === true,
    cancelled: Boolean(row.adjustmentCancelled),
    number: `#${row.numero}`,
    customer: row.clienteNomeSnapshot ?? "Consumidor final",
    totalCents: Math.round(row.totalLiquido * 100),
    preference: row.formaPagamento ?? "",
    paymentPlan: undefined,
    delivery: row.modalidadeAtendimento === "delivery",
    table: row.modalidadeAtendimento === "mesa",
    ready: ready && (await conferenceReleased(ctx, unit, order)),
    comanda: comanda
      ? {
          id: comanda._id,
          tableKey: comanda.tableKey,
          state: comanda.state,
          version: comanda.version,
          released: comanda.released ?? null,
        }
      : null,
  };
}
export async function financialSource(
  ctx: Ctx,
  unit: string,
  order: BasketOrder,
) {
  const source = await baseFinancialSource(ctx, unit, order);
  const terms = await ctx.db
    .query("orderCreditTerms")
    .withIndex("by_order", (q) =>
      q.eq("unit", unit).eq("orderKey", dispatchKey(order)),
    )
    .unique();
  const record = await financialRecord(ctx, unit, order);
  const dispatch = source.delivery
    ? await dispatchForOrder(ctx, unit, order)
    : null;
  const native =
    order.kind === "presencial" ? await ctx.db.get(order.pedidoId) : null;
  const closed =
    native?.dataFechamento &&
    (native.status === "entregue" || source.comanda?.released)
      ? Date.parse(native.dataFechamento)
      : undefined;
  const actualStart = source.delivery
    ? dispatch?.delivered?.at
    : source.table
      ? closed
      : (record?.served?.at ?? source.service?.at ?? closed);
  if (!terms)
    return {
      ...source,
      baseTotalCents: source.totalCents,
      actualStartAt: actualStart,
      credit: null,
    };
  const invoices = terms.contractId
    ? await ctx.db
        .query("publicSupplyInvoices")
        .withIndex("by_contract", (q) => q.eq("contractId", terms.contractId!))
        .collect()
    : [];
  const invoice = invoices.find((i) =>
    i.deliveries.some((d) => d.orderKey === terms.orderKey),
  );
  const startedAt = terms.contractId
    ? invoice
      ? Date.parse(invoice.issuedOn + "T12:00:00-04:00")
      : undefined
    : (terms.startedAt ??
      (actualStart && Number.isFinite(actualStart) ? actualStart : undefined));
  const parts = creditInstallments(terms.principalCents, terms.plan, startedAt);
  const interestCents =
    source.cancelled || source.totalCents === 0
      ? 0
      : parts.reduce((sum, part) => sum + part.interestCents, 0);
  let needsReview =
    !source.cancelled &&
    terms.sourceTotalCents !== undefined &&
    terms.sourceTotalCents !== source.totalCents;
  const batches = await ctx.db
    .query("customerReceiptBatches")
    .withIndex("by_client", (q) =>
      q.eq("unit", unit).eq("clientId", terms.clientId),
    )
    .collect();
  const explicit: Record<number, number> = {};
  for (const batch of batches.filter((b) => b.at >= terms.grantedAt))
    for (const allocation of batch.allocations)
      for (const part of parts)
        if (allocation.key === `${terms.orderKey}/${part.number}`)
          explicit[part.number] =
            (explicit[part.number] ?? 0) + allocation.amountCents;
  const sinceGrant = Math.max(
    0,
    netReceived(record) - (terms.receivedAtGrantCents ?? 0),
  );
  const allocationValid =
    Object.values(explicit).reduce((s, n) => s + n, 0) <= sinceGrant &&
    parts.every((p) => (explicit[p.number] ?? 0) <= p.totalCents);
  if (!allocationValid) needsReview = true;
  const installments = remainingInstallments(
    parts,
    sinceGrant,
    allocationValid ? explicit : {},
  ).map((p) =>
    invoice
      ? { ...p, dueAt: Date.parse(invoice.dueOn + "T23:59:59-04:00") }
      : p,
  );
  return {
    ...source,
    baseTotalCents: source.totalCents,
    actualStartAt: actualStart,
    totalCents: source.totalCents + interestCents,
    credit: {
      id: terms._id,
      clientId: terms.clientId,
      version: terms.version,
      plan: terms.plan,
      principalCents: terms.principalCents,
      interestCents,
      startedAt,
      needsReview,
      installments,
      contractId: terms.contractId,
    },
  };
}
export async function validateComandaClosing(
  ctx: Ctx,
  order: BasketOrder,
  source: Awaited<ReturnType<typeof financialSource>>,
  mode: "receipt" | "closing" = "closing",
) {
  if (!source.comanda) return;
  if (
    order.kind !== "presencial" ||
    (source.comanda.state !== "fechamento" &&
      !(mode === "receipt" && source.comanda.state === "aberta")) ||
    (source.comanda.released &&
      !(mode === "receipt" && source.credit && !source.credit.needsReview) &&
      !(
        await financialRecord(
          ctx,
          (await ctx.db.get(order.pedidoId))!.unit,
          order,
        )
      )?.adjustmentVersion)
  )
    throw new ConvexError("finance_invalid_state");
  const pedido = (await ctx.db.get(order.pedidoId))!;
  const items = (
    await ctx.db
      .query("itensPedido")
      .withIndex("by_pedido", (q) => q.eq("pedidoId", order.pedidoId))
      .collect()
  ).filter((item) => item.statusEntidade === "ativo");
  const rounds = await ctx.db
    .query("presencialRounds")
    .withIndex("by_comanda", (q) => q.eq("comandaId", source.comanda!.id))
    .collect();
  if (
    (!items.length && !source.cancelled) ||
    items.some(
      (item) =>
        item.unit !== pedido.unit ||
        !rounds.some(
          (round) =>
            round._id === item.presencialRoundId &&
            round.unit === pedido.unit &&
            (mode === "receipt" || round.registeredAt !== undefined),
        ),
    )
  )
    throw new ConvexError("finance_invalid_state");
  const gross = Math.round(
    items.reduce((sum, item) => sum + item.subtotal, 0) * 100,
  );
  if (
    !Number.isSafeInteger(gross) ||
    gross !== Math.round(pedido.totalBruto * 100) ||
    source.baseTotalCents !== gross - Math.round((pedido.desconto ?? 0) * 100)
  )
    throw new ConvexError("finance_conflict");
}
export function deliveryFollowUpStage(
  dispatch: Doc<"orderDispatches"> | null,
): "returning" | "settlement" | null {
  if (dispatch?.state !== "delivered" || dispatch.cancelledReturn) return null;
  return dispatch.storeReturn ? "settlement" : "returning";
}

export async function postOrderSale(
  ctx: MutationCtx,
  record: Doc<"orderFinancialRecords">,
  source: Awaited<ReturnType<typeof financialSource>>,
  fact: Infer<typeof basketFact>,
) {
  const { unit, order } = record;
  const receipt = record.receipt;
  if (!receipt) throw new ConvexError("finance_invalid_state");
  const paymentParts = paymentBreakdown(record);
  const method = paymentSetMethod(paymentParts, receipt.method);
  const { operatorId, name } = fact.actor;
  let legacySaleId;
  if (order.kind === "presencial") {
    const { pedidoId } = order;
    if (await ctx.db.query("vendas").withIndex("by_pedido", (q) => q.eq("pedidoId", pedidoId)).first())
      throw new ConvexError("finance_already_closed");
    const pedido = (await ctx.db.get(pedidoId))!;
    const last = await ctx.db.query("vendas")
      .withIndex("by_unit_data", (q) => q.eq("unit", unit)).order("desc").first();
    const numero = String((last ? Number(last.numero) : 0) + 1).padStart(6, "0");
    const timestamp = new Date(fact.at).toISOString();
    legacySaleId = await ctx.db.insert("vendas", {
      pedidoId, unit, numero, status: "paga", statusEntidade: "ativo",
      totalBruto: pedido.totalBruto + (source.credit?.interestCents ?? 0) / 100,
      desconto: pedido.desconto ?? 0, totalLiquido: source.totalCents / 100,
      formaPagamento: method, payments: paymentParts, troco: (receipt.changeCents ?? 0) / 100,
      operadorCaixaId: operatorId, operadorCaixaNomeSnapshot: name, dataVenda: timestamp,
    });
    // Physical status stays independent; financial fields are recorded explicitly.
    await ctx.db.patch(pedidoId, {
      formaPagamento: method,
      ...(unit !== "matriz" && !pedido.encomenda ? { status: "pago" } : {}),
      operadorFechamentoId: operatorId, operadorFechamentoNomeSnapshot: name, dataFechamento: timestamp,
    });
    await ctx.db.insert("eventosPedido", {
      pedidoId, unit, tipo: "venda_fechada", categoria: "financeiro",
      operadorId: operatorId, operadorNomeSnapshot: name, timestamp,
      payload: JSON.stringify({ vendaId: legacySaleId, totalLiquido: source.totalCents / 100, decision: "DEC-CATALOGO-274" }),
    });
    await recordSaleConfirmation(ctx, { unit, pedidoId, vendaId: legacySaleId, at: fact.at });
  }
  const saleId = await ctx.db.insert("orderFinancialSales", {
    unit, order, orderKey: record.orderKey, totalCents: source.totalCents,
    method, payments: paymentParts, fact, ...(legacySaleId ? { legacySaleId } : {}),
  });
  if (order.kind === "catalog") await recordCatalogSaleConfirmation(ctx, {
    unit, catalogRequestId: order.requestId, financialSaleId: saleId, at: fact.at,
  });
  await postAccounting(ctx, { unit, order, saleId, sourceKey: `sale:${saleId}`, kind: "sale", total: source.totalCents, previous: 0, fact });
  return saleId;
}

async function closePrepaidDelivery(
  ctx: MutationCtx,
  record: Doc<"orderFinancialRecords">,
  source: Awaited<ReturnType<typeof financialSource>>,
  fact: Infer<typeof basketFact>,
) {
  if (!source.delivery || !source.ready || source.cancelled || source.credit?.needsReview ||
      source.totalCents <= 0 || netReceived(record) !== source.totalCents ||
      !record.receipt || record.saleId || record.state !== "pending" || record.checked ||
      record.issue || record.presented || record.refunds?.length || record.adjustmentVersion ||
      settlementRequired(record) || totalFunds(record) !== 0) return record;
  const { unit, order } = record;
  const dispatch = await dispatchForOrder(ctx, unit, order);
  if (dispatch?.state !== "delivered" || !dispatch.departed || !dispatch.delivered ||
      !dispatch.storeReturn || dispatch.cancelledReturn || dispatch.issue) return record;
  const leftAt = dispatch.departed.at;
  if ([record.receipt, ...(record.supplements ?? [])].some((payment) => payment.courierId || payment.fact.at > leftAt) ||
      pendingDeliveryPix((await latestDeliveryPix(ctx, unit, order))?.state)) return record;
  if (order.kind === "presencial" &&
      await ctx.db.query("vendas").withIndex("by_pedido", (q) => q.eq("pedidoId", order.pedidoId)).first()) return record;

  // Attribute the sale to the recorded receiver, and audit the automated closure separately.
  const saleId = await postOrderSale(ctx, record, source, { ...fact, actor: record.receipt.fact.actor });
  const patch = { saleId, prepaidClosed: fact, state: "settled" as const, version: record.version + 1, updatedAt: fact.at };
  const after = { ...record, ...patch };
  await ctx.db.patch(record._id, patch);
  await ctx.db.insert("orderFinancialEvents", {
    unit, orderKey: record.orderKey, actor: fact.actor, version: after.version, at: fact.at,
    action: "prepaid_closed", before: JSON.stringify(record), after: JSON.stringify(after),
  });
  return after;
}

/** Read-only completion projection: no payment, timestamp or audit record is fabricated. */
export async function financialCompletion(
  ctx: Ctx,
  unit: string,
  order: BasketOrder,
  record?: Doc<"orderFinancialRecords"> | null,
  knownSource?: Awaited<ReturnType<typeof financialSource>>,
) {
  const row =
    record === undefined ? await financialRecord(ctx, unit, order) : record;
  if (!row) return false;
  const source = knownSource ?? (await financialSource(ctx, unit, order));
  if (
    !row.saleId &&
    !(
      row.adjustmentVersion &&
      source.totalCents === 0 &&
      row.checked?.differenceCents === 0
    )
  )
    return false;
  const dispatch = source.delivery
    ? await dispatchForOrder(ctx, unit, order)
    : null;
  const prepaidClosed = Boolean(row.prepaidClosed && !row.adjustmentVersion && dispatch?.storeReturn);
  return (
    // Only departures recorded with the new outing contract require this fact.
    // Historical finalized orders have no outing and remain unchanged.
    (source.cancelled ||
      !dispatch?.outingKey ||
      Boolean(dispatch.storeReturn)) &&
    (!source.comanda || Boolean(source.comanda.released)) &&
    canFinalizeService({
      deliveryOrServiceConfirmed:
        source.cancelled ||
        (source.delivery
          ? dispatch?.state === "delivered"
          : Boolean(
              source.ready &&
              (source.conferenceRequired
                ? source.service
                : row.served || source.service),
            )),
      paymentConfirmed: Boolean(
        (row.receipt || (row.adjustmentVersion && source.totalCents === 0)) &&
        (row.checked?.differenceCents === 0 || prepaidClosed) &&
        netReceived(row) === source.totalCents,
      ),
      settlementConfirmed: row.state !== "pending",
      outstandingIssues: Boolean(row.issue || dispatch?.issue),
      baskets: [],
    }) &&
    (!source.cancelled ||
      !dispatch?.departed ||
      Boolean(dispatch.cancelledReturn))
  );
}
// Financial closure and service completion are separate recorded facts.
export async function syncFinancialCompletion(
  ctx: MutationCtx,
  unit: string,
  order: BasketOrder,
  fact: Infer<typeof basketFact>,
  closePrepaid = false,
) {
  const terms = await ctx.db
    .query("orderCreditTerms")
    .withIndex("by_order", (q) =>
      q.eq("unit", unit).eq("orderKey", dispatchKey(order)),
    )
    .unique();
  if (terms && !terms.startedAt) {
    const observed = await financialSource(ctx, unit, order);
    if (observed.credit?.startedAt)
      await ctx.db.patch(terms._id, { startedAt: observed.credit.startedAt });
  }
  const record = await financialRecord(ctx, unit, order);
  if (!record) return;
  const source = await financialSource(ctx, unit, order);
  const row = closePrepaid ? await closePrepaidDelivery(ctx, record, source, fact) : record;
  const complete = await financialCompletion(ctx, unit, order, row, source);
  if (complete === Boolean(row.finalized)) return;
  const after = {
    ...row,
    state: complete ? ("finalized" as const) : ("settled" as const),
    finalized: complete ? fact : undefined,
    version: row.version + 1,
    updatedAt: fact.at,
  };
  await ctx.db.patch(row._id, {
    state: after.state,
    finalized: after.finalized,
    version: after.version,
    updatedAt: fact.at,
  });
  await ctx.db.insert("orderFinancialEvents", {
    unit,
    orderKey: row.orderKey,
    actor: fact.actor,
    version: after.version,
    at: fact.at,
    action: complete ? "finalized" : "reopened",
    before: JSON.stringify(row),
    after: JSON.stringify(after),
  });
  if (
    complete &&
    (source.comanda || source.cancelled) &&
    order.kind === "presencial"
  ) {
    const pedido = (await ctx.db.get(order.pedidoId))!;
    if (pedido.status !== (source.cancelled ? "cancelado" : "pago")) {
      await ctx.db.patch(pedido._id, {
        status: source.cancelled ? "cancelado" : "pago",
        ...(source.cancelled ? { statusEntidade: "cancelado" } : {}),
      });
      await ctx.db.insert("eventosPedido", {
        unit,
        pedidoId: pedido._id,
        tipo: "comanda_encerrada",
        categoria: "operacional",
        operadorId: fact.actor.operatorId,
        operadorNomeSnapshot: fact.actor.name,
        timestamp: new Date(fact.at).toISOString(),
        payload: JSON.stringify({
          saleId: row.saleId,
          decision: "DEC-CATALOGO-279",
        }),
      });
    }
  }
}
