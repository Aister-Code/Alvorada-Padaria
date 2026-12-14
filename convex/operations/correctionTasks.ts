import { ConvexError } from "convex/values";
import { contextualPermission, consumeContextualPermission } from "./contextualAccess";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import type { BasketOrder } from "./basketContracts";
import {
  authorize,
  conferenceKey,
  conferenceSource,
  conferenceForOrder,
  finishCorrectionPreparation,
  presencialConferenceRecipe,
} from "./fulfillment";
import { assignedStations, stationForItem } from "../production/stations";
import {
  stationNames,
  stationSector,
  type ProductionStation,
} from "../production/contracts";
import { hasOperationalRole, isManagerRole } from "../auth/rolePermissions";
import { correctionTaskRecipients } from "./correctionRouting";
import { readCorrectionCoverage } from "../production/correctionCoverage";
import { attachReasonMedia } from "./reasonMedia";
import { hasOperationalReason } from "./reasonMediaContracts";
import {
  correctionTaskNames,
  type CorrectionTaskReport,
} from "./correctionTaskContracts";
import { financialRecord } from "./financeHelpers";
import { activeCorrections } from "./conferenceCorrectionContracts";
import { prepareTableExchange, executeTableExchange } from "./changes";
import { isCounterOrTable } from "./operationalOrderPolicy";
import { paperRecord } from "./paperPreparationModel";
type Ctx = QueryCtx | MutationCtx;
type Task = Doc<"orderCorrectionTasks">;
export const correctionTaskClosed = (
  task: Pick<Task, "state" | "channel"> & Partial<Pick<Task, "sourceChangeId">>,
) =>
  task.state === "delivered" ||
  (task.state === "received" &&
    (task.channel !== "Mesas" || !!task.sourceChangeId));
