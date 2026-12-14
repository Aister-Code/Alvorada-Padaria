import { ConvexError, v } from "convex/values";
import { mutation, query } from "../_generated/server";
import type { QueryCtx, MutationCtx } from "../_generated/server";
import {
  requireManagerSession,
  resolveOperatorSession,
} from "../auth/sessionUtils";
import { isManagerRole } from "../auth/rolePermissions";
import { channelPermission } from "../production/functions";

const scope = { credential: v.string(), unit: v.string() };
export function publicMenuUrl(value: string): string {
  if (!value.trim()) return "";
  try {
    const url = new URL(value.trim());
    const host = url.hostname.toLowerCase();
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      url.hash ||
      !host.includes(".") ||
      host.endsWith(".local") ||
      host.endsWith(".localhost") ||
      /^(localhost|127\.|0\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(
        host,
      ) ||
      host.startsWith("[") ||
      /(?:credential|token|session|password)=/i.test(url.search)
    )
      throw new Error();
    return url.toString();
  } catch {
    throw new ConvexError("channel_public_url_required");
  }
}
export function businessPhone(value: string) {
  const digits = value.replace(/[+\s().-]/g, "");
  if (!/^[1-9]\d{9,14}$/.test(digits))
    throw new ConvexError("channel_invalid_phone");
  return digits;
}
async function authorize(
  ctx: QueryCtx | MutationCtx,
  args: { credential: string; unit: string },
) {
  const resolved = await resolveOperatorSession(ctx, args.credential);
  if (!resolved) throw new ConvexError("client_unauthenticated");
  if (
    !args.unit ||
    args.unit === "*" ||
    (!resolved.units.includes(args.unit) && !resolved.units.includes("*"))
  )
    throw new ConvexError("client_forbidden");
  return resolved.operator;
}
export const read = query({
  args: scope,
  handler: async (ctx, args) => {
    const operator = await authorize(ctx, args);
    const manager = isManagerRole(operator.role),
      share = channelPermission(operator, args.unit, "shareCatalog"),
      attend = channelPermission(operator, args.unit, "whatsappAttendance");
    const row = await ctx.db
      .query("manualWhatsAppChannels")
      .withIndex("by_unit", (q) => q.eq("unit", args.unit))
      .unique();
    return {
      manager,
      share,
      attend,
      version: row?.version ?? 0,
      catalogUrl: share || manager ? (row?.catalogUrl ?? "") : "",
      numbers: attend || manager ? (row?.numbers ?? []) : [],
      activeId: attend || manager ? (row?.activeId ?? null) : null,
    };
  },
});
export const save = mutation({
  args: {
    ...scope,
    expectedVersion: v.number(),
    operationId: v.string(),
    catalogUrl: v.string(),
    numbers: v.array(
      v.object({ id: v.string(), label: v.string(), phone: v.string() }),
    ),
    activeId: v.union(v.string(), v.null()),
  },
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, args.unit);
    if (
      !/^[a-f0-9]{64}$/.test(args.operationId) ||
      !Number.isSafeInteger(args.expectedVersion) ||
      args.expectedVersion < 0 ||
      args.numbers.length > 20
    )
      throw new ConvexError("channel_invalid");
    const catalogUrl = publicMenuUrl(args.catalogUrl);
    const numbers = args.numbers.map((n) => ({
      id: n.id,
      label: n.label.trim(),
      phone: businessPhone(n.phone),
    }));
    if (
      numbers.some(
        (n) => !/^[a-f0-9]{64}$/.test(n.id) || !n.label || n.label.length > 60,
      ) ||
      new Set(numbers.map((n) => n.id)).size !== numbers.length ||
      new Set(numbers.map((n) => n.phone)).size !== numbers.length ||
      (args.activeId !== null && !numbers.some((n) => n.id === args.activeId))
    )
      throw new ConvexError("channel_invalid");
    const fingerprint = JSON.stringify([
      args.unit,
      args.expectedVersion,
      catalogUrl,
      numbers,
      args.activeId,
    ]);
    const previous = await ctx.db
      .query("manualWhatsAppChannelEvents")
      .withIndex("by_operation", (q) =>
        q.eq("actorId", actor._id).eq("operationId", args.operationId),
      )
      .unique();
    if (previous) {
      if (previous.fingerprint !== fingerprint)
        throw new ConvexError("channel_conflict");
      return { version: previous.version };
    }
    const row = await ctx.db
      .query("manualWhatsAppChannels")
      .withIndex("by_unit", (q) => q.eq("unit", args.unit))
      .unique();
    if ((row?.version ?? 0) !== args.expectedVersion)
      throw new ConvexError("channel_conflict");
    const version = args.expectedVersion + 1,
      at = Date.now();
    const data = {
      unit: args.unit,
      numbers,
      activeId: args.activeId,
      catalogUrl,
      version,
      updatedBy: actor._id,
      updatedAt: at,
    };
    if (row) await ctx.db.patch(row._id, data);
    else await ctx.db.insert("manualWhatsAppChannels", data);
    await ctx.db.insert("manualWhatsAppChannelEvents", {
      unit: args.unit,
      actorId: actor._id,
      actorName: actor.name,
      operationId: args.operationId,
      fingerprint,
      before: JSON.stringify(row ?? null),
      after: JSON.stringify(data),
      version,
      at,
    });
    return { version };
  },
});
