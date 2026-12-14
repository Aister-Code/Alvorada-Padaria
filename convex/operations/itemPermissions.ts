import type { QueryCtx, MutationCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import { isManagerRole } from "../auth/rolePermissions";

export async function mayRemoveOrderItems(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  actor: { _id: Id<"operators">; role: string },
) {
  if (isManagerRole(actor.role)) return true;
  const assignment = await ctx.db
    .query("productionAssignments")
    .withIndex("by_unit_operator", (q) =>
      q.eq("unit", unit).eq("operatorRef", actor._id),
    )
    .unique();
  return assignment?.removeOrderItems === true;
}
