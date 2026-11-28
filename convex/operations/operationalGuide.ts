import { v, ConvexError } from "convex/values";
import { mutation, query, type MutationCtx, type QueryCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import { isManagerRole, isOwnerRole } from "../auth/rolePermissions";
import { operatorActor, recordAccessEvent, resolveOperatorSession } from "../auth/sessionUtils";

const scope = { credential: v.string(), unit: v.string() };
const hasUnit = (units: string[], unit: string) =>
  Boolean(unit && unit !== "*" && (units.includes(unit) || units.includes("*")));

function manageable(actor: Doc<"operators">, member: Doc<"operators">, unit: string) {
  return member.active && hasUnit(member.units, unit) &&
    (!isOwnerRole(member.role) || isOwnerRole(actor.role));
}

async function manager(ctx: QueryCtx | MutationCtx, { credential, unit }: { credential: string; unit: string }) {
  const access = await resolveOperatorSession(ctx, credential, "operational_guide");
  return access && !access.session.delegation && isManagerRole(access.operator.role) && hasUnit(access.units, unit)
    ? access.operator
    : null;
}

export const mine = query({
  args: { credential: v.string() },
  handler: async (ctx, { credential }) => {
    const access = await resolveOperatorSession(ctx, credential);
    if (!access) return [];
    return (access.operator.operationalGuideUnits ?? []).filter((unit) => hasUnit(access.units, unit));
  },
});

export const settings = query({
  args: scope,
  handler: async (ctx, args) => {
    const actor = await manager(ctx, args);
    if (!actor) return null;
    return (await ctx.db.query("operators").collect())
      .filter((member) => manageable(actor, member, args.unit))
      .sort((a, b) => Number(b._id === actor._id) - Number(a._id === actor._id) || a.name.localeCompare(b.name, "pt-BR"))
      .map((member) => ({
        id: member._id,
        name: member.name,
        code: member.operatorId,
        self: member._id === actor._id,
        enabled: member.operationalGuideUnits?.includes(args.unit) === true,
      }));
  },
});

export const setEnabled = mutation({
  args: { ...scope, target: v.id("operators"), enabled: v.boolean() },
  handler: async (ctx, args) => {
    const actor = await manager(ctx, args);
    const member = actor && await ctx.db.get(args.target);
    if (!actor || !member || !manageable(actor, member, args.unit))
      throw new ConvexError("client_forbidden");
    const units = new Set(member.operationalGuideUnits ?? []);
    if (units.has(args.unit) === args.enabled) return;
    if (args.enabled) units.add(args.unit);
    else units.delete(args.unit);
    await ctx.db.patch(member._id, { operationalGuideUnits: [...units] });
    await recordAccessEvent(ctx, operatorActor(actor), args.enabled ? "operational_guide_enabled" : "operational_guide_disabled", member.operatorId, args.unit);
  },
});
