import { formatItemQuantity } from "@/pages/catalog/_components/catalogQuantityPresentation";
import { useEffect, useRef, useState } from "react";
import { pendingCheckbox, pendingControl, usePendingActionNotice } from "./PendingActionNotice";
import { useQuery } from "convex/react";
import { Button } from "@/components/ui/button";
import { ConvexError } from "convex/values";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { ProductionStation } from "@/convex/production/contracts";
import { stationNames } from "@/convex/production/contracts";
import { formatPaymentCents as money } from "@/convex/operations/financeContracts";
import { operationalReasonLabel } from "@/convex/operations/reasonMediaContracts";
import {
  OrderSummaryCard,
  OperationalOrderHeading,
} from "../catalog/_components/OrderSummaryCard";
import { OperationalActionsMenu } from "../dashboard/_components/OperationalActionsMenu";
import {
  OperationalDialog,
  type InlineCorrectionReview,
} from "../dashboard/_components/OperationalDialog";
import { OperationalReasonField } from "../dashboard/_components/OperationalReasonField";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import {
  correctionTaskRefs,
  type CorrectionTaskScope,
  type CorrectionTaskRow,
} from "./correctionTaskReferences";
import { OperationalHistorySearch } from "./OperationalHistorySearch";
import { ReasonMediaComposer, ReasonMediaList } from "./ReasonMedia";
import { useReasonMedia } from "./useReasonMedia";
import { useCorrectionCompletion } from "./CorrectionOrderDestination";
import { OrderConferenceChecklist } from "./OrderConferenceChecklist";
import { ConferenceIdentity } from "./ConferenceIdentity";
import { ContextualResolution } from "./ContextualResolution";
import { GuideWaiting } from "./OperationalGuide";

