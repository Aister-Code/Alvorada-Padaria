import { ConvexError, v } from "convex/values";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import { businessAccess } from "../business/profile";
import { cashPrintScope } from "./attendancePrintContracts";
import { printHash, printingActor } from "./attendancePrintHelpers";
import type { Id } from "../_generated/dataModel";

export async function stationForUnit(
  ctx: QueryCtx | MutationCtx,
  unit: string,
) {
  return ctx.db
    .query("cashPrintStations")
    .withIndex("by_unit", (q) => q.eq("unit", unit))
    .unique();
}
export function stationSummary(
  row: Awaited<ReturnType<typeof stationForUnit>>,
) {
  if (!row)
    return {
      id: null,
      label: "Caixa · Elgin i9",
      printerName: "",
      copies: 1,
      version: 0,
      enabled: false,
      online: false,
      ready: false,
      lastSeenAt: null,
      productionOnSend: false,
    };
  return {
    id: row._id,
    label: row.label,
    printerName: row.printerName,
    copies: row.copies,
    version: row.version,
    enabled: row.enabled,
    online: row.enabled && (row.lastSeenAt ?? 0) >= Date.now() - 30_000,
    ready: row.ready === true,
    lastSeenAt: row.lastSeenAt ?? null,
    productionOnSend: row.productionOnSend ?? false,
  };
}
export const read = query({
  args: cashPrintScope,
  handler: async (ctx, args) => {
    const actor = await businessAccess(ctx, args);
    const station = stationSummary(await stationForUnit(ctx, args.unit));
    return {
      station,
      manager: ["gerente", "proprietaria", "proprietario"].includes(actor.role),
    };
  },
});
export const configure = mutation({
  args: {
    ...cashPrintScope,
    expectedVersion: v.number(),
    printerName: v.string(),
    copies: v.number(),
    enabled: v.boolean(),
    renewConnection: v.boolean(),
    productionOnSend: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const actor = await businessAccess(ctx, args, true);
    if (
      !Number.isSafeInteger(args.expectedVersion) ||
      args.expectedVersion < 0 ||
      ![1, 2, 3].includes(args.copies) ||
      !args.printerName.trim() ||
      args.printerName.length > 160 ||
      /[\r\n\0]/.test(args.printerName)
    )
      throw new ConvexError("print_invalid");
    const previous = await stationForUnit(ctx, args.unit);
    if ((previous?.version ?? 0) !== args.expectedVersion)
      throw new ConvexError("print_conflict");
    const secret =
      !previous || args.renewConnection
        ? Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
            b.toString(16).padStart(2, "0"),
          ).join("")
        : null;
    const settings = {
      label: "Caixa · Elgin i9",
      model: "Elgin i9" as const,
      paperWidthMm: 80 as const,
      printerName: args.printerName.trim(),
      copies: args.copies,
      enabled: args.enabled,
      productionOnSend:
        args.productionOnSend ?? previous?.productionOnSend ?? false,
      version: args.expectedVersion + 1,
      updatedAt: Date.now(),
      updatedBy: printingActor(actor),
    };
    const id = previous
      ? previous._id
      : await ctx.db.insert("cashPrintStations", {
          ...settings,
          unit: args.unit,
          secretHash: await printHash(secret!),
        });
    if (previous)
      await ctx.db.patch(id, {
        ...settings,
        ...(secret ? { secretHash: await printHash(secret) } : {}),
        ...(secret || previous.printerName !== settings.printerName
          ? { lastSeenAt: undefined, ready: false }
          : {}),
      });
    return {
      station: stationSummary(await ctx.db.get(id)),
      connectionSecret: secret,
    };
  },
});

export const stationCredential = {
  stationId: v.id("cashPrintStations"),
  secret: v.string(),
};
export async function authorizeStation(
  ctx: QueryCtx | MutationCtx,
  args: { stationId: Id<"cashPrintStations">; secret: string },
) {
  const row = await ctx.db.get(args.stationId);
  if (
    !row ||
    !row.enabled ||
    !/^[a-f0-9]{64}$/.test(args.secret) ||
    row.secretHash !== (await printHash(args.secret))
  )
    throw new ConvexError("print_station_unauthorized");
  return row;
}
export const heartbeat = mutation({
  args: { ...stationCredential, ready: v.boolean() },
  handler: async (ctx, args) => {
    const row = await authorizeStation(ctx, args);
    await ctx.db.patch(row._id, {
      lastSeenAt: Date.now(),
      ready: args.ready,
      ...(args.ready
        ? { failure: undefined }
        : { failure: "printer_unavailable" as const }),
    });
    return {
      unit: row.unit,
      printerName: row.printerName,
      paperWidthMm: row.paperWidthMm,
    };
  },
});
export const settings = query({
  args: stationCredential,
  handler: async (ctx, args) => {
    const row = await authorizeStation(ctx, args);
    return {
      unit: row.unit,
      printerName: row.printerName,
      paperWidthMm: row.paperWidthMm,
    };
  },
});
