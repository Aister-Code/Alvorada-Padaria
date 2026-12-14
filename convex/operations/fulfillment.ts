import { currentReturnStage } from "./returns";
import { projectOrderSearch } from "./orderSearch";
import type {
  OrderSearchEntry,
  OrderSearchScope,
} from "./orderSearchContracts";
import { requireCashHandoff } from "./cashHandoffHelpers";
import {
  formatSaleQuantity,
  isValidSaleQuantity,
  type SaleUnit,
} from "../catalog/saleQuantity";
import { itemServiceFacts } from "./dineInModel";
import { reasonAttachmentIds } from "./reasonMediaContracts";
import { assignPeriodCourier, eligibleCourier, periodCandidates } from "./courierPeriods";
import { dispatchForOrder } from "./dispatchContracts";
import { enqueueDeliveryPush } from "../notifications/deliveryPushModel";
import { currentReceipt } from "../catalog/requests";
import { readOrderHistoryPrelude } from "./orderHistoryPrelude";
import { ConvexError, v, type Infer } from "convex/values";
import { checkStockPackaging, packagingReview } from "../stock/orderUsage";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { isManagerRole, hasOperationalRole } from "../auth/rolePermissions";
import { assignedStations } from "../production/stations";
import {
  paperRecord,
  paperSubmitted,
  paperSignature,
  paperCourier,
} from "./paperPreparationModel";
import { productionStation } from "../production/contracts";
import { sectorReturnTarget } from "./returnsContracts";
import {
  correctionView,
  changeCorrection,
  canCorrectIssue,
} from "./conferenceCorrections";
import {
  activeCorrections,
  correctionReady,
  correctionsPending,
  readyDeliveryBag,
  readyDeliveryProblemCode,
  readyDeliveryProblems,
  type ReadyDeliveryProblemCode,
} from "./conferenceCorrectionContracts";
import { basketOrder, type BasketOrder } from "./basketContracts";
import { advancePreparationItem } from "../catalog/preparation";
import { completePresencialItem } from "../venda/presencialPreparation";
import { recipe } from "../catalog/preparationRecipe";
import type { PreparationProduct } from "../catalog/preparationContracts";
import { syncFinancialCompletion } from "./financeHelpers";
import {
  directServiceContext,
  isCounterOrTable,
} from "./operationalOrderPolicy";
import {
  operationalCardProjection,
  orderMatchesSearch,
} from "./orderCardHelpers";
import type {
  ProductionPrintContext,
  ProductionPrintDocument,
} from "./fulfillmentContracts";
import {
  confirmedConference,
  isConferenceRecipient,
} from "./fulfillmentContracts";
type Ctx = QueryCtx | MutationCtx;
const scope = { credential: v.string(), unit: v.string() };
// DEC436: one typed endpoint family for item-scoped execution and handoff.
import { paginationOptsValidator } from "convex/server";
import {
  correctionTaskAction,
  correctionTaskReportArgs,
} from "./correctionTaskContracts";
import {
  correctionTaskContext as taskContext,
  listCorrectionTasks,
  createCorrectionTask,
  changeCorrectionTask,
  correctionHistory,
  pendingCorrectionTasks,
  taskHash,
  correctionTaskClosed,
} from "./correctionTasks";

export const correctionTaskContext = query({
  args: { ...scope, order: basketOrder },
  handler: taskContext,
});
export const correctionTaskList = query({
  args: {
    ...scope,
    order: v.optional(basketOrder),
    station: v.optional(productionStation),
    includeClosed: v.optional(v.boolean()),
  },
  handler: listCorrectionTasks,
});
export const correctionTaskReport = mutation({
  args: correctionTaskReportArgs,
  handler: createCorrectionTask,
});
export const correctionTaskChange = mutation({
  args: {
    ...scope,
    id: v.id("orderCorrectionTasks"),
    action: correctionTaskAction,
    expectedVersion: v.number(),
    expectedFingerprint: v.string(),
    expectedExchangeFingerprint: v.optional(v.string()),
    operationId: v.string(),
    reason: v.optional(v.string()),
    attachmentIds: reasonAttachmentIds,
    deliver: v.optional(v.boolean()),
  },
  handler: changeCorrectionTask,
});
export const correctionTaskHistory = query({
  args: {
    ...scope,
    order: v.optional(basketOrder),
    collaborator: v.optional(v.string()),
    item: v.optional(v.string()),
    number: v.optional(v.string()),
    from: v.optional(v.number()),
    to: v.optional(v.number()),
    channel: v.optional(v.string()),
    table: v.optional(v.string()),
    state: v.optional(v.string()),
    kind: v.optional(v.string()),
    paginationOpts: paginationOptsValidator,
  },
  handler: correctionHistory,
});
/** DEC444: each click records only the displayed, physically delivered items. */
function deliverySummary(items: Item[]) {
  const grouped = new Map<
    string,
    { name: string; quantity: number; saleUnit?: SaleUnit }
  >();
  for (const item of items) {
    const key = JSON.stringify([item.name, item.details, item.saleUnit]);
    const current = grouped.get(key);
    if (current) current.quantity += item.quantity;
    else
      grouped.set(key, {
        name: item.name,
        quantity: item.quantity,
        saleUnit: item.saleUnit,
      });
  }
  return [...grouped.values()]
    .map(
      (item) =>
        `${formatSaleQuantity(item.quantity, item.saleUnit)} ${item.name}`,
    )
    .join(" · ");
}
async function localDeliveryContext(
  ctx: Ctx,
  args: {
    credential: string;
    unit: string;
    order: BasketOrder;
    includePaid?: boolean;
  },
) {
  const actor = await authorize(ctx, args.credential, args.unit, false);
  if (!(await directServiceContext(ctx, args.unit, args.order, actor))) {
    if (
      !args.includePaid ||
      args.unit !== "matriz" ||
      args.order.kind !== "presencial" ||
      !hasOperationalRole(actor, ["gerente", "atendente", "caixa"], args.unit)
    )
      return null;
    const p = await ctx.db.get(args.order.pedidoId);
    const f = await ctx.db
      .query("orderFinancialRecords")
      .withIndex("by_order", (q) =>
        q
          .eq("unit", args.unit)
          .eq(
            "orderKey",
            `presencial:${args.order.kind === "presencial" ? args.order.pedidoId : ""}`,
          ),
      )
      .unique();
    if (
      !p ||
      p.unit !== args.unit ||
      !isCounterOrTable(p) ||
      p.adjustmentCancelled ||
      ["pago", "cancelado"].includes(p.status) ||
      f?.finalized
    )
      return null;
    if (p.presencialComandaId) {
      const c = await ctx.db.get(p.presencialComandaId);
      if (!c || c.state !== "aberta" || c.released) return null;
    }
  }
  const source = await conferenceSource(ctx, args.unit, args.order, true);
  const row = await conferenceForOrder(ctx, args.unit, args.order);
  if (
    !row ||
    (source.destination !== "table" &&
      !(args.includePaid && source.destination === "counter")) ||
    source.cancelled ||
    (row.service &&
      row.fingerprint ===
        (await conferenceSource(ctx, args.unit, args.order)).fingerprint)
  )
    return null;
  const tasks = await ctx.db
    .query("orderCorrectionTasks")
    .withIndex("by_order", (q) =>
      q.eq("unit", args.unit).eq("orderKey", row.orderKey),
    )
    .collect();
  const blocked = new Set([
    ...tasks
      .filter((task) => !correctionTaskClosed(task))
      .map((task) => task.replacementItemKey ?? task.itemKey),
    ...activeCorrections(row)
      .filter((issue) => !issue.corrected)
      .map((issue) => issue.itemKey),
  ]);
  const events =
    args.order.kind === "presencial"
      ? await ctx.db
          .query("eventosPedido")
          .withIndex("by_pedido", (q) =>
            q.eq(
              "pedidoId",
              args.order.kind === "presencial"
                ? args.order.pedidoId
                : undefined!,
            ),
          )
          .collect()
      : [];
  const delivered = new Set<string>();
  const deliveredQuantities =
    args.order.kind === "presencial"
      ? await itemServiceFacts(ctx, args.unit, args.order.pedidoId)
      : new Map<string, { quantity: number; at: number }>();
  for (const task of tasks)
    if (
      task.state === "delivered" &&
      source.items.some(
        (item) =>
          item.key === (task.replacementItemKey ?? task.itemKey) &&
          item.quantity === task.quantity,
      )
    )
      delivered.add(task.replacementItemKey ?? task.itemKey);
  for (const event of events)
    if (event.unit === args.unit && event.tipo === "itens_servidos")
      try {
        const payload = JSON.parse(event.payload ?? "{}");
        for (const item of payload.deliveredItems ?? [])
          if (
            typeof item.key === "string" &&
            source.items.some(
              (current) =>
                current.key === item.key && current.quantity === item.quantity,
            )
          )
            delivered.add(item.key);
      } catch {
        /* Preserve older events, ignore malformed projections. */
      }
  for (const item of source.items) {
    const q = deliveredQuantities.get(item.key)?.quantity ?? 0;
    if (q >= item.quantity) delivered.add(item.key);
    else if (q > 0) delivered.delete(item.key);
  }
  const stations = await assignedStations(ctx, actor, args.unit);
  const items = source.items
    .filter(
      (item) =>
        !delivered.has(item.key) &&
        !blocked.has(item.key) &&
        (item.prepared ||
          (item.sector === "atendimento" && stations.includes("separacao"))),
    )
    .map((item) => ({
      ...item,
      quantity: Math.max(
        0,
        Math.round(
          (item.quantity - (deliveredQuantities.get(item.key)?.quantity ?? 0)) *
            1000,
        ) / 1000,
      ),
    }));
  return {
    actor,
    source,
    row,
    delivered,
    deliveredQuantities,
    items,
    fingerprint: await taskHash([
      source.fingerprint,
      row.version,
      [...delivered],
      [...deliveredQuantities],
      items.map((item) => item.key),
    ]),
  };
}
export const serviceDeliveryContext = query({
  args: { ...scope, order: basketOrder, includePaid: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const data = await localDeliveryContext(ctx, args);
    return data
      ? {
          fingerprint: data.fingerprint,
          summary: deliverySummary(data.items),
          items: data.items.map((item) => ({
            key: item.key,
            name: item.name,
            quantity: item.quantity,
          })),
          number: data.source.number,
          ...(data.source.destination === "counter" ? { packaging: await packagingReview(ctx, args.unit, args.order) } : {}),
        }
      : null;
  },
});
export const deliverServiceItems = mutation({
  args: {
    ...scope,
    order: basketOrder,
    keys: v.array(v.string()),
    quantities: v.optional(
      v.array(v.object({ key: v.string(), quantity: v.number() })),
    ),
    includePaid: v.optional(v.boolean()),
    expectedFingerprint: v.string(),
    operationId: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args.credential, args.unit, false);
    if (
      args.order.kind !== "presencial" ||
      !/^[a-f0-9]{64}$/.test(args.operationId)
    )
      throw new ConvexError("conference_invalid");
    const payload = JSON.stringify([
      "local_item_delivery",
      args.order,
      args.keys,
      args.expectedFingerprint,
      ...(args.quantities ? [args.quantities] : []),
      ...(args.includePaid ? [true] : []),
    ]);
    const previous = await ctx.db
      .query("orderConferenceOperations")
      .withIndex("by_operation", (q) =>
        q
          .eq("unit", args.unit)
          .eq("actorId", actor._id)
          .eq("operationId", args.operationId),
      )
      .unique();
    if (previous) {
      if (previous.fingerprint !== payload)
        throw new ConvexError("conference_conflict");
      return { version: previous.version };
    }
    const data = await localDeliveryContext(ctx, args);
    if (
      !data ||
      data.fingerprint !== args.expectedFingerprint ||
      !args.keys.length ||
      new Set(args.keys).size !== args.keys.length ||
      args.keys.some((key) => !data.items.some((item) => item.key === key))
    )
      throw new ConvexError("conference_conflict");
    if (data.source.destination === "counter") await requireStockPackaging(ctx, args.unit, args.order);
    if (
      args.quantities &&
      (new Set(args.quantities.map((i) => i.key)).size !==
        args.quantities.length ||
        args.quantities.length !== args.keys.length ||
        args.quantities.some((q) => {
          const item = data.items.find((i) => i.key === q.key);
          return (
            !args.keys.includes(q.key) ||
            !item ||
            !isValidSaleQuantity(q.quantity, item.saleUnit) ||
            q.quantity > item.quantity
          );
        }))
    )
      throw new ConvexError("conference_conflict");
    for (const item of data.items.filter(
      (item) => args.keys.includes(item.key) && !item.prepared,
    ))
      await finishCorrectionPreparation(
        ctx,
        {
          ...args,
          itemKey: item.key,
          operationId: await taskHash([args.operationId, item.key]),
        },
        actor,
      );
    const current = await conferenceSource(ctx, args.unit, args.order, true),
      recorded = {
        actor: { operatorId: actor._id, name: actor.name, role: actor.role },
        at: Date.now(),
      };
    const deliveredItems = current.items
      .filter((item) => args.keys.includes(item.key))
      .map((item) => ({
        ...item,
        quantity:
          args.quantities?.find((q) => q.key === item.key)?.quantity ??
          data.items.find((i) => i.key === item.key)!.quantity,
      }));
    if (
      deliveredItems.length !== args.keys.length ||
      deliveredItems.some((item) => !item.prepared)
    )
      throw new ConvexError("conference_incomplete");
    const all = current.items.every(
      (item) =>
        item.prepared &&
        (data.delivered.has(item.key) ||
          (data.deliveredQuantities.get(item.key)?.quantity ?? 0) +
            (deliveredItems.find((i) => i.key === item.key)?.quantity ?? 0) >=
            item.quantity),
    );
    const row = (await conferenceForOrder(ctx, args.unit, args.order))!;
    const version = row.version + 1;
    const reviewSource = await conferenceSource(ctx, args.unit, args.order);
    if (
      all &&
      (row.problemRoutingRequired ||
        correctionsPending(row, reviewSource.fingerprint) ||
        (await pendingCorrectionTasks(ctx, args.unit, args.order)))
    )
      throw new ConvexError("conference_correction_required");
    await ctx.db.patch(row._id, {
      version,
      updatedAt: recorded.at,
      ...(all
        ? {
            state: "served" as const,
            fingerprint: reviewSource.fingerprint,
            checkedKeys: reviewSource.items.map((item) => item.key),
            confirmation: {
              fact: recorded,
              fingerprint: reviewSource.fingerprint,
              version,
            },
            owner: recorded,
            released: recorded,
            service: recorded,
            impediment: undefined,
          }
        : {}),
    });
    if (all) {
      await ctx.db.patch(args.order.pedidoId, { status: "entregue" });
      await ctx.db.insert("orderConferenceEvents", {
        unit: args.unit,
        orderKey: row.orderKey,
        conferenceId: row._id,
        version,
        action: "service",
        fact: recorded,
        note: "Pedido conferido e entregue na mesa",
        fingerprint: reviewSource.fingerprint,
      });
    }
    await ctx.db.insert("eventosPedido", {
      unit: args.unit,
      pedidoId: args.order.pedidoId,
      tipo: "itens_servidos",
      categoria: "operacional",
      operadorId: actor._id,
      operadorNomeSnapshot: actor.name,
      timestamp: new Date(recorded.at).toISOString(),
      payload: JSON.stringify({
        quantityLedger: true,
        summary: `Entregou ${deliverySummary(deliveredItems)}`,
        screen: "Mesas · Pedido",
        deliveredItems: deliveredItems.map((item) => ({
          key: item.key,
          quantity: item.quantity,
        })),
        complete: all,
      }),
    });
    await ctx.db.insert("orderConferenceOperations", {
      unit: args.unit,
      actorId: actor._id,
      operationId: args.operationId,
      fingerprint: payload,
      version,
    });
    return { version };
  },
});