export function OrderCorrectionTasks({
  scope,
  order,
  station,
  rows,
}: {
  scope: CorrectionTaskScope;
  order?: BasketOrder;
  station?: ProductionStation;
  rows?: CorrectionTaskRow[];
}) {
  const data = useQuery(
    correctionTaskRefs.list,
    rows
      ? "skip"
      : {
          ...scope,
          ...(order ? { order } : {}),
          ...(station ? { station } : {}),
        },
  );
  const items = rows ?? data?.page;
  if (!items?.length) return null;
  return (
    <section aria-label="Correções e entregas" className="space-y-3">
      {items.map((row) => (
        <CorrectionTaskCard key={row._id} row={row} scope={scope} />
      ))}
      {data?.limited && (
        <p className="text-sm">
          Use o pedido ou o histórico para consultar os demais registros.
        </p>
      )}
    </section>
  );
}
export function CorrectionTaskCard({
  row,
  scope,
  inline = false,
  onBusyChange,
  inlineReview,
}: {
  row: CorrectionTaskRow;
  inline?: boolean;
  onBusyChange?: (busy: boolean) => void;
  inlineReview?: InlineCorrectionReview;
  scope: CorrectionTaskScope;
}) {
  const [panel, setPanel] = useState<"tracking" | "history" | "reopen" | null>(
      null,
    ),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [reason, setReason] = useState(""),
    [attempted, setAttempted] = useState(false);
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback(),
    flight = useRef(false),
    intent = useRef<{ signature: string; id: string } | null>(null);
  const checklist = useRef<HTMLDivElement>(null);
  const pendingNotice = usePendingActionNotice();
  const busyReporter = useRef(onBusyChange);
  busyReporter.current = onBusyChange;
  useEffect(() => { busyReporter.current?.(busy); return () => busyReporter.current?.(false); }, [busy]);
  const completed = useCorrectionCompletion(scope.unit);
  const [review, setReview] = useState<{
    action: "correct" | "receive" | "deliver";
    deliver: boolean;
    version: number;
    fingerprint: string;
  } | null>(inline && !row.canAuthorize && (row.canCorrect || row.canReceive || row.canDeliver) ? {action:row.canCorrect ? "correct" : row.canReceive ? "receive" : "deliver",deliver:row.canCorrect && row.destination==="table" && row.canDeliver,version:row.version,fingerprint:row.fingerprint} : null);
  const [checked, setChecked] = useState<string[]>([]);
  const itemKey = row.replacementItemKey ?? row.itemKey;
  const stale =
    !!review &&
    (review.version !== row.version ||
      review.fingerprint !== row.fingerprint ||
      !(review.action === "correct"
        ? row.canCorrect
        : review.action === "receive"
          ? row.canReceive
          : row.canDeliver));
  const openReview = (
    action: "correct" | "receive" | "deliver",
    deliver = false,
  ) => {
    setChecked([]);
    setReview({
      action,
      deliver,
      version: row.version,
      fingerprint: row.fingerprint,
    });
  };
  const media = useReasonMedia(
    {
      ...scope,
      order: row.order,
      mode: "atendimento",
      purpose: "correction_task",
    },
    { customer: row.customer, number: row.number, purpose: "correction_task" },
  );
  async function act(
    action: "authorize" | "correct" | "receive" | "deliver" | "reopen",
    deliver = false,
  ) {
    if (flight.current) return;
    if (
      ["correct", "receive", "deliver"].includes(action) &&
      (!review ||
        review.action !== action ||
        stale ||
        !checked.includes(itemKey))
    )
      return;
    if (action === "reopen") {
      setAttempted(true);
      if (!media.validReason(reason) || media.recording) return;
    }
    const payload = {
      ...scope,
      id: row._id,
      action,
      expectedVersion: row.version,
      expectedFingerprint: row.fingerprint,
      ...(row.exchangePreview
        ? { expectedExchangeFingerprint: row.exchangePreview.fingerprint }
        : {}),
      ...(deliver ? { deliver } : {}),
      ...(action === "reopen" ? { reason: reason.trim() } : {}),
    };
    const signature = JSON.stringify([payload, media.drafts.map((d) => d.key)]);
    if (intent.current?.signature !== signature)
      intent.current = { signature, id: clientRequestId() };
    flight.current = true;
    setBusy(true);
    setError("");
    try {
      const attachmentIds = action === "reopen" ? await media.upload() : [];
      await http.mutation(correctionTaskRefs.change, {
        ...payload,
        ...(attachmentIds.length ? { attachmentIds } : {}),
        operationId: intent.current.id,
      });
      intent.current = null;
      media.committed();
      setPanel(null);
      setReason("");
      feedback.show({
        kind: "success",
        message:
          action === "correct"
            ? deliver
              ? "Correção concluída e entregue."
              : "Correção registrada."
            : action === "receive"
              ? "Correção conferida e recebida."
              : action === "deliver"
                ? "Entrega registrada."
                : action === "authorize"
                  ? "Correção autorizada."
                  : "Devolvido para correção.",
      });
      setReview(null);
      if (action === "correct") inlineReview?.onComplete();
      if (!inline && ["correct", "receive", "deliver"].includes(action))
        completed(row.order);
    } catch (e) {
      const code = e instanceof ConvexError ? String(e.data) : "";
      setError(
        code === "conference_conflict"
          ? "Pedido atualizado. Confira os dados antes de tentar novamente."
          : "Não foi possível registrar. Confira os dados e tente novamente.",
      );
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  const action = row.canAuthorize ? (
    <Button
      className="min-h-12 w-full font-bold"
      disabled={busy}
      data-operational-guide-unit={scope.unit} data-operational-guide-step={5}
      onClick={() => void act("authorize")}
    >
      Autorizar correção
    </Button>
  ) : row.canCorrect ? (
    <div className="space-y-1">
      <Button
        className="min-h-12 w-full font-bold"
        disabled={busy}
        data-operational-guide-unit={scope.unit} data-operational-guide-step={5}
        onClick={() =>
          openReview("correct", row.destination === "table" && row.canDeliver)
        }
      >
        {busy
          ? "Salvando..."
          : row.destination === "table" && row.canDeliver
            ? "Concluir e entregar"
            : "Conferir itens"}
      </Button>
      {row.destination === "table" && row.canDeliver && (
        <Button
          variant="ghost"
          className="min-h-11 w-full whitespace-normal"
          disabled={busy}
          onClick={() => openReview("correct", false)}
        >
          Salvar para entregar depois
        </Button>
      )}
    </div>
  ) : row.canReceive && !row.canDeliver ? (
    <div className="space-y-1">
      <Button
        className="min-h-12 w-full font-bold"
        disabled={busy}
        data-operational-guide-unit={scope.unit} data-operational-guide-step={5}
        onClick={() => openReview("receive")}
      >
        Confirmar recebimento
      </Button>
      <Button
        variant="ghost"
        className="min-h-11 w-full"
        disabled={busy}
        onClick={() => {
          setAttempted(false);
          setPanel("reopen");
        }}
      >
        Devolver para correção
      </Button>
    </div>
  ) : row.canDeliver ? (
    <Button
      className="min-h-12 w-full font-bold"
      disabled={busy}
      data-operational-guide-unit={scope.unit} data-operational-guide-step={5}
      onClick={() => openReview("deliver")}
    >
      {row.state === "corrected" ? "Concluir e entregar" : "Entregue na mesa"}
    </Button>
  ) : null;
  const card = (
      <OrderSummaryCard
        expanded
        title={row.number}
        protocol={row.number}
        heading={
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <OperationalOrderHeading name={row.customer} />
            </div>
            <OperationalActionsMenu
              title="Opções da correção"
              label={`Opções da correção ${row.number}`}
              orientation="vertical"
              closeOnAction
            >
              <Button
                variant="ghost"
                className="min-h-11 w-full justify-start"
                onClick={() => setPanel("tracking")}
              >
                Acompanhamento
              </Button>
              <Button
                variant="ghost"
                className="min-h-11 w-full justify-start"
                onClick={() => setPanel("history")}
              >
                Histórico
              </Button>
            </OperationalActionsMenu>
          </div>
        }
        footerAction={action}
        footerActionFullWidth
      >
        <div className="space-y-3 py-3">
          {feedback.node}
          {!action && row.state === "pending" && row.fingerprint === row.itemFingerprint && !row.exchangeBlocked && row.status !== "Pedido cancelado" && (
            <GuideWaiting unit={scope.unit}
              responsible={row.requiresAuthorization && !row.authorized ? "Gerência" : row.recipient.name}
              action={row.requiresAuthorization && !row.authorized
                ? `A sequência depende de autorizar a correção de ${row.itemName}.`
                : `A sequência depende de corrigir ${row.itemName}.`} />
          )}
          <p className="font-bold">
            {formatItemQuantity(row.quantity)}{" "}
            {row.replacementItemName ?? row.itemName}
          </p>
          {row.state === "pending" ? (
            <p>
              <strong className="text-[#a43a24] dark:text-[#ffa38b]">
                A corrigir:{" "}
              </strong>
              {operationalReasonLabel(row.reason)}
            </p>
          ) : (
            <p className="whitespace-pre-line font-semibold">
              {row.corrected && row.completedMessage
                ? row.completedMessage
                : row.status}
            </p>
          )}
          {row.requiresAuthorization && !row.authorized && (
            <p className="text-sm text-muted-foreground">
              Aguardando autorização
            </p>
          )}
          <ReasonMediaList
            scope={{
              ...scope,
              order: row.order,
              mode: "atendimento",
              purpose: "correction_task",
            }}
            ids={row.attachmentIds}
          />
          {(row.exchangePreview || row.totalCents !== undefined) && (
            <p className="flex justify-between gap-3 font-bold">
              <span>
                {row.exchangeInput && !row.changeId
                  ? "Total após a troca"
                  : "Total do pedido"}
              </span>
              <span>
                {money(row.exchangePreview?.totalCents ?? row.totalCents!)}
              </span>
            </p>
          )}
          {row.exchangeBlocked && (
            <p className="text-sm text-muted-foreground">
              Esta alteração exige revisão no fluxo autorizado de edição do
              pedido.
            </p>
          )}
          {error && (
            <p role="alert" className="text-red-700 dark:text-red-300">
              {error}
            </p>
          )}
        </div>
      </OrderSummaryCard>
  );
  return (
    <>
      {inline ? <div className="space-y-3">{feedback.node}{error && <p role="alert">{error}</p>}{!review && !panel && action}</div> : card}
      <OperationalDialog
        inline={inline}
        inlineReview={Boolean(inlineReview)}
        open={!!review}
        title="Conferir correção"
        subtitle={inlineReview?.subtitle}
        headerActions={inlineReview && review?.action === "correct" && (
          <ContextualResolution
            scope={scope}
            order={row.order}
            action="verify_correction"
            subject={row._id}
            inActionsMenu
          />
        )}
        busy={busy}
        onClose={inlineReview?.onClose ?? (() => !busy && setReview(null))}
        footer={
          <Button
            className="min-h-12 w-full font-bold"
            disabled={busy || stale}
            aria-disabled={!checked.includes(itemKey) || undefined}
            data-operational-guide-unit={scope.unit} data-operational-guide-step={30}
            onClick={() => {
              if (!review) return;
              if (!checked.includes(itemKey))
                return pendingNotice.show("Confira o item antes de confirmar.", () => pendingControl(checklist.current, pendingCheckbox));
              void act(review.action, review.deliver);
            }}
          >
            {busy
              ? "Salvando..."
              : review?.action === "correct"
                ? review.deliver
                  ? "Concluir e entregar"
                  : "Finalizar correção"
                : review?.action === "receive"
                  ? "Confirmar recebimento"
                  : "Confirmar entrega"}
          </Button>
        }
      >
        {pendingNotice.node}
        {!inlineReview && (
          <ConferenceIdentity customer={row.customer} number={row.number} />
        )}
        {!inlineReview && review?.action === "correct" && (
          <ContextualResolution scope={scope} order={row.order}
            action="verify_correction" subject={row._id} />
        )}
        {!inlineReview && (
          <p className="font-semibold text-amber-800 dark:text-amber-200">
            A corrigir: {operationalReasonLabel(row.reason)}
          </p>
        )}
        <div ref={checklist}><OrderConferenceChecklist
          items={[
            {
              key: itemKey,
              name: row.replacementItemName ?? row.itemName,
              quantity: row.quantity,
              saleUnit: row.saleUnit,
              details: row.details,
              recipe: row.recipe,
            },
          ]}
          checked={checked}
          onChange={setChecked}
          disabled={busy || stale}
          affectedKeys={[itemKey]}
          showAffectedLabel={!inlineReview}
        /></div>
        {stale && (
          <p role="alert">
            Pedido atualizado. Feche e confira a situação atual.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
      </OperationalDialog>
      {panel && (
        <OperationalDialog
          inline={inline}
          open
          title={
            panel === "history"
              ? "Histórico"
              : panel === "tracking"
                ? "Acompanhamento"
                : "Devolver para correção"
          }
          busy={busy}
          onClose={() => setPanel(null)}
          footer={
            panel === "reopen" ? (
              <Button
                className="min-h-12 w-full"
                disabled={busy || media.recording}
                onClick={() => void act("reopen")}
              >
                Enviar correção
              </Button>
            ) : undefined
          }
        >
          {panel === "history" ? (
            <OperationalHistorySearch scope={scope} order={row.order} />
          ) : panel === "tracking" ? (
            <dl className="space-y-4">
              <div>
                <dt className="text-sm text-muted-foreground">Solicitante</dt>
                <dd>{row.reported.actor.name}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Quem corrige</dt>
                <dd>
                  {row.recipient.name}
                  {row.substituteForName
                    ? ` · no lugar de ${row.substituteForName}`
                    : ""}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">
                  Setor da tarefa
                </dt>
                <dd>{stationNames[row.station]}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Situação</dt>
                <dd>{row.status}</dd>
              </div>
              {row.corrected && (
                <div>
                  <dt className="text-sm text-muted-foreground">Execução</dt>
                  <dd>
                    {row.corrected.actor.name} ·{" "}
                    {new Date(row.corrected.at).toLocaleString("pt-BR")}
                  </dd>
                </div>
              )}
              {row.delivered && (
                <div>
                  <dt className="text-sm text-muted-foreground">Entrega</dt>
                  <dd>
                    {row.delivered.actor.name} ·{" "}
                    {new Date(row.delivered.at).toLocaleString("pt-BR")}
                  </dd>
                </div>
              )}
            </dl>
          ) : (
            <OperationalReasonField
              value={reason}
              onChange={setReason}
              multiline
              quickReasons="preparo"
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
          )}
          {error && (
            <p role="alert" className="text-red-700 dark:text-red-300">
              {error}
            </p>
          )}
        </OperationalDialog>
      )}
    </>
  );
}
