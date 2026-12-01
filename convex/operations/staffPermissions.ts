import { ConvexError, v, type Infer } from "convex/values";
import { makeFunctionReference, type FunctionReturnType } from "convex/server";
import { api } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import { mutation, query, type QueryCtx, type MutationCtx } from "../_generated/server";
import { requireManagerSession } from "../auth/sessionUtils";
import { isManagerRole } from "../auth/rolePermissions";
import { functionRole, functionRoles } from "../production/functions";
import { productionStation } from "../production/contracts";

const scope = { credential: v.string(), unit: v.string() };
const contextualAction = v.union(v.literal("verify_correction"), v.literal("resolve_delivery_issue"), v.literal("review_refund"));
const extraAction = v.union(contextualAction, v.literal("link_delivery_terminal"));
const permission = v.union(
  v.object({ kind: v.literal("function"), action: functionRole }),
  v.object({ kind: v.literal("extra"), action: extraAction }),
);
const batchArgs = {
  ...scope,
  sector: v.optional(v.union(functionRole, v.literal("financeiro"), v.literal("outros"))),
  permission,
  enabled: v.boolean(),
};
const assignment = v.object({
  stations: v.array(productionStation),
  functions: v.array(functionRole),
  soloShiftAuthorized: v.optional(v.boolean()),
  shareCatalog: v.boolean(),
  whatsappAttendance: v.boolean(),
  removeOrderItems: v.boolean(),
  expectedVersion: v.number(),
});
export type StaffExtraAction = Infer<typeof extraAction>;
export type StaffPermission = Infer<typeof permission>;
export type StaffPermissionSector = NonNullable<Infer<typeof batchArgs.sector>>;
type RosterPerson = FunctionReturnType<typeof api.production.stations.list>[number];
type Context = QueryCtx | MutationCtx;
type Unit = { credential: string; unit: string };

const setContextualExtra = makeFunctionReference<"mutation", Unit & {
  operatorId: Id<"operators">; action: Infer<typeof contextualAction>; enabled: boolean;
}>("operations/contextualAccess:setExtra");

function unitScope({ credential, unit }: Unit) {
  return { credential, unit };
}

function extraRow(ctx: Context, unit: string, operatorId: Id<"operators">, action: StaffExtraAction) {
  return ctx.db.query("operationalExtras").withIndex("by_operator_action", q =>
    q.eq("unit", unit).eq("operatorId", operatorId).eq("action", action)).order("desc").first();
}

function checkExtraUnit(unit: string, action: StaffExtraAction) {
  if (action === "link_delivery_terminal" && unit !== "matriz") throw new ConvexError("client_forbidden");
}

function extraRevision(row: Awaited<ReturnType<typeof extraRow>>) {
  return row ? JSON.stringify([row._id, row.revokedAt ?? null]) : null;
}

export const individualExtras = query({
  args: { ...scope, operatorId: v.id("operators") },
  handler: async (ctx, args) => {
    const manager = await requireManagerSession(ctx, args.credential, args.unit);
    const person = await ctx.db.get(args.operatorId);
    if (!person?.active || person._id === manager._id || isManagerRole(person.role) ||
      (!person.units.includes(args.unit) && !person.units.includes("*")))
      throw new ConvexError("client_forbidden");
    const actions: StaffExtraAction[] = ["verify_correction", "resolve_delivery_issue", "review_refund"];
    if (args.unit === "matriz") actions.push("link_delivery_terminal");
    return Promise.all(actions.map(async action => {
      const row = await extraRow(ctx, args.unit, args.operatorId, action);
      return { action, enabled: !!row && row.revokedAt === undefined, revision: extraRevision(row) };
    }));
  },
});

async function writeExtra(ctx: MutationCtx, access: Unit, operatorId: Id<"operators">, action: StaffExtraAction, enabled: boolean) {
  if (action === "link_delivery_terminal") {
    await ctx.runMutation(api.operations.terminals.setExtraAccess, { ...access, operatorId, enabled });
  } else {
    await ctx.runMutation(setContextualExtra, { ...access, operatorId, action, enabled });
  }
}

