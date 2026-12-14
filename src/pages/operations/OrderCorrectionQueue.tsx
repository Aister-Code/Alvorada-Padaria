import { useContext, useRef, useState } from "react";
import { ContextualResolution } from "./ContextualResolution";
import {
  CorrectionCompletionContext,
  CorrectionOrderDestination,
  useCorrectionCompletion,
} from "./CorrectionOrderDestination";
import { OrderConferenceChecklist } from "./OrderConferenceChecklist";
import { ConferenceIdentity } from "./ConferenceIdentity";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { ProductionStation } from "@/convex/production/contracts";
import {
  OperationalDialog,
  OperationalPageOverlay,
} from "../dashboard/_components/OperationalDialog";
import { Button } from "@/components/ui/button";
import {
  OrderSummaryCard,
  OperationalOrderHeading,
} from "../catalog/_components/OrderSummaryCard";
import { ConferenceConfirmation } from "./OrderConferenceBoard";
import { OperationalActionsMenu } from "../dashboard/_components/OperationalActionsMenu";
import { OperationalOrderHistoryDialog } from "./OperationalOrderHistoryDialog";
import { OrderCorrectionTasks } from "./OrderCorrectionTasks";
import { correctionTaskRefs } from "./correctionTaskReferences";
import { useClientRequests, clientRequestId } from "../clientes/clientRequests";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import type { FunctionReturnType } from "convex/server";
import { ReasonMediaList } from "./ReasonMedia";
export function OrderCorrectionQueue({
  credential,
  unit,
  station,
  order,
  trigger = false,
}: {
  credential: string;
  unit: string;
  station?: ProductionStation;
  order?: BasketOrder;
  trigger?: boolean;
}) {
  const parentCompletion = useContext(CorrectionCompletionContext);
  const [completedOrder, setCompletedOrder] = useState<BasketOrder | null>(
    null,
  );
  const rows = useQuery(api.operations.fulfillment.corrections, {
    credential,
    unit,
    ...(station ? { station } : {}),
    ...(order ? { order } : {}),
  });
  const [open, setOpen] = useState(false);
  const [tracking, setTracking] = useState<
    NonNullable<typeof rows>[number] | null
  >(null);
  const tasks = useQuery(correctionTaskRefs.list, {
    credential,
    unit,
    ...(order ? { order } : {}),
    ...(station ? { station } : {}),
  });
  const [history, setHistory] = useState<{
    order: BasketOrder;
    customerName?: string;
    orderNumber?: string;
  } | null>(null);
  if (
    trigger &&
    !completedOrder &&
    (!Array.isArray(rows) || !rows.length) &&
    !tasks?.page.length
  )
    return null;
  const content = (
    <div className="space-y-3">
      <OrderCorrectionTasks
        scope={{ credential, unit }}
        rows={tasks?.page ?? []}
      />
      {rows === undefined ? (
        <p role="status">Carregando...</p>
      ) : !rows.length && !tasks?.page.length ? (
        <p>Nenhuma correção pendente.</p>
      ) : rows.length ? (
        rows.map((row) => (
          <OrderSummaryCard
            expanded
            key={row.id}
            title={row.number}
            protocol={row.number.replace(/^Pedido #/, "")}
            heading={
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <OperationalOrderHeading
                    name={row.cardSummary?.customerName ?? row.label}
                  />
                </div>
                <OperationalActionsMenu
                  title="Opções da correção"
                  orientation="vertical"
                  closeOnAction
                >
                  <Button
                    variant="ghost"
                    className="min-h-11 w-full justify-start"
                    onClick={() => setTracking(row)}
                  >
                    Acompanhamento
                  </Button>
                  <Button
                    variant="ghost"
                    className="min-h-11 w-full justify-start"
                    onClick={() =>
                      setHistory({
                        order: row.order,
                        customerName: row.cardSummary?.customerName,
                        orderNumber: row.number,
                      })
                    }
                  >
                    Histórico
                  </Button>
                </OperationalActionsMenu>
              </div>
            }
            footerActionFullWidth
            footerAction={
              <LegacyCorrectionCompletion
                row={row}
                credential={credential}
                unit={unit}
              />
            }
          />
        ))
      ) : null}
    </div>
  );
  const body = trigger ? (
    <>
      <Button
        type="button"
        variant="outline"
        className="min-h-11 whitespace-normal"
        onClick={() => setOpen(true)}
      >
        Correções · {(rows?.length ?? 0) + (tasks?.page.length ?? 0)}
      </Button>
      <OperationalDialog
        open={open}
        title="A corrigir"
        onClose={() => setOpen(false)}
      >
        {content}
      </OperationalDialog>
    </>
  ) : (
    <section aria-label="A corrigir">{content}</section>
  );
  return (
    <CorrectionCompletionContext.Provider
      value={
        parentCompletion ??
        ((next) => {
          setOpen(false);
          setCompletedOrder(next);
        })
      }
    >
      {completedOrder && (
        <OperationalPageOverlay
          title="Pedido"
          onClose={() => setCompletedOrder(null)}
        >
          <CorrectionOrderDestination
            credential={credential}
            unit={unit}
            order={completedOrder}
            onBack={() => setCompletedOrder(null)}
          />
        </OperationalPageOverlay>
      )}
      {body}
      <OperationalDialog
        open={!!tracking}
        title="Acompanhamento"
        onClose={() => setTracking(null)}
      >
        {tracking?.corrections.map((issue) => (
          <dl key={issue.id} className="space-y-3">
            <div>
              <dt className="text-sm text-muted-foreground">Item</dt>
              <dd>{issue.itemName}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Setor da tarefa</dt>
              <dd>{issue.label}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Quem corrige</dt>
              <dd>{issue.recipient?.name ?? "Responsável do setor"}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Situação</dt>
              <dd>{issue.status}</dd>
            </div>
          </dl>
        ))}
      </OperationalDialog>
      <OperationalOrderHistoryDialog
        entry={history}
        scope={{ credential, unit }}
        onClose={() => setHistory(null)}
      />
    </CorrectionCompletionContext.Provider>
  );
}

function LegacyCorrectionCompletion({
  row,
  credential,
  unit,
}: {
  row: FunctionReturnType<
    typeof api.operations.fulfillment.corrections
  >[number];
  credential: string;
  unit: string;
}) {
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback(),
    flight = useRef(false),
    pending = useRef<{ key: string; id: string } | null>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const completed = useCorrectionCompletion(unit);
  const [review, setReview] = useState<{
    version: number;
    fingerprint: string;
  } | null>(null);
  const [checked, setChecked] = useState<string[]>([]);
  const issue = row.corrections.find((i) => i.visible && !i.ready);
  if (
    !issue ||
    !row.items.some((item) => item.key === issue.itemKey) ||
    issue.canAuthorize ||
    (issue.requiresReturn && !issue.authorized)
  )
    return (
      <ConferenceConfirmation row={row} credential={credential} unit={unit} />
    );
  async function complete() {
    if (
      flight.current ||
      !issue ||
      !review ||
      review.version !== row.version ||
      review.fingerprint !== row.reviewFingerprint ||
      !checked.includes(issue.itemKey)
    )
      return;
    const payload = {
      credential,
      unit,
      order: row.order,
      correctionId: issue.id,
      expectedVersion: row.version,
      expectedFingerprint: row.reviewFingerprint,
    };
    const key = JSON.stringify(payload);
    if (pending.current?.key !== key)
      pending.current = { key, id: clientRequestId() };
    flight.current = true;
    setBusy(true);
    setError("");
    try {
      await http.mutation(
        api.operations.fulfillment.correctionTaskLegacyComplete,
        { ...payload, operationId: pending.current.id },
      );
      pending.current = null;
      feedback.show({
        kind: "success",
        message: "Correção registrada. Aguardando nova conferência.",
      });
      setReview(null);
      completed(row.order);
    } catch {
      setError(
        "Não foi possível registrar. Confira o pedido antes de tentar novamente.",
      );
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="space-y-3">
      {feedback.node}
      <p className="font-semibold">{issue.itemName}</p>
      <p>
        <strong className="text-[#a43a24] dark:text-[#ffa38b]">
          A corrigir:{" "}
        </strong>
        {issue.reason || "Motivo em áudio"}
      </p>
      <ReasonMediaList
        scope={{
          credential,
          unit,
          order: row.order,
          mode: "atendimento",
          purpose: "report",
        }}
        ids={issue.attachmentIds}
      />
      <Button
        className="min-h-12 w-full font-bold"
        disabled={busy}
        onClick={() => {
          setChecked([]);
          setReview({
            version: row.version,
            fingerprint: row.reviewFingerprint,
          });
        }}
      >
        Conferir itens
      </Button>
      {error && <p role="alert">{error}</p>}
      <OperationalDialog
        open={!!review}
        title="Conferir correção"
        busy={busy}
        onClose={() => !busy && setReview(null)}
        footer={
          <Button
            className="min-h-12 w-full font-bold"
            disabled={
              busy ||
              !checked.includes(issue.itemKey) ||
              review?.version !== row.version ||
              review?.fingerprint !== row.reviewFingerprint
            }
            onClick={() => void complete()}
          >
            {busy ? "Salvando..." : "Finalizar correção"}
          </Button>
        }
      >
        <ConferenceIdentity
          customer={row.cardSummary?.customerName || row.label}
          number={row.number}
          reviewer={row.reviewer}
        />
        <p className="font-semibold text-amber-800 dark:text-amber-200">
          A corrigir: {issue.reason || "Motivo em áudio"}
        </p>
        {review && <ContextualResolution scope={{ credential, unit }} order={row.order}
          action="verify_correction" subject={issue.id} />}
        <OrderConferenceChecklist
          items={row.items.filter((item) => item.key === issue.itemKey)}
          checked={checked}
          onChange={setChecked}
          affectedKeys={[issue.itemKey]}
          disabled={
            busy ||
            review?.version !== row.version ||
            review?.fingerprint !== row.reviewFingerprint
          }
        />
        {review &&
          (review.version !== row.version ||
            review.fingerprint !== row.reviewFingerprint) && (
            <p role="alert">
              Pedido atualizado. Feche e confira a situação atual.
            </p>
          )}
        {error && <p role="alert">{error}</p>}
      </OperationalDialog>
    </div>
  );
}
