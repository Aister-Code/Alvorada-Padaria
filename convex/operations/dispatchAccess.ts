import { ConvexError } from "convex/values";
import type { QueryCtx, MutationCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import { hasOperationalRole, isManagerRole } from "../auth/rolePermissions";
import { resolveOperatorSession } from "../auth/sessionUtils";

export type DispatchScope = {
  credential: string;
  unit: string;
  mode: "atendimento" | "delivery";
};

export async function authorizeDispatch(
  ctx: QueryCtx | MutationCtx,
  args: DispatchScope,
) {
  const resolved = await resolveOperatorSession(ctx, args.credential);
  if (!resolved) throw new ConvexError("client_unauthenticated");
  const role = resolved.operator;
  const permitted =
    args.mode === "atendimento"
      ? hasOperationalRole(role, ["gerente", "atendente"], args.unit)
      : hasOperationalRole(role, ["gerente", "delivery"], args.unit);
  if (
    !permitted ||
    !args.unit ||
    args.unit === "*" ||
    (!resolved.units.includes(args.unit) && !resolved.units.includes("*"))
  )
    throw new ConvexError("client_forbidden");
  return resolved.operator;
}

export function ownsDispatch(
  actor: Doc<"operators">,
  row: Doc<"orderDispatches"> | null,
  mode: DispatchScope["mode"],
) {
  if (
    mode === "delivery" &&
    !isManagerRole(actor.role) &&
    (!row || row.assignedTo !== actor._id)
  )
    throw new ConvexError("client_forbidden");
}
