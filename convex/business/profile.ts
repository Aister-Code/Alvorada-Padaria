import { ConvexError, v } from "convex/values";
import {
  query,
  mutation,
  type QueryCtx,
  type MutationCtx,
} from "../_generated/server";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole, isManagerRole } from "../auth/rolePermissions";
import {
  businessIdentity,
  businessErrors,
  normalizeBusiness,
} from "./contracts";

const scope = { credential: v.string(), unit: v.string() };
export async function businessAccess(
  ctx: QueryCtx | MutationCtx,
  args: { credential: string; unit: string },
  edit = false,
) {
  const session = await resolveOperatorSession(ctx, args.credential);
  if (!session) throw new ConvexError("client_unauthenticated");
  if (
    !args.unit ||
    args.unit === "*" ||
    !hasOperationalRole(session.operator, ["gerente", "caixa"], args.unit) ||
    (!session.units.includes(args.unit) && !session.units.includes("*")) ||
    (edit && !isManagerRole(session.operator.role))
  )
    throw new ConvexError("client_forbidden");
  return session.operator;
}
export const read = query({
  args: scope,
  handler: async (ctx, args) => {
    const actor = await businessAccess(ctx, args);
    const row = await ctx.db
      .query("businessProfiles")
      .withIndex("by_unit", (q) => q.eq("unit", args.unit))
      .unique();
    return {
      manager: isManagerRole(actor.role),
      version: row?.version ?? 0,
      identity: row?.identity ?? null,
      printer: { model: "Elgin i9", connection: "USB", paperWidthMm: 80 },
      updatedAt: row?.updated.at ?? null,
    };
  },
});
export const save = mutation({
  args: {
    ...scope,
    identity: businessIdentity,
    expectedVersion: v.number(),
    requestId: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await businessAccess(ctx, args, true),
      identity = normalizeBusiness(args.identity);
    const errors = businessErrors(identity);
    if (Object.keys(errors).length)
      throw new ConvexError({ code: "business_invalid", fields: errors });
    if (
      !/^[\w-]{8,100}$/.test(args.requestId) ||
      !Number.isSafeInteger(args.expectedVersion) ||
      args.expectedVersion < 0
    )
      throw new ConvexError("business_invalid");
    const fingerprint = JSON.stringify([identity, args.expectedVersion]);
    const existing = await ctx.db
      .query("businessProfileEvents")
      .withIndex("by_request", (q) =>
        q
          .eq("unit", args.unit)
          .eq("actorId", actor._id)
          .eq("requestId", args.requestId),
      )
      .unique();
    if (existing) {
      if (existing.fingerprint !== fingerprint)
        throw new ConvexError("business_request_conflict");
      return { version: existing.version, identity: existing.after };
    }
    const row = await ctx.db
      .query("businessProfiles")
      .withIndex("by_unit", (q) => q.eq("unit", args.unit))
      .unique();
    if ((row?.version ?? 0) !== args.expectedVersion)
      throw new ConvexError("business_conflict");
    const version = args.expectedVersion + 1,
      fact = {
        at: Date.now(),
        actor: { operatorId: actor._id, name: actor.name, role: actor.role },
      };
    if (row) await ctx.db.patch(row._id, { identity, version, updated: fact });
    else
      await ctx.db.insert("businessProfiles", {
        unit: args.unit,
        identity,
        version,
        updated: fact,
      });
    await ctx.db.insert("businessProfileEvents", {
      unit: args.unit,
      actorId: actor._id,
      requestId: args.requestId,
      fingerprint,
      version,
      before: row?.identity ?? null,
      after: identity,
      fact,
    });
    return { version, identity };
  },
});
export const history = query({
  args: scope,
  handler: async (ctx, args) => {
    await businessAccess(ctx, args, true);
    return ctx.db
      .query("businessProfileEvents")
      .withIndex("by_unit", (q) => q.eq("unit", args.unit))
      .order("desc")
      .take(20);
  },
});
