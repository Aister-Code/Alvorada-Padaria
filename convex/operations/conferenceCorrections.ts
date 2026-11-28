import { attachReasonMedia } from "./reasonMedia";
import {
  hasOperationalReason,
  operationalReasonLabel,
} from "./reasonMediaContracts";
import { ConvexError } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { hasOperationalRole, isManagerRole } from "../auth/rolePermissions";
import { contextualPermission, consumeContextualPermission } from "./contextualAccess";
import { assignedStations, stationForItem } from "../production/stations";
import {
  stationNames,
  stationSector,
  type ProductionStation,
} from "../production/contracts";
import {
  conferenceSource,
  conferenceForOrder,
  canSeparate,
  enqueueConference,
} from "./fulfillment";
import { isConferenceRecipient } from "./fulfillmentContracts";
import {
  activeCorrections,
  correctionReady,
  readyDeliveryBag,
  type ConferenceCorrection,
} from "./conferenceCorrectionContracts";
import {
  allowedTargets,
  applySectorReturn,
  returnSnapshotFingerprint,
  snapshot,
} from "./returns";
import {
  sectorReturnTargetNames,
  type SectorReturnTarget,
} from "./returnsContracts";
import type { BasketOrder } from "./basketContracts";
import { authorizeDispatch, ownsDispatch } from "./dispatchAccess";
import { dispatchForOrder } from "./dispatchContracts";
import { correctionTaskRecipients } from "./correctionRouting";
import { isCounterOrTable } from "./operationalOrderPolicy";
type Ctx = QueryCtx | MutationCtx;
type Source = Awaited<ReturnType<typeof conferenceSource>>;

async function itemStation(ctx: Ctx, source: Source, key: string) {
  let station: ProductionStation | null = null;
  if (source.catalogOrder) {
    const route = source.catalogOrder.routes.find((r) => r.itemKey === key);
    const original = source.catalogOrder.receipt.bag.items.find(
      (i) => i.itemKey === key,
    );
    if (original)
      station = await stationForItem(ctx, original.productId, route?.station);
  } else {
    const id = ctx.db.normalizeId("itensPedido", key),
      original = id ? await ctx.db.get(id) : null;
    if (original && original.pedidoId === source.presencialOrder?._id)
      station = await stationForItem(
        ctx,
        original.produtoId,
        original.presencialWorkStation,
      );
  }
  return station;
}
async function itemRouting(ctx: Ctx, source: Source, key: string) {
  const item = source.items.find((i) => i.key === key);
  return item ? { item, station: await itemStation(ctx, source, key) } : null;
}

export async function correctionDestinationOptions(
  ctx: Ctx,
  source: Source,
  keys = source.items.map((item) => item.key),
) {
  const stations = await Promise.all(
    keys.map((key) => itemStation(ctx, source, key)),
  );
  return (["separacao", "cozinha", "atendimento"] as const).map((value) => ({
    value,
    label: sectorReturnTargetNames[value],
    requiresStation:
      value === "cozinha" &&
      stations.some(
        (station) => !station || stationSector(station) !== "cozinha",
      ),
  }));
}

async function correctionStation(
  ctx: Ctx,
  source: Source,
  key: string,
  target: SectorReturnTarget,
  selected?: ProductionStation,
) {
  if (target === "separacao") {
    if (selected && selected !== "separacao")
      throw new ConvexError("conference_invalid");
    return undefined;
  }
  if (target === "atendimento") {
    if (selected && stationSector(selected) !== "atendimento")
      throw new ConvexError("conference_invalid");
    const current = selected ?? (await itemStation(ctx, source, key));
    return current && stationSector(current) === "atendimento"
      ? current
      : ("separacao" as const);
  }
  const station = selected ?? (await itemStation(ctx, source, key));
  if (!station || stationSector(station) !== target)
    throw new ConvexError("conference_invalid");
  return station;
}