export async function finishCorrectionPreparation(
  ctx: MutationCtx,
  args: {
    credential: string;
    unit: string;
    order: BasketOrder;
    itemKey: string;
    operationId: string;
  },
  actor: Doc<"operators">,
) {
  const source = await conferenceSource(ctx, args.unit, args.order),
    item = source.items.find((i) => i.key === args.itemKey);
  if (item?.prepared) return;
  if (source.catalogOrder) {
    if (!item) throw new ConvexError("correction_unavailable");
    const progress = source.catalogOrder.workItems?.find(
      (w) => w.itemKey === item.key,
    );
    let version = progress?.version ?? 0;
    const input = {
      credential: args.credential,
      unit: "matriz" as const,
      mode:
        item.sector === "cozinha"
          ? ("producao" as const)
          : ("atendimento" as const),
      sector: item.sector,
      orderId: source.catalogOrder._id,
      itemKey: item.key,
    };
    if (!progress || progress.state === "pending") {
      await advancePreparationItem(
        ctx,
        { ...input, action: "start", expectedVersion: version },
        isManagerRole(actor.role) ? actor : undefined,
      );
      version++;
    }
    await advancePreparationItem(
      ctx,
      { ...input, action: "complete", expectedVersion: version },
      isManagerRole(actor.role) ? actor : undefined,
    );
  } else {
    const id = ctx.db.normalizeId("itensPedido", args.itemKey),
      physical = id ? await ctx.db.get(id) : null;
    if (
      !physical ||
      !id ||
      physical.unit !== args.unit ||
      physical.pedidoId !== source.presencialOrder?._id ||
      physical.statusEntidade !== "ativo" ||
      physical.presencialSentAt === undefined
    )
      throw new ConvexError("correction_unavailable");
    if (physical.statusProducao === "pronto") return;
    await completePresencialItem(
      ctx,
      {
        credential: args.credential,
        unit: args.unit,
        sector: physical.presencialWorkSector!,
        itemId: id,
        expectedVersion: physical.presencialWorkVersion!,
        requestId: args.operationId,
      },
      isManagerRole(actor.role) ? actor : undefined,
    );
  }
}
export const correctionTaskLegacyComplete = mutation({
  args: {
    ...scope,
    order: basketOrder,
    correctionId: v.string(),
    expectedVersion: v.number(),
    expectedFingerprint: v.string(),
    operationId: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args.credential, args.unit),
      row = await conferenceForOrder(ctx, args.unit, args.order);
    if (!row || !/^[a-f0-9]{64}$/.test(args.operationId))
      throw new ConvexError("conference_invalid");
    const payload = JSON.stringify([
      "legacy_correction_complete",
      args.order,
      args.correctionId,
      args.expectedVersion,
      args.expectedFingerprint,
    ]);
    const previous = await ctx.db
      .query("orderConferenceOperations")
      .withIndex("by_operation", (q) =>
        q
          .eq("unit", args.unit)
          .eq("actorId", actor._id)
          .eq("operationId", args.operationId),
      )
      .unique();
    if (previous) {
      if (previous.fingerprint !== payload)
        throw new ConvexError("conference_conflict");
      return { version: previous.version };
    }
    const source = await conferenceSource(ctx, args.unit, args.order),
      issue = activeCorrections(row).find((i) => i.id === args.correctionId),
      item = source.items.find((i) => i.key === issue?.itemKey);
    if (
      !issue ||
      source.cancelled ||
      !(await canCorrectIssue(ctx, actor, args.unit, source, issue))
    )
      throw new ConvexError("client_forbidden");
    if (
      row.version !== args.expectedVersion ||
      (await reviewFingerprint(source.fingerprint)) !== args.expectedFingerprint
    )
      throw new ConvexError("conference_conflict");
    if (
      issue.requiresReturn &&
      !issue.authorized &&
      !(source.presencialOrder && isCounterOrTable(source.presencialOrder))
    )
      throw new ConvexError("correction_not_ready");
    if (!item) throw new ConvexError("correction_unavailable");
    if (!item.prepared) {
      if (source.catalogOrder) {
        const work = source.catalogOrder.workItems?.find(
          (w) => w.itemKey === item.key,
        );
        let version = work?.version ?? 0;
        const input = {
          credential: args.credential,
          unit: "matriz" as const,
          mode:
            item.sector === "cozinha"
              ? ("producao" as const)
              : ("atendimento" as const),
          sector: item.sector,
          orderId: source.catalogOrder._id,
          itemKey: item.key,
        };
        if (!work || work.state === "pending") {
          await advancePreparationItem(
            ctx,
            { ...input, action: "start", expectedVersion: version },
            isManagerRole(actor.role) ? actor : undefined,
          );
          version++;
        }
        await advancePreparationItem(
          ctx,
          { ...input, action: "complete", expectedVersion: version },
          isManagerRole(actor.role) ? actor : undefined,
        );
      } else {
        const id = ctx.db.normalizeId("itensPedido", item.key),
          physical = id ? await ctx.db.get(id) : null;
        if (!physical || !id) throw new ConvexError("correction_unavailable");
        await completePresencialItem(
          ctx,
          {
            credential: args.credential,
            unit: args.unit,
            sector: item.sector,
            itemId: id,
            expectedVersion: physical.presencialWorkVersion!,
            requestId: args.operationId,
          },
          isManagerRole(actor.role) ? actor : undefined,
        );
      }
    }
    const current = (await conferenceForOrder(ctx, args.unit, args.order))!,
      updated = await conferenceSource(ctx, args.unit, args.order);
    const childId = await reviewFingerprint(args.operationId + ":correct");
    const result = await changeCorrection(
      ctx,
      {
        ...args,
        action: "correct",
        expectedVersion: current.version,
        expectedFingerprint: await reviewFingerprint(updated.fingerprint),
        operationId: childId,
      },
      actor,
    );
    await ctx.db.insert("orderConferenceOperations", {
      unit: args.unit,
      actorId: actor._id,
      operationId: args.operationId,
      fingerprint: payload,
      version: result.version,
    });
    return result;
  },
});
export const conferenceKey = (order: BasketOrder) =>
  order.kind === "catalog"
    ? `catalog:${order.requestId}`
    : `presencial:${order.pedidoId}`;
