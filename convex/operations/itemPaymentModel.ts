import type { PayableLine } from "./dineInContracts";
export { selectedItemAmounts } from "./dineInContracts";
import { allocateCents } from "./accountingContracts";
import type { SaleUnit } from "../catalog/saleQuantity";
import type { DineInCtx } from "./dineInAccess";
import { dineInDigest } from "./dineInAccess";
import { changeSource } from "./changesHelpers";
import { financialRecord } from "./financeHelpers";
import { netReceived } from "./financeContracts";
import { dispatchKey } from "./dispatchContracts";
import type { BasketOrder } from "./basketContracts";
import { tableSplitProgress } from "./tableSplitContracts";
import { financialSource } from "./financeHelpers";

export async function itemPaymentContext(
  ctx: DineInCtx,
  unit: string,
  order: BasketOrder,
  participantId?: string,
) {
  const source = await changeSource(ctx, unit, order),
    record = await financialRecord(ctx, unit, order);
  const financial = await financialSource(ctx, unit, order);
  const raw = source.items.map((i) => ({
    key: i.key,
    name: i.name,
    quantity: i.quantity,
    totalCents:
      i.configuration?.totalCents ?? Math.round(i.unitCents * i.quantity),
    saleUnit: i.configuration?.saleUnit as SaleUnit | undefined,
  }));
  if (order.kind === "presencial") {
    const rows = await ctx.db
      .query("itensPedido")
      .withIndex("by_pedido", (q) => q.eq("pedidoId", order.pedidoId))
      .collect();
    for (const line of raw) {
      const row = rows.find((r) => r._id === line.key);
      if (row) {
        line.totalCents = Math.round(row.subtotal * 100);
        line.saleUnit =
          row.configurationSnapshot?.saleUnit ?? row.catalogSnapshot?.saleUnit;
      }
    }
  }
  const delivery = Math.min(source.deliveryCents, source.totalCents),
    goods = source.totalCents - delivery;
  const allocations = allocateCents(
    goods,
    raw.map((l) => l.totalCents),
  );
  const settlements = await ctx.db
    .query("orderItemSettlements")
    .withIndex("by_order", (q) =>
      q.eq("unit", unit).eq("orderKey", dispatchKey(order)),
    )
    .collect();
  const active = settlements.filter((s) => !s.released);
  const lines: PayableLine[] = raw.map((l, i) => ({
    ...l,
    totalCents: allocations[i],
    paidQuantity: 0,
    paidCents: 0,
  }));
  if (delivery > 0)
    lines.push({
      key: "@delivery",
      name: "Taxa de entrega",
      quantity: 1,
      totalCents: delivery,
      paidQuantity: 0,
      paidCents: 0,
    });
  if (financial.credit?.interestCents)
    lines.push({
      key: "@credit_interest",
      name: "Juros do prazo",
      quantity: 1,
      totalCents: financial.credit.interestCents,
      paidQuantity: 0,
      paidCents: 0,
    });
  let needsReview = Boolean(record?.refunds?.length && active.length);
  for (const settlement of active)
    for (const old of settlement.items) {
      const line = lines.find((l) => l.key === old.key);
      if (
        !line ||
        line.quantity !== old.lineQuantity ||
        line.totalCents !== old.lineCents
      ) {
        needsReview = true;
        continue;
      }
      line.paidCents = (line.paidCents ?? 0) + old.amountCents;
      line.paidQuantity =
        Math.round((line.paidQuantity + old.quantity) * 1000) / 1000;
      if (line.paidQuantity > line.quantity) needsReview = true;
    }
  for (const line of lines) {
    if ((line.paidCents ?? 0) > line.totalCents) {
      needsReview = true;
      continue;
    }
    if (line.totalCents > 0) {
      const scale = line.saleUnit === "kg" ? 1000 : 1;
      let lo = 0,
        hi = Math.round(line.quantity * scale);
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        if (
          Math.round((line.totalCents * mid) / (line.quantity * scale)) <=
          (line.paidCents ?? 0)
        )
          lo = mid;
        else hi = mid - 1;
      }
      line.paidQuantity = Math.max(line.paidQuantity, lo / scale);
    }
  }
  if (order.kind === "presencial") {
    const visits = await ctx.db
      .query("dineInVisits")
      .withIndex("by_order", (q) => q.eq("pedidoId", order.pedidoId))
      .collect();
    for (const visit of visits) {
      const requests = await ctx.db
        .query("dineInRequests")
        .withIndex("by_visit", (q) => q.eq("visitId", visit._id))
        .collect();
      for (const request of requests) {
        if (request.state !== "accepted") continue;
        const consumption = await ctx.db.get(request.consumptionId);
        for (const key of request.itemIds ?? []) {
          const line = lines.find((l) => l.key === key);
          if (line && consumption)
            line.consumption =
              consumption.alias?.trim() ||
              `Consumo ${String(consumption.number).padStart(2, "0")}`;
        }
      }
    }
  }
  const allocated = active.reduce(
    (sum, s) => sum + s.items.reduce((n, l) => n + l.amountCents, 0),
    0,
  );
  const received = netReceived(record),
    split = tableSplitProgress(record, financial.totalCents),
    person = split?.participants.find(
      (p) => p.id === participantId && p.id !== "previous",
    ),
    personAllocated = active
      .filter((s) => s.participantId === participantId)
      .reduce(
        (sum, s) => sum + s.items.reduce((n, i) => n + i.amountCents, 0),
        0,
      ),
    creditCents = Math.max(
      0,
      split
        ? (person?.receivedCents ?? 0) - personAllocated
        : received - allocated,
    ),
    balanceCents = Math.min(
      financial.totalCents - received,
      split ? (person?.remainingCents ?? 0) : Infinity,
    );
  if (allocated > received) needsReview = true;
  const fingerprint = await dineInDigest(
    JSON.stringify([
      source.fingerprint,
      record?.version ?? 0,
      active.map((s) => [s._id, s.items]),
      lines,
      participantId ?? null,
    ]),
  );
  return {
    number: source.number,
    lines,
    creditCents,
    balanceCents,
    totalCents: financial.totalCents,
    version: record?.version ?? 0,
    fingerprint,
    needsReview,
    blocked: Boolean(
      record?.issue ||
      financial.credit?.needsReview ||
      (split ? !person || split.needsReview : participantId),
    ),
    cancelled: source.cancelled,
    finalized: Boolean(record?.finalized),
    activeSettlements: active,
  };
}
