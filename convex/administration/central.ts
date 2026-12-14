import {
  canSeparate,
  conferenceSource,
  changeConference,
  conferenceKey,
} from "../operations/fulfillment";
import {
  confirmedConference,
  isConferenceRecipient,
} from "../operations/fulfillmentContracts";
import { correctionView } from "../operations/conferenceCorrections";
import { changeSource, effectiveReceipt } from "../operations/changesHelpers";
import { activeCorrections, readyDeliveryBag } from "../operations/conferenceCorrectionContracts";
import {
  canReadCorrectionTask,
  taskView,
  correctionTaskClosed,
} from "../operations/correctionTasks";
import { stationNames } from "../production/contracts";
import { deliveryContext, pendingDeliveryAlerts } from "../notifications/deliveryPushModel";
import { ConvexError, v } from "convex/values";
import {
  paginationOptsValidator,
  type ExpressionOrValue,
  type FilterBuilder,
  type GenericTableInfo,
} from "convex/server";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { resolveOperatorSession } from "../auth/sessionUtils";
import {
  hasOperationalRole,
  isManagerRole,
  operationalRoles,
} from "../auth/rolePermissions";
import {
  pendingRefunds,
  ownRefundChanges,
  refundResult,
  refundCauses,
} from "../operations/refundModel";
import { formatPaymentCents, netReceived, settlementRequired } from "../operations/financeContracts";
import { financialCompletion, financialRecord, financialSource } from "../operations/financeHelpers";
import { attentionCashShift } from "../operations/cashShift";
import { equipmentPrintSummary } from "../operations/equipmentWorkspace";
import { attentionOverdueAccounts } from "../clients/receivables";
import { settlementEquipmentStatus } from "../operations/terminals";
import { changeRequestTitle } from "../operations/changeRequestPresentation";
import { serviceChangeSummary } from "../operations/operationalOrderPolicy";
import { currentReturnStage } from "../operations/returns";
import { readServiceJourney } from "../operations/serviceJourney";
import { pdvDeliveryStage } from "../venda/presencialClassification";
import { stageFor as encomendaStageFor } from "../encomendas/orders";
import { encomendaStageNames } from "../encomendas/contracts";
import { deliveryPeriod } from "../operations/deliveryFilterContracts";
import { requestTrackingFilters } from "./requestTrackingFilters";
import { basketOrder, type BasketOrder } from "../operations/basketContracts";
import { dispatchKey } from "../operations/dispatchContracts";
import { currentItems } from "../catalog/managerIssues";
import {
  cancellationChanges,
  cancellationRecord,
  ownCancellationChanges,
  cancellationHasResponse,
} from "../operations/cancellations";
import {
  attentionAreaValidator,
  attentionAreaLabels,
} from "../catalog/managerIssueContracts";
import {
  centralKind,
  type CentralEntry,
  type CentralNotification,
} from "./contracts";
import { cashierHomeModule, selectPendingEntries, groupPendingEntries, pendingClosed, type PendingEntry } from "./pendingQueue";
import { isShiftAttention, projectAttention, type AttentionEntry } from "./attentionBlocks";
const scope = { credential: v.string(), unit: v.string() };
type Context = QueryCtx | MutationCtx;
type Actor = Doc<"operators">;
function fail(message: string): never {
  throw new ConvexError(message);
}
async function access(ctx: Context, credential: string, unit: string) {
  const session = await resolveOperatorSession(ctx, credential);
  if (
    !session ||
    !(operationalRoles as readonly string[]).includes(session.operator.role)
  )
    fail("Acesso negado.");
  if (
    !unit ||
    unit === "*" ||
    (!session.units.includes(unit) && !session.units.includes("*"))
  )
    fail("Unidade não autorizada.");
  return session.operator;
}
function text(value: string, max: number) {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max)
    fail(`Preencha o campo com até ${max} caracteres.`);
  return trimmed;
}
const iso = () => new Date().toISOString();
async function people(ctx: Context, unit: string) {
  return (await ctx.db.query("operators").collect()).filter(
    (p) =>
      p.active &&
      (operationalRoles as readonly string[]).includes(p.role) &&
      (p.units.includes(unit) || p.units.includes("*")),
  );
}
async function receipts(ctx: Context, unit: string) {
  // Unit filtering happens before any recipient data is returned.
  return ctx.db
    .query("administrativeReceipts")
    .withIndex("by_unit_key", (q) => q.eq("unit", unit))
    .collect();
}
async function orderSector(
  ctx: Context,
  unit: string,
  order: NonNullable<CentralEntry["order"]>,
) {
  if (order.kind === "catalog") {
    const original = await ctx.db.get(order.requestId);
    if (!original || original.unit !== unit) return undefined;
    return effectiveReceipt(original).delivery.fulfillment === "delivery"
      ? "Delivery"
      : "Balcão";
  }
  const original = await ctx.db.get(order.pedidoId);
  if (!original || original.unit !== unit) return undefined;
  return original.encomenda
    ? "Encomendas"
    : original.modalidadeAtendimento === "delivery"
      ? "Delivery"
      : original.modalidadeAtendimento === "mesa"
        ? "Mesas"
        : "Balcão";
}
function authorizationTitle(change: Doc<"orderChanges">) {
  const itemSummary = change.previousItems
    ? serviceChangeSummary(change.previousItems, change.items)
    : undefined;
  return changeRequestTitle(change, {
    itemSummary: itemSummary === "Pedido atualizado" ? undefined : itemSummary,
  });
}
function base(
  fields: Pick<
    CentralEntry,
    | "key"
    | "fingerprint"
    | "source"
    | "kind"
    | "area"
    | "title"
    | "note"
    | "sender"
    | "senderId"
    | "date"
    | "status"
  > &
    Partial<CentralEntry>,
): CentralEntry {
  return {
    recipient: true,
    sent: false,
    closed: false,
    priority: 1,
    version: 0,
    acknowledged: false,
    assumed: false,
    response: "",
    archived: false,
    recipients: [],
    ...fields,
  };
}
async function entries(
  ctx: Context,
  actor: Actor,
  unit: string,
  unitScope = false,
  complete = false,
  includeCatalog = true,
) {
  if (unitScope && !isManagerRole(actor.role))
    fail("Acesso gerencial necessário.");
  const rows: CentralEntry[] = [];
  const allReceipts = await receipts(ctx, unit);
  const receiptIndex = new Map<
    string,
    Map<
      string,
      {
        rows: Doc<"administrativeReceipts">[];
        firstByOperator: Map<Id<"operators">, Doc<"administrativeReceipts">>;
      }
    >
  >();
  for (const receipt of allReceipts) {
    let versions = receiptIndex.get(receipt.key);
    if (!versions) {
      versions = new Map();
      receiptIndex.set(receipt.key, versions);
    }
    let group = versions.get(receipt.fingerprint);
    if (!group) {
      group = { rows: [], firstByOperator: new Map() };
      versions.set(receipt.fingerprint, group);
    }
    // Preserve the original filter order, including multiple responses, and
    // the first match selected by the existing recipient/entry lookups.
    group.rows.push(receipt);
    if (!group.firstByOperator.has(receipt.operatorId))
      group.firstByOperator.set(receipt.operatorId, receipt);
  }
  const receiptGroup = (key: string, fingerprint: string) =>
    receiptIndex.get(key)?.get(fingerprint);
  const noticeReceipts = await ctx.db
    .query("administrativeNoticeReceipts")
    .withIndex("by_operator_unit", (q) =>
      q.eq("operatorId", actor._id).eq("unit", unit),
    )
    .collect();
  const messages = await ctx.db
    .query("administrativeMessages")
    .withIndex("by_unit", (q) => q.eq("unit", unit))
    .collect();
  for (const m of messages) {
    const sent = m.senderId === actor._id,
      recipient = m.recipientIds.includes(actor._id);
    if (!sent && !recipient && !unitScope) continue;
    const fingerprint = `${m.version}:${m.status}`;
    const messageReceipts = receiptGroup("message:" + m._id, fingerprint);
    const responses = messageReceipts?.rows ?? [];
    rows.push(
      base({
        key: "message:" + m._id,
        fingerprint,
        source: "message",
        ...(m.conferenceDifference
          ? {
              conferenceDifference: true,
              order: m.conferenceDifference.order,
              changeId: String(m.conferenceDifference.changeId),
            }
          : {}),
        kind: m.kind,
        requiresAuthorization:
          m.kind === "request" &&
          m.status === "pending" &&
          recipient &&
          isManagerRole(actor.role),
        area: m.area,
        title: m.title,
        note: m.note,
        date: m.updatedAt,
        sender: m.senderName,
        senderId: String(m.senderId),
        recipient,
        sent,
        closed: m.status !== "pending",
        version: m.version,
        messageId: String(m._id),
        status: m.status,
        response: m.reason,
        recipients: m.recipientIds.map((id, i) => {
          const r = messageReceipts?.firstByOperator.get(id);
          return {
            id: String(id),
            name: m.recipientNames[i],
            response:
              m.decidedBy === id
                ? `${m.status === "approved" ? "Aprovada" : "Recusada"}${m.reason ? " · " + m.reason : ""}`
                : m.status !== "pending"
                  ? "Encerrada"
                  : r?.response ||
                    (r?.acknowledgedAt ? "Ciente" : "Aguardando ciência"),
            date:
              m.status !== "pending"
                ? m.updatedAt
                : r?.responseAt || r?.acknowledgedAt || "",
          };
        }),
      }),
    );
    if (sent && m.status !== "pending")
      rows.push(
        base({
          key: "result:" + m._id,
          fingerprint,
          source: "result",
          kind: "result",
          area: m.area,
          title: m.title,
          note: `${m.status === "approved" ? "Solicitação aprovada" : m.status === "rejected" ? "Solicitação recusada" : "Envio cancelado"}. ${m.reason}`,
          date: m.updatedAt,
          sender: "Central Administrativa",
          senderId: "system",
          status: m.status,
        }),
      );
    for (const r of responses.filter(
      (r) => r.response && r.operatorId !== actor._id,
    ))
      if (sent)
        rows.push(
          base({
            key: "reply:" + m._id + ":" + r.operatorId,
            fingerprint: r.responseAt,
            source: "result",
            kind: "result",
            area: m.area,
            title: "Esclarecimento: " + m.title,
            note: r.response,
            date: r.responseAt,
            sender:
              m.recipientNames[m.recipientIds.indexOf(r.operatorId)] ??
              "Colaborador",
            senderId: String(r.operatorId),
            status: "open",
          }),
        );
  }
  if (isManagerRole(actor.role)) {
    if (unit === "matriz") {
      const pending = await ctx.db
        .query("orderChanges")
        .withIndex("by_state", (q) => q.eq("unit", unit).eq("state", "pending"))
        .collect();
      const completed = await Promise.all((["approved", "rejected"] as const).map(state => {
        const query = ctx.db.query("orderChanges").withIndex("by_state",q=>q.eq("unit",unit).eq("state",state)).order("desc");
        return complete ? query.collect() : query.take(100);
      }));
      const changes = [...pending, ...completed.flat()];
      for (const change of changes) {
        // Cancellation keeps its existing specialized decision notice and routing.
        if (change.cancelAll) continue;
        const original = await changeSource(ctx, unit, change.order);
        rows.push(
          base({
            key: `authorization:${change._id}`,
            fingerprint: `${change.version}:${change.state}`,
            source: "authorization",
            kind: "request",
            area: "pedidos",
            title: authorizationTitle(change),
            note: change.reason,
            date: new Date(
              change.decided?.at ?? change.requested.at,
            ).toISOString(),
            sender: change.requested.actor.name,
            senderId: String(change.requested.actor.operatorId),
            status: change.state,
            priority: 0,
            requiresAuthorization: change.state === "pending",
            financialAuthorization:
              change.state === "pending" &&
              change.totalCents !== change.previousTotalCents,
            closed: change.state !== "pending",
            response: change.decisionNote ?? "",
            order: change.order,
            orderNumber: original.number,
            customerName: original.customer,
            changeId: String(change._id),
            orderSectorLabel: await orderSector(ctx, unit, change.order) ?? undefined,
            previousTotalCents: change.previousTotalCents,
            totalCents: change.totalCents,
            requestedDate: new Date(change.requested.at).toISOString(),
            deciderId: change.decided ? String(change.decided.actor.operatorId) : undefined,
          }),
        );
      }
    }
    const issues = (await currentItems(ctx, unit, includeCatalog)).filter(
      (i) => i.source !== "pin",
    );
    const groups = new Map<string, typeof issues>();
    for (const i of issues) {
      const key =
        i.groupKey +
        ":" +
        (["open", "analysis"].includes(i.status) ? "live" : "closed");
      const group = groups.get(key) ?? [];
      group.push(i);
      groups.set(key, group);
    }
    for (const [key, group] of groups) {
      const first = group[0];
      rows.push(
        base({
          key: "issue:" + key,
          fingerprint: JSON.stringify(
            group.map((i) => [i.key, i.version, i.status, i.note]),
          ),
          source: "catalog",
          originKeys: group.map(issue => issue.key),
          kind: "issue",
          area: first.area,
          title: first.title,
          note: group.map((i) => i.note).join("\n"),
          date: first.updatedAt || first.date,
          sender: first.collaborator,
          senderId: first.collaboratorId,
          status: first.status,
          closed: group.every((i) => !["open", "analysis"].includes(i.status)),
          priority: group.some((i) => i.priority === "blocking") ? 0 : 1,
        }),
      );
    }
  }
  const resets = isManagerRole(actor.role)
    ? await ctx.db.query("pinResets").collect()
    : await ctx.db
        .query("pinResets")
        .withIndex("by_operatorId", (q) => q.eq("operatorId", actor.operatorId))
        .collect();
  for (const reset of resets) {
    const target = await ctx.db
      .query("operators")
      .withIndex("by_operatorId", (q) => q.eq("operatorId", reset.operatorId))
      .unique();
    if (
      !target ||
      (!target.units.includes(unit) && !target.units.includes("*"))
    )
      continue;
    const own = target._id === actor._id;
    const manageable =
      isManagerRole(actor.role) &&
      Number(target.operatorId) < 700 &&
      target.units.includes(unit);
    if (!own && !manageable) continue;
    rows.push(
      base({
        key: "pin:" + reset._id,
        fingerprint: reset.status + (reset.closedAt ?? ""),
        source: "pin",
        requiresAuthorization: manageable && reset.status === "pending",
        kind: "request",
        area: "acessos",
        title: "Redefinição de PIN · " + target.name,
        note:
          reset.status === "pending"
            ? "Solicitação de redefinição de PIN aguardando aprovação."
            : (reset.status === "approved"
                ? "PIN aprovado."
                : "Solicitação recusada.") +
              (reset.decisionReason ? " " + reset.decisionReason : ""),
        date: reset.closedAt || new Date(reset._creationTime).toISOString(),
        sender: target.name,
        senderId: String(target._id),
        recipient: manageable,
        sent: own,
        closed: reset.status !== "pending",
        resetId: String(reset._id),
        status: reset.status,
      }),
    );
    if (own && reset.status !== "pending")
      rows.push(
        base({
          key: "pin-result:" + reset._id,
          fingerprint: reset.status + (reset.closedAt ?? ""),
          source: "result",
          kind: "result",
          area: "acessos",
          title: "Resultado da redefinição de PIN",
          note:
            (reset.status === "approved"
              ? "Seu novo PIN foi aprovado."
              : "Sua solicitação de novo PIN foi recusada.") +
            (reset.decisionReason ? " " + reset.decisionReason : ""),
          date: reset.closedAt || new Date(reset._creationTime).toISOString(),
          sender: "Administração",
          senderId: "system",
          status: reset.status,
        }),
      );
  }
  const tasks = await ctx.db
    .query("tarefasAgenda")
    .withIndex("by_unit_data", (q) => q.eq("unit", unit))
    .collect();
  for (const task of tasks) {
    const sent = task.criadoPorOperadorId === actor._id,
      recipient = task.operadorResponsavelId === actor._id;
    const fingerprint = `${task.version ?? 0}:${task.status}:${task.atualizadaEm}`;
    const taskReceipts = receiptGroup("agenda:" + task._id, fingerprint);
    const taskReceipt = taskReceipts?.firstByOperator.get(
      task.operadorResponsavelId,
    );
    if (sent || recipient || unitScope)
      rows.push(
        base({
          key: "agenda:" + task._id,
          fingerprint,
          source: "agenda",
          kind: "task",
          area: "producao",
          title: task.titulo,
          note: `Agenda · ${task.dataReferencia.split("-").reverse().join("/")} ${task.horario ?? ""}`,
          date: task.atualizadaEm,
          sender: task.criadoPorOperadorNomeSnapshot,
          senderId: String(task.criadoPorOperadorId),
          recipient,
          sent,
          taskId: String(task._id),
          status: task.status,
          version: task.version ?? 0,
          closed: ["concluida", "cancelada"].includes(task.status),
          priority: task.prioridade === "critical" ? 0 : 1,
          recipients: [
            {
              id: String(task.operadorResponsavelId),
              name: task.operadorResponsavelNomeSnapshot,
              response:
                taskReceipt?.response ||
                (taskReceipt?.assumed
                  ? "Assumida"
                  : taskReceipt?.acknowledgedAt
                    ? "Ciente"
                    : task.status),
              date:
                taskReceipt?.responseAt ||
                taskReceipt?.acknowledgedAt ||
                task.atualizadaEm,
            },
          ],
        }),
      );
    if (sent && ["concluida", "cancelada"].includes(task.status))
      rows.push(
        base({
          key: "agenda-result:" + task._id,
          fingerprint,
          source: "result",
          kind: "result",
          area: "producao",
          title: "Resultado · " + task.titulo,
          note:
            task.status === "concluida"
              ? "Tarefa concluída na Agenda."
              : "Tarefa cancelada na Agenda.",
          date: task.atualizadaEm,
          sender: task.operadorResponsavelNomeSnapshot,
          senderId: String(task.operadorResponsavelId),
          status: task.status,
        }),
      );
    for (const r of (taskReceipts?.rows ?? []).filter((r) => r.response))
      if (isManagerRole(actor.role) || sent)
        rows.push(
          base({
            key: "return:" + task._id + ":" + r.operatorId,
            fingerprint: r.responseAt,
            source: "return",
            kind: "result",
            area: "producao",
            title: "Reencaminhamento · " + task.titulo,
            note: r.response,
            date: r.responseAt,
            sender: task.operadorResponsavelNomeSnapshot,
            senderId: String(r.operatorId),
            taskId: String(task._id),
            status: "open",
          }),
        );
  }
  const itemTasksQuery = ctx.db
    .query("orderCorrectionTasks")
    .withIndex("by_unit_time", (q) => q.eq("unit", unit))
    .order("desc")
    ;
  const itemTasks = complete ? await itemTasksQuery.collect() : await itemTasksQuery.take(501);
  for (const task of itemTasks) {
    if (
      (!complete && correctionTaskClosed(task)) ||
      !(await canReadCorrectionTask(ctx, actor, task))
    )
      continue;
    const view = await taskView(ctx, actor, task);
    if (view.status === "Pedido cancelado") continue;
    const canAct =
      view.canAuthorize ||
      view.canCorrect ||
      view.canReceive ||
      view.canDeliver;
    rows.push(
      base({
        key: `correction:${task._id}`,
        fingerprint: String(task.version),
        source: "correction",
        kind: "task",
        area: "pedidos",
        title: `Correção · ${task.number} · ${task.itemName}`,
        note: task.reason,
        date: new Date(task.updatedAt).toISOString(),
        sender: task.reported.actor.name,
        senderId: String(task.reported.actor.operatorId),
        recipient: canAct || isManagerRole(actor.role),
        sent: task.reported.actor.operatorId === actor._id,
        closed: correctionTaskClosed(task),
        canAct,
        canCorrect: view.canCorrect,
        attachmentIds: task.attachmentIds,
        requestedDate: new Date(task.reported.at).toISOString(),
        responsibleId: String(task.recipient.operatorId),
        status:
          correctionTaskClosed(task) ? "resolved" : view.requiresAuthorization && !task.authorized
            ? "correction_waiting"
            : view.status === "A entregar"
              ? "correction_delivery"
              : task.state === "corrected"
                ? "correction_check"
                : task.state === "received"
                  ? "correction_delivery"
                  : "correction_working",
        priority: 0,
        order: task.order,
        orderNumber: task.number,
        customerName: task.customer,
        correctionReason: task.reason,
        correctionItemName: task.replacementItemName ?? task.itemName,
        orderSectorLabel: task.channel,
        responsibleSectorLabel: stationNames[task.station],
        responsibleName: task.recipient.name,
        substituteForName: task.substituteForName,
        requiresAuthorization: view.canAuthorize,
        version: task.version,
      }),
    );
  }
  const separate = await canSeparate(ctx, actor, unit);
  const conferencesQuery = ctx.db
    .query("orderConferences")
    .withIndex("by_unit", (q) => q.eq("unit", unit))
    .order("desc")
    ;
  const conferences = complete ? await conferencesQuery.collect() : await conferencesQuery.take(200);
  for (const row of conferences) {
    const sent = row.sender.actor.operatorId === actor._id;
    const recipient = separate && isConferenceRecipient(row, actor);
    if (!recipient && !sent && !unitScope && !activeCorrections(row).length)
      continue;
    const source = await conferenceSource(ctx, unit, row.order);
    const customerName = source.catalogOrder
      ? (await ctx.db.get(source.catalogOrder.requestId))?.contact.name
      : source.presencialOrder?.clienteNomeSnapshot;
    const orderSectorLabel = source.presencialOrder?.encomenda
      ? "Encomendas"
      : source.destination === "delivery"
        ? "Delivery"
        : source.destination === "table"
          ? "Mesas"
          : "Balcão";
    const correction = activeCorrections(row).length
      ? await correctionView(ctx, row, actor, source)
      : null;
    const readyDeliveryReviewer = orderSectorLabel === "Delivery" && recipient &&
      hasOperationalRole(actor, ["gerente", "atendente"], unit) &&
      correction?.corrections.some((issue) => issue.readyProblem) &&
      await currentReturnStage(ctx, unit, row.order) === "Prontos";
    for (const issue of correction?.corrections ?? []) {
      const readyReview = Boolean(readyDeliveryReviewer && issue.readyProblem);
      if (!issue.visible && !readyReview && !unitScope && !(complete && (issue.reported.actor.operatorId === actor._id || issue.recipient?.operatorId === actor._id))) continue;
      rows.push(
        base({
          key: `correction:${row._id}:${issue.id}`,
          fingerprint: `${row.version}:${issue.ready}`,
          source: "correction",
          kind: "task",
          area: "pedidos",
          title: `Correção · ${source.number} · ${issue.itemName}`,
          note: `${issue.label} · ${issue.reason}`,
          date: new Date(
            issue.corrected?.fact.at ?? issue.reported.at,
          ).toISOString(),
          sender: issue.reported.actor.name,
          senderId: String(issue.reported.actor.operatorId),
          recipient: issue.visible || readyReview,
          sent: issue.reported.actor.operatorId === actor._id,
          closed: source.cancelled || (issue.ready && !readyReview),
          status: source.cancelled
            ? "cancelled"
            : issue.ready
              ? readyReview ? "correction_check" : "resolved"
              : issue.requiresReturn && !issue.authorized
                ? "correction_waiting"
                : issue.status === "Aguardando preparo" ? "correction_preparation" : "correction_working",
          priority: 0,
          order: row.order,
          orderNumber: source.number,
          customerName,
          correctionReason: issue.reason,
          correctionItemName: issue.itemName,
          orderSectorLabel,
          responsibleSectorLabel: issue.label,
          responsibleName: issue.recipient?.name,
          substituteForName:
            issue.recipient &&
            issue.recipient.operatorId !== issue.recipient.originalId
              ? issue.recipient.originalName
              : undefined,
          requiresAuthorization: issue.canAuthorize,
          canAct: issue.canAuthorize || issue.canCorrect || readyReview,
          canCorrect: issue.canCorrect,
          preparationComplete: source.items.find(item => item.key === issue.itemKey)?.prepared ??
            Boolean(issue.readyProblem && issue.itemKey === readyDeliveryBag),
          attachmentIds: issue.attachmentIds,
          requestedDate: new Date(issue.reported.at).toISOString(),
          responsibleId: issue.recipient ? String(issue.recipient.operatorId) : undefined,
          version: row.version,
        }),
      );
    }
    if (complete) for (const issue of row.corrections ?? []) {
      if (!issue.verified || (!unitScope && issue.reported.actor.operatorId !== actor._id && issue.recipient?.operatorId !== actor._id && issue.verified.actor.operatorId !== actor._id)) continue;
      rows.push(base({key: "correction:"+row._id+":"+issue.id, fingerprint:row.version+":verified", source:"correction",kind:"task",area:"pedidos",
        title:"Correção · "+source.number+" · "+issue.itemName,note:issue.reason,date:new Date(issue.verified.at).toISOString(),
        requestedDate:new Date(issue.reported.at).toISOString(),sender:issue.reported.actor.name,senderId:String(issue.reported.actor.operatorId),
        recipient:true,sent:issue.reported.actor.operatorId===actor._id,closed:true,canAct:false,attachmentIds:issue.attachmentIds,status:"resolved",version:row.version,
        order:row.order,orderNumber:source.number,customerName,orderSectorLabel,correctionItemName:issue.itemName,correctionReason:issue.reason,
        responsibleId:issue.recipient?String(issue.recipient.operatorId):undefined,responsibleName:issue.recipient?.name,deciderId:String(issue.verified.actor.operatorId)}));
    }
    if (!recipient && !sent && !unitScope) continue;
    const ready =
      source.items.length > 0 && source.items.every((item) => item.prepared);
    const checked = confirmedConference(row, source.fingerprint);
    const awaitingRelease =
      !!checked && ["pending", "claimed"].includes(row.state);
    rows.push(
      base({
        key: "fulfillment:" + row._id,
        fingerprint:
          row.version +
          ":" +
          row.state +
          ":" +
          (row.fingerprint !== source.fingerprint &&
            row.courierReview?.fingerprint !== source.fingerprint) +
          (ready ? ":ready" : ""),
        source: "fulfillment",
        kind: "task",
        area: "pedidos",
        title:
          (correction && !correction.correctionsPending
            ? "Aguardando nova conferência · "
            : awaitingRelease
              ? "Pedido conferido · "
              : "Conferência · ") + source.number,
        note: row.impediment
          ? "Impedimento: " + row.impediment
          : awaitingRelease
            ? "Conferido por " + checked.actor.name
            : row.owner
              ? "Responsável definido: " + row.owner.actor.name
              : row.designated
                ? "Conferência designada a " + row.designated.name
                : "Aguardando designação do gerente",
        date: new Date(row.updatedAt).toISOString(),
        sender: row.sender.actor.name,
        senderId: String(row.sender.actor.operatorId),
        recipient,
        sent,
        closed:
          source.cancelled ||
          (["released", "served", "picked_up"].includes(row.state) &&
            (row.fingerprint === source.fingerprint ||
              row.courierReview?.fingerprint === source.fingerprint)),
        canAct: recipient && ready && !source.cancelled && !correction?.correctionsPending && ["pending","claimed"].includes(row.state),
        responsibleId: row.owner ? String(row.owner.actor.operatorId) : row.designated ? String(row.designated.operatorId) : undefined,
        responsibleName: row.owner?.actor.name ?? row.designated?.name,
        assumed: Boolean(row.owner) || correction?.correctionsPending === true,
        status: source.cancelled
          ? "cancelled"
          : correction
            ? correction.correctionsPending
              ? "correction_pending"
              : "reconference"
            : awaitingRelease
              ? "analysis"
              : row.state === "pending"
                ? "open"
                : ["released", "served", "picked_up"].includes(row.state)
                  ? "resolved"
                  : "analysis",
        version: row.version,
        conferenceId: String(row._id),
        order: row.order,
        orderNumber: source.number,
        customerName,
        conferenceLabel: source.label,
        orderSectorLabel,
        responsibleSectorLabel: "Separação e conferência",
        conferenceReady: ready,
        conferenceResponsibleName:
          row.owner?.actor.name ?? row.designated?.name,
        conferenceSelfAssigned:
          row.designated?.operatorId === actor._id &&
          row.designatedBy?.actor.operatorId === actor._id,
        forwardedAt: new Date(row.sender.at).toISOString(),
        priority: row.impediment ? 0 : 1,
      }),
    );
    if (sent && row.impediment)
      rows.push(
        base({
          key: "fulfillment-result:" + row._id,
          fingerprint: String(row.version),
          source: "result",
          kind: "result",
          area: "pedidos",
          title: "Impedimento na conferência " + source.number,
          orderSectorLabel,
          responsibleSectorLabel: "Separação e conferência",
          order: row.order,
          orderNumber: source.number,
          customerName,
          note: row.impediment,
          date: new Date(row.updatedAt).toISOString(),
          sender: "Separação e conferência",
          senderId: "system",
          status: "open",
          recipient: true,
        }),
      );
  }
  if (unit === "matriz") {
    const manager = isManagerRole(actor.role);
    const cancellations = manager
      ? await cancellationChanges(ctx, unit)
      : await ownCancellationChanges(ctx, unit, actor._id);
    for (const change of cancellations) {
      const original = cancellationRecord(change);
      const own = change.requested.actor.operatorId === actor._id;
      const reply = own && cancellationHasResponse(change);
      const fingerprint = change.version + ":" + change.state;
      const read =
        reply &&
        Boolean(
          receiptGroup(
            "cancellation:" + change._id,
            fingerprint,
          )?.firstByOperator.get(actor._id)?.acknowledgedAt,
        );
      rows.push(
        base({
          key: "cancellation:" + change._id,
          fingerprint: change.version + ":" + change.state,
          source: "cancellation",
          kind: reply ? "result" : "request",
          area: "pedidos",
          title:
            "Cancelamento" + (original.number ? " · " + original.number : ""),
          note: [original.customer, change.reason].filter(Boolean).join(" · "),
          date: new Date(
            change.decided?.at ?? change.requested.at,
          ).toISOString(),
          sender: change.requested.actor.name,
          senderId: String(change.requested.actor.operatorId),
          recipient: manager || reply,
          sent: own,
          closed: reply ? read : change.state !== "pending",
          acknowledged: read,
          cancellationReply: reply,
          orderNumber: original.number ?? undefined,
          customerName: original.customer ?? undefined,
          orderSectorLabel: await orderSector(ctx, unit, change.order) ?? undefined,
          previousTotalCents: change.previousTotalCents,
          totalCents: change.totalCents,
          priority: change.state === "pending" ? 0 : 1,
          version: change.version,
          changeId: String(change._id),
          pendingDecision: change.state === "pending",
          requiresAuthorization: manager && change.state === "pending",
          financialAuthorization: manager && change.state === "pending",
          order: change.order,
          status: change.state,
          response: change.decisionNote ?? "",
          recipients: change.cancellationRouting
            ? [
                {
                  id: String(change.cancellationRouting.responsible.operatorId),
                  name: change.cancellationRouting.responsible.name,
                  response: change.state,
                  date: new Date(
                    change.decided?.at ?? change.requested.at,
                  ).toISOString(),
                },
              ]
            : [],
        }),
      );
    }
  }
  if (hasOperationalRole(actor, ["caixa", "gerente"], unit)) {
    for (const pending of await pendingRefunds(ctx, unit)) {
      const causes = await refundCauses(ctx, pending.record);
      const cause = causes.sort(
        (a, b) => (b.decided?.at ?? 0) - (a.decided?.at ?? 0),
      )[0];
      rows.push(
        base({
          key: `refund:${pending.record._id}`,
          fingerprint: `${pending.record.version}:${pending.stage}:${pending.amountCents}`,
          source: "refund",
          kind: "issue",
          area: "financeiro",
          title: `Devolução · Pedido ${pending.number}`,
          note: `${pending.customer} · ${pending.stage === "refund" ? "Devolver" : "A conferir"} ${formatPaymentCents(pending.amountCents)}`,
          date: new Date(
            cause?.decided?.at ?? pending.record.updatedAt,
          ).toISOString(),
          sender: cause?.decided?.actor.name ?? "Não informado",
          senderId: String(cause?.decided?.actor.operatorId ?? ""),
          recipient: true,
          sent: cause?.requested.actor.operatorId === actor._id,
          closed: false,
          acknowledged: false,
          priority: 0,
          version: pending.record.version,
          pendingFinance: true,
          financialRecordId: String(pending.record._id),
          orderNumber: pending.number,
          customerName: pending.customer,
          orderSectorLabel: await orderSector(ctx, unit, pending.record.order) ?? undefined,
          order: pending.record.order,
          status:
            pending.stage === "refund" ? "refund_pending" : "refund_check",
          recipients: [],
        }),
      );
    }
  }
  const refundChanges = await ownRefundChanges(ctx, unit, actor._id);
  const refundEvents = new Set<string>();
  for (let offset = 0; offset < refundChanges.length; offset += 16) {
    const results = await Promise.all(
      refundChanges.slice(offset, offset + 16).map(async (change) => ({
        change,
        result: await refundResult(ctx, change),
      })),
    );
    for (const { change, result } of results) {
      if (
        !result ||
        result.checked.actor.operatorId === actor._id ||
        refundEvents.has(result.eventId)
      )
        continue;
      refundEvents.add(result.eventId);
      const key = `refund-result:${result.eventId}`,
        fingerprint = `completed:${result.eventId}`;
      const read = Boolean(
        receiptGroup(key, fingerprint)?.firstByOperator.get(actor._id)
          ?.acknowledgedAt,
      );
      rows.push(
        base({
          key,
          fingerprint,
          source: "refund",
          kind: "result",
          area: "financeiro",
          title: `Devolução conferida${result.number ? ` · Pedido ${result.number}` : ""}`,
          note: `${result.customer ?? ""} · Devolvido ${formatPaymentCents(result.amountCents)}`,
          date: new Date(result.checked.at).toISOString(),
          sender: result.checked.actor.name,
          senderId: String(result.checked.actor.operatorId),
          recipient: true,
          sent: change.requested.actor.operatorId === actor._id,
          closed: read,
          acknowledged: read,
          priority: 1,
          version: change.version,
          refundReply: true,
          refundChangeId: String(change._id),
          financialRecordId: String(result.recordId),
          order: change.order,
          status: "refund_completed",
          recipients: [],
        }),
      );
    }
  }
  if (isManagerRole(actor.role)) {
    for (const { alert, dispatch, number } of await pendingDeliveryAlerts(
      ctx,
      unit,
    )) {
      const original =
        dispatch.order.kind === "catalog"
          ? await ctx.db.get(dispatch.order.requestId)
          : await ctx.db.get(dispatch.order.pedidoId);
      const customerName =
        original?.unit === unit
          ? "contact" in original
            ? original.contact.name
            : original.clienteNomeSnapshot
          : undefined;
      rows.push(
        base({
          key: `delivery-pending:${alert._id}`,
          fingerprint: alert.fingerprint,
          source: "delivery_pending",
          kind: "issue",
          area: "pedidos",
          title: `Recebimento pendente · ${number}`,
          note: `${dispatch.assignedName} ainda não confirmou o recebimento. Encaminhado há pelo menos 5 minutos.`,
          date: new Date(alert.escalatedAt!).toISOString(),
          sender: "Delivery",
          senderId: "system",
          status: "delivery_receipt_pending",
          priority: 0,
          order: dispatch.order,
          orderNumber: number,
          customerName,
          orderSectorLabel: "Delivery",
        }),
      );
    }
  }
  return rows.map((e) => {
    // Cancellation state belongs exclusively to orderChanges.decide. Reading or
    // acknowledging its arrival cannot become a second business decision.
    if (e.source === "cancellation" || e.source === "refund") return e;
    const r = receiptGroup(e.key, e.fingerprint)?.firstByOperator.get(
      actor._id,
    );
    return {
      ...e,
      acknowledged:
        Boolean(r?.acknowledgedAt) ||
        (e.conferenceDifference === true &&
          noticeReceipts.some(
            (n) =>
              n.operatorId === actor._id &&
              n.key === e.key &&
              n.fingerprint === e.fingerprint,
          )),
      assumed: r?.assumed ?? e.assumed,
      archived: r?.archived ?? false,
      response: r?.response || e.response,
    };
  });
}
function actionable(e: CentralEntry) {
  // An old arrival receipt is not a business decision and cannot hide its request.
  if (e.requiresAuthorization) return e.recipient && !e.closed;
  if (e.source === "refund")
    return (
      e.recipient &&
      !e.closed &&
      (e.pendingFinance === true || (e.refundReply === true && !e.acknowledged))
    );
  if (e.source === "cancellation")
    return (
      e.recipient &&
      !e.closed &&
      (e.pendingDecision === true ||
        (e.cancellationReply === true && !e.acknowledged))
    );
  return (
    e.recipient &&
    !e.closed &&
    !e.archived &&
    !(e.kind === "notice" || e.kind === "result"
      ? e.acknowledged
      : e.assumed || e.acknowledged)
  );
}
function conferenceArrivalAvailable(entry: CentralEntry) {
  if (entry.source !== "fulfillment") return true;
  if (entry.note.startsWith("Impedimento: ")) return true;
  return entry.conferenceReady === true && !entry.conferenceSelfAssigned;
}
function panelGroup(e: CentralEntry, unit: string) {
  if (unit === "matriz" && e.source === "cancellation" && e.pendingDecision)
    return "cancellations";
  if (unit === "matriz" && e.source === "refund" && e.pendingFinance)
    return "refunds";
  return "other";
}
function distributed(rows: CentralEntry[]) {
  const result: CentralEntry[] = [];
  // Keep matters awaiting response ahead of ongoing work, while giving every area space.
  for (const pending of [true, false]) {
    const queues = Object.keys(attentionAreaLabels).map((area) =>
      rows.filter((e) => e.area === area && actionable(e) === pending),
    );
    while (queues.some((q) => q.length))
      for (const queue of queues) {
        const item = queue.shift();
        if (item) result.push(item);
      }
  }
  return result;
}
function trackedOrderChanges(
  ctx: QueryCtx,
  unit: "matriz",
  order: BasketOrder,
  actor: Actor,
) {
  const rows = ctx.db
    .query("orderChanges")
    .withIndex("by_order", (q) =>
      q.eq("unit", unit).eq("orderKey", dispatchKey(order)),
    );
  return rows.filter((q) =>
    q.and(
      q.neq(q.field("cancelAll"), true),
      isManagerRole(actor.role)
        ? true
        : q.eq(q.field("requested.actor.operatorId"), actor._id),
    ),
  );
}

