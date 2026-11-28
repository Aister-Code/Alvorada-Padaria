import { attachReasonMedia, correctionReasonAudio } from "./reasonMedia";
import { invalidatePaperPreparation, paperRecord } from "./paperPreparationModel";
import {
  reasonAttachmentIds,
  hasOperationalReason,
  operationalReasonLabel,
} from "./reasonMediaContracts";
import { readServiceJourney } from "./serviceJourney";
import { currentReceipt } from "../catalog/requests";
import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole, isManagerRole } from "../auth/rolePermissions";
import {
  assignedStations,
  canWork,
  stationForItem,
} from "../production/stations";
import type { BasketOrder } from "./basketContracts";
import {
  registerReturnCorrections,
  correctionDestinationOptions,
} from "./conferenceCorrections";
import {
  productionStation,
  type ProductionStation,
} from "../production/contracts";
import { dispatchForOrder } from "./dispatchContracts";
import { financialRecord } from "./financeHelpers";
import {
  canSeparate,
  conferenceForOrder,
  conferenceKey,
  conferenceSource,
} from "./fulfillment";
import {
  sectorReturnMode,
  sectorReturnOrderRef,
  sectorReturnResult,
  sectorReturnTarget,
  sectorReturnTargetNames,
  type SectorReturnMode,
  type SectorReturnOrderRef,
  type SectorReturnTarget,
} from "./returnsContracts";

type Ctx = QueryCtx | MutationCtx;
type Scope = { credential: string; unit: string; mode: SectorReturnMode };
const scope = {
  credential: v.string(),
  unit: v.string(),
  mode: sectorReturnMode,
};

export async function snapshot(ctx: Ctx, unit: string, order: BasketOrder) {
  const catalogRequest =
    order.kind === "catalog" ? await ctx.db.get(order.requestId) : null;
  const catalogOrder = catalogRequest?.acceptedOrderId
    ? await ctx.db.get(catalogRequest.acceptedOrderId)
    : null;
  const presencialOrder =
    order.kind === "presencial" ? await ctx.db.get(order.pedidoId) : null;
  if (
    (order.kind === "catalog" &&
      (!catalogRequest || catalogRequest.unit !== unit || unit !== "matriz")) ||
    (order.kind === "presencial" &&
      (!presencialOrder || presencialOrder.unit !== unit)) ||
    (catalogRequest?.acceptedOrderId &&
      (!catalogOrder ||
        catalogOrder.unit !== unit ||
        catalogOrder.requestId !== catalogRequest._id))
  )
    throw new ConvexError("sector_return_unavailable");
  const items = presencialOrder
    ? await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", presencialOrder._id))
        .collect()
    : [];
  if (items.some((i) => i.unit !== unit))
    throw new ConvexError("sector_return_unavailable");
  const conference = await conferenceForOrder(ctx, unit, order);
  const dispatch = await dispatchForOrder(ctx, unit, order);
  const finance = await financialRecord(ctx, unit, order);
  const basket = await ctx.db
    .query("orderBasketControls")
    .withIndex("by_order", (q) =>
      q.eq("unit", unit).eq("orderKey", conferenceKey(order)),
    )
    .unique();
  const comanda = presencialOrder?.presencialComandaId
    ? await ctx.db.get(presencialOrder.presencialComandaId)
    : null;
  if (
    presencialOrder?.presencialComandaId &&
    (!comanda ||
      comanda.unit !== unit ||
      comanda.pedidoId !== presencialOrder._id)
  )
    throw new ConvexError("sector_return_unavailable");
  const legacySale = presencialOrder
    ? await ctx.db
        .query("vendas")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", presencialOrder._id))
        .first()
    : null;
  return {
    catalogRequest,
    catalogOrder,
    presencialOrder,
    items,
    conference,
    dispatch,
    finance,
    basket,
    comanda,
    legacySale,
  };
}
type Snapshot = Awaited<ReturnType<typeof snapshot>>;

