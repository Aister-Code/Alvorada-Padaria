import { operationalRoles } from "../auth/rolePermissions";
import { mutation, query } from "../_generated/server";
import { v } from "convex/values";
import { ConvexError } from "convex/values";
import { readPin, storePin } from "../auth/pins";
import {
  assertOwnerProfileManagement,
  operatorActor,
  operatorState,
  publicOperator,
  recordAccessEvent,
  requireManagerSession,
} from "../auth/sessionUtils";
import type { MutationCtx } from "../_generated/server";

const VALID_ROLES = operationalRoles;
type OperationalRole = (typeof VALID_ROLES)[number];

function isValidRole(role: string): role is OperationalRole {
  return (VALID_ROLES as readonly string[]).includes(role);
}

const RESERVED_ID_THRESHOLD = 700;

function nowISO(): string {
  return new Date().toISOString();
}

async function assertTargetOperator(
  ctx: MutationCtx,
  operatorId: string,
  unit: string,
) {
  const op = await ctx.db
    .query("operators")
    .withIndex("by_operatorId", (q) => q.eq("operatorId", operatorId))
    .unique();
  if (!op)
    throw new ConvexError({
      message: "Operador não encontrado.",
      code: "NOT_FOUND",
    });
  if (parseInt(op.operatorId, 10) >= RESERVED_ID_THRESHOLD) {
    throw new ConvexError({
      message: "Este operador é reservado e não pode ser editado.",
      code: "FORBIDDEN",
    });
  }
  if (!op.units.includes(unit)) {
    throw new ConvexError({
      message: "Operador pertence a outra unidade.",
      code: "FORBIDDEN",
    });
  }
  return op;
}

export const listOperatorsByUnit = query({
  args: { credential: v.string(), unit: v.string() },
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, args.unit);
    const all = await ctx.db.query("operators").collect();
    return all
      .filter(
        (op) =>
          op.units.includes(args.unit) &&
          parseInt(op.operatorId, 10) < RESERVED_ID_THRESHOLD &&
          op.role !== "superadmin",
      )
      .sort((a, b) => a.operatorId.localeCompare(b.operatorId))
      .map(publicOperator);
  },
});

export const getOperatorById = query({
  args: { credential: v.string(), unit: v.string(), operatorId: v.string() },
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, args.unit);
    const op = await ctx.db
      .query("operators")
      .withIndex("by_operatorId", (q) => q.eq("operatorId", args.operatorId))
      .unique();
    if (!op || parseInt(op.operatorId, 10) >= RESERVED_ID_THRESHOLD)
      return null;
    if (!op.units.includes(args.unit)) return null;
    return publicOperator(op);
  },
});

