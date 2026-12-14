import { ConvexError, v } from "convex/values";
import { mutation, query } from "../_generated/server";
import { requireManagerSession, resolveOperatorSession } from "../auth/sessionUtils";
import { isManagerRole } from "../auth/rolePermissions";
import { CHAT_UPLOAD_TTL_MS } from "../chat/nativeContracts";
import { chatFileName, validateChatMedia } from "../chat/nativeMedia";
import { unitScheduleDay } from "../operations/courierScheduleRules";
import { REASON_ATTACHMENT_LIMIT, reasonMediaKind } from "../operations/reasonMediaContracts";
import { staffAssignmentRef } from "../operations/staffScheduleRules";
import { requireStaffAssignment } from "../operations/staffSchedules";
import { createAgendaTask } from "./operational";

const scope = { credential: v.string(), unit: v.string() };
const operation = { ...scope, operationId: v.string(), slot: staffAssignmentRef };
const deny = () => new ConvexError("staff_agenda_forbidden");
const invalid = () => new ConvexError("staff_agenda_invalid");
const invalidMedia = () => new ConvexError("staff_agenda_invalid_media");
const validOperation = (value: string) => /^[a-f0-9]{64}$/.test(value);
const signature = (slot: typeof staffAssignmentRef.type) =>
  JSON.stringify([slot.id, slot.date, slot.shift, slot.source, slot.function ?? null, slot.startAt, slot.endAt]);
const startTime = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Manaus", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export const prepareUpload = mutation({
  args: {
    ...operation, kind: reasonMediaKind, fileName: v.string(), contentType: v.string(),
    size: v.number(), sha256: v.string(), durationMs: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, args.unit);
    if (!validOperation(args.operationId) || !/^[A-Za-z0-9+/]{43}=$/.test(args.sha256)) throw invalidMedia();
    await requireStaffAssignment(ctx, args.unit, args.slot);
    const contentType = validateChatMedia(args.kind, args.contentType, args.size, args.durationMs);
    const uploadId = await ctx.db.insert("agendaScheduleUploads", {
      unit: args.unit, uploaderId: actor._id, operationId: args.operationId, slot: args.slot, kind: args.kind,
      fileName: chatFileName(args.fileName), contentType, size: args.size, sha256: args.sha256,
      expiresAt: Date.now() + CHAT_UPLOAD_TTL_MS,
    });
    return { uploadId, url: await ctx.storage.generateUploadUrl() };
  },
});

export const send = mutation({
  args: {
    ...operation,
    kind: v.union(v.literal("task"), v.literal("guidance"), v.literal("correction")),
    text: v.string(), time: v.optional(v.string()),
    priority: v.union(v.literal("info"), v.literal("attention"), v.literal("critical")),
    attachments: v.array(v.object({ uploadId: v.id("agendaScheduleUploads"), storageId: v.id("_storage") })),
  },
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, args.unit);
    const text = args.text.trim();
    if (!validOperation(args.operationId) || text.length > (args.kind === "task" ? 300 : 2000) ||
      (!text && !args.attachments.length) || (args.kind === "task" && args.attachments.length)) throw invalid();
    if (args.attachments.length > REASON_ATTACHMENT_LIMIT ||
      new Set(args.attachments.map(row => row.uploadId)).size !== args.attachments.length ||
      new Set(args.attachments.map(row => row.storageId)).size !== args.attachments.length) throw invalidMedia();
    const prior = await ctx.db.query("agendaOperations").withIndex("by_actor_operation", q =>
      q.eq("actorId", actor._id).eq("operationId", args.operationId)).unique();
    if (!prior) await requireStaffAssignment(ctx, args.unit, args.slot);
    for (const item of args.attachments) {
      const file = await ctx.db.get(item.uploadId);
      if (!file || file.uploaderId !== actor._id || file.unit !== args.unit || file.operationId !== args.operationId ||
        signature(file.slot) !== signature(args.slot)) throw invalidMedia();
      if (prior && file.taskId === prior.taskId && file.storageId === item.storageId) continue;
      if (file.taskId || file.expiresAt <= Date.now()) throw invalidMedia();
      const metadata = await ctx.db.system.get("_storage", item.storageId);
      const used = await ctx.db.query("agendaScheduleUploads").withIndex("by_storage", q => q.eq("storageId", item.storageId)).first();
      if (!metadata || metadata._creationTime < file._creationTime || metadata.size !== file.size ||
        (metadata.contentType && metadata.contentType !== file.contentType) || metadata.sha256 !== file.sha256 || used)
        throw invalidMedia();
    }
    const isTask = args.kind === "task";
    const today = unitScheduleDay(Date.now());
    const title = isTask ? text : args.kind === "correction" ? "Correção da rotina" : "Orientação da rotina";
    const id = await createAgendaTask(ctx, {
      credential: args.credential, unit: args.unit, operationId: args.operationId,
      titulo: title, prioridade: args.priority, responsavelId: args.slot.id,
      dataReferencia: isTask ? args.slot.date : today,
      horario: isTask ? (args.time ?? startTime.format(args.slot.startAt)) : "",
    }, {
      kind: "staff_schedule_" + args.kind, schedule: args.slot, description: isTask ? "" : text,
      id: JSON.stringify(args.attachments.map(({ uploadId, storageId }) => [uploadId, storageId])),
    });
    for (const item of args.attachments)
      await ctx.db.patch(item.uploadId, { taskId: id, storageId: item.storageId });
    return id;
  },
});

export const details = query({
  args: { ...scope, taskId: v.id("tarefasAgenda") },
  handler: async (ctx, args) => {
    const session = await resolveOperatorSession(ctx, args.credential);
    if (!session || !args.unit || args.unit === "*" ||
      (!session.units.includes(args.unit) && !session.units.includes("*"))) throw deny();
    const task = await ctx.db.get(args.taskId);
    if (!task || task.unit !== args.unit || (!isManagerRole(session.operator.role) &&
      task.operadorResponsavelId !== session.operator._id && task.criadoPorOperadorId !== session.operator._id)) throw deny();
    if (!task.scheduleContext) return null;
    const uploads = await ctx.db.query("agendaScheduleUploads").withIndex("by_task", q => q.eq("taskId", task._id)).collect();
    const attachments = await Promise.all(uploads.map(async file => ({
      id: file._id, kind: file.kind, name: file.fileName,
      url: file.storageId ? await ctx.storage.getUrl(file.storageId) : null,
    })));
    return { slot: task.scheduleContext, message: task.descricao ?? "", attachments };
  },
});
