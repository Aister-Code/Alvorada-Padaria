import { mutation, query } from "../_generated/server";
import { ConvexError, v } from "convex/values";
import { isStoredPin, readPin, storePin, verifyPin } from "./pins";
import { isOwnerRole } from "./rolePermissions";
import {
  assertOwnerProfileManagement,
  assertPinTarget,
  authorizePinAdministration,
  recordAccessEvent,
} from "./sessionUtils";
const administrationArgs = {
  credential: v.optional(v.string()),
  unit: v.optional(v.string()),
};

export const requestReset = mutation({
  args: { operatorId: v.string(), newPinHash: v.string() },
  handler: async (ctx, args) => {
    if (readPin(args.newPinHash) === null)
      throw new ConvexError({
        code: "BAD_REQUEST",
        message: "Usuário ou senha incorretos.",
      });
    const operator = await ctx.db
      .query("operators")
      .withIndex("by_operatorId", (q) => q.eq("operatorId", args.operatorId))
      .unique();
    if (!operator || !operator.active) {
      return { success: false, reason: "not_found" as const };
    }
    const existing = await ctx.db
      .query("pinResets")
      .withIndex("by_operatorId", (q) => q.eq("operatorId", args.operatorId))
      .collect();
    const pending = existing.find((row) => row.status === "pending");
    if (pending) {
      if (
        pending.authVersion === (operator.authVersion ?? 0) &&
        (await verifyPin(args.newPinHash, pending.newPinHash))
      )
        return { success: true };
      throw new ConvexError({
        code: "CONFLICT",
        message: "Usuário ou senha incorretos.",
      });
    }
    await ctx.db.insert("pinResets", {
      operatorId: args.operatorId,
      newPinHash: await storePin(args.newPinHash),
      authVersion: operator.authVersion ?? 0,
      status: "pending",
    });
    return { success: true };
  },
});

export const listPending = query({
  args: administrationArgs,
  handler: async (ctx, args) => {
    const { actor, unit } = await authorizePinAdministration(ctx, args);
    const resets = await ctx.db
      .query("pinResets")
      .withIndex("by_status", (q) => q.eq("status", "pending"))
      .collect();
    const visible = await Promise.all(
      resets.map(async (r) => {
        const op = await ctx.db
          .query("operators")
          .withIndex("by_operatorId", (q) => q.eq("operatorId", r.operatorId))
          .unique();
        if (
          unit !== undefined &&
          (!op || !op.units.includes(unit) || Number(op.operatorId) >= 700 ||
            (isOwnerRole(op.role) && !isOwnerRole(actor.baseRole)))
        )
          return null;
        return {
          _id: r._id,
          _creationTime: r._creationTime,
          operatorId: r.operatorId,
          status: r.status,
          operatorName: op?.name ?? r.operatorId,
        };
      }),
    );
    return visible.filter((r) => r !== null);
  },
});

export const approveReset = mutation({
  args: { ...administrationArgs, resetId: v.id("pinResets") },
  handler: async (ctx, args) => {
    const { actor, unit } = await authorizePinAdministration(ctx, args);
    const reset = await ctx.db.get(args.resetId);
    if (!reset || reset.status !== "pending") return { success: false };
    const operator = await ctx.db
      .query("operators")
      .withIndex("by_operatorId", (q) => q.eq("operatorId", reset.operatorId))
      .unique();
    if (!operator) return { success: false };
    assertPinTarget(operator, unit);
    if (actor.kind === "operator")
      assertOwnerProfileManagement(actor.baseRole, operator.role);
    if (
      !operator.active ||
      reset.authVersion !== (operator.authVersion ?? 0) ||
      !isStoredPin(reset.newPinHash)
    )
      return { success: false };
    await ctx.db.patch(operator._id, {
      pinHash: reset.newPinHash,
      authVersion: (operator.authVersion ?? 0) + 1,
    });
    await ctx.db.patch(args.resetId, {
      status: "approved",
      closedAt: new Date().toISOString(),
      closedBy: actor.id,
    });
    await recordAccessEvent(
      ctx,
      actor,
      "pin_reset_approved",
      operator.operatorId,
      unit,
    );
    return { success: true };
  },
});

export const rejectReset = mutation({
  args: {
    ...administrationArgs,
    resetId: v.id("pinResets"),
    reason: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { actor, unit } = await authorizePinAdministration(ctx, args);
    const reset = await ctx.db.get(args.resetId);
    if (!reset || reset.status !== "pending") return { success: false };
    const operator = await ctx.db
      .query("operators")
      .withIndex("by_operatorId", (q) => q.eq("operatorId", reset.operatorId))
      .unique();
    if (!operator) return { success: false };
    assertPinTarget(operator, unit);
    if (actor.kind === "operator")
      assertOwnerProfileManagement(actor.baseRole, operator.role);
    if (
      args.reason !== undefined &&
      (!args.reason.trim() || args.reason.trim().length > 1000)
    )
      throw new ConvexError("Informe um motivo com até 1000 caracteres.");
    await ctx.db.patch(args.resetId, {
      status: "rejected",
      ...(args.reason ? { decisionReason: args.reason.trim() } : {}),
      closedAt: new Date().toISOString(),
      closedBy: actor.id,
    });
    await recordAccessEvent(
      ctx,
      actor,
      "pin_reset_rejected",
      operator.operatorId,
      unit,
    );
    return { success: true };
  },
});
