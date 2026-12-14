import { ConvexError, v } from "convex/values";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import {
  requireManagerSession,
  resolveOperatorSession,
} from "../auth/sessionUtils";
import { actorFact, commissionRules } from "../operations/commissions";

const scope = { credential: v.string(), unit: v.string() };
const profileField = v.union(
  v.literal("name"),
  v.literal("phone"),
  v.literal("document"),
);
type Ctx = QueryCtx | MutationCtx;

async function ownSession(
  ctx: Ctx,
  args: { credential: string; unit: string },
) {
  const session = await resolveOperatorSession(ctx, args.credential);
  if (
    !session ||
    !args.unit ||
    args.unit === "*" ||
    (!session.units.includes(args.unit) && !session.units.includes("*"))
  )
    throw new ConvexError("client_forbidden");
  return session;
}

export const mine = query({
  args: scope,
  handler: async (ctx, args) => {
    const { operator } = await ownSession(ctx, args);
    const [notices, requests, rules] = await Promise.all([
      ctx.db
        .query("collaboratorNotices")
        .withIndex("by_unit_time", (q) => q.eq("unit", args.unit))
        .filter((q) => q.eq(q.field("active"), true))
        .order("desc")
        .take(50),
      ctx.db
        .query("collaboratorProfileRequests")
        .withIndex("by_collaborator", (q) =>
          q.eq("unit", args.unit).eq("collaboratorId", operator._id),
        )
        .order("desc")
        .take(50),
      commissionRules(ctx, args.unit),
    ]);
    return {
      name: operator.name,
      code: operator.operatorId,
      role: operator.role,
      phone: operator.phone ?? null,
      notices,
      requests,
      rules: rules
        ? {
            deliveryCents: rules.deliveryCents,
            correctionCents: rules.correctionCents,
          }
        : null,
    };
  },
});

export const requestProfile = mutation({
  args: { ...scope, field: profileField, note: v.string() },
  handler: async (ctx, args) => {
    const { operator } = await ownSession(ctx, args);
    const note = args.note.trim();
    if (!note || note.length > 300) throw new ConvexError("profile_invalid");
    const prior = await ctx.db
      .query("collaboratorProfileRequests")
      .withIndex("by_collaborator", (q) =>
        q.eq("unit", args.unit).eq("collaboratorId", operator._id),
      )
      .filter((q) =>
        q.and(
          q.eq(q.field("state"), "pending"),
          q.eq(q.field("field"), args.field),
        ),
      )
      .first();
    if (prior?.note === note) return prior._id;
    if (prior) throw new ConvexError("profile_pending");
    return ctx.db.insert("collaboratorProfileRequests", {
      unit: args.unit,
      collaboratorId: operator._id,
      field: args.field,
      note,
      state: "pending",
      version: 1,
      fact: actorFact(operator),
    });
  },
});

export const decideProfile = mutation({
  args: {
    ...scope,
    requestId: v.id("collaboratorProfileRequests"),
    expectedVersion: v.number(),
    action: v.union(
      v.literal("withdrawn"),
      v.literal("reviewed"),
      v.literal("rejected"),
    ),
  },
  handler: async (ctx, args) => {
    const actor =
      args.action === "withdrawn"
        ? (await ownSession(ctx, args)).operator
        : await requireManagerSession(ctx, args.credential, args.unit);
    const row = await ctx.db.get(args.requestId);
    if (
      !row ||
      row.unit !== args.unit ||
      (args.action === "withdrawn" && row.collaboratorId !== actor._id)
    )
      throw new ConvexError("client_forbidden");
    if (row.state !== "pending" || row.version !== args.expectedVersion)
      throw new ConvexError("profile_conflict");
    await ctx.db.patch(row._id, {
      state: args.action,
      version: row.version + 1,
      decided: actorFact(actor),
    });
  },
});

export const manage = query({
  args: scope,
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, args.unit);
    const [notices, requests] = await Promise.all([
      ctx.db
        .query("collaboratorNotices")
        .withIndex("by_unit_time", (q) => q.eq("unit", args.unit))
        .order("desc")
        .take(50),
      ctx.db
        .query("collaboratorProfileRequests")
        .withIndex("by_unit_state", (q) =>
          q.eq("unit", args.unit).eq("state", "pending"),
        )
        .order("desc")
        .take(50),
    ]);
    return { notices, requests };
  },
});

export const saveNotice = mutation({
  args: {
    ...scope,
    noticeId: v.optional(v.id("collaboratorNotices")),
    expectedVersion: v.number(),
    title: v.string(),
    body: v.string(),
    active: v.boolean(),
  },
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, args.unit);
    const title = args.title.trim(),
      body = args.body.trim();
    if (!title || title.length > 90 || !body || body.length > 700)
      throw new ConvexError("notice_invalid");
    const row = args.noticeId ? await ctx.db.get(args.noticeId) : null;
    if (args.noticeId && row?.unit !== args.unit)
      throw new ConvexError("client_forbidden");
    if ((row?.version ?? 0) !== args.expectedVersion)
      throw new ConvexError("notice_conflict");
    const patch = {
      title,
      body,
      active: args.active,
      version: args.expectedVersion + 1,
      fact: actorFact(actor),
    };
    if (row) {
      await ctx.db.patch(row._id, patch);
      return row._id;
    }
    return ctx.db.insert("collaboratorNotices", { unit: args.unit, ...patch });
  },
});
