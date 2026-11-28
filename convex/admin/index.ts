import { mutation, query } from "../_generated/server";
import { v, ConvexError } from "convex/values";
import { storePin } from "../auth/pins";
import {
  operatorState,
  publicOperator,
  recordAccessEvent,
  requireProviderAdmin,
} from "../auth/sessionUtils";

export const bootstrapSuperAdmin = mutation({
  args: {},
  handler: async (ctx) => {
    await requireProviderAdmin(ctx);
    const identity = await ctx.auth.getUserIdentity();
    if (!identity)
      throw new ConvexError({
        code: "UNAUTHENTICATED",
        message: "Não autenticado",
      });
    const existing = await ctx.db
      .query("users")
      .withIndex("by_role", (q) => q.eq("role", "superadmin"))
      .first();
    if (existing)
      throw new ConvexError({
        code: "CONFLICT",
        message: "Superadmin já existe",
      });
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier),
      )
      .unique();
    if (!user)
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Usuário não encontrado",
      });
    await ctx.db.patch(user._id, { role: "superadmin" });
    return { success: true };
  },
});

export const getMe = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    return await ctx.db
      .query("users")
      .withIndex("by_token", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier),
      )
      .unique();
  },
});

export const listOperators = query({
  args: {},
  handler: async (ctx) => {
    await requireProviderAdmin(ctx);
    return (await ctx.db.query("operators").collect()).map(publicOperator);
  },
});

export const createOperator = mutation({
  args: {
    operatorId: v.string(),
    name: v.string(),
    role: v.string(),
    pin: v.string(),
    units: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    await requireProviderAdmin(ctx);
    const existing = await ctx.db
      .query("operators")
      .withIndex("by_operatorId", (q) => q.eq("operatorId", args.operatorId))
      .unique();
    if (existing)
      throw new ConvexError({ code: "CONFLICT", message: "ID já em uso" });
    const createdId = await ctx.db.insert("operators", {
      operatorId: args.operatorId,
      name: args.name,
      role: args.role,
      pinHash: await storePin(`pin_${args.pin}`),
      units: args.units,
      active: true,
    });
    const created = await ctx.db.get(createdId);
    if (!created) throw new Error("operator_created_missing");
    const actor = await requireProviderAdmin(ctx);
    await recordAccessEvent(
      ctx,
      { kind: "provider", id: actor._id, baseRole: "superadmin" },
      "operator_created",
      args.operatorId,
      undefined,
      undefined,
      operatorState(created),
    );
    return { success: true };
  },
});

export const toggleOperator = mutation({
  args: { operatorId: v.string() },
  handler: async (ctx, args) => {
    await requireProviderAdmin(ctx);
    const op = await ctx.db
      .query("operators")
      .withIndex("by_operatorId", (q) => q.eq("operatorId", args.operatorId))
      .unique();
    if (!op)
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Operador não encontrado",
      });
    await ctx.db.patch(op._id, {
      active: !op.active,
      authVersion: (op.authVersion ?? 0) + 1,
    });
    const actor = await requireProviderAdmin(ctx);
    await recordAccessEvent(
      ctx,
      { kind: "provider", id: actor._id, baseRole: "superadmin" },
      "operator_activity_changed",
      op.operatorId,
      undefined,
      operatorState(op),
      { ...operatorState(op), active: !op.active },
    );
    return { success: true };
  },
});

export const resetOperatorPin = mutation({
  args: { operatorId: v.string(), newPin: v.string() },
  handler: async (ctx, args) => {
    await requireProviderAdmin(ctx);
    const op = await ctx.db
      .query("operators")
      .withIndex("by_operatorId", (q) => q.eq("operatorId", args.operatorId))
      .unique();
    if (!op)
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Operador não encontrado",
      });
    await ctx.db.patch(op._id, {
      pinHash: await storePin(`pin_${args.newPin}`),
      authVersion: (op.authVersion ?? 0) + 1,
    });
    const actor = await requireProviderAdmin(ctx);
    await recordAccessEvent(
      ctx,
      { kind: "provider", id: actor._id, baseRole: "superadmin" },
      "operator_pin_changed",
      op.operatorId,
    );
    return { success: true };
  },
});

export const listAllPinResets = query({
  args: {},
  handler: async (ctx) => {
    await requireProviderAdmin(ctx);
    return (await ctx.db.query("pinResets").collect()).map(
      ({ _id, _creationTime, operatorId, status }) => ({
        _id,
        _creationTime,
        operatorId,
        status,
      }),
    );
  },
});

export const getStats = query({
  args: {},
  handler: async (ctx) => {
    await requireProviderAdmin(ctx);
    const operators = await ctx.db.query("operators").collect();
    const pinResets = await ctx.db
      .query("pinResets")
      .withIndex("by_status", (q) => q.eq("status", "pending"))
      .collect();
    const categories = await ctx.db.query("categories").collect();
    const products = await ctx.db.query("products").collect();
    return {
      totalOperators: operators.length,
      activeOperators: operators.filter((o) => o.active).length,
      pendingPinResets: pinResets.length,
      totalCategories: categories.length,
      totalProducts: products.length,
    };
  },
});