export async function authorize(
  ctx: Ctx,
  args: Scope,
  input: SectorReturnOrderRef,
) {
  const session = await resolveOperatorSession(ctx, args.credential);
  if (!session) throw new ConvexError("client_unauthenticated");
  if (
    !args.unit ||
    args.unit === "*" ||
    (!session.units.includes(args.unit) && !session.units.includes("*"))
  )
    throw new ConvexError("client_forbidden");
  const actor = session.operator;
  const manager = isManagerRole(actor.role);
  const workRef = input.kind === "catalogWork";
  if (workRef && !["producao", "atendimento"].includes(args.mode))
    throw new ConvexError("client_forbidden");
  if (
    !manager &&
    ((args.mode === "atendimento" &&
      !hasOperationalRole(
        actor,
        workRef ? ["atendente", "caixa"] : ["atendente"],
        args.unit,
      )) ||
      (args.mode === "caixa" &&
        !hasOperationalRole(actor, ["caixa"], args.unit)) ||
      (args.mode === "delivery" &&
        !hasOperationalRole(actor, ["delivery"], args.unit)) ||
      (args.mode === "producao" &&
        !hasOperationalRole(
          actor,
          ["producao", "atendente", "caixa"],
          args.unit,
        )) ||
      (args.mode === "separacao" &&
        !(await canSeparate(ctx, actor, args.unit))))
  )
    throw new ConvexError("client_forbidden");
  let order: BasketOrder;
  if (input.kind === "catalogWork") {
    const row = await ctx.db.get(input.orderId);
    if (!row || row.unit !== args.unit || row.state !== "aceito")
      throw new ConvexError("sector_return_unavailable");
    order = { kind: "catalog", requestId: row.requestId };
  } else order = input;
  const data = await snapshot(ctx, args.unit, order);
  if (input.kind === "catalogWork" && data.catalogOrder?._id !== input.orderId)
    throw new ConvexError("sector_return_unavailable");
  if (
    !manager &&
    args.mode === "delivery" &&
    data.dispatch?.assignedTo !== actor._id
  )
    throw new ConvexError("client_forbidden");
  if (!manager && (args.mode === "producao" || workRef)) {
    const stations = await assignedStations(ctx, actor, args.unit);
    let visible = false;
    if (data.catalogOrder) {
      for (const route of data.catalogOrder.routes.filter(
        (r) =>
          r.sector === (args.mode === "producao" ? "cozinha" : "atendimento"),
      )) {
        const item = data.catalogOrder.receipt.bag.items.find(
          (i) => i.itemKey === route.itemKey,
        );
        if (
          item &&
          canWork(
            stations,
            await stationForItem(ctx, item.productId, route.station),
            false,
          )
        )
          visible = true;
      }
    } else {
      for (const item of data.items.filter(
        (i) =>
          i.statusEntidade === "ativo" &&
          i.presencialSentAt !== undefined &&
          i.presencialWorkSector === "cozinha",
      )) {
        if (
          canWork(
            stations,
            await stationForItem(
              ctx,
              item.produtoId,
              item.presencialWorkStation,
            ),
            false,
          )
        )
          visible = true;
      }
    }
    if (!visible) throw new ConvexError("client_forbidden");
  }
  return { actor, data, manager, order };
}

