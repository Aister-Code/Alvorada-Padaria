import { ConvexError, v } from "convex/values";
import { receivePaperOrder } from "./dispatch";
import { readPreparationCompletion } from "./preparationCompletion";
import { readServiceJourney } from "./serviceJourney";
import { isStoredPin } from "../auth/pins";
import { operatorState, recordAccessEvent } from "../auth/sessionUtils";
import type { ProductionStation } from "../production/contracts";
import {
  query,
  mutation,
  internalMutation,
  type QueryCtx,
  type MutationCtx,
} from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { packagingReview } from "../stock/orderUsage";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole, isManagerRole } from "../auth/rolePermissions";
import { basketOrder, type BasketOrder } from "./basketContracts";
import { canReadOperationalOrder } from "./orderCardHelpers";
import {
  conferenceSource,
  conferenceKey,
  conferenceForOrder,
  changeConference,
  canSeparate,
} from "./fulfillment";
import { stationForItem } from "../production/stations";
import { advancePreparationItem } from "../catalog/preparation";
import { recipe } from "../catalog/preparationRecipe";
import {
  completePresencialItem,
  startPresencialItem,
} from "../venda/presencialPreparation";
import { dispatchForOrder, dispatchKey } from "./dispatchContracts";
import { confirmedConference } from "./fulfillmentContracts";
import { activeCorrections, correctionReady, correctionsPending } from "./conferenceCorrectionContracts";
import { correctionTaskClosed } from "./correctionTasks";
import { sectorReturnTargetNames } from "./returnsContracts";
import { currentReturnStage } from "./returns";
import {
  paperFact,
  paperRecord,
  paperSignature,
  paperOrderSignature,
  paperSubmitted,
  paperCourier,
  type PaperPerson,
  plannedPaperProducers,
} from "./paperPreparationModel";
type Ctx = QueryCtx | MutationCtx;
type Scope = { credential: string; unit: string; order: BasketOrder; readyHandoff?: boolean; readyDeliveryReview?: boolean };
const scope = { credential: v.string(), unit: v.string(), order: basketOrder, readyHandoff: v.optional(v.boolean()), readyDeliveryReview: v.optional(v.literal(true)) };
async function pendingDuringDeliveryPreparation(ctx: Ctx, args: Scope, current: NonNullable<Awaited<ReturnType<typeof context>>>) {
  if (args.unit !== "matriz" || current.source.destination !== "delivery" ||
      current.source.presencialOrder?.encomenda || current.submitted || current.released) return false;
  const tasks = await ctx.db.query("orderCorrectionTasks").withIndex("by_order", q =>
    q.eq("unit", args.unit).eq("orderKey", conferenceKey(args.order)))
    .filter(q => q.neq(q.field("preparingProblem"), undefined)).collect();
  const activeKeys = new Set(current.source.items.map(item => item.key));
  return tasks.some(task => !correctionTaskClosed(task) && activeKeys.has(task.itemKey)) &&
    (await readServiceJourney(ctx, args.unit, args.order))?.stage === "preparing";
}
async function readyDeliveryAddressPending(ctx: Ctx, args: Scope) {
  const location = await ctx.db.query("orderDeliveryLocations")
    .withIndex("by_order", (q) => q.eq("unit", args.unit).eq("orderKey", dispatchKey(args.order)))
    .unique();
  return location?.suggestion?.state === "pending";
}
async function hash(value: string) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
    ),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
}
async function context(ctx: Ctx, args: Scope) {
  const session = await resolveOperatorSession(ctx, args.credential);
  if (!session) throw new ConvexError("client_unauthenticated");
  if (
    !args.unit ||
    args.unit === "*" ||
    (!session.units.includes(args.unit) && !session.units.includes("*"))
  )
    throw new ConvexError("client_forbidden");
  if (!(await canReadOperationalOrder(ctx, args))) return null;
  const source = await conferenceSource(ctx, args.unit, args.order);
  if (source.cancelled || !source.required || !source.items.length) return null;
  const actor = session.operator,
    record = await paperRecord(ctx, args.unit, args.order);
  const originActor =
    source.catalogOrder?.acceptedBy.operatorId ??
    source.presencialOrder?.operadorAberturaId;
  const canPrepare =
    isManagerRole(actor.role) ||
    (await canSeparate(ctx, actor, args.unit)) ||
    Boolean(
      originActor === actor._id &&
      hasOperationalRole(actor, ["atendente", "caixa"], args.unit),
    );
  const submitted = paperSubmitted(record, source.items);
  const courier = await paperCourier(ctx, args.unit, args.order, actor);
  const conference = await conferenceForOrder(ctx, args.unit, args.order);
  const released = Boolean(
    conference?.released &&
    ["released", "served", "picked_up"].includes(conference.state) &&
    conference.fingerprint === source.fingerprint,
  );
  const canReceive =
    canPrepare || (source.destination === "delivery" && courier);
  if (!canPrepare && !canReceive) return null;
  return {
    actor,
    source,
    record,
    canPrepare,
    canReceive,
    submitted,
    released,
    conference,
    legacyHandoff: args.readyHandoff === true && source.destination === "delivery" && source.items.every(item => item.prepared),
  };
}
async function people(ctx: Ctx, unit: string) {
  const assignments = await ctx.db
    .query("productionAssignments")
    .withIndex("by_unit_operator", (q) => q.eq("unit", unit))
    .collect();
  const candidates = [];
  for (const assignment of assignments) {
    const person = await ctx.db.get(assignment.operatorRef);
    if (
      person?.active &&
      (person.units.includes(unit) || person.units.includes("*")) &&
      hasOperationalRole(
        person,
        ["producao", "atendente", "caixa", "gerente"],
        unit,
      )
    )
      candidates.push({ person, stations: assignment.stations });
  }
  return candidates;
}
export const detail = query({
  args: scope,
  handler: async (ctx, args) => {
    const c = await context(ctx, args);
    if (!c) return null;
    const { source, record } = c;
    if (!c.canPrepare && !c.submitted) return null;
    const candidates = await people(ctx, args.unit);
    const defaults = await plannedPaperProducers(ctx, args.unit, args.order);
    const items = [];
    for (const item of source.items) {
      const route = source.catalogOrder?.routes.find(
        (r) => r.itemKey === item.key,
      );
      const physical = source.presencialOrder
        ? await ctx.db.get(item.key as Id<"itensPedido">)
        : null;
      const product =
        source.catalogOrder?.receipt.bag.items.find(
          (i) => i.itemKey === item.key,
        )?.productId ?? physical?.produtoId;
      const station = product
        ? await stationForItem(
            ctx,
            product,
            route?.station ?? physical?.presencialWorkStation,
          )
        : null;
      const options: PaperPerson[] = candidates
        .filter((p) => station && p.stations.includes(station))
        .map(({ person }) => ({
          id: person._id,
          code: person.operatorId,
          name: person.name,
        }));
      const selected =
        record?.producers.find((p) => p.key === item.key) ??
        defaults.find((p) => p.key === item.key);
      const producer = selected
        ? { id: selected.operatorId, code: selected.code, name: selected.name }
        : null;
      const configuration =
        source.catalogOrder?.receipt.bag.items.find(
          (i) => i.itemKey === item.key,
        ) ?? physical?.configurationSnapshot;
      items.push({
        ...item,
        station,
        producer,
        producerOptions: options,
        recipe: configuration ? recipe(configuration) : null,
        note: physical?.observacaoItem ?? null,
        checked:
          item.prepared ||
          Boolean(
            record?.checked.some(
              (v) => v.key === item.key && v.signature === paperSignature(item),
            ),
          ),
        handoffChecked: Boolean(
          record?.handoffChecked.some(
            (v) => v.key === item.key && v.signature === paperSignature(item),
          ),
        ),
        startedAt:
          source.catalogOrder?.workItems?.find((w) => w.itemKey === item.key)
            ?.startedAt ??
          physical?.presencialSentAt ??
          null,
      });
    }
    const deliveryDispatch =
      source.destination === "delivery"
        ? await dispatchForOrder(ctx, args.unit, args.order)
        : null;
    const conferenceBlocked = args.readyDeliveryReview === true && Boolean(
      c.conference && (c.conference.problemRoutingRequired || correctionsPending(c.conference, source.fingerprint)),
    );
    const task = args.readyDeliveryReview && !conferenceBlocked
      ? (await ctx.db.query("orderCorrectionTasks").withIndex("by_order", q =>
          q.eq("unit", args.unit).eq("orderKey", conferenceKey(args.order))).collect())
          .find((candidate) => !correctionTaskClosed(candidate))
      : undefined;
    const correctionBlocked = conferenceBlocked || Boolean(task);
    const issue = conferenceBlocked && c.conference
      ? activeCorrections(c.conference).find((candidate) => candidate.readyProblem || !correctionReady(candidate, source.fingerprint))
      : undefined;
    const manager = isManagerRole(c.actor.role);
    let guideCorrection: { responsible: string; action: string } | undefined;
    if (issue && !correctionReady(issue, source.fingerprint)) {
      const item = source.items.find((candidate) => candidate.key === issue.itemKey);
      if (issue.requiresReturn && !issue.authorized) {
        if (!manager) guideCorrection = { responsible: "Gerência", action: `A sequência depende de autorizar o retorno de ${issue.itemName}.` };
      } else if ((issue.target === "cozinha" && item && !item.prepared) ||
        (issue.recipient && issue.recipient.operatorId !== c.actor._id && !manager)) {
        const detail = issue.readyProblem?.detail?.trim();
        guideCorrection = {
          responsible: issue.recipient?.name ?? sectorReturnTargetNames[issue.target],
          action: `A sequência depende de ${issue.target === "cozinha" ? "preparar novamente" : "corrigir"} ${issue.itemName}${detail ? ` · ${detail}` : ""}.`,
        };
      }
    } else if (task?.state === "pending") {
      if (task.requiresAuthorization && !task.authorized && !manager) {
        guideCorrection = { responsible: "Gerência", action: `A sequência depende de autorizar a correção de ${task.itemName}.` };
      } else if (task.recipient.operatorId !== c.actor._id && (!manager || !task.requiresAuthorization || task.authorized)) {
        guideCorrection = { responsible: task.recipient.name, action: `A sequência depende de corrigir ${task.itemName}.` };
      }
    }
    return {
      version: record?.version ?? 0,
      signature: await hash(paperOrderSignature(source.items)),
      phase: c.released
        ? ("released" as const)
        : c.submitted || c.legacyHandoff
          ? ("handoff" as const)
          : ("preparing" as const),
      destination: source.destination,
      canPrepare: c.canPrepare,
      canReceive: c.canReceive,
      delegated: record?.delegated ?? false,
      receiver: (record?.receiver ?? (c.legacyHandoff ? c.conference?.owner : undefined))
        ? {
            name: (record?.receiver ?? c.conference!.owner!).actor.name,
            id:
              (await ctx.db.get((record?.receiver ?? c.conference!.owner!).actor.operatorId))
                ?.operatorId ?? "",
            mine: (record?.receiver ?? c.conference!.owner!).actor.operatorId === c.actor._id,
          }
        : null,
      receiverEligible: c.canReceive,
      canTakeOver: isManagerRole(c.actor.role),
      items,
      complete: items.every(
        (i) =>
          i.checked ||
          (record?.delegated &&
            source.destination === "delivery" &&
            i.sector === "atendimento"),
      ),
      received: items.every((i) => i.handoffChecked),
      ...((c.submitted || c.legacyHandoff) && source.destination !== "table" && !c.released
        ? { packaging: await packagingReview(ctx, args.unit, args.order) } : {}),
      preparingCorrectionBlocked: !args.readyDeliveryReview && await pendingDuringDeliveryPreparation(ctx, args, c),
      ...(args.readyDeliveryReview ? {
        correctionBlocked,
        guideCorrection,
        addressBlocked: await readyDeliveryAddressPending(ctx, args),
        finalConfirmed: Boolean(!correctionBlocked && c.conference && confirmedConference(c.conference, source.fingerprint)),
      } : {}),
      canAssignCourier: c.canPrepare && source.destination === "delivery",
      courier: deliveryDispatch?.assignedName ?? null,
      courierVersion: deliveryDispatch?.version ?? 0,
      deliveryIssue: deliveryDispatch?.issue ?? null,
      canResolveDeliveryIssue: hasOperationalRole(
        c.actor,
        ["gerente", "atendente"],
        args.unit,
      ),
    };
  },
});
export const change = mutation({
  args: {
    ...scope,
    readyDeliveryDirect: v.optional(v.literal(true)),
    expectedPeriodCourier: v.optional(v.object({ id: v.id("operators"), version: v.number() })),
    operationId: v.string(),
    expectedVersion: v.number(),
    signature: v.string(),
    action: v.union(
      v.literal("check"),
      v.literal("delegate"),
      v.literal("producer"),
      v.literal("send"),
      v.literal("claim"),
      v.literal("receive"),
      v.literal("confirm_handoff"),
      v.literal("release"),
    ),
    key: v.optional(v.string()),
    checked: v.optional(v.boolean()),
    producerId: v.optional(v.id("operators")),
  },
  handler: async (ctx, args) => {
    const c = await context(ctx, args);
    if (!c) throw new ConvexError("client_forbidden");
    if (
      !/^[a-f0-9]{64}$/.test(args.operationId) ||
      !Number.isSafeInteger(args.expectedVersion) ||
      args.expectedVersion < 0
    )
      throw new ConvexError("production_invalid");
    const fingerprint = JSON.stringify([
      args.order,
      args.action,
      args.expectedVersion,
      args.signature,
      args.key,
      args.checked,
      args.producerId,
      ...(args.readyHandoff ? [true] : []),
      ...(args.readyDeliveryReview ? ["ready_delivery_review"] : []),
      ...(args.readyDeliveryDirect ? ["ready_delivery_direct"] : []),
      ...(args.expectedPeriodCourier ? [args.expectedPeriodCourier] : []),
    ]);
    const previous = await ctx.db
      .query("orderPaperPreparationEvents")
      .withIndex("by_operation", (q) =>
        q
          .eq("unit", args.unit)
          .eq("fact.actor.operatorId", c.actor._id)
          .eq("operationId", args.operationId),
      )
      .unique();
    if (previous) {
      if (previous.fingerprint !== fingerprint)
        throw new ConvexError("production_conflict");
      return { version: previous.version };
    }
    if (
      (c.record?.version ?? 0) !== args.expectedVersion ||
      (await hash(paperOrderSignature(c.source.items))) !== args.signature
    )
      throw new ConvexError("preparation_review_required");
    if (c.released) throw new ConvexError("preparation_review_required");
    if ((args.readyDeliveryReview && c.source.destination !== "delivery") ||
        (args.action === "confirm_handoff" && !args.readyDeliveryReview))
      throw new ConvexError("client_forbidden");
    if (args.readyDeliveryDirect && (
      !args.readyDeliveryReview || args.action !== "release" || args.unit !== "matriz" ||
      c.source.presencialOrder?.encomenda ||
      !hasOperationalRole(c.actor, ["gerente", "atendente"], args.unit) ||
      await currentReturnStage(ctx, args.unit, args.order) !== "Prontos"
    )) throw new ConvexError("client_forbidden");
    // A targeted return from Prontos carries forward only the unchanged items' marks.
    const retainReadyChecks = Boolean(
      c.source.destination === "delivery" && c.record?.receiver && c.record.handoffChecked.length &&
      c.conference?.corrections?.some((issue) => issue.readyProblem && issue.authorized && !issue.verified),
    );
    const fact = paperFact(c.actor),
      version = args.expectedVersion + 1;
    const data = {
      unit: args.unit,
      orderKey: dispatchKey(args.order),
      order: {
        kind: args.order.kind,
        id:
          args.order.kind === "catalog"
            ? args.order.requestId
            : args.order.pedidoId,
      },
      version,
      checked:
        c.record?.checked.filter((check) =>
          c.source.items.some(
            (i) => i.key === check.key && paperSignature(i) === check.signature,
          ),
        ) ?? [],
      handoffChecked:
        c.record?.handoffChecked.filter((check) =>
          c.source.items.some(
            (i) => i.key === check.key && paperSignature(i) === check.signature,
          ),
        ) ?? [],
      producers:
        c.record?.producers ??
        (await plannedPaperProducers(ctx, args.unit, args.order)),
      delegated: c.record?.delegated ?? false,
      submitted: c.submitted ? c.record!.submitted : undefined,
      receiver: c.submitted || c.legacyHandoff || retainReadyChecks ? c.record?.receiver ?? c.conference?.owner : undefined,
      updated: fact,
    };
    const item = c.source.items.find((i) => i.key === args.key);
    let note = "";
    if (["check", "delegate", "producer", "send"].includes(args.action)) {
      if (!c.canPrepare || c.submitted)
        throw new ConvexError("client_forbidden");
      if (args.action === "check") {
        if (!item || args.checked === undefined || item.prepared)
          throw new ConvexError("preparation_review_required");
        data.checked = data.checked.filter((i) => i.key !== item.key);
        if (args.checked)
          data.checked.push({
            key: item.key,
            signature: paperSignature(item),
            fact,
          });
        note = `${args.checked ? "Pronto conferido" : "Conferência desmarcada"}: ${item.name}`;
      } else if (args.action === "delegate") {
        if (c.source.destination !== "delivery" || args.checked === undefined)
          throw new ConvexError("production_invalid");
        data.delegated = args.checked;
        if (args.checked)
          data.checked = data.checked.filter(
            (i) =>
              c.source.items.find((r) => r.key === i.key)?.sector !==
              "atendimento",
          );
        note = args.checked
          ? "Itens sem preparo atribuídos ao entregador para separar e conferir."
          : "Separação dos itens sem preparo atribuída ao atendimento.";
      } else if (args.action === "producer") {
        if (!item || item.sector !== "cozinha" || !args.producerId)
          throw new ConvexError("production_invalid");
        const person = await ctx.db.get(args.producerId);
        const route = c.source.catalogOrder?.routes.find(
          (r) => r.itemKey === item.key,
        );
        const physical = c.source.presencialOrder
          ? await ctx.db.get(item.key as Id<"itensPedido">)
          : null;
        const product =
          c.source.catalogOrder?.receipt.bag.items.find(
            (i) => i.itemKey === item.key,
          )?.productId ?? physical?.produtoId;
        const station = product
          ? await stationForItem(
              ctx,
              product,
              route?.station ?? physical?.presencialWorkStation,
            )
          : null;
        const eligible = (await people(ctx, args.unit)).some(
          (p) =>
            p.person._id === person?._id &&
            station &&
            p.stations.includes(station),
        );
        if (!person || !eligible) throw new ConvexError("client_forbidden");
        const old = data.producers.find((p) => p.key === item.key);
        data.producers = [
          ...data.producers.filter((p) => p.key !== item.key),
          {
            key: item.key,
            operatorId: person._id,
            name: person.name,
            code: person.operatorId,
          },
        ];
        note = `Preparador de ${item.name}: ${old ? `${old.code} | ${old.name}` : "A definir"} → ${person.operatorId} | ${person.name}.`;
      } else {
        if (await pendingDuringDeliveryPreparation(ctx, args, c))
          throw new ConvexError("preparing_correction_required");
        if (
          !c.source.items.every(
            (i) =>
              i.prepared ||
              data.checked.some((v) => v.key === i.key) ||
              (data.delegated && i.sector === "atendimento"),
          )
        )
          throw new ConvexError("conference_incomplete");
        // Persist the checked facts before the narrow canonical coordinator authorization reads them.
        const recordId = c.record
          ? c.record._id
          : await ctx.db.insert("orderPaperPreparations", data);
        if (c.record) await ctx.db.patch(recordId, data);
        for (const target of c.source.items.filter(
          (i) => !i.prepared && !(data.delegated && i.sector === "atendimento"),
        ))
          await completeItem(ctx, args, c.actor, target.key);
        const current = await conferenceSource(ctx, args.unit, args.order);
        if (
          !current.items.every(
            (i) => i.prepared || (data.delegated && i.sector === "atendimento"),
          )
        )
          throw new ConvexError("conference_incomplete");
        if (data.delegated) {
          if (current.catalogOrder)
            await ctx.db.patch(current.catalogOrder._id, {
              preparationReadyAt: Date.now(),
              kitchenActive: false,
            });
          if (current.presencialOrder)
            await ctx.db.patch(current.presencialOrder._id, {
              status: "pronto",
            });
        }
        data.submitted = {
          signature: paperOrderSignature(current.items),
          fact,
        };
        if (!retainReadyChecks) {
          data.receiver = undefined;
          data.handoffChecked = [];
        }
        await ctx.db.patch(recordId, data);
        note = "Preparo conferido; encaminhado para recebimento e conferência.";
        await audit(ctx, args, c.actor, version, fingerprint, note);
        return {
          version,
          transition: {
            orderKey: dispatchKey(args.order),
            destination: (await readServiceJourney(ctx, args.unit, args.order))!
              .stage,
          },
          completion: await readPreparationCompletion(
            ctx,
            args.unit,
            args.order,
          ),
        };
      }
    } else {
      if ((!c.submitted && !c.legacyHandoff) || !c.canReceive)
        throw new ConvexError("client_forbidden");
      async function claimReceiver() {
        if (!c!.conference) throw new ConvexError("conference_unavailable");
        data.receiver = fact;
        data.handoffChecked = [];
        await ctx.db.patch(c!.conference._id, {
          owner: fact, state: "claimed", checkedKeys: [],
          fingerprint: c!.source.fingerprint, confirmation: undefined,
          version: c!.conference.version + 1, updatedAt: fact.at,
        });
      }
      if (args.action === "claim") {
        if (
          data.receiver &&
          data.receiver.actor.operatorId !== c.actor._id &&
          !isManagerRole(c.actor.role)
        )
          throw new ConvexError("conference_already_claimed");
        await claimReceiver();
        note = "Recebimento e conferência assumidos.";
      } else {
        if (args.readyHandoff && args.action === "receive" && args.checked && !data.receiver) {
          if (c.conference?.owner && c.conference.owner.actor.operatorId !== c.actor._id)
            throw new ConvexError("conference_already_claimed");
          await claimReceiver();
        }
        if (data.receiver?.actor.operatorId !== c.actor._id)
          throw new ConvexError("conference_not_owner");
        if (args.action === "receive") {
          if (!item || args.checked === undefined)
            throw new ConvexError("production_invalid");
          const conference = c.conference;
          if (args.readyDeliveryReview && !args.checked && conference?.confirmation &&
              data.handoffChecked.some((mark) => mark.key === item.key)) {
            await ctx.db.patch(conference._id, {
              confirmation: undefined,
              checkedKeys: conference.checkedKeys.filter((key) => key !== item.key),
              version: conference.version + 1,
              updatedAt: fact.at,
            });
          }
          if (args.checked && !item.prepared) {
            if (!data.delegated || item.sector !== "atendimento")
              throw new ConvexError("conference_item_not_ready");
            await completeItem(ctx, args, c.actor, item.key);
          }
          data.handoffChecked = data.handoffChecked.filter(
            (i) => i.key !== item.key,
          );
          if (args.checked)
            data.handoffChecked.push({
              key: item.key,
              signature: paperSignature(item),
              fact,
            });
          note = `${args.checked ? "Item recebido e conferido" : "Conferência de recebimento desmarcada"}: ${item.name}`;
        } else if (args.action === "release" || args.action === "confirm_handoff") {
          if (args.readyDeliveryDirect && await readyDeliveryAddressPending(ctx, args))
            throw new ConvexError("delivery_address_pending");
          if (
            c.source.destination === "delivery" &&
            (await dispatchForOrder(ctx, args.unit, args.order))?.issue
          )
            throw new ConvexError("dispatch_issue_pending");
          if (
            !c.source.items.every(
              (i) =>
                i.prepared && data.handoffChecked.some((v) => v.key === i.key),
            )
          )
            throw new ConvexError("conference_incomplete");
          const conference = await conferenceForOrder(
            ctx,
            args.unit,
            args.order,
          );
          if (!conference) throw new ConvexError("conference_unavailable");
          const proof = await hash(c.source.fingerprint);
          const confirmOnly = args.action === "confirm_handoff";
          const canReuseConfirmation = args.readyDeliveryReview && !confirmOnly &&
            (!args.readyDeliveryDirect || confirmedConference(conference, c.source.fingerprint));
          const finalVersion = canReuseConfirmation
            ? conference.version
            : (await changeConference(ctx, {
                ...args, action: "confirm", expectedVersion: conference.version,
                expectedFingerprint: proof, operationId: await hash(args.operationId + ":confirm"),
              }, c.actor, c.legacyHandoff)).version;
          if (confirmOnly) {
            note = "Conferência final confirmada.";
          } else {
            const dispatch = await dispatchForOrder(ctx, args.unit, args.order);
            await changeConference(ctx, {
              ...args, action: "release", expectedVersion: finalVersion,
              expectedFingerprint: proof, operationId: await hash(args.operationId + ":release"),
              ...(c.source.destination === "delivery" && !args.expectedPeriodCourier
                ? { expectedCourierVersion: dispatch?.version ?? 0 } : {}),
            }, c.actor, c.legacyHandoff);
            if (c.source.destination === "delivery" && (await paperCourier(ctx, args.unit, args.order, c.actor)))
              await receivePaperOrder(ctx, args);
            note = "Conferência concluída e pedido liberado para o destino, sem confirmar entrega ao cliente.";
          }
        }
      }
    }
    if (c.record) await ctx.db.patch(c.record._id, data);
    else await ctx.db.insert("orderPaperPreparations", data);
    await audit(ctx, args, c.actor, version, fingerprint, note);
    return {
      version,
      ...(args.action === "release"
        ? {
            transition: {
              orderKey: dispatchKey(args.order),
              destination: (await readServiceJourney(
                ctx,
                args.unit,
                args.order,
              ))!.stage,
            },
          }
        : {}),
    };
  },
});
async function audit(
  ctx: MutationCtx,
  args: Scope & { operationId: string; action: string },
  actor: Doc<"operators">,
  version: number,
  fingerprint: string,
  note: string,
) {
  await ctx.db.insert("orderPaperPreparationEvents", {
    unit: args.unit,
    orderKey: dispatchKey(args.order),
    operationId: args.operationId,
    fingerprint,
    version,
    fact: paperFact(actor),
    action: args.action,
    note,
  });
}
/** Deployment administration only; the user explicitly approved these identities and initial PINs. */
export const configureApprovedTeam531 = internalMutation({
  args: { pinHashes: v.array(v.string()) },
  handler: async (ctx, args) => {
    const key = "DEC-CATALOGO-531:team:v1";
    const existing = await ctx.db
      .query("orderPaperTeamConfigurations")
      .withIndex("by_key", (q) => q.eq("key", key))
      .unique();
    if (existing) return { configured: false, codes: existing.codes };
    if (
      args.pinHashes.length !== 12 ||
      args.pinHashes.some((p) => !isStoredPin(p)) ||
      new Set(args.pinHashes.map((p) => p.split("$")[2])).size !== 12
    )
      throw new ConvexError("operator_configuration_conflict");
    const admin = await ctx.db
      .query("operators")
      .withIndex("by_operatorId", (q) => q.eq("operatorId", "700"))
      .unique();
    if (!admin?.active || admin.role !== "superadmin")
      throw new ConvexError("operator_configuration_conflict");
    const team = [
      {
        code: "002",
        name: "Jailson",
        previous: "Jailson",
        role: "proprietario",
        station: "tradicionais",
      },
      {
        code: "003",
        name: "Operador 01",
        previous: "Atendente",
        role: "producao",
        station: "artesanais",
      },
      {
        code: "004",
        name: "Operador 02",
        previous: "Proprietário fictício",
        role: "producao",
        station: "pizzas",
      },
      {
        code: "005",
        name: "Padeiro 01",
        previous: "Gerente fictício",
        role: "producao",
        station: "padaria",
      },
      {
        code: "006",
        name: "Entregador 01",
        previous: "Caixa fictício",
        role: "delivery",
        station: null,
      },
      {
        code: "007",
        name: "Entregador 02",
        previous: "Atendente fictício",
        role: "delivery",
        station: null,
      },
      {
        code: "008",
        name: "Caixa 01",
        previous: "Produção fictícia",
        role: "caixa",
        station: null,
      },
      {
        code: "009",
        name: "Caixa 02",
        previous: "Separação fictícia",
        role: "caixa",
        station: null,
      },
      {
        code: "010",
        name: "Garçom 01",
        previous: "Estoque fictício",
        role: "atendente",
        station: null,
      },
      {
        code: "011",
        name: "Garçom 02",
        previous: "Financeiro fictício",
        role: "atendente",
        station: null,
      },
      {
        code: "012",
        name: "Atendente 01",
        previous: "Entregador fictício 01",
        role: "atendente",
        station: null,
      },
      {
        code: "013",
        name: "Atendente 02",
        previous: "Entregador fictício 02",
        role: "atendente",
        station: null,
      },
    ] as const;
    const timestamp = Date.now(),
      system = {
        kind: "system" as const,
        id: "DEC-CATALOGO-531",
        baseRole: "configuration",
      };
    for (const [index, target] of team.entries()) {
      const before = await ctx.db
        .query("operators")
        .withIndex("by_operatorId", (q) => q.eq("operatorId", target.code))
        .unique();
      if (
        before &&
        (![target.previous, target.name].some((name) => name === before.name) ||
          !before.units.includes("matriz"))
      )
        throw new ConvexError("operator_configuration_conflict");
      if (
        target.code === "002" &&
        (!before || !["proprietario", "proprietaria"].includes(before.role))
      )
        throw new ConvexError("operator_configuration_conflict");
      const role = target.code === "002" ? before!.role : target.role;
      const patch = {
        name: target.name,
        role,
        pinHash: args.pinHashes[index],
        active: true,
        authVersion: (before?.authVersion ?? 0) + 1,
        updatedAt: new Date(timestamp).toISOString(),
      };
      const id = before
        ? before._id
        : await ctx.db.insert("operators", {
            ...patch,
            operatorId: target.code,
            units: ["matriz"],
            createdBy: admin.operatorId,
            createdAt: new Date(timestamp).toISOString(),
          });
      if (before) await ctx.db.patch(id, patch);
      const saved = (await ctx.db.get(id))!;
      await recordAccessEvent(
        ctx,
        system,
        before ? "operator_configured" : "operator_created",
        target.code,
        "matriz",
        before ? operatorState(before) : undefined,
        operatorState(saved),
      );
      const old = await ctx.db
        .query("productionAssignments")
        .withIndex("by_unit_operator", (q) =>
          q.eq("unit", "matriz").eq("operatorRef", id),
        )
        .unique();
      const stations: ProductionStation[] = target.station
        ? [target.station]
        : [];
      const functions =
        target.code === "002"
          ? (old?.functions ?? [])
          : [target.role as "producao" | "delivery" | "caixa" | "atendente"];
      const assignment = {
        unit: "matriz",
        operatorRef: id,
        stations,
        functions,
        shareCatalog:
          target.code === "002" ? (old?.shareCatalog ?? false) : false,
        whatsappAttendance:
          target.code === "002" ? (old?.whatsappAttendance ?? false) : false,
        removeOrderItems:
          target.code === "002" ? (old?.removeOrderItems ?? false) : false,
        version: (old?.version ?? 0) + 1,
        updatedBy: admin._id,
        updatedAt: timestamp,
      };
      if (old) await ctx.db.patch(old._id, assignment);
      else await ctx.db.insert("productionAssignments", assignment);
      await ctx.db.insert("productionAssignmentEvents", {
        unit: "matriz",
        operatorRef: id,
        actor: admin._id,
        actorName: "Configuração DEC531",
        requestId: await hash(key + target.code),
        fingerprint: JSON.stringify([target.code, stations, functions]),
        before: old?.stations ?? [],
        after: stations,
        permissionsBefore: JSON.stringify({ functions: old?.functions ?? [] }),
        permissionsAfter: JSON.stringify({ functions }),
        version: assignment.version,
        timestamp,
      });
      if (target.station) {
        const previous = await ctx.db
          .query("orderPaperProducerDefaults")
          .withIndex("by_station", (q) =>
            q.eq("unit", "matriz").eq("station", target.station!),
          )
          .unique();
        const value = {
          unit: "matriz",
          station: target.station,
          operatorRef: id,
          updatedAt: timestamp,
          decisionId: "DEC-CATALOGO-531",
        };
        if (previous) await ctx.db.patch(previous._id, value);
        else await ctx.db.insert("orderPaperProducerDefaults", value);
      }
    }
    await ctx.db.insert("orderPaperTeamConfigurations", {
      key,
      at: timestamp,
      codes: team.map((p) => p.code),
    });
    return { configured: true, codes: team.map((p) => p.code) };
  },
});
async function completeItem(
  ctx: MutationCtx,
  args: Scope & { operationId: string },
  actor: Doc<"operators">,
  key: string,
) {
  if (args.order.kind === "catalog") {
    const request = await ctx.db.get(args.order.requestId);
    const order = request?.acceptedOrderId
      ? await ctx.db.get(request.acceptedOrderId)
      : null;
    const route = order?.routes.find((r) => r.itemKey === key);
    if (!order || !route) throw new ConvexError("preparation_review_required");
    let work = order.workItems?.find((i) => i.itemKey === key);
    if (work?.state === "complete") return;
    const input = {
      credential: args.credential,
      unit: "matriz" as const,
      mode:
        route.sector === "cozinha"
          ? ("producao" as const)
          : ("atendimento" as const),
      sector: route.sector,
      orderId: order._id,
      itemKey: key,
    };
    if (!work || work.state === "pending") {
      await advancePreparationItem(
        ctx,
        { ...input, action: "start", expectedVersion: work?.version ?? 0 },
        actor,
      );
      work = (await ctx.db.get(order._id))?.workItems?.find(
        (i) => i.itemKey === key,
      );
    }
    await advancePreparationItem(
      ctx,
      { ...input, action: "complete", expectedVersion: work!.version },
      actor,
    );
  } else {
    const id = ctx.db.normalizeId("itensPedido", key);
    const item = id ? await ctx.db.get(id) : null;
    if (
      !item ||
      item.pedidoId !== args.order.pedidoId ||
      !item.presencialWorkSector
    )
      throw new ConvexError("preparation_review_required");
    if (item.statusProducao === "pronto") return;
    const input = {
      credential: args.credential,
      unit: args.unit,
      sector: item.presencialWorkSector,
      itemId: item._id,
      expectedVersion: item.presencialWorkVersion!,
      requestId: await hash(args.operationId + key + ":start"),
    };
    if (item.presencialPreparationWaiting)
      await startPresencialItem(ctx, input, actor);
    const current = (await ctx.db.get(item._id))!;
    await completePresencialItem(
      ctx,
      {
        ...input,
        expectedVersion: current.presencialWorkVersion!,
        requestId: await hash(args.operationId + key + ":complete"),
      },
      actor,
    );
  }
}