export { conferenceStateNames } from "./fulfillmentContracts";
export async function canSeparate(
  ctx: Ctx,
  actor: Doc<"operators">,
  unit: string,
) {
  return (
    isManagerRole(actor.role) ||
    (await assignedStations(ctx, actor, unit)).includes("separacao")
  );
}
export async function authorize(
  ctx: Ctx,
  credential: string,
  unit: string,
  separate = false,
) {
  const session = await resolveOperatorSession(ctx, credential);
  if (!session) throw new ConvexError("client_unauthenticated");
  if (
    !unit ||
    unit === "*" ||
    (!session.units.includes(unit) && !session.units.includes("*")) ||
    (separate
      ? !(await canSeparate(ctx, session.operator, unit))
      : !hasOperationalRole(
          session.operator,
          [
            "gerente",
            "atendente",
            "caixa",
            "producao",
            "separacao",
            "delivery",
          ],
          unit,
        ))
  )
    throw new ConvexError("client_forbidden");
  return session.operator;
}
const fact = (actor: Doc<"operators">) => ({
  actor: { operatorId: actor._id, name: actor.name, role: actor.role },
  at: Date.now(),
});
async function reviewFingerprint(value: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
export async function conferenceForOrder(
  ctx: Ctx,
  unit: string,
  order: BasketOrder,
) {
  return ctx.db
    .query("orderConferences")
    .withIndex("by_order", (q) =>
      q.eq("unit", unit).eq("orderKey", conferenceKey(order)),
    )
    .unique();
}
export type ConferenceItemRecipe = Pick<
  PreparationProduct,
  "size" | "sizeLabel" | "border" | "compositions" | "sections" | "note"
>;

type Item = {
  key: string;
  name: string;
  quantity: number;
  saleUnit?: SaleUnit;
  details: string[];
  recipe?: ConferenceItemRecipe;
  sector: "cozinha" | "atendimento";
  prepared: boolean;
};

export function presencialConferenceRecipe(
  item: Doc<"itensPedido">,
  configured = item.configurationSnapshot
    ? recipe(item.configurationSnapshot)
    : undefined,
): ConferenceItemRecipe {
  if (configured) {
    const { size, sizeLabel, border, compositions, sections, note } =
      configured;
    return {
      size,
      sizeLabel,
      border,
      compositions,
      sections,
      note: item.observacaoItem ?? note,
    };
  }

  const snapshot = item.catalogSnapshot;
  const pizza = snapshot?.pizzaConfiguration;
  const option = snapshot?.selectedOption;
  const additions = [
    ...(snapshot?.complements?.map(
      (part) => `${formatSaleQuantity(part.quantity)} ${part.itemNameSnapshot}`,
    ) ??
      item.adicionais?.map(
        (part) => `${formatSaleQuantity(part.quantidade)} ${part.nomeSnapshot}`,
      ) ??
      []),
    ...(snapshot?.upgrade ? [snapshot.upgrade.nameSnapshot] : []),
  ];
  const sections: ConferenceItemRecipe["sections"] = [];
  if (pizza?.firstFlavorNameSnapshot) {
    sections.push({
      label: pizza.secondFlavorNameSnapshot
        ? `1ª metade · ${pizza.firstFlavorNameSnapshot}`
        : pizza.firstFlavorNameSnapshot,
      description: null,
      additions: [],
      removals: [],
    });
  }
  if (pizza?.secondFlavorNameSnapshot) {
    sections.push({
      label: `2ª metade · ${pizza.secondFlavorNameSnapshot}`,
      description: null,
      additions: [],
      removals: [],
    });
  }
  if (additions.length)
    sections.push({ label: "", description: null, additions, removals: [] });

  return {
    size:
      option?.label ??
      (pizza ? { P: "Pequena", M: "Média", G: "Grande" }[pizza.size] : null),
    sizeLabel:
      option && !["tamanho", "pizza_tamanho"].includes(option.optionType)
        ? "Opção"
        : "Tamanho",
    border: null,
    compositions: snapshot?.productDescriptionSnapshot
      ? [{ label: null, description: snapshot.productDescriptionSnapshot }]
      : [],
    sections,
    note: item.observacaoItem ?? snapshot?.customerNote ?? "",
  };
}

export async function conferenceSource(
  ctx: Ctx,
  unit: string,
  ref: BasketOrder,
  allRounds = false,
) {
  if (ref.kind === "catalog") {
    const request = await ctx.db.get(ref.requestId);
    const order = request?.acceptedOrderId
      ? await ctx.db.get(request.acceptedOrderId)
      : null;
    if (
      !request ||
      request.unit !== unit ||
      !order ||
      order.unit !== unit ||
      order.requestId !== request._id
    )
      throw new ConvexError("conference_unavailable");
    const items: Item[] = order.receipt.bag.items.map((item) => {
      const r = recipe(item);
      const { size, sizeLabel, border, compositions, sections, note } = r;
      return {
        key: item.itemKey,
        name: item.name,
        quantity: item.quantity,
        saleUnit: item.saleUnit,
        recipe: { size, sizeLabel, border, compositions, sections, note },
        details: [
          r.sizeLabel,
          r.border ?? "",
          ...r.compositions.map((c) =>
            [c.label, c.description].filter(Boolean).join(": "),
          ),
          ...r.sections.flatMap(
            (s) =>
              [s.label, s.description, ...s.additions, ...s.removals].filter(
                Boolean,
              ) as string[],
          ),
          r.note,
        ].filter(Boolean),
        sector:
          order.routes.find((r) => r.itemKey === item.itemKey)?.sector ??
          "atendimento",
        prepared:
          order.workItems?.find((s) => s.itemKey === item.itemKey)?.state ===
          "complete",
      };
    });
    return {
      number: order.receipt.protocol,
      destination:
        currentReceipt(request).delivery.fulfillment === "delivery"
          ? ("delivery" as const)
          : ("counter" as const),
      label:
        currentReceipt(request).delivery.fulfillment === "delivery"
          ? "Entrega"
          : "Retirada no balcão",
      items,
      cancelled: Boolean(request.cancelled || order.cancelled),
      required: order.conferenceRequired === true,
      fingerprint: JSON.stringify([
        order.version,
        order.receipt.bag.items,
        order.receipt.delivery,
        order.receipt.payment,
      ]),
      catalogOrder: order,
      presencialOrder: null,
      roundNumber: null,
    };
  }
  const order = await ctx.db.get(ref.pedidoId);
  if (!order || order.unit !== unit)
    throw new ConvexError("conference_unavailable");
  const rows = (
    await ctx.db
      .query("itensPedido")
      .withIndex("by_pedido", (q) => q.eq("pedidoId", order._id))
      .collect()
  ).filter(
    (i) =>
      i.unit === unit &&
      i.statusEntidade === "ativo" &&
      i.presencialSentAt !== undefined,
  );
  const rounds = order.presencialComandaId
    ? await ctx.db
        .query("presencialRounds")
        .withIndex("by_comanda", (q) =>
          q.eq("comandaId", order.presencialComandaId!),
        )
        .collect()
    : [];
  const round = rounds
    .filter((r) => r.unit === unit && r.registeredAt !== undefined)
    .sort((a, b) => b.number - a.number)[0];
  const currentRows = round
    ? rows.filter((i) => i.presencialRoundId === round._id)
    : rows;
  // If an adjustment removed the latest round, review the surviving order.
  // An empty cancelled round must not hide the items that still need handoff.
  const reviewRows = allRounds ? rows : currentRows.length ? currentRows : rows;
  const buildItems = (legacyFingerprint = false): Item[] =>
    reviewRows.map((i) => {
      const configured = i.configurationSnapshot
        ? recipe(i.configurationSnapshot, {
            legacyQuantities: legacyFingerprint,
          })
        : undefined;
      return {
        key: i._id,
        name: i.nomeProdutoSnapshot,
        quantity: i.quantidade,
        ...(legacyFingerprint
          ? {}
          : {
              saleUnit:
                i.configurationSnapshot?.saleUnit ??
                i.catalogSnapshot?.saleUnit,
              recipe: presencialConferenceRecipe(i, configured),
            }),
        details: [
          ...(configured
            ? [
                configured.size,
                configured.border,
                ...configured.compositions.map((c) => c.description),
                ...configured.sections.flatMap((s) => [
                  s.label,
                  s.description,
                  ...s.additions,
                  ...s.removals,
                ]),
                configured.note,
              ].filter((detail): detail is string => Boolean(detail))
            : []),
          i.catalogSnapshot?.selectedOption?.label ?? "",
          ...(i.catalogSnapshot?.complements?.map(
            (p) =>
              `${legacyFingerprint ? `${p.quantity}x` : formatSaleQuantity(p.quantity)} ${p.itemNameSnapshot}`,
          ) ??
            i.adicionais?.map(
              (p) =>
                `${legacyFingerprint ? `${p.quantidade}x` : formatSaleQuantity(p.quantidade)} ${p.nomeSnapshot}`,
            ) ??
            []),
          i.catalogSnapshot?.upgrade?.nameSnapshot ?? "",
          i.observacaoItem ?? i.catalogSnapshot?.customerNote ?? "",
        ].filter(Boolean),
        sector: i.presencialWorkSector ?? "atendimento",
        prepared: i.statusProducao === "pronto",
      };
    });
  const items = buildItems();
  const destination =
    order.modalidadeAtendimento === "delivery"
      ? ("delivery" as const)
      : order.modalidadeAtendimento === "mesa"
        ? ("table" as const)
        : ("counter" as const);
  return {
    number: `#${order.numero}`,
    destination,
    label:
      destination === "table"
        ? `Mesa ${order.mesaNumeroSnapshot ?? order.mesaId ?? ""}${round ? ` · Rodada ${round.number}` : ""}`
        : destination === "delivery"
          ? "Entrega"
          : "Balcão",
    items,
    cancelled: Boolean(
      order.adjustmentCancelled ||
      order.status === "cancelado" ||
      order.statusEntidade !== "ativo",
    ),
    required: order.conferenceRequired === true,
    fingerprint: JSON.stringify([
      // Keep existing conference revisions valid: presentation is not a recipe change.
      buildItems(true).map(({ prepared: _prepared, ...i }) => {
        void _prepared;
        return i;
      }),
      rows.map((i) => [
        i.configurationSnapshot,
        i.catalogSnapshot,
        i.observacaoItem,
      ]),
      order.modalidadeAtendimento,
      order.mesaNumeroSnapshot,
      order.enderecoEntrega,
      order.observacoes,
    ]),
    catalogOrder: null,
    presencialOrder: order,
    roundNumber: round?.number ?? null,
  };
}
export async function enqueueConference(
  ctx: MutationCtx,
  unit: string,
  order: BasketOrder,
  actor: Doc<"operators">,
) {
  if (await conferenceForOrder(ctx, unit, order)) return;
  const source = await conferenceSource(ctx, unit, order),
    sender = fact(actor),
    orderKey = conferenceKey(order);
  const setting = await ctx.db
    .query("conferenceResponsibilitySettings")
    .withIndex("by_unit", (q) => q.eq("unit", unit))
    .unique();
  const designated = setting ? await ctx.db.get(setting.operatorId) : null;
  const valid =
    designated?.active &&
    (designated.units.includes(unit) || designated.units.includes("*")) &&
    (await canSeparate(ctx, designated, unit));
  const id = await ctx.db.insert("orderConferences", {
    unit,
    order,
    orderKey,
    version: 1,
    state: "pending",
    fingerprint: source.fingerprint,
    checkedKeys: [],
    sender,
    ...(valid
      ? {
          designated: {
            operatorId: designated._id,
            name: designated.name,
            role: designated.role,
          },
          designatedBy: setting!.fact,
        }
      : {}),
    updatedAt: sender.at,
  });
  await ctx.db.insert("orderConferenceEvents", {
    unit,
    orderKey,
    conferenceId: id,
    version: 1,
    action: "forwarded",
    fact: sender,
    note: "Encaminhado para separação e conferência",
    fingerprint: source.fingerprint,
  });
  if (valid)
    await ctx.db.insert("orderConferenceEvents", {
      unit,
      orderKey,
      conferenceId: id,
      version: 1,
      action: "assign",
      fact: sender,
      note: `Conferência · ${designated.name} · padrão definido por ${setting!.fact.actor.name}`,
      fingerprint: source.fingerprint,
    });
}
export async function conferenceReleased(
  ctx: Ctx,
  unit: string,
  order: BasketOrder,
) {
  if (await pendingCorrectionTasks(ctx, unit, order)) return false;
  const source = await conferenceSource(ctx, unit, order);
  if (!source.required) return true;
  const row = await conferenceForOrder(ctx, unit, order);
  return (
    !source.cancelled &&
    Boolean(
      row?.released &&
      (row.fingerprint === source.fingerprint ||
        row.courierReview?.fingerprint === source.fingerprint) &&
      ["released", "served", "picked_up"].includes(row.state),
    )
  );
}
export async function conferenceReadyForCourier(
  ctx: Ctx,
  unit: string,
  order: BasketOrder,
) {
  if (await pendingCorrectionTasks(ctx, unit, order)) return false;
  const source = await conferenceSource(ctx, unit, order);
  if (
    !source.required ||
    source.destination !== "delivery" ||
    source.cancelled ||
    !source.items.length ||
    !source.items.every(
      (item) => item.prepared || item.sector === "atendimento",
    )
  )
    return false;
  const row = await conferenceForOrder(ctx, unit, order);
  const paper = await paperRecord(ctx, unit, order);
  const prepared = source.items.every(
    (item) =>
      item.prepared || (paper?.delegated && item.sector === "atendimento"),
  );
  return Boolean(
    row &&
    !row.released &&
    !row.problemRoutingRequired &&
    ["pending", "claimed"].includes(row.state) &&
    prepared &&
    (confirmedConference(row, source.fingerprint) ||
      paperSubmitted(paper, source.items)),
  );
}
// The financial screen records the same physical service fact as conference.
// This internal helper does not settle payments or manufacture a release.
export async function recordConferenceService(
  ctx: MutationCtx,
  unit: string,
  order: BasketOrder,
  recorded: Doc<"orderConferences">["sender"],
) {
  const source = await conferenceSource(ctx, unit, order);
  if (!source.required) return;
  const row = await conferenceForOrder(ctx, unit, order);
  if (
    !row ||
    row.state !== "released" ||
    source.destination === "delivery" ||
    !(await conferenceReleased(ctx, unit, order))
  )
    throw new ConvexError("conference_not_released");
  const version = row.version + 1;
  await ctx.db.patch(row._id, {
    state: source.destination === "table" ? "served" : "picked_up",
    service: recorded,
    version,
    updatedAt: recorded.at,
  });
  await ctx.db.insert("orderConferenceEvents", {
    unit,
    orderKey: row.orderKey,
    conferenceId: row._id,
    version,
    action: "service",
    fact: recorded,
    note: "Serviço confirmado após conferência",
    fingerprint: source.fingerprint,
  });
}
async function view(
  ctx: Ctx,
  row: Doc<"orderConferences">,
  actor: Awaited<ReturnType<typeof authorize>>,
) {
  const source = await conferenceSource(ctx, row.unit, row.order);
  const confirmed = confirmedConference(row, source.fingerprint);
  const courierRequired = source.required && source.destination === "delivery";
  const dispatch = courierRequired
    ? await dispatchForOrder(ctx, row.unit, row.order)
    : null;
  const assignedCourier =
    dispatch?.state === "assigned"
      ? await eligibleCourier(ctx, row.unit, dispatch.assignedTo)
      : null;
  const courier = dispatch
    ? {
        name: dispatch.assignedName,
        version: dispatch.version,
        assigned: Boolean(assignedCourier),
        valid: Boolean(assignedCourier) && !dispatch.issue,
      }
    : null;
  const correction = await correctionView(ctx, row, actor, source);
  const reviewActor = confirmed?.actor ?? {
    operatorId: actor._id,
    name: actor.name,
  };
  const reviewer = await ctx.db.get(reviewActor.operatorId);
  const taskPending = await pendingCorrectionTasks(ctx, row.unit, row.order);
  const paper = await paperRecord(ctx, row.unit, row.order);
  return {
    ...(paperSubmitted(paper, source.items)
      ? { paperPreparation: { submitted: true } }
      : {}),
    ...(courierRequired
      ? {
          courierRequired: true,
          canAssignCourier: hasOperationalRole(
            actor,
            ["gerente", "atendente"],
            row.unit,
          ),
          deliveryIssue: dispatch?.issue ?? null,
          canResolveDeliveryIssue: hasOperationalRole(
            actor,
            ["gerente", "atendente"],
            row.unit,
          ),
          courier,
        }
      : {}),
    canAssign: isManagerRole(actor.role),
    ...(reviewer
      ? {
          reviewer: {
            name: reviewActor.name,
            ...(reviewer.operatorId ? { id: reviewer.operatorId } : {}),
          },
        }
      : {}),
    designated: row.designated ?? null,
    canAct:
      (await canSeparate(ctx, actor, row.unit)) &&
      isConferenceRecipient(row, actor),
    canServe: hasOperationalRole(
      actor,
      ["gerente", "atendente", "caixa"],
      row.unit,
    ),
    id: row._id,
    order: row.order,
    version: row.version,
    reviewFingerprint: await reviewFingerprint(source.fingerprint),
    confirmed,
    separateConfirmation: Boolean(row.confirmation),
    state: row.state,
    number: source.number,
    currentStage: await currentReturnStage(ctx, row.unit, row.order),
    label: source.label,
    destination: source.destination,
    roundNumber: source.roundNumber,
    items: source.items,
    checkedKeys: row.fingerprint === source.fingerprint ? row.checkedKeys : [],
    changed:
      row.fingerprint !== source.fingerprint &&
      row.courierReview?.fingerprint !== source.fingerprint &&
      !confirmed,
    cancelled: source.cancelled,
    owner: row.owner ?? null,
    sender: row.sender,
    impediment: row.impediment ?? "",
    problemRoutingRequired: row.problemRoutingRequired ?? false,
    released: row.released ?? null,
    service: row.service ?? null,
    ...correction,
    correctionsPending: correction.correctionsPending || taskPending,
    needsReconference: correction.needsReconference || taskPending,
    numbers: [] as string[],
    basketState: null,
    basketIssue: "",
    ...(await operationalCardProjection(
      ctx,
      row.unit,
      row.order,
      source.items,
    )),
  };
}
export const queue = query({
  args: {
    ...scope,
    history: v.optional(v.boolean()),
    search: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args.credential, args.unit, true);
    const source = ctx.db
      .query("orderConferences")
      .withIndex("by_unit", (q) => q.eq("unit", args.unit))
      .order("desc");
    const rows = args.search?.trim()
      ? await source.collect()
      : await source.take(200);
    const matching = [];
    for (const row of rows)
      if (await orderMatchesSearch(ctx, args.unit, row.order, args.search))
        matching.push(row);
    const all = await Promise.all(matching.map((row) => view(ctx, row, actor)));
    return all
      .filter(
        (r) =>
          args.history ||
          (!r.cancelled &&
            (r.changed || ["pending", "claimed"].includes(r.state))),
      )
      .sort((a, b) => a.sender.at - b.sender.at);
  },
});
export const detail = query({
  args: { ...scope, order: basketOrder },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args.credential, args.unit);
    const row = await conferenceForOrder(ctx, args.unit, args.order);
    if (!row) return null;
    const events = await ctx.db
      .query("orderConferenceEvents")
      .withIndex("by_order", (q) =>
        q.eq("unit", args.unit).eq("orderKey", row.orderKey),
      )
      .collect();
    const current = await view(ctx, row, actor);
    return {
      ...current,
      ...(current.destination !== "table" && !current.cancelled && !current.released &&
        current.items.length > 0 && current.items.every(item => item.prepared)
        ? { packaging: await packagingReview(ctx, args.unit, args.order) } : {}),
      historyPrelude: await readOrderHistoryPrelude(ctx, args.unit, args.order),
      events: await Promise.all(
        events.map(async (event) => {
          const person = await ctx.db.get(event.fact.actor.operatorId);
          return {
            ...event,
            ...(person?.operatorId ? { actorPublicId: person.operatorId } : {}),
          };
        }),
      ),
    };
  },
});
async function requireStockPackaging(ctx: Ctx, unit: string, order: BasketOrder) {
  const review = await packagingReview(ctx, unit, order);
  if (review.rows.length && !review.confirmed)
    throw new ConvexError("stock_packaging_required");
}

