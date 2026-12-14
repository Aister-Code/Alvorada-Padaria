import { ConvexError, v } from "convex/values";
import {
  query,
  mutation,
  type QueryCtx,
  type MutationCtx,
} from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import {
  requireManagerSession,
  resolveOperatorSession,
} from "../auth/sessionUtils";
import { functionRole, functionRoles } from "./functions";
import { operationalRoles, isManagerRole, isOwnerRole } from "../auth/rolePermissions";
import {
  allStations,
  productionStation,
  productionStationFor,
  stationSector,
  type ProductionStation,
} from "./contracts";
export {
  correctionCoverage,
  saveCorrectionCoverage,
} from "./correctionCoverage";

const scope = { credential: v.string(), unit: v.string() };
type Context = QueryCtx | MutationCtx;
export async function assignedStations(
  ctx: Context,
  operator: Doc<"operators">,
  unit: string,
): Promise<ProductionStation[]> {
  if (isManagerRole(operator.role)) return allStations;
  const assignment = await ctx.db
    .query("productionAssignments")
    .withIndex("by_unit_operator", (q) =>
      q.eq("unit", unit).eq("operatorRef", operator._id),
    )
    .unique();
  return [
    ...new Set(
      (assignment?.stations ?? []).map((station) =>
        station === "montador" ? ("tradicionais" as const) : station,
      ),
    ),
  ];
}
export async function productionAccess(
  ctx: Context,
  args: { credential: string; unit: string },
) {
  const session = await resolveOperatorSession(ctx, args.credential);
  if (!session) throw new ConvexError("client_unauthenticated");
  if (
    !args.unit ||
    args.unit === "*" ||
    (!session.units.includes(args.unit) && !session.units.includes("*"))
  )
    throw new ConvexError("client_forbidden");
  return {
    operator: session.operator,
    stations: await assignedStations(ctx, session.operator, args.unit),
    manager: isManagerRole(session.operator.role),
  };
}
export async function stationForItem(
  ctx: Context,
  productId: Doc<"products">["_id"],
  frozen?: ProductionStation,
) {
  if (frozen) return frozen === "montador" ? "tradicionais" : frozen;
  const product = await ctx.db.get(productId);
  const category = product ? await ctx.db.get(product.categoryId) : null;
  return product && category ? productionStationFor(product, category) : null;
}
export function canWork(
  stations: ProductionStation[],
  station: ProductionStation | null,
  manager: boolean,
) {
  return station ? stations.includes(station) : manager;
}
export const access = query({
  args: scope,
  handler: async (ctx, args) => {
    const { stations, manager } = await productionAccess(ctx, args);
    return { stations, manager };
  },
});
export const list = query({
  args: { ...scope, functionSwitch: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, args.unit);
    const people = await ctx.db.query("operators").collect();
    const rows = await ctx.db
      .query("productionAssignments")
      .withIndex("by_unit_operator", (q) => q.eq("unit", args.unit))
      .collect();
    return people
      .filter(
        (p) =>
          p.active &&
          (operationalRoles as readonly string[]).includes(p.role) &&
          (!isManagerRole(p.role) ||
            (args.functionSwitch && p._id !== actor._id && p.role === "gerente" && isOwnerRole(actor.role))) &&
          (p.units.includes(args.unit) || p.units.includes("*")),
      )
      .map((p) => {
        const row = rows.find((r) => r.operatorRef === p._id);
        return {
          id: p._id,
          code: p.operatorId,
          name: p.name,
          role: p.role,
          stations: row?.stations ?? [],
          functions: row?.functions ?? [],
          ...(row?.soloShiftAuthorized ? { soloShiftAuthorized: true } : {}),
          shareCatalog: row?.shareCatalog ?? false,
          whatsappAttendance: row?.whatsappAttendance ?? false,
          removeOrderItems: row?.removeOrderItems ?? false,
          version: row?.version ?? 0,
        };
      })
      .sort((a, b) => a.code.localeCompare(b.code));
  },
});
export const save = mutation({
  args: {
    ...scope,
    operatorRef: v.id("operators"),
    stations: v.array(productionStation),
    functions: v.optional(v.array(functionRole)),
    soloShiftAuthorized: v.optional(v.boolean()),
    functionSwitch: v.optional(v.boolean()),
    shareCatalog: v.optional(v.boolean()),
    whatsappAttendance: v.optional(v.boolean()),
    removeOrderItems: v.optional(v.boolean()),
    expectedVersion: v.number(),
    requestId: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, args.unit);
    if (
      !/^[a-f0-9]{64}$/.test(args.requestId) ||
      new Set(args.stations).size !== args.stations.length ||
      (args.functionSwitch && args.functions === undefined) ||
      !Number.isSafeInteger(args.expectedVersion) ||
      args.expectedVersion < 0
    )
      throw new ConvexError("production_invalid");
    const target = await ctx.db.get(args.operatorRef);
    if (
      !target?.active ||
      !(operationalRoles as readonly string[]).includes(target.role) ||
      (isManagerRole(target.role) &&
        !(args.functionSwitch && target._id !== actor._id && target.role === "gerente" && isOwnerRole(actor.role))) ||
      (!target.units.includes(args.unit) && !target.units.includes("*"))
    )
      throw new ConvexError("client_forbidden");
    if (args.soloShiftAuthorized !== undefined && isManagerRole(target.role))
      throw new ConvexError("production_invalid");
    const requestedStations = allStations.filter((s) => args.stations.includes(s));
    const fingerprint = JSON.stringify([
      args.operatorRef,
      args.functionSwitch ? "functions-only" : requestedStations,
      args.expectedVersion,
      args.functions,
      args.shareCatalog,
      args.whatsappAttendance,
      ...(args.removeOrderItems === undefined ? [] : [args.removeOrderItems]),
      ...(args.soloShiftAuthorized === undefined ? [] : [{ soloShiftAuthorized: args.soloShiftAuthorized }]),
    ]);
    const previous = await ctx.db
      .query("productionAssignmentEvents")
      .withIndex("by_request", (q) =>
        q
          .eq("actor", actor._id)
          .eq("unit", args.unit)
          .eq("requestId", args.requestId),
      )
      .unique();
    if (previous) {
      if (previous.fingerprint !== fingerprint)
        throw new ConvexError("production_conflict");
      return { version: previous.version };
    }
    const current = await ctx.db
      .query("productionAssignments")
      .withIndex("by_unit_operator", (q) =>
        q.eq("unit", args.unit).eq("operatorRef", target._id),
      )
      .unique();
    if ((current?.version ?? 0) !== args.expectedVersion)
      throw new ConvexError("production_conflict");
    const stations = args.functionSwitch ? (current?.stations ?? []) : requestedStations;
    const version = args.expectedVersion + 1,
      timestamp = Date.now();
    const data = {
      unit: args.unit,
      operatorRef: target._id,
      stations,
      functions:
        args.functions === undefined
          ? current?.functions
          : functionRoles.filter((f) => args.functions!.includes(f)),
      soloShiftAuthorized: args.soloShiftAuthorized ?? current?.soloShiftAuthorized,
      shareCatalog: args.functionSwitch ? current?.shareCatalog : args.shareCatalog ?? current?.shareCatalog,
      whatsappAttendance:
        args.functionSwitch ? current?.whatsappAttendance : args.whatsappAttendance ?? current?.whatsappAttendance,
      removeOrderItems: args.functionSwitch ? current?.removeOrderItems : args.removeOrderItems ?? current?.removeOrderItems,
      version,
      updatedBy: actor._id,
      updatedAt: timestamp,
    };
    if (current) await ctx.db.patch(current._id, data);
    else await ctx.db.insert("productionAssignments", data);
    await ctx.db.insert("productionAssignmentEvents", {
      unit: args.unit,
      operatorRef: target._id,
      actor: actor._id,
      actorName: actor.name,
      requestId: args.requestId,
      fingerprint,
      before: current?.stations ?? [],
      after: stations,
      permissionsBefore: JSON.stringify({
        functions: current?.functions ?? [],
        soloShiftAuthorized: current?.soloShiftAuthorized ?? false,
        shareCatalog: current?.shareCatalog ?? false,
        whatsappAttendance: current?.whatsappAttendance ?? false,
        removeOrderItems: current?.removeOrderItems ?? false,
      }),
      permissionsAfter: JSON.stringify({
        functions: data.functions ?? [],
        soloShiftAuthorized: data.soloShiftAuthorized ?? false,
        shareCatalog: data.shareCatalog ?? false,
        whatsappAttendance: data.whatsappAttendance ?? false,
        removeOrderItems: data.removeOrderItems ?? false,
      }),
      version,
      timestamp,
    });
    return { version };
  },
});
export async function sectorStations(
  ctx: Context,
  operator: Doc<"operators">,
  unit: string,
  sector: "cozinha" | "atendimento",
) {
  return (await assignedStations(ctx, operator, unit)).filter(
    (s) => stationSector(s) === sector,
  );
}
