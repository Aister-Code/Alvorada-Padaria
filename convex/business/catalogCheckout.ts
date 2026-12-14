import { ConvexError, v } from "convex/values";
import { mutation, query, type QueryCtx } from "../_generated/server";
import { businessAccess } from "./profile";
import { isOwnerRole } from "../auth/rolePermissions";
import { CATALOG_STORE_TIME_ZONE } from "../catalog/merchandisingUtils";
import { deliveryPixConfigured } from "../operations/deliveryPixContracts";
import { catalogHoursWindow } from "./catalogCheckoutContracts";

type Window = { days: number[]; startMinute: number; endMinute: number };
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const localClock = new Intl.DateTimeFormat("en-US", {
  timeZone: CATALOG_STORE_TIME_ZONE, weekday: "short",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
export function openAt(hours: Window[] | undefined, at: number) {
  if (!hours) return true;
  const parts = Object.fromEntries(localClock.formatToParts(at).map(({ type, value }) => [type, value]));
  const day = weekdays.indexOf(parts.weekday);
  const minute = Number(parts.hour) * 60 + Number(parts.minute);
  return hours.some(({ days, startMinute, endMinute }) => startMinute < endMinute
    ? days.includes(day) && minute >= startMinute && minute < endMinute
    : (days.includes(day) && minute >= startMinute) ||
      (days.includes((day + 6) % 7) && minute < endMinute));
}

export function checkoutSettings(ctx: QueryCtx, unit: string) {
  return ctx.db.query("catalogCheckoutSettings")
    .withIndex("by_unit", (q) => q.eq("unit", unit)).unique();
}

export async function catalogPixAuthorization(ctx: QueryCtx, unit: string) {
  if (!deliveryPixConfigured(unit)) return null;
  const receiving = await ctx.db.query("receivingSetup")
    .withIndex("by_unit", (q) => q.eq("unit", unit)).unique();
  if (receiving?.bank?.pixKey !== process.env.DELIVERY_PIX_RECEIVER_KEY) return null;
  return receiving?.services.find(({ service, state }) => service === "pix" && state === "active")?.fact.actor ?? null;
}

export async function checkoutPixReady(ctx: QueryCtx, unit: string) {
  return Boolean(await catalogPixAuthorization(ctx, unit));
}

export const read = query({
  args: { credential: v.string(), unit: v.string() },
  handler: async (ctx, args) => {
    const actor = await businessAccess(ctx, args, true);
    if (args.unit !== "matriz") throw new ConvexError("client_forbidden");
    const row = await checkoutSettings(ctx, args.unit);
    return {
      version: row?.version ?? 0, onlineOnly: row?.onlineOnly ?? false,
      hours: row?.hours ?? null, canSetOnlineOnly: isOwnerRole(actor.role),
      showCartEstimate: row?.showCartEstimate ?? false,
      pixReady: await checkoutPixReady(ctx, args.unit),
      cardReady: false as const,
    };
  },
});

export const save = mutation({
  args: {
    credential: v.string(), unit: v.string(), expectedVersion: v.number(),
    onlineOnly: v.boolean(), hours: v.union(v.array(catalogHoursWindow), v.null()),
    showCartEstimate: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const actor = await businessAccess(ctx, args, true);
    if (args.unit !== "matriz") throw new ConvexError("client_forbidden");
    const row = await checkoutSettings(ctx, args.unit);
    if ((row?.version ?? 0) !== args.expectedVersion) throw new ConvexError("receiving_setup_conflict");
    if (args.onlineOnly !== (row?.onlineOnly ?? false)) {
      if (!isOwnerRole(actor.role)) throw new ConvexError("client_forbidden");
      if (args.onlineOnly) {
        const receiving = await ctx.db.query("receivingSetup").withIndex("by_unit", (q) => q.eq("unit", args.unit)).unique();
        if (!await checkoutPixReady(ctx, args.unit) || receiving?.channels.some(({ channel, methods }) =>
          (channel === "delivery" || channel === "counter") && !methods.includes("pix")))
          throw new ConvexError("catalog_pix_unavailable");
      }
    }
    const validDay = (day: number) => Number.isInteger(day) && day >= 0 && day <= 6;
    if (args.hours && (args.hours.length > 21 || args.hours.some((window) =>
      !window.days.length || new Set(window.days).size !== window.days.length ||
      !window.days.every(validDay) || !Number.isInteger(window.startMinute) ||
      !Number.isInteger(window.endMinute) || window.startMinute < 0 ||
      window.startMinute >= 1_440 || window.endMinute < 0 || window.endMinute > 1_440 ||
      window.startMinute === window.endMinute)))
      throw new ConvexError("catalog_hours_invalid");
    const value = { unit: args.unit, version: args.expectedVersion + 1,
      onlineOnly: args.onlineOnly, hours: args.hours ?? undefined,
      ...(args.showCartEstimate !== undefined ? { showCartEstimate: args.showCartEstimate } : {}),
      updated: { at: Date.now(), actor: { operatorId: actor._id, name: actor.name, role: actor.role } },
    };
    if (row) await ctx.db.patch(row._id, value);
    else await ctx.db.insert("catalogCheckoutSettings", value);
  },
});