export const confirmStockPackaging = mutation({
  args: { ...scope, order: basketOrder, fingerprint: v.string() },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args.credential, args.unit);
    const [row, source, paper] = await Promise.all([
      conferenceForOrder(ctx, args.unit, args.order),
      conferenceSource(ctx, args.unit, args.order),
      paperRecord(ctx, args.unit, args.order),
    ]);
    if (!row || source.cancelled || source.destination === "table" ||
      !(paper?.receiver?.actor.operatorId === actor._id ||
        (isConferenceRecipient(row, actor) && await canSeparate(ctx, actor, args.unit)) ||
        (source.destination === "counter" && await localDeliveryContext(ctx, { ...args, includePaid: true }))))
      throw new ConvexError("client_forbidden");
    if (!source.items.length || !source.items.every(item => item.prepared)) throw new ConvexError("conference_item_not_ready");
    await checkStockPackaging(ctx, args.unit, args.order, args.fingerprint, fact(actor));
  },
});

/** Resolve current native queue after a correction; never mutate its stage. */
export const correctionDestination = query({
  args: { ...scope, order: basketOrder },
  handler: async (
    ctx,
    args,
  ): Promise<{
    scope: Pick<OrderSearchScope, "context" | "mode">;
    entry: OrderSearchEntry;
  } | null> => {
    const actor = await authorize(ctx, args.credential, args.unit);
    // Native queues retain their own access checks. A production-only operator
    // stays at the original screen rather than acquiring attendance access.
    if (
      !hasOperationalRole(
        actor,
        ["gerente", "atendente", "caixa", "delivery"],
        args.unit,
      )
    )
      return null;
    const source = await conferenceSource(ctx, args.unit, args.order);
    const context: OrderSearchScope["context"] =
      actor.role === "delivery"
        ? "dispatch"
        : source.presencialOrder?.encomenda
          ? "encomendas"
          : source.destination === "delivery" || args.order.kind === "catalog"
            ? "catalog"
            : source.destination === "table"
              ? "mesa"
              : "balcao";
    const resolvedScope: OrderSearchScope = {
      credential: args.credential,
      unit: args.unit,
      context,
      mode: actor.role === "delivery" ? "delivery" : "atendimento",
    };
    try {
      const entry = await projectOrderSearch(ctx, resolvedScope, args.order);
      return entry
        ? {
            scope: { context: resolvedScope.context, mode: resolvedScope.mode },
            entry,
          }
        : null;
    } catch (error) {
      if (error instanceof ConvexError && error.data === "client_forbidden")
        return null;
      throw error;
    }
  },
});
export const responsibility = query({
  args: scope,
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args.credential, args.unit);
    const setting = await ctx.db
      .query("conferenceResponsibilitySettings")
      .withIndex("by_unit", (q) => q.eq("unit", args.unit))
      .unique();
    const manager = isManagerRole(actor.role);
    const people = manager ? await ctx.db.query("operators").collect() : [];
    const candidates = [];
    for (const person of people)
      if (
        person.active &&
        (person.units.includes(args.unit) || person.units.includes("*")) &&
        (await canSeparate(ctx, person, args.unit))
      )
        candidates.push({ id: person._id, name: person.name });
    const target = setting ? await ctx.db.get(setting.operatorId) : null;
    return {
      manager,
      version: setting?.version ?? 0,
      operatorId: setting?.operatorId ?? null,
      name: target?.name ?? null,
      candidates: candidates.sort((a, b) => a.name.localeCompare(b.name)),
    };
  },
});
export const saveResponsibility = mutation({
  args: {
    ...scope,
    operatorId: v.id("operators"),
    expectedVersion: v.number(),
    operationId: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args.credential, args.unit);
    if (!isManagerRole(actor.role)) throw new ConvexError("client_forbidden");
    if (
      !Number.isSafeInteger(args.expectedVersion) ||
      args.expectedVersion < 0 ||
      !/^[a-f0-9]{64}$/.test(args.operationId)
    )
      throw new ConvexError("conference_invalid");
    const fingerprint = JSON.stringify([
      actor._id,
      args.operatorId,
      args.expectedVersion,
    ]);
    const previous = await ctx.db
      .query("conferenceResponsibilityEvents")
      .withIndex("by_operation", (q) =>
        q.eq("unit", args.unit).eq("operationId", args.operationId),
      )
      .unique();
    if (previous) {
      if (previous.fingerprint !== fingerprint)
        throw new ConvexError("conference_conflict");
      return { version: previous.version };
    }
    const target = await ctx.db.get(args.operatorId);
    if (
      !target?.active ||
      !(target.units.includes(args.unit) || target.units.includes("*")) ||
      !(await canSeparate(ctx, target, args.unit))
    )
      throw new ConvexError("client_forbidden");
    const current = await ctx.db
      .query("conferenceResponsibilitySettings")
      .withIndex("by_unit", (q) => q.eq("unit", args.unit))
      .unique();
    if ((current?.version ?? 0) !== args.expectedVersion)
      throw new ConvexError("conference_conflict");
    const version = args.expectedVersion + 1,
      recorded = fact(actor),
      data = {
        unit: args.unit,
        operatorId: target._id,
        version,
        fact: recorded,
      };
    if (current) await ctx.db.patch(current._id, data);
    else await ctx.db.insert("conferenceResponsibilitySettings", data);
    await ctx.db.insert("conferenceResponsibilityEvents", {
      ...data,
      operationId: args.operationId,
      fingerprint,
    });
    return { version };
  },
});
async function canPrintProduction(
  ctx: Ctx,
  actor: Doc<"operators">,
  unit: string,
) {
  return (
    hasOperationalRole(actor, ["gerente", "atendente"], unit) ||
    (await canSeparate(ctx, actor, unit))
  );
}
/** Shared unit/session/functional permission policy; no workflow transition. */
export async function authorizeProductionPrinter(
  ctx: Ctx,
  credential: string,
  unit: string,
) {
  const actor = await authorize(ctx, credential, unit);
  return (await canPrintProduction(ctx, actor, unit)) ? actor : null;
}
/** The existing authorized history audience, including factual canceled orders. */
export async function authorizeProductionPrintHistory(
  ctx: Ctx,
  credential: string,
  unit: string,
) {
  return authorize(ctx, credential, unit);
}
async function productionPrintSnapshot(
  ctx: Ctx,
  unit: string,
  order: BasketOrder,
) {
  const source = await conferenceSource(ctx, unit, order);
  if (source.cancelled || !source.items.length)
    throw new ConvexError("conference_unavailable");
  const numbers: string[] = [];
  return {
    source,
    numbers,
    printFingerprint: JSON.stringify([source.fingerprint, numbers]),
  };
}
function productionPrintDocument(
  snapshot: Awaited<ReturnType<typeof productionPrintSnapshot>>,
  version: number,
  recorded: Doc<"orderConferences">["sender"],
): ProductionPrintDocument {
  return {
    number: snapshot.source.number,
    label: snapshot.source.label,
    version,
    printedAt: recorded.at,
    printedBy: recorded.actor.name,
    numbers: snapshot.numbers,
    items: snapshot.source.items.map(
      ({ name, quantity, saleUnit, sector, details }) => ({
        name,
        quantity,
        saleUnit,
        sector,
        details,
      }),
    ),
  };
}
/** Read only, on demand: an accepted/sent order and its existing conference are mandatory. */
export const productionPrintContext = query({
  args: { ...scope, order: basketOrder },
  handler: async (ctx, args): Promise<ProductionPrintContext | null> => {
    const actor = await authorize(ctx, args.credential, args.unit);
    if (!(await canPrintProduction(ctx, actor, args.unit))) return null;
    const row = await conferenceForOrder(ctx, args.unit, args.order);
    if (!row) return null;
    try {
      const snapshot = await productionPrintSnapshot(
        ctx,
        args.unit,
        args.order,
      );
      return {
        version: row.version,
        printFingerprint: snapshot.printFingerprint,
      };
    } catch (error) {
      if (
        error instanceof ConvexError &&
        error.data === "conference_unavailable"
      )
        return null;
      throw error;
    }
  },
});
const action = v.union(
  v.literal("assign"),
  v.literal("claim"),
  v.literal("impediment"),
  v.literal("refresh"),
  v.literal("number"),
  v.literal("prepare"),
  v.literal("check"),
  v.literal("confirm"),
  v.literal("release"),
  v.literal("service"),
  v.literal("print"),
);
export const correctionChange = mutation({
  args: {
    ...scope,
    order: basketOrder,
    action: v.union(
      v.literal("report"),
      v.literal("authorize"),
      v.literal("correct"),
    ),
    expectedVersion: v.number(),
    expectedFingerprint: v.string(),
    operationId: v.string(),
    itemKey: v.optional(v.string()),
    target: v.optional(sectorReturnTarget),
    station: v.optional(productionStation),
    note: v.optional(v.string()),
    requiresReturn: v.optional(v.boolean()),
    correctionId: v.optional(v.string()),
    recipientId: v.optional(v.id("operators")),
    routingVersion: v.optional(v.literal(1)),
    returnFingerprint: v.optional(v.string()),
    attachmentIds: reasonAttachmentIds,
  },
  handler: async (ctx, args) =>
    changeCorrection(
      ctx,
      args,
      await authorize(ctx, args.credential, args.unit),
    ),
});
const readyCorrectionTarget = v.object({
  correction: v.union(
    v.object({ kind: v.literal("conference"), id: v.string() }),
    v.object({ kind: v.literal("task"), id: v.id("orderCorrectionTasks"), stage: v.union(v.literal("execution"), v.literal("receipt")) }),
  ),
  expectedVersion: v.number(),
  expectedFingerprint: v.string(),
});
type ReadyCorrectionTarget = Infer<typeof readyCorrectionTarget>;
type ReadyCorrectionOrder = { unit: string; credential: string; order: BasketOrder };

