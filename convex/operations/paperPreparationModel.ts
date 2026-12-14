import { v } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { basketFact, type BasketOrder } from "./basketContracts";
import { dispatchForOrder, dispatchKey } from "./dispatchContracts";
import { hasOperationalRole, isManagerRole } from "../auth/rolePermissions";
import { stationForItem } from "../production/stations";
import { eligibleCourier } from "./courierPeriods";

export const paperCheck = v.object({
  key: v.string(),
  signature: v.string(),
  fact: basketFact,
});
export const paperPreparationFields = {
  unit: v.string(),
  orderKey: v.string(),
  order: v.object({ kind: v.string(), id: v.string() }),
  version: v.number(),
  checked: v.array(paperCheck),
  handoffChecked: v.array(paperCheck),
  delegated: v.boolean(),
  producers: v.array(
    v.object({
      key: v.string(),
      operatorId: v.id("operators"),
      name: v.string(),
      code: v.string(),
    }),
  ),
  submitted: v.optional(v.object({ signature: v.string(), fact: basketFact })),
  receiver: v.optional(basketFact),
  updated: basketFact,
};
export type PaperItem = {
  key: string;
  name: string;
  quantity: number;
  saleUnit?: "unidade" | "kg";
  details: string[];
  sector: "cozinha" | "atendimento";
  prepared: boolean;
};
export const paperSignature = (item: PaperItem) =>
  JSON.stringify([
    item.key,
    item.name,
    item.quantity,
    item.saleUnit,
    item.details,
    item.sector,
  ]);
export const paperOrderSignature = (items: PaperItem[]) =>
  JSON.stringify(items.map(paperSignature));
export function paperFact(actor: Doc<"operators">) {
  return {
    actor: { operatorId: actor._id, name: actor.name, role: actor.role },
    at: Date.now(),
  };
}
export async function paperRecord(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  order: BasketOrder,
) {
  return ctx.db
    .query("orderPaperPreparations")
    .withIndex("by_order", (q) =>
      q.eq("unit", unit).eq("orderKey", dispatchKey(order)),
    )
    .unique();
}
export function paperSubmitted(
  record: Doc<"orderPaperPreparations"> | null,
  items: PaperItem[],
) {
  return Boolean(
    record?.submitted &&
    record.submitted.signature === paperOrderSignature(items),
  );
}
export async function paperCourier(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  order: BasketOrder,
  actor: Doc<"operators">,
) {
  const dispatch = await dispatchForOrder(ctx, unit, order);
  return Boolean(
    actor.active &&
    dispatch?.state === "assigned" &&
    !dispatch.issue &&
    dispatch.assignedTo === actor._id &&
    (actor.units.includes(unit) || actor.units.includes("*")) &&
    Boolean(await eligibleCourier(ctx, unit, actor._id)),
  );
}
/** Narrow internal bridge: only the assigned receiver may separate a delegated non-kitchen item. */
export async function canCompletePaperSeparation(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  order: BasketOrder,
  actor: Doc<"operators">,
  key: string,
) {
  const record = await paperRecord(ctx, unit, order);
  return Boolean(
    record?.delegated &&
    record.submitted &&
    record.receiver?.actor.operatorId === actor._id &&
    (await paperCourier(ctx, unit, order, actor)) &&
    record.checked.every((c) => c.key !== key),
  );
}
export async function invalidatePaperPreparation(
  ctx: MutationCtx,
  unit: string,
  order: BasketOrder,
  keys?: string[],
  retainReadyChecks = false,
) {
  const record = await paperRecord(ctx, unit, order);
  if (!record) return;
  const handoffChecked = retainReadyChecks && keys
    ? record.handoffChecked.filter((mark) => !keys.includes(mark.key)) : [];
  await ctx.db.patch(record._id, {
    checked: keys ? record.checked.filter((c) => !keys.includes(c.key)) : [],
    handoffChecked,
    submitted: undefined,
    receiver: handoffChecked.length ? record.receiver : undefined,
    version: record.version + 1,
  });
}
export async function canCoordinatePaperItem(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  order: BasketOrder,
  actor: Doc<"operators">,
  key: string,
  sector: "cozinha" | "atendimento",
) {
  const record = await paperRecord(ctx, unit, order);
  if (!record) return false;
  if (
    sector === "atendimento" &&
    (await canCompletePaperSeparation(ctx, unit, order, actor, key))
  )
    return true;
  if (!record.checked.some((c) => c.key === key) || record.submitted)
    return false;
  if (order.kind === "catalog") {
    const request = await ctx.db.get(order.requestId),
      accepted = request?.acceptedOrderId
        ? await ctx.db.get(request.acceptedOrderId)
        : null;
    return Boolean(
      accepted?.acceptedBy.operatorId === actor._id &&
      hasOperationalRole(actor, ["atendente", "caixa"], unit),
    );
  }
  const document = await ctx.db.get(order.pedidoId);
  return Boolean(
    document?.operadorAberturaId === actor._id &&
    hasOperationalRole(actor, ["atendente", "caixa"], unit),
  );
}
/** The sender starts only genuinely new/pending work. Existing clocks and completed items survive additions. */
export async function startPaperCatalogWork(
  ctx: MutationCtx,
  order: Doc<"catalogOperationalOrders">,
  actor: Doc<"operators">,
) {
  if (order.cancelled) return;
  await seedPaperProducers(
    ctx,
    order.unit,
    { kind: "catalog", requestId: order.requestId },
    actor,
  );
  const timestamp = Date.now(),
    who = paperFact(actor).actor;
  let workVersion = order.workVersion ?? 0;
  const pending = order.routes.filter(
    (route) =>
      !order.workItems?.some(
        (w) => w.itemKey === route.itemKey && w.state !== "pending",
      ),
  );
  if (!pending.length) return;
  const next = [...(order.workItems ?? [])];
  for (const route of pending) {
    const old = next.find((w) => w.itemKey === route.itemKey),
      version = old?.version ?? 0;
    const started = {
      itemKey: route.itemKey,
      state: "in_progress" as const,
      version: version + 1,
      startedAt: timestamp,
      startedBy: who,
    };
    const index = next.findIndex((w) => w.itemKey === route.itemKey);
    if (index < 0) next.push(started);
    else next[index] = started;
    await ctx.db.insert("catalogPreparationEvents", {
      orderId: order._id,
      requestId: order.requestId,
      unit: order.unit,
      origin: "catalog",
      sector: route.sector,
      mode: route.sector === "cozinha" ? "producao" : "atendimento",
      actor: who,
      itemKey: route.itemKey,
      action: "start",
      previousState: "pending",
      nextState: "in_progress",
      sourceVersion: version,
      version: version + 1,
      workVersion: ++workVersion,
      timestamp,
    });
  }
  await ctx.db.patch(order._id, {
    workItems: next,
    workVersion,
    preparationStartedAt: order.preparationStartedAt ?? timestamp,
    preparationReadyAt: undefined,
  });
  if (order.preparationStartedAt === undefined)
    await ctx.db.insert("catalogOrderRequestEvents", {
      requestId: order.requestId,
      unit: order.unit,
      origin: "catalog",
      actor: { kind: "operator", ...who },
      kind: "preparation_started",
      version: 2,
      timestamp,
      previousStatus: "submitted",
      nextStatus: "preparing",
    });
}