function checkRequest(requestId: string) {
  if (!/^[a-f0-9]{64}$/.test(requestId)) throw new ConvexError("production_invalid");
}

async function batchPlan(ctx: Context, args: Unit & {
  sector?: StaffPermissionSector;
  permission: StaffPermission;
  enabled: boolean;
}) {
  const access = unitScope(args);
  const actor = await requireManagerSession(ctx, access.credential, access.unit);
  const { sector, permission, enabled } = args;
  if (permission.kind === "extra") checkExtraUnit(access.unit, permission.action);
  const roster = await ctx.runQuery(api.production.stations.list, access);
  const eligible = roster.filter((person: RosterPerson) => person.id !== actor._id && (
    !sector || (sector === "outros"
      ? person.role !== "financeiro" && !functionRoles.some(role => role === person.role)
      : person.role === sector)
  ));
  const before = await Promise.all(eligible.map(async person => {
    if (permission.kind === "function") {
      return { person, enabled: person.functions.includes(permission.action), revision: person.version };
    }
    const extra = await extraRow(ctx, access.unit, person.id, permission.action);
    return {
      person,
      enabled: !!extra && extra.revokedAt === undefined,
      revision: extra ? [extra._id, extra.revokedAt ?? null] : null,
    };
  }));
  const changed = before.filter(row => row.enabled !== enabled).map(row => row.person);
  const revision = JSON.stringify([actor._id, access.unit, sector ?? null, permission, enabled,
    before.map(row => [row.person.id, row.person.code, row.person.name, row.person.role, row.revision, row.enabled])]);
  return { eligible: eligible.length, changed, revision };
}

export const preview = query({
  args: batchArgs,
  handler: async (ctx, args) => {
    const plan = await batchPlan(ctx, args);
    return {
      eligible: plan.eligible,
      changed: plan.changed.map(({ id, code, name }) => ({ id, code, name })),
      revision: plan.revision,
    };
  },
});

export const applyBatch = mutation({
  args: { ...batchArgs, revision: v.string(), requestId: v.string() },
  handler: async (ctx, args) => {
    checkRequest(args.requestId);
    const plan = await batchPlan(ctx, args);
    if (plan.revision !== args.revision) throw new ConvexError("staff_permissions_changed");
    const access = unitScope(args);
    for (const [index, person] of plan.changed.entries()) {
      const { permission, enabled } = args;
      if (permission.kind === "extra") {
        await writeExtra(ctx, access, person.id, permission.action, enabled);
      } else {
        const functions = enabled ? [...person.functions, permission.action] :
          person.functions.filter(role => role !== permission.action);
        await ctx.runMutation(api.production.stations.save, {
          ...access,
          operatorRef: person.id,
          expectedVersion: person.version,
          requestId: args.requestId.slice(0, 56) + index.toString(16).padStart(8, "0"),
          stations: person.stations,
          functions,
        });
      }
    }
    return { changed: plan.changed.length };
  },
});

export const saveIndividual = mutation({
  args: {
    ...scope, operatorId: v.id("operators"), requestId: v.string(),
    assignment: v.optional(assignment),
    extras: v.array(v.object({ action: extraAction, expected: v.union(v.string(), v.null()), enabled: v.boolean() })),
  },
  handler: async (ctx, args) => {
    checkRequest(args.requestId);
    const access = unitScope(args);
    await requireManagerSession(ctx, access.credential, access.unit);
    if (new Set(args.extras.map(extra => extra.action)).size !== args.extras.length)
      throw new ConvexError("production_invalid");
    for (const extra of args.extras) {
      checkExtraUnit(access.unit, extra.action);
      const row = await extraRow(ctx, access.unit, args.operatorId, extra.action);
      const enabled = !!row && row.revokedAt === undefined;
      if (extraRevision(row) !== extra.expected && enabled !== extra.enabled) throw new ConvexError("staff_permissions_changed");
      await writeExtra(ctx, access, args.operatorId, extra.action, extra.enabled);
    }
    if (args.assignment) {
      await ctx.runMutation(api.production.stations.save, {
        ...access, ...args.assignment, operatorRef: args.operatorId, requestId: args.requestId,
      });
    }
    return null;
  },
});
