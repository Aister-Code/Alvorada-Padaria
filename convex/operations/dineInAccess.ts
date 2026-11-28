import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole, isManagerRole } from "../auth/rolePermissions";
export type DineInCtx = MutationCtx | QueryCtx;
export async function dineInDigest(value: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
export function requireDineInKey(value: string) {
  if (!/^[a-f0-9]{64}$/.test(value)) throw new ConvexError("dine_in_invalid");
}
export const dineInFact = (actor: {
  _id: import("../_generated/dataModel").Id<"operators">;
  name: string;
  role: string;
}) => ({
  actor: { operatorId: actor._id, name: actor.name, role: actor.role },
  at: Date.now(),
});
export async function dineInActor(
  ctx: DineInCtx,
  args: { credential: string; unit: string },
  manager = false,
) {
  const session = await resolveOperatorSession(ctx, args.credential);
  if (!session) throw new ConvexError("client_unauthenticated");
  if (
    args.unit !== "matriz" ||
    (!session.units.includes(args.unit) && !session.units.includes("*")) ||
    !hasOperationalRole(
      session.operator,
      manager ? ["gerente"] : ["gerente", "atendente", "caixa"],
      args.unit,
    )
  )
    throw new ConvexError("client_forbidden");
  return session.operator;
}
export async function dineInResponsible(
  ctx: DineInCtx,
  visit: import("../_generated/dataModel").Doc<"dineInVisits">,
  actor: import("../_generated/dataModel").Doc<"operators">,
) {
  if (isManagerRole(actor.role) || visit.responsibleId === actor._id)
    return true;
  const responsible = await ctx.db.get(visit.responsibleId);
  return (
    !responsible?.active && hasOperationalRole(actor, ["caixa"], visit.unit)
  );
}