export type PaperPerson = { id: Id<"operators">; code: string; name: string };
/** Explicitly configured defaults are plans, never proof of physical preparation. */
export async function plannedPaperProducers(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  order: BasketOrder,
) {
  const defaults = await ctx.db
    .query("orderPaperProducerDefaults")
    .withIndex("by_station", (q) => q.eq("unit", unit))
    .collect();
  const items: {
    key: string;
    productId: Id<"products">;
    station?: Doc<"orderPaperProducerDefaults">["station"];
  }[] = [];
  if (order.kind === "catalog") {
    const request = await ctx.db.get(order.requestId),
      accepted = request?.acceptedOrderId
        ? await ctx.db.get(request.acceptedOrderId)
        : null;
    if (accepted?.unit !== unit) return [];
    for (const item of accepted.receipt.bag.items)
      items.push({
        key: item.itemKey,
        productId: item.productId,
        station: accepted.routes.find((r) => r.itemKey === item.itemKey)
          ?.station,
      });
  } else {
    for (const item of await ctx.db
      .query("itensPedido")
      .withIndex("by_pedido", (q) => q.eq("pedidoId", order.pedidoId))
      .collect())
      if (
        item.unit === unit &&
        item.statusEntidade === "ativo" &&
        item.presencialSentAt !== undefined
      )
        items.push({
          key: item._id,
          productId: item.produtoId,
          station: item.presencialWorkStation,
        });
  }
  const result: NonNullable<Doc<"orderPaperPreparations">["producers"]> = [];
  for (const item of items) {
    const station = await stationForItem(ctx, item.productId, item.station),
      setting = defaults.find((d) => d.station === station);
    if (!setting) continue;
    const person = await ctx.db.get(setting.operatorRef);
    if (
      !person?.active ||
      (!person.units.includes(unit) && !person.units.includes("*"))
    )
      continue;
    const assignment = await ctx.db
      .query("productionAssignments")
      .withIndex("by_unit_operator", (q) =>
        q.eq("unit", unit).eq("operatorRef", person._id),
      )
      .unique();
    if (!station || !assignment?.stations.includes(station)) continue;
    result.push({
      key: item.key,
      operatorId: person._id,
      name: person.name,
      code: person.operatorId,
    });
  }
  return result;
}
export async function seedPaperProducers(
  ctx: MutationCtx,
  unit: string,
  order: BasketOrder,
  actor: Doc<"operators">,
) {
  const defaults = await plannedPaperProducers(ctx, unit, order);
  if (!defaults.length) return;
  const record = await paperRecord(ctx, unit, order),
    producers = [...(record?.producers ?? [])];
  for (const candidate of defaults)
    if (!producers.some((p) => p.key === candidate.key))
      producers.push(candidate);
  if (record) {
    if (producers.length !== record.producers.length)
      await ctx.db.patch(record._id, {
        producers,
        version: record.version + 1,
        updated: paperFact(actor),
      });
  } else
    await ctx.db.insert("orderPaperPreparations", {
      unit,
      orderKey: dispatchKey(order),
      order: {
        kind: order.kind,
        id: order.kind === "catalog" ? order.requestId : order.pedidoId,
      },
      version: 0,
      checked: [],
      handoffChecked: [],
      delegated: false,
      producers,
      updated: paperFact(actor),
    });
}
export const paperReceiverAllowed = async (
  ctx: QueryCtx | MutationCtx,
  unit: string,
  order: BasketOrder,
  actor: Doc<"operators">,
) => isManagerRole(actor.role) || (await paperCourier(ctx, unit, order, actor));
