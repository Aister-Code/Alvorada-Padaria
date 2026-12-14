import { useCallback, useEffect, useRef, useState } from "react";
import { hasOperationalReason } from "@/convex/operations/reasonMediaContracts";
import { useClientRequests, clientRequestId } from "../clientes/clientRequests";
import { nameReasonMedia, type ReasonMediaIdentity } from "./reasonMediaNaming";
import {
  reasonCancelUpload,
  reasonPrepareUpload,
  reasonFileKind,
  uploadReasonMedia,
  type ReasonDraft,
  type ReasonMediaScope,
  type ReasonAttachmentId,
} from "./reasonMediaApi";

export function useReasonMedia(
  scope: ReasonMediaScope | null,
  identity?: ReasonMediaIdentity,
) {
  const http = useClientRequests();
  const [drafts, setDrafts] = useState<ReasonDraft[]>([]);
  const [recording, setRecording] = useState(false);
  const pending = useRef(
    new Map<
      string,
      {
        id: ReasonAttachmentId;
        uploaded: boolean;
        operationId: string;
        scope: ReasonMediaScope;
      }
    >(),
  );
  const abort = useRef<AbortController | null>(null);
  const httpRef = useRef(http);
  httpRef.current = http;
  const discard = useCallback(() => {
    abort.current?.abort();
    for (const upload of pending.current.values())
      void httpRef.current
        .mutation(reasonCancelUpload, {
          scope: upload.scope,
          attachmentId: upload.id,
        })
        .catch(() => undefined);
    pending.current.clear();
  }, []);
  const reset = useCallback(() => {
    discard();
    setDrafts([]);
    setRecording(false);
  }, [discard]);
  const scopeKey = JSON.stringify(scope);
  useEffect(() => {
    setDrafts([]);
    setRecording(false);
    return () => discard();
  }, [discard, scopeKey]);
  async function upload() {
    if (!drafts.length) return [];
    if (!scope || recording)
      throw new Error("Conclua a gravação antes de confirmar.");
    abort.current = new AbortController();
    const ids: ReasonAttachmentId[] = [];
    for (const draft of drafts) {
      let reservation = pending.current.get(draft.key);
      if (!reservation) {
        const prepared = await http.mutation(reasonPrepareUpload, {
          scope,
          kind: reasonFileKind(draft.file),
          fileName: draft.file.name,
          contentType: draft.file.type,
          size: draft.file.size,
        });
        reservation = {
          id: prepared.attachmentId,
          uploaded: false,
          operationId: clientRequestId(),
          scope,
        };
        pending.current.set(draft.key, reservation);
      }
      if (!reservation.uploaded) {
        await uploadReasonMedia(
          scope,
          reservation.id,
          draft,
          reservation.operationId,
          abort.current.signal,
        );
        reservation.uploaded = true;
      }
      ids.push(reservation.id);
    }
    return ids;
  }
  function committed() {
    pending.current.clear();
    setDrafts([]);
  }
  function changeDrafts(next: ReasonDraft[]) {
    for (const [key, upload] of pending.current)
      if (!next.some((draft) => draft.key === key)) {
        pending.current.delete(key);
        void http
          .mutation(reasonCancelUpload, {
            scope: upload.scope,
            attachmentId: upload.id,
          })
          .catch(() => undefined);
      }
    setDrafts(
      next.map((draft) =>
        identity && !drafts.some((current) => current.key === draft.key)
          ? { ...draft, file: nameReasonMedia(draft.file, identity, draft.key) }
          : draft,
      ),
    );
  }
  function validReason(text: string) {
    return (
      !recording &&
      hasOperationalReason(
        text,
        drafts.some((draft) => {
          try {
            return reasonFileKind(draft.file) === "audio";
          } catch {
            return false;
          }
        }),
      )
    );
  }
  return {
    validReason,
    drafts,
    changeDrafts,
    recording,
    setRecording,
    upload,
    committed,
    reset,
  };
}
