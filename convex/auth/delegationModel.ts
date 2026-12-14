import { v } from "convex/values";
import type { Doc } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import { isManagerRole, operationalRoles } from "./rolePermissions";

export const delegationAccess = v.union(
  v.literal("Consultar"),
  v.literal("Operar"),
);

export function operatorInUnit(operator: Doc<"operators">, unit: string) {
  return Boolean(
    unit &&
    unit !== "*" &&
    (operator.units.includes(unit) || operator.units.includes("*")),
  );
}

export function eligibleDelegationTarget(
  operator: Doc<"operators">,
  unit: string,
) {
  return (
    operator.active &&
    Number(operator.operatorId) <= 999 &&
    !isManagerRole(operator.role) &&
    (operationalRoles as readonly string[]).includes(operator.role) &&
    operatorInUnit(operator, unit)
  );
}

export function delegationGrant(
  ctx: Pick<QueryCtx, "db">,
  manager: Doc<"operators">["_id"],
  unit: string,
) {
  return ctx.db
    .query("operatorDelegationGrants")
    .withIndex("by_manager_unit", (q) =>
      q.eq("manager", manager).eq("unit", unit),
    )
    .unique();
}

export function operatorSessionValid(
  session: Doc<"operatorSessions">,
  operator: Doc<"operators"> | null,
): operator is Doc<"operators"> {
  return Boolean(
    operator?.active &&
    session.revokedAt === undefined &&
    Date.now() < session.expiresAt &&
    operator.role === session.baseRole &&
    (operator.authVersion ?? 0) === session.authVersion,
  );
}

export async function delegationOwner(
  ctx: Pick<QueryCtx, "db">,
  session: Doc<"operatorSessions">,
  target: Doc<"operators">,
) {
  const delegation = session.delegation;
  if (!delegation || !eligibleDelegationTarget(target, delegation.unit))
    return null;
  const parent = await ctx.db.get(delegation.parent);
  if (!parent || parent.delegation) return null;
  const actor = await ctx.db.get(parent.operatorRef);
  if (
    !operatorSessionValid(parent, actor) ||
    !isManagerRole(actor.role) ||
    !operatorInUnit(actor, delegation.unit) ||
    (!parent.units.includes(delegation.unit) && !parent.units.includes("*"))
  )
    return null;
  if (actor.role === "gerente") {
    const grant = await delegationGrant(ctx, actor._id, delegation.unit);
    if (
      !grant?.enabled ||
      grant.version !== delegation.grantVersion ||
      grant.access !== delegation.access ||
      !grant.targets.includes(target._id)
    )
      return null;
  }
  return actor;
}

export function isDelegatedAdministration(name: string) {
  return /^(?:auth\/|admin\/|operators\/manage:|operators\/collaboratorArea:(?:requestProfile|decideProfile|saveNotice)|notifications\/)/.test(
    name,
  );
}
