import {
  formatItemCount,
  formatItemQuantity,
} from "@/pages/catalog/_components/catalogQuantityPresentation";
import { useReasonMedia } from "./useReasonMedia";
import { retainedQueueRows } from "./retainedQueueRows";
import { ReasonMediaComposer } from "./ReasonMedia";
import { createPortal } from "react-dom";
import { OrderConferenceChecklist } from "./OrderConferenceChecklist";
import { DeliveryIssueAction } from "./DispatchPanel";
import { CashChangeHandoff } from "./CashChangeHandoff";
import { PaperPreparationChecklist } from "./PaperPreparationChecklist";
import { useOrderQueueTransition, useOrderTransferNotice } from "./OrderQueueTransition";
import { orderSearchOrderKey } from "./OrderSearchContext";
import { ConferenceIdentity } from "./ConferenceIdentity";
import { cashHandoffDetail } from "./cashHandoffApi";
import { OperationalReasonField } from "../dashboard/_components/OperationalReasonField";
import {
  OrderQueueGrid,
  OrderQueueViewControl,
} from "../catalog/_components/OrderQueueLayout";
import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ReadyDeliveryScope } from "../catalog-reception/DeliveryPendencies";
import { ReadyDeliveryRelease } from "../catalog-reception/ReadyDeliveryRelease";
import { packagingPending, StockPackagingChecklist } from "./StockPackagingChecklist";
import { openOrderPendingCorrection, pendingCheckbox, pendingControl, usePendingActionNotice } from "./PendingActionNotice";
import { useQuery } from "convex/react";
import { ConferenceResponsibility } from "./ConferenceResponsibility";
import type { FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";

import { api } from "@/convex/_generated/api";
import {
  conferenceActionNames,
  conferenceStateNames,
} from "@/convex/operations/fulfillmentContracts";
import {
  useClientRequests,
  clientRequestId,
} from "@/pages/clientes/clientRequests";

import { Button } from "@/components/ui/button";
import { DeliveryActionButton } from "./DeliveryActionButton";
import { ClipboardCheck, MessageSquareWarning } from "lucide-react";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { courierAvailable, courierPeriodTime, singlePeriodCourier, useCourierMinute } from "./courierPeriodApi";

import { OrderActionsMenu } from "./OrderActionsMenu";
import {
  OrderSummaryCard,
  OperationalOrderHeading,
  useOrderCardControls,
} from "../catalog/_components/OrderSummaryCard";
import { OrderCardStatus } from "../catalog/_components/ServiceCommunication";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import { OperationalOrderSearch } from "../catalog/_components/OperationalOrderSearch";
import { OperationalOrderContact } from "../catalog/_components/OperationalOrderContact";
import { OperationalStageConversations } from "../catalog/_components/OperationalStageConversations";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { ProductionPrintControl } from "./ProductionPrintControl";
import { ProductionPrintHistory } from "./ProductionPrintHistory";
import { OperationalQueueBadge } from "../dashboard/_components/OperationalQueueBadge";
type Conference = FunctionReturnType<
  typeof api.operations.fulfillment.queue
>[number] & Pick<NonNullable<FunctionReturnType<typeof api.operations.fulfillment.detail>>, "packaging">;
import { ConferenceTimeline } from "./OperationalTimelines";
import { OrderHistoryPrelude } from "./OrderHistoryPrelude";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { OrderCorrectionActions } from "./OrderCorrectionActions";
import { OrderCorrectionQueue } from "./OrderCorrectionQueue";
import { CourierAssignment } from "./CourierAssignment";
import { catalogContactFieldClassName } from "../catalog/_components/CatalogContactFields";
import {
  CorrectionRecipient,
  selectedCorrectionRecipient,
} from "./CorrectionRecipient";

function ConferenceCardStatus({ row }: { row: Conference }) {
  if (row.cancelled) return <OrderCardStatus tone="danger">Cancelado</OrderCardStatus>;
  if (row.correctionsPending || row.needsReconference || row.changed)
    return (
      <OrderCardStatus tone="warning">
        {row.correctionsPending
          ? "Em correção"
          : row.needsReconference ? "Aguardando nova conferência" : "Revisão necessária"}
      </OrderCardStatus>
    );
  const underway = row.state === "pending" || row.state === "claimed";
  if (row.confirmed || !underway)
    return (
      <OrderCardStatus tone="success">
        {underway ? "Pedido conferido" : conferenceStateNames[row.state]}
      </OrderCardStatus>
    );
  return <span className="font-semibold text-[#6b753f] dark:text-lime-200">{conferenceStateNames[row.state]}</span>;
}

export function OrderConferenceBoard({
  credential,
  unit,
  initialOrder,
}: {
  credential: string;
  unit: string;
  initialOrder?: BasketOrder;
}) {
  return (
    <ConferenceQueue
      key={`${credential}:${unit}`}
      credential={credential}
      unit={unit}
      initialOrder={initialOrder}
    />
  );
}
function ConferenceQueue({
  credential,
  unit,
  initialOrder,
}: {
  credential: string;
  unit: string;
  initialOrder?: BasketOrder;
}) {
  const targetKey = initialOrder
    ? initialOrder.kind === "catalog"
      ? `catalog:${initialOrder.requestId}`
      : `presencial:${initialOrder.pedidoId}`
    : "";
  const initialRow = useQuery(
    api.operations.fulfillment.detail,
    initialOrder ? { credential, unit, order: initialOrder } : "skip",
  );
  const [history, setHistory] = useState(false),
    [selection, setSelection] = useState<{
      key: string;
      value: string | null;
    } | null>(null),
    [savedSummary, setOpenedSummary] = useState<Conference | null>(null),
    [openedPosition, setOpenedPosition] = useState(0);
  const fromInitial = selection?.key !== targetKey;
  const selected = fromInitial
    ? (initialRow?.id ?? null)
    : (selection?.value ?? null);
  const openedSummary = fromInitial ? (initialRow ?? null) : savedSummary;
  const liveSelected = useQuery(
    api.operations.fulfillment.detail,
    !fromInitial && savedSummary && savedSummary.id === selected
      ? { credential, unit, order: savedSummary.order }
      : "skip",
  );
  const setSelected = (value: string | null) =>
    setSelection({ key: targetKey, value });
  const cardRef = useRef<HTMLDivElement | null>(null),
    focused = useRef("");
  const [search, setSearch] = useState("");
  const queue = useQuery(api.operations.fulfillment.queue, {
    credential,
    unit,
    history,
    ...(search.trim() ? { search } : {}),
  });
  useEffect(() => {
    if (
      !initialRow ||
      selected !== initialRow.id ||
      !targetKey ||
      focused.current === targetKey
    )
      return;
    const node = cardRef.current;
    if (!node) return;
    focused.current = targetKey;
    node.scrollIntoView?.({ block: "nearest" });
    node
      .querySelector<HTMLButtonElement>('button[aria-expanded="true"]')
      ?.focus({ preventScroll: true });
  }, [initialRow, selected, targetKey, queue]);
  const rows = retainedQueueRows(
    queue ?? [],
    (row) => row.id,
    selected
      ? {
          key: selected,
          row: openedSummary?.id === selected ? openedSummary : null,
          position: openedPosition,
          ownsPage: true,
          current: fromInitial ? initialRow : liveSelected,
        }
      : null,
  );
  return (
    <section aria-label="Separação e conferência" className="space-y-3">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <OperationalQueueBadge label={history ? "Histórico" : "Fila"} />
        <div className="flex flex-wrap items-center gap-2">
          <OrderCorrectionQueue credential={credential} unit={unit} trigger />
          <OrderQueueViewControl tone="surface" />
          <OperationalStageConversations
            credential={credential}
            unit={unit}
            selection={{ kind: "conference", history }}
            label={history ? "Histórico da conferência" : "Conferência"}
          />
          <Button
            variant="ghost"
            className="min-h-12"
            aria-pressed={history}
            onClick={() => {
              setHistory(!history);
              setSelected(null);
              setOpenedSummary(null);
            }}
          >
            {history ? "Ver fila" : "Ver histórico"}
          </Button>
        </div>
      </div>
      <OperationalOrderSearch
        value={search}
        onChange={(value) => {
          setSearch(value);
          setSelected(null);
          setOpenedSummary(null);
          setOpenedPosition(0);
        }}
      />
      <>
        {queue === undefined ? (
          <p role="status">Carregando...</p>
        ) : !queue.length &&
          !(openedSummary && selected === openedSummary.id) ? (
          <p className="rounded-2xl border border-border p-4">
            Nenhum pedido nesta fila.
          </p>
        ) : (
          <OrderQueueGrid>
            {rows.map((r, position) => (
              <div key={r.id} ref={r.id === selected ? cardRef : undefined}>
                <OrderSummaryCard
                  compact
                  itemCount={
                    r.cardSummary?.itemCount ??
                    r.items.reduce((n, i) => n + i.quantity, 0)
                  }
                  revealDetails={selected === r.id}
                  onDetailsOpenChange={(open) => {
                    if (!open && selected === r.id) setSelected(null);
                  }}
                  footerActionFullWidth
                  footerAction={
                    selected === r.id ? (
                      <OrderConferencePrimary
                        credential={credential}
                        unit={unit}
                        order={r.order}
                        showFact={false}
                        includeService
                      />
                    ) : (
                      <ConferenceConfirmation
                        row={r}
                        credential={credential}
                        unit={unit}
                      />
                    )
                  }
                  title={`${r.number} · ${r.label}`}
                  protocol={r.number}
                  totalCents={r.cardSummary?.totalCents}
                  orderItems={
                    <InlineOrderSection
                      title="Pedido"
                      summary={
                        r.cardSummary?.itemCount === undefined
                          ? undefined
                          : formatItemCount(r.cardSummary.itemCount)
                      }
                      open={selected === r.id}
                      onOpenChange={(open) => {
                        setOpenedSummary(r);
                        setOpenedPosition(position);
                        setSelected(open ? r.id : null);
                      }}
                    >
                      <ConferenceDetail
                        row={r}
                        credential={credential}
                        unit={unit}
                        inline
                        showHistory={false}
                        showProgress={false}
                        showConfirmation={false}
                      />
                    </InlineOrderSection>
                  }
                  heading={
                    <OperationalOrderHeading
                      name={r.cardSummary?.customerName || r.label}
                      timestamp={r.cardSummary?.submittedAt}
                    />
                  }
                  tools={
                    <div className="flex items-center gap-1">
                      {!r.cancelled && (
                        <ProductionPrintControl
                          attendance
                          credential={credential}
                          unit={unit}
                          order={r.order}
                        />
                      )}
                      <OperationalOrderContact
                        credential={credential}
                        unit={unit}
                        order={r.order}
                        protocol={r.number}
                      />
                    </div>
                  }

                  actions={
                    <OrderActionsMenu
                      scope={{ credential, unit, mode: "separacao" }}
                      order={r.order}
                      commercialActions={false}
                    />
                  }

                  sections={
                    <InlineOrderSection title="Histórico do pedido">
                      <ConferenceOrderHistory
                        row={r}
                        credential={credential}
                        unit={unit}
                      />
                    </InlineOrderSection>
                  }
                  facts={r.cardSummary}
                  operational
                >
                  <div className="flex flex-wrap justify-between gap-2">
                    <ConferenceCardStatus row={r} />
                  </div>
                  <span className="block">
                    {r.owner
                      ? `Responsável: ${r.owner.actor.name}`
                      : "A conferir"}
                  </span>

                  {r.impediment && !r.canAct && (
                    <OrderCardStatus tone="warning">
                      Impedimento: {r.impediment}
                    </OrderCardStatus>
                  )}
                </OrderSummaryCard>
              </div>
            ))}
          </OrderQueueGrid>
        )}
      </>
      <InlineOrderSection title="Configuração da conferência">
        <ConferenceResponsibility scope={{ credential, unit }} />
      </InlineOrderSection>
    </section>
  );
}
export function ConferenceConfirmation({
  row,
  credential,
  unit,
  pickupLabel,
  onServiceConfirmed,
  onBusyChange,
  showCourierIdentity = true,
  inline = false,
}: {
  row: Conference;
  credential: string;
  unit: string;
  pickupLabel?: string;
  onServiceConfirmed?: () => void;
  onBusyChange?: (busy: boolean) => void;
  showCourierIdentity?: boolean;
  inline?: boolean;
}) {
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback();
  const media = useReasonMedia({
    credential,
    unit,
    order: row.order,
    mode: "separacao",
    purpose: "report",
  });
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [review, setReview] = useState<{
    version: number;
    fingerprint: string;
  } | null>(null);
  const [checked, setChecked] = useState<string[]>([]);
  const checklist = useRef<HTMLDivElement>(null);
  const pendingNotice = usePendingActionNotice();
  const card = useOrderCardControls();
  const readyReview = useContext(ReadyDeliveryScope) && row.destination === "delivery";
  const beginQueueTransition = useOrderQueueTransition();
  const announceTransfer = useOrderTransferNotice();
  const allChecked =
    row.items.length > 0 &&
    row.items.every((item) => checked.includes(item.key));
  const [problem, setProblem] = useState(false),
    [reason, setReason] = useState("");
  const [problemItem, setProblemItem] = useState(""),
    [recipientKey, setRecipientKey] = useState(""),
    [attempted, setAttempted] = useState(false);
  const problemSource = row.problemItems?.find(
    (item) => item.key === problemItem,
  );
  const recipient = selectedCorrectionRecipient(
    problemSource?.recipientOptions,
    recipientKey,
  );
  const target = recipient?.target ?? "separacao",
    station = recipient?.station,
    requiresReturn = recipient?.requiresReturn ?? false;
  const invalidDestination = !recipient;
  const [awaitingVersion, setAwaitingVersion] = useState(0);
  const flight = useRef(false),
    intent = useRef<{ key: string; id: string } | null>(null);
  const canConfirm =
    row.canAct &&
    !row.cancelled &&
    (row.changed || row.state === "pending" || row.state === "claimed");
  const canServe =
    row.canServe &&
    row.state === "released" &&
    !row.changed &&
    !row.cancelled &&
    row.destination !== "delivery";
  const confirmed = !row.changed ? row.confirmed : null;
  const packageDetail = useQuery(api.operations.fulfillment.detail,
    !row.packaging && row.destination !== "table" && canConfirm && row.items.length && row.items.every(item => item.prepared)
      ? { credential, unit, order: row.order } : "skip");
  const packaging = row.packaging ?? packageDetail?.packaging;
  const pendingPackaging = packagingPending(packaging);
  const choosingCourier = Boolean(
    row.courierRequired &&
    confirmed &&
    !row.released &&
    !row.cancelled &&
    !row.correctionsPending &&
    !row.problemRoutingRequired &&
    ["pending", "claimed"].includes(row.state) &&
    row.items.length &&
    row.items.every((item) => item.prepared),
  );
  const courierName = row.courier?.name;
  const refreshMinute = useCourierMinute();
  const availableCouriers = useQuery(courierAvailable, readyReview && row.courierRequired &&
    row.canAssignCourier && !row.courier && !row.released && !row.cancelled
    ? { credential, unit, refreshMinute } : "skip");
  const onlyCourier = singlePeriodCourier(availableCouriers);
  const courierReady = Boolean(row.courier?.assigned ?? row.courier?.valid) || !!onlyCourier;
  const deliveryIssue =
    row.destination === "delivery" ? row.deliveryIssue : null;
  const courierUnavailable =
    choosingCourier && !!courierName && !courierReady && !deliveryIssue;
  const cash = useQuery(
    cashHandoffDetail,
    row.destination === "delivery"
      ? { credential, unit, order: row.order }
      : "skip",
  );
  const cashPending =
    row.destination === "delivery" && (cash === undefined || cash?.blocked);
  const stale =
    !!review &&
    (review.version !== row.version ||
      review.fingerprint !== row.reviewFingerprint ||
      (!problem &&
        (!row.items.length || !row.items.every((item) => item.prepared))) ||
      !canConfirm);
  const waiting = awaitingVersion > row.version;
  useEffect(() => {
    onBusyChange?.(busy || waiting);
    return () => onBusyChange?.(false);
  }, [busy, waiting, onBusyChange]);
  const destinationStatus =
    row.destination === "delivery"
      ? "Encaminhar à entrega"
      : row.destination === "table"
        ? "Pronto para servir"
        : "Pronto para retirada";
  const destinationLabel =
    row.destination === "delivery"
      ? "Liberar para entrega"
      : row.destination === "table"
        ? "Liberar para servir"
        : "Liberar para retirada";
  const serviceLabel =
    row.destination === "table"
      ? "Confirmar que foi servido"
      : (pickupLabel ?? "Confirmar retirada");
  function openReview(asProblem = false) {
    setChecked([]);
    media.reset();
    setError("");
    setReason(
      row.needsReconference && !row.problemRoutingRequired
        ? ""
        : (row.impediment ?? ""),
    );
    setProblem(asProblem);
    const first = row.problemItems?.length === 1 ? row.problemItems[0] : null;
    setProblemItem(first?.key ?? "");
    setRecipientKey("");
    setAttempted(false);
    setReview({ version: row.version, fingerprint: row.reviewFingerprint });
  }
  async function record(
    action: "confirm" | "release" | "impediment" | "service",
    source?: HTMLElement,
  ) {
    if (
      action === "impediment" &&
      (!media.validReason(reason) ||
        !problemItem ||
        invalidDestination ||
        media.recording)
    ) {
      setAttempted(true);
      return;
    }
    if (
      flight.current ||
      waiting ||
      (action === "service" ? !canServe : !canConfirm) ||
      (action === "release" && row.courierRequired && !courierReady) ||
      (action === "release" && Boolean(deliveryIssue)) ||
      (action === "release" && cashPending) ||
      ((action === "confirm" || action === "impediment") &&
        (!review || stale)) ||
      (action === "confirm" && !allChecked) ||
      (action === "impediment" &&
        (!media.validReason(reason) ||
          !problemItem ||
          invalidDestination ||
          media.recording))
    )
      return;
    const payload = {
      credential,
      unit,
      order: row.order,
      action,
      expectedVersion: review?.version ?? row.version,
      ...(action === "service"
        ? {}
        : {
            expectedFingerprint: review?.fingerprint ?? row.reviewFingerprint,
          }),
      ...(action === "impediment" ? { note: reason.trim() } : {}),
      ...(action === "release" && row.courierRequired
        ? onlyCourier ? { expectedPeriodCourier: { id: onlyCourier.id, version: onlyCourier.version } }
          : { expectedCourierVersion: row.courier!.version }
        : {}),
    };
    const key = JSON.stringify([
      payload,
      action === "impediment"
        ? {
            problemItem,
            ...(media.drafts.length
              ? { files: media.drafts.map((file) => file.key) }
              : {}),
            target,
            requiresReturn,
            recipient,
            ...(station ? { station } : {}),
          }
        : null,
    ]);
    if (intent.current?.key !== key)
      intent.current = { key, id: clientRequestId() };
    flight.current = true;
    setBusy(true);
    setError("");
    const finishQueueTransition = beginQueueTransition(source);
    const token = feedback.show({
      kind: "loading",
      message:
        action === "impediment" ? "Registrando problema..." : "Confirmando...",
    });
    try {
      const attachmentIds =
        action === "impediment" && media.drafts.length
          ? await media.upload()
          : [];
      const result =
        action === "impediment"
          ? await http.mutation(api.operations.fulfillment.correctionChange, {
              ...payload,
              expectedFingerprint: review?.fingerprint ?? row.reviewFingerprint,
              action: "report",
              ...(attachmentIds.length ? { attachmentIds } : {}),
              itemKey: problemItem,
              target,
              recipientId: recipient!.id,
              routingVersion: 1,
              requiresReturn,
              ...(station ? { station } : {}),
              operationId: intent.current.id,
            })
          : await http.mutation(api.operations.fulfillment.change, {
              ...payload,
              operationId: intent.current.id,
            });
      media.committed();
      // The canonical mutation has already validated the current recipe,
      // receiver, courier, cash handoff and permissions before committing.
      const transfer = !inline && (action === "service" || action === "release" && row.destination === "delivery");
      if (transfer && action === "release")
        finishQueueTransition({
          orderKey: orderSearchOrderKey(row.order),
          destination: "delivery",
        });
      else if (transfer && action === "service")
        finishQueueTransition({
          orderKey: orderSearchOrderKey(row.order),
          destination: row.destination === "table" ? "served" : "delivered",
        });
      setAwaitingVersion(result.version);
      intent.current = null;
      setReview(null);
      setReason("");
      if (!transfer || !announceTransfer) feedback.show({
        kind: "success",
        message:
          action === "confirm"
            ? "Pedido conferido."
            : action === "impediment"
              ? "Problema encaminhado ao setor."
              : action === "service"
                ? "Entrega confirmada."
                : row.destination === "delivery"
                  ? "Encaminhado à entrega."
                  : destinationStatus + ".",
      });
      if (action === "service") onServiceConfirmed?.();
    } catch (e) {
      const code = e instanceof ConvexError ? String(e.data) : "";
      setError(
        code === "dispatch_issue_pending"
          ? "Resolva a pendência da entrega antes de liberar o pedido."
          : code === "cash_handoff_required"
            ? "Aguardando entrega e recebimento do troco. A conferência dos itens foi mantida."
            : [
                  "conference_courier_required",
                  "conference_courier_changed",
                ].includes(code)
              ? "Entregador alterado ou indisponível. Confira a escolha antes de encaminhar."
              : [
                    "conference_review_required",
                    "conference_conflict",
                    "conference_confirmation_required",
                    "conference_correction_required",
                  ].includes(code)
                ? "Pedido atualizado. Revise os itens antes de confirmar."
                : "Não foi possível confirmar. Revise o pedido e tente novamente.",
      );
    } finally {
      feedback.clear(token);
      flight.current = false;
      setBusy(false);
    }
  }
  if (
    !canConfirm &&
    !canServe &&
    !choosingCourier &&
    !row.corrections?.length &&
    !deliveryIssue
  )
    return null;
  const support =
    row.impediment ||
    choosingCourier ||
    row.correctionsPending ||
    (canConfirm && (confirmed || row.needsReconference)) ||
    (error && !review) ? (
      <div className="min-w-0 space-y-2">
        {row.impediment &&
          (!row.needsReconference || row.problemRoutingRequired) && (
            <p className="font-semibold text-amber-800 dark:text-amber-200">
              Impedimento: {row.impediment}
            </p>
          )}
        {choosingCourier &&
          courierName &&
          showCourierIdentity &&
          (row.canAssignCourier ? (
            <div data-pending-courier><CourierAssignment
              scope={{ credential, unit }}
              order={row.order}
              version={row.courier?.version ?? 0}
              currentName={courierName}
            /></div>
          ) : (
            <p className="break-words font-semibold">{courierName}</p>
          ))}
        {choosingCourier && (
          <div data-pending-cash><CashChangeHandoff
            summary={false}
            showTotals={false}
            credential={credential}
            unit={unit}
            order={row.order}
          /></div>
        )}
        {courierUnavailable && (
          <p className="text-sm font-semibold text-amber-800 dark:text-amber-200">
            Entregador alterado ou indisponível. Confira a escolha antes de
            encaminhar.
          </p>
        )}
        {!readyReview && !row.problemRoutingRequired &&
          (row.correctionsPending ||
            (!canConfirm && row.needsReconference)) && (
            <OrderCorrectionActions
              row={row}
              credential={credential}
              unit={unit}
            />
          )}
        {canConfirm && (confirmed || row.needsReconference) && (
          <div className="flex min-w-0 items-center gap-2">
            {confirmed ? (
              <p className="min-w-0 flex-1 break-words text-sm font-semibold text-green-800 dark:text-green-200">
                Conferido por {confirmed.actor.name} ·{" "}
                {courierPeriodTime(confirmed.at)}
              </p>
            ) : (
              <span className="flex-1 text-sm">
                {row.correctionsPending
                  ? "Correção pendente"
                  : "Aguardando nova conferência"}
              </span>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-11 shrink-0"
              aria-label="Informar problema"
              title="Informar problema"
              disabled={busy || waiting}
              onClick={() => openReview(true)}
            >
              <MessageSquareWarning className="size-5" aria-hidden="true" />
            </Button>
          </div>
        )}
        {error && !review && (
          <p
            role="alert"
            className="font-semibold text-red-700 dark:text-red-300"
          >
            {error}
          </p>
        )}
      </div>
    ) : null;
  const needsCourierSelection = choosingCourier && !courierReady && !courierName;
  const readyRelease = readyReview && canConfirm && !row.released && !deliveryIssue;
  const needsProblemRouting = row.problemRoutingRequired || Boolean(row.impediment && !row.needsReconference);
  const releaseBlocker = row.correctionsPending || needsProblemRouting ? "correction" : !confirmed ? "conference" : pendingPackaging ? "packaging" : undefined;
  const prepared = Boolean(row.items.length && row.items.every((item) => item.prepared));
  const conferenceAction = deliveryIssue ? (
          (row.canResolveDeliveryIssue ?? row.canAssignCourier) ? (
            <DeliveryIssueAction
              credential={credential}
              unit={unit}
              order={row.order}
              disabled={busy || waiting}
            />
          ) : (
            <p className="font-semibold">Aguardando solução da pendência.</p>
          )
        ) : needsCourierSelection ? (
          row.canAssignCourier ? (
            <CourierAssignment
              scope={{ credential, unit }}
              order={row.order}
              version={row.courier?.version ?? 0}
            />
          ) : (
            <p className="font-semibold">Aguardando entregador</p>
          )
        ) : !readyReview && row.correctionsPending && !row.problemRoutingRequired && canConfirm ? (
          <DeliveryActionButton tone="conference" type="button" aria-disabled="true" disabled={busy || waiting}
            onClick={(event) => {
              const anchor = event.currentTarget;
              const issue = row.corrections.find((correction) => !correction.ready);
              const responsible = issue && !(issue.canCorrect || issue.canAuthorize)
                ? issue.recipient?.name || issue.label : undefined;
              pendingNotice.show("Resolva a correção do item antes de avançar.",
                responsible ? undefined : () => openOrderPendingCorrection(anchor), responsible);
            }}>Conferir pedido</DeliveryActionButton>
        ) : !(
            !row.problemRoutingRequired &&
            (row.correctionsPending || (!canConfirm && row.needsReconference))
          ) &&
          (canConfirm || canServe) ? (
          <DeliveryActionButton
            tone="conference"
            data-pending-conference-action={!canServe && !needsProblemRouting && !confirmed || undefined}
            data-operational-guide-unit={unit}
            data-operational-guide-step={needsProblemRouting ? 5 : 40}
            icon={<ClipboardCheck aria-hidden="true" />}
            type="button"
            aria-busy={busy || waiting}
            disabled={
              busy ||
              waiting ||
              courierUnavailable ||
              (Boolean(confirmed) && pendingPackaging && !canServe) ||
              (Boolean(confirmed) && Boolean(cashPending)) ||
              (!canServe && !prepared)
            }
            onClick={(event) =>
              canServe
                ? void record("service", event.currentTarget)
                : needsProblemRouting
                  ? openReview(true)
                  : confirmed
                    ? void record("release", event.currentTarget)
                    : openReview()
            }
          >
            {busy || waiting
              ? "Confirmando…"
              : canServe
                ? serviceLabel
                : needsProblemRouting
                  ? "Encaminhar problema"
                  : confirmed
                    ? destinationLabel
                    : row.destination === "delivery"
                      ? readyReview ? "Conferência final" : "Conferir para entrega"
                      : row.needsReconference
                        ? "Conferir novamente"
                        : "Conferir pedido"}
          </DeliveryActionButton>
        ) : null;
  return (
    <>
      {feedback.node}
      {!review && pendingNotice.node}
      {card?.conferenceSupportHost
        ? createPortal(support, card.conferenceSupportHost)
        : support}
      <StockPackagingChecklist packaging={packaging} scope={{ credential, unit, order: row.order }}
        canConfirm={canConfirm && prepared && !needsProblemRouting && !row.correctionsPending} />
      <div className={readyReview ? "grid min-w-0 gap-1.5" : "grid min-w-0"}>
        {readyRelease ? (
          <ReadyDeliveryRelease
            blocker={releaseBlocker}
            blocked={!prepared || Boolean(row.courierRequired && !courierReady) || Boolean(cashPending)}
            blockedReason={!prepared ? "Aguarde o preparo do pedido."
              : row.courierRequired && !courierReady ? "Escolha o entregador para liberar."
              : cashPending ? "Confira o troco antes de liberar." : undefined}
            busy={busy || waiting}
            supportHost={card?.readyReleaseSupportHost}
            support={(releaseBlocker && releaseBlocker !== "packaging") || needsCourierSelection ? conferenceAction : undefined}
            onRelease={(event) => void record("release", event.currentTarget)}
          />
        ) : <>
          {conferenceAction && !needsProblemRouting && !canServe &&
            (!prepared || (confirmed && (pendingPackaging || cashPending))) &&
            <p className="text-sm text-muted-foreground">{!prepared ? "Aguarde o preparo do pedido."
              : pendingPackaging ? "Confira os sachês e as embalagens antes de liberar."
              : "Confira o troco antes de liberar."}</p>}
          {conferenceAction}
        </>}
      </div>
      <OperationalDialog
        inline={inline}
        compact
        open={!!review}
        title={problem ? "Enviar para correção" : "Conferir pedido"}
        busy={busy}
        onClose={() => {
          if (!busy) {
            media.reset();
            setReview(null);
          }
        }}
        footer={
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 whitespace-normal"
              disabled={busy}
              onClick={() => (problem ? setProblem(false) : setProblem(true))}
            >
              {problem ? "Voltar" : "Não, informar problema"}
            </Button>
            <DeliveryActionButton
              tone="completed"
              data-operational-guide-unit={unit}
              data-operational-guide-step={!problem && allChecked ? 30 : undefined}
              disabled={
                busy ||
                stale ||
                waiting ||
                (problem && media.recording)
              }
              aria-disabled={!problem && !allChecked || undefined}
              onClick={() => {
                if (!problem && !allChecked)
                  return pendingNotice.show("Confira os itens antes de confirmar.", () => pendingControl(checklist.current, pendingCheckbox));
                void record(problem ? "impediment" : "confirm");
              }}
            >
              {busy
                ? "Confirmando…"
                : problem
                  ? "Enviar"
                  : "Confirmar conferência"}
            </DeliveryActionButton>
          </div>
        }
      >
        {pendingNotice.node}
        <ConferenceIdentity
          customer={row.cardSummary?.customerName || row.label}
          number={row.number}
          reviewer={row.reviewer}
        />
        {problem ? (
          <>
            {(row.problemItems?.length ?? 0) > 1 && (
              <label className="block space-y-2 font-semibold">
                Item com problema
                <select
                  aria-label="Item com problema"
                  className={catalogContactFieldClassName + " w-full"}
                  value={problemItem}
                  disabled={busy}
                  onChange={(e) => {
                    setProblemItem(e.target.value);
                    setRecipientKey("");
                  }}
                >
                  <option value="" disabled>
                    Selecionar item
                  </option>
                  {row.problemItems?.map((item) => (
                    <option key={item.key} value={item.key}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {attempted && !problemItem && (
              <p role="alert" className="text-sm text-destructive">
                Selecione o item com problema.
              </p>
            )}
            {problemSource && (
              <CorrectionRecipient
                options={problemSource.recipientOptions}
                value={recipientKey}
                onChange={setRecipientKey}
                disabled={busy || stale}
                invalid={attempted}
              />
            )}
            <OperationalReasonField
              label="Problema"
              quickReasons={
                target === "cozinha"
                  ? "preparo"
                  : target === "atendimento"
                    ? "atendimento"
                    : "separacao"
              }
              audioReason
              multiline
              value={reason}
              disabled={busy}
              onChange={setReason}
              validationError={
                attempted && !media.validReason(reason)
                  ? "Assinale um problema ou registre texto ou áudio."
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
          </>
        ) : (
          <div ref={checklist}><OrderConferenceChecklist
            items={row.items}
            checked={checked}
            onChange={setChecked}
            disabled={busy || stale || waiting}
            affectedKeys={row.corrections?.map((issue) => issue.itemKey)}
          /></div>
        )}
        {stale && (
          <p
            role="alert"
            className="font-semibold text-amber-800 dark:text-amber-200"
          >
            Pedido atualizado. Feche e revise os itens antes de confirmar.
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="font-semibold text-red-700 dark:text-red-300"
          >
            {error}
          </p>
        )}
      </OperationalDialog>
    </>
  );
}
export function OrderConferencePrimary({
  credential,
  unit,
  order,
  showFact = true,
  includeService = false,
  preparation,
  pickupLabel,
  onServiceConfirmed,
  onBusyChange,
  showCourierIdentity = true,
}: {
  credential: string;
  unit: string;
  order: BasketOrder;
  showFact?: boolean;
  includeService?: boolean;
  preparation?: ReactNode;
  pickupLabel?: string;
  onServiceConfirmed?: () => void;
  onBusyChange?: (busy: boolean) => void;
  showCourierIdentity?: boolean;
}) {
  const headerCard = useOrderCardControls();
  const row = useQuery(api.operations.fulfillment.detail, {
    credential,
    unit,
    order,
  });
  if (!row) return preparation ?? null;
  if (row.cancelled) return null;
  if ((headerCard?.readySummary || headerCard?.readyDeliveryActions) && !row.released)
    return <PaperPreparationChecklist credential={credential} unit={unit} order={order}
      phase="handoff" presentation="action" showCourierIdentity={false} />;
  if (row.destination === "delivery" && row.deliveryIssue)
    return (
      <ConferenceConfirmation
        row={row}
        credential={credential}
        unit={unit}
        onBusyChange={onBusyChange}
        showCourierIdentity={showCourierIdentity}
      />
    );
  if (row.paperPreparation?.submitted && !row.released)
    return (
      <PaperPreparationChecklist
        credential={credential}
        unit={unit}
        order={order}
        phase="handoff"
        presentation="action"
        showCourierIdentity={showCourierIdentity}
      />
    );
  if (
    row.released &&
    !row.changed &&
    !(
      includeService &&
      row.canServe &&
      row.state === "released" &&
      row.destination !== "delivery"
    )
  ) {
    const by = row.confirmed ?? row.released;
    return showFact && !headerCard?.conference ? (
      <p className="text-sm font-semibold text-green-800 dark:text-green-200">
        Conferido por {by.actor.name} · {courierPeriodTime(by.at)}
      </p>
    ) : null;
  }
  if (
    preparation &&
    !row.needsReconference &&
    (!row.items.length || !row.items.every((item) => item.prepared))
  )
    return preparation;
  return (
    <ConferenceConfirmation
      key={row.id}
      row={row}
      credential={credential}
      unit={unit}
      pickupLabel={pickupLabel}
      onServiceConfirmed={onServiceConfirmed}
      onBusyChange={onBusyChange}
      showCourierIdentity={showCourierIdentity}
    />
  );
}
export function ConferenceDetail({
  row: snapshot,
  credential,
  unit,
  inline = false,
  showHistory = true,
  showProgress = true,
  showSteps,
  showConfirmation = true,
}: {
  row: Conference;
  credential: string;
  unit: string;
  inline?: boolean;
  showHistory?: boolean;
  showProgress?: boolean;
  showSteps?: boolean;
  showConfirmation?: boolean;
}) {
  const data = useQuery(api.operations.fulfillment.detail, {
      credential,
      unit,
      order: snapshot.order,
    }),
    row = data ?? snapshot;
  if (row.paperPreparation?.submitted && !row.released)
    return (
      <div className="space-y-4">
        <PaperPreparationChecklist
          credential={credential}
          unit={unit}
          order={row.order}
          phase="handoff"
        />
        {showHistory && (
          <InlineOrderSection title="Histórico do pedido">
            <ConferenceOrderHistory
              row={row}
              credential={credential}
              unit={unit}
            />
          </InlineOrderSection>
        )}
      </div>
    );
  return (
    <article
      className={
        inline
          ? "space-y-4"
          : "space-y-4 rounded-2xl border border-border bg-white p-4 dark:bg-card"
      }
    >
      {!inline && (
        <h3 className="font-extrabold">
          {row.number} · {row.label}
        </h3>
      )}
      <p className="font-semibold">
        {row.cancelled
          ? "Cancelado"
          : row.confirmed && !row.released && !row.changed
            ? "Pedido conferido"
            : row.changed
              ? "Revise os itens para conferir novamente"
              : row.released
                ? "Conferido"
                : row.items.length && row.items.every((item) => item.prepared)
                  ? "Pronto para conferir"
                  : "Aguardando preparo"}
      </p>
      {showProgress && (
        <ConferenceTimeline
          data={row}
          presentation="compact"
          showSteps={showSteps}
        />
      )}
      {row.items.map((item) => (
        <div
          key={item.key}
          className="space-y-2 rounded-xl border border-border p-3"
        >
          <p className="font-bold">
            {formatItemQuantity(item.quantity, item.saleUnit)} {item.name}
          </p>
          {item.details.map((detail, i) => (
            <p key={i}>{detail}</p>
          ))}
          {!item.prepared && (
            <p className="font-semibold">Aguardando preparo</p>
          )}
        </div>
      ))}
      {row.impediment && (
        <p className="font-semibold text-amber-800 dark:text-amber-200">
          Impedimento: {row.impediment}
        </p>
      )}
      {showConfirmation && (
        <ConferenceConfirmation row={row} credential={credential} unit={unit} />
      )}
      {row.released && !row.changed && (
        <p className="font-semibold text-green-800 dark:text-green-200">
          Conferido por {(row.confirmed ?? row.released).actor.name} ·{" "}
          {courierPeriodTime((row.confirmed ?? row.released).at)}
        </p>
      )}
      {showHistory && (
        <InlineOrderSection title="Histórico do pedido">
          <ConferenceOrderHistory
            row={row}
            credential={credential}
            unit={unit}
          />
        </InlineOrderSection>
      )}
    </article>
  );
}

function ConferenceOrderHistory({
  row,
  credential,
  unit,
}: {
  row: Conference;
  credential: string;
  unit: string;
}) {
  const data = useQuery(api.operations.fulfillment.detail, {
    credential,
    unit,
    order: row.order,
  });
  return (
    <>
      <OrderHistoryPrelude data={data?.historyPrelude} through="initial" />
      <ConferenceTimeline data={data ?? row} presentation="history" />
      <ol className="space-y-3">
        {data?.events
          .filter((event) => event.action !== "print")
          .map((event) => (
            <li
              key={event._id}
              className="border-l-2 border-[#6b753f] pl-3 dark:border-[#d6dfbd]"
            >
              <p className="font-semibold">
                {event.note ||
                  conferenceActionNames[event.action] ||
                  "Registro atualizado"}
              </p>
              <p>
                {event.actorPublicId ? `${event.actorPublicId} · ` : ""}
                {event.fact.actor.name} ·{" "}
                {new Date(event.fact.at).toLocaleString("pt-BR")}
              </p>
            </li>
          ))}
      </ol>
      <ProductionPrintHistory
        credential={credential}
        unit={unit}
        order={row.order}
      />
    </>
  );
}