export async function pendingCorrectionTasks(
  ctx: Ctx,
  unit: string,
  order: BasketOrder,
) {
  return (
    await ctx.db
      .query("orderCorrectionTasks")
      .withIndex("by_order", (q) =>
        q.eq("unit", unit).eq("orderKey", conferenceKey(order)),
      )
      .collect()
  ).some((task) => !correctionTaskClosed(task));
}
export const taskActor = (actor: Doc<"operators">) => ({
  operatorId: actor._id,
  name: actor.name,
  role: actor.role,
});
const fact = (actor: Doc<"operators">) => ({
  actor: taskActor(actor),
  at: Date.now(),
});
export async function taskHash(value: unknown) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(JSON.stringify(value)),
      ),
    ),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
}
function fail(code = "correction_unavailable"): never {
  throw new ConvexError(code);
}
export async function correctionOrder(
  ctx: Ctx,
  unit: string,
  order: BasketOrder,
) {
  const source = await conferenceSource(ctx, unit, order);
  const sourceItems = new Map(source.items.map((item) => [item.key, item]));
  const customer = source.catalogOrder
    ? (await ctx.db.get(source.catalogOrder.requestId))?.contact.name
    : source.presencialOrder?.clienteNomeSnapshot;
  const items =
    order.kind === "presencial"
      ? await Promise.all(
          (
            await ctx.db
              .query("itensPedido")
              .withIndex("by_pedido", (q) => q.eq("pedidoId", order.pedidoId))
              .collect()
          )
            .filter(
              (i) =>
                i.unit === unit &&
                i.statusEntidade === "ativo" &&
                i.presencialSentAt !== undefined,
            )
            .map(async (i) => ({
              key: String(i._id),
              productId: i.produtoId,
              name: i.nomeProdutoSnapshot,
              quantity: i.quantidade,
              prepared: i.statusProducao === "pronto",
              station: await stationForItem(
                ctx,
                i.produtoId,
                i.presencialWorkStation,
              ),
              details: sourceItems.get(i._id)?.details ?? [],
              recipe:
                sourceItems.get(i._id)?.recipe ?? presencialConferenceRecipe(i),
              saleUnit:
                i.configurationSnapshot?.saleUnit ?? i.catalogSnapshot?.saleUnit,
              fingerprint: await taskHash([
                i._id,
                i.produtoId,
                i.quantidade,
                i.configurationSnapshot,
                i.catalogSnapshot,
                i.observacaoItem,
              ]),
            })),
        )
      : await Promise.all(
          source.catalogOrder!.receipt.bag.items.map(async (i) => ({
            key: i.itemKey,
            productId: i.productId,
            name: i.name,
            quantity: i.quantity,
            prepared: sourceItems.get(i.itemKey)?.prepared === true,
            station: await stationForItem(
              ctx,
              i.productId,
              source.catalogOrder!.routes.find((x) => x.itemKey === i.itemKey)
                ?.station,
            ),
            details: sourceItems.get(i.itemKey)?.details ?? [],
            recipe: sourceItems.get(i.itemKey)?.recipe,
            saleUnit: i.saleUnit,
            fingerprint: await taskHash(i),
          })),
        );
  return {
    source,
    items,
    number: source.number,
    customer: customer ?? "Consumidor final",
    channel:
      source.destination === "table"
        ? "Mesas"
        : source.destination === "delivery"
          ? "Delivery"
          : "Balcão",
    table:
      source.destination === "table"
        ? String(source.presencialOrder?.mesaNumeroSnapshot ?? source.label)
        : undefined,
  };
}
async function mayExecute(
  ctx: Ctx,
  actor: Doc<"operators">,
  unit: string,
  station: ProductionStation,
) {
  if (
    !actor.active ||
    (!actor.units.includes(unit) && !actor.units.includes("*"))
  )
    return false;
  const coverage = await readCorrectionCoverage(ctx, unit, actor._id, station);
  if (coverage?.available === false) return false;
  return (
    (await assignedStations(ctx, actor, unit)).includes(station) &&
    hasOperationalRole(
      actor,
      stationSector(station) === "cozinha"
        ? ["producao", "gerente", "atendente", "caixa"]
        : ["gerente", "atendente", "caixa", "separacao"],
      unit,
    )
  );
}
async function mayServe(actor: Doc<"operators">, unit: string) {
  return hasOperationalRole(actor, ["gerente", "atendente", "caixa"], unit);
}
export async function correctionTaskContext(
  ctx: Ctx,
  args: { credential: string; unit: string; order: BasketOrder },
  preparingDelivery = false,
) {
  const actor = await authorize(ctx, args.credential, args.unit);
  if (
    !hasOperationalRole(
      actor,
      ["gerente", "atendente", "caixa", "producao", "separacao"],
      args.unit,
    )
  )
    fail("client_forbidden");
  const data = await correctionOrder(ctx, args.unit, args.order),
    conference = await conferenceForOrder(ctx, args.unit, args.order);
  if (data.source.cancelled) fail();
  const preparation = preparingDelivery ? await paperRecord(ctx, args.unit, args.order) : null;
  const assignments = preparingDelivery
    ? await ctx.db.query("productionAssignments").withIndex("by_unit_operator", q => q.eq("unit", args.unit)).collect()
    : [];
  const items = await Promise.all(
    data.items.map(async (item) => {
      const station = item.station;
      if (!station) return { ...item, recipientOptions: [] };
      const target = stationSector(station);
      const options = await correctionTaskRecipients(
        ctx,
        data.source,
        conference,
        item.key,
        target,
        station,
      );
      const coverageRows = await ctx.db
        .query("productionCorrectionCoverage")
        .withIndex("by_unit_operator_station", (q) => q.eq("unit", args.unit))
        .collect();
      for (const coverage of coverageRows) {
        if (!coverage.available || coverage.station !== station) continue;
        const person = await ctx.db.get(coverage.operatorRef);
        if (
          person &&
          !options.some((o) => o.id === person._id) &&
          (await mayExecute(ctx, person, args.unit, station))
        )
          options.push({
            id: person._id,
            name: person.name,
            role: person.role,
            target,
            station,
            label: stationNames[station],
            originalId: person._id,
            originalName: person.name,
            requiresReturn: false,
          });
      }
      if (preparingDelivery && !options.length) {
        const preferred = preparation?.producers.find(producer => producer.key === item.key)?.operatorId;
        const candidates = (await Promise.all(assignments.filter(assignment => assignment.stations.includes(station))
          .map(async assignment => {
            const person = await ctx.db.get(assignment.operatorRef);
            return person && await mayExecute(ctx, person, args.unit, station) ? person : null;
          }))).filter(person => person !== null);
        const assigned = candidates.find(person => person._id === preferred);
        for (const person of assigned ? [assigned] : candidates) {
          options.push({
            id: person._id, name: person.name, role: person.role, target, station,
            label: stationNames[station], originalId: person._id, originalName: person.name, requiresReturn: false,
          });
        }
      }
      if (await mayExecute(ctx, actor, args.unit, station)) {
        if (!options.some((p) => p.id === actor._id))
          options.unshift({
            id: actor._id,
            name: actor.name,
            role: actor.role,
            target,
            station,
            label: stationNames[station],
            originalId: actor._id,
            originalName: actor.name,
            requiresReturn: false,
          });
      }
      return {
        ...item,
        recipientOptions: options.map((o) => ({
          ...o,
          self: o.id === actor._id,
        })),
      };
    }),
  );
  return {
    actorId: actor._id,
    number: data.number,
    customer: data.customer,
    channel: data.channel,
    table: data.table,
    canDeliver: await mayServe(actor, args.unit),
    items,
  };
}
function taskPermission(ctx: Ctx, row: Task, operatorId: Id<"operators">) {
  return row.state === "pending" && (!row.exchangeInput || row.changeId)
    ? contextualPermission(ctx, {
        unit: row.unit, order: row.order, action: "verify_correction", subject: row._id,
      }, operatorId, row.version)
    : null;
}