async function readyCorrectionOrder(ctx: MutationCtx, args: ReadyCorrectionOrder) {
  const actor = await authorize(ctx, args.credential, args.unit);
  if (args.unit !== "matriz" || !hasOperationalRole(actor, ["gerente", "atendente"], args.unit))
    throw new ConvexError("client_forbidden");
  const source = await conferenceSource(ctx, args.unit, args.order);
  if (source.destination !== "delivery" || source.cancelled || source.presencialOrder?.encomenda ||
      await currentReturnStage(ctx, args.unit, args.order) !== "Prontos")
    throw new ConvexError("correction_unavailable");
  return { actor, source };
}

function readyHandoffAffectedKeys(itemKey: string, code?: ReadyDeliveryProblemCode) {
  return code === "package" || code === "label" ? [] : [itemKey];
}

async function invalidateReadyHandoff(ctx: MutationCtx, args: ReadyCorrectionOrder, keys: ReadonlySet<string>) {
  if (!keys.size) return;
  const paper = await paperRecord(ctx, args.unit, args.order);
  if (!paper?.handoffChecked.some((mark) => keys.has(mark.key))) return;
  await ctx.db.patch(paper._id, {
    handoffChecked: paper.handoffChecked.filter((mark) => !keys.has(mark.key)),
    version: paper.version + 1,
  });
}