/** A completed managerial return opens the existing correction cycle atomically. */
export async function registerReturnCorrections(
  ctx: MutationCtx,
  args: {
    unit: string;
    order: BasketOrder;
    actor: Doc<"operators">;
    returnId: Id<"orderSectorReturnEvents">;
    target: SectorReturnTarget;
    reason: string;
    attachmentIds?: Id<"operationalReasonAttachments">[];
    items: Array<{ key: string; name: string }>;
    station?: ProductionStation;
    requiresReturn?: boolean;
  },
) {
  if (!args.items.length) return;
  let source = await conferenceSource(ctx, args.unit, args.order);
  if (!source.required) {
    if (source.catalogOrder) {
      await ctx.db.patch(source.catalogOrder._id, { conferenceRequired: true });
    } else if (source.presencialOrder) {
      await ctx.db.patch(source.presencialOrder._id, {
        conferenceRequired: true,
      });
    }
    source = await conferenceSource(ctx, args.unit, args.order);
  }
  await enqueueConference(ctx, args.unit, args.order, args.actor);
  const row = (await conferenceForOrder(ctx, args.unit, args.order))!;
  const recorded = {
    actor: {
      operatorId: args.actor._id,
      name: args.actor.name,
      role: args.actor.role,
    },
    at: Date.now(),
  };
  const corrections = (row.corrections ?? []).map((issue) =>
    issue.verified ? issue : { ...issue, corrected: undefined },
  );
  for (const item of args.items) {
    const index = corrections.findIndex(
      (issue) =>
        !issue.verified &&
        issue.itemKey === item.key &&
        issue.target === args.target,
    );
    const station = await correctionStation(
      ctx,
      source,
      item.key,
      args.target,
      args.station,
    );
    const requiresReturn = args.requiresReturn ?? args.target !== "separacao";
    const previous = index >= 0 ? corrections[index] : undefined;
    const issue: ConferenceCorrection = {
      ...previous,
      id: previous?.id ?? `${args.returnId}:${item.key}`,
      itemKey: item.key,
      itemName: item.name,
      target: args.target,
      station: station ?? undefined,
      reason: args.reason,
      ...(args.attachmentIds?.length
        ? {
            attachmentIds: [
              ...new Set([
                ...(previous?.attachmentIds ?? []),
                ...args.attachmentIds,
              ]),
            ],
          }
        : {}),
      reported: previous?.reported ?? recorded,
      requiresReturn,
      authorized: requiresReturn
        ? { fact: recorded, returnId: args.returnId }
        : undefined,
      corrected: undefined,
    };
    if (index >= 0) corrections[index] = issue;
    else corrections.push(issue);
  }
  const version = row.version + 1;
  await ctx.db.patch(row._id, {
    corrections,
    state: "pending",
    checkedKeys: [],
    owner: undefined,
    confirmation: undefined,
    released: undefined,
    service: undefined,
    courierReview: undefined,
    problemRoutingRequired: false,
    fingerprint: source.fingerprint,
    impediment: operationalReasonLabel(args.reason),
    version,
    updatedAt: recorded.at,
  });
  await ctx.db.insert("orderConferenceEvents", {
    unit: args.unit,
    orderKey: row.orderKey,
    conferenceId: row._id,
    version,
    action: "correction_reported",
    fact: recorded,
    note: `Retorno encaminhado para correção · ${sectorReturnTargetNames[args.target]} · ${operationalReasonLabel(args.reason)}`,
    fingerprint: source.fingerprint,
  });
}
export async function canCorrectIssue(
  ctx: Ctx,
  actor: Doc<"operators">,
  unit: string,
  source: Source,
  issue: ConferenceCorrection,
) {
  if (isManagerRole(actor.role)) return true;
  if (issue.recipient && issue.recipient.operatorId !== actor._id) return false;
  const stations = await assignedStations(ctx, actor, unit);
  if (issue.target === "separacao") return stations.includes("separacao");
  const routing = await itemRouting(ctx, source, issue.itemKey);
  if (
    !routing ||
    !issue.station ||
    stationSector(issue.station) !== issue.target ||
    !stations.includes(issue.station)
  )
    return false;
  const roles =
    unit === "matriz" || source.catalogOrder
      ? issue.target === "cozinha"
        ? ["producao", "gerente", "atendente", "caixa"]
        : ["atendente", "gerente", "caixa"]
      : issue.target === "cozinha"
        ? ["gerente", "producao"]
        : ["gerente", "atendente"];
  return hasOperationalRole(actor, roles, unit);
}
export async function correctionView(
  ctx: Ctx,
  row: Doc<"orderConferences">,
  actor: Doc<"operators">,
  source: Source,
) {
  const local =
    !!source.presencialOrder && isCounterOrTable(source.presencialOrder);
  const active = activeCorrections(row).map((issue) => ({
      ...issue,
      requiresReturn: issue.requiresReturn && !local,
    })),
    manager = isManagerRole(actor.role);
  let returnOptions: null | {
    targets: { value: SectorReturnTarget; label: string }[];
    fingerprint: string;
    blockedCode: string | null;
  } = null;
  if (manager && active.some((i) => i.requiresReturn && !i.authorized)) {
    const data = await snapshot(ctx, row.unit, row.order);
    returnOptions = {
      ...allowedTargets(data),
      fingerprint: await returnSnapshotFingerprint(data),
    };
  }
  const corrections = await Promise.all(
    active.map(async (issue) => {
      const ready = correctionReady(issue, source.fingerprint);
      const item = source.items.find((i) => i.key === issue.itemKey);
      const bag = Boolean(issue.readyProblem && issue.itemKey === readyDeliveryBag);
      const returnTarget = item?.sector;
      const station =
        issue.target === "separacao" ? "separacao" : issue.station;
      const canCorrect = await canCorrectIssue(ctx, actor, row.unit, source, issue);
      const delegated = !canCorrect && Boolean(await contextualPermission(
        ctx, { unit: row.unit, order: row.order, action: "verify_correction", subject: issue.id },
        actor._id, row.version,
      ));
      return {
        ...issue,
        ready,
        label:
          issue.target === "separacao"
            ? "Separação/embalo"
            : `${sectorReturnTargetNames[issue.target]}${station ? " · " + stationNames[station] : ""}`,
        canCorrect:
          !source.cancelled &&
          !ready &&
          (!issue.requiresReturn || !!issue.authorized || (manager && !item)) &&
          (!!item?.prepared || bag || (local && !!item) || (manager && !item)) &&
          (canCorrect || delegated),
        canAuthorize:
          !source.cancelled &&
          manager &&
          issue.requiresReturn &&
          !!item &&
          !issue.authorized &&
          !!returnOptions?.targets.some((t) => t.value === returnTarget),
        returnFingerprint: returnOptions?.fingerprint ?? "",
        returnLabel: returnTarget
          ? sectorReturnTargetNames[returnTarget]
          : null,
        blockedReturn:
          manager &&
          issue.requiresReturn &&
          !!item &&
          !issue.authorized &&
          !returnOptions?.targets.some((t) => t.value === returnTarget)
            ? (returnOptions?.blockedCode ?? "no_previous_work")
            : null,
        status: ready
          ? "Aguardando nova conferência"
          : bag
            ? "A corrigir"
          : !item
            ? "Item alterado · avaliação da gerência"
            : issue.requiresReturn && !issue.authorized
              ? "Aguardando autorização da gerência"
              : !item?.prepared
                ? "Aguardando preparo"
                : "A corrigir",
        visible: canCorrect || delegated,
      };
    }),
  );
  const problemItems = await correctionProblemItems(ctx, source);
  return {
    corrections,
    problemItems,
    needsReconference: active.length > 0,
    correctionsPending:
      !!row.problemRoutingRequired || corrections.some((issue) => Boolean(issue.readyProblem) || !issue.ready),
  };
}
export async function correctionProblemItems(ctx: Ctx, source: Source) {
  const unit = source.catalogOrder?.unit ?? source.presencialOrder!.unit;
  const order: BasketOrder = source.catalogOrder
    ? { kind: "catalog", requestId: source.catalogOrder.requestId }
    : { kind: "presencial", pedidoId: source.presencialOrder!._id };
  const conference = await conferenceForOrder(ctx, unit, order);
  return Promise.all(
    source.items.map(async (item) => {
      const routing = await itemRouting(ctx, source, item.key);
      return {
        key: item.key,
        name: item.name,
        sector: item.sector,
        station: routing?.station ?? null,
        label: `${sectorReturnTargetNames[item.sector]}${routing?.station ? " · " + stationNames[routing.station] : ""}`,
        targets: await correctionDestinationOptions(ctx, source, [item.key]),
        recipientOptions: (
          await Promise.all(
            (["separacao", "cozinha", "atendimento"] as const).map((target) =>
              correctionTaskRecipients(
                ctx,
                source,
                conference,
                item.key,
                target,
                target === "separacao" ? null : (routing?.station ?? null),
              ),
            ),
          )
        ).flat(),
      };
    }),
  );
}
export type CorrectionCommand = {
  credential: string;
  unit: string;
  order: BasketOrder;
  action: "report" | "authorize" | "correct" | "return";
  expectedVersion: number;
  expectedFingerprint: string;
  operationId: string;
  itemKey?: string;
  target?: SectorReturnTarget;
  note?: string;
  requiresReturn?: boolean;
  correctionId?: string;
  returnFingerprint?: string;
  station?: ProductionStation;
  attachmentIds?: Id<"operationalReasonAttachments">[];
  recipientId?: Id<"operators">;
  routingVersion?: 1;
};
export async function changeCorrection(
  ctx: MutationCtx,
  args: CorrectionCommand,
  actor: Doc<"operators">,
  context?: {
    dispatchRefusal?: true;
    readyDeliveryReview?: true;
    readyProblem?: ConferenceCorrection["readyProblem"];
  },
) {
  const row = await conferenceForOrder(ctx, args.unit, args.order);
  if (!row) throw new ConvexError("conference_unavailable");
  const source = await conferenceSource(ctx, args.unit, args.order);
  if (
    source.cancelled ||
    !/^[a-f0-9]{64}$/.test(args.operationId) ||
    !Number.isSafeInteger(args.expectedVersion)
  )
    throw new ConvexError("conference_invalid");
  const issue = row.corrections?.find(
    (i) => i.id === args.correctionId && !i.verified,
  );
  const manager = isManagerRole(actor.role);
  if (args.action === "return" && !context?.readyDeliveryReview)
    throw new ConvexError("client_forbidden");
  const reviewing = args.action === "correct" || args.action === "return";
  const readyReviewer = Boolean(context?.readyDeliveryReview && issue?.readyProblem &&
    await canSeparate(ctx, actor, args.unit) && isConferenceRecipient(row, actor));
  const basicCorrection = reviewing && issue &&
    (readyReviewer || await canCorrectIssue(ctx, actor, args.unit, source, issue));
  const permission = reviewing && issue && !basicCorrection
    ? await contextualPermission(ctx, {
        unit: args.unit, order: args.order, action: "verify_correction", subject: issue.id,
      }, actor._id, row.version)
    : null;
  if (context?.dispatchRefusal) {
    const dispatcher = await authorizeDispatch(ctx, {
      ...args,
      mode: "delivery",
    });
    const dispatch = await dispatchForOrder(ctx, args.unit, args.order);
    ownsDispatch(dispatcher, dispatch, "delivery");
    if (
      dispatcher._id !== actor._id ||
      args.action !== "report" ||
      !dispatch ||
      dispatch.state !== "assigned" ||
      dispatch.issue ||
      row.state !== "released"
    )
      throw new ConvexError("client_forbidden");
  }
  if (
    args.action === "report"
      ? !context?.dispatchRefusal &&
        (!(await canSeparate(ctx, actor, args.unit)) ||
          !isConferenceRecipient(row, actor))
      : args.action === "authorize"
        ? !manager
        : !issue || (!basicCorrection && !permission)
  )
    throw new ConvexError("client_forbidden");
  const payload = JSON.stringify([
    "correction",
    args.order,
    args.action,
    args.expectedVersion,
    args.expectedFingerprint,
    args.itemKey,
    args.target,
    args.note,
    args.requiresReturn,
    args.correctionId,
    args.returnFingerprint,
    ...(args.station !== undefined ? [args.station] : []),
    ...(args.attachmentIds?.length ? [args.attachmentIds] : []),
    ...(context?.dispatchRefusal ? ["dispatch_refusal"] : []),
    ...(context?.readyDeliveryReview ? ["ready_delivery_review"] : []),
    ...(context?.readyProblem ? [context.readyProblem] : []),
    ...(args.routingVersion || args.recipientId
      ? [args.routingVersion, args.recipientId]
      : []),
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
  const hash = Array.from(
    new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(source.fingerprint),
      ),
    ),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
  if (row.version !== args.expectedVersion || hash !== args.expectedFingerprint)
    throw new ConvexError("conference_conflict");
  const fact = {
    actor: { operatorId: actor._id, name: actor.name, role: actor.role },
    at: Date.now(),
  };
  let corrections = row.corrections ?? [],
    version = row.version + 1,
    note = "";
  if (args.action === "report") {
    if (
      (!context?.dispatchRefusal && !context?.readyProblem &&
        !["pending", "claimed"].includes(row.state) &&
        row.fingerprint === source.fingerprint) ||
      !args.target ||
      typeof args.requiresReturn !== "boolean"
    )
      throw new ConvexError("conference_invalid");
    const bag = Boolean(context?.readyProblem && args.itemKey === readyDeliveryBag);
    const routing = await itemRouting(ctx, source, bag ? source.items[0]?.key ?? "" : args.itemKey ?? ""),
      reason = args.note?.trim() ?? "";
    if (!routing) throw new ConvexError("conference_invalid");
    const station = await correctionStation(
      ctx,
      source,
      routing.item.key,
      args.target,
      args.station,
    );
    // New clients require explicit managerial availability. Existing installations
    // retain the manual sector API only until their first coverage is configured.
    const configured = await ctx.db
      .query("productionCorrectionCoverage")
      .withIndex("by_unit_operator_station", (q) => q.eq("unit", args.unit))
      .first();
    let recipient: ConferenceCorrection["recipient"];
    if (args.routingVersion || args.recipientId || configured) {
      const options = await correctionTaskRecipients(
        ctx,
        source,
        row,
        routing.item.key,
        args.target,
        station ?? (args.target === "separacao" ? "separacao" : null),
      );
      const selected = args.recipientId
        ? options.find((option) => option.id === args.recipientId)
        : options.length === 1
          ? options[0]
          : null;
      if (!selected)
        throw new ConvexError(
          options.length
            ? "correction_recipient_required"
            : "correction_recipient_unavailable",
        );
      if (args.requiresReturn !== selected.requiresReturn)
        throw new ConvexError("conference_invalid");
      recipient = {
        operatorId: selected.id,
        name: selected.name,
        role: selected.role,
        originalId: selected.originalId,
        originalName: selected.originalName,
      };
    }
    if (
      !context?.readyProblem && activeCorrections(row).some(
        (i) =>
          i.itemKey === args.itemKey &&
          i.target === args.target &&
          !correctionReady(i, source.fingerprint),
      )
    )
      throw new ConvexError("correction_already_pending");
    const hasAudio = await attachReasonMedia(ctx, {
      ids: args.attachmentIds,
      actor,
      unit: args.unit,
      order: args.order,
      purpose: context?.dispatchRefusal ? "dispatch_issue" : "report",
    });
    if (!hasOperationalReason(reason, hasAudio))
      throw new ConvexError("conference_invalid");
    corrections = [
      ...corrections,
      {
        id: args.operationId,
        itemKey: bag ? readyDeliveryBag : routing.item.key,
        itemName: bag ? "Pedido inteiro · sacola de entrega" : routing.item.name,
        target: args.target,
        ...(context?.readyProblem ? { readyProblem: context.readyProblem } : {}),
        ...(station ? { station } : {}),
        reason,
        ...(args.attachmentIds?.length
          ? { attachmentIds: args.attachmentIds }
          : {}),
        reported: fact,
        ...(recipient ? { recipient } : {}),
        requiresReturn:
          args.requiresReturn &&
          !(source.presencialOrder && isCounterOrTable(source.presencialOrder)),
      },
    ];
    note = `Problema encaminhado · ${bag ? "Sacola de entrega" : routing.item.name} · ${recipient ? recipient.name : sectorReturnTargetNames[args.target]}${recipient && recipient.operatorId !== recipient.originalId ? ` · no lugar de ${recipient.originalName}` : ""} · ${operationalReasonLabel(reason)}`;
  } else {
    const returningProblem = args.action === "return" && Boolean(context?.readyDeliveryReview && issue?.readyProblem);
    if (!issue || (returningProblem ? !correctionReady(issue, source.fingerprint) : correctionReady(issue, source.fingerprint)))
      throw new ConvexError("correction_unavailable");
    if (args.action === "authorize") {
      if (!issue.requiresReturn || issue.authorized || !args.returnFingerprint)
        throw new ConvexError("correction_unavailable");
      const original = source.items.find((item) => item.key === issue.itemKey);
      if (!original) throw new ConvexError("correction_unavailable");
      const result = await applySectorReturn(
        ctx,
        {
          credential: args.credential,
          unit: args.unit,
          mode: "separacao",
          order: args.order,
          target: original.sector,
          ...(issue.readyProblem ? { itemKey: issue.itemKey } : {}),
          reason: issue.reason,
          ...(issue.attachmentIds?.length
            ? { attachmentIds: issue.attachmentIds }
            : {}),
          expectedFingerprint: args.returnFingerprint,
          operationId: args.operationId,
        },
        false,
        issue.id,
      );
      const current = (await ctx.db.get(row._id))!;
      corrections = (current.corrections ?? []).map((i) =>
        i.id === issue.id
          ? { ...i, authorized: { fact, returnId: result.id } }
          : i,
      );
      version = current.version + 1;
      note = `Retorno autorizado · ${issue.itemName} · ${sectorReturnTargetNames[issue.target]}`;
    } else {
      const currentItem = source.items.find((i) => i.key === issue.itemKey);
      const bag = Boolean(issue.readyProblem && issue.itemKey === readyDeliveryBag);
      if (
        currentItem
          ? (issue.requiresReturn &&
              !issue.authorized &&
              !(
                source.presencialOrder &&
                isCounterOrTable(source.presencialOrder)
              )) ||
            !currentItem.prepared
          : !bag && !manager
      )
        throw new ConvexError("correction_not_ready");
      corrections = corrections.map((i) =>
        i.id === issue.id
          ? {
              ...i,
              ...(!currentItem ? { requiresReturn: false } : {}),
              corrected: args.action === "return" ? undefined : { fact, fingerprint: source.fingerprint },
              ...(returningProblem && i.readyProblem ? { readyProblem: { ...i.readyProblem, returned: fact } } : {}),
            }
          : i,
      );
      if (args.action === "return" && !currentItem && !bag) throw new ConvexError("correction_unavailable");
      note = args.action === "return"
        ? `Correção devolvida · ${issue.itemName} · ${issue.recipient?.name ?? (issue.station ? stationNames[issue.station] : sectorReturnTargetNames[issue.target])}`
        : `Corrigido · ${issue.itemName} · ${sectorReturnTargetNames[issue.target]}${!currentItem ? " · item removido na versão atual" : ""}`;
    }
  }
  await ctx.db.patch(row._id, {
    corrections,
    version,
    state: "pending",
    confirmation: undefined,
    ...(!context?.readyProblem && !issue?.readyProblem ? { owner: undefined } : {}),
    released: undefined,
    service: undefined,
    courierReview: undefined,
    ...(args.action === "report" ? { problemRoutingRequired: false } : {}),
    impediment:
      args.action === "report"
        ? operationalReasonLabel(args.note ?? "")
        : row.impediment,
    updatedAt: fact.at,
  });
  await ctx.db.insert("orderConferenceEvents", {
    conferenceId: row._id,
    unit: args.unit,
    orderKey: row.orderKey,
    version,
    action:
      args.action === "report" || args.action === "return"
        ? "correction_reported"
        : args.action === "authorize"
          ? "correction_authorized"
          : "corrected",
    fact,
    note,
    fingerprint: source.fingerprint,
  });
  await ctx.db.insert("orderConferenceOperations", {
    unit: args.unit,
    actorId: actor._id,
    operationId: args.operationId,
    fingerprint: payload,
    version,
  });
  await consumeContextualPermission(ctx, permission);
  return { version };
}
