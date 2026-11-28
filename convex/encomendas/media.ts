import { ConvexError, v } from "convex/values";
import { makeFunctionReference } from "convex/server";
import {
  action,
  query,
  internalQuery,
  internalMutation,
} from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import { requireEncomenda } from "./orders";
import { canReadOperationalOrder } from "../operations/orderCardHelpers";
import { chatMediaSignature, chatFileName } from "../chat/nativeMedia";

const scope = {
  credential: v.string(),
  unit: v.string(),
  pedidoId: v.id("pedidos"),
};
export const uploadAccess = internalQuery({
  args: scope,
  handler: async (ctx, args) => {
    const { actor, order } = await requireEncomenda(ctx, args);
    if (
      order.adjustmentCancelled ||
      ["cancelado", "pago"].includes(order.status)
    )
      throw new ConvexError("client_unavailable");
    return actor._id;
  },
});
const attachArgs = {
  ...scope,
  storageId: v.id("_storage"),
  operationId: v.string(),
  contentHash: v.string(),
  fileName: v.string(),
};
export const attach = internalMutation({
  args: attachArgs,
  handler: async (ctx, args) => {
    const { actor, order } = await requireEncomenda(ctx, args);
    if (
      order.adjustmentCancelled ||
      ["cancelado", "pago"].includes(order.status)
    )
      throw new ConvexError("client_unavailable");
    const previous = await ctx.db
      .query("encomendaReferencePhotos")
      .withIndex("by_operation", (q) =>
        q.eq("actorId", actor._id).eq("operationId", args.operationId),
      )
      .unique();
    if (previous) {
      if (
        previous.contentHash !== args.contentHash ||
        previous.pedidoId !== args.pedidoId
      )
        throw new ConvexError("client_operation_conflict");
      if (previous.storageId !== args.storageId)
        await ctx.storage.delete(args.storageId);
      return previous._id;
    }
    const photos = await ctx.db
      .query("encomendaReferencePhotos")
      .withIndex("by_order", (q) => q.eq("pedidoId", order._id))
      .take(5);
    if (photos.length >= 5) throw new ConvexError("encomenda_photo_limit");
    return ctx.db.insert("encomendaReferencePhotos", {
      unit: args.unit,
      pedidoId: order._id,
      storageId: args.storageId,
      actorId: actor._id,
      actorName: actor.name,
      operationId: args.operationId,
      contentHash: args.contentHash,
      fileName: args.fileName,
      createdAt: Date.now(),
    });
  },
});
export const upload = action({
  args: {
    ...scope,
    operationId: v.string(),
    fileName: v.string(),
    base64: v.string(),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{ id: Id<"encomendaReferencePhotos"> }> => {
    if (
      !/^[a-f0-9]{64}$/.test(args.operationId) ||
      !args.base64.length ||
      args.base64.length > 900000 ||
      !/^[A-Za-z0-9+/]*={0,2}$/.test(args.base64)
    )
      throw new ConvexError("encomenda_invalid_photo");
    await ctx.runQuery(
      makeFunctionReference<
        "query",
        { credential: string; unit: string; pedidoId: Id<"pedidos"> },
        Id<"operators">
      >("encomendas/media:uploadAccess"),
      { credential: args.credential, unit: args.unit, pedidoId: args.pedidoId },
    );
    const bytes = Uint8Array.from(atob(args.base64), (c) => c.charCodeAt(0));
    if (!chatMediaSignature(bytes, "image/jpeg"))
      throw new ConvexError("encomenda_invalid_photo");
    const contentHash = Array.from(
      new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
      (byte) => byte.toString(16).padStart(2, "0"),
    ).join("");
    const storageId = await ctx.storage.store(
      new Blob([bytes], { type: "image/jpeg" }),
    );
    try {
      const id = await ctx.runMutation(
        makeFunctionReference<
          "mutation",
          {
            credential: string;
            unit: string;
            pedidoId: Id<"pedidos">;
            storageId: Id<"_storage">;
            operationId: string;
            contentHash: string;
            fileName: string;
          },
          Id<"encomendaReferencePhotos">
        >("encomendas/media:attach"),
        {
          credential: args.credential,
          unit: args.unit,
          pedidoId: args.pedidoId,
          storageId,
          operationId: args.operationId,
          contentHash,
          fileName: chatFileName(args.fileName),
        },
      );
      return { id };
    } catch (error) {
      await ctx.storage.delete(storageId);
      throw error;
    }
  },
});
export const images = query({
  args: scope,
  handler: async (ctx, args) => {
    if (
      !(await canReadOperationalOrder(ctx, {
        ...args,
        order: { kind: "presencial", pedidoId: args.pedidoId },
      }))
    )
      throw new ConvexError("client_forbidden");
    const rows = await ctx.db
      .query("encomendaReferencePhotos")
      .withIndex("by_order", (q) => q.eq("pedidoId", args.pedidoId))
      .collect();
    return Promise.all(
      rows
        .filter((row) => row.unit === args.unit)
        .map(async (row) => ({
          id: row._id,
          fileName: row.fileName,
          actorName: row.actorName,
          createdAt: row.createdAt,
          url: await ctx.storage.getUrl(row.storageId),
        })),
    );
  },
});
