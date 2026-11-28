import { v } from "convex/values";
import {
  makeFunctionReference,
  paginationOptsValidator,
  paginationResultValidator,
  type PaginationOptions,
} from "convex/server";
import { internalQuery, mutation, query } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import { hasOperationalRole } from "../auth/rolePermissions";
import { assignedStations } from "../production/stations";
import {
  cardOrderKey,
  manualContactQueueContext,
} from "../operations/orderCardHelpers";
import {
  filteredQueuePage,
  type FilteredPage,
} from "../operations/filteredQueuePage";
import {
  chatActor,
  chatFail,
  chatIdentity,
  ensureChatThread,
  existingChatThread,
  requireChatThread,
  requireChatWriter,
  type ChatActor,
  type ChatIdentity,
  type ChatCtx,
} from "./nativeAccess";
import {
  CHAT_TEXT_LIMIT,
  chatContext,
  chatConversation,
  chatMessage,
  chatStatus,
  chatTarget,
  sharedChatScope,
  type ChatAttachment,
  type ChatConversation,
  type ChatContext,
  type ChatMessage,
  type SharedChatScope,
} from "./nativeContracts";

const scopeTarget = { scope: sharedChatScope, target: chatTarget };
const threadArgs = { scope: sharedChatScope, threadId: v.id("erpChatThreads") };
const validOperation = (value: string) => /^[a-f0-9]{64}$/.test(value);
export function attachmentView(row: Doc<"erpChatAttachments">): ChatAttachment {
  if (row.size === undefined) chatFail("chat_attachment_unavailable");
  return {
    attachmentId: row._id,
    kind: row.kind,
    fileName: row.fileName,
    contentType: row.contentType,
    size: row.size,
    ...(row.durationMs === undefined ? {} : { durationMs: row.durationMs }),
  };
}
function virtualConversation(identity: ChatIdentity): ChatConversation {
  return {
    threadId: null,
    target: identity.target,
    name: identity.name,
    status: null,
    version: 0,
    lastSeq: 0,
    lastIncomingSeq: 0,
    lastReadSeq: 0,
    unreadCount: 0,
    pending: false,
    updatedAt: 0,
  };
}
export async function threadView(
  ctx: ChatCtx,
  actor: ChatActor,
  thread: Doc<"erpChatThreads">,
): Promise<ChatConversation> {
  const receipt = await ctx.db
    .query("erpChatReadReceipts")
    .withIndex("by_thread_actor", (q) =>
      q.eq("threadId", thread._id).eq("actorKey", actor.key),
    )
    .unique();
  const lastReadSeq = receipt?.throughSeq ?? 0;
  const incomingCount =
    actor.kind === "operator"
      ? thread.customerMessageCount
      : thread.operatorMessageCount;
  const unreadCount = incomingCount - (receipt?.peerCount ?? 0);
  if (!Number.isSafeInteger(unreadCount) || unreadCount < 0)
    chatFail("chat_inconsistent_sequence");
  const pending =
    actor.kind === "customer"
      ? unreadCount > 0
      : thread.status !== "done" && thread.lastCustomerSeq > 0;
  // DEC-383: message authorship and the customer's actual read state are
  // independent of the operator currently responsible for the conversation.
  const reply =
    actor.kind === "operator" && thread.lastOperatorSeq > 0
      ? await ctx.db
          .query("erpChatMessages")
          .withIndex("by_thread_seq", (q) =>
            q.eq("threadId", thread._id).eq("seq", thread.lastOperatorSeq),
          )
          .unique()
      : null;
  return {
    threadId: thread._id,
    target: thread.target,
    name: thread.name,
    status: thread.lastSeq > 0 ? thread.status : null,
    version: thread.version,
    lastSeq: thread.lastSeq,
    lastIncomingSeq:
      actor.kind === "operator"
        ? thread.lastCustomerSeq
        : thread.lastOperatorSeq,
    lastReadSeq,
    unreadCount,
    pending,
    ...(thread.responsibleName
      ? { responsibleName: thread.responsibleName }
      : {}),
    ...(thread.lastMessage ? { lastMessage: thread.lastMessage } : {}),
    ...(reply?.authorKind === "operator"
      ? {
          lastReply: {
            authorName: reply.authorName,
            at: reply.createdAt,
            seen: !thread.customerUnread,
          },
        }
      : {}),
    updatedAt: thread.updatedAt,
  };
}
export const conversation = query({
  args: scopeTarget,
  returns: v.union(chatConversation, v.null()),
  handler: async (ctx, args) => {
    const access = await chatIdentity(ctx, args.scope, args.target);
    if (!access) return null;
    const thread = await existingChatThread(ctx, access.identity);
    return thread
      ? threadView(ctx, access.actor, thread)
      : virtualConversation(access.identity);
  },
});
export const messages = query({
  args: { ...threadArgs, paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(chatMessage),
  handler: async (ctx, args): Promise<FilteredPage<ChatMessage>> => {
    await requireChatThread(ctx, args.scope, args.threadId);
    if (
      !Number.isSafeInteger(args.paginationOpts.numItems) ||
      args.paginationOpts.numItems < 1 ||
      args.paginationOpts.numItems > 100
    )
      chatFail("chat_invalid_pagination");
    const result = await ctx.db
      .query("erpChatMessages")
      .withIndex("by_thread_seq", (q) => q.eq("threadId", args.threadId))
      .order("desc")
      .paginate(args.paginationOpts);
    const page: ChatMessage[] = [];
    for (const row of result.page) {
      const attachment = row.attachmentId
        ? await ctx.db.get(row.attachmentId)
        : null;
      if (
        row.attachmentId &&
        (!attachment ||
          attachment.threadId !== row.threadId ||
          attachment.messageId !== row._id ||
          attachment.state !== "attached")
      )
        chatFail("chat_attachment_unavailable");
      page.push({
        messageId: row._id,
        threadId: row.threadId,
        seq: row.seq,
        authorKind: row.authorKind,
        authorName: row.authorName,
        text: row.text,
        attachment: attachment ? attachmentView(attachment) : null,
        createdAt: row.createdAt,
      });
    }
    return { ...result, page };
  },
});
export const send = mutation({
  args: {
    ...scopeTarget,
    text: v.optional(v.string()),
    attachmentId: v.optional(v.id("erpChatAttachments")),
    operationId: v.string(),
  },
  returns: v.object({
    threadId: v.id("erpChatThreads"),
    messageId: v.id("erpChatMessages"),
    seq: v.number(),
    version: v.number(),
  }),
  handler: async (ctx, args) => {
    const text = (args.text ?? "").trim();
    if (
      !validOperation(args.operationId) ||
      text.length > CHAT_TEXT_LIMIT ||
      (!text && !args.attachmentId)
    )
      chatFail("chat_invalid_message");
    const access = await chatIdentity(ctx, args.scope, args.target);
    if (!access) chatFail();
    const fingerprint = JSON.stringify([
      access.identity.unit,
      access.identity.contextId,
      access.identity.targetKey,
      text,
      args.attachmentId ?? null,
    ]);
    const operation = await ctx.db
      .query("erpChatOperations")
      .withIndex("by_actor_operation", (q) =>
        q.eq("actorKey", access.actor.key).eq("operationId", args.operationId),
      )
      .unique();
    if (operation) {
      if (operation.fingerprint !== fingerprint)
        chatFail("chat_operation_conflict");
      return {
        threadId: operation.threadId,
        messageId: operation.messageId,
        seq: operation.seq,
        version: operation.version,
      };
    }
    const { actor, thread } = await ensureChatThread(
      ctx,
      args.scope,
      args.target,
    );
    const attachment = args.attachmentId
      ? await ctx.db.get(args.attachmentId)
      : null;
    if (
      args.attachmentId &&
      (!attachment ||
        attachment.threadId !== thread._id ||
        attachment.unit !== actor.unit ||
        attachment.uploaderKey !== actor.key ||
        attachment.state !== "ready" ||
        !attachment.storageId ||
        attachment.expiresAt <= Date.now())
    )
      chatFail("chat_attachment_unavailable");
    const seq = thread.lastSeq + 1,
      version = thread.version + 1,
      at = Date.now();
    const customerMessageCount =
      thread.customerMessageCount + (actor.kind === "customer" ? 1 : 0);
    const operatorMessageCount =
      thread.operatorMessageCount + (actor.kind === "operator" ? 1 : 0);
    if (!Number.isSafeInteger(seq) || !Number.isSafeInteger(version))
      chatFail("chat_invalid_message");
    const messageId = await ctx.db.insert("erpChatMessages", {
      channel: "erp",
      unit: actor.unit,
      threadId: thread._id,
      seq,
      customerMessageCount,
      operatorMessageCount,
      authorKind: actor.kind,
      authorKey: actor.key,
      authorName: actor.name,
      text,
      ...(attachment ? { attachmentId: attachment._id } : {}),
      createdAt: at,
    });
    if (attachment)
      await ctx.db.patch(attachment._id, { state: "attached", messageId });
    await ctx.db.patch(thread._id, {
      lastSeq: seq,
      version,
      customerMessageCount,
      operatorMessageCount,
      ...(actor.kind === "customer"
        ? { lastCustomerSeq: seq, status: "pending" as const }
        : {
            lastOperatorSeq: seq,
            customerUnread: true,
            status: "active" as const,
            responsibleId: actor.operator._id,
            responsibleName: actor.name,
          }),
      lastMessage: {
        text,
        kind: attachment?.kind ?? "text",
        at,
        seq,
        authorKind: actor.kind,
      },
      updatedAt: at,
    });
    await ctx.db.insert("erpChatOperations", {
      unit: actor.unit,
      actorKey: actor.key,
      operationId: args.operationId,
      fingerprint,
      threadId: thread._id,
      messageId,
      seq,
      version,
      createdAt: at,
    });
    return { threadId: thread._id, messageId, seq, version };
  },
});
export const markRead = mutation({
  args: { ...threadArgs, throughSeq: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { actor, thread } = await requireChatThread(
      ctx,
      args.scope,
      args.threadId,
    );
    if (
      !Number.isSafeInteger(args.throughSeq) ||
      args.throughSeq < 0 ||
      args.throughSeq > thread.lastSeq
    )
      chatFail("chat_invalid_sequence");
    const previous = await ctx.db
      .query("erpChatReadReceipts")
      .withIndex("by_thread_actor", (q) =>
        q.eq("threadId", thread._id).eq("actorKey", actor.key),
      )
      .unique();
    if (args.throughSeq > (previous?.throughSeq ?? 0)) {
      const message = await ctx.db
        .query("erpChatMessages")
        .withIndex("by_thread_seq", (q) =>
          q.eq("threadId", thread._id).eq("seq", args.throughSeq),
        )
        .unique();
      if (!message) chatFail("chat_inconsistent_sequence");
      const peerCount =
        actor.kind === "customer"
          ? message.operatorMessageCount
          : message.customerMessageCount;
      if (previous)
        await ctx.db.patch(previous._id, {
          throughSeq: args.throughSeq,
          peerCount,
          updatedAt: Date.now(),
        });
      else
        await ctx.db.insert("erpChatReadReceipts", {
          unit: actor.unit,
          threadId: thread._id,
          actorKey: actor.key,
          throughSeq: args.throughSeq,
          peerCount,
          updatedAt: Date.now(),
        });
      if (actor.kind === "customer")
        await ctx.db.patch(thread._id, {
          customerUnread: thread.operatorMessageCount > peerCount,
        });
    }
    return null;
  },
});
export const setStatus = mutation({
  args: { ...threadArgs, status: chatStatus, expectedVersion: v.number() },
  returns: v.object({ version: v.number(), status: chatStatus }),
  handler: async (ctx, args) => {
    const { actor, thread } = await requireChatThread(
      ctx,
      args.scope,
      args.threadId,
    );
    if (actor.kind !== "operator") chatFail();
    requireChatWriter(actor, thread);
    if (
      !Number.isSafeInteger(args.expectedVersion) ||
      args.expectedVersion !== thread.version
    )
      chatFail("chat_conflict");
    if (thread.lastSeq === 0) chatFail("chat_unavailable");
    if (args.status === "done" && thread.status !== "active")
      chatFail("chat_assume_required");
    const version = thread.version + 1;
    await ctx.db.patch(thread._id, {
      status: args.status,
      version,
      responsibleId: args.status === "pending" ? undefined : actor.operator._id,
      responsibleName: args.status === "pending" ? undefined : actor.name,
      updatedAt: Date.now(),
    });
    return { version, status: args.status };
  },
});
const inboxArgs = {
  scope: sharedChatScope,
  paginationOpts: paginationOptsValidator,
};
type InboxArgs = { scope: SharedChatScope; paginationOpts: PaginationOptions };
const inboxSourceRef = makeFunctionReference<
  "query",
  InboxArgs,
  FilteredPage<ChatConversation>
>("chat/native:inboxSource");
export const inboxSource = internalQuery({
  args: inboxArgs,
  returns: paginationResultValidator(chatConversation),
  handler: async (ctx, args): Promise<FilteredPage<ChatConversation>> => {
    const actor = await chatActor(ctx, args.scope);
    if (!actor) return { page: [], isDone: true, continueCursor: "" };
    const courier =
      actor.kind === "operator" &&
      hasOperationalRole(actor.operator, ["delivery"], actor.unit) &&
      !hasOperationalRole(
        actor.operator,
        ["gerente", "atendente", "caixa"],
        actor.unit,
      ) &&
      !(await assignedStations(ctx, actor.operator, actor.unit)).length;
    let result: FilteredPage<Doc<"erpChatThreads">>;
    if (courier && actor.kind === "operator") {
      const dispatches = await ctx.db
        .query("orderDispatches")
        .withIndex("by_courier_state_time", (q) =>
          q.eq("unit", actor.unit).eq("assignedTo", actor.operator._id),
        )
        .order("desc")
        .paginate(args.paginationOpts);
      const threads: Doc<"erpChatThreads">[] = [];
      for (const dispatch of dispatches.page) {
        const access = await chatIdentity(ctx, args.scope, {
          kind: "order",
          order: dispatch.order,
        });
        const thread = access
          ? await existingChatThread(ctx, access.identity)
          : null;
        if (thread) threads.push(thread);
      }
      result = { ...dispatches, page: threads };
    } else
      result =
        actor.kind === "customer"
          ? await ctx.db
              .query("erpChatThreads")
              .withIndex("by_context_time", (q) =>
                q.eq("contextId", actor.context._id),
              )
              .order("desc")
              .paginate(args.paginationOpts)
          : await ctx.db
              .query("erpChatThreads")
              .withIndex("by_unit_time", (q) => q.eq("unit", actor.unit))
              .order("desc")
              .paginate(args.paginationOpts);
    const page: ChatConversation[] = [];
    for (const thread of result.page) {
      if (
        thread.lastSeq === 0 ||
        !(await chatIdentity(ctx, args.scope, {
          kind: "thread",
          threadId: thread._id,
        }))
      )
        continue;
      page.push(await threadView(ctx, actor, thread));
    }
    return { ...result, page };
  },
});
export const inbox = query({
  args: inboxArgs,
  returns: paginationResultValidator(chatConversation),
  handler: async (ctx, args): Promise<FilteredPage<ChatConversation>> =>
    filteredQueuePage(args.paginationOpts, (paginationOpts) =>
      ctx.runQuery(inboxSourceRef, { ...args, paginationOpts }),
    ),
});
export const context = query({
  args: { scope: sharedChatScope },
  returns: chatContext,
  handler: async (ctx, args): Promise<ChatContext> => {
    const actor = await chatActor(ctx, args.scope);
    if (!actor)
      return { available: false, unreadCount: 0, arrivals: [], orders: [] };
    // The alert summary reads all eligible threads in one reactive query.
    // Stream the indexed ranges and leave cursor pagination to the inbox.
    const sources =
      actor.kind === "operator"
        ? (["pending", "active"] as const).map((status) =>
            ctx.db
              .query("erpChatThreads")
              .withIndex("by_unit_status_time", (q) =>
                q.eq("unit", actor.unit).eq("status", status),
              )
              .order("desc"),
          )
        : [
            ctx.db
              .query("erpChatThreads")
              .withIndex("by_context_unread_time", (q) =>
                q.eq("contextId", actor.context._id).eq("customerUnread", true),
              )
              .order("desc"),
          ];
    const rows: ChatConversation[] = [];
    for (const source of sources) {
      for await (const thread of source) {
        if (
          thread.lastSeq === 0 ||
          (actor.kind === "operator" && thread.lastCustomerSeq === 0) ||
          !(await chatIdentity(ctx, args.scope, {
            kind: "thread",
            threadId: thread._id,
          }))
        )
          continue;
        rows.push(await threadView(ctx, actor, thread));
      }
    }
    const arrivals: ChatContext["arrivals"] = [],
      orders: ChatContext["orders"] = [];
    for (const row of rows) {
      if (!row.threadId || !row.status || !row.pending) continue;
      const thread = await ctx.db.get(row.threadId);
      if (!thread) continue;
      const last = row.lastIncomingSeq
        ? await ctx.db
            .query("erpChatMessages")
            .withIndex("by_thread_seq", (q) =>
              q.eq("threadId", thread._id).eq("seq", row.lastIncomingSeq),
            )
            .unique()
        : null;
      arrivals.push({
        threadId: thread._id,
        target: thread.target,
        name: thread.name,
        status: thread.status,
        lastIncomingSeq: row.lastIncomingSeq,
        lastReadSeq: row.lastReadSeq,
        unreadCount: row.unreadCount,
        pending: row.pending,
        preview: last?.text ?? "",
        at: last?.createdAt ?? thread.updatedAt,
      });
      if (
        actor.kind === "operator" &&
        thread.target.kind === "order" &&
        thread.status !== "done"
      )
        orders.push({
          orderKey: cardOrderKey(thread.target.order),
          threadId: thread._id,
          recipientKey: String(thread.contextId),
          status: thread.status,
          ...(thread.responsibleName
            ? { responsibleName: thread.responsibleName }
            : {}),
          ...(await manualContactQueueContext(
            ctx,
            thread.unit,
            thread.target.order,
          )),
        });
    }
    return {
      available: true,
      unreadCount: rows.reduce((sum, row) => sum + row.unreadCount, 0),
      arrivals,
      orders,
    };
  },
});
