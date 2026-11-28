import { v, type Infer } from "convex/values";
import { basketOrder } from "./basketContracts";
import { sectorReturnMode, sectorReturnOrderRef } from "./returnsContracts";

export const REASON_ATTACHMENT_LIMIT = 5;
export const reasonMediaPurpose = v.union(
  v.literal("return"),
  v.literal("report"),
  v.literal("dispatch_issue"),
  v.literal("dispatch_solution"),
  v.literal("correction_task"),
  v.literal("received_problem"),
);
export type ReasonMediaPurpose = Infer<typeof reasonMediaPurpose>;
export function isDispatchReason(purpose: ReasonMediaPurpose) {
  return purpose === "dispatch_issue" || purpose === "dispatch_solution";
}
/** Text remains optional when verified audio supplies the required reason. */
export function hasOperationalReason(text: string, hasAudio: boolean) {
  const length = text.trim().length;
  return length <= 500 && (length >= 3 || hasAudio);
}
/** Presentation only: keep the original text empty for audio-only reasons. */
export function operationalReasonLabel(text: string) {
  return text.trim() || "Motivo em áudio";
}
export const reasonMediaScope = v.object({
  credential: v.string(),
  unit: v.string(),
  order: sectorReturnOrderRef,
  mode: sectorReturnMode,
  purpose: reasonMediaPurpose,
  readyDeliveryReport: v.optional(v.literal(true)),
});
export type ReasonMediaScope = Infer<typeof reasonMediaScope>;
export const reasonMediaKind = v.union(
  v.literal("image"),
  v.literal("audio"),
  v.literal("video"),
);
export const reasonAttachmentIds = v.optional(
  v.array(v.id("operationalReasonAttachments")),
);
export const reasonAttachmentFields = {
  unit: v.string(),
  order: basketOrder,
  orderKey: v.string(),
  uploaderId: v.id("operators"),
  purpose: reasonMediaPurpose,
  mode: sectorReturnMode,
  kind: reasonMediaKind,
  fileName: v.string(),
  contentType: v.string(),
  expectedSize: v.number(),
  size: v.optional(v.number()),
  durationMs: v.optional(v.number()),
  storageId: v.optional(v.id("_storage")),
  contentHash: v.optional(v.string()),
  uploadOperationId: v.optional(v.string()),
  state: v.union(
    v.literal("reserved"),
    v.literal("ready"),
    v.literal("attached"),
    v.literal("cancelled"),
    v.literal("expired"),
  ),
  createdAt: v.number(),
  expiresAt: v.number(),
};
