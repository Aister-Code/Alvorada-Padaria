import { ConvexError, v } from "convex/values";
import { makeFunctionReference } from "convex/server";
import {
  mutation,
  internalMutation,
  internalQuery,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { hasOperationalRole, isManagerRole } from "../auth/rolePermissions";
import { chatFileName, validateChatMedia } from "../chat/nativeMedia";
import { CHAT_UPLOAD_TTL_MS } from "../chat/nativeContracts";
import { authorize, currentReturnStage, returnPolicy } from "./returns";
import { inspect } from "./preparationReturns";
import {
  authorize as authorizeConference,
  canSeparate,
  conferenceForOrder,
  conferenceSource,
  conferenceKey,
} from "./fulfillment";
import { isConferenceRecipient } from "./fulfillmentContracts";
import { canCorrectIssue } from "./conferenceCorrections";
import {
  taskMediaUploadAccess,
  canReadCorrectionTask,
} from "./correctionTasks";
import { authorizeDispatch, ownsDispatch } from "./dispatchAccess";
import { dispatchForOrder } from "./dispatchContracts";
import type { BasketOrder } from "./basketContracts";
import { receivedDeliveryActor, receivedDeliveryOrder, receivedProblemRows } from "./receivedDelivery";
import {
  REASON_ATTACHMENT_LIMIT,
  reasonMediaScope,
  reasonMediaKind,
  isDispatchReason,
  type ReasonMediaPurpose,
  type ReasonMediaScope,
} from "./reasonMediaContracts";

type Ctx = QueryCtx | MutationCtx;
const attachmentArgs = {
  scope: reasonMediaScope,
  attachmentId: v.id("operationalReasonAttachments"),
};
const fail = () => {
  throw new ConvexError("reason_media_unavailable");
};
async function actorFor(ctx: Ctx, scope: ReasonMediaScope) {
  if (isDispatchReason(scope.purpose)) {
    if (scope.mode !== "atendimento" && scope.mode !== "delivery")
      return fail();
    return authorizeDispatch(ctx, { ...scope, mode: scope.mode });
  }
  return authorizeConference(ctx, scope.credential, scope.unit);
}
async function uploadAccess(ctx: Ctx, scope: ReasonMediaScope) {
  if (scope.purpose === "received_problem") {
    if (scope.mode !== "atendimento" || scope.order.kind === "catalogWork") return fail();
    const actor = await receivedDeliveryActor(ctx, scope);
    if (!actor || !await receivedDeliveryOrder(ctx, scope.unit, scope.order)) return fail();
    return { actor, order: scope.order };
  }
  if (scope.readyDeliveryReport &&
      (scope.purpose !== "report" || scope.unit !== "matriz" || scope.mode !== "separacao" ||
        scope.order.kind === "catalogWork"))
    return fail();
  if (scope.purpose === "correction_task") {
    if (scope.order.kind === "catalogWork") return fail();
    return taskMediaUploadAccess(ctx, { ...scope, order: scope.order });
  }
  const actor = await actorFor(ctx, scope);
  if (isDispatchReason(scope.purpose)) {
    if (
      scope.order.kind === "catalogWork" ||
      (scope.mode !== "atendimento" && scope.mode !== "delivery") ||
      (scope.purpose === "dispatch_solution" && scope.mode !== "atendimento")
    )
      return fail();
    const row = await dispatchForOrder(ctx, scope.unit, scope.order);
    ownsDispatch(actor, row, scope.mode);
    if (!row || (scope.purpose === "dispatch_issue" ? !!row.issue : !row.issue))
      return fail();
    return { actor, order: scope.order };
  }
  if (scope.purpose === "return") {
    const access = await authorize(ctx, scope, scope.order);
    if (!access.manager) return fail();
    if (
      !returnPolicy(access.data).targets.length &&
      !(await inspect(ctx, scope)).items.some(
        (item) => item.state === "in_progress",
      )
    )
      return fail();
    return { actor, order: access.order };
  }
  if (scope.order.kind === "catalogWork") return fail();
  const row = await conferenceForOrder(ctx, scope.unit, scope.order);
  const source = await conferenceSource(ctx, scope.unit, scope.order);
  if (scope.readyDeliveryReport &&
      (source.destination !== "delivery" || source.presencialOrder?.encomenda ||
        !hasOperationalRole(actor, ["gerente", "atendente"], scope.unit) ||
        await currentReturnStage(ctx, scope.unit, scope.order) !== "Prontos"))
    return fail();
  if (
    !row ||
    source.cancelled ||
    !(await canSeparate(ctx, actor, scope.unit)) ||
    !isConferenceRecipient(row, actor) ||
    (!scope.readyDeliveryReport && !["pending", "claimed"].includes(row.state) &&
      row.fingerprint === source.fingerprint)
  )
    return fail();
  return { actor, order: scope.order };
}
function metadata(row: Doc<"operationalReasonAttachments">) {
  return {
    attachmentId: row._id,
    kind: row.kind,
    fileName: row.fileName,
    contentType: row.contentType,
    size: row.size!,
    ...(row.durationMs === undefined ? {} : { durationMs: row.durationMs }),
  };
}
export const prepareUpload = mutation({
  args: {
    scope: reasonMediaScope,
    kind: reasonMediaKind,
    fileName: v.string(),
    contentType: v.string(),
    size: v.number(),
  },
  handler: async (ctx, args) => {
    const { actor, order } = await uploadAccess(ctx, args.scope);
    const contentType = validateChatMedia(
      args.kind,
      args.contentType,
      args.size,
    );
    const now = Date.now(),
      expiresAt = now + CHAT_UPLOAD_TTL_MS;
    const attachmentId = await ctx.db.insert("operationalReasonAttachments", {
      unit: args.scope.unit,
      order,
      orderKey: conferenceKey(order),
      uploaderId: actor._id,
      purpose: args.scope.purpose,
      mode: args.scope.mode,
      kind: args.kind,
      fileName: chatFileName(args.fileName),
      contentType,
      expectedSize: args.size,
      state: "reserved",
      createdAt: now,
      expiresAt,
    });
    await ctx.scheduler.runAfter(
      CHAT_UPLOAD_TTL_MS,
      makeFunctionReference<
        "mutation",
        { attachmentId: Id<"operationalReasonAttachments"> },
        null
      >("operations/reasonMedia:expireUpload"),
      { attachmentId },
    );
    return { attachmentId, expiresAt };
  },
});
async function ticket(
  ctx: Ctx,
  scope: ReasonMediaScope,
  id: Id<"operationalReasonAttachments">,
) {
  const { actor, order } = await uploadAccess(ctx, scope);
  const row = await ctx.db.get(id);
  if (
    !row ||
    row.unit !== scope.unit ||
    row.orderKey !== conferenceKey(order) ||
    row.uploaderId !== actor._id ||
    row.purpose !== scope.purpose ||
    !["reserved", "ready"].includes(row.state) ||
    row.expiresAt <= Date.now()
  )
    return fail();
  return row;
}
export const uploadTicket = internalQuery({
  args: attachmentArgs,
  handler: (ctx, args) => ticket(ctx, args.scope, args.attachmentId),
});
export const commitUpload = internalMutation({
  args: {
    ...attachmentArgs,
    storageId: v.id("_storage"),
    contentHash: v.string(),
    operationId: v.string(),
    size: v.number(),
    contentType: v.string(),
    durationMs: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const row = await ticket(ctx, args.scope, args.attachmentId);
    if (
      !/^[a-f0-9]{64}$/.test(args.operationId) ||
      !/^[a-f0-9]{64}$/.test(args.contentHash)
    )
      return fail();
    const type = validateChatMedia(
      row.kind,
      args.contentType,
      args.size,
      args.durationMs,
    );
    if (row.state === "ready") {
      if (
        row.uploadOperationId !== args.operationId ||
        row.contentHash !== args.contentHash
      )
        return fail();
      if (row.storageId !== args.storageId)
        await ctx.storage.delete(args.storageId);
      return metadata(row);
    }
    const stored = await ctx.db.system.get(args.storageId);
    if (
      !stored ||
      stored.size !== args.size ||
      row.expectedSize !== args.size ||
      type !== row.contentType ||
      (stored.contentType && stored.contentType !== type)
    )
      return fail();
    const used = await ctx.db
      .query("operationalReasonAttachments")
      .withIndex("by_storage", (q) => q.eq("storageId", args.storageId))
      .first();
    if (used) return fail();
    await ctx.db.patch(row._id, {
      state: "ready",
      storageId: args.storageId,
      contentHash: args.contentHash,
      uploadOperationId: args.operationId,
      size: args.size,
      ...(args.durationMs === undefined ? {} : { durationMs: args.durationMs }),
    });
    return metadata((await ctx.db.get(row._id))!);
  },
});
export async function attachReasonMedia(
  ctx: MutationCtx,
  args: {
    ids?: Id<"operationalReasonAttachments">[];
    actor: Doc<"operators">;
    unit: string;
    order: BasketOrder;
    purpose: ReasonMediaPurpose;
  },
) {
  const ids = args.ids ?? [];
  if (ids.length > REASON_ATTACHMENT_LIMIT || new Set(ids).size !== ids.length)
    return fail();
  let hasAudio = false;
  for (const id of ids) {
    const row = await ctx.db.get(id);
    if (
      !row ||
      row.state !== "ready" ||
      !row.storageId ||
      row.expiresAt <= Date.now() ||
      row.unit !== args.unit ||
      row.orderKey !== conferenceKey(args.order) ||
      row.uploaderId !== args.actor._id ||
      row.purpose !== args.purpose
    )
      return fail();
    await verifyStoredReasonMedia(ctx, row);
    hasAudio ||= row.kind === "audio";
    await ctx.db.patch(id, { state: "attached" });
  }
  return hasAudio;
}
async function verifyStoredReasonMedia(
  ctx: Ctx,
  row: Doc<"operationalReasonAttachments">,
) {
  const stored = row.storageId && (await ctx.db.system.get(row.storageId));
  if (
    !stored ||
    !row.contentHash ||
    !row.uploadOperationId ||
    stored.size !== row.size ||
    stored.size !== row.expectedSize ||
    (stored.contentType && stored.contentType !== row.contentType)
  )
    return fail();
  validateChatMedia(row.kind, row.contentType, stored.size, row.durationMs);
}
/** Only the internal managerial authorization may reuse already linked evidence. */
export async function correctionReasonAudio(
  ctx: MutationCtx,
  args: {
    unit: string;
    order: BasketOrder;
    correctionId: string;
    reason: string;
    ids?: Id<"operationalReasonAttachments">[];
  },
) {
  const conference = await conferenceForOrder(ctx, args.unit, args.order);
  const issue = conference?.corrections?.find(
    (value) => value.id === args.correctionId,
  );
  if (
    !issue ||
    issue.verified ||
    issue.reason.trim() !== args.reason ||
    JSON.stringify(issue.attachmentIds ?? []) !== JSON.stringify(args.ids ?? [])
  )
    return fail();
  let hasAudio = false;
  for (const id of issue.attachmentIds ?? []) {
    const row = await ctx.db.get(id);
    if (
      !row ||
      row.state !== "attached" ||
      row.unit !== args.unit ||
      row.orderKey !== conferenceKey(args.order)
    )
      return fail();
    await verifyStoredReasonMedia(ctx, row);
    hasAudio ||= row.kind === "audio";
  }
  return hasAudio;
}
export const readAttachment = internalQuery({
  args: attachmentArgs,
  handler: async (ctx, args) => {
    if (args.scope.purpose === "received_problem") {
      if (args.scope.mode !== "atendimento" || args.scope.order.kind === "catalogWork" ||
          !await receivedDeliveryActor(ctx, args.scope)) return fail();
      const row = await ctx.db.get(args.attachmentId);
      const order = args.scope.order;
      if (!row || row.unit !== args.scope.unit || row.orderKey !== conferenceKey(order) ||
          row.purpose !== args.scope.purpose || row.state !== "attached" || !row.storageId) return fail();
      const linked = await receivedProblemRows(ctx, args.scope.unit, order).collect();
      if (!linked.some(problem => problem.attachmentIds.includes(row._id))) return fail();
      return { storageId: row.storageId, metadata: metadata(row) };
    }
    const actor = await actorFor(ctx, args.scope),
      row = await ctx.db.get(args.attachmentId);
    const requested =
      args.scope.order.kind === "catalogWork"
        ? (await authorize(ctx, args.scope, args.scope.order)).order
        : args.scope.order;
    if (
      !row ||
      row.unit !== args.scope.unit ||
      row.state !== "attached" ||
      !row.storageId ||
      row.orderKey !== conferenceKey(requested)
    )
      return fail();
    if (row.purpose === "correction_task") {
      if (args.scope.purpose !== "correction_task") return fail();
      const tasks = await ctx.db
        .query("orderCorrectionTasks")
        .withIndex("by_order", (q) =>
          q.eq("unit", row.unit).eq("orderKey", row.orderKey),
        )
        .collect();
      for (const task of tasks) {
        if (!(await canReadCorrectionTask(ctx, actor, task))) continue;
        const events = await ctx.db
          .query("orderCorrectionTaskEvents")
          .withIndex("by_task", (q) => q.eq("taskId", task._id))
          .collect();
        if (
          task.attachmentIds?.includes(row._id) ||
          events.some((e) => e.attachmentIds?.includes(row._id))
        )
          return { storageId: row.storageId, metadata: metadata(row) };
      }
      return fail();
    }
    if (args.scope.purpose === "correction_task" || row.purpose === "received_problem") return fail();
    const linkedConference = await conferenceForOrder(ctx, row.unit, row.order);
    const correctionEvidence = linkedConference?.corrections?.some((issue) =>
      issue.attachmentIds?.includes(row._id),
    );
    if (
      isDispatchReason(row.purpose) &&
      !isDispatchReason(args.scope.purpose) &&
      (row.purpose !== "dispatch_issue" || !correctionEvidence)
    )
      return fail();
    if (isDispatchReason(row.purpose) && isDispatchReason(args.scope.purpose)) {
      if (
        args.scope.purpose !== row.purpose ||
        (args.scope.mode !== "atendimento" && args.scope.mode !== "delivery")
      )
        return fail();
      const dispatch = await dispatchForOrder(ctx, row.unit, row.order);
      ownsDispatch(actor, dispatch, args.scope.mode);
      if (!dispatch) return fail();
      const events = await ctx.db
        .query("orderDispatchEvents")
        .withIndex("by_dispatch_version", (q) =>
          q.eq("dispatchId", dispatch._id),
        )
        .collect();
      const action =
        row.purpose === "dispatch_issue" ? "report_issue" : "resolve_issue";
      if (
        !correctionEvidence &&
        !events.some(
          (event) =>
            event.unit === row.unit &&
            event.action === action &&
            event.attachmentIds?.includes(row._id),
        )
      )
        return fail();
      return { storageId: row.storageId, metadata: metadata(row) };
    }
    if (isDispatchReason(args.scope.purpose)) return fail();
    const conference = await conferenceForOrder(ctx, row.unit, row.order);
    const source = await conferenceSource(ctx, row.unit, row.order);
    let readable = isManagerRole(actor.role);
    if (
      conference &&
      (await canSeparate(ctx, actor, row.unit)) &&
      isConferenceRecipient(conference, actor)
    )
      readable = true;
    if (!readable && conference) {
      for (const issue of conference.corrections ?? []) {
        if (
          issue.attachmentIds?.includes(row._id) &&
          (await canCorrectIssue(ctx, actor, row.unit, source, issue))
        ) {
          readable = true;
          break;
        }
      }
    }
    if (!readable) return fail();
    return { storageId: row.storageId, metadata: metadata(row) };
  },
});
export const cancelUpload = mutation({
  args: attachmentArgs,
  handler: async (ctx, args) => {
    const actor = await actorFor(ctx, args.scope),
      row = await ctx.db.get(args.attachmentId);
    if (
      !row ||
      row.unit !== args.scope.unit ||
      row.uploaderId !== actor._id ||
      row.state === "attached"
    )
      return fail();
    if (row.storageId) await ctx.storage.delete(row.storageId);
    await ctx.db.patch(row._id, { state: "cancelled", storageId: undefined });
    return null;
  },
});
export const expireUpload = internalMutation({
  args: { attachmentId: v.id("operationalReasonAttachments") },
  handler: async (ctx, args) => {
    const row = await ctx.db.get(args.attachmentId);
    if (
      row &&
      ["reserved", "ready"].includes(row.state) &&
      row.expiresAt <= Date.now()
    ) {
      if (row.storageId) await ctx.storage.delete(row.storageId);
      await ctx.db.patch(row._id, { state: "expired", storageId: undefined });
    }
    return null;
  },
});