function trackedOrderCorrections(
  ctx: QueryCtx,
  unit: string,
  order: BasketOrder,
  actor: Actor,
) {
  const rows = ctx.db
    .query("orderCorrectionTasks")
    .withIndex("by_order", (q) =>
      q.eq("unit", unit).eq("orderKey", conferenceKey(order)),
    );
  return isManagerRole(actor.role)
    ? rows
    : rows.filter((q) =>
        q.or(
          q.eq(q.field("reported.actor.operatorId"), actor._id),
          q.eq(q.field("recipient.operatorId"), actor._id),
        ),
      );
}

export const requestTrackingLink = query({
  args: { ...scope, order: basketOrder },
  handler: async (ctx, { credential, unit, order }) => {
    const actor = await access(ctx, credential, unit);
    if (!(await orderSector(ctx, unit, order))) return false;
    return Boolean(
      (unit === "matriz" &&
        (await trackedOrderChanges(ctx, unit, order, actor).first())) ||
      (await trackedOrderCorrections(ctx, unit, order, actor).first()),
    );
  },
});

export const requestTrackingCard = query({
  args: { ...scope, order: basketOrder },
  handler: async (ctx, { credential, unit, order }) => {
    const actor = await access(ctx, credential, unit);
    let pending: string | null = null;
    let hasResolved = false;
    if (!(await orderSector(ctx, unit, order))) return { pending, hasResolved };

    if (unit === "matriz") {
      const [active, resolved] = await Promise.all([
        trackedOrderChanges(ctx, unit, order, actor)
          .filter((q) => q.eq(q.field("state"), "pending"))
          .first(),
        trackedOrderChanges(ctx, unit, order, actor)
          .filter((q) => q.neq(q.field("state"), "pending"))
          .first(),
      ]);
      if (active) pending = "Alteração aguardando autorização";
      hasResolved = resolved !== null;
    }

    if (pending && hasResolved) return { pending, hasResolved };
    for await (const task of trackedOrderCorrections(ctx, unit, order, actor).order("desc")) {
      const closed = correctionTaskClosed(task);
      if (closed ? hasResolved : pending) continue;
      if (!(await canReadCorrectionTask(ctx, actor, task))) continue;
      if (closed) {
        hasResolved = true;
      } else {
        const view = await taskView(ctx, actor, task);
        pending = `Correção · ${view.status}`;
      }
      if (pending && hasResolved) break;
    }
    return { pending, hasResolved };
  },
});

