import { formatItemQuantity } from "@/pages/catalog/_components/catalogQuantityPresentation";
import { useRef, useState } from "react";
import { useQuery } from "convex/react";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { Button } from "@/components/ui/button";
import { hasOperationalRole } from "@/convex/auth/rolePermissions";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { OperationalReasonField } from "../dashboard/_components/OperationalReasonField";
import { catalogContactFieldClassName as field } from "../catalog/_components/CatalogContactFields";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { operationalSaveErrorMessage } from "../catalog/_components/operationalFeedback";
import {
  CorrectionRecipient,
  correctionRecipientKey,
  selectedCorrectionRecipient,
} from "./CorrectionRecipient";
import { useReasonMedia } from "./useReasonMedia";
import { ReasonMediaComposer } from "./ReasonMedia";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import {
  correctionTaskRefs,
  type CorrectionTaskScope,
} from "./correctionTaskReferences";

export function OrderCorrectionRequest({
  scope,
  order,
  onClose,
}: {
  scope: CorrectionTaskScope;
  order: BasketOrder;
  onClose: () => void;
}) {
  const data = useQuery(correctionTaskRefs.context, { ...scope, order }),
    feedback = useCatalogOperationFeedback(),
    http = useClientRequests();
  const [itemKey, setItem] = useState(""),
    [recipientKey, setRecipient] = useState(""),
    [reason, setReason] = useState(""),
    [destination, setDestination] = useState<"sender" | "table">("sender"),
    [attempted, setAttempted] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const item =
    data?.items.find((i) => i.key === itemKey) ??
    (data?.items.length === 1 ? data.items[0] : undefined);
  const recipient = selectedCorrectionRecipient(
    item?.recipientOptions,
    recipientKey,
  );
  const canDeliver =
    !!data?.table &&
    !!recipient &&
    hasOperationalRole(
      recipient.role,
      ["gerente", "atendente", "caixa"],
      scope.unit,
    );
  const effectiveDestination = canDeliver ? destination : "sender";
  const media = useReasonMedia(
    { ...scope, order, mode: "atendimento", purpose: "correction_task" },
    {
      customer: data?.customer ?? "Cliente",
      number: data?.number ?? "pedido",
      purpose: "correction_task",
    },
  );
  const flight = useRef(false),
    intent = useRef<{ key: string; id: string } | null>(null);
  async function submit() {
    if (flight.current) return;
    setAttempted(true);
    if (!item || !recipient || !media.validReason(reason) || media.recording)
      return;
    const payload = {
      ...scope,
      order,
      itemKey: item.key,
      recipientId: recipient.id,
      destination: effectiveDestination,
      reason: reason.trim(),
      expectedFingerprint: item.fingerprint,
    };
    const key = JSON.stringify([payload, media.drafts.map((d) => d.key)]);
    if (intent.current?.key !== key)
      intent.current = { key, id: clientRequestId() };
    flight.current = true;
    setBusy(true);
    setError("");
    try {
      const attachmentIds = await media.upload();
      await http.mutation(correctionTaskRefs.report, {
        ...payload,
        ...(attachmentIds.length ? { attachmentIds } : {}),
        operationId: intent.current.id,
      });
      media.committed();
      intent.current = null;
      feedback.show({
        kind: "success",
        message: `Correção encaminhada a ${recipient.name}.`,
      });
      onClose();
    } catch (e) {
      setError(operationalSaveErrorMessage(e));
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  return (
    <OperationalDialog
      open
      title="Pedir correção"
      onClose={onClose}
      busy={busy}
      footer={
        <Button
          type="button"
          className="min-h-12 w-full font-bold"
          disabled={busy || media.recording || !data}
          onClick={() => void submit()}
        >
          {busy ? "Enviando..." : "Enviar correção"}
        </Button>
      }
    >
      {feedback.node}
      {!data ? (
        <p role="status">Carregando...</p>
      ) : (
        <>
          <p className="font-bold">
            {data.customer} <span className="text-sm">{data.number}</span>
          </p>
          {data.items.length > 1 ? (
            <label className="block space-y-1">
              <span>Item</span>
              <select
                className={field}
                value={item?.key ?? ""}
                onChange={(e) => {
                  setItem(e.target.value);
                  setRecipient("");
                }}
              >
                <option value="" disabled>
                  Escolher item
                </option>
                {data.items.map((i) => (
                  <option key={i.key} value={i.key}>
                    {formatItemQuantity(i.quantity)} {i.name}
                  </option>
                ))}
              </select>
            </label>
          ) : item ? (
            <p className="font-semibold">
              {formatItemQuantity(item.quantity)} {item.name}
            </p>
          ) : (
            <p>Nenhum item elegível para correção.</p>
          )}
          {item && (
            <CorrectionRecipient
              options={item.recipientOptions}
              value={
                recipient ? correctionRecipientKey(recipient) : recipientKey
              }
              actorId={data.actorId}
              onChange={setRecipient}
              disabled={busy}
              invalid={attempted}
            />
          )}
          <OperationalReasonField
            value={reason}
            onChange={setReason}
            multiline
            disabled={busy}
            quickReasons={
              item?.station === "separacao" ? "atendimento" : "preparo"
            }
            validationError={
              attempted && !media.validReason(reason)
                ? "Escreva ou assinale o motivo, ou anexe um áudio."
                : undefined
            }
          >
            <ReasonMediaComposer
              files={media.drafts}
              onChange={media.changeDrafts}
              onRecordingChange={media.setRecording}
              disabled={busy}
            />
          </OperationalReasonField>
          <label className="block space-y-1">
            <span>Após corrigir</span>
            <select
              className={field}
              value={effectiveDestination}
              disabled={busy}
              onChange={(e) =>
                setDestination(e.target.value as "sender" | "table")
              }
            >
              <option value="sender">Devolver a quem enviou</option>
              {canDeliver && (
                <option value="table">Entregar na mesa {data.table}</option>
              )}
            </select>
          </label>
          {attempted && !item && (
            <p role="alert">Escolha o item que precisa de correção.</p>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
    </OperationalDialog>
  );
}
