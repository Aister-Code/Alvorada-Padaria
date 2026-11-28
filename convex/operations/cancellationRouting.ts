import { ConvexError } from "convex/values";
import type { QueryCtx, MutationCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { isManagerRole, isOwnerRole } from "../auth/rolePermissions";
type Context = QueryCtx | MutationCtx;
export const cancellationActor = (person: Doc<"operators">) => ({
  operatorId: person._id,
  name: person.name,
  role: person.role,
});
export async function cancellationPeople(ctx: Context, unit: "matriz") {
  return (await ctx.db.query("operators").collect())
    .filter(
      (p) =>
        p.active &&
        isManagerRole(p.role) &&
        (p.units.includes(unit) || p.units.includes("*")),
    )
    .sort((a, b) => a.operatorId.localeCompare(b.operatorId));
}
export function cancellationSetting(ctx: Context, unit: "matriz") {
  return ctx.db
    .query("cancellationSettings")
    .withIndex("by_unit", (q) => q.eq("unit", unit))
    .unique();
}
export async function cancellationRoute(
  ctx: Context,
  unit: "matriz",
  chosen?: Id<"operators">,
) {
  const [setting, people] = await Promise.all([
    cancellationSetting(ctx, unit),
    cancellationPeople(ctx, unit),
  ]);
  const find = (id: Id<"operators"> | undefined) =>
    people.find((p) => p._id === id);
  const responsible = chosen
    ? find(chosen)
    : (find(setting?.primaryId) ??
      find(setting?.substituteId) ??
      people.find((p) =>
        (setting?.primaryRole ?? "gerente") === "gerente"
          ? p.role === "gerente"
          : isOwnerRole(p.role),
      ) ??
      people.find((p) => isOwnerRole(p.role)) ??
      people[0]);
  if (!responsible)
    throw new ConvexError("cancellation_responsible_unavailable");
  const substitute = find(setting?.substituteId);
  return {
    responsible: cancellationActor(responsible),
    ...(substitute && substitute._id !== responsible._id
      ? { substitute: cancellationActor(substitute) }
      : {}),
  };
}
