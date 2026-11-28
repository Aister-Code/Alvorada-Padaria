import { useRef, useState } from "react";
import { ConvexError } from "convex/values";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { sectorReturnTargetNames } from "@/convex/operations/returnsContracts";
import { Button } from "@/components/ui/button";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { useClientRequests, clientRequestId } from "../clientes/clientRequests";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { OperationalReasonField } from "../dashboard/_components/OperationalReasonField";
import { useOrderCardControls } from "../catalog/_components/OrderSummaryCard";
import { catalogContactFieldClassName } from "../catalog/_components/CatalogContactFields";
import { DeliveryActionButton } from "./DeliveryActionButton";
import { DepartureCheckRow } from "./DepartureCheckRow";
import {
  CorrectionRecipient,
  selectedCorrectionRecipient,
} from "./CorrectionRecipient";
import { ReasonMediaComposer, ReasonMediaList } from "./ReasonMedia";
import { useReasonMedia } from "./useReasonMedia";

/** One audited receipt sequence for cards, details and financial consumers. */
export function DispatchReceiptControl({
  scope,
  order,
  data,
  disabled,
  checklist = false,
  checklistLabel = "Recebi o pedido",
  singleStep = false,
  onBusyChange,
  onFeedback,
}: {
  scope: { credential: string; unit: string; mode: "delivery" | "atendimento" };
  order: BasketOrder;
  data: FunctionReturnType<typeof api.operations.dispatch.detail>;
  disabled?: boolean;
  checklist?: boolean;
  checklistLabel?: string;
  singleStep?: boolean;
  onBusyChange?: (busy: boolean) => void;
  onFeedback?: ReturnType<typeof useCatalogOperationFeedback>["show"];
}) {
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback(),
    card = useOrderCardControls();
  const announceTransfer = useOrderTransferNotice();
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false);
  const [note, setNote] = useState(""),
    [item, setItem] = useState(""),
    [recipientKey, setRecipientKey] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [checkedAfterSave, setCheckedAfterSave] = useState("");
  const locked = useRef(false),
    pending = useRef<{ key: string; id: string } | null>(null);
  const review = useRef<typeof data.refusalReview>(null);
  const media = useReasonMedia(
    open
      ? { ...scope, mode: "delivery", order, purpose: "dispatch_issue" }
      : null,
    { number: data.number, customer: data.customer, purpose: "dispatch_issue" },
  );
  const selected = review.current?.items.find((value) => value.key === item);
  const recipient = selectedCorrectionRecipient(
    selected?.recipientOptions,
    recipientKey,
  );
  const target = recipient?.target,
    station = recipient?.station,
    requiresReturn = recipient?.requiresReturn ?? false;
  const checked =
    !!data.handoff.checked ||
    (!!checkedAfterSave && checkedAfterSave === data.handoff.fingerprint);
  const invalidTarget = !recipient;
  async function save(action: "check" | "receive" | "checkAndReceive" | "refuse") {
    if (locked.current || disabled || !data.dispatch) return;
    if (
      action === "refuse" &&
      (!media.validReason(note) ||
        media.recording ||
        !selected ||
        invalidTarget ||
        !review.current)
    ) {
      setAttempted(true);
      return;
    }
    locked.current = true;
    setBusy(true);
    onBusyChange?.(true);
    feedback.clear();
    const args = {
      ...scope,
      mode: "delivery" as const,
      order,
      expectedVersion: data.dispatch.version,
      expectedFingerprint: data.handoff.fingerprint,
    };
    try {
      if (action === "refuse") {
        const key = JSON.stringify([
          args,
          review.current,
          item,
          target,
          station,
          requiresReturn,
          recipient,
          note,
          media.drafts.map((f) => f.key),
        ]);
        if (pending.current?.key !== key)
          pending.current = { key, id: clientRequestId() };
        const ids = await media.upload();
        await http.mutation(api.operations.dispatch.refuseReceipt, {
          ...args,
          operationId: pending.current.id,
          conferenceVersion: review.current!.version,
          reviewFingerprint: review.current!.fingerprint,
          itemKey: item,
          target: target!,
          recipientId: recipient!.id,
          routingVersion: 1,
          ...(station ? { station } : {}),
          requiresReturn,
          note: note.trim(),
          ...(ids.length ? { attachmentIds: ids } : {}),
        });
        media.committed();
        setOpen(false);
        setNote("");
        pending.current = null;
        card?.returnToSummary();
      } else {
        await http.mutation(
          action === "check"
            ? api.operations.dispatch.checkReceipt
            : action === "checkAndReceive"
            ? api.operations.dispatch.checkAndConfirmReceipt
            : api.operations.dispatch.confirmReceipt,
          args,
        );
        if (action === "check") setCheckedAfterSave(args.expectedFingerprint);
      }
      if (action === "refuse" && announceTransfer) {
        announceTransfer({ title: "Encaminhado para correção", protocol: data.number });
      } else (onFeedback ?? feedback.show)({
        kind: "success",
        message:
          action === "check"
            ? "Conferido."
            : action === "receive" || action === "checkAndReceive"
              ? "Recebido."
              : "Não recebimento registrado. Encaminhado para correção.",
      });
    } catch (reason) {
      const conflict =
        reason instanceof ConvexError &&
        [
          "dispatch_conflict",
          "conference_conflict",
          "conference_review_required",
        ].includes(String(reason.data));
      if (conflict) pending.current = null;
      feedback.show({
        kind: "error",
        message: conflict
          ? "Pedido alterado. Revise antes de confirmar."
          : reason instanceof ConvexError &&
              [
                "correction_recipient_required",
                "correction_recipient_unavailable",
              ].includes(String(reason.data))
            ? "Destinatário alterado ou indisponível. Feche e revise a correção."
            : "Não foi possível salvar. Tente novamente.",
      });
    } finally {
      locked.current = false;
      setBusy(false);
      onBusyChange?.(false);
    }
  }
  if (data.handoff.refused)
    return (
      <div className="space-y-2">
        {checklist && <DepartureCheckRow label={checklistLabel} status="A corrigir" />}
        <p
          role="status"
          className="font-semibold text-red-700 dark:text-red-300"
        >
          A corrigir
        </p>
        {data.handoff.refused.reason && <p>{data.handoff.refused.reason}</p>}
        {data.handoff.refused.target && (
          <p>{sectorReturnTargetNames[data.handoff.refused.target]}</p>
        )}
        <ReasonMediaList
          compact
          ids={data.handoff.refused.attachmentIds}
          scope={{
            ...scope,
            mode: "delivery",
            order,
            purpose: "dispatch_issue",
          }}
        />
      </div>
    );
  if (checklist && singleStep) {
    return (
      <>
        <DepartureCheckRow
          label={checklistLabel}
          status={busy ? "Registrando…" : undefined}
          compactStatus
          onCheck={disabled || busy ? undefined : () => void save("checkAndReceive")}
        />
        {feedback.node}
      </>
    );
  }
  const confirmProps = {
    disabled: disabled || busy,
    "aria-busy": busy,
    onClick: () => void save("check"),
  };
  const confirmLabel = busy ? "Confirmando…" : "Confirmar conferência";
  return (
    <div className="min-w-0 space-y-2">
      {!checked ? (
        <>
          {checklist && <DepartureCheckRow label={checklistLabel} status="Conferência pendente" />}
          {checklist && card?.deliveryStageSummary ? (
            <Button type="button" variant="orderOutline" data-delivery-stage-confirm {...confirmProps}>{confirmLabel}</Button>
          ) : <DeliveryActionButton tone="conference" {...confirmProps}>{confirmLabel}</DeliveryActionButton>}
        </>
      ) : (
        <>
          {!checklist && <p className="text-sm font-semibold">Conferido</p>}
          <div className={checklist ? "space-y-1" : "grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2"}>
            {checklist ? (
              <DepartureCheckRow
                label={checklistLabel}
                status={busy ? "Confirmando…" : disabled ? "Aguardando liberação" : "Toque após receber"}
                onCheck={disabled || busy ? undefined : () => void save("receive")}
              />
            ) : (
              <DeliveryActionButton
                tone="receive"
                disabled={disabled || busy}
                aria-busy={busy}
                onClick={() => void save("receive")}
              >
                {busy ? "Confirmando…" : "Confirmar recebimento"}
              </DeliveryActionButton>
            )}
            <Button
              variant={checklist ? "ghost" : "contextual"}
              className={checklist ? "min-h-11 px-2" : "h-auto min-h-[52px] whitespace-normal rounded-xl font-bold"}
              disabled={disabled || busy}
              onClick={() => {
                review.current = data.refusalReview;
                setItem(
                  data.refusalReview?.items.length === 1
                    ? data.refusalReview.items[0].key
                    : "",
                );
                setRecipientKey("");
                setAttempted(false);
                setOpen(true);
              }}
            >
              Não recebido
            </Button>
          </div>
        </>
      )}
      {feedback.node}
      <OperationalDialog
        compact
        title="Enviar para correção"
        open={open}
        busy={busy}
        onClose={() => {
          if (!busy) {
            media.reset();
            setOpen(false);
          }
        }}
        footer={
          <Button
            className="min-h-[52px] w-full rounded-xl font-bold"
            disabled={
              busy ||
              media.recording ||
              (!media.validReason(note) && !media.drafts.length)
            }
            onClick={() => void save("refuse")}
          >
            {busy ? "Enviando…" : "Enviar"}
          </Button>
        }
      >
        <div className="space-y-3">
          {review.current && review.current.items.length > 1 && (
            <label className="block space-y-2 font-semibold">
              Item com problema
              <select
                aria-label="Item com problema"
                className={catalogContactFieldClassName + " w-full"}
                disabled={busy}
                value={item}
                onChange={(event) => {
                  setItem(event.target.value);
                  setRecipientKey("");
                }}
              >
                <option value="" disabled>
                  Selecionar item
                </option>
                {review.current.items.map((value) => (
                  <option key={value.key} value={value.key}>
                    {value.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {selected && (
            <CorrectionRecipient
              options={selected.recipientOptions}
              value={recipientKey}
              onChange={setRecipientKey}
              disabled={busy}
              invalid={attempted}
            />
          )}
          <OperationalReasonField
            quiet
            label="Problema"
            quickReasons={
              target === "cozinha"
                ? "preparo"
                : target === "atendimento"
                  ? "atendimento"
                  : "separacao"
            }
            multiline
            audioReason
            value={note}
            onChange={setNote}
            disabled={busy}
            validationError={
              attempted && !media.validReason(note)
                ? "Descreva o motivo por texto ou grave um áudio."
                : undefined
            }
          >
            <ReasonMediaComposer
              compact
              files={media.drafts}
              onChange={media.changeDrafts}
              onRecordingChange={media.setRecording}
              disabled={busy}
            />
          </OperationalReasonField>
          {!selected && review.current?.items.length === 0 && (
            <p role="alert">Pedido alterado. Revise antes de confirmar.</p>
          )}
        </div>
      </OperationalDialog>
    </div>
  );
}
import { useOrderTransferNotice } from "./OrderQueueTransition";
