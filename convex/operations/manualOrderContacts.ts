import { ConvexError, v } from "convex/values";
import {
  query,
  mutation,
  type QueryCtx,
  type MutationCtx,
} from "../_generated/server";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { isManagerRole } from "../auth/rolePermissions";
import { channelPermission } from "../production/functions";
import { basketOrder } from "./basketContracts";
import {
  cardOrderKey,
  manualContactSource,
  manualContactQueueContext,
} from "./orderCardHelpers";
import {
  manualContactStatus,
  manualContactView,
  manualContactResult,
} from "./manualOrderContactContracts";

const scope = { credential: v.string(), unit: v.string() };
const orderArgs = { ...scope, order: basketOrder };
type Scope = { credential: string; unit: string };
export async function channelActor(ctx: QueryCtx | MutationCtx, args: Scope) {
  const actor = await resolveOperatorSession(ctx, args.credential);
  if (!actor) throw new ConvexError("client_unauthenticated");
  if (
    !args.unit ||
    args.unit === "*" ||
    (!actor.units.includes(args.unit) && !actor.units.includes("*"))
  )
    throw new ConvexError("client_forbidden");
  if (!channelPermission(actor.operator, args.unit, "whatsappAttendance"))
    return null;
  const channel = await ctx.db
    .query("manualWhatsAppChannels")
    .withIndex("by_unit", (q) => q.eq("unit", args.unit))
    .unique();
  if (!channel?.numbers.some((n) => n.id === channel.activeId)) return null;
  return actor;
}
/** Manual follow-up only: opening WhatsApp or viewing a queue never changes this record. */
export const read = query({
  args: orderArgs,
  returns: v.union(manualContactView, v.null()),
  handler: async (ctx, args) => {
    if (!(await channelActor(ctx, args))) return null;
    const source = await manualContactSource(ctx, args);
    if (!source?.phone) return null;
    const row = await ctx.db
      .query("manualOrderContacts")
      .withIndex("by_order", (q) =>
        q.eq("unit", args.unit).eq("orderKey", cardOrderKey(args.order)),
      )
      .unique();
    return {
      phone: source.phone,
      status: row?.status ?? null,
      version: row?.version ?? 0,
      ...(row?.responsibleId
        ? {
            responsibleId: row.responsibleId,
            responsibleName: row.responsibleName,
          }
        : {}),
      ...(row ? { updatedAt: row.updatedAt } : {}),
    };
  },
});
export const pending = query({
  args: scope,
  returns: v.object({
    orders: v.array(
      v.object({
        orderKey: v.string(),
        status: v.union(v.literal("pending"), v.literal("active")),
        responsibleName: v.optional(v.string()),
        deliveryQueue: v.optional(v.string()),
        dispatchQueue: v.optional(v.string()),
        presencialQueue: v.optional(v.string()),
        presencialSection: v.optional(
          v.union(v.literal("balcao"), v.literal("mesa")),
        ),
      }),
    ),
  }),
  handler: async (ctx, args) => {
    if (!(await channelActor(ctx, args))) return { orders: [] };
    const rows = await Promise.all(
      (["pending", "active"] as const).map((status) =>
        ctx.db
          .query("manualOrderContacts")
          .withIndex("by_unit_status", (q) =>
            q.eq("unit", args.unit).eq("status", status),
          )
          .collect(),
      ),
    );
    const orders = [];
    for (const row of rows.flat()) {
      const source = await manualContactSource(ctx, {
        ...args,
        order: row.order,
      });
      if (source?.phone)
        orders.push({
          orderKey: row.orderKey,
          status: row.status as "pending" | "active",
          ...(row.responsibleName
            ? { responsibleName: row.responsibleName }
            : {}),
          ...(await manualContactQueueContext(ctx, args.unit, row.order)),
        });
    }
    return { orders };
  },
});
export const change = mutation({
  args: {
    ...orderArgs,
    expectedVersion: v.number(),
    operationId: v.string(),
    status: manualContactStatus,
  },
  returns: manualContactResult,
  handler: async (ctx, args) => {
    const actor = await channelActor(ctx, args);
    if (!actor) throw new ConvexError("client_forbidden");
    const source = await manualContactSource(ctx, args);
    if (!source?.phone) throw new ConvexError("client_forbidden");
    if (
      !Number.isSafeInteger(args.expectedVersion) ||
      args.expectedVersion < 0 ||
      !/^[a-f0-9]{64}$/.test(args.operationId)
    )
      throw new ConvexError("contact_invalid");
    const orderKey = cardOrderKey(args.order);
    const fingerprint = JSON.stringify([
      args.unit,
      orderKey,
      args.expectedVersion,
      args.status,
    ]);
    const event = await ctx.db
      .query("manualOrderContactEvents")
      .withIndex("by_operation", (q) =>
        q
          .eq("unit", args.unit)
          .eq("actorId", actor.operator._id)
          .eq("operationId", args.operationId),
      )
      .unique();
    if (event) {
      if (event.fingerprint !== fingerprint)
        throw new ConvexError("contact_conflict");
      return event.result;
    }
    const row = await ctx.db
      .query("manualOrderContacts")
      .withIndex("by_order", (q) =>
        q.eq("unit", args.unit).eq("orderKey", orderKey),
      )
      .unique();
    if ((row?.version ?? 0) !== args.expectedVersion)
      throw new ConvexError("contact_conflict");
    const manager = isManagerRole(actor.operator.role);
    if (
      args.status !== "pending" &&
      row?.responsibleId &&
      row.responsibleId !== actor.operator._id &&
      !manager
    )
      throw new ConvexError("contact_owned");
    if (
      args.status === "done" &&
      (!row ||
        row.status === "done" ||
        (!manager &&
          (row.status !== "active" ||
            row.responsibleId !== actor.operator._id)))
    )
      throw new ConvexError("contact_assume_required");
    if (args.status === "active" && (!row || row.status === "done"))
      throw new ConvexError("contact_pending_required");
    const at = Date.now(),
      version = args.expectedVersion + 1;
    const fields = {
      unit: args.unit,
      orderKey,
      order: args.order,
      status: args.status,
      version,
      responsibleId: args.status === "pending" ? undefined : actor.operator._id,
      responsibleName:
        args.status === "pending" ? undefined : actor.operator.name,
      pendingAt: args.status === "pending" ? at : (row?.pendingAt ?? at),
      updatedAt: at,
    };
    if (row) await ctx.db.patch(row._id, fields);
    else await ctx.db.insert("manualOrderContacts", fields);
    const result = { version, status: args.status };
    await ctx.db.insert("manualOrderContactEvents", {
      unit: args.unit,
      orderKey,
      order: args.order,
      actorId: actor.operator._id,
      actorName: actor.operator.name,
      operationId: args.operationId,
      fingerprint,
      before: row?.status ?? null,
      result,
      at,
    });
    return result;
  },
});
