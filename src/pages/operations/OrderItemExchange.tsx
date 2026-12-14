import { formatItemQuantity } from "@/pages/catalog/_components/catalogQuantityPresentation";
import { useRef, useState } from "react";
import { useQuery } from "convex/react";
import { Button } from "@/components/ui/button";
import { OperationalQuantityField } from "../catalog/_components/OperationalQuantityField";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { BagInput } from "@/convex/catalog/bagContracts";
import { formatPaymentCents as money } from "@/convex/operations/financeContracts";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { OperationalProductPicker } from "../catalog/_components/OperationalProductPicker";
import { OperationalCatalogLayer } from "../catalog/_components/OperationalCatalogLayer";
import { OperationalReasonField } from "../dashboard/_components/OperationalReasonField";
import { catalogContactFieldClassName as field } from "../catalog/_components/CatalogContactFields";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { operationalSaveErrorMessage } from "../catalog/_components/operationalFeedback";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import { useReasonMedia } from "./useReasonMedia";
import { ReasonMediaComposer } from "./ReasonMedia";
import {
  exchangeContextRef,
  exchangePreviewRef,
  exchangeRef,
  type CorrectionTaskScope,
} from "./correctionTaskReferences";

export function OrderItemExchange({
  scope,
  order,
  onClose,
}: {
  scope: CorrectionTaskScope;
  order: BasketOrder;
  onClose: () => void;
}) {
  const scopeArgs = {
    ...scope,
    unit: "matriz" as const,
    mode: "atendimento" as const,
    order,
  };
  const data = useQuery(
      exchangeContextRef,
      scope.unit === "matriz" ? scopeArgs : "skip",
    ),
    http = useClientRequests(),
    feedback = useCatalogOperationFeedback();
  const [key, setKey] = useState(""),
    [quantity, setQuantity] = useState(1),
    [replacement, setReplacement] = useState<BagInput | null>(null),
    [picking, setPicking] = useState(false),
    [reason, setReason] = useState("Troca solicitada pelo cliente"),
    [other, setOther] = useState(false),
    [busy, setBusy] = useState(false),
    [attempted, setAttempted] = useState(false),
    [error, setError] = useState("");
  const [recipientId, setRecipientId] = useState(""),
    [destination, setDestination] = useState<"sender" | "table">("sender");
  const item =
    data?.items.find((i) => i.key === key) ??
    (data?.items.length === 1 ? data.items[0] : undefined);
  const selectedRecipient = recipientId || data?.actorId;
  const own = selectedRecipient === data?.actorId;
  const selection =
    item && replacement
      ? {
          ...scopeArgs,
          itemKey: item.key,
          replacement: { ...replacement, quantity },
          quantity,
        }
      : null;
  const preview = useQuery(exchangePreviewRef, selection ?? "skip");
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
  async function submit(deliver: boolean) {
    if (flight.current) return;
    setAttempted(true);
    if (!selection || !preview || !media.validReason(reason) || media.recording)
      return;
    const payload = {
      ...selection,
      expectedFingerprint: preview.fingerprint,
      reason: reason.trim(),
      deliver,
      recipientId: selectedRecipient as NonNullable<typeof data>["actorId"],
      ...(!own ? { destination } : {}),
    };
    const signature = JSON.stringify([payload, media.drafts.map((d) => d.key)]);
    if (intent.current?.key !== signature)
      intent.current = { key: signature, id: clientRequestId() };
    flight.current = true;
    setBusy(true);
    setError("");
    try {
      const attachmentIds = await media.upload();
      await http.mutation(exchangeRef, {
        ...payload,
        ...(attachmentIds.length ? { attachmentIds } : {}),
        operationId: intent.current.id,
      });
      media.committed();
      intent.current = null;
      feedback.show({
        kind: "success",
        message: !own
          ? "Troca encaminhada para correção."
          : deliver
            ? "Troca concluída e entregue. Valores atualizados."
            : "Troca salva. Falta entregar na mesa.",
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
    <>
      <OperationalDialog
        open={!picking}
        title="Trocar item"
        onClose={onClose}
        busy={busy}
        footer={
          <div className="space-y-1">
            <Button
              type="button"
              className="min-h-12 w-full font-bold"
              disabled={busy || media.recording || !preview}
              onClick={() => void submit(own)}
            >
              {busy
                ? "Salvando..."
                : own
                  ? "Concluir e entregar"
                  : "Enviar correção"}
            </Button>
            {own && (
              <Button
                type="button"
                variant="ghost"
                className="min-h-11 w-full whitespace-normal"
                disabled={busy || media.recording || !preview}
                onClick={() => void submit(false)}
              >
                Salvar para entregar depois
              </Button>
            )}
          </div>
        }
      >
        {feedback.node}
        {!data ? (
          <p role="status">Carregando...</p>
        ) : !data.eligible ? (
          <p>Esta alteração exige o fluxo autorizado de edição do pedido.</p>
        ) : (
          <>
            <div>
              <p className="font-bold">
                {data.customer} <span className="text-sm">{data.number}</span>
              </p>
              <p className="text-sm text-muted-foreground">Mesa {data.table}</p>
            </div>
            {data.items.length > 1 ? (
              <label className="block space-y-1">
                <span>Trocar</span>
                <select
                  className={field}
                  value={item?.key ?? ""}
                  onChange={(e) => {
                    setKey(e.target.value);
                    setReplacement(null);
                    setQuantity(1);
                  }}
                >
                  <option value="" disabled>
                    Escolher item
                  </option>
                  {data.items.map((i) => (
                    <option key={i.key} value={i.key}>
                      {formatItemQuantity(i.quantity, i.saleUnit)} {i.name} ·{" "}
                      {money(i.unitCents)}
                    </option>
                  ))}
                </select>
              </label>
            ) : item ? (
              <p className="font-semibold">
                {item.name} · {money(item.unitCents)}
              </p>
            ) : (
              <p>Nenhum item elegível para troca simples.</p>
            )}
            {item && item.quantity > 1 && (
              <OperationalQuantityField
                label="Quantidade a trocar"
                ariaLabel="Quantidade a trocar"
                value={String(quantity)}
                onChange={(value) => {
                  setQuantity(
                    Math.max(
                      1,
                      Math.min(item.quantity, Math.floor(Number(value) || 1)),
                    ),
                  );
                  setReplacement(null);
                }}
              />
            )}
            <Button
              type="button"
              variant="contextual"
              className="min-h-12 w-full justify-between whitespace-normal text-left"
              disabled={!item || busy}
              onClick={() => setPicking(true)}
            >
              {replacement
                ? `Por ${preview?.itemName ?? "item selecionado"}`
                : "Escolher novo item"}
            </Button>
            {item && (
              <label className="block space-y-1">
                <span>Para</span>
                <select
                  className={field}
                  value={selectedRecipient}
                  onChange={(e) => setRecipientId(e.target.value)}
                  disabled={busy}
                >
                  {item.recipients.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.id === data.actorId
                        ? `Eu · ${person.name}`
                        : person.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {!own && (
              <label className="block space-y-1">
                <span>Após corrigir</span>
                <select
                  className={field}
                  value={destination}
                  onChange={(e) =>
                    setDestination(e.target.value as "sender" | "table")
                  }
                >
                  <option value="sender">Devolver a quem enviou</option>
                  <option value="table">Entregar na mesa {data.table}</option>
                </select>
              </label>
            )}
            <label className="block space-y-1">
              <span>Motivo</span>
              <select
                className={field}
                value={other ? "Outro" : reason}
                disabled={busy}
                onChange={(e) => {
                  setOther(e.target.value === "Outro");
                  setReason(e.target.value === "Outro" ? "" : e.target.value);
                }}
              >
                <option>Troca solicitada pelo cliente</option>
                <option>Item servido incorretamente</option>
                <option>Outro</option>
              </select>
            </label>
            {other && (
              <OperationalReasonField
                value={reason}
                onChange={setReason}
                multiline
                disabled={busy}
                validationError={
                  attempted && !media.validReason(reason)
                    ? "Escreva o motivo ou anexe um áudio."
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
            )}
            {preview && (
              <div className="space-y-2 pt-2" aria-live="polite">
                <p className="flex justify-between gap-3 text-sm text-muted-foreground">
                  <span>Total anterior</span>
                  <span>{money(preview.previousTotalCents)}</span>
                </p>
                <p className="flex justify-between gap-3 font-bold">
                  <span>Total atualizado</span>
                  <span>{money(preview.totalCents)}</span>
                </p>
                <p className="flex justify-between gap-3 text-sm text-muted-foreground">
                  <span>Diferença</span>
                  <span>
                    {money(preview.totalCents - preview.previousTotalCents)}
                  </span>
                </p>
                <p className="text-sm text-muted-foreground">
                  Recalculado automaticamente
                </p>
              </div>
            )}
          </>
        )}
        {error && (
          <p role="alert" className="text-red-700 dark:text-red-300">
            {error}
          </p>
        )}
      </OperationalDialog>
      {picking && (
        <OperationalCatalogLayer
          title="Escolher novo item"
          onClose={() => setPicking(false)}
        >
          {() => (
            <OperationalProductPicker
              allowedProductIds={data?.productIds}
              successMessage={null}
              onInclude={async (items) => {
                if (items.length !== 1)
                  throw Error("Escolha apenas um item para a troca.");
                setReplacement({ ...items[0], quantity });
                setPicking(false);
              }}
            />
          )}
        </OperationalCatalogLayer>
      )}
    </>
  );
}
