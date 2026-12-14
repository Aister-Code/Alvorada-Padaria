import { ConvexError, v } from "convex/values";
import { query, type QueryCtx } from "../_generated/server";
import { businessAccess } from "../business/profile";
import { equipmentCashSummary } from "./cashShift";
import { stationForUnit, stationSummary } from "./printStations";
import { financialCompletion, financialSource } from "./financeHelpers";

export async function equipmentPrintSummary(ctx: QueryCtx, unit: string) {
  const now = Date.now();
  const limit = 500;
  const [station, queued, printing] = await Promise.all([
    stationForUnit(ctx, unit),
    ctx.db.query("cashPrintJobs").withIndex("by_unit_state", q =>
      q.eq("unit", unit).eq("state", "queued")).take(limit),
    ctx.db.query("cashPrintJobs").withIndex("by_lease", q =>
      q.eq("unit", unit).eq("state", "processing").gte("leaseUntil", now)).take(limit),
  ]);
  return { section: "print" as const, station: stationSummary(station),
    pendingJobs: queued.length + printing.length, atLeast: queued.length === limit || printing.length === limit };
}

export const summary = query({
  args: {
    credential: v.string(), unit: v.string(), refreshMinute: v.optional(v.number()),
    section: v.union(v.literal("print"), v.literal("cash"), v.literal("return")),
  },
  handler: async (ctx, args) => {
    const person = await businessAccess(ctx, args);
    if (args.unit !== "matriz") throw new ConvexError("client_forbidden");
    if (args.section === "cash") {
      return { section: "cash" as const, cash: await equipmentCashSummary(ctx, args.unit, person) };
    }
    if (args.section === "return") {
      const rows = await ctx.db.query("orderDispatches").withIndex("by_unit_state_time", q =>
        q.eq("unit", args.unit).eq("state", "delivered"))
        .filter(q => q.and(q.eq(q.field("storeReturn"), undefined), q.eq(q.field("cancelledReturn"), undefined)))
        .order("desc").take(100);
      const entries = await Promise.all(rows.map(async row => {
        const source = await financialSource(ctx, args.unit, row.order).catch((error: unknown) => {
          if (error instanceof ConvexError && error.data === "finance_unavailable") return null;
          throw error;
        });
        if (!source?.delivery || source.cancelled ||
            await financialCompletion(ctx, args.unit, row.order, undefined, source)) return null;
        return { id: row._id, courier: row.assignedName ?? "Entregador", number: source.number, departedAt: row.departed?.at };
      }));
      const orders = entries.filter(row => row !== null);
      return { section: "return" as const, couriers: [...new Set(orders.map(order => order.courier))], orders };
    }
    return equipmentPrintSummary(ctx, args.unit);
  },
});
