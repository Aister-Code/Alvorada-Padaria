import { makeFunctionReference } from "convex/server";
import type { Id } from "@/convex/_generated/dataModel";
import type { ReasonMediaScope } from "@/convex/operations/reasonMediaContracts";
import { chatMediaEndpoint, chatFileKind } from "../chat/api";

export type ReasonAttachmentId = Id<"operationalReasonAttachments">;
export type ReasonAttachment = {
  attachmentId: ReasonAttachmentId;
  kind: "image" | "audio" | "video";
  fileName: string;
  contentType: string;
  size: number;
  durationMs?: number;
};
export type ReasonDraft = { key: string; file: File; durationMs?: number };
export type { ReasonMediaScope };
export const reasonPrepareUpload = makeFunctionReference<
  "mutation",
  {
    scope: ReasonMediaScope;
    kind: "image" | "audio" | "video";
    fileName: string;
    contentType: string;
    size: number;
  },
  { attachmentId: ReasonAttachmentId; expiresAt: number }
>("operations/reasonMedia:prepareUpload");
export const reasonCancelUpload = makeFunctionReference<
  "mutation",
  { scope: ReasonMediaScope; attachmentId: ReasonAttachmentId },
  null
>("operations/reasonMedia:cancelUpload");
export function reasonFileKind(file: File) {
  const kind = chatFileKind(file);
  if (kind === "document")
    throw new Error("Use uma foto, áudio ou vídeo para o motivo.");
  return kind;
}
export function reasonMediaEndpoint() {
  const url = new URL(chatMediaEndpoint());
  url.pathname =
    url.pathname === "/__chat_media"
      ? "/__reason_media"
      : "/operations/reason-media";
  return url.toString();
}
export async function uploadReasonMedia(
  scope: ReasonMediaScope,
  attachmentId: ReasonAttachmentId,
  draft: ReasonDraft,
  operationId: string,
  signal?: AbortSignal,
) {
  const metadata = new TextEncoder().encode(
    JSON.stringify({
      scope,
      attachmentId,
      operationId,
      contentType: draft.file.type,
      // The shared server contract accepts duration metadata only for audio.
      ...(reasonFileKind(draft.file) !== "audio" ||
      draft.durationMs === undefined
        ? {}
        : { durationMs: draft.durationMs }),
    }),
  );
  const length = new ArrayBuffer(4);
  new DataView(length).setUint32(0, metadata.byteLength, false);
  const response = await fetch(reasonMediaEndpoint(), {
    method: "POST",
    headers: { "Content-Type": "application/x-alvorada-chat-upload" },
    body: new Blob([length, metadata, draft.file]),
    signal,
    credentials: "omit",
    cache: "no-store",
  });
  if (!response.ok)
    throw new Error(
      "Não foi possível anexar o arquivo. Confira a conexão e tente novamente.",
    );
  return response.json() as Promise<ReasonAttachment>;
}
export async function fetchReasonMedia(
  scope: ReasonMediaScope,
  attachmentId: ReasonAttachmentId,
  signal: AbortSignal,
) {
  const response = await fetch(reasonMediaEndpoint(), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ scope, attachmentId }),
    signal,
    credentials: "omit",
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Arquivo indisponível para este acesso.");
  const blob = await response.blob();
  const disposition = response.headers.get("Content-Disposition") ?? "";
  let name = "Anexo";
  try {
    name = decodeURIComponent(
      disposition.split("filename*=UTF-8''")[1] || "Anexo",
    );
  } catch {
    /* Keep the safe fallback. */
  }
  return new File([blob], name, { type: blob.type });
}