export async function returnSnapshotFingerprint(value: unknown) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(value)),
  );
  return Array.from(new Uint8Array(hash), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
function activeItems(data: Snapshot) {
  return data.items.filter(
    (i) => i.statusEntidade === "ativo" && i.presencialSentAt !== undefined,
  );
}
function stage(data: Snapshot) {
  if (
    data.dispatch?.delivered ||
    data.dispatch?.state === "delivered" ||
    data.presencialOrder?.status === "entregue"
  )
    return "Entregue";
  if (
    data.conference?.service ||
    data.finance?.served ||
    ["served", "picked_up"].includes(data.conference?.state ?? "")
  )
    return "Atendimento concluído";
  if (data.dispatch?.departed || data.dispatch?.state === "en_route")
    return "Em entrega";
  if (data.conference?.state === "released") return "Liberado";
  if (data.conference?.state === "claimed") return "Em conferência";
  if (data.catalogOrder || activeItems(data).length)
    return "Em preparo ou conferência";
  return "Recebido";
}
export async function currentReturnStage(
  ctx: Ctx,
  unit: string,
  order: BasketOrder,
) {
  const journey = await readServiceJourney(ctx, unit, order);
  if (!journey) return stage(await snapshot(ctx, unit, order));
  return (
    {
      received: "Recebidos",
      draft: "Rascunho",
      open: "Aberto",
      preparing: "Em preparo",
      ready: "Prontos",
      delivery: "Entrega",
      delivered: "Entregue",
      served: "Servido",
      completed: "Concluídos",
      cancelled: "Cancelado",
    } as const
  )[journey.stage];
}
function completedReturnItems(data: Snapshot, target: SectorReturnTarget) {
  return data.catalogOrder
    ? data.catalogOrder.routes
        .filter(
          (route) =>
            route.sector === target &&
            data.catalogOrder!.workItems?.some(
              (item) =>
                item.itemKey === route.itemKey && item.state === "complete",
            ),
        )
        .map((route) => ({ key: route.itemKey, name: route.name }))
    : activeItems(data)
        .filter(
          (item) =>
            item.presencialWorkSector === target &&
            item.statusProducao === "pronto",
        )
        .map((item) => ({ key: item._id, name: item.nomeProdutoSnapshot }));
}
function itemInProgress(data: Snapshot, key: string) {
  if (
    data.conference?.released ||
    ["released", "served", "picked_up"].includes(data.conference?.state ?? "")
  )
    return false;
  return data.catalogOrder
    ? data.catalogOrder.preparationReadyAt === undefined &&
        data.catalogOrder.workItems?.some(
          (item) => item.itemKey === key && item.state === "in_progress",
        ) === true
    : data.presencialOrder?.status === "em_producao" &&
        activeItems(data).some(
          (item) =>
            item._id === key &&
            item.statusProducao === "em_producao" &&
            !item.presencialPreparationWaiting,
        );
}
export function allowedTargets(data: Snapshot, assigningCorrection = false, preservePayment = false) {
  const blocked = (
    blockedCode: string,
    nextFlow: "changes" | "issue" | null,
  ) => ({
    targets: [] as Array<{ value: SectorReturnTarget; label: string }>,
    blockedCode,
    nextFlow,
  });
  if (
    data.catalogRequest?.cancelled ||
    data.catalogOrder?.cancelled ||
    data.presencialOrder?.adjustmentCancelled ||
    ["pago", "cancelado"].includes(data.presencialOrder?.status ?? "") ||
    data.presencialOrder?.statusEntidade === "cancelado"
  )
    return blocked("order_closed", "changes");
  if (
    data.dispatch?.departed ||
    data.dispatch?.delivered ||
    ["en_route", "delivered"].includes(data.dispatch?.state ?? "") ||
    data.presencialOrder?.status === "entregue"
  )
    return blocked("delivery_recorded", "issue");
  if (
    data.conference?.service ||
    data.finance?.served ||
    ["served", "picked_up"].includes(data.conference?.state ?? "") ||
    data.comanda?.released
  )
    return blocked("service_recorded", "issue");
  if (!preservePayment && (
    data.finance?.receipt ||
    data.finance?.saleId ||
    data.finance?.fund ||
    data.finance?.presented ||
    data.finance?.checked ||
    data.finance?.finalized ||
    data.finance?.supplements?.length ||
    data.finance?.refunds?.length ||
    data.finance?.additionalFunds?.length ||
    data.legacySale
  ))
    return blocked("financial_recorded", "changes");
  if (!data.catalogOrder && !activeItems(data).length)
    return blocked("work_not_started", null);
  if (data.catalogRequest && data.catalogRequest.attendanceState !== "aceito")
    return blocked("work_not_started", null);
  if (assigningCorrection)
    return {
      targets: (["separacao", "cozinha", "atendimento"] as const).map(
        (value) => ({ value, label: sectorReturnTargetNames[value] }),
      ),
      blockedCode: null,
      nextFlow: null,
    };
  const completed = data.catalogOrder
    ? data.catalogOrder.routes
        .filter(
          (r) =>
            data.catalogOrder?.workItems?.find((i) => i.itemKey === r.itemKey)
              ?.state === "complete",
        )
        .map((r) => r.sector)
    : activeItems(data)
        .filter((i) => i.statusProducao === "pronto")
        .map((i) => i.presencialWorkSector);
  const targets: Array<{ value: SectorReturnTarget; label: string }> = [];
  for (const value of ["cozinha", "atendimento"] as const) {
    if (completed.includes(value))
      targets.push({ value, label: sectorReturnTargetNames[value] });
  }
  if (data.conference?.state === "released")
    targets.push({
      value: "separacao",
      label: sectorReturnTargetNames.separacao,
    });
  return {
    targets,
    blockedCode: targets.length ? null : "no_previous_work",
    nextFlow: null,
  };
}

/** One policy for return availability, writes and their private evidence uploads. */
export function returnPolicy(data: Snapshot) {
  const original = allowedTargets(data, true);
  const isDelivery = data.catalogRequest
    ? currentReceipt(data.catalogRequest).delivery.fulfillment === "delivery"
    : data.presencialOrder?.modalidadeAtendimento === "delivery";
  const preparationOnly = isDelivery && !data.finance?.finalized &&
    original.blockedCode === "financial_recorded";
  return {
    ...(preparationOnly ? allowedTargets(data, false, true) : original),
    preparationOnly,
    isDelivery,
  };
}

export const availability = query({
  args: { ...scope, order: sectorReturnOrderRef },
  handler: async (ctx, args) => {
    const { data, manager, order } = await authorize(ctx, args, args.order);
    const result = returnPolicy(data);
    const { preparationOnly, isDelivery } = result;
    const source = result.targets.length
      ? await conferenceSource(ctx, args.unit, order)
      : null;
    const stage = await currentReturnStage(ctx, args.unit, order);
    const physicalTargets = allowedTargets(data, false, preparationOnly).targets;
    const returnStages: Array<{ value: "preparing" | "ready"; label: string; suggested: boolean }> = [];
    if (manager && isDelivery) {
      if (physicalTargets.some(t => t.value === "cozinha" || t.value === "atendimento"))
        returnStages.push({ value: "preparing", label: "Em preparo", suggested: stage === "Prontos" });
      if (physicalTargets.some(t => t.value === "separacao"))
        returnStages.push({ value: "ready", label: "Prontos", suggested: stage === "Entrega" || stage === "Liberado" });
      returnStages.sort((a, b) => Number(b.suggested) - Number(a.suggested));
    }
    const targets = await Promise.all(
      result.targets.map(async (target) => {
        const completed = completedReturnItems(data, target.value);
        const options = await correctionDestinationOptions(
          ctx,
          source!,
          completed.length ? completed.map((item) => item.key) : undefined,
        );
        return options.find((option) => option.value === target.value)!;
      }),
    );
    return {
      ...result,
      preparationOnly,
      isDelivery,
      canManageReturns: manager,
      returnStages,
      targets,
      returnTargets: allowedTargets(data).targets,
      items:
        manager && source
          ? await Promise.all(
              source.items.filter(item => !preparationOnly || (item.prepared && completedReturnItems(data, item.sector).some(row => row.key === item.key))).map(async (item) => ({
                key: item.key,
                name: item.name,
                sector: item.sector,
                canReturn:
                  completedReturnItems(data, item.sector).some(
                    (row) => row.key === item.key,
                  ) || itemInProgress(data, item.key),
                returnTargets: [
                  ...(completedReturnItems(data, item.sector).some(
                    (row) => row.key === item.key,
                  ) || itemInProgress(data, item.key)
                    ? [
                        {
                          value: item.sector,
                          label: sectorReturnTargetNames[item.sector],
                        },
                      ]
                    : []),
                  ...physicalTargets.filter(
                    (target) => target.value === "separacao",
                  ),
                ],
                targets: (await correctionDestinationOptions(ctx, source, [
                  item.key,
                ])).filter(target => !preparationOnly || target.value === item.sector ||
                  (target.value === "separacao" && physicalTargets.some(t => t.value === "separacao"))),
              })),
            )
          : [],
      canApply: manager && result.targets.length > 0,
      commercialOrder: manager ? order : null,
      fingerprint: await returnSnapshotFingerprint(data),
      stage,
    };
  },
});

async function reopenConference(
  ctx: MutationCtx,
  args: Scope,
  order: BasketOrder,
  data: Snapshot,
  actor: Doc<"operators">,
  reason: string,
  retainReadyOwner = false,
) {
  if (!data.conference) return;
  const source = await conferenceSource(ctx, args.unit, order);
  const fact = {
    actor: { operatorId: actor._id, name: actor.name, role: actor.role },
    at: Date.now(),
  };
  const version = data.conference.version + 1;
  await ctx.db.patch(data.conference._id, {
    state: "pending",
    ...(retainReadyOwner ? {} : { owner: undefined }),
    checkedKeys: [],
    confirmation: undefined,
    corrections: data.conference.corrections?.map((issue) =>
      issue.verified ? issue : { ...issue, corrected: undefined },
    ),
    released: undefined,
    fingerprint: source.fingerprint,
    impediment: reason,
    version,
    updatedAt: fact.at,
  });
  await ctx.db.insert("orderConferenceEvents", {
    unit: args.unit,
    orderKey: data.conference.orderKey,
    conferenceId: data.conference._id,
    version,
    action: "returned",
    fact,
    note: reason,
    fingerprint: source.fingerprint,
  });
}

export const apply = mutation({
  args: {
    ...scope,
    order: sectorReturnOrderRef,
    target: sectorReturnTarget,
    station: v.optional(productionStation),
    itemKey: v.optional(v.string()),
    requiresReturn: v.optional(v.boolean()),
    returnTarget: v.optional(sectorReturnTarget),
    returnStage: v.optional(v.union(v.literal("preparing"), v.literal("ready"))),
    attachmentIds: reasonAttachmentIds,
    reason: v.string(),
    expectedFingerprint: v.string(),
    operationId: v.string(),
  },
  returns: sectorReturnResult,
  handler: (ctx, args) => applySectorReturn(ctx, args, true),
});

export async function applySectorReturn(
  ctx: MutationCtx,
  args: Scope & {
    order: SectorReturnOrderRef;
    target: SectorReturnTarget;
    station?: ProductionStation;
    itemKey?: string;
    requiresReturn?: boolean;
    returnTarget?: SectorReturnTarget;
    returnStage?: "preparing" | "ready";
    attachmentIds?: Id<"operationalReasonAttachments">[];
    reason: string;
    expectedFingerprint: string;
    operationId: string;
  },
  integrateCorrections = false,
  correctionId?: string,
) {
  const { actor, data, manager, order } = await authorize(
    ctx,
    args,
    args.order,
  );
  if (!manager) throw new ConvexError("client_forbidden");
  const sourceStage = await currentReturnStage(ctx, args.unit, order);
  const reason = args.reason.trim();
  if (
    !/^[a-f0-9]{64}$/.test(args.operationId) ||
    !/^[a-f0-9]{64}$/.test(args.expectedFingerprint)
  )
    throw new ConvexError("sector_return_invalid");
  const operationFingerprint = await returnSnapshotFingerprint({
    order,
    target: args.target,
    reason,
    expectedFingerprint: args.expectedFingerprint,
    ...(args.returnTarget !== undefined
      ? { returnTarget: args.returnTarget }
      : {}),
    ...(args.returnStage !== undefined ? { returnStage: args.returnStage } : {}),
    ...(args.attachmentIds?.length
      ? { attachmentIds: args.attachmentIds }
      : {}),
    ...(args.station !== undefined ? { station: args.station } : {}),
    ...(args.itemKey !== undefined ? { itemKey: args.itemKey } : {}),
    ...(args.requiresReturn !== undefined
      ? { requiresReturn: args.requiresReturn }
      : {}),
  });
  const previous = await ctx.db
    .query("orderSectorReturnOperations")
    .withIndex("by_operation", (q) =>
      q
        .eq("unit", args.unit)
        .eq("actorId", actor._id)
        .eq("operationId", args.operationId),
    )
    .unique();
  if (previous) {
    if (previous.fingerprint !== operationFingerprint)
      throw new ConvexError("sector_return_conflict");
    return previous.result;
  }
  if ((await returnSnapshotFingerprint(data)) !== args.expectedFingerprint)
    throw new ConvexError("sector_return_conflict");
  const policy = integrateCorrections
    ? returnPolicy(data)
    : { ...allowedTargets(data), preparationOnly: false };
  const readyCorrection = correctionId && data.conference?.corrections?.find(
    (issue) => issue.id === correctionId && issue.readyProblem && issue.itemKey === args.itemKey,
  );
  const source = (integrateCorrections || readyCorrection) && policy.targets.length
    ? await conferenceSource(ctx, args.unit, order)
    : null;
  const preparationOnly = policy.preparationOnly;
  if (
    !policy.targets.some(
      (t) => t.value === args.target,
    )
  )
    throw new ConvexError("sector_return_unavailable");
  const selectedItem = args.itemKey
    ? source?.items.find((item) => item.key === args.itemKey)
    : undefined;
  const retainReadyChecks = Boolean(readyCorrection && selectedItem && source?.destination === "delivery");
  if ((args.itemKey || args.returnTarget !== undefined) && !selectedItem)
    throw new ConvexError("sector_return_unavailable");
  const workingTarget =
    args.returnTarget ?? selectedItem?.sector ?? args.target;
  if (
    selectedItem &&
    workingTarget !== selectedItem.sector &&
    workingTarget !== "separacao"
  )
    throw new ConvexError("sector_return_unavailable");
  const canReturn =
    workingTarget === "separacao"
      ? allowedTargets(data, false, preparationOnly).targets.some(
          (target) => target.value === "separacao",
        )
      : selectedItem
        ? completedReturnItems(data, workingTarget).some(
            (item) => item.key === selectedItem.key,
          ) || itemInProgress(data, selectedItem.key)
        : allowedTargets(data).targets.some(
            (target) => target.value === workingTarget,
          );
  const physicalReturn =
    args.requiresReturn ??
    (canReturn && (!selectedItem || args.target === selectedItem.sector));
  if (
    (!physicalReturn && args.returnTarget !== undefined) ||
    (physicalReturn && !canReturn) ||
    (preparationOnly && (!selectedItem?.prepared || !physicalReturn ||
      !((args.target === selectedItem.sector && workingTarget === selectedItem.sector) ||
        (args.returnStage === "ready" && args.target === "separacao" && workingTarget === "separacao")))) ||
    (args.returnStage !== undefined && (!selectedItem || !physicalReturn || source?.destination !== "delivery" ||
      (args.returnStage === "ready"
        ? args.target !== "separacao" || workingTarget !== "separacao"
        : args.target !== selectedItem.sector || workingTarget !== selectedItem.sector)))
  )
    throw new ConvexError("sector_return_unavailable");
  const hasAudio = integrateCorrections
    ? await attachReasonMedia(ctx, {
        ids: args.attachmentIds,
        unit: args.unit,
        order,
        actor,
        purpose: "return",
      })
    : correctionId
      ? await correctionReasonAudio(ctx, {
          unit: args.unit,
          order,
          correctionId,
          reason,
          ids: args.attachmentIds,
        })
      : false;
  if (!hasOperationalReason(reason, hasAudio))
    throw new ConvexError("sector_return_reason_required");
  if (data.catalogOrder && physicalReturn) {
    const catalogOrder = data.catalogOrder;
    const keys = new Set(
      catalogOrder.routes
        .filter(
          (r) =>
            r.sector === workingTarget &&
            (!selectedItem || r.itemKey === selectedItem.key),
        )
        .map((r) => r.itemKey),
    );
    const workItems = catalogOrder.workItems?.map((item) =>
      workingTarget !== "separacao" &&
      keys.has(item.itemKey) &&
      (item.state === "complete" ||
        (selectedItem?.key === item.itemKey && item.state === "in_progress"))
        ? {
            ...item,
            state: "pending" as const,
            version: item.version + 1,
            startedAt: undefined,
            startedBy: undefined,
            completedAt: undefined,
            completedBy: undefined,
          }
        : item,
    );
    await ctx.db.patch(catalogOrder._id, {
      version: catalogOrder.version + 1,
      ...(workingTarget !== "separacao"
        ? {
            workItems,
            workVersion: (catalogOrder.workVersion ?? 0) + 1,
            preparationReadyAt: undefined,
            kitchenActive: catalogOrder.routes.some(
              (r) =>
                r.sector === "cozinha" &&
                workItems?.find((i) => i.itemKey === r.itemKey)?.state !==
                  "complete",
            ),
            separationActive: catalogOrder.routes.some(
              (r) =>
                r.sector === "atendimento" &&
                workItems?.find((i) => i.itemKey === r.itemKey)?.state !==
                  "complete",
            ),
          }
        : {}),
    });
  } else if (
    data.presencialOrder &&
    physicalReturn &&
    workingTarget !== "separacao"
  ) {
    for (const item of activeItems(data).filter(
      (i) =>
        i.presencialWorkSector === workingTarget &&
        (i.statusProducao === "pronto" ||
          (selectedItem?.key === i._id && itemInProgress(data, i._id))) &&
        (!selectedItem || i._id === selectedItem.key),
    )) {
      await ctx.db.patch(item._id, {
        statusProducao: "em_producao",
        presencialWorkVersion: (item.presencialWorkVersion ?? 0) + 1,
        presencialCompletedAt: undefined,
        presencialCompletedBy: undefined,
        ...(item.statusProducao === "em_producao"
          ? { presencialPreparationWaiting: true }
          : {}),
      });
    }
    await ctx.db.patch(data.presencialOrder._id, { status: "em_producao" });
  }
  if (physicalReturn && workingTarget !== "separacao")
    await invalidatePaperPreparation(
      ctx,
      args.unit,
      order,
      selectedItem ? [selectedItem.key] : undefined,
      retainReadyChecks,
    );
  if (args.returnStage === "ready") {
    const paper = await paperRecord(ctx, args.unit, order);
    if (paper) await ctx.db.patch(paper._id, {
      handoffChecked: [], receiver: undefined, version: paper.version + 1,
    });
  }
  await reopenConference(
    ctx,
    args,
    order,
    data,
    actor,
    operationalReasonLabel(reason),
    retainReadyChecks,
  );
  const orderKey = conferenceKey(order);
  const lastEvent = await ctx.db
    .query("orderSectorReturnEvents")
    .withIndex("by_order", (q) =>
      q.eq("unit", args.unit).eq("orderKey", orderKey),
    )
    .order("desc")
    .first();
  const version = (lastEvent?.version ?? 0) + 1;
  const fact = {
    actor: { operatorId: actor._id, name: actor.name, role: actor.role },
    at: Date.now(),
  };
  const id = await ctx.db.insert("orderSectorReturnEvents", {
    unit: args.unit,
    order,
    orderKey,
    version,
    target: args.target,
    sourceStage,
    ...(args.returnTarget ? { returnTarget: args.returnTarget } : {}),
    ...(args.attachmentIds?.length
      ? { attachmentIds: args.attachmentIds }
      : {}),
    reason,
    fact,
    before: JSON.stringify(data),
    after: JSON.stringify(await snapshot(ctx, args.unit, order)),
  });
  if (integrateCorrections) {
    const completed = completedReturnItems(data, args.target);
    const items = selectedItem
      ? [selectedItem]
      : completed.length
        ? completed
        : source!.items;
    if (!items.length) throw new ConvexError("sector_return_unavailable");
    await registerReturnCorrections(ctx, {
      unit: args.unit,
      order,
      actor,
      returnId: id,
      target: args.target,
      reason,
      attachmentIds: args.attachmentIds,
      items,
      station: args.station,
      requiresReturn: physicalReturn && workingTarget !== "separacao",
    });
    await ctx.db.patch(id, {
      after: JSON.stringify(await snapshot(ctx, args.unit, order)),
    });
  }
  if (data.presencialOrder) {
    await ctx.db.insert("eventosPedido", {
      unit: args.unit,
      pedidoId: data.presencialOrder._id,
      tipo: "pedido_retornado_setor",
      categoria: "operacional",
      operadorId: actor._id,
      operadorNomeSnapshot: actor.name,
      timestamp: new Date(fact.at).toISOString(),
      payload: JSON.stringify({
        target: args.target,
        reason,
        returnId: id,
        version,
      }),
    });
  }
  const result = { id, version, target: args.target };
  await ctx.db.insert("orderSectorReturnOperations", {
    unit: args.unit,
    actorId: actor._id,
    operationId: args.operationId,
    fingerprint: operationFingerprint,
    result,
  });
  return result;
}

export const history = query({
  args: {
    ...scope,
    order: sectorReturnOrderRef,
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const { order } = await authorize(ctx, args, args.order);
    if (
      !Number.isSafeInteger(args.paginationOpts.numItems) ||
      args.paginationOpts.numItems < 1 ||
      args.paginationOpts.numItems > 100
    )
      throw new ConvexError("sector_return_invalid");
    const result = await ctx.db
      .query("orderSectorReturnEvents")
      .withIndex("by_order", (q) =>
        q.eq("unit", args.unit).eq("orderKey", conferenceKey(order)),
      )
      .order("desc")
      .paginate(args.paginationOpts);
    return {
      ...result,
      page: result.page.map((event) => ({
        id: event._id,
        version: event.version,
        target: event.target,
        label: event.preparationItem
          ? `${event.preparationItem.name} · Aguardando preparo`
          : sectorReturnTargetNames[event.target],
        sourceStage: event.sourceStage,
        reason: event.reason,
        attachmentIds: event.attachmentIds ?? [],
        returnLabel: event.returnTarget
          ? sectorReturnTargetNames[event.returnTarget]
          : null,
        fact: event.fact,
      })),
    };
  },
});