export const requestTrackingSignals = query({
  args: { ...scope, sector: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args.credential, args.unit);
    const unit = args.unit;
    const [changes, corrections] = await Promise.all([
      unit === "matriz"
        ? ctx.db
            .query("orderChanges")
            .withIndex("by_requester", (q) =>
              q.eq("unit", unit).eq("requested.actor.operatorId", actor._id),
            )
            .filter((q) => q.neq(q.field("cancelAll"), true))
            .order("desc")
            .take(100)
        : [],
      ctx.db
        .query("orderCorrectionTasks")
        .withIndex("by_requester", (q) =>
          q.eq("unit", unit).eq("reported.actor.operatorId", actor._id),
        )
        .order("desc")
        .take(100),
    ]);
    const selected = await Promise.all(
      changes.map(async (change) => {
        const sector = await orderSector(ctx, unit, change.order);
        if (
          !sector ||
          (args.sector &&
            (args.sector === "Caixa"
              ? change.previousTotalCents === change.totalCents
              : args.sector !== sector))
        )
          return null;
        return {
          key: `authorization:${change._id}`,
          fingerprint: `${change.version}:${change.state}`,
          closed: change.state !== "pending",
        };
      }),
    );
    return {
      actorId: actor._id,
      items: [
        ...selected.filter((item) => item !== null),
        ...corrections
          .filter(
            (task) =>
              !args.sector ||
              args.sector === "Produção" ||
              task.channel === args.sector,
          )
          .map((task) => ({
            key: `correction:${task._id}`,
            fingerprint: String(task.version),
            closed: correctionTaskClosed(task),
          })),
      ],
    };
  },
});

