import { v } from "convex/values";
import { internalMutation, mutation, query } from "../_generated/server";
import { disableSessionPush } from "../notifications/deliveryPushModel";
import {
  operatorActor,
  operatorSessionByCredential,
  recordAccessEvent,
  resolveOperatorSession,
  sessionDigest,
} from "./sessionUtils";

export const read = query({
  args: { credential: v.string(), parentCredential: v.optional(v.string()) },
  handler: async (ctx, { credential, parentCredential }) => {
    const resolved = await resolveOperatorSession(ctx, credential);
    if (!resolved) return null;
    const { operator, session, units } = resolved;
    if (parentCredential !== undefined) {
      const parent = await operatorSessionByCredential(ctx, parentCredential);
      if (!parent || session.delegation?.parent !== parent._id) return null;
    }
    return {
      createdAt: session.createdAt,
      expiresAt: session.expiresAt,
      ...(session.delegation && resolved.delegatedBy ? {
        delegation: {
          actorName: resolved.delegatedBy,
          unit: session.delegation.unit,
          access: session.delegation.access,
        },
      } : {}),
      operator: {
        operatorId: operator.operatorId,
        name: operator.name,
        role: operator.role,
        units,
        functionsByUnit: operator.functionsByUnit,
      },
    };
  },
});

export const revoke = mutation({
  args: { credential: v.string() },
  handler: async (ctx, { credential }) => {
    const hash = await sessionDigest(credential);
    const session = await ctx.db
      .query("operatorSessions")
      .withIndex("by_credential", (q) => q.eq("credentialHash", hash))
      .unique();
    if (!session || session.revokedAt !== undefined) return { success: true };
    await ctx.db.patch(session._id, { revokedAt: Date.now() });
    if (session.delegation) return { success: true };
    await disableSessionPush(ctx, session._id);
    const operator = await ctx.db.get(session.operatorRef);
    if (operator)
      await recordAccessEvent(
        ctx,
        { ...operatorActor(operator), baseRole: session.baseRole },
        "session_revoked",
        operator.operatorId,
      );
    return { success: true };
  },
});

// A durable table change invalidates subscribed/cached queries at expiry.
// Every protected operation also checks the server timestamp, even if this job is delayed.
export const expire = internalMutation({
  args: { sessionId: v.id("operatorSessions") },
  handler: async (ctx, { sessionId }): Promise<null> => {
    const session = await ctx.db.get(sessionId);
    if (
      !session ||
      session.revokedAt !== undefined ||
      Date.now() < session.expiresAt
    )
      return null;
    await ctx.db.patch(sessionId, { revokedAt: Date.now() });
    if (session.delegation) return null;
    await disableSessionPush(ctx, sessionId);
    const operator = await ctx.db.get(session.operatorRef);
    if (operator)
      await recordAccessEvent(
        ctx,
        { kind: "system", id: "session_expiration", baseRole: "system" },
        "session_expired",
        operator.operatorId,
      );
    return null;
  },
});
