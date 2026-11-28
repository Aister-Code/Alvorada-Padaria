import { ConvexError, v, type Infer } from "convex/values";
import { mutation, query, type MutationCtx, type QueryCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import { requireManagerSession, resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole, isManagerRole } from "../auth/rolePermissions";
import { basketOrder, type BasketOrder } from "./basketContracts";
import { dispatchForOrder, dispatchKey } from "./dispatchContracts";
import { financialRecord, financialSource } from "./financeHelpers";
import { netReceived } from "./financeContracts";

type Ctx = QueryCtx | MutationCtx;
const contextualAction = v.union(
  v.literal("verify_correction"),
  v.literal("resolve_delivery_issue"),
  v.literal("review_refund"),
);
type Action = Infer<typeof contextualAction>;
const scope = { credential: v.string(), unit: v.string() };
const contextArgs = { ...scope, order: basketOrder, action: contextualAction, subject: v.string() };
type ContextKey = { unit: string; order: BasketOrder; action: Action; subject: string };

async function unitOperator(ctx: Ctx, unit: string, id: Id<"operators">) {
  const person = await ctx.db.get(id);
  if (!person?.active || (!person.units.includes(unit) && !person.units.includes("*")))
    throw new ConvexError("client_forbidden");
  return person;
}

async function sessionInUnit(ctx: Ctx, credential: string, unit: string) {
  const session = await resolveOperatorSession(ctx, credential);
  if (!session || !unit || unit === "*" || (!session.units.includes(unit) && !session.units.includes("*")))
    throw new ConvexError("client_forbidden");
  return session.operator;
}

function extras(ctx: Ctx, unit: string, operatorId: Id<"operators">, action: Action) {
  return ctx.db.query("operationalExtras").withIndex("by_operator_action", q =>
    q.eq("unit", unit).eq("operatorId", operatorId).eq("action", action)).order("desc").first();
}

function latestGrant(ctx: Ctx, key: ContextKey, operatorId: Id<"operators">) {
  return ctx.db.query("contextualOrderGrants").withIndex("by_context", q =>
    q.eq("unit", key.unit).eq("orderKey", dispatchKey(key.order)).eq("action", key.action)
      .eq("subject", key.subject).eq("operatorId", operatorId)).order("desc").first();
}

export async function contextualPermission(
  ctx: Ctx, key: ContextKey, operatorId: Id<"operators">, version: number,
) {
  const grant = await latestGrant(ctx, key, operatorId);
  if (grant && grant.version === version && grant.usedAt === undefined &&
      grant.revokedAt === undefined && grant.expiresAt > Date.now()) return { grant };
  const extra = await extras(ctx, key.unit, operatorId, key.action);
  return extra && extra.revokedAt === undefined ? { grant: null } : null;
}

export async function consumeContextualPermission(
  ctx: MutationCtx, permission: Awaited<ReturnType<typeof contextualPermission>>,
) {
  if (permission?.grant) await ctx.db.patch(permission.grant._id, { usedAt: Date.now() });
}

export const listExtras = query({
  args: { ...scope, operatorId: v.id("operators") },
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, args.unit);
    await unitOperator(ctx, args.unit, args.operatorId);
    const actions: Action[] = ["verify_correction", "resolve_delivery_issue", "review_refund"];
    return Promise.all(actions.map(async action => {
      const row = await extras(ctx, args.unit, args.operatorId, action);
      return { action, enabled: Boolean(row && row.revokedAt === undefined) };
    }));
  },
});

export const setExtra = mutation({
  args: { ...scope, operatorId: v.id("operators"), action: contextualAction, enabled: v.boolean() },
  handler: async (ctx, args) => {
    const manager = await requireManagerSession(ctx, args.credential, args.unit);
    const person = await unitOperator(ctx, args.unit, args.operatorId);
    if (manager._id === person._id || isManagerRole(person.role)) throw new ConvexError("client_forbidden");
    const row = await extras(ctx, args.unit, person._id, args.action);
    const active = row && row.revokedAt === undefined;
    if (args.enabled && !active)
      await ctx.db.insert("operationalExtras", {
        unit: args.unit, operatorId: person._id, action: args.action,
        grantedBy: manager._id, grantedAt: Date.now(),
      });
    if (!args.enabled && active)
      await ctx.db.patch(row._id, { revokedBy: manager._id, revokedAt: Date.now() });
  },
});