/** One authorized projection for the badge and cards; reading never acknowledges. */
export const pendingQueue = query({
 args: { ...scope, sector: v.optional(v.string()), view: v.union(v.literal("mine"), v.literal("sector")),
   homeModule: v.optional(v.union(v.literal("Caixa"), v.literal("Presencial"), v.literal("Delivery"), v.literal("Produção"))),
   filters: v.optional(requestTrackingFilters), urgent: v.optional(v.boolean()),
   type: v.optional(v.union(v.literal("all"), v.literal("correction"), v.literal("authorization"), v.literal("cancellation"), v.literal("refund"), v.literal("other"))),
   order: v.optional(basketOrder), limit: v.optional(v.number()) },
 handler: async (ctx, args) => {
   const actor = await access(ctx, args.credential, args.unit);
   const manager = isManagerRole(actor.role);
   const sectorView = !args.homeModule && (manager || args.sector === "Produção");
   if (args.view === "sector" && !sectorView) fail("Acesso ao setor indisponível.");
   const all = await entries(ctx, actor, args.unit, manager, true);
   // A requester also follows their own changes, without gaining decision rights.
   if (!manager && args.unit === "matriz") {
     const own = await ctx.db.query("orderChanges").withIndex("by_requester", q => q.eq("unit", "matriz").eq("requested.actor.operatorId", actor._id)).collect();
     for (const change of own) {
       if (change.cancelAll || all.some(e => e.key === "authorization:" + change._id)) continue;
       const original = await changeSource(ctx, "matriz", change.order);
       all.push(base({key: "authorization:" + change._id, fingerprint: change.version + ":" + change.state,
         source:"authorization",kind:"request",area:"pedidos",title:authorizationTitle(change),note:change.reason,
         date:new Date(change.decided?.at ?? change.requested.at).toISOString(),requestedDate:new Date(change.requested.at).toISOString(),
         sender:change.requested.actor.name,senderId:String(actor._id),sent:true,recipient:false,canAct:false,
         closed:change.state !== "pending",status:change.state,version:change.version,changeId:String(change._id),order:change.order,
         orderNumber:original.number,customerName:original.customer,orderSectorLabel:await orderSector(ctx,"matriz",change.order) ?? undefined,
         previousTotalCents:change.previousTotalCents,totalCents:change.totalCents,response:change.decisionNote ?? ""}));
     }
   }
   const enriched: PendingEntry[] = [];
   const stages = new Map<string, string | null>();
   for (const entry of all) {
     let stage: string | undefined;
     if (entry.order && args.filters?.stage) {
       const key = JSON.stringify(entry.order);
       if (!stages.has(key)) stages.set(key, await trackingStage(ctx,args.unit,entry.order));
       stage = stages.get(key) ?? undefined;
     }
     enriched.push({...entry, stage, canAct: entry.canAct ?? (!entry.closed && entry.recipient &&
       (entry.requiresAuthorization === true || !["correction","fulfillment","delivery_pending"].includes(entry.source)))});
   }
   const context = {actorId:String(actor._id), view:args.view,
     sector:args.homeModule ? undefined : args.sector,
     orderKey:args.order ? JSON.stringify(args.order) : undefined};
   const scopeRows = selectPendingEntries(enriched, context);
   const pageRows = selectPendingEntries(enriched,{...context, type:args.type,
     urgent:args.homeModule ? undefined : args.urgent, filters:args.filters});
   const belongsToModule = (entry: PendingEntry) => !args.homeModule || cashierHomeModule(entry) === args.homeModule;
   const groupedScope = groupPendingEntries(scopeRows).filter(belongsToModule);
   const groupedPage = groupPendingEntries(pageRows, args.filters?.status === "closed" ? scopeRows.filter(pendingClosed) : scopeRows)
     .filter(entry => belongsToModule(entry) && (!args.homeModule || !args.urgent || entry.priority === 0));
   const limit = Math.max(20, Math.floor(args.limit ?? 20));
   return {actorId:String(actor._id),canSeeSector:sectorView,openCount:groupedScope.filter(e=>!pendingClosed(e)).length,
     urgentCount:groupedScope.filter(e=>!pendingClosed(e) && e.priority===0).length,
     page:groupedPage.slice(0,limit),hasMore:groupedPage.length>limit};
 }
});