export const createOperator = mutation({
  args: {
    credential: v.string(),
    unit: v.string(),
    name: v.string(),
    role: v.string(),
    pinHash: v.string(),
    phone: v.optional(v.string()),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{ success: boolean; operatorId: string }> => {
    const manager = await requireManagerSession(
      ctx,
      args.credential,
      args.unit,
    );
    if (!isValidRole(args.role)) {
      throw new ConvexError({
        message: `Perfil inválido: ${args.role}`,
        code: "BAD_REQUEST",
      });
    }
    assertOwnerProfileManagement(manager.role, undefined, args.role);
    if (readPin(args.pinHash) === null)
      throw new ConvexError({
        code: "BAD_REQUEST",
        message: "Usuário ou senha incorretos.",
      });
    const all = await ctx.db.query("operators").collect();
    const maxId = all
      .map((op) => parseInt(op.operatorId, 10))
      .filter((n) => n < RESERVED_ID_THRESHOLD)
      .reduce((max, n) => Math.max(max, n), 0);
    const nextId = String(maxId + 1).padStart(3, "0");
    const createdId = await ctx.db.insert("operators", {
      operatorId: nextId,
      name: args.name.trim(),
      role: args.role,
      pinHash: await storePin(args.pinHash),
      units: [args.unit],
      active: true,
      phone: args.phone,
      createdBy: manager.operatorId,
      createdAt: nowISO(),
      updatedAt: nowISO(),
    });
    const created = await ctx.db.get(createdId);
    if (!created) throw new Error("operator_created_missing");
    await recordAccessEvent(
      ctx,
      operatorActor(manager),
      "operator_created",
      nextId,
      args.unit,
      undefined,
      operatorState(created),
    );
    return { success: true, operatorId: nextId };
  },
});

export const updateOperator = mutation({
  args: {
    credential: v.string(),
    unit: v.string(),
    operatorId: v.string(),
    name: v.string(),
    role: v.string(),
    phone: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<{ success: boolean }> => {
    const manager = await requireManagerSession(
      ctx,
      args.credential,
      args.unit,
    );
    if (!isValidRole(args.role)) {
      throw new ConvexError({
        message: `Perfil inválido: ${args.role}`,
        code: "BAD_REQUEST",
      });
    }
    const op = await assertTargetOperator(ctx, args.operatorId, args.unit);
    assertOwnerProfileManagement(manager.role, op.role, args.role);
    await ctx.db.patch(op._id, {
      name: args.name.trim(),
      role: args.role,
      phone: args.phone,
      updatedAt: nowISO(),
      authVersion:
        args.role === op.role
          ? (op.authVersion ?? 0)
          : (op.authVersion ?? 0) + 1,
    });
    await recordAccessEvent(
      ctx,
      operatorActor(manager),
      "operator_updated",
      op.operatorId,
      args.unit,
      operatorState(op),
      { ...operatorState(op), name: args.name.trim(), role: args.role },
    );
    return { success: true };
  },
});

export const setOperatorActive = mutation({
  args: {
    credential: v.string(),
    unit: v.string(),
    operatorId: v.string(),
    active: v.boolean(),
  },
  handler: async (ctx, args): Promise<{ success: boolean }> => {
    const manager = await requireManagerSession(
      ctx,
      args.credential,
      args.unit,
    );
    if (args.operatorId === manager.operatorId) {
      throw new ConvexError({
        message: "Você não pode desativar sua própria conta.",
        code: "FORBIDDEN",
      });
    }
    const op = await assertTargetOperator(ctx, args.operatorId, args.unit);
    assertOwnerProfileManagement(manager.role, op.role);
    await ctx.db.patch(op._id, {
      active: args.active,
      updatedAt: nowISO(),
      authVersion:
        args.active === op.active
          ? (op.authVersion ?? 0)
          : (op.authVersion ?? 0) + 1,
    });
    await recordAccessEvent(
      ctx,
      operatorActor(manager),
      "operator_activity_changed",
      op.operatorId,
      args.unit,
      operatorState(op),
      { ...operatorState(op), active: args.active },
    );
    return { success: true };
  },
});

export const resetOperatorPin = mutation({
  args: {
    credential: v.string(),
    unit: v.string(),
    operatorId: v.string(),
    newPinHash: v.string(),
  },
  handler: async (ctx, args): Promise<{ success: boolean }> => {
    const manager = await requireManagerSession(
      ctx,
      args.credential,
      args.unit,
    );
    if (readPin(args.newPinHash) === null)
      throw new ConvexError({
        code: "BAD_REQUEST",
        message: "Usuário ou senha incorretos.",
      });
    const op = await assertTargetOperator(ctx, args.operatorId, args.unit);
    assertOwnerProfileManagement(manager.role, op.role);
    await ctx.db.patch(op._id, {
      pinHash: await storePin(args.newPinHash),
      updatedAt: nowISO(),
      authVersion: (op.authVersion ?? 0) + 1,
    });
    await recordAccessEvent(
      ctx,
      operatorActor(manager),
      "operator_pin_changed",
      op.operatorId,
      args.unit,
    );
    return { success: true };
  },
});
