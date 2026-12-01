import type { DineInCtx } from "./dineInAccess";
import { dineInDigest } from "./dineInAccess";
import type { BasketOrder } from "./basketContracts";
import { changeSource } from "./changesHelpers";
import { dispatchKey } from "./dispatchContracts";
import {
  emptyServiceLimits,
  type ServicePhase,
  type ServiceSummary,
} from "./dineInContracts";
import { serviceDueAt } from "./dineInTiming";
import { recipe } from "../catalog/preparationRecipe";
import { currentReceipt } from "../catalog/requests";

export async function itemServiceFacts(
  ctx: DineInCtx,
  unit: string,
  pedidoId: import("../_generated/dataModel").Id<"pedidos">,
) {
  const events = await ctx.db
    .query("eventosPedido")
    .withIndex("by_pedido_tipo", (q) =>
      q.eq("pedidoId", pedidoId).eq("tipo", "itens_servidos"),
    )
    .collect();
  const delivered = new Map<string, { quantity: number; at: number }>();
  for (const event of events
    .filter((e) => e.unit === unit && e.tipo === "itens_servidos")
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp))) {
    try {
      const payload = JSON.parse(event.payload ?? "{}") as {
        quantityLedger?: boolean;
        deliveredItems?: { key: string; quantity: number }[];
      };
      for (const item of payload.deliveredItems ?? []) {
        if (
          typeof item.key !== "string" ||
          !Number.isFinite(item.quantity) ||
          item.quantity <= 0
        )
          continue;
        const old = delivered.get(item.key);
        delivered.set(item.key, {
          quantity: payload.quantityLedger
            ? Math.round(((old?.quantity ?? 0) + item.quantity) * 1000) / 1000
            : Math.max(old?.quantity ?? 0, item.quantity),
          at: Date.parse(event.timestamp),
        });
      }
    } catch {
      /* Older malformed audit data never grants delivery. */
    }
  }
  return delivered;
}
export async function readServiceItems(
  ctx: DineInCtx,
  unit: string,
  order: BasketOrder,
  summaryOnly = false,
) {
  const source = await changeSource(ctx, unit, order),
    key = dispatchKey(order),
    conferenceOrderKey =
      order.kind === "catalog"
        ? `catalog:${order.requestId}`
        : `presencial:${order.pedidoId}`;
  const config = await ctx.db
    .query("dineInSettings")
    .withIndex("by_unit", (q) => q.eq("unit", unit))
    .unique();
  const limits = config?.limits ?? emptyServiceLimits;
  const native =
    order.kind === "presencial" ? await ctx.db.get(order.pedidoId) : null;
  const rows = native
    ? await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", native._id))
        .collect()
    : [];
  const serviceFacts = native
    ? await itemServiceFacts(ctx, unit, native._id)
    : new Map<string, { quantity: number; at: number }>();
  const conference = await ctx.db
    .query("orderConferences")
    .withIndex("by_order", (q) =>
      q.eq("unit", unit).eq("orderKey", conferenceOrderKey),
    )
    .unique();
  const request =
    order.kind === "catalog" ? await ctx.db.get(order.requestId) : null;
  const isDelivery = request
    ? currentReceipt(request).delivery.fulfillment === "delivery"
    : native?.modalidadeAtendimento === "delivery";
  const work = request?.acceptedOrderId
    ? await ctx.db.get(request.acceptedOrderId)
    : null;
  const dispatch = await ctx.db
    .query("orderDispatches")
    .withIndex("by_order", (q) => q.eq("unit", unit).eq("orderKey", key))
    .unique();
  const correctionTasks = await ctx.db
    .query("orderCorrectionTasks")
    .withIndex("by_order", (q) =>
      q.eq("unit", unit).eq("orderKey", conferenceOrderKey),
    )
    .collect();
  const visits = native
    ? await ctx.db
        .query("dineInVisits")
        .withIndex("by_order", (q) => q.eq("pedidoId", native._id))
        .collect()
    : [];
  const ownerByItem = new Map<string, { id: string; label: string }>(),
    pending = [] as {
      id: string;
      consumptionId: string;
      label: string;
      createdAt: number;
      items: { name: string; quantity: number }[];
    }[];
  for (const visit of visits) {
    const requests = await ctx.db
      .query("dineInRequests")
      .withIndex("by_visit", (q) => q.eq("visitId", visit._id))
      .collect();
    for (const row of requests) {
      const c = await ctx.db.get(row.consumptionId);
      if (!c || c.unit !== unit) continue;
      const owner = {
        id: String(c._id),
        label:
          c.alias?.trim() || `Consumo ${String(c.number).padStart(2, "0")}`,
      };
      if (row.state === "pending")
        pending.push({
          id: String(row._id),
          consumptionId: owner.id,
          label: owner.label,
          createdAt: row.createdAt,
          items: row.items.map((i) => ({ name: i.name, quantity: i.quantity })),
        });
      if (row.state === "accepted")
        for (const id of row.itemIds ?? []) ownerByItem.set(String(id), owner);
    }
  }
  const items = [] as {
    key: string;
    name: string;
    quantity: number;
    saleUnit: "unidade" | "kg";
    details: string[];
    consumptionId: string | null;
    consumption: string | null;
    servedQuantity: number;
    stage: ServicePhase;
    startedAt: number;
    dueAt: number | null;
    categoryId: string | null;
  }[];
  for (const item of source.items) {
    const row = rows.find((r) => r._id === item.key),
      w = work?.workItems?.find((i) => i.itemKey === item.key);
    const owner = ownerByItem.get(item.key),
      configuration = item.configuration;
    const product =
      row &&
      !configuration?.categoryId &&
      (!summaryOnly || config?.categories.length)
        ? await ctx.db.get(row.produtoId)
        : null;
    const categoryId = configuration?.categoryId ?? product?.categoryId ?? null;
    const created = row
      ? Date.parse(row.dataAdicionado)
      : (request?.submittedAt ?? 0);
    const sent = row?.presencialSentAt ?? work?.acceptedAt;
    const completed =
      row?.presencialCompletedAt ??
      w?.completedAt ??
      (w?.state === "complete" ? work?.preparationReadyAt : undefined);
    let servedQuantity = Math.min(
      item.quantity,
      serviceFacts.get(item.key)?.quantity ?? 0,
    );
    if (
      correctionTasks.some(
        (t) =>
          t.state === "delivered" &&
          (t.replacementItemKey ?? t.itemKey) === item.key &&
          t.quantity === item.quantity,
      )
    )
      servedQuantity = item.quantity;
    const serviceAt = conference?.service?.at;
    if (
      (!isDelivery || dispatch?.state === "delivered") &&
      serviceAt &&
      created <= serviceAt
    )
      servedQuantity = item.quantity;
    const stage: ServicePhase =
      servedQuantity >= item.quantity
        ? "served"
        : completed !== undefined ||
            row?.statusProducao === "pronto" ||
            w?.state === "complete"
          ? "ready"
          : sent !== undefined
            ? "preparing"
            : "requested";
    const at =
      stage === "served"
        ? (serviceFacts.get(item.key)?.at ?? serviceAt ?? 0)
        : stage === "ready"
          ? (completed ?? 0)
          : stage === "preparing"
            ? (sent ?? 0)
            : created;
    const preparation = config?.categories.find(
      (c) => c.categoryId === categoryId,
    )?.preparationMinutes;
    const details = summaryOnly
      ? []
      : configuration
        ? (() => {
            const r = recipe(configuration);
            return [
              r.size,
              r.border,
              ...r.sections.flatMap((s) => [
                s.label,
                ...s.additions,
                ...s.removals,
              ]),
              r.note,
            ].filter(Boolean) as string[];
          })()
        : item.note
          ? [item.note]
          : [];
    items.push({
      key: item.key,
      name: item.name,
      quantity: item.quantity,
      saleUnit:
        configuration?.saleUnit ?? row?.catalogSnapshot?.saleUnit ?? "unidade",
      details,
      consumptionId: owner?.id ?? null,
      consumption: owner?.label ?? null,
      servedQuantity,
      stage,
      startedAt: Number.isFinite(at) ? at : 0,
      dueAt: at > 0 ? serviceDueAt(stage, at, limits, preparation) : null,
      categoryId,
    });
  }
  const summary: ServiceSummary = {
    pending: items.reduce(
      (s, i) => s + Math.max(0, i.quantity - i.servedQuantity),
      0,
    ),
    ready: items
      .filter((i) => i.stage === "ready")
      .reduce((s, i) => s + i.quantity - i.servedQuantity, 0),
    served: items.reduce((s, i) => s + i.servedQuantity, 0),
    newRequests: pending.length,
    warningMinutes: limits.warningMinutes,
    timers: items.map((i) => ({
      key: i.key,
      stage: i.stage,
      quantity: i.quantity - i.servedQuantity,
      startedAt: i.startedAt,
      dueAt: i.dueAt,
    })),
    serverNow: Date.now(),
  };
  for (const row of pending)
    summary.timers.push({
      key: row.id,
      stage: "requested",
      quantity: row.items.reduce((s, i) => s + i.quantity, 0),
      startedAt: row.createdAt,
      dueAt: serviceDueAt("requested", row.createdAt, limits),
    });
  return {
    number: source.number,
    entryAt: request?.submittedAt ?? (native ? Date.parse(native.dataAbertura) || null : null),
    customer: source.customer,
    cancelled: source.cancelled,
    items,
    pending,
    summary,
    fingerprint: summaryOnly
      ? ""
      : await dineInDigest(
          JSON.stringify([
            source.fingerprint,
            conference?.version,
            items,
            pending,
            config?.version ?? 0,
          ]),
        ),
    visitIds: visits.map((v) => v._id),
    delivery: request
      ? currentReceipt(request).delivery.fulfillment === "delivery"
      : native?.modalidadeAtendimento === "delivery",
  };
}
export async function readServiceSummary(
  ctx: DineInCtx,
  unit: string,
  order: BasketOrder,
): Promise<ServiceSummary | undefined> {
  if (unit !== "matriz") return undefined;
  const data = await readServiceItems(ctx, unit, order, true);
  if (data.cancelled || (!data.items.length && !data.pending.length))
    return undefined;
  return { ...data.summary, serverNow: 0 };
}