async function deliveryPendingStage(ctx: QueryCtx, unit: string, order: BasketOrder) {
  const journey = await readServiceJourney(ctx, unit, order);
  if (!journey) return null;
  const presencial = order.kind === "presencial" ? await ctx.db.get(order.pedidoId) : null;
  const orderStage = order.kind === "presencial"
    ? presencial && pdvDeliveryStage(presencial, journey.stage)
    : journey.stage === "delivered" ? "ready" : journey.stage;
  if (orderStage === "delivery" && journey.deliveryFollowUp) return "settlement";
  if (orderStage === "received" || orderStage === "preparing" || orderStage === "ready" ||
      orderStage === "delivery" || orderStage === "completed") return orderStage;
  return null;
}

async function deliveryOrderExceptions(ctx: QueryCtx, unit: string, actor: Actor) {
  const mayCheck = hasOperationalRole(actor, ["gerente", "caixa"], unit);
  const [locations, problems, delivered] = await Promise.all([
    isManagerRole(actor.role) ? ctx.db.query("orderDeliveryLocations")
      .withIndex("by_unit_state", (q) => q.eq("unit", unit).eq("suggestion.state", "pending")).collect() : [],
    ctx.db.query("orderDispatches").withIndex("by_unit_state_time", (q) => q.eq("unit", unit))
      .filter((q) => q.neq(q.field("issue"), undefined)).collect(),
    mayCheck ? ctx.db.query("orderDispatches").withIndex("by_unit_state_time", (q) => q.eq("unit", unit).eq("state", "delivered"))
      .filter((q) => q.and(q.neq(q.field("storeReturn"), undefined), q.eq(q.field("issue"), undefined))).collect() : [],
  ]);
  const address = locations.flatMap((row) => {
    const suggestion = row.suggestion;
    if (!suggestion) return [];
    return [base({ key: `delivery-address:${row._id}:${suggestion.submitted.at}`, fingerprint: String(row.version),
      source: "delivery_pending", kind: "issue", area: "pedidos", title: "Endereço da entrega", note: suggestion.reference,
      date: new Date(suggestion.submitted.at).toISOString(), sender: suggestion.submitted.actor.name,
      senderId: String(suggestion.submitted.actor.operatorId), status: "delivery_address_review", order: row.order })];
  });
  const issues = problems.map((row) => base({ key: `delivery-issue:${row._id}`, fingerprint: String(row.version),
    source: "delivery_pending", kind: "issue", area: "pedidos", title: "Pendência de entrega", note: row.issue!,
    date: new Date(row.delivered?.at ?? row.departed?.at ?? row.assigned.at).toISOString(), sender: row.assignedName,
    senderId: String(row.assignedTo), status: "dispatch_issue", order: row.order, priority: 0 }));
  const settlements = await Promise.all(delivered.map(async (row) => {
    const record = await financialRecord(ctx, unit, row.order);
    if (!record?.presented || !record.receipt || record.issue || !settlementRequired(record) ||
        (record.saleId && ((!record.adjustmentVersion && !record.paymentReview) || record.state !== "pending"))) return null;
    const source = await financialSource(ctx, unit, row.order);
    if (!source.delivery || source.cancelled || netReceived(record) !== source.totalCents) return null;
    const equipment = await settlementEquipmentStatus(ctx, unit, row.order);
    if (equipment.some((item) => (item.status === "ready" || item.status === "pending") &&
        item.orders.some((order) => order.key === row.orderKey))) return null;
    const presented = record.presented.fact;
    return base({ key: `delivery-settlement:${record._id}:${presented.at}`, fingerprint: String(record.version),
      source: "delivery_pending", kind: "issue", area: "financeiro", title: "Conferência do acerto", note: "Acerto apresentado para conferência.",
      date: new Date(presented.at).toISOString(), sender: presented.actor.name,
      senderId: String(presented.actor.operatorId), status: "delivery_settlement_check", order: row.order });
  }));
  return [...address, ...issues, ...settlements.filter((entry) => entry !== null)];
}

function operationalAttentionEntry(
  fields: Pick<AttentionEntry, "key" | "source" | "area" | "title" | "date" | "canAct"> & Partial<AttentionEntry>,
): AttentionEntry {
  return {
    ...base({
      fingerprint: fields.key,
      kind: "issue",
      note: "",
      sender: "Sistema",
      senderId: "system",
      status: "pending",
      ...fields,
    }),
    canAct: fields.canAct,
    ...(fields.action ? { action: fields.action } : {}),
    ...(fields.waiting !== undefined ? { waiting: fields.waiting } : {}),
  };
}

async function attentionDeliveryRows(ctx: QueryCtx, unit: string, actor: Actor): Promise<AttentionEntry[]> {
  const front = hasOperationalRole(actor, ["atendente", "gerente"], unit);
  const cash = hasOperationalRole(actor, ["caixa", "gerente"], unit);
  const courier = hasOperationalRole(actor, ["delivery"], unit);
  if (unit !== "matriz" || (!front && !cash && !courier)) return [];
  const [assigned, delivered, exceptions, terminals] = await Promise.all([
    ctx.db.query("orderDispatches").withIndex("by_unit_state_time", q => q.eq("unit", unit).eq("state", "assigned")).collect(),
    ctx.db.query("orderDispatches").withIndex("by_unit_state_time", q => q.eq("unit", unit).eq("state", "delivered"))
      .filter(q => q.and(q.eq(q.field("storeReturn"), undefined), q.eq(q.field("cancelledReturn"), undefined))).collect(),
    front || cash ? deliveryOrderExceptions(ctx, unit, actor) : [],
    cash ? ctx.db.query("paymentTerminals").withIndex("by_unit", q => q.eq("unit", unit)).collect() : [],
  ]);
  const result: AttentionEntry[] = exceptions.flatMap(entry => {
    if (entry.status === "delivery_settlement_check" && !cash) return [];
    if (entry.status === "dispatch_issue" && !front) return [];
    return [{ ...entry, canAct: true }];
  });
  for (const row of assigned) {
    const own = courier && row.assignedTo === actor._id;
    if (!front && !own) continue;
    const delivery = await deliveryContext(ctx, row._id);
    if (!delivery || delivery.proof.confirmed || delivery.proof.refused) continue;
    result.push(operationalAttentionEntry({
      key: "delivery-receipt:" + row._id,
      fingerprint: delivery.proof.fingerprint,
      source: "delivery_pending", area: "pedidos", status: "delivery_receipt_pending",
      title: "Aguardando recebimento do entregador",
      note: "A saída depende da confirmação de recebimento do pedido.",
      date: new Date(row.assigned.at).toISOString(),
      order: row.order, orderNumber: delivery.number,
      responsibleId: String(row.assignedTo), responsibleName: row.assignedName,
      orderSectorLabel: "Delivery", canAct: front || own, waiting: !own,
      priority: Date.now() - row.assigned.at >= 5 * 60_000 ? 0 : 1,
      action: { kind: "courier", id: row.assignedTo, version: row.version },
    }));
  }
  for (const row of delivered) {
    const own = courier && row.assignedTo === actor._id;
    if (!front && !cash && !own) continue;
    const source = await financialSource(ctx, unit, row.order).catch((error: unknown) => {
      if (error instanceof ConvexError && error.data === "finance_unavailable") return null;
      throw error;
    });
    if (!source?.delivery || source.cancelled ||
        await financialCompletion(ctx, unit, row.order, undefined, source)) continue;
    result.push(operationalAttentionEntry({
      key: "delivery-return:" + row._id, fingerprint: String(row.version), version: row.version,
      source: "delivery_pending", area: "pedidos", status: "delivery_return_pending",
      title: "Retorno à loja pendente", note: "Registre a chegada da saída na loja.",
      date: new Date(row.delivered?.at ?? row.assigned.at).toISOString(),
      order: row.order, orderNumber: source.number, orderSectorLabel: "Delivery",
      responsibleId: String(row.assignedTo), responsibleName: row.assignedName,
      canAct: own, waiting: !own, action: { kind: "route" },
    }));
  }
  for (const row of terminals) {
    const requested = row.custody?.returnRequested;
    if (!requested || row.handoff || !row.holderId) continue;
    result.push(operationalAttentionEntry({
      key: "terminal-return:" + row._id, fingerprint: String(row.version), version: row.version,
      source: "delivery_pending", area: "pedidos", status: "terminal_return_pending",
      title: "Devolução de maquineta pendente",
      note: [row.name, "Terminal " + row.terminalNumber, row.holderName].filter(Boolean).join(" · "),
      date: new Date(requested.at).toISOString(),
      responsibleSectorLabel: "Caixa", canAct: true, action: { kind: "terminal", id: row._id },
    }));
  }
  return result;
}

async function attentionFinancialRows(ctx: QueryCtx, unit: string, actor: Actor): Promise<AttentionEntry[]> {
  if (unit !== "matriz" || !hasOperationalRole(actor, ["caixa", "gerente"], unit)) return [];
  const result: AttentionEntry[] = [];
  const current = await attentionCashShift(ctx, unit, actor);
  const shift = current?.shift;
  const review = shift?.differenceReview;
  if (current && shift && review && shift.status === "open" && !review.approved) {
    result.push(operationalAttentionEntry({
      key: "cash-difference:" + shift._id, fingerprint: review.id,
      source: "message", area: "financeiro", status: "cash_difference_pending",
      title: "Diferença no fechamento", note: review.reason,
      date: new Date(review.submitted.at).toISOString(),
      responsibleSectorLabel: "Gestão", canAct: current.canApproveDifference,
      action: { kind: "difference", shiftId: shift._id, differenceId: review.id,
        expected: review.expectedCents, counted: review.countedCents,
        lines: review.lines.map(line => ({
          label: [line.name, line.employee?.name].filter(Boolean).join(" · "), cents: line.cents,
        })),
      },
    }));
  }
  if (current && shift?.status === "closing") for (const transfer of shift.transfers) {
    if (transfer.confirmed || (transfer.destination !== "handoff" && transfer.destination !== "safe")) continue;
    const handover = transfer.destination === "handoff";
    result.push(operationalAttentionEntry({
      key: "cash-close:" + shift._id + ":" + transfer.destination,
      source: "message", area: "financeiro", status: "cash_transfer_pending",
      title: handover ? "Repasse de turno pendente" : "Recebimento no cofre pendente",
      date: new Date(shift.counted?.fact.at ?? shift.opened.at).toISOString(),
      responsibleName: transfer.recipient?.name, responsibleSectorLabel: handover ? "Caixa" : "Gestão",
      canAct: current.canConfirm(transfer),
      action: { kind: "cashTransfer", shiftId: shift._id, destination: transfer.destination, cents: transfer.amountCents },
    }));
  }
  for (const { clientId, client, account } of await attentionOverdueAccounts(ctx, unit, Date.now())) {
    result.push(operationalAttentionEntry({
      key: "receivable:" + clientId + ":" + account.key, fingerprint: account.fingerprint,
      source: "message", area: "financeiro", status: "receivable_overdue",
      title: "Conta em atraso", note: client, date: new Date(account.dueAt!).toISOString(),
      responsibleSectorLabel: "Caixa", order: account.order, orderNumber: account.number,
      canAct: !account.blocked, action: { kind: "receivable", clientId, accountKey: account.key, cents: account.balanceCents },
    }));
  }
  return result;
}

