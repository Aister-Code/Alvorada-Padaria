import { ConvexError, v } from "convex/values";
import { mutation, query, type MutationCtx, type QueryCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import { hasOperationalRole } from "../auth/rolePermissions";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { formatSaleQuantity } from "../catalog/saleQuantity";
import { stationNames, stationSector } from "../production/contracts";
import { basketOrder, type BasketOrder } from "./basketContracts";
import { preparingDeliveryProblemCode, preparingDeliveryProblemLabels } from "./correctionTaskContracts";
import {
  canReadCorrectionTask, changeCorrectionTask, correctionTaskClosed, correctionTaskContext,
  createCorrectionTask, taskHash, taskView,
} from "./correctionTasks";
import { conferenceKey, conferenceSource } from "./fulfillment";
import { reasonAttachmentIds } from "./reasonMediaContracts";
import { readServiceJourney } from "./serviceJourney";

type Ctx = QueryCtx | MutationCtx;
type Task = Doc<"orderCorrectionTasks">;
const access = { credential: v.string(), unit: v.string() };
const scope = { ...access, order: basketOrder };

async function deliveryActor(ctx: Ctx, args: { credential: string; unit: string }) {
  const session = await resolveOperatorSession(ctx, args.credential);
  if (args.unit !== "matriz" || !session || !session.units.some(unit => unit === args.unit || unit === "*") ||
      !hasOperationalRole(session.operator, ["gerente", "atendente"], args.unit)) return null;
  return session.operator;
}

async function preparingOrder(ctx: Ctx, unit: string, order: BasketOrder) {
  if (unit !== "matriz" || (await readServiceJourney(ctx, unit, order))?.stage !== "preparing") return null;
  const source = await conferenceSource(ctx, unit, order);
  return source.destination === "delivery" && source.required && !source.cancelled && !source.presencialOrder?.encomenda ? source : null;
}

async function requireOrder(ctx: MutationCtx, args: { credential: string; unit: string; order: BasketOrder; operationId: string }) {
  const actor = await deliveryActor(ctx, args);
  if (!actor) throw new ConvexError("client_forbidden");
  if (!/^[a-f0-9]{64}$/.test(args.operationId) || !await preparingOrder(ctx, args.unit, args.order))
    throw new ConvexError("preparing_problem_unavailable");
}

function preparingRows(ctx: Ctx, unit: string, key: string) {
  return ctx.db.query("orderCorrectionTasks").withIndex("by_order", q => q.eq("unit", unit).eq("orderKey", key))
    .filter(q => q.neq(q.field("preparingProblem"), undefined)).collect();
}

async function problemView(ctx: Ctx, task: Task, actor: Doc<"operators">) {
  if (!task.preparingProblem || correctionTaskClosed(task)) return null;
  const readable = await canReadCorrectionTask(ctx, actor, task);
  const view = readable ? await taskView(ctx, actor, task) : null;
  const canReceive = view?.canReceive === true;
  const canCorrect = view?.canCorrect === true;
  const state = canReceive ? "check" as const : task.corrected ? "awaiting" as const
    : task.preparingProblem.returned ? "returned" as const : "awaiting" as const;
  return {
    id: task._id, version: task.version, reason: task.preparingProblem.code,
    target: `${task.itemName} · ${formatSaleQuantity(task.quantity, view?.saleUnit)}`,
    detail: task.preparingProblem.detail, attachmentIds: readable ? task.attachmentIds : undefined,
    state, canCorrect, fingerprint: view?.fingerprint ?? "",
    responsible: [stationSector(task.station) === "cozinha" ? "Cozinha" : "Separação", stationNames[task.station], task.recipient.name]
      .filter((value, index, parts) => parts.indexOf(value) === index).join(" · "),
  };
}

export const detail = query({
  args: { ...scope, reporting: v.boolean() },
  handler: async (ctx, args) => {
    const actor = await deliveryActor(ctx, args);
    const source = actor && await preparingOrder(ctx, args.unit, args.order);
    if (!actor || !source) return null;
    const orderKey = conferenceKey(args.order);
    const context = args.reporting ? await correctionTaskContext(ctx, args, true) : null;
    const problems = (await Promise.all((await preparingRows(ctx, args.unit, orderKey))
      .filter(task => source.items.some(item => item.key === task.itemKey))
      .map(task => problemView(ctx, task, actor)))).filter(problem => problem !== null);
    return { number: source.number, items: context?.items ?? [], problems };
  },
});

export const overview = query({
  args: access,
  handler: async (ctx, args) => {
    const actor = await deliveryActor(ctx, args);
    if (!actor) return [];
    const tasks = await ctx.db.query("orderCorrectionTasks").withIndex("by_unit_time", q => q.eq("unit", args.unit))
      .filter(q => q.and(q.neq(q.field("preparingProblem"), undefined),
        q.or(q.eq(q.field("state"), "pending"), q.eq(q.field("state"), "corrected")))).collect();
    const batches = new Map<string, Task[]>();
    for (const task of tasks) {
      const batch = batches.get(task.orderKey) ?? [];
      batch.push(task);
      batches.set(task.orderKey, batch);
    }
    const rows = await Promise.all(Array.from(batches, async ([key, batch]) => {
      const source = await preparingOrder(ctx, args.unit, batch[0].order);
      if (!source) return null;
      const active = batch.filter(task => source.items.some(item => item.key === task.itemKey));
      const views = await Promise.all(active.map(task => problemView(ctx, task, actor)));
      const actionable = views.some(problem => problem?.canCorrect || problem?.state === "check");
      return active.length ? { key, count: active.length, actionable, ids: active.map(task => `correction:${task._id}`) } : null;
    }));
    return rows.filter(row => row !== null);
  },
});

export const report = mutation({
  args: { ...scope, operationId: v.string(), reason: preparingDeliveryProblemCode, itemKey: v.string(),
    detail: v.string(), recipientId: v.id("operators"), expectedFingerprint: v.string(), attachmentIds: reasonAttachmentIds },
  handler: async (ctx, args) => {
    await requireOrder(ctx, args);
    const { reason, detail: note, ...target } = args;
    const detail = note.trim();
    if (!detail || detail.length > 72) throw new ConvexError("preparing_problem_invalid");
    return createCorrectionTask(ctx, { ...target, destination: "sender", reason: preparingDeliveryProblemLabels[reason].name }, { code: reason, detail });
  },
});

export const change = mutation({
  args: { ...scope, operationId: v.string(),
    action: v.union(v.literal("adjust"), v.literal("return"), v.literal("confirm")),
    selection: v.array(v.object({ id: v.id("orderCorrectionTasks"), version: v.number(), fingerprint: v.string() })) },
  handler: async (ctx, args) => {
    await requireOrder(ctx, args);
    const { selection, action, unit, credential, order } = args;
    if (!selection.length || (action !== "confirm" && selection.length !== 1) ||
        new Set(selection.map(item => item.id)).size !== selection.length)
      throw new ConvexError("preparing_problem_invalid");
    for (const choice of selection) {
      const task = await ctx.db.get(choice.id);
      if (!task?.preparingProblem || task.unit !== unit || task.orderKey !== conferenceKey(order) ||
          (action === "return" && task.state !== "corrected" && task.version === choice.version))
        throw new ConvexError("preparing_problem_unavailable");
      await changeCorrectionTask(ctx, {
        unit, credential, id: choice.id, expectedVersion: choice.version, expectedFingerprint: choice.fingerprint,
        action: action === "confirm" ? "receive" : action === "return" ? "reopen" : "correct",
        operationId: await taskHash([args.operationId, action, choice.id]),
      }, true);
    }
    return { count: selection.length };
  },
});