async function reviewReadyCorrection(
  ctx: MutationCtx,
  args: ReadyCorrectionOrder & ReadyCorrectionTarget & { operationId: string; decision: "confirm" | "return" },
  data: Awaited<ReturnType<typeof readyCorrectionOrder>>,
) {
  const { actor, source } = data;
  const { correction, decision, order, ...command } = args;
  const conference = await conferenceForOrder(ctx, args.unit, order);
  if (correction.kind === "conference") {
    if (!conference) throw new ConvexError("conference_unavailable");
    const issue = conference.corrections?.find((item) => item.id === correction.id);
    const affectedKeys = issue ? readyHandoffAffectedKeys(issue.itemKey, issue.readyProblem?.code) : [];
    if (issue?.readyProblem && decision === "confirm") {
      if (!(await canSeparate(ctx, actor, args.unit)) || !isConferenceRecipient(conference, actor))
        throw new ConvexError("client_forbidden");
      if (issue.verified || !correctionReady(issue, source.fingerprint))
        throw new ConvexError("correction_not_ready");
      if (conference.version !== args.expectedVersion || await reviewFingerprint(source.fingerprint) !== args.expectedFingerprint)
        throw new ConvexError("conference_conflict");
      const recorded = fact(actor), version = conference.version + 1;
      await ctx.db.patch(conference._id, {
        corrections: conference.corrections!.map((item) => item.id === issue.id ? { ...item, verified: recorded } : item),
        confirmation: undefined, checkedKeys: [], version, updatedAt: recorded.at,
      });
      await ctx.db.insert("orderConferenceEvents", {
        conferenceId: conference._id, unit: args.unit, orderKey: conference.orderKey,
        version, action: "corrected", fact: recorded, fingerprint: source.fingerprint,
        note: `Correção confirmada · ${issue.reason} · ${issue.itemName}`,
      });
      return { version, affectedKeys };
    }
    const result = await changeCorrection(ctx, {
      ...command, order, correctionId: correction.id,
      action: decision === "confirm" ? "correct" : "return",
    }, actor, { readyDeliveryReview: true });
    return { ...result, affectedKeys };
  }
  const task = await ctx.db.get(correction.id);
  if (!task || task.unit !== args.unit || task.orderKey !== conferenceKey(order) || task.exchangeInput)
    throw new ConvexError("correction_unavailable");
  const result = await changeCorrectionTask(ctx, {
    ...command, id: correction.id,
    action: decision === "return" ? "reopen" : correction.stage === "receipt" ? "receive" : "correct",
  }, true);
  if (result.version > task.version && conference?.confirmation) await ctx.db.patch(conference._id, {
    confirmation: undefined, checkedKeys: [], version: conference.version + 1, updatedAt: Date.now(),
  });
  return { ...result, affectedKeys: task.replacementItemKey ? [task.itemKey, task.replacementItemKey] : [task.itemKey] };
}

export const reviewReadyDeliveryCorrection = mutation({
  args: {
    ...scope,
    order: basketOrder,
    ...readyCorrectionTarget.fields,
    decision: v.union(v.literal("confirm"), v.literal("return")),
    checked: v.optional(v.literal(true)),
    operationId: v.string(),
  },
  handler: async (ctx, args) => {
    const { checked, ...command } = args;
    const data = await readyCorrectionOrder(ctx, args);
    if (args.decision === "confirm" && checked !== true)
      throw new ConvexError("conference_incomplete");
    const before = args.correction.kind === "conference"
      ? await conferenceForOrder(ctx, args.unit, args.order)
      : await ctx.db.get(args.correction.id);
    const result = await reviewReadyCorrection(ctx, command, data);
    if (before && result.version > before.version) await invalidateReadyHandoff(ctx, args, new Set(result.affectedKeys));
    return { version: result.version };
  },
});

export const confirmReadyDeliveryCorrections = mutation({
  args: { ...scope, order: basketOrder, marked: v.array(readyCorrectionTarget), operationId: v.string() },
  handler: async (ctx, args) => {
    const { actor, source } = await readyCorrectionOrder(ctx, args);
    const conference = await conferenceForOrder(ctx, args.unit, args.order);
    if (!conference) throw new ConvexError("conference_unavailable");
    const key = (target: ReadyCorrectionTarget) => `${target.correction.kind}:${target.correction.id}`;
    if (!/^[a-f0-9]{64}$/.test(args.operationId) || !args.marked.length ||
      new Set(args.marked.map(key)).size !== args.marked.length)
      throw new ConvexError("conference_invalid");
    const fingerprint = JSON.stringify(["ready_delivery_confirm_marked", args.order, args.marked]);
    const previous = await ctx.db.query("orderConferenceOperations")
      .withIndex("by_operation", (q) => q.eq("unit", args.unit).eq("actorId", actor._id).eq("operationId", args.operationId)).unique();
    if (previous) {
      if (previous.fingerprint !== fingerprint) throw new ConvexError("conference_conflict");
      return { count: args.marked.length };
    }
    const affected = new Set<string>();
    for (const target of args.marked) {
      const embedded = target.correction.kind === "conference";
      if (embedded && target.expectedVersion !== conference.version)
        throw new ConvexError("conference_conflict");
      const current = embedded ? await ctx.db.get(conference._id) : null;
      const result = await reviewReadyCorrection(ctx, {
        ...target, credential: args.credential, unit: args.unit, order: args.order, decision: "confirm",
        expectedVersion: current?.version ?? target.expectedVersion,
        operationId: await reviewFingerprint(`${args.operationId}:${key(target)}`),
      }, { actor, source });
      for (const itemKey of result.affectedKeys) affected.add(itemKey);
    }
    await invalidateReadyHandoff(ctx, args, affected);
    await ctx.db.insert("orderConferenceOperations", {
      unit: args.unit, actorId: actor._id, operationId: args.operationId, fingerprint,
      version: (await ctx.db.get(conference._id))!.version,
    });
    return { count: args.marked.length };
  },
});