export const attentionBlocks = query({
  args: {
    ...scope,
    group: v.optional(v.union(v.literal("orders"), v.literal("delivery"), v.literal("cash"), v.literal("team"), v.literal("catalog"))),
    filter: v.union(v.literal("open"), v.literal("urgent"), v.literal("waiting")),
    limit: v.optional(v.number()),
    offset: v.optional(v.number()),
    shiftOnly: v.optional(v.boolean()),
    refreshMinute: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args.credential, args.unit);
    const manager = isManagerRole(actor.role);
    const [central, delivery, financial, printing] = await Promise.all([
      entries(ctx, actor, args.unit, manager, true, !args.shiftOnly),
      attentionDeliveryRows(ctx, args.unit, actor),
      attentionFinancialRows(ctx, args.unit, actor),
      args.shiftOnly && args.unit === "matriz" && hasOperationalRole(actor, ["caixa", "gerente"], args.unit)
        ? equipmentPrintSummary(ctx, args.unit) : null,
    ]);
    const rows: AttentionEntry[] = central.flatMap(entry => {
      if (entry.status === "delivery_receipt_pending" || (!manager && !entry.recipient && !entry.sent)) return [];
      if (args.shiftOnly && !isShiftAttention(entry)) return [];
      const canAct = entry.canAct ?? (!entry.closed &&
        (entry.source === "agenda" ? manager || entry.sent || entry.recipient :
          entry.recipient && !["correction", "fulfillment", "delivery_pending"].includes(entry.source)));
      return [{ ...entry, canAct }];
    });
    if (printing?.station.enabled && !printing.station.online && printing.pendingJobs > 0) {
      financial.push(operationalAttentionEntry({
        key: "printer-offline:" + printing.station.id, source: "message", area: "financeiro",
        title: "Impressora offline com fila pendente", status: "printer_offline",
        note: printing.station.label, date: new Date(printing.station.lastSeenAt ?? 0).toISOString(),
        responsibleSectorLabel: "Caixa", canAct: true, priority: 0,
        action: { kind: "printer", pendingJobs: printing.pendingJobs },
      }));
    }
    const limit = Number.isSafeInteger(args.limit) ? Math.max(5, Math.min(30, args.limit!)) : 10;
    const offset = Number.isSafeInteger(args.offset) ? Math.max(0, args.offset!) : 0;
    return projectAttention([...rows, ...delivery, ...financial], args.group, args.filter, limit, offset, args.shiftOnly);
  },
});

export const deliveryPendencies = query({
  args: scope,
  handler: async (ctx, { credential, unit }) => {
    const actor = await access(ctx, credential, unit);
    if (unit !== "matriz" || !hasOperationalRole(actor, ["atendente", "gerente"], unit))
      fail("Acesso negado.");
    const entriesByKey = new Map<string, CentralEntry>();
    const [centralRows, deliveryRows] = await Promise.all([
      entries(ctx, actor, unit, false, true), deliveryOrderExceptions(ctx, unit, actor),
    ]);
    for (const entry of [...centralRows, ...deliveryRows]) {
      if (!entry.recipient || pendingClosed(entry)) continue;
      const response = entry.conferenceDifference || entry.cancellationReply || entry.refundReply;
      const needsAction = response || (entry.kind !== "notice" && entry.kind !== "result");
      if (needsAction && (entry.canAct ?? actionable(entry))) entriesByKey.set(entry.key, entry);
    }
    const active = [...entriesByKey.values()].sort((a, b) => a.priority - b.priority || b.date.localeCompare(a.date));
    const orders = new Map<string, Promise<{
      sector: string | undefined;
      stage: Awaited<ReturnType<typeof deliveryPendingStage>>;
    }>>();
    const projected = await Promise.all(active.map(async (entry) => {
      const { order } = entry;
      if (!order) return { entry, stage: null };
      const key = dispatchKey(order);
      if (!orders.has(key)) {
        orders.set(key, (async () => {
          const sector = await orderSector(ctx, unit, order);
          return { sector, stage: sector === "Delivery" ? await deliveryPendingStage(ctx, unit, order) : null };
        })());
      }
      const { sector, stage } = (await orders.get(key))!;
      if (entry.source === "delivery_pending" && !stage) return { entry: { ...entry, orderSectorLabel: "Delivery" }, stage: null };
      return { entry: { ...entry, orderSectorLabel: sector ?? entry.orderSectorLabel }, stage };
    }));
    return {
      actorId: String(actor._id),
      byStage: projected.flatMap(({ entry, stage }) => stage ? [{ entry, stage }] : []),
      other: projected.flatMap(({ entry, stage }) =>
        !stage && entry.orderSectorLabel !== "Delivery" ? [entry] : []),
    };
  },
});

export const requestTrackingCollaborators = query({
  args: scope,
  handler: async (ctx, args) => {
    const actor = await access(ctx, args.credential, args.unit);
    const operators = await ctx.db.query("operators").collect();
    return operators
      .filter(
        (operator) =>
          (operator.active || isManagerRole(actor.role)) &&
          (operator.units.includes(args.unit) ||
            operator.units.includes("*")) &&
          (operationalRoles as readonly string[]).includes(operator.role),
      )
      .map((operator) => ({
        id: operator._id,
        name: operator.name,
        code: operator.operatorId,
      }))
      .sort(
        (a, b) =>
          a.name.localeCompare(b.name, "pt-BR") || a.code.localeCompare(b.code),
      );
  },
});

async function trackingStage(ctx: QueryCtx, unit: string, order: BasketOrder) {
  if (order.kind === "presencial") {
    const source = await ctx.db.get(order.pedidoId);
    if (!source || source.unit !== unit) return null;
    if (source.encomenda)
      return encomendaStageNames[await encomendaStageFor(ctx, source)];
  } else {
    const source = await ctx.db.get(order.requestId);
    if (!source || source.unit !== unit) return null;
  }
  return currentReturnStage(ctx, unit, order);
}

