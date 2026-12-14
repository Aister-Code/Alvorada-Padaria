import { v, type Infer } from "convex/values";
import { basketOrder } from "../operations/basketContracts";

export const sharedChatScope = v.union(
  v.object({ audience: v.literal("customer"), credential: v.string() }),
  v.object({
    audience: v.literal("operator"),
    credential: v.string(),
    unit: v.string(),
  }),
);
export type SharedChatScope = Infer<typeof sharedChatScope>;
export type ChatScope = SharedChatScope;
export const chatStoredTarget = v.union(
  v.object({ kind: v.literal("help") }),
  v.object({ kind: v.literal("order"), order: basketOrder }),
);
export type StoredChatTarget = Infer<typeof chatStoredTarget>;
export const chatTarget = v.union(
  chatStoredTarget,
  v.object({ kind: v.literal("thread"), threadId: v.id("erpChatThreads") }),
);
export type ChatTarget = Infer<typeof chatTarget>;
export const chatStatus = v.union(
  v.literal("pending"),
  v.literal("active"),
  v.literal("done"),
);
export type ChatStatus = Infer<typeof chatStatus>;
export const chatMediaKind = v.union(
  v.literal("image"),
  v.literal("audio"),
  v.literal("video"),
  v.literal("document"),
);
export type ChatMediaKind = Infer<typeof chatMediaKind>;
export const chatAuthorKind = v.union(
  v.literal("customer"),
  v.literal("operator"),
);
export const CHAT_TEXT_LIMIT = 4000;
export const CHAT_MEDIA_MAX_BYTES = 10 * 1024 * 1024;
export const CHAT_VIDEO_MAX_BYTES = 25 * 1024 * 1024;
export const CHAT_AUDIO_MAX_MS = 120000;
export const CHAT_UPLOAD_TTL_MS = 10 * 60 * 1000;
export const CHAT_MIME_TYPES: Record<ChatMediaKind, readonly string[]> = {
  image: ["image/jpeg", "image/png", "image/webp", "image/gif"],
  audio: [
    "audio/webm",
    "audio/ogg",
    "audio/mp4",
    "audio/mpeg",
    "audio/wav",
    "audio/x-wav",
  ],
  video: ["video/mp4", "video/webm"],
  document: ["application/pdf"],
};
export function normalizedChatMime(value: string) {
  return value.split(";", 1)[0].trim().toLowerCase();
}
export const chatAttachmentView = v.object({
  attachmentId: v.id("erpChatAttachments"),
  kind: chatMediaKind,
  fileName: v.string(),
  contentType: v.string(),
  size: v.number(),
  durationMs: v.optional(v.number()),
});
export type ChatAttachment = Infer<typeof chatAttachmentView>;
export const chatMessage = v.object({
  messageId: v.id("erpChatMessages"),
  threadId: v.id("erpChatThreads"),
  seq: v.number(),
  authorKind: chatAuthorKind,
  authorName: v.string(),
  text: v.string(),
  attachment: v.union(chatAttachmentView, v.null()),
  createdAt: v.number(),
});
export type ChatMessage = Infer<typeof chatMessage>;
export const chatLastMessage = v.object({
  text: v.string(),
  kind: v.union(v.literal("text"), chatMediaKind),
  at: v.number(),
  seq: v.number(),
  authorKind: chatAuthorKind,
});
export const chatConversation = v.object({
  threadId: v.union(v.id("erpChatThreads"), v.null()),
  target: chatStoredTarget,
  name: v.string(),
  status: v.union(chatStatus, v.null()),
  version: v.number(),
  lastSeq: v.number(),
  lastIncomingSeq: v.number(),
  lastReadSeq: v.number(),
  unreadCount: v.number(),
  pending: v.boolean(),
  responsibleName: v.optional(v.string()),
  lastMessage: v.optional(chatLastMessage),
  lastReply: v.optional(
    v.object({
      authorName: v.string(),
      at: v.number(),
      seen: v.boolean(),
    }),
  ),
  updatedAt: v.number(),
});
export type ChatConversation = Infer<typeof chatConversation>;
export const chatArrival = v.object({
  threadId: v.id("erpChatThreads"),
  target: chatStoredTarget,
  name: v.string(),
  status: chatStatus,
  lastIncomingSeq: v.number(),
  lastReadSeq: v.number(),
  unreadCount: v.number(),
  pending: v.boolean(),
  preview: v.string(),
  at: v.number(),
});
export type ChatArrival = Infer<typeof chatArrival>;
export const chatContext = v.object({
  available: v.boolean(),
  unreadCount: v.number(),
  arrivals: v.array(chatArrival),
  orders: v.array(
    v.object({
      orderKey: v.string(),
      threadId: v.id("erpChatThreads"),
      recipientKey: v.string(),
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
});
export type ChatContext = Infer<typeof chatContext>;

// All native records explicitly belong to ERP; no native message pretends to be WhatsApp traffic.
export const erpChatThreadFields = {
  channel: v.literal("erp"),
  unit: v.string(),
  contextId: v.id("catalogCustomerContexts"),
  target: chatStoredTarget,
  targetKey: v.string(),
  name: v.string(),
  status: chatStatus,
  version: v.number(),
  lastSeq: v.number(),
  lastCustomerSeq: v.number(),
  lastOperatorSeq: v.number(),
  customerMessageCount: v.number(),
  operatorMessageCount: v.number(),
  customerUnread: v.boolean(),
  responsibleId: v.optional(v.id("operators")),
  responsibleName: v.optional(v.string()),
  lastMessage: v.optional(chatLastMessage),
  createdAt: v.number(),
  updatedAt: v.number(),
};
export const erpChatMessageFields = {
  channel: v.literal("erp"),
  unit: v.string(),
  threadId: v.id("erpChatThreads"),
  seq: v.number(),
  authorKind: chatAuthorKind,
  customerMessageCount: v.number(),
  operatorMessageCount: v.number(),
  authorKey: v.string(),
  authorName: v.string(),
  text: v.string(),
  attachmentId: v.optional(v.id("erpChatAttachments")),
  createdAt: v.number(),
};
export const erpChatReadFields = {
  unit: v.string(),
  threadId: v.id("erpChatThreads"),
  actorKey: v.string(),
  throughSeq: v.number(),
  peerCount: v.number(),
  updatedAt: v.number(),
};
export const erpChatOperationFields = {
  unit: v.string(),
  actorKey: v.string(),
  operationId: v.string(),
  fingerprint: v.string(),
  threadId: v.id("erpChatThreads"),
  messageId: v.id("erpChatMessages"),
  seq: v.number(),
  version: v.number(),
  createdAt: v.number(),
};
export const erpChatAttachmentFields = {
  unit: v.string(),
  threadId: v.id("erpChatThreads"),
  uploaderKey: v.string(),
  kind: chatMediaKind,
  fileName: v.string(),
  contentType: v.string(),
  expectedSize: v.number(),
  size: v.optional(v.number()),
  durationMs: v.optional(v.number()),
  state: v.union(
    v.literal("reserved"),
    v.literal("ready"),
    v.literal("attached"),
    v.literal("cancelled"),
    v.literal("expired"),
  ),
  storageId: v.optional(v.id("_storage")),
  contentHash: v.optional(v.string()),
  uploadOperationId: v.optional(v.string()),
  messageId: v.optional(v.id("erpChatMessages")),
  createdAt: v.number(),
  expiresAt: v.number(),
};