export const reportReadyDeliveryProblem = mutation({
  args: {
    ...scope, order: basketOrder, code: readyDeliveryProblemCode, itemKey: v.string(),
    quantity: v.optional(v.number()), detail: v.optional(v.string()),
    attachmentIds: reasonAttachmentIds,
    recipientId: v.optional(v.id("operators")), expectedVersion: v.number(),
    expectedFingerprint: v.string(), operationId: v.string(),
  },
  handler: async (ctx, args) => {
    const { actor, source } = await readyCorrectionOrder(ctx, args);
    const before = await conferenceForOrder(ctx, args.unit, args.order);
    const definition = readyDeliveryProblems[args.code];
    const detail = args.detail?.trim() ?? "";
    const bag = args.itemKey === readyDeliveryBag;
    const item = source.items.find((entry) => entry.key === args.itemKey);
    if (detail.length > 72 || (definition.detail && !detail) ||
        (bag ? !definition.bag || args.quantity !== undefined
          : !item || !isValidSaleQuantity(args.quantity ?? 0, item.saleUnit) || args.quantity! > item.quantity))
      throw new ConvexError("conference_invalid");
    const { code, quantity, ...command } = args;
    const result = await changeCorrection(ctx, {
      ...command, action: "report", target: definition.target, requiresReturn: definition.target === "cozinha",
      note: detail ? `${definition.title} · ${detail}` : definition.title,
    }, actor, { readyProblem: { code, ...(detail ? { detail } : {}), ...(quantity !== undefined ? { quantity } : {}) } });
    if (before && result.version > before.version)
      await invalidateReadyHandoff(ctx, args, new Set(readyHandoffAffectedKeys(args.itemKey, code)));
    return result;
  },
});
export const corrections = query({
  args: {
    ...scope,
    order: v.optional(basketOrder),
    station: v.optional(productionStation),
  },
  handler: async (ctx, args) => {
    const actor = await authorize(ctx, args.credential, args.unit);
    const rows = args.order
      ? [await conferenceForOrder(ctx, args.unit, args.order)]
      : await ctx.db
          .query("orderConferences")
          .withIndex("by_unit", (q) => q.eq("unit", args.unit))
          .order("desc")
          .take(200);
    const result = [];
    for (const row of rows) {
      if (!row || !activeCorrections(row).length) continue;
      const source = await conferenceSource(ctx, args.unit, row.order);
      if (source.cancelled) continue;
      const projection = await correctionView(ctx, row, actor, source);
      const visible = projection.corrections.filter(
        (issue) =>
          issue.visible &&
          (!args.station ||
            (issue.target === "separacao" ? "separacao" : issue.station) ===
              args.station),
      );
      if (!visible.length) continue;
      result.push({ ...(await view(ctx, row, actor)), corrections: visible });
    }
    return result;
  },
});
export const change = mutation({
  args: {
    ...scope,
    order: basketOrder,
    action,
    expectedVersion: v.number(),
    operationId: v.string(),
    key: v.optional(v.string()),
    checked: v.optional(v.boolean()),
    numbers: v.optional(v.array(v.string())),
    note: v.optional(v.string()),
    printFingerprint: v.optional(v.string()),
    expectedFingerprint: v.optional(v.string()),
    expectedCourierVersion: v.optional(v.number()),
    expectedPeriodCourier: v.optional(v.object({ id: v.id("operators"), version: v.number() })),
    assigneeId: v.optional(v.id("operators")),
  },
  handler: changeConference,
});
export async function changeConference(
  ctx: MutationCtx,
  args: {
    credential: string;
    unit: string;
    order: BasketOrder;
    action:
      | "assign"
      | "claim"
      | "impediment"
      | "refresh"
      | "number"
      | "prepare"
      | "check"
      | "confirm"
      | "release"
      | "service"
      | "print";
    expectedVersion: number;
    operationId: string;
    key?: string;
    checked?: boolean;
    numbers?: string[];
    note?: string;
    printFingerprint?: string;
    expectedFingerprint?: string;
    expectedCourierVersion?: number;
    expectedPeriodCourier?: { id: Id<"operators">; version: number };
    assigneeId?: Id<"operators">;
  },
  paperReceiver?: Doc<"operators">,
  readyHandoff = false,
) {
  const actor = await authorize(
    ctx,
    args.credential,
    args.unit,
    args.action !== "service" && args.action !== "print" && !paperReceiver,
  );
  if (paperReceiver) {
    const record = await paperRecord(ctx, args.unit, args.order),
      current = await conferenceSource(ctx, args.unit, args.order);
    const opening =
      current.catalogOrder?.acceptedBy.operatorId ??
      current.presencialOrder?.operadorAberturaId;
    if (
      paperReceiver._id !== actor._id ||
      record?.receiver?.actor.operatorId !== actor._id ||
      !(paperSubmitted(record, current.items) ||
        (readyHandoff && current.destination === "delivery" && current.items.length > 0 &&
          current.items.every(item => item.prepared && record?.handoffChecked.some(check =>
            check.key === item.key && check.signature === paperSignature(item) && check.fact.actor.operatorId === actor._id)))) ||
      !(
        (await canSeparate(ctx, actor, args.unit)) ||
        (await paperCourier(ctx, args.unit, args.order, actor)) ||
        (opening === actor._id &&
          hasOperationalRole(actor, ["atendente", "caixa"], args.unit))
      )
    )
      throw new ConvexError("client_forbidden");
  }
  if (
    args.action === "print" &&
    !(await canPrintProduction(ctx, actor, args.unit))
  )
    throw new ConvexError("client_forbidden");
  if (
    !/^[a-f0-9]{64}$/.test(args.operationId) ||
    !Number.isSafeInteger(args.expectedVersion)
  )
    throw new ConvexError("conference_invalid");
  const row = await conferenceForOrder(ctx, args.unit, args.order);
  if (!row) throw new ConvexError("conference_unavailable");
  if (args.action === "number")
    throw new ConvexError("conference_baskets_retired");
  const payload: unknown[] = [
    args.order,
    args.action,
    args.expectedVersion,
    args.key,
    args.checked,
    args.numbers,
    args.note,
  ];
  // Non-print retries preserve the original operation fingerprint exactly.
  if (args.action === "print") payload.push(args.printFingerprint);
  if (args.action === "assign") payload.push(args.assigneeId);
  if (
    ["release", "confirm", "impediment"].includes(args.action) &&
    args.expectedFingerprint !== undefined
  )
    payload.push(args.expectedFingerprint);
  if (args.action === "release" && args.expectedCourierVersion !== undefined)
    payload.push(args.expectedCourierVersion);
  if (args.action === "release" && args.expectedPeriodCourier)
    payload.push(args.expectedPeriodCourier);
  const fingerprint = JSON.stringify(payload);
  const printing =
    args.action === "print"
      ? await productionPrintSnapshot(ctx, args.unit, args.order)
      : null;
  if (printing && args.printFingerprint !== printing.printFingerprint)
    throw new ConvexError("conference_review_required");
  const printEventFingerprint = printing
    ? JSON.stringify([printing.source.fingerprint, args.operationId])
    : null;
  const previous = await ctx.db
    .query("orderConferenceOperations")
    .withIndex("by_operation", (q) =>
      q
        .eq("unit", args.unit)
        .eq("actorId", actor._id)
        .eq("operationId", args.operationId),
    )
    .unique();
  if (previous) {
    if (previous.fingerprint !== fingerprint)
      throw new ConvexError("conference_conflict");
    if (printing) {
      const events = await ctx.db
        .query("orderConferenceEvents")
        .withIndex("by_order", (q) =>
          q
            .eq("unit", args.unit)
            .eq("orderKey", row.orderKey)
            .eq("version", previous.version),
        )
        .collect();
      const matching = events.filter(
        (event) =>
          event.action === "print" &&
          event.fact.actor.operatorId === actor._id &&
          event.fingerprint === printEventFingerprint,
      );
      // The first 341 format already verified the print ticket, but recorded
      // its audit at the next functional version with the raw source hash.
      // Earlier receipts without a ticket are rejected by the payload check.
      const legacy =
        matching.length === 0 && previous.version === args.expectedVersion + 1
          ? events.filter(
              (event) =>
                event.action === "print" &&
                event.fact.actor.operatorId === actor._id &&
                event.fingerprint === printing.source.fingerprint,
            )
          : [];
      const candidates = matching.length ? matching : legacy;
      if (candidates.length !== 1)
        throw new ConvexError("conference_unavailable");
      const event = candidates[0];
      return {
        version: previous.version,
        printDocument: productionPrintDocument(
          printing,
          args.expectedVersion,
          event.fact,
        ),
      };
    }
    return { version: previous.version };
  }
  if (row.version !== args.expectedVersion)
    throw new ConvexError("conference_conflict");
  const source =
    printing?.source ?? (await conferenceSource(ctx, args.unit, args.order));
  if (source.cancelled) throw new ConvexError("conference_unavailable");
  if (
    args.action !== "refresh" &&
    args.action !== "print" &&
    args.action !== "assign" &&
    !(
      ["release", "confirm", "impediment"].includes(args.action) &&
      args.expectedFingerprint !== undefined
    ) &&
    source.fingerprint !== row.fingerprint
  )
    throw new ConvexError("conference_review_required");
  const owned = row.owner?.actor.operatorId === actor._id,
    manager = isManagerRole(actor.role),
    recorded = fact(actor),
    version = printing ? row.version : row.version + 1;
  const patch: Partial<Doc<"orderConferences">> = {
    version,
    updatedAt: recorded.at,
  };
  let note = args.note?.trim() ?? "";
  if (note.length > 500) throw new ConvexError("conference_invalid");
  if (args.action === "print") {
    note =
      "Ficha de produção preparada para impressão. O preparo depende de confirmação física.";
  } else if (args.action === "confirm" || args.action === "release") {
    if (!isConferenceRecipient(row, actor))
      throw new ConvexError("client_forbidden");
    if (
      row.problemRoutingRequired ||
      correctionsPending(row, source.fingerprint) ||
      (await pendingCorrectionTasks(ctx, args.unit, args.order))
    )
      throw new ConvexError("conference_correction_required");
    if (
      (args.action === "confirm" || args.expectedFingerprint !== undefined) &&
      args.expectedFingerprint !== (await reviewFingerprint(source.fingerprint))
    )
      throw new ConvexError("conference_review_required");
    if (
      (!["pending", "claimed"].includes(row.state) &&
        source.fingerprint === row.fingerprint) ||
      !source.items.length ||
      !source.items.every((i) => i.prepared)
    )
      throw new ConvexError("conference_incomplete");
    if (args.action === "confirm") {
      if (
        row.confirmation?.version === row.version &&
        row.confirmation.fingerprint === source.fingerprint &&
        !row.impediment
      )
        throw new ConvexError("conference_already_confirmed");
      patch.confirmation = {
        fact: recorded,
        fingerprint: source.fingerprint,
        version,
      };
      patch.corrections = row.corrections?.map((issue) =>
        issue.verified ? issue : { ...issue, verified: recorded },
      );
      patch.owner = recorded;
      patch.impediment = undefined;
      patch.state = "pending";
      if (source.fingerprint !== row.fingerprint) {
        patch.released = undefined;
        patch.service = undefined;
        patch.courierReview = undefined;
      }
      note = "Pedido conferido";
    } else {
      if (
        row.impediment ||
        row.confirmation?.version !== row.version ||
        row.confirmation.fingerprint !== source.fingerprint
      )
        throw new ConvexError("conference_confirmation_required");
      if (source.destination !== "table") await requireStockPackaging(ctx, args.unit, args.order);
      const deliveryDispatch =
        source.destination === "delivery"
          ? await dispatchForOrder(ctx, args.unit, args.order)
          : null;
      if (deliveryDispatch?.issue)
        throw new ConvexError("dispatch_issue_pending");
      if (source.destination === "delivery")
        await requireCashHandoff(ctx, args.unit, args.order);
      if (args.expectedPeriodCourier) {
        const available = await periodCandidates(ctx, args.unit, false);
        if (source.destination !== "delivery" || deliveryDispatch || !available.configured ||
          available.version !== args.expectedPeriodCourier.version || available.people.length !== 1 ||
          available.people[0].id !== args.expectedPeriodCourier.id)
          throw new ConvexError("conference_courier_changed");
      }
      // Current clients bind release to the courier selected in Prontos.
      // Older internal callers retain their existing period-assignment contract.
      if (
        source.destination === "delivery" &&
        args.expectedCourierVersion !== undefined
      ) {
        const dispatch = deliveryDispatch;
        if (
          !dispatch ||
          dispatch.state !== "assigned" ||
          !(await eligibleCourier(ctx, args.unit, dispatch.assignedTo))
        )
          throw new ConvexError("conference_courier_required");
        if (dispatch.version !== args.expectedCourierVersion)
          throw new ConvexError("conference_courier_changed");
      }
      if (source.fingerprint !== row.fingerprint) {
        patch.service = undefined;
        const financial = await ctx.db
          .query("orderFinancialRecords")
          .withIndex("by_order", (q) =>
            q.eq("unit", args.unit).eq("orderKey", row.orderKey),
          )
          .unique();
        if (financial?.served) {
          const financialPatch = {
            served: undefined,
            version: financial.version + 1,
            updatedAt: recorded.at,
          };
          await ctx.db.patch(financial._id, financialPatch);
          await ctx.db.insert("orderFinancialEvents", {
            unit: args.unit,
            orderKey: row.orderKey,
            actor: recorded.actor,
            version: financialPatch.version,
            at: recorded.at,
            action: "service_review",
            before: JSON.stringify(financial),
            after: JSON.stringify({ ...financial, ...financialPatch }),
            note: "Novo conteúdo requer confirmação do serviço.",
          });
        }
      }
      patch.fingerprint = source.fingerprint;
      patch.checkedKeys = source.items.map((i) => i.key);
      patch.courierReview = undefined;
      patch.released = recorded;
      patch.owner = recorded;
      patch.impediment = undefined;
      patch.state = "released";
      note =
        source.destination === "delivery"
          ? "Encaminhado à entrega"
          : source.destination === "table"
            ? "Pronto para servir"
            : "Pronto para retirada";
    }
  } else if (args.action === "claim") {
    if (!manager && row.designated?.operatorId !== actor._id)
      throw new ConvexError("client_forbidden");
    if (row.state !== "pending" || row.owner)
      throw new ConvexError("conference_already_claimed");
    patch.owner = recorded;
    patch.state = "claimed";
    patch.impediment = undefined;
  } else if (args.action === "assign") {
    if (
      !manager ||
      !args.assigneeId ||
      (!["pending", "claimed"].includes(row.state) &&
        row.fingerprint === source.fingerprint)
    )
      throw new ConvexError("client_forbidden");
    const target = await ctx.db.get(args.assigneeId);
    if (
      !target?.active ||
      !(target.units.includes(args.unit) || target.units.includes("*")) ||
      !(await canSeparate(ctx, target, args.unit))
    )
      throw new ConvexError("client_forbidden");
    patch.designated = {
      operatorId: target._id,
      name: target.name,
      role: target.role,
    };
    patch.designatedBy = recorded;
    patch.owner = undefined;
    patch.state = "pending";
    note = `Conferência designada a ${target.name}`;
  } else if (args.action === "impediment") {
    if (
      note.length < 3 ||
      (!["pending", "claimed"].includes(row.state) &&
        source.fingerprint === row.fingerprint) ||
      (row.owner && !owned && !manager)
    )
      throw new ConvexError("conference_invalid");
    if (
      args.expectedFingerprint !== undefined &&
      args.expectedFingerprint !== (await reviewFingerprint(source.fingerprint))
    )
      throw new ConvexError("conference_review_required");
    patch.impediment = note;
    patch.problemRoutingRequired = true;
    patch.confirmation = undefined;
    patch.owner = undefined;
    patch.state = "pending";
    if (source.fingerprint !== row.fingerprint) {
      patch.released = undefined;
      patch.service = undefined;
      patch.courierReview = undefined;
    }
  } else if (args.action === "service") {
    if (
      !hasOperationalRole(
        actor,
        ["gerente", "atendente", "caixa"],
        args.unit,
      ) ||
      row.state !== "released" ||
      source.destination === "delivery" ||
      !(await conferenceReleased(ctx, args.unit, args.order))
    )
      throw new ConvexError("conference_not_released");
    patch.state = source.destination === "table" ? "served" : "picked_up";
    patch.service = recorded;
    if (source.roundNumber)
      note = `Rodada ${source.roundNumber} servida na mesa`;
  } else {
    if (
      !owned &&
      !manager &&
      !(args.action === "refresh" && row.designated?.operatorId === actor._id)
    )
      throw new ConvexError("conference_not_owner");
    if (args.action === "refresh") {
      if (source.fingerprint === row.fingerprint)
        throw new ConvexError("conference_invalid");
      patch.fingerprint = source.fingerprint;
      patch.checkedKeys = [];
      patch.confirmation = undefined;
      patch.courierReview = undefined;
      patch.released = undefined;
      patch.service = undefined;
      patch.state = "claimed";
      patch.owner = recorded;
      const financial = await ctx.db
        .query("orderFinancialRecords")
        .withIndex("by_order", (q) =>
          q.eq("unit", args.unit).eq("orderKey", row.orderKey),
        )
        .unique();
      if (financial?.served) {
        const financialPatch = {
          served: undefined,
          version: financial.version + 1,
          updatedAt: recorded.at,
        };
        await ctx.db.patch(financial._id, financialPatch);
        await ctx.db.insert("orderFinancialEvents", {
          unit: args.unit,
          orderKey: row.orderKey,
          actor: recorded.actor,
          version: financialPatch.version,
          at: recorded.at,
          action: "service_review",
          before: JSON.stringify(financial),
          after: JSON.stringify({ ...financial, ...financialPatch }),
          note: "Novo conteúdo requer confirmação do serviço.",
        });
      }
    } else {
      if (row.state !== "claimed") throw new ConvexError("conference_invalid");
      if (args.action === "prepare") {
        patch.confirmation = undefined;
        const item = source.items.find((i) => i.key === args.key);
        if (!item || item.prepared) throw new ConvexError("conference_invalid");
        if (source.catalogOrder) {
          const progress = source.catalogOrder.workItems?.find(
            (i) => i.itemKey === item.key,
          );
          let itemVersion = progress?.version ?? 0;
          const preparation = {
            credential: args.credential,
            unit: "matriz" as const,
            mode:
              item.sector === "cozinha"
                ? ("producao" as const)
                : ("atendimento" as const),
            sector: item.sector,
            orderId: source.catalogOrder._id,
            itemKey: item.key,
          };
          if (!progress || progress.state === "pending") {
            await advancePreparationItem(
              ctx,
              { ...preparation, action: "start", expectedVersion: itemVersion },
              actor,
            );
            itemVersion++;
          }
          await advancePreparationItem(
            ctx,
            {
              ...preparation,
              action: "complete",
              expectedVersion: itemVersion,
            },
            actor,
          );
        } else if (source.presencialOrder) {
          const id = ctx.db.normalizeId("itensPedido", item.key);
          if (!id) throw new ConvexError("conference_invalid");
          const physical = await ctx.db.get(id);
          if (!physical || physical.pedidoId !== source.presencialOrder._id)
            throw new ConvexError("conference_invalid");
          await completePresencialItem(
            ctx,
            {
              credential: args.credential,
              unit: args.unit,
              sector: item.sector,
              requestId: args.operationId,
              itemId: id,
              expectedVersion: physical.presencialWorkVersion!,
            },
            actor,
          );
        }
        note = `Preparo confirmado fisicamente: ${item.name}`;
      } else if (args.action === "check") {
        patch.confirmation = undefined;
        const item = source.items.find((i) => i.key === args.key);
        if (!item || !item.prepared || args.checked === undefined)
          throw new ConvexError("conference_item_not_ready");
        patch.checkedKeys = args.checked
          ? [...new Set([...row.checkedKeys, item.key])]
          : row.checkedKeys.filter((k) => k !== item.key);
        note = `${args.checked ? "Conferido" : "Conferência desmarcada"}: ${formatSaleQuantity(item.quantity, item.saleUnit)} ${item.name}`;
      }
    }
  }
  // Printing is an audit fact, never a physical or administrative transition.
  if (!printing) await ctx.db.patch(row._id, patch);
  await ctx.db.insert("orderConferenceEvents", {
    unit: args.unit,
    orderKey: row.orderKey,
    conferenceId: row._id,
    version,
    action: args.action,
    fact: recorded,
    note,
    fingerprint: printEventFingerprint ?? source.fingerprint,
  });
  await ctx.db.insert("orderConferenceOperations", {
    unit: args.unit,
    actorId: actor._id,
    operationId: args.operationId,
    fingerprint,
    version,
  });
  if (args.action === "release" && source.destination === "delivery") {
    await assignPeriodCourier(ctx, args.unit, args.order, recorded);
    await enqueueDeliveryPush(ctx, args.unit, args.order);
  }
  if (args.action === "service") {
    const financial = await ctx.db
      .query("orderFinancialRecords")
      .withIndex("by_order", (q) =>
        q.eq("unit", args.unit).eq("orderKey", row.orderKey),
      )
      .unique();
    if (financial && !financial.served) {
      const after = {
        ...financial,
        served: recorded,
        version: financial.version + 1,
        updatedAt: recorded.at,
      };
      await ctx.db.patch(financial._id, {
        served: recorded,
        version: after.version,
        updatedAt: recorded.at,
      });
      await ctx.db.insert("orderFinancialEvents", {
        unit: args.unit,
        orderKey: row.orderKey,
        actor: recorded.actor,
        action: "serve",
        version: after.version,
        at: recorded.at,
        before: JSON.stringify(financial),
        after: JSON.stringify(after),
        note: "Serviço confirmado após conferência",
      });
    }
    await syncFinancialCompletion(ctx, args.unit, args.order, recorded);
  }
  return printing
    ? {
        version,
        printDocument: productionPrintDocument(
          printing,
          args.expectedVersion,
          recorded,
        ),
      }
    : { version };
}
