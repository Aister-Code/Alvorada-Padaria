import { query } from "../_generated/server";
import { v } from "convex/values";

export const resolveOperatorConvexId = query({
  args: { operatorId: v.string() },
  handler: async (ctx, args) => {
    if (!/^\d{3}$/.test(args.operatorId)) return null;
    const op = await ctx.db
      .query("operators")
      .withIndex("by_operatorId", (q) => q.eq("operatorId", args.operatorId))
      .unique();
    if (!op?.active) return null;
    return { name: op.name };
  },
});
