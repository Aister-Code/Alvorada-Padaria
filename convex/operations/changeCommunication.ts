import { ConvexError, v } from "convex/values";
import {
  query,
  mutation,
  type QueryCtx,
  type MutationCtx,
} from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole, isManagerRole } from "../auth/rolePermissions";
import { basketOrder, type BasketOrder } from "./basketContracts";
import { dispatchKey } from "./dispatchContracts";
import { changeSource } from "./changesHelpers";
import {
  communicationDifferences,
  physicalItemSignature,
} from "./changeCommunicationModel";
import { stationForItem, assignedStations } from "../production/stations";
import {
  productionStation,
  stationNames,
  stationSector,
  type ProductionStation,
} from "../production/contracts";
import {
  taskHash,
  taskActor,
  correctionOrder,
  recordTaskEvent,
} from "./correctionTasks";
import { conferenceKey } from "./fulfillment";
import { plannedPaperProducers } from "./paperPreparationModel";
import { readCorrectionCoverage } from "../production/correctionCoverage";
import { stationForUnit } from "./printStations";
import { enqueueProductionPrint } from "./productionPrints";
import { isCounterOrTable } from "./operationalOrderPolicy";
type Ctx = QueryCtx | MutationCtx;
const scope = {
  credential: v.string(),
  unit: v.literal("matriz"),
  order: basketOrder,
  changeId: v.id("orderChanges"),
};
type Scope = {
  credential: string;
  unit: "matriz";
  order: BasketOrder;
  changeId: Id<"orderChanges">;
};
async function access(ctx: Ctx, args: Scope) {
  const session = await resolveOperatorSession(ctx, args.credential);
  if (
    !session ||
    !hasOperationalRole(
      session.operator,
      ["gerente", "atendente", "caixa"],
      args.unit,
    ) ||
    (!session.units.includes(args.unit) && !session.units.includes("*"))
  )
    throw new ConvexError("client_forbidden");
  const change = await ctx.db.get(args.changeId);
  if (
    !change ||
    change.unit !== args.unit ||
    change.orderKey !== dispatchKey(args.order) ||
    (change.requested.actor.operatorId !== session.operator._id &&
      !isManagerRole(session.operator.role))
  )
    throw new ConvexError("client_forbidden");
  return { actor: session.operator, change };
}
async function recipients(
  ctx: Ctx,
  unit: string,
  stations: ProductionStation[],
) {
  const people = await ctx.db.query("operators").collect();
  const result: {
    id: Id<"operators">;
    name: string;
    code: string;
    station: ProductionStation;
    label: string;
  }[] = [];
  for (const person of people) {
    if (
      !person.active ||
      (!person.units.includes(unit) && !person.units.includes("*"))
    )
      continue;
    const assigned = await assignedStations(ctx, person, unit);
    for (const station of stations) {
      if (
        !assigned.includes(station) ||
        !hasOperationalRole(
          person,
          stationSector(station) === "cozinha"
            ? ["gerente", "producao", "atendente", "caixa"]
            : ["gerente", "atendente", "caixa", "separacao"],
          unit,
        )
      )
        continue;
      if (
        (await readCorrectionCoverage(ctx, unit, person._id, station))
          ?.available === false
      )
        continue;
      result.push({
        id: person._id,
        name: person.name,
        code: person.operatorId,
        station,
        label: stationNames[station],
      });
    }
  }
  return result;
}
async function contextFor(ctx: Ctx, args: Scope, change: Doc<"orderChanges">) {
  const source = await changeSource(ctx, args.unit, args.order);
  const fingerprint = await taskHash([
    change._id,
    change.version,
    source.fingerprint,
  ]);
  if (
    change.state !== "approved" ||
    change.cancelAll ||
    source.cancelled ||
    !change.previousItems ||
    !change.appliedItems
  )
    return {
      number: source.number,
      customer: source.customer,
      fingerprint,
      items: [],
      printingAvailable: false,
    };
  const differences = communicationDifferences(
    change.previousItems,
    change.items,
  );
  const defaults = await plannedPaperProducers(ctx, args.unit, args.order);
  const native =
    args.order.kind === "presencial"
      ? await ctx.db.get(args.order.pedidoId)
      : null;
  const nativeItems = native
    ? await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", native._id))
        .collect()
    : [];
  const catalog =
    args.order.kind === "catalog"
      ? await ctx.db.get(args.order.requestId)
      : null;
  const items = [];
  for (const difference of differences) {
    const desired = change.items.find(
      (i) => difference.afterKeys.includes(i.key) && i.quantity > 0,
    );
    const previous = change.previousItems.find((i) =>
      difference.beforeKeys.includes(i.key),
    );
    const reference = desired ?? previous;
    if (!reference) continue;
    const applied = desired
      ? change.appliedItems.filter(
          (i) =>
            i.key === desired.key ||
            i.configuration?.itemKey === `${change._id}:${desired.key}` ||
            (!change.previousItems!.some((p) => p.key === i.key) &&
              physicalItemSignature(i) === physicalItemSignature(desired)),
        )
      : [];
    const live = applied.every((i) =>
      source.items.some(
        (now) =>
          now.key === i.key &&
          physicalItemSignature(now) === physicalItemSignature(i),
      ),
    );
    if (!live || (desired && applied.length === 0)) continue;
    const station = await stationForItem(ctx, reference.productId);
    if (!station) continue;
    const stations =
      station === "separacao" ? [station] : [station, "separacao" as const];
    const options = await recipients(ctx, args.unit, stations);
    const forwarded = catalog
      ? !!catalog.acceptedOrderId
      : [...applied.map((i) => i.key), ...difference.beforeKeys].some((key) =>
          nativeItems.some(
            (i) => i._id === key && i.presencialSentAt !== undefined,
          ),
        );
    const producer = defaults.find((p) => applied.some((i) => i.key === p.key));
    const preferred = options.find(
      (p) => p.station === station && p.id === producer?.operatorId,
    );
    const existing = (change.communications ?? []).filter(
      (c) => c.key === difference.key,
    );
    items.push({
      ...difference,
      productId: reference.productId,
      quantity: reference.quantity,
      appliedKeys: applied.map((i) => i.key),
      station,
      forwarded,
      recipients: options,
      preferredRecipient: preferred
        ? `${preferred.station}:${preferred.id}`
        : null,
      registered: existing.length > 0,
    });
  }
  const printing = await stationForUnit(ctx, args.unit);
  return {
    number: source.number,
    customer: source.customer,
    fingerprint,
    items,
    printingAvailable: !!printing?.enabled,
  };
}
export const context = query({
  args: scope,
  handler: async (ctx, args) => {
    const { change } = await access(ctx, args);
    return contextFor(ctx, args, change);
  },
});
export const record = mutation({
  args: {
    ...scope,
    expectedFingerprint: v.string(),
    operationId: v.string(),
    print: v.boolean(),
    personallyCommunicated: v.boolean(),
    selected: v.array(
      v.object({
        key: v.string(),
        recipientId: v.id("operators"),
        station: productionStation,
      }),
    ),
  },
  handler: async (ctx, args) => {
    const { actor, change } = await access(ctx, args);
    if (
      !/^[a-f0-9]{64}$/.test(args.operationId) ||
      !args.selected.length ||
      args.selected.length > 100 ||
      new Set(args.selected.map((i) => i.key)).size !== args.selected.length
    )
      throw new ConvexError("change_invalid");
    const signature = JSON.stringify([
      args.expectedFingerprint,
      args.selected,
      args.print,
      args.personallyCommunicated,
    ]);
    const previous = (change.communications ?? []).filter(
      (c) => c.operationId === args.operationId,
    );
    if (previous.length) {
      if (previous.some((c) => c.signature !== signature))
        throw new ConvexError("change_conflict");
      return {
        count: previous.length,
        queuedForSend: previous.every((c) => c.queuedForSend),
      };
    }
    const context = await contextFor(ctx, args, change);
    if (context.fingerprint !== args.expectedFingerprint)
      throw new ConvexError("change_conflict");
    const fact = { actor: taskActor(actor), at: Date.now() };
    const additions: NonNullable<typeof change.communications> = [];
    const printable = new Set<string>();
    for (const selected of args.selected) {
      const item = context.items.find(
        (i) => i.key === selected.key && !i.registered,
      );
      const target = item?.recipients.find(
        (p) => p.id === selected.recipientId && p.station === selected.station,
      );
      if (!item || !target) throw new ConvexError("change_conflict");
      const recipient = await ctx.db.get(target.id);
      if (!recipient) throw new ConvexError("client_forbidden");
      let taskId: Id<"orderCorrectionTasks"> | undefined;
      if (item.forwarded) {
        const actual = await correctionOrder(ctx, args.unit, args.order);
        const active = actual.items.find((i) =>
          item.appliedKeys.includes(i.key),
        );
        const key = active?.key ?? item.beforeKeys[0] ?? item.key;
        const existing = await ctx.db
          .query("orderCorrectionTasks")
          .withIndex("by_order", (q) =>
            q.eq("unit", args.unit).eq("orderKey", conferenceKey(args.order)),
          )
          .collect();
        if (
          existing.some(
            (t) =>
              t.itemKey === key &&
              t.station === target.station &&
              !["received", "delivered"].includes(t.state),
          )
        )
          throw new ConvexError("correction_already_pending");
        const requiresAuthorization =
          !!active?.prepared &&
          stationSector(target.station) === "cozinha" &&
          !(
            actual.source.presencialOrder &&
            isCounterOrTable(actual.source.presencialOrder)
          );
        taskId = await ctx.db.insert("orderCorrectionTasks", {
          unit: args.unit,
          order: args.order,
          orderKey: conferenceKey(args.order),
          version: 1,
          state: "pending",
          number: context.number,
          customer: context.customer,
          channel: actual.channel,
          ...(actual.table ? { table: actual.table } : {}),
          itemKey: key,
          productId: item.productId,
          itemName: item.name,
          quantity: item.quantity,
          station: target.station,
          recipient: taskActor(recipient),
          destination: "sender",
          reason: item.request,
          reported: fact,
          requiresAuthorization,
          ...(requiresAuthorization && isManagerRole(actor.role)
            ? { authorized: fact }
            : {}),
          itemFingerprint:
            active?.fingerprint ?? (await taskHash([change._id, key])),
          updatedAt: fact.at,
          sourceChangeId: change._id,
          completedMessage: item.completed,
          communicationOnly: !active,
        });
        await recordTaskEvent(
          ctx,
          (await ctx.db.get(taskId))!,
          "requested",
          actor,
          item.request,
          null,
        );
        for (const key of [...item.appliedKeys, ...item.beforeKeys])
          printable.add(key);
      }
      additions.push({
        key: item.key,
        itemName: item.name,
        request: item.request,
        completed: item.completed,
        recipient: taskActor(recipient),
        station: target.station,
        fact,
        personallyCommunicated: args.personallyCommunicated,
        queuedForSend: !item.forwarded,
        ...(taskId ? { taskId } : {}),
        operationId: args.operationId,
        signature,
      });
    }
    if (args.print && printable.size) {
      if (!context.printingAvailable)
        throw new ConvexError("print_unavailable");
      await enqueueProductionPrint(ctx, {
        unit: args.unit,
        order: args.order,
        actor,
        requestId: args.operationId,
        onlyKeys: [...printable],
      });
    }
    const patch = {
      communications: [...(change.communications ?? []), ...additions],
    };
    await ctx.db.patch(change._id, patch);
    await ctx.db.insert("orderChangeEvents", {
      unit: args.unit,
      changeId: change._id,
      orderKey: change.orderKey,
      actor: fact.actor,
      at: fact.at,
      action: "communication",
      version: change.version,
      before: JSON.stringify(change),
      after: JSON.stringify({ ...change, ...patch }),
      note: additions
        .map(
          (c) =>
            `${c.itemName}: ${c.request}${c.personallyCommunicated ? " · Comunicação pessoal confirmada" : c.queuedForSend ? " · No envio para preparo" : " · Encaminhado ao responsável"}`,
        )
        .join("\n"),
    });
    return {
      count: additions.length,
      queuedForSend: additions.every((c) => c.queuedForSend),
    };
  },
});
