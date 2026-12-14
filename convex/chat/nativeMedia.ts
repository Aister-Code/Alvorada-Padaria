import { v } from "convex/values";
import { makeFunctionReference } from "convex/server";
import {
  internalMutation,
  internalQuery,
  mutation,
} from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import {
  chatFail,
  ensureChatThread,
  requireChatThread,
  requireChatWriter,
} from "./nativeAccess";
import { attachmentView } from "./native";
import {
  CHAT_AUDIO_MAX_MS,
  CHAT_MEDIA_MAX_BYTES,
  CHAT_VIDEO_MAX_BYTES,
  CHAT_UPLOAD_TTL_MS,
  CHAT_MIME_TYPES,
  normalizedChatMime,
  chatAttachmentView,
  chatMediaKind,
  chatTarget,
  sharedChatScope,
  type ChatAttachment,
  type ChatMediaKind,
} from "./nativeContracts";

const attachmentArgs = {
  scope: sharedChatScope,
  attachmentId: v.id("erpChatAttachments"),
};
export function validateChatMedia(
  kind: ChatMediaKind,
  contentType: string,
  size: number,
  durationMs?: number,
) {
  const mime = normalizedChatMime(contentType);
  if (
    !CHAT_MIME_TYPES[kind].includes(mime) ||
    !Number.isSafeInteger(size) ||
    size < 1 ||
    size > (kind === "video" ? CHAT_VIDEO_MAX_BYTES : CHAT_MEDIA_MAX_BYTES)
  )
    chatFail("chat_invalid_attachment");
  if (
    durationMs !== undefined &&
    (kind !== "audio" ||
      !Number.isFinite(durationMs) ||
      durationMs < 0 ||
      durationMs > CHAT_AUDIO_MAX_MS)
  )
    chatFail("chat_invalid_attachment");
  return mime;
}
export function chatFileName(value: string) {
  const result = value
    .split(/[\\/]/)
    .pop()!
    .split("")
    .filter((char) => char.charCodeAt(0) > 31 && char.charCodeAt(0) !== 127)
    .join("")
    .trim()
    .slice(0, 160);
  if (!result || result === "." || result === "..")
    chatFail("chat_invalid_attachment");
  return result;
}
export function chatMediaSignature(bytes: Uint8Array, mime: string) {
  const at = (offset: number, text: string) =>
    text
      .split("")
      .every((char, index) => bytes[offset + index] === char.charCodeAt(0));
  const ebml =
    bytes[0] === 0x1a &&
    bytes[1] === 0x45 &&
    bytes[2] === 0xdf &&
    bytes[3] === 0xa3;
  if (mime === "image/jpeg")
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mime === "image/png")
    return [137, 80, 78, 71, 13, 10, 26, 10].every(
      (byte, i) => bytes[i] === byte,
    );
  if (mime === "image/gif") return at(0, "GIF87a") || at(0, "GIF89a");
  if (mime === "image/webp") return at(0, "RIFF") && at(8, "WEBP");
  if (["audio/webm", "video/webm"].includes(mime)) return ebml;
  if (mime === "audio/ogg") return at(0, "OggS");
  if (["audio/mp4", "video/mp4"].includes(mime)) return at(4, "ftyp");
  if (mime === "audio/mpeg")
    return at(0, "ID3") || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);
  if (["audio/wav", "audio/x-wav"].includes(mime))
    return at(0, "RIFF") && at(8, "WAVE");
  if (mime === "application/pdf") return at(0, "%PDF-");
  return false;
}
export const prepareUpload = mutation({
  args: {
    scope: sharedChatScope,
    target: chatTarget,
    kind: chatMediaKind,
    fileName: v.string(),
    contentType: v.string(),
    size: v.number(),
  },
  returns: v.object({
    attachmentId: v.id("erpChatAttachments"),
    path: v.literal("/chat/media"),
    expiresAt: v.number(),
  }),
  handler: async (ctx, args) => {
    const contentType = validateChatMedia(
        args.kind,
        args.contentType,
        args.size,
      ),
      fileName = chatFileName(args.fileName);
    const { actor, thread } = await ensureChatThread(
      ctx,
      args.scope,
      args.target,
    );
    const now = Date.now(),
      expiresAt = now + CHAT_UPLOAD_TTL_MS;
    const attachmentId = await ctx.db.insert("erpChatAttachments", {
      unit: actor.unit,
      threadId: thread._id,
      uploaderKey: actor.key,
      kind: args.kind,
      fileName,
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
        { attachmentId: Id<"erpChatAttachments"> },
        null
      >("chat/nativeMedia:expireUpload"),
      { attachmentId },
    );
    return { attachmentId, path: "/chat/media" as const, expiresAt };
  },
});
export const uploadTicket = internalQuery({
  args: attachmentArgs,
  handler: async (ctx, args) => {
    const row = await ctx.db.get(args.attachmentId);
    if (!row) chatFail("chat_attachment_unavailable");
    const { actor, thread } = await requireChatThread(
      ctx,
      args.scope,
      row.threadId,
    );
    requireChatWriter(actor, thread);
    if (
      actor.key !== row.uploaderKey ||
      ["cancelled", "expired"].includes(row.state) ||
      (row.state !== "attached" && row.expiresAt <= Date.now())
    )
      chatFail("chat_attachment_unavailable");
    return row;
  },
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
  returns: chatAttachmentView,
  handler: async (ctx, args) => {
    const row = await ctx.db.get(args.attachmentId);
    if (!row) chatFail("chat_attachment_unavailable");
    const { actor, thread } = await requireChatThread(
      ctx,
      args.scope,
      row.threadId,
    );
    requireChatWriter(actor, thread);
    if (
      actor.key !== row.uploaderKey ||
      row.unit !== actor.unit ||
      !/^[a-f0-9]{64}$/.test(args.operationId) ||
      !/^[a-f0-9]{64}$/.test(args.contentHash)
    )
      chatFail("chat_attachment_unavailable");
    if (row.state === "ready" || row.state === "attached") {
      if (
        row.uploadOperationId !== args.operationId ||
        row.contentHash !== args.contentHash
      )
        chatFail("chat_operation_conflict");
      if (row.storageId !== args.storageId)
        await ctx.storage.delete(args.storageId);
      return attachmentView(row);
    }
    if (row.state !== "reserved" || row.expiresAt <= Date.now())
      chatFail("chat_attachment_unavailable");
    const metadata = await ctx.db.system.get(args.storageId);
    const contentType = validateChatMedia(
      row.kind,
      args.contentType,
      args.size,
      args.durationMs,
    );
    // Convex storage metadata may omit contentType. The private HTTP uploader
    // already checks the Blob MIME and its byte signature before storing it.
    if (
      !metadata ||
      metadata.size !== args.size ||
      args.size !== row.expectedSize ||
      (metadata.contentType !== undefined &&
        normalizedChatMime(metadata.contentType) !== row.contentType) ||
      contentType !== row.contentType
    )
      chatFail("chat_invalid_attachment");
    const used = await ctx.db
      .query("erpChatAttachments")
      .withIndex("by_storage", (q) => q.eq("storageId", args.storageId))
      .unique();
    if (used && used._id !== row._id) chatFail("chat_attachment_unavailable");
    await ctx.db.patch(row._id, {
      state: "ready",
      storageId: args.storageId,
      contentHash: args.contentHash,
      uploadOperationId: args.operationId,
      size: args.size,
      ...(args.durationMs === undefined ? {} : { durationMs: args.durationMs }),
    });
    return attachmentView((await ctx.db.get(row._id))!);
  },
});
export const completeUpload = mutation({
  args: attachmentArgs,
  returns: chatAttachmentView,
  handler: async (ctx, args) => {
    const row = await ctx.db.get(args.attachmentId);
    if (!row) chatFail("chat_attachment_unavailable");
    const { actor } = await requireChatThread(ctx, args.scope, row.threadId);
    if (
      actor.key !== row.uploaderKey ||
      !["ready", "attached"].includes(row.state) ||
      !row.storageId ||
      (row.state !== "attached" && row.expiresAt <= Date.now())
    )
      chatFail("chat_attachment_unavailable");
    return attachmentView(row);
  },
});
export const cancelUpload = mutation({
  args: attachmentArgs,
  returns: v.null(),
  handler: async (ctx, args) => {
    const row = await ctx.db.get(args.attachmentId);
    if (!row) chatFail("chat_attachment_unavailable");
    const { actor } = await requireChatThread(ctx, args.scope, row.threadId);
    if (actor.key !== row.uploaderKey) chatFail();
    if (row.state === "attached") chatFail("chat_attachment_in_use");
    if (["cancelled", "expired"].includes(row.state)) return null;
    if (row.storageId) await ctx.storage.delete(row.storageId);
    await ctx.db.patch(row._id, { state: "cancelled", storageId: undefined });
    return null;
  },
});
export const expireUpload = internalMutation({
  args: { attachmentId: v.id("erpChatAttachments") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const row = await ctx.db.get(args.attachmentId);
    if (
      !row ||
      !["reserved", "ready"].includes(row.state) ||
      row.expiresAt > Date.now()
    )
      return null;
    if (row.storageId) await ctx.storage.delete(row.storageId);
    await ctx.db.patch(row._id, { state: "expired", storageId: undefined });
    return null;
  },
});
export const readAttachment = internalQuery({
  args: attachmentArgs,
  handler: async (
    ctx,
    args,
  ): Promise<{ storageId: Id<"_storage">; metadata: ChatAttachment }> => {
    const row = await ctx.db.get(args.attachmentId);
    if (!row || row.state !== "attached" || !row.storageId || !row.messageId)
      chatFail("chat_attachment_unavailable");
    const { thread } = await requireChatThread(ctx, args.scope, row.threadId);
    const message = await ctx.db.get(row.messageId);
    if (
      row.unit !== thread.unit ||
      !message ||
      message.threadId !== thread._id ||
      message.attachmentId !== row._id
    )
      chatFail("chat_attachment_unavailable");
    return { storageId: row.storageId, metadata: attachmentView(row) };
  },
});
export type UploadTicket = Doc<"erpChatAttachments">;
