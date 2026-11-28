import { ConvexError, v } from "convex/values";
import {
  query,
  mutation,
  type QueryCtx,
  type MutationCtx,
} from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { requireManagerSession } from "../auth/sessionUtils";
import { assignedStations } from "./stations";
import { productionStation, type ProductionStation } from "./contracts";
type Context = QueryCtx | MutationCtx;
const scope = { credential: v.string(), unit: v.string() };
export async function coverageEligible(
  ctx: Context,
  person: Doc<"operators"> | null,
  unit: string,
  station: ProductionStation,
) {
  return (
    !!person?.active &&
    (person.units.includes(unit) || person.units.includes("*")) &&
    (await assignedStations(ctx, person, unit)).includes(station)
  );
}
export async function readCorrectionCoverage(
  ctx: Context,
  unit: string,
  operatorRef: Id<"operators">,
  station: ProductionStation,
) {
  return ctx.db
    .query("productionCorrectionCoverage")
    .withIndex("by_unit_operator_station", (q) =>
      q.eq("unit", unit).eq("operatorRef", operatorRef).eq("station", station),
    )
    .unique();
}
export const correctionCoverage = query({
  args: scope,
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, args.unit);
    const people = await ctx.db.query("operators").collect();
    const rows = await ctx.db
      .query("productionCorrectionCoverage")
      .withIndex("by_unit_operator_station", (q) => q.eq("unit", args.unit))
      .collect();
    const eligible = [];
    for (const person of people) {
      if (!person.units.includes(args.unit) && !person.units.includes("*"))
        continue;
      const stations = await assignedStations(ctx, person, args.unit);
      if (stations.length)
        eligible.push({
          id: person._id,
          name: person.name,
          active: person.active,
          stations,
        });
    }
    return { people: eligible, rows };
  },
});
export const saveCorrectionCoverage = mutation({
  args: {
    ...scope,
    operatorRef: v.id("operators"),
    station: productionStation,
    available: v.boolean(),
    substituteIds: v.array(v.id("operators")),
    expectedVersion: v.number(),
    operationId: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, args.unit);
    if (
      !/^[a-f0-9]{64}$/.test(args.operationId) ||
      !Number.isSafeInteger(args.expectedVersion) ||
      args.expectedVersion < 0 ||
      new Set(args.substituteIds).size !== args.substituteIds.length ||
      args.substituteIds.includes(args.operatorRef)
    )
      throw new ConvexError("production_invalid");
    const fingerprint = JSON.stringify([
      args.operatorRef,
      args.station,
      args.available,
      [...args.substituteIds].sort(),
      args.expectedVersion,
    ]);
    const previous = await ctx.db
      .query("productionCorrectionCoverageEvents")
      .withIndex("by_operation", (q) =>
        q
          .eq("unit", args.unit)
          .eq("actor.actor.operatorId", actor._id)
          .eq("operationId", args.operationId),
      )
      .unique();
    if (previous) {
      if (previous.fingerprint !== fingerprint)
        throw new ConvexError("production_conflict");
      return { version: previous.version };
    }
    const primary = await ctx.db.get(args.operatorRef);
    if (
      !primary ||
      (!primary.units.includes(args.unit) && !primary.units.includes("*")) ||
      !(await assignedStations(ctx, primary, args.unit)).includes(
        args.station,
      ) ||
      (args.available && !primary.active)
    )
      throw new ConvexError("client_forbidden");
    for (const id of args.substituteIds)
      if (
        !(await coverageEligible(
          ctx,
          await ctx.db.get(id),
          args.unit,
          args.station,
        ))
      )
        throw new ConvexError("client_forbidden");
    const current = await readCorrectionCoverage(
      ctx,
      args.unit,
      args.operatorRef,
      args.station,
    );
    if ((current?.version ?? 0) !== args.expectedVersion)
      throw new ConvexError("production_conflict");
    const version = args.expectedVersion + 1,
      at = Date.now();
    const data = {
      unit: args.unit,
      operatorRef: args.operatorRef,
      station: args.station,
      available: args.available,
      substituteIds: args.substituteIds,
      version,
      updatedBy: actor._id,
      updatedAt: at,
    };
    if (current) await ctx.db.patch(current._id, data);
    else await ctx.db.insert("productionCorrectionCoverage", data);
    await ctx.db.insert("productionCorrectionCoverageEvents", {
      unit: args.unit,
      operatorRef: args.operatorRef,
      station: args.station,
      actor: {
        actor: { operatorId: actor._id, name: actor.name, role: actor.role },
        at,
      },
      operationId: args.operationId,
      fingerprint,
      before: JSON.stringify(
        current
          ? {
              available: current.available,
              substituteIds: current.substituteIds,
            }
          : null,
      ),
      after: JSON.stringify({
        available: args.available,
        substituteIds: args.substituteIds,
      }),
      version,
    });
    return { version };
  },
});
