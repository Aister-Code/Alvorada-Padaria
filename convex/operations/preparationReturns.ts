import { attachReasonMedia } from "./reasonMedia";
import {
  reasonAttachmentIds,
  hasOperationalReason,
} from "./reasonMediaContracts";
import { ConvexError, v } from "convex/values";
import { invalidatePaperPreparation } from "./paperPreparationModel";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import { authorize, snapshot, currentReturnStage } from "./returns";
import { conferenceKey, conferenceSource } from "./fulfillment";
import {
  registerReturnCorrections,
  correctionDestinationOptions,
} from "./conferenceCorrections";
import { productionStation } from "../production/contracts";
import { event } from "../venda/presencialUtils";
import {
  sectorReturnMode,
  sectorReturnOrderRef,
  sectorReturnTarget,
  type SectorReturnMode,
  type SectorReturnOrderRef,
} from "./returnsContracts";

const scope = {
  credential: v.string(),
  unit: v.string(),
  mode: sectorReturnMode,
  order: sectorReturnOrderRef,
};
type Scope = {
  credential: string;
  unit: string;
  mode: SectorReturnMode;
  order: SectorReturnOrderRef;
};
type Item = {
  key: string;
  name: string;
  sector: "cozinha" | "atendimento";
  state: "pending" | "in_progress";
  version: number;
  orderId?: Id<"catalogOperationalOrders">;
  itemId?: Id<"itensPedido">;
};
async function digest(value: unknown) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(JSON.stringify(value)),
      ),
    ),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
}
export async function inspect(ctx: QueryCtx | MutationCtx, args: Scope) {
  const access = await authorize(ctx, args, args.order),
    { data, manager } = access;
  const blocked =
    !manager ||
    !!data.catalogRequest?.cancelled ||
    !!data.catalogOrder?.cancelled ||
    !!data.presencialOrder?.adjustmentCancelled ||
    data.presencialOrder?.statusEntidade === "cancelado" ||
    ["pago", "cancelado", "entregue"].includes(
      data.presencialOrder?.status ?? "",
    ) ||
    !!data.dispatch?.departed ||
    !!data.dispatch?.delivered ||
    ["en_route", "delivered"].includes(data.dispatch?.state ?? "") ||
    !!data.conference?.released ||
    !!data.conference?.service ||
    ["released", "served", "picked_up"].includes(
      data.conference?.state ?? "",
    ) ||
    !!data.finance?.served ||
    !!data.finance?.finalized ||
    !!data.comanda?.released;
  const items: Item[] = [];
  if (
    !blocked &&
    data.catalogOrder &&
    data.catalogRequest?.attendanceState === "aceito" &&
    data.catalogOrder.preparationReadyAt === undefined
  ) {
    for (const route of data.catalogOrder.routes) {
      const progress = data.catalogOrder.workItems?.find(
        (item) => item.itemKey === route.itemKey,
      );
      if (!progress || progress.state === "complete") continue;
      items.push({
        key: route.itemKey,
        name: route.name,
        sector: route.sector,
        state: progress.state,
        version: progress.version,
        orderId: data.catalogOrder._id,
      });
    }
  } else if (!blocked && data.presencialOrder?.status === "em_producao") {
    for (const item of data.items) {
      if (
        item.statusEntidade !== "ativo" ||
        item.statusProducao !== "em_producao" ||
        item.presencialSentAt === undefined ||
        !item.presencialWorkSector ||
        item.presencialWorkVersion === undefined
      )
        continue;
      items.push({
        key: item._id,
        itemId: item._id,
        name: item.nomeProdutoSnapshot,
        sector: item.presencialWorkSector,
        state: item.presencialPreparationWaiting ? "pending" : "in_progress",
        version: item.presencialWorkVersion,
      });
    }
  }
  return { ...access, items, fingerprint: await digest(data) };
}
export const availability = query({
  args: scope,
  handler: async (ctx, args) => {
    const value = await inspect(ctx, args);
    return {
      canApply: value.manager,
      stage: await currentReturnStage(ctx, args.unit, value.order),
      items: await Promise.all(
        value.items.map(async (item) => ({
          ...item,
          targets: await correctionDestinationOptions(
            ctx,
            await conferenceSource(ctx, args.unit, value.order),
            [item.key],
          ),
        })),
      ),
      fingerprint: value.manager ? value.fingerprint : "",
    };
  },
});
export const apply = mutation({
  args: {
    ...scope,
    itemKey: v.string(),
    target: v.optional(sectorReturnTarget),
    station: v.optional(productionStation),
    requiresReturn: v.optional(v.boolean()),
    reason: v.string(),
    attachmentIds: reasonAttachmentIds,
    expectedFingerprint: v.string(),
    operationId: v.string(),
  },
  handler: async (ctx, args) => {
    const value = await inspect(ctx, args),
      reason = args.reason.trim();
    if (!value.manager) throw new ConvexError("client_forbidden");
    if (
      !/^[a-f0-9]{64}$/.test(args.operationId) ||
      !/^[a-f0-9]{64}$/.test(args.expectedFingerprint)
    )
      throw new ConvexError("sector_return_invalid");
    const fingerprint = await digest({
      action: "return_preparation_item",
      ...(args.attachmentIds?.length
        ? { attachmentIds: args.attachmentIds }
        : {}),
      order: value.order,
      itemKey: args.itemKey,
      reason,
      expectedFingerprint: args.expectedFingerprint,
      ...(args.target !== undefined ? { target: args.target } : {}),
      ...(args.station !== undefined ? { station: args.station } : {}),
      ...(args.requiresReturn !== undefined
        ? { requiresReturn: args.requiresReturn }
        : {}),
    });
    const previous = await ctx.db
      .query("orderSectorReturnOperations")
      .withIndex("by_operation", (q) =>
        q
          .eq("unit", args.unit)
          .eq("actorId", value.actor._id)
          .eq("operationId", args.operationId),
      )
      .unique();
    if (previous) {
      if (previous.fingerprint !== fingerprint)
        throw new ConvexError("sector_return_conflict");
      return previous.result;
    }
    if (value.fingerprint !== args.expectedFingerprint)
      throw new ConvexError("sector_return_conflict");
    const item = value.items.find(
      (item) => item.key === args.itemKey && item.state === "in_progress",
    );
    if (!item) throw new ConvexError("sector_return_unavailable");
    const target = args.target ?? item.sector;
    const physicalReturn = args.requiresReturn ?? target === item.sector;
    const hasAudio = await attachReasonMedia(ctx, {
      ids: args.attachmentIds,
      actor: value.actor,
      unit: args.unit,
      order: value.order,
      purpose: "return",
    });
    if (!hasOperationalReason(reason, hasAudio))
      throw new ConvexError("sector_return_invalid");
    if (value.data.catalogOrder && physicalReturn) {
      const order = value.data.catalogOrder;
      await ctx.db.patch(order._id, {
        version: order.version + 1,
        workVersion: (order.workVersion ?? 0) + 1,
        workItems: order.workItems!.map((row) =>
          row.itemKey === item.key
            ? {
                ...row,
                state: "pending" as const,
                version: row.version + 1,
                startedAt: undefined,
                startedBy: undefined,
              }
            : row,
        ),
      });
    } else if (item.itemId && physicalReturn) {
      await ctx.db.patch(item.itemId, {
        presencialPreparationWaiting: true,
        presencialWorkVersion: item.version + 1,
      });
    }
    if (physicalReturn)
      await invalidatePaperPreparation(ctx, args.unit, value.order, [item.key]);
    const orderKey = conferenceKey(value.order),
      last = await ctx.db
        .query("orderSectorReturnEvents")
        .withIndex("by_order", (q) =>
          q.eq("unit", args.unit).eq("orderKey", orderKey),
        )
        .order("desc")
        .first(),
      version = (last?.version ?? 0) + 1;
    const fact = {
      actor: {
        operatorId: value.actor._id,
        name: value.actor.name,
        role: value.actor.role,
      },
      at: Date.now(),
    };
    if (value.data.conference?.corrections?.some((issue) => !issue.verified)) {
      const conference = value.data.conference;
      await ctx.db.patch(conference._id, {
        confirmation: undefined,
        corrections: conference.corrections?.map((issue) =>
          issue.verified ? issue : { ...issue, corrected: undefined },
        ),
        version: conference.version + 1,
        updatedAt: fact.at,
      });
      await ctx.db.insert("orderConferenceEvents", {
        unit: args.unit,
        orderKey,
        conferenceId: conference._id,
        version: conference.version + 1,
        action: "correction_invalidated",
        fact,
        note: "Novo retorno exige confirmar a correção novamente",
        fingerprint: conference.fingerprint,
      });
    }
    const id = await ctx.db.insert("orderSectorReturnEvents", {
      unit: args.unit,
      order: value.order,
      orderKey,
      version,
      target,
      sourceStage: "Em preparo",
      reason,
      ...(args.attachmentIds?.length
        ? { attachmentIds: args.attachmentIds }
        : {}),
      preparationItem: { key: item.key, name: item.name },
      fact,
      before: JSON.stringify(value.data),
      after: JSON.stringify(await snapshot(ctx, args.unit, value.order)),
    });
    await registerReturnCorrections(ctx, {
      unit: args.unit,
      order: value.order,
      actor: value.actor,
      returnId: id,
      target,
      reason,
      attachmentIds: args.attachmentIds,
      items: [item],
      station: args.station,
      requiresReturn: physicalReturn,
    });
    await ctx.db.patch(id, {
      after: JSON.stringify(await snapshot(ctx, args.unit, value.order)),
    });
    if (value.data.presencialOrder)
      await event(
        ctx,
        value.data.presencialOrder,
        value.actor,
        "item_preparo_retornado",
        { itemId: item.key, reason, returnId: id },
      );
    const result = { id, version, target };
    await ctx.db.insert("orderSectorReturnOperations", {
      unit: args.unit,
      actorId: value.actor._id,
      operationId: args.operationId,
      fingerprint,
      result,
    });
    return result;
  },
});