async function target(ctx: Ctx, key: ContextKey) {
  if (key.action === "verify_correction") {
    const taskId = ctx.db.normalizeId("orderCorrectionTasks", key.subject);
    if (taskId) {
      const task = await ctx.db.get(taskId);
      return task && task.unit === key.unit && dispatchKey(task.order) === dispatchKey(key.order) &&
        task.state === "pending" && (!task.exchangeInput || task.changeId)
        ? { version: task.version, amountCents: 0 } : null;
    }
    const row = await ctx.db.query("orderConferences")
      .withIndex("by_order", q => q.eq("unit", key.unit).eq("orderKey", dispatchKey(key.order))).unique();
    return row?.corrections?.some(issue => issue.id === key.subject && !issue.verified)
      ? { version: row.version, amountCents: 0 } : null;
  }
  if (key.subject !== "") return null;
  if (key.action === "resolve_delivery_issue") {
    const row = await dispatchForOrder(ctx, key.unit, key.order);
    return row?.issue ? { version: row.version, amountCents: 0 } : null;
  }
  const record = await financialRecord(ctx, key.unit, key.order);
  if (!record?.receipt || !record.adjustmentVersion) return null;
  const source = await financialSource(ctx, key.unit, key.order);
  const amountCents = netReceived(record) - source.totalCents;
  return amountCents > 0 ? { version: record.version, amountCents } : null;
}

function refundReview(ctx: Ctx, key: ContextKey, version: number) {
  return ctx.db.query("refundReviews").withIndex("by_order_version", q =>
    q.eq("unit", key.unit).eq("orderKey", dispatchKey(key.order)).eq("version", version)).unique();
}

export const status = query({
  args: contextArgs,
  handler: async (ctx, args) => {
    const actor = await sessionInUnit(ctx, args.credential, args.unit);
    const manager = isManagerRole(actor.role);
    const cashier = args.action === "review_refund" && hasOperationalRole(actor, ["caixa"], args.unit);
    if (!manager && !cashier) {
      const [grant, extra] = await Promise.all([
        latestGrant(ctx, args, actor._id), extras(ctx, args.unit, actor._id, args.action),
      ]);
      if (!(grant && grant.revokedAt === undefined &&
            (grant.expiresAt > Date.now() || (args.action === "review_refund" && grant.usedAt !== undefined))) &&
          !(extra && extra.revokedAt === undefined)) return null;
    }
    const current = await target(ctx, args);
    if (!current) return null;
    const permission = await contextualPermission(ctx, args, actor._id, current.version);
    const review = args.action === "review_refund" ? await refundReview(ctx, args, current.version) : null;
    if (!manager && !cashier && !permission && review?.operatorId !== actor._id) return null;
    const operators = manager && !review
      ? (await ctx.db.query("operators").collect()).filter(person =>
          person.active && person._id !== actor._id && !isManagerRole(person.role) &&
          (person.units.includes(args.unit) || person.units.includes("*")))
        .map(person => ({ id: person._id, name: person.name, code: person.operatorId }))
      : [];
    return {
      ...current, operators, canAct: manager || cashier || Boolean(permission),
      review: review ? { operatorName: review.operatorName, note: review.note } : null,
    };
  },
});

export const grant = mutation({
  args: { ...contextArgs, operatorId: v.id("operators"), version: v.number(), reason: v.string() },
  handler: async (ctx, args) => {
    const manager = await requireManagerSession(ctx, args.credential, args.unit);
    const person = await unitOperator(ctx, args.unit, args.operatorId);
    const current = await target(ctx, args);
    const reason = args.reason.trim();
    if (manager._id === person._id || isManagerRole(person.role) ||
        !current || current.version !== args.version || reason.length < 3 || reason.length > 500 ||
        (args.action === "review_refund" && await refundReview(ctx, args, current.version)))
      throw new ConvexError("contextual_action_unavailable");
    const now = Date.now();
    const prior = await latestGrant(ctx, args, person._id);
    if (prior && prior.usedAt === undefined && prior.revokedAt === undefined)
      await ctx.db.patch(prior._id, { revokedAt: now });
    await ctx.db.insert("contextualOrderGrants", {
      unit: args.unit, orderKey: dispatchKey(args.order), action: args.action, subject: args.subject,
      version: args.version, operatorId: person._id, grantedBy: manager._id,
      reason, grantedAt: now, expiresAt: now + 15 * 60_000,
    });
  },
});

export const reviewRefund = mutation({
  args: { ...scope, order: basketOrder, version: v.number(), note: v.string() },
  handler: async (ctx, args) => {
    const actor = await sessionInUnit(ctx, args.credential, args.unit);
    const key = { ...args, action: "review_refund" as const, subject: "" };
    const current = await target(ctx, key);
    const note = args.note.trim();
    if (!current || current.version !== args.version || note.length < 3 || note.length > 500)
      throw new ConvexError("contextual_action_unavailable");
    const prior = await refundReview(ctx, key, current.version);
    if (prior?.operatorId === actor._id && prior.note === note) return;
    if (prior) throw new ConvexError("contextual_action_unavailable");
    const permission = await contextualPermission(ctx, key, actor._id, current.version);
    if (!hasOperationalRole(actor, ["gerente", "caixa"], args.unit) && !permission)
      throw new ConvexError("client_forbidden");
    await ctx.db.insert("refundReviews", {
      unit: args.unit, orderKey: dispatchKey(args.order), version: current.version,
      amountCents: current.amountCents, operatorId: actor._id, operatorName: actor.name, note, at: Date.now(),
    });
    await consumeContextualPermission(ctx, permission);
  },
});