export async function canReadCorrectionTask(
  ctx: Ctx,
  actor: Doc<"operators">,
  row: Task,
) {
  if (
    isManagerRole(actor.role) ||
    row.recipient.operatorId === actor._id ||
    row.reported.actor.operatorId === actor._id ||
    await taskPermission(ctx, row, actor._id)
  )
    return true;
  const coverage = await readCorrectionCoverage(
    ctx,
    row.unit,
    row.reported.actor.operatorId,
    "separacao",
  );
  return (
    !!coverage &&
    coverage.available === false &&
    coverage.substituteIds.includes(actor._id) &&
    (await mayServe(actor, row.unit))
  );
}
async function mayReceive(ctx: Ctx, actor: Doc<"operators">, row: Task) {
  if (isManagerRole(actor.role) || row.reported.actor.operatorId === actor._id)
    return mayServe(actor, row.unit);
  const coverage = await readCorrectionCoverage(
    ctx,
    row.unit,
    row.reported.actor.operatorId,
    "separacao",
  );
  return (
    !!coverage &&
    coverage.available === false &&
    coverage.substituteIds.includes(actor._id) &&
    (await mayServe(actor, row.unit))
  );
}
export async function taskView(ctx: Ctx, actor: Doc<"operators">, row: Task) {
  const order = await correctionOrder(ctx, row.unit, row.order),
    item =
      order.items.find(
        (i) => i.key === (row.replacementItemKey ?? row.itemKey),
      ) ??
      (row.communicationOnly && row.sourceChangeId
        ? {
            key: row.itemKey,
            productId: row.productId,
            name: row.itemName,
            quantity: row.quantity,
            prepared: false,
            station: row.station,
            details: [],
            recipe: undefined,
            saleUnit: undefined,
            fingerprint: row.itemFingerprint,
          }
        : undefined);
  const executor =
    row.recipient.operatorId === actor._id &&
    (await mayExecute(ctx, actor, row.unit, row.station));
  const selfExchange =
    !!(row.changeId || row.exchangeInput) &&
    row.recipient.operatorId === actor._id &&
    (await mayServe(actor, row.unit));
  const delegated = !executor && !selfExchange && Boolean(await taskPermission(ctx, row, actor._id));
  const requiresAuthorization =
    row.requiresAuthorization &&
    !(
      order.source.presencialOrder &&
      isCounterOrTable(order.source.presencialOrder)
    );
  const receiver = await mayReceive(ctx, actor, row),
    authorized = !requiresAuthorization || !!row.authorized;
  let exchangePreview:
    | {
        fingerprint: string;
        previousTotalCents: number;
        totalCents: number;
        unitCents: number;
      }
    | undefined;
  let exchangeBlocked = false;
  if (row.exchangeInput && !row.changeId && row.unit === "matriz")
    try {
      const preview = await prepareTableExchange(
        ctx,
        { credential: "", unit: "matriz", mode: "atendimento" },
        row.order,
        row.itemKey,
        row.exchangeInput,
        row.exchangeQuantity ?? row.quantity,
        actor,
      );
      exchangePreview = {
        fingerprint: preview.fingerprint,
        previousTotalCents: preview.current.source.totalCents,
        totalCents: preview.data.totalCents,
        unitCents: preview.resolved.unitCents,
      };
    } catch {
      exchangeBlocked = true;
    }
  const active =
    !order.source.cancelled &&
    !exchangeBlocked &&
    !!item &&
    item.fingerprint === row.itemFingerprint;
  return {
    ...row,
    requiresAuthorization,
    exchangePreview,
    exchangeBlocked,
    status: order.source.cancelled
      ? "Pedido cancelado"
      : !active
        ? "Pedido atualizado · revisar correção"
        : requiresAuthorization && !row.authorized
          ? "Aguardando autorização"
          : correctionTaskClosed(row)
            ? "Concluída"
            : row.channel === "Mesas" &&
                row.state === "corrected" &&
                !requiresAuthorization
              ? "A entregar"
              : correctionTaskNames[row.state],
    fingerprint: item?.fingerprint ?? "",
    details: item?.details ?? [],
    recipe: item?.recipe,
    saleUnit: item?.saleUnit,
    canAuthorize:
      active &&
      row.state === "pending" &&
      requiresAuthorization &&
      !row.authorized &&
      isManagerRole(actor.role),
    canCorrect:
      active &&
      !!item &&
      row.state === "pending" &&
      authorized &&
      (executor || selfExchange || delegated),
    canReceive:
      active &&
      row.state === "corrected" &&
      row.destination === "sender" &&
      receiver,
    canDeliver:
      !row.sourceChangeId &&
      active &&
      order.source.destination === "table" &&
      !!item &&
      ((row.state === "pending" &&
        authorized &&
        (executor || selfExchange) &&
        row.destination === "table") ||
        ((row.state === "received" ||
          (row.state === "corrected" &&
            !!order.source.presencialOrder &&
            isCounterOrTable(order.source.presencialOrder))) &&
          (receiver ||
            (row.destination === "table" &&
              row.recipient.operatorId === actor._id)))) &&
      (await mayServe(actor, row.unit)),
  };
}
export async function listCorrectionTasks(
  ctx: Ctx,
  args: {
    credential: string;
    unit: string;
    order?: BasketOrder;
    station?: ProductionStation;
    includeClosed?: boolean;
  },
) {
  const actor = await authorize(ctx, args.credential, args.unit);
  const rows = args.order
    ? await ctx.db
        .query("orderCorrectionTasks")
        .withIndex("by_order", (q) =>
          q.eq("unit", args.unit).eq("orderKey", conferenceKey(args.order!)),
        )
        .collect()
    : await ctx.db
        .query("orderCorrectionTasks")
        .withIndex("by_unit_time", (q) => q.eq("unit", args.unit))
        .order("desc")
        .take(501);
  const page = [];
  for (const row of rows) {
    if (
      (!args.includeClosed && correctionTaskClosed(row)) ||
      (args.station && row.station !== args.station) ||
      !(await canReadCorrectionTask(ctx, actor, row))
    )
      continue;
    const view = await taskView(ctx, actor, row);
    if (
      !args.order &&
      args.station &&
      !isManagerRole(actor.role) &&
      row.recipient.operatorId !== actor._id
    )
      continue;
    page.push(view);
  }
  return { page, limited: rows.length > 500 };
}
export async function recordTaskEvent(
  ctx: MutationCtx,
  row: Task,
  action: string,
  actor: Doc<"operators">,
  note: string,
  before: unknown,
  attachmentIds?: Id<"operationalReasonAttachments">[],
) {
  await ctx.db.insert("orderCorrectionTaskEvents", {
    unit: row.unit,
    taskId: row._id,
    orderKey: row.orderKey,
    version: row.version,
    action,
    fact: fact(actor),
    note,
    before: JSON.stringify(before),
    after: JSON.stringify(row),
    ...(attachmentIds?.length ? { attachmentIds } : {}),
  });
}
export async function taskOperation(
  ctx: Ctx,
  actor: Doc<"operators">,
  args: { unit: string; operationId: string },
  payload: unknown,
) {
  if (!/^[a-f0-9]{64}$/.test(args.operationId)) fail("conference_invalid");
  const fingerprint = JSON.stringify(payload, (key, value) =>
    key === "credential"
      ? undefined
      : value && typeof value === "object" && !Array.isArray(value)
        ? Object.fromEntries(
            Object.entries(value).sort(([a], [b]) => a.localeCompare(b)),
          )
        : value,
  );
  const previous = await ctx.db
    .query("orderCorrectionTaskOperations")
    .withIndex("by_operation", (q) =>
      q
        .eq("unit", args.unit)
        .eq("actorId", actor._id)
        .eq("operationId", args.operationId),
    )
    .unique();
  if (previous && previous.fingerprint !== fingerprint)
    fail("conference_conflict");
  return { fingerprint, previous };
}
export async function finishTaskOperation(
  ctx: MutationCtx,
  row: Task,
  actor: Doc<"operators">,
  operationId: string,
  fingerprint: string,
) {
  await ctx.db.insert("orderCorrectionTaskOperations", {
    unit: row.unit,
    actorId: actor._id,
    operationId,
    fingerprint,
    taskId: row._id,
    version: row.version,
  });
  return { id: row._id, version: row.version, state: row.state };
}
export async function createCorrectionTask(
  ctx: MutationCtx,
  args: CorrectionTaskReport,
  preparingProblem?: Task["preparingProblem"],
) {
  const actor = await authorize(ctx, args.credential, args.unit),
    op = await taskOperation(ctx, actor, args, preparingProblem ? { ...args, preparingProblem } : args);
  if (op.previous) {
    const row = await ctx.db.get(op.previous.taskId);
    if (!row || !(await canReadCorrectionTask(ctx, actor, row)))
      fail("client_forbidden");
    return { id: row._id, version: op.previous.version, state: row.state };
  }
  const context = await correctionTaskContext(ctx, args, Boolean(preparingProblem)),
    data = await correctionOrder(ctx, args.unit, args.order),
    item = context.items.find((i) => i.key === args.itemKey);
  const selected = item?.recipientOptions.find(
    (p) => p.id === args.recipientId,
  );
  if (
    !item?.station ||
    !selected ||
    item.fingerprint !== args.expectedFingerprint
  )
    fail("conference_conflict");
  const recipient = await ctx.db.get(selected.id);
  if (
    !recipient ||
    !(await mayExecute(ctx, recipient, args.unit, item.station))
  )
    fail("correction_recipient_unavailable");
  if (
    args.destination === "table" &&
    (data.source.destination !== "table" ||
      !(await mayServe(recipient, args.unit)))
  )
    fail("client_forbidden");
  const existing = await ctx.db
    .query("orderCorrectionTasks")
    .withIndex("by_order", (q) =>
      q.eq("unit", args.unit).eq("orderKey", conferenceKey(args.order)),
    )
    .collect();
  const conference = await conferenceForOrder(ctx, args.unit, args.order);
  if (
    existing.some(
      (t) =>
        !correctionTaskClosed(t) &&
        (t.itemKey === args.itemKey || t.replacementItemKey === args.itemKey) &&
        t.station === item.station &&
        (!preparingProblem || !t.preparingProblem || t.preparingProblem.code === preparingProblem.code),
    ) ||
    (conference &&
      activeCorrections(conference).some(
        (issue) => issue.itemKey === args.itemKey,
      ))
  )
    fail("correction_already_pending");
  const hasAudio = await attachReasonMedia(ctx, {
    ids: args.attachmentIds,
    actor,
    unit: args.unit,
    order: args.order,
    purpose: "correction_task",
  });
  if (!hasOperationalReason(args.reason, hasAudio)) fail("conference_invalid");
  const reported = fact(actor),
    requiresAuthorization =
      !(
        data.source.presencialOrder &&
        isCounterOrTable(data.source.presencialOrder)
      ) &&
      stationSector(item.station) === "cozinha" &&
      item.prepared;
  const id = await ctx.db.insert("orderCorrectionTasks", {
    unit: args.unit,
    order: args.order,
    orderKey: conferenceKey(args.order),
    version: 1,
    state: "pending",
    number: data.number,
    customer: data.customer,
    channel: data.channel,
    ...(data.table ? { table: data.table } : {}),
    itemKey: item.key,
    productId: item.productId,
    itemName: item.name,
    quantity: item.quantity,
    station: item.station,
    recipient: taskActor(recipient),
    ...(selected.id !== selected.originalId
      ? { substituteForName: selected.originalName }
      : {}),
    destination: args.destination,
    reason: args.reason.trim(),
    ...(preparingProblem ? { preparingProblem } : {}),
    ...(args.attachmentIds?.length
      ? { attachmentIds: args.attachmentIds }
      : {}),
    reported,
    requiresAuthorization,
    ...(requiresAuthorization && isManagerRole(actor.role)
      ? { authorized: reported }
      : {}),
    itemFingerprint: item.fingerprint,
    updatedAt: reported.at,
  });
  const row = (await ctx.db.get(id))!;
  await recordTaskEvent(
    ctx,
    row,
    "requested",
    actor,
    args.reason.trim(),
    null,
    args.attachmentIds,
  );
  return finishTaskOperation(ctx, row, actor, args.operationId, op.fingerprint);
}
export async function changeCorrectionTask(
  ctx: MutationCtx,
  args: {
    credential: string;
    unit: string;
    id: Id<"orderCorrectionTasks">;
    action: "authorize" | "correct" | "receive" | "deliver" | "reopen";
    expectedVersion: number;
    expectedFingerprint: string;
    expectedExchangeFingerprint?: string;
    operationId: string;
    reason?: string;
    attachmentIds?: Id<"operationalReasonAttachments">[];
    deliver?: boolean;
  },
  readyDeliveryReview = false,
) {
  const actor = await authorize(ctx, args.credential, args.unit),
    row = await ctx.db.get(args.id);
  if (
    !row ||
    row.unit !== args.unit ||
    !(await canReadCorrectionTask(ctx, actor, row))
  )
    fail("client_forbidden");
  const op = await taskOperation(ctx, actor, args, readyDeliveryReview ? { ...args, readyDeliveryReview } : args);
  if (op.previous) {
    if (op.previous.taskId !== row._id) fail("conference_conflict");
    return { id: row._id, version: op.previous.version, state: row.state };
  }
  const view = await taskView(ctx, actor, row);
  const permission = args.action === "correct" && !args.deliver
    ? await taskPermission(ctx, row, actor._id) : null;
  if (
    row.version !== args.expectedVersion ||
    !view.fingerprint ||
    view.fingerprint !== args.expectedFingerprint
  )
    fail("conference_conflict");
  const recorded = fact(actor),
    patch: Partial<Task> = { version: row.version + 1, updatedAt: recorded.at };
  let note = "";
  if (args.action === "authorize") {
    if (!view.canAuthorize) fail("client_forbidden");
    patch.authorized = recorded;
    note = "Correção autorizada";
  } else if (args.action === "correct") {
    if (!view.canCorrect || (args.deliver && !view.canDeliver))
      fail("client_forbidden");
    if (view.fingerprint !== row.itemFingerprint) fail("conference_conflict");
    if (row.exchangeInput && !row.changeId) {
      if (
        row.unit !== "matriz" ||
        !view.exchangePreview ||
        view.exchangePreview.fingerprint !== args.expectedExchangeFingerprint
      )
        fail("conference_conflict");
      const exchanged = await executeTableExchange(
        ctx,
        { credential: args.credential, unit: "matriz", mode: "atendimento" },
        row.order,
        row.itemKey,
        row.exchangeInput,
        row.exchangeQuantity ?? row.quantity,
        view.exchangePreview.fingerprint,
        row.reason,
      );
      const updated = await correctionOrder(ctx, row.unit, row.order),
        replacement = updated.items.find((i) => i.key === exchanged.itemKey);
      if (!replacement) fail();
      patch.changeId = exchanged.changeId;
      patch.replacementItemKey = exchanged.itemKey;
      patch.replacementItemName = exchanged.itemName;
      patch.previousTotalCents = exchanged.previousTotalCents;
      patch.totalCents = exchanged.totalCents;
      patch.unitCents = exchanged.unitCents;
      patch.itemFingerprint = replacement.fingerprint;
    } else if (!row.sourceChangeId && !row.preparingProblem)
      await finishCorrectionPreparation(
        ctx,
        {
          ...args,
          order: row.order,
          itemKey: row.replacementItemKey ?? row.itemKey,
        },
        actor,
      );
    patch.corrected = recorded;
    patch.state = args.deliver
      ? "delivered"
      : row.destination === "table"
        ? "received"
        : "corrected";
    if (args.deliver) {
      patch.delivered = recorded;
      patch.received = recorded;
    }
    note = args.deliver
      ? "Corrigido e entregue na mesa"
      : row.destination === "table"
        ? "Corrigido · aguardando entrega"
        : "Corrigido · devolvido ao solicitante";
    if (row.sourceChangeId) {
      patch.state = "received";
      patch.received = recorded;
      note = row.completedMessage ?? "Alteração realizada e conferida";
    }
  } else if (args.action === "receive") {
    if (!view.canReceive) fail("client_forbidden");
    patch.received = recorded;
    patch.state = "received";
    note = "Correção conferida e recebida";
  } else if (args.action === "deliver") {
    if (!view.canDeliver || !["received", "corrected"].includes(row.state))
      fail("client_forbidden");
    if (row.state === "corrected") patch.received = recorded;
    patch.delivered = recorded;
    patch.state = "delivered";
    note = "Entregue na mesa";
  } else {
    if (!view.canReceive && !(readyDeliveryReview && view.canCorrect)) fail("client_forbidden");
    const hasAudio = !readyDeliveryReview && await attachReasonMedia(ctx, {
      ids: args.attachmentIds,
      actor,
      unit: args.unit,
      order: row.order,
      purpose: "correction_task",
    });
    if (!readyDeliveryReview && !hasOperationalReason(args.reason ?? "", hasAudio))
      fail("conference_invalid");
    patch.state = "pending";
    patch.corrected = undefined;
    patch.received = undefined;
    if (row.preparingProblem) patch.preparingProblem = { ...row.preparingProblem, returned: true };
    if (!readyDeliveryReview && !row.preparingProblem) {
      patch.reason = args.reason?.trim() ?? "";
      patch.attachmentIds = args.attachmentIds;
    }
    patch.itemFingerprint = view.fingerprint;
    note = readyDeliveryReview ? `Correção devolvida · ${row.recipient.name}` : args.reason?.trim() ?? "Motivo em áudio";
  }
  await ctx.db.patch(row._id, patch);
  const after = (await ctx.db.get(row._id))!;
  await recordTaskEvent(
    ctx,
    after,
    args.action,
    actor,
    note,
    row,
    args.attachmentIds,
  );
  await consumeContextualPermission(ctx, permission);
  return finishTaskOperation(
    ctx,
    after,
    actor,
    args.operationId,
    op.fingerprint,
  );
}
export async function correctionHistory(
  ctx: Ctx,
  args: {
    credential: string;
    unit: string;
    order?: BasketOrder;
    collaborator?: string;
    item?: string;
    number?: string;
    from?: number;
    to?: number;
    channel?: string;
    table?: string;
    state?: string;
    kind?: string;
    paginationOpts: { numItems: number; cursor: string | null };
  },
) {
  const actor = await authorize(ctx, args.credential, args.unit);
  if (
    !Number.isSafeInteger(args.paginationOpts.numItems) ||
    args.paginationOpts.numItems < 1 ||
    args.paginationOpts.numItems > 100
  )
    fail("conference_invalid");
  if (
    (args.from !== undefined && !Number.isFinite(args.from)) ||
    (args.to !== undefined && !Number.isFinite(args.to)) ||
    (args.from !== undefined && args.to !== undefined && args.to < args.from)
  )
    fail("conference_invalid");
  const term = (s: string | undefined) =>
    s
      ?.normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase()
      .trim() ?? "";
  const items = ctx.db
    .query("orderCorrectionTaskEvents")
    .withIndex("by_unit_time", (q) => q.eq("unit", args.unit));
  const result = await items.order("desc").paginate(args.paginationOpts);
  const page = [];
  for (const event of result.page) {
    const task = await ctx.db.get(event.taskId);
    if (
      !task ||
      task.unit !== args.unit ||
      !(await canReadCorrectionTask(ctx, actor, task))
    )
      continue;
    if (
      (args.order && task.orderKey !== conferenceKey(args.order)) ||
      (args.collaborator &&
        !term(event.fact.actor.name).includes(term(args.collaborator))) ||
      (args.item &&
        !term(task.itemName + " " + (task.replacementItemName ?? "")).includes(
          term(args.item),
        )) ||
      (args.number && !term(task.number).includes(term(args.number))) ||
      (args.from !== undefined && event.fact.at < args.from) ||
      (args.to !== undefined && event.fact.at > args.to) ||
      (args.channel && task.channel !== args.channel) ||
      (args.table && !term(task.table).includes(term(args.table))) ||
      (args.state &&
        (args.state === "delivered"
          ? !correctionTaskClosed(task)
          : task.state !== args.state ||
            (args.state === "received" && correctionTaskClosed(task)))) ||
      (args.kind &&
        (args.kind === "exchange") !== !!(task.changeId || task.exchangeInput))
    )
      continue;
    const snapshot = JSON.parse(event.after) as Task;
    page.push({ ...event, task, snapshot });
  }
  return { ...result, page };
}
export async function taskMediaUploadAccess(
  ctx: Ctx,
  args: { credential: string; unit: string; order: BasketOrder },
) {
  const actor = await authorize(ctx, args.credential, args.unit),
    data = await correctionOrder(ctx, args.unit, args.order),
    finance = await financialRecord(ctx, args.unit, args.order);
  if (
    !data.items.length ||
    finance?.finalized ||
    finance?.state === "finalized"
  )
    fail("reason_media_unavailable");
  if (
    !hasOperationalRole(
      actor,
      ["gerente", "atendente", "caixa", "producao", "separacao"],
      args.unit,
    )
  )
    fail("client_forbidden");
  return { actor, order: args.order };
}