export const requestTracking = query({
  args: {
    ...scope,
    view: v.union(v.literal("mine"), v.literal("sector")),
    source: v.union(v.literal("change"), v.literal("correction")),
    sector: v.optional(v.string()),
    order: v.optional(basketOrder),
    filters: v.optional(requestTrackingFilters),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args.credential, args.unit);
    const manager = isManagerRole(actor.role);
    const mine = args.view === "mine";
    const filters: typeof args.filters = args.order
      ? { status: args.filters?.status }
      : args.filters;
    const period =
      filters?.from || filters?.through
        ? deliveryPeriod({
            from: filters.from ?? filters.through,
            through: filters.through ?? filters.from,
          })
        : null;
    const withinPeriod = <T extends GenericTableInfo>(
      q: FilterBuilder<T>,
      time: ExpressionOrValue<number>,
    ) =>
      q.and(
        filters?.from && period ? q.gte(time, period.start) : true,
        filters?.through && period ? q.lt(time, period.end) : true,
      );
    const stageCache = new Map<string, ReturnType<typeof trackingStage>>();
    const stageOf = (order: BasketOrder) => {
      const key = dispatchKey(order);
      let stage = stageCache.get(key);
      if (!stage) {
        stage = trackingStage(ctx, args.unit, order);
        stageCache.set(key, stage);
      }
      return stage;
    };
    if (args.paginationOpts.numItems < 1 || args.paginationOpts.numItems > 50)
      fail("Página inválida.");
    if (args.source === "change") {
      const unit = args.unit;
      if (unit !== "matriz" || (!args.order && !mine && !manager))
        return { page: [], isDone: true, continueCursor: "" };
      const changes = args.order
        ? trackedOrderChanges(ctx, unit, args.order, actor)
        : mine
          ? ctx.db
              .query("orderChanges")
              .withIndex("by_requester", (q) =>
                q.eq("unit", unit).eq("requested.actor.operatorId", actor._id),
              )
          : ctx.db
              .query("orderChanges")
              .withIndex("by_state", (q) => q.eq("unit", unit));
      const result = await changes
        .filter((q) =>
          q.and(
            q.neq(q.field("cancelAll"), true),
            !period
              ? true
              : filters?.date === "updated"
                ? q.or(
                    q.and(
                      q.neq(q.field("decided.at"), undefined),
                      withinPeriod(
                        q,
                        q.field("decided.at") as ExpressionOrValue<number>,
                      ),
                    ),
                    q.and(
                      q.eq(q.field("decided.at"), undefined),
                      withinPeriod(q, q.field("requested.at")),
                    ),
                  )
                : withinPeriod(q, q.field("requested.at")),
            filters?.status === "active"
              ? q.eq(q.field("state"), "pending")
              : filters?.status === "closed"
                ? q.neq(q.field("state"), "pending")
                : true,
            filters?.result === "corrected"
              ? false
              : filters?.result === "applied"
                ? q.eq(q.field("state"), "approved")
                : filters?.result === "rejected"
                  ? q.eq(q.field("state"), "rejected")
                  : true,
            filters?.person
              ? q.eq(
                  q.field(
                    filters.role === "decider" || filters.role === "owner"
                      ? "decided.actor.operatorId"
                      : "requested.actor.operatorId",
                  ),
                  filters.person,
                )
              : true,
          ),
        )
        .order("desc")
        .paginate(args.paginationOpts);
      const page = await Promise.all(
        result.page.map(async (change) => {
          const sector = await orderSector(ctx, args.unit, change.order);
          if (
            !sector ||
            (!args.order &&
              args.sector &&
              (args.sector === "Caixa"
                ? change.totalCents === change.previousTotalCents
                : args.sector !== sector))
          )
            return null;
          const stage = await stageOf(change.order);
          if (filters?.stage && filters.stage !== stage) return null;
          const order = await changeSource(ctx, args.unit, change.order);
          return {
            key: `authorization:${change._id}`,
            order: change.order,
            sector,
            stage,
            closed: change.state !== "pending",
            orderNumber: order.number,
            title: authorizationTitle(change),
            note: change.reason,
            status:
              change.state === "pending"
                ? "Aguardando decisão da gerência"
                : change.state === "approved"
                  ? "Aplicada"
                  : "Recusada",
            requester: change.requested.actor.name,
            responsible: change.decided?.actor.name ?? "Gerência",
            requestedAt: change.requested.at,
            updatedAt: change.decided?.at ?? change.requested.at,
            response: change.decisionNote ?? "",
            effect:
              change.state === "pending"
                ? "A alteração aguarda decisão da gerência."
                : change.state === "approved"
                  ? "A alteração foi aplicada ao pedido."
                  : "A solicitação foi encerrada sem aplicar a mudança.",
            canOpen: manager && change.state === "pending",
          };
        }),
      );
      return { ...result, page: page.filter((item) => item !== null) };
    }
    const tasks = args.order
      ? trackedOrderCorrections(ctx, args.unit, args.order, actor)
      : mine
        ? ctx.db
            .query("orderCorrectionTasks")
            .withIndex("by_requester", (q) =>
              q
                .eq("unit", args.unit)
                .eq("reported.actor.operatorId", actor._id),
            )
        : manager
          ? ctx.db
              .query("orderCorrectionTasks")
              .withIndex("by_unit_time", (q) => q.eq("unit", args.unit))
          : ctx.db
              .query("orderCorrectionTasks")
              .withIndex("by_recipient", (q) =>
                q.eq("unit", args.unit).eq("recipient.operatorId", actor._id),
              );
    const result = await tasks
      .filter((q) =>
        q.and(
          filters?.result === "applied" || filters?.result === "rejected"
            ? false
            : true,
          !args.order && args.sector && args.sector !== "Produção"
            ? q.eq(q.field("channel"), args.sector)
            : true,
          !period
            ? true
            : withinPeriod(
                q,
                q.field(
                  filters?.date === "updated" ? "updatedAt" : "reported.at",
                ),
              ),
          filters?.person
            ? q.eq(
                q.field(
                  filters.role === "owner"
                    ? "recipient.operatorId"
                    : filters.role === "decider"
                      ? "authorized.actor.operatorId"
                      : "reported.actor.operatorId",
                ),
                filters.person,
              )
            : true,
        ),
      )
      .order("desc")
      .paginate(args.paginationOpts);
    const page = await Promise.all(
      result.page.map(async (task) => {
        const closed = correctionTaskClosed(task);
        if (
          (filters?.status === "active" && closed) ||
          ((filters?.status === "closed" || filters?.result === "corrected") &&
            !closed)
        )
          return null;
        if (!(await canReadCorrectionTask(ctx, actor, task))) return null;
        const stage = await stageOf(task.order);
        if (filters?.stage && filters.stage !== stage) return null;
        const view = closed ? null : await taskView(ctx, actor, task);
        return {
          key: `correction:${task._id}`,
          order: task.order,
          sector: task.channel,
          stage,
          closed,
          orderNumber: task.number,
          title: `Corrigir ${task.replacementItemName ?? task.itemName}`,
          note: task.reason,
          status: view?.status ?? "Concluída",
          requester: task.reported.actor.name,
          responsible: task.recipient.name,
          requestedAt: task.reported.at,
          updatedAt: task.updatedAt,
          response: "",
          effect: task.completedMessage ?? "",
          canOpen: Boolean(
            view &&
            (view.canAuthorize ||
              view.canCorrect ||
              view.canReceive ||
              view.canDeliver),
          ),
        };
      }),
    );
    return { ...result, page: page.filter((item) => item !== null) };
  },
});
export const list = query({
  args: {
    ...scope,
    view: v.union(
      v.literal("received"),
      v.literal("sent"),
      v.literal("history"),
    ),
    unitScope: v.boolean(),
    search: v.string(),
    area: v.optional(attentionAreaValidator),
    kind: v.optional(v.string()),
    pendingGroup: v.optional(
      v.union(v.literal("other"), v.literal("administrative")),
    ),
    messagesOnly: v.optional(v.boolean()),
    offset: v.number(),
  },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args.credential, args.unit);
    const all = await entries(ctx, actor, args.unit, args.unitScope, false, !args.messagesOnly);
    const visible = all.filter((e) =>
      args.view === "sent"
        ? e.sent
        : args.view === "history"
          ? (e.recipient || args.unitScope) &&
            (e.closed ||
              ((e.kind === "notice" || e.kind === "result") &&
                !e.conferenceDifference) ||
              e.archived ||
              ((e.kind === "notice" || e.kind === "result") && e.acknowledged))
          : (e.recipient || args.unitScope) &&
            !e.closed &&
            !e.archived &&
            !((e.kind === "notice" || e.kind === "result") && e.acknowledged),
    );
    const filtered = visible
      .filter(e => !args.messagesOnly ||
        (!(e.source === "catalog" && e.area === "catalogo") &&
          (args.view !== "received" || !isShiftAttention(e) || e.source === "message")))
      .filter(
        (e) =>
          !args.pendingGroup ||
          (actionable(e) &&
            panelGroup(e, args.unit) === "other" &&
            (args.pendingGroup !== "administrative" || !e.order)),
      )
      .filter(
        (e) =>
          (!args.area || e.area === args.area) &&
          (!args.kind || e.kind === args.kind) &&
          (
            e.title +
            " " +
            e.note +
            " " +
            e.sender +
            " " +
            (e.conferenceLabel ?? "")
          )
            .toLocaleLowerCase("pt-BR")
            .includes(args.search.trim().toLocaleLowerCase("pt-BR")),
      )
      .sort(
        (a, b) =>
          Number(actionable(b)) - Number(actionable(a)) ||
          a.priority - b.priority ||
          b.date.localeCompare(a.date),
      );
    const offset = Math.max(0, Math.floor(args.offset));
    const balanced = distributed(filtered);
    return {
      page: balanced.slice(offset, offset + 20),
      total: filtered.length,
      areaCounts: Object.fromEntries(
        Object.keys(attentionAreaLabels).map((area) => [
          area,
          filtered.filter((e) => e.area === area).length,
        ]),
      ),
      unread: all.filter(actionable).length,
      isManager: isManagerRole(actor.role),
      operatorId: String(actor._id),
    };
  },
});
export const summary = query({
  args: { ...scope, includePresentationCounts: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args.credential, args.unit);
    const rows = (await entries(ctx, actor, args.unit))
      .filter(actionable)
      .sort((a, b) => a.priority - b.priority || b.date.localeCompare(a.date));
    return {
      count: rows.length,
      ...(args.includePresentationCounts
        ? {
            administrativeCount: rows.filter(
              (e) => panelGroup(e, args.unit) === "other" && !e.order,
            ).length,
          }
        : {}),
      groups: {
        cancellations: rows.filter(
          (e) => panelGroup(e, args.unit) === "cancellations",
        ).length,
        refunds: rows.filter((e) => panelGroup(e, args.unit) === "refunds")
          .length,
        other: rows.filter((e) => panelGroup(e, args.unit) === "other").length,
      },
      first: rows[0]
        ? {
            key: rows[0].key,
            fingerprint: rows[0].fingerprint,
            title: rows[0].title,
          }
        : null,
    };
  },
});
export const notificationSnapshot = query({
  args: scope,
  handler: async (ctx, args): Promise<CentralNotification[]> => {
    const actor = await access(ctx, args.credential, args.unit);
    const noticeReceipts = await ctx.db
      .query("administrativeNoticeReceipts")
      .withIndex("by_operator_unit", (q) =>
        q.eq("operatorId", actor._id).eq("unit", args.unit),
      )
      .collect();
    const acknowledged = new Set(
      noticeReceipts.map((r) => JSON.stringify([r.key, r.fingerprint])),
    );
    // Only actionable entries already authorized for this recipient are exposed.
    // Acknowledging their arrival does not change any business state or counter.
    const labels = new Map<string, Promise<string | undefined>>();
    const tableFacts = new Map<
      string,
      Promise<{ mesaNumero?: number; mesaArea?: string }>
    >();
    return Promise.all(
      (await entries(ctx, actor, args.unit, false, false, false))
        .filter(actionable)
        .filter(conferenceArrivalAvailable)
        .sort((a, b) => a.priority - b.priority || b.date.localeCompare(a.date))
        .map(
          async ({
            key,
            fingerprint,
            title,
            area,
            sender,
            kind,
            date,
            source,
            note,
            conferenceDifference,
            conferenceLabel,
            conferenceReady,
            conferenceResponsibleName,
            conferenceSelfAssigned,
            order,
            changeId,
            pendingDecision,
            priority,
            status,
            orderNumber,
            customerName,
            orderSectorLabel,
            responsibleSectorLabel,
            responsibleName,
            substituteForName,
            correctionReason,
            correctionItemName,
            canCorrect,
            requiresAuthorization,
            financialAuthorization,
          }) => {
            let sector = orderSectorLabel;
            if (order && !sector) {
              const key = JSON.stringify(order);
              if (!labels.has(key))
                labels.set(key, orderSector(ctx, args.unit, order));
              sector = await labels.get(key);
            }
            let table: { mesaNumero?: number; mesaArea?: string } = {};
            if (order?.kind === "presencial" && sector === "Mesas") {
              const id = order.pedidoId;
              if (!tableFacts.has(id))
                tableFacts.set(
                  id,
                  ctx.db.get(id).then((pedido) =>
                    pedido?.unit === args.unit &&
                    pedido.modalidadeAtendimento === "mesa"
                      ? {
                          mesaNumero: pedido.mesaNumeroSnapshot,
                          mesaArea: pedido.mesaAreaSnapshot,
                        }
                      : {},
                  ),
                );
              table = await tableFacts.get(id)!;
            }
            return {
              key,
              fingerprint,
              title,
              area,
              sender,
              kind,
              date,
              source,
              ...(requiresAuthorization
                ? {
                    requiresAuthorization: true,
                    financialAuthorization: financialAuthorization === true,
                    changeId,
                    note,
                    status,
                  }
                : {}),
              ...(correctionItemName ? { correctionItemName } : {}),
              ...(canCorrect === true ? { canCorrect: true } : {}),
              canAcknowledge:
                !requiresAuthorization &&
                ![
                  "correction",
                  "refund",
                  "cancellation",
                  "authorization",
                ].includes(source),
              ...(order
                ? {
                    order,
                    orderNumber,
                    customerName,
                    orderSectorLabel: sector,
                    ...table,
                    responsibleSectorLabel,
                    responsibleName,
                    substituteForName,
                    correctionReason,
                    priority,
                    status,
                  }
                : {}),
              acknowledged:
                requiresAuthorization || source === "cancellation"
                  ? false
                  : acknowledged.has(JSON.stringify([key, fingerprint])),
              ...(source === "fulfillment"
                ? {
                    source,
                    note,
                    conferenceLabel,
                    conferenceReady,
                    conferenceResponsibleName,
                    conferenceSelfAssigned,
                    order,
                  }
                : {}),
              ...(source === "correction" ? { source, note, order } : {}),
              ...(source === "delivery_pending" ? { source, note, order } : {}),
              ...(conferenceDifference
                ? { source, note, conferenceDifference, order, changeId }
                : {}),
              ...(source === "cancellation"
                ? { source, note, changeId, pendingDecision }
                : {}),
            };
          },
        ),
    );
  },
});
export const acknowledgeNotification = mutation({
  args: { ...scope, key: v.string(), fingerprint: v.string() },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args.credential, args.unit);
    const entry = (await entries(ctx, actor, args.unit)).find(
      (e) => e.key === args.key,
    );
    if (!entry || !entry.recipient)
      fail("Aviso não destinado a este colaborador.");
    if (entry.fingerprint !== args.fingerprint)
      fail("Conteúdo alterado. Atualize antes de confirmar ciência do aviso.");
    if (entry.source === "refund")
      fail("Abra Devoluções para registrar e conferir.");
    if (entry.source === "correction")
      fail("Abra a correção do pedido para registrar a ação.");
    if (entry.source === "cancellation")
      fail("Analise o cancelamento para aprovar ou recusar.");
    if (entry.requiresAuthorization || entry.source === "authorization")
      fail("Analise a solicitação para autorizar ou recusar.");
    if (entry.conferenceDifference && entry.acknowledged) return;
    if (!actionable(entry)) fail("Aviso indisponível. Atualize a Central.");
    if (!conferenceArrivalAvailable(entry))
      fail("Aviso indisponível. Atualize a Central.");
    const existing = await ctx.db
      .query("administrativeNoticeReceipts")
      .withIndex("by_operator_unit_key_fingerprint", (q) =>
        q
          .eq("operatorId", actor._id)
          .eq("unit", args.unit)
          .eq("key", entry.key)
          .eq("fingerprint", entry.fingerprint),
      )
      .unique();
    if (existing) return;
    await ctx.db.insert("administrativeNoticeReceipts", {
      operatorId: actor._id,
      unit: args.unit,
      key: entry.key,
      fingerprint: entry.fingerprint,
      acknowledgedAt: iso(),
    });
    if (entry.conferenceDifference) {
      const now = iso();
      const existing = (await receipts(ctx, args.unit)).find(
        (r) => r.operatorId === actor._id && r.key === entry.key,
      );
      const fields = {
        unit: args.unit,
        operatorId: actor._id,
        key: entry.key,
        fingerprint: entry.fingerprint,
        acknowledgedAt: now,
        assumed: false,
        response: "",
        responseAt: "",
        archived: false,
      };
      if (existing) await ctx.db.replace(existing._id, fields);
      else await ctx.db.insert("administrativeReceipts", fields);
      await log(ctx, actor, args.unit, entry.key, "Ciente", "", entry.title);
    }
  },
});
export const detail = query({
  args: { ...scope, key: v.string() },
  handler: async (ctx, args): Promise<CentralEntry | null> => {
    const actor = await access(ctx, args.credential, args.unit);
    // Use the same authorized source as the Central, independently of pagination.
    return (
      (await entries(ctx, actor, args.unit, isManagerRole(actor.role))).find(
        (e) => e.key === args.key,
      ) ?? null
    );
  },
});
export const recipients = query({
  args: scope,
  handler: async (ctx, args) => {
    const actor = await access(ctx, args.credential, args.unit);
    return (await people(ctx, args.unit))
      .filter((p) => p._id !== actor._id)
      .map((p) => ({
        id: p._id,
        name: p.name,
        role: p.role,
      }));
  },
});
async function log(
  ctx: MutationCtx,
  actor: Actor,
  unit: string,
  key: string,
  action: string,
  reason: string,
  snapshot = "",
) {
  await ctx.db.insert("administrativeEvents", {
    unit,
    key,
    actorId: actor._id,
    actorName: actor.name,
    action,
    reason,
    date: iso(),
    snapshot,
  });
}
export const send = mutation({
  args: {
    ...scope,
    title: v.string(),
    note: v.string(),
    area: attentionAreaValidator,
    kind: centralKind,
    recipientId: v.optional(v.id("operators")),
    target: v.union(v.literal("person"), v.literal("role"), v.literal("unit")),
    role: v.optional(v.string()),
    operationId: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args.credential, args.unit);
    const title = text(args.title, 120),
      note = text(args.note, 3000),
      operationId = text(args.operationId, 100);
    if (args.target !== "person" && !isManagerRole(actor.role))
      fail("Envio coletivo é restrito à gerência.");
    const selected = (await people(ctx, args.unit))
      .filter((p) =>
        args.target === "person"
          ? p._id === args.recipientId
          : args.target === "role"
            ? p.role === args.role
            : true,
      )
      .filter((p) => p._id !== actor._id);
    if (!selected.length || selected.length > 200)
      fail("Escolha destinatários ativos desta unidade.");
    if (args.kind === "request" && selected.some((p) => !isManagerRole(p.role)))
      fail("Solicitações devem ser enviadas à gerência.");
    const fingerprint = JSON.stringify({
      unit: args.unit,
      title,
      note,
      kind: args.kind,
      area: args.area,
      ids: selected.map((p) => p._id).sort(),
    });
    const prior = await ctx.db
      .query("administrativeMessages")
      .withIndex("by_sender_operation", (q) =>
        q.eq("senderId", actor._id).eq("operationId", operationId),
      )
      .unique();
    if (prior) {
      if (prior.operationFingerprint !== fingerprint)
        fail("Envio alterado. Atualize e tente novamente.");
      return prior._id;
    }
    const now = iso();
    const id = await ctx.db.insert("administrativeMessages", {
      unit: args.unit,
      senderId: actor._id,
      senderName: actor.name,
      recipientIds: selected.map((p) => p._id),
      recipientNames: selected.map((p) => p.name),
      title,
      note,
      kind: args.kind,
      area: args.area,
      status: "pending",
      reason: "",
      version: 1,
      createdAt: now,
      updatedAt: now,
      operationId,
      operationFingerprint: fingerprint,
    });
    await log(
      ctx,
      actor,
      args.unit,
      "message:" + id,
      "Enviada",
      "",
      JSON.stringify({ title, note, recipients: selected.map((p) => p.name) }),
    );
    return id;
  },
});
export const edit = mutation({
  args: {
    ...scope,
    messageId: v.id("administrativeMessages"),
    version: v.number(),
    title: v.string(),
    note: v.string(),
    cancel: v.boolean(),
    reason: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args.credential, args.unit),
      m = await ctx.db.get(args.messageId);
    if (!m || m.unit !== args.unit || m.senderId !== actor._id)
      fail("Envio não autorizado.");
    if (m.conferenceDifference)
      fail("Comunicado automático: registre apenas ciência.");
    if (m.version !== args.version || m.status !== "pending")
      fail("Mensagem alterada ou encerrada. Atualize a lista.");
    const title = text(args.title, 120),
      note = text(args.note, 3000),
      reason = args.cancel ? text(args.reason, 1000) : "";
    await ctx.db.patch(m._id, {
      title,
      note,
      status: args.cancel ? "cancelled" : "pending",
      reason,
      version: m.version + 1,
      updatedAt: iso(),
    });
    await log(
      ctx,
      actor,
      args.unit,
      "message:" + m._id,
      args.cancel ? "Envio cancelado" : "Editada — nova ciência",
      reason,
      JSON.stringify({
        before: { title: m.title, note: m.note },
        after: { title, note },
      }),
    );
  },
});
export const respond = mutation({
  args: {
    ...scope,
    key: v.string(),
    fingerprint: v.string(),
    action: v.union(
      v.literal("acknowledge"),
      v.literal("assume"),
      v.literal("return"),
      v.literal("clarify"),
      v.literal("approve"),
      v.literal("reject"),
      v.literal("archive"),
    ),
    reason: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args.credential, args.unit);
    const entry = (await entries(ctx, actor, args.unit)).find(
      (e) => e.key === args.key,
    );
    if (
      !entry ||
      (!entry.recipient && !(args.action === "archive" && entry.sent))
    )
      fail("Mensagem não destinada a este colaborador.");
    if (entry.fingerprint !== args.fingerprint)
      fail("Conteúdo alterado. Atualize antes de responder.");
    if (entry.source === "refund")
      fail("Abra Devoluções para registrar e conferir.");
    if (entry.source === "cancellation")
      fail("Analise o cancelamento para aprovar ou recusar.");
    if (
      entry.conferenceDifference &&
      !["acknowledge", "archive"].includes(args.action)
    )
      fail("Registre apenas ciência do ajuste.");
    if (entry.source === "authorization")
      fail("Analise a alteração do pedido para autorizar ou recusar.");
    const reason = ["return", "clarify", "reject"].includes(args.action)
      ? text(args.reason, 1000)
      : args.reason.trim();
    if (reason.length > 1000) fail("Motivo muito longo.");
    if (
      entry.source === "fulfillment" &&
      ["assume", "return"].includes(args.action)
    ) {
      const id = ctx.db.normalizeId(
        "orderConferences",
        entry.conferenceId ?? "",
      );
      const conference = id ? await ctx.db.get(id) : null;
      if (!conference || conference.unit !== args.unit || entry.closed)
        fail("Conferência indisponível.");
      const bytes = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(
          JSON.stringify([
            actor._id,
            args.unit,
            entry.key,
            entry.fingerprint,
            args.action,
            reason,
          ]),
        ),
      );
      const operationId = Array.from(new Uint8Array(bytes), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
      await changeConference(ctx, {
        credential: args.credential,
        unit: args.unit,
        order: conference.order,
        action: args.action === "assume" ? "claim" : "impediment",
        expectedVersion: conference.version,
        operationId,
        note: reason,
      });
      await log(
        ctx,
        actor,
        args.unit,
        entry.key,
        args.action === "assume" ? "Assumida" : "Impedimento informado",
        reason,
        entry.title,
      );
      return;
    }
    if (args.action === "approve" || args.action === "reject") {
      if (
        entry.source !== "message" ||
        entry.kind !== "request" ||
        !isManagerRole(actor.role) ||
        entry.closed
      )
        fail("Decisão não autorizada.");
      const id = entry.messageId as Id<"administrativeMessages">;
      await ctx.db.patch(id, {
        status: args.action === "approve" ? "approved" : "rejected",
        reason,
        decidedBy: actor._id,
        version: entry.version + 1,
        updatedAt: iso(),
      });
      await log(
        ctx,
        actor,
        args.unit,
        entry.key,
        args.action === "approve" ? "Aprovada" : "Recusada",
        reason,
      );
      return;
    }
    if (
      args.action === "acknowledge" &&
      (!["notice", "result", "issue"].includes(entry.kind) || entry.closed)
    )
      fail("Confirmação de ciência indisponível para este registro.");
    if (args.action === "assume" && (entry.source !== "agenda" || entry.closed))
      fail("Tarefa indisponível para assumir.");
    if (args.action === "return" && (entry.source !== "agenda" || entry.closed))
      fail("Reencaminhamento indisponível.");
    if (
      args.action === "clarify" &&
      (entry.kind !== "notice" || entry.source !== "message" || entry.closed)
    )
      fail("Esclarecimento indisponível.");
    if (
      args.action === "archive" &&
      !entry.closed &&
      !(
        (entry.kind === "notice" || entry.kind === "result") &&
        entry.acknowledged
      )
    )
      fail("Confirme a ciência ou conclua na origem antes de arquivar.");
    const existing = (await receipts(ctx, args.unit)).find(
      (r) => r.operatorId === actor._id && r.key === entry.key,
    );
    const same =
      existing?.fingerprint === entry.fingerprint ? existing : undefined;
    const now = iso();
    const fields = {
      unit: args.unit,
      operatorId: actor._id,
      key: entry.key,
      fingerprint: entry.fingerprint,
      acknowledgedAt: same?.acknowledgedAt ?? now,
      assumed: args.action === "assume" ? true : (same?.assumed ?? false),
      response: ["return", "clarify"].includes(args.action)
        ? reason
        : (same?.response ?? ""),
      responseAt: ["return", "clarify"].includes(args.action)
        ? now
        : (same?.responseAt ?? ""),
      archived: args.action === "archive",
    };
    if (args.action === "assume") {
      fields.response = "";
      fields.responseAt = "";
    }
    const duplicate =
      same &&
      ((args.action === "acknowledge" && same.acknowledgedAt) ||
        (args.action === "assume" && same.assumed && !same.response) ||
        (args.action === "archive" && same.archived) ||
        (["return", "clarify"].includes(args.action) &&
          same.response === reason));
    if (duplicate) return;
    if (existing) await ctx.db.replace(existing._id, fields);
    else await ctx.db.insert("administrativeReceipts", fields);
    await log(
      ctx,
      actor,
      args.unit,
      entry.key,
      {
        acknowledge: "Ciente",
        assume: "Assumida",
        return: "Reencaminhamento solicitado",
        clarify: "Esclarecimento solicitado",
        archive: "Arquivada",
      }[args.action],
      reason,
      entry.title,
    );
  },
});
export const events = query({
  args: { ...scope, key: v.string() },
  handler: async (ctx, args) => {
    const actor = await access(ctx, args.credential, args.unit);
    const e = (
      await entries(ctx, actor, args.unit, isManagerRole(actor.role))
    ).find((e) => e.key === args.key);
    if (!e) fail("Registro não autorizado.");
    return (
      await ctx.db
        .query("administrativeEvents")
        .withIndex("by_unit_key", (q) =>
          q.eq("unit", args.unit).eq("key", args.key),
        )
        .collect()
    )
      .sort((a, b) => b.date.localeCompare(a.date))
      .map(({ _id, actorName, action, reason, date, snapshot }) => ({
        _id,
        actorName,
        action,
        reason,
        date,
        snapshot,
      }));
  },
});
