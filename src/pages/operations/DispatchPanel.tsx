import { DispatchReceiptControl } from "./DispatchReceiptControl";
import { formatItemCount } from "@/pages/catalog/_components/catalogQuantityPresentation";
import { toast } from "sonner";
import { useSettlementQueueCompletion } from "../dashboard/_lib/orderNavigation";
import { DepartureTerminalControl } from "./TerminalPanel";
import { TerminalResolution } from "./TerminalResolution";
import { ContextualResolution } from "./ContextualResolution";
import { DepartureCheckRow } from "./DepartureCheckRow";
import {
  CourierRoutePreview,
  DeliveryRouteControl,
} from "./DeliveryRouteControl";
import { DeliveryLocationControl } from "./DeliveryLocationControl";
import { OrderStatusMessage } from "./OrderStatusMessage";
import { HistoryReadBoundary } from "./OperationalHistory";
import { formatExistingBrazilianPhone } from "@/lib/brazilianPhone";
import { ConferenceIdentity } from "./ConferenceIdentity";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { OperationalActionReadBoundary } from "../dashboard/_components/OperationalActionReadBoundary";
import { CashChangeHandoff } from "./CashChangeHandoff";
import { cashHandoffDetail } from "./cashHandoffApi";
import { OrderSearchVisitContext, useSearchDispatchSelection } from "./OrderSearchContext";
import { retainedQueueRows } from "./retainedQueueRows";
import { useOrderTransferNotice } from "./OrderQueueTransition";
import { OrderQueueOrderingScope } from "./OrderQueueOrdering";
import { OrderQueueWait, useMobileReceivedSummary } from "../catalog/_components/OrderQueueWait";
import {
  operationalQueueStatus,
  visibleOperationalStatus,
  type OperationalQueueStatus,
} from "../dashboard/_components/operationalQueuePresentation";
import { OrderPreparationControl } from "./OrderPreparationControl";
import { PaperPreparationChecklist, ReadyConferenceStatus } from "./PaperPreparationChecklist";
import { pendingControl, usePendingActionNotice } from "./PendingActionNotice";
import { BalcaoOrderConfirmation } from "../presencial/BalcaoOrderConfirmation";
import { createPortal } from "react-dom";
import { OrderConferencePrimary } from "./OrderConferenceBoard";
import { DeliveryActionButton } from "./DeliveryActionButton";
import { DeliveryEquipmentSummary, DeliveryFinanceAction } from "./DeliveryFinanceAction";
import { DeliverySettlementEquipment } from "./DeliverySettlementControls";
import { CourierAssignment, CourierIdentity, CurrentCourierIdentity } from "./CourierAssignment";
import { GuideWaiting } from "./OperationalGuide";
import { CourierPeriodsControl } from "./CourierPeriodsControl";
import { OrderQueueGrid, useMobileReadySummary } from "../catalog/_components/OrderQueueLayout";
import { OrderHistoryPrelude } from "./OrderHistoryPrelude";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { OrderQueueViewControl } from "../catalog/_components/OrderQueueLayout";
import { OrderFulfillmentControl } from "./OrderFulfillmentControl";
import { useIssueFieldScroll } from "./useIssueFieldScroll";
import { OperationalReasonField } from "../dashboard/_components/OperationalReasonField";
import { ReasonMediaComposer, ReasonMediaList } from "./ReasonMedia";
import { useReasonMedia } from "./useReasonMedia";

import { DeliveryCardPaymentEditor, OrderPaymentDetails } from "./OrderPaymentDetails";
import { hasOperationalRole } from "@/convex/auth/rolePermissions";
import { isManagerRole } from "@/convex/auth/rolePermissions";
import { PaymentControl, PaymentHistory } from "./PaymentControl";
import { SachetDepartureChecklist } from "./DeliverySachets";
import { formatPaymentCents } from "@/convex/operations/financeContracts";
import { DispatchTimeline, dispatchProgress } from "./OperationalTimelines";
import { OrderChanges, OrderChangeHistory } from "./OrderChanges";
import { OrderActionsMenu } from "./OrderActionsMenu";
import { OrderSectionActions } from "./OrderSectionActions";
import { CourierHomeOutingCard, FinanceQueue } from "./FinanceQueue";
import { CourierHomeCard, CourierHomeOrderDetails, CourierHomePayment, courierHomeTime } from "./CourierHomeCard";
import { DeliveryFilters } from "./DeliveryFilters";
import type { DeliveryFilters as Filter } from "@/convex/operations/deliveryFilterContracts";
import { useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { makeFunctionReference, type ApiFromModules, type FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { OrderCardSummary } from "@/convex/operations/orderCardContracts";
import { dispatchKey } from "@/convex/operations/dispatchContracts";
import { deliveryPreference } from "@/convex/operations/orderDeliveryModel";
import type {
  DispatchAction,
  DispatchState,
} from "@/convex/operations/dispatchContracts";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { Button } from "@/components/ui/button";
import {
  Bike,
  Check,
  CircleAlert,
  CircleCheck,
  Clock3,
  ClipboardCheck,
  MessageSquareWarning,
  Wrench,
  MapPinCheck,
  Store,
  LockKeyhole,
} from "lucide-react";
import { useClientRequests, clientRequestId } from "../clientes/clientRequests";
import { TrackingBoundary } from "../catalog/_components/OrderTracking";
import {
  OrderSummaryCard,
  OrderFooterLabel,
  OperationalOrderHeading,
  formatOperationalOrderTime,
  useOrderCardControls,
  DeliveryStageCardScope,
} from "../catalog/_components/OrderSummaryCard";
import {
  OrderCardStatus,
  type OrderCardStatusTone,
} from "../catalog/_components/ServiceCommunication";
import { OperationalOrderAddress, OperationalOrderPhoneLink } from "../catalog/_components/OperationalOrderFacts";
import { OrderDeliveryPayment } from "../catalog/_components/OrderDeliveryPayment";
import {
  isOrderPaymentComplete,
  OrderFinancialBreakdown,
} from "../catalog/_components/OrderFinancialBreakdown";
import {
  ChangesOrderItemsSection,
  KnownOrderItemsSection,
} from "../catalog/_components/OrderItemsPreview";
import { OperationalStageConversations } from "../catalog/_components/OperationalStageConversations";
import type { StageConversationSelection } from "../catalog/_components/useStageConversations";
import { OperationalOrderSearch } from "../catalog/_components/OperationalOrderSearch";
import { OperationalOrderContact } from "../catalog/_components/OperationalOrderContact";
import { ProductionPrintControl } from "./ProductionPrintControl";
import { ProductionPrintHistory } from "./ProductionPrintHistory";
import { useManualOrderContacts } from "../catalog/_components/useManualOrderContacts";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import {
  CatalogChoiceMarker,
  catalogChoiceRowClassName,
  catalogReadingTextClassName,
  catalogSectionTitleClassName,
  catalogProductDescriptionToneClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
import { OperationalPageHeader } from "../dashboard/_components/OperationalPageHeader";
import { OperationalStageFooter } from "../dashboard/_components/OperationalStageFooter";
import { OperationalQueueBadge } from "../dashboard/_components/OperationalQueueBadge";
import { operationalUnitLabel } from "../dashboard/_lib/unitLabel";
import {
  OperationalQueuePicker,
  type OperationalQueueGroup,
} from "../dashboard/_components/OperationalQueuePicker";
import {
  useOperationalQueueNotices,
  useQueueRowsViewed,
  type QueueNoticeScope,
} from "../dashboard/_lib/useOperationalQueueNotices";

export type DispatchQueueValue = DispatchState | "settlement" | "finalized";
export type DispatchQueueOption = OperationalQueueGroup["options"][number];
export type DispatchConversationScope = {
  mode: "atendimento" | "delivery";
  financialMode: "caixa" | "atendimento" | "delivery";
  filters?: Filter;
};
const dispatchQueueLabels: Array<[DispatchQueueValue, string, DispatchQueueOption["stage"]?]> = [
  ["assigned", "Prontos"],
  ["en_route", "A caminho", "delivery_route"],
  ["settlement", "Acerto", "settlement"],
  ["finalized", "Concluídos", "delivery_completed"],
];
const courierHomeQueueLabels: typeof dispatchQueueLabels = [
  ["en_route", "Em rota", "delivery_route"],
  ["assigned", "A receber"],
  ["delivered", "Entregues"],
  ["settlement", "Acerto", "settlement"],
  ["finalized", "Concluídos", "delivery_completed"],
];

type Scope = {
  credential: string;
  unit: string;
  mode: "atendimento" | "delivery";
};
export type DispatchRow = Omit<
  FunctionReturnType<typeof api.operations.dispatch.detail>,
  | "handoff"
  | "paymentProgress"
  | "selectedPayment"
  | "basketProgress"
  | "completion"
  | "prepaidClosedAt"
  | "historyPrelude"
  | "conference"
  | "refusalReview"
  | "equipment"
  | "terminalRequired"
  | "terminalBlocked"
  | "terminalAcceptancePending"
  | "terminalOptional"
  | "departureBalance"
  | "departureCashBlocked"
  | "departureSettlementBlocked"
  | "courierEligible"
  | "pixOnTerminal"
  | "canPlanTerminalPix"
  | "returnBlocked"
> & {
  order: BasketOrder;
  cardSummary?: OrderCardSummary;
  prepaidClosedAt?: number | null;
};
type Row = DispatchRow;
export type DispatchSelection = { row: Row; source: string; position: number };
export function DeliveryQueueCompletion({ settled = false }: { settled?: boolean }) {
  return (
    <div role="status" className={`space-y-2 rounded-xl border bg-card p-4 ${catalogReadingTextClassName}`}>
      <span className="grid size-8 place-items-center rounded-full bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200">
        <Check aria-hidden="true" className="size-4" />
      </span>
      <p className="font-bold">{settled ? "Acertos concluídos." : "Entregas concluídas."}</p>
      <p>{settled ? "A conferência das saídas foi encerrada." : "Confirme a volta à loja em Acerto."}</p>
    </div>
  );
}
const panel = "space-y-4 rounded-[14px] bg-white p-3 dark:bg-card";

function useCourierChangeBeforeRelease(
  { credential, unit }: Scope,
  order: BasketOrder,
  enabled: boolean,
) {
  const conference = useQuery(
    api.operations.fulfillment.detail,
    enabled ? { credential, unit, order } : "skip",
  );
  return Boolean(
    conference?.canAssignCourier &&
      !conference.cancelled &&
      !conference.released &&
      !conference.correctionsPending &&
      !conference.problemRoutingRequired &&
      (conference.state === "pending" || conference.state === "claimed") &&
      (conference.paperPreparation?.submitted ||
        (conference.confirmed &&
          !conference.changed &&
          conference.items.length > 0 &&
          conference.items.every((item) => item.prepared))),
  );
}

function courierState(
  data: FunctionReturnType<typeof api.operations.dispatch.detail>,
) {
  if (data.cancelled) return "Pedido cancelado";
  if (data.completion?.completed) return "Concluído";
  const dispatch = data.dispatch;
  if (dispatch?.cancelledReturn) return "Retorno confirmado";
  if (dispatch?.storeReturn) return "Acerto pendente";
  if (!dispatch) return "Aguardando entregador";
  if (dispatch.state === "delivered") return "Volta à loja";
  if (dispatch.state === "en_route") return "A caminho";
  return data.handoff?.confirmed
    ? "Aguardando saída"
    : "Aguardando recebimento";
}

export function CourierProgressSummary({ data }: {
  data: FunctionReturnType<typeof api.operations.dispatch.detail>;
}) {
  const { steps } = dispatchProgress(data);
  const lastStep = steps.reduce<(typeof steps)[number] | undefined>(
    (latest, step) =>
      step.completed && step.completedAt != null &&
      (latest?.completedAt == null || step.completedAt >= latest.completedAt)
        ? step : latest,
    undefined,
  );
  const correctionAt = Math.max(0, ...(data.courierCorrections ?? []).map((issue) => issue.at));
  const last = correctionAt > (lastStep?.completedAt ?? 0)
    ? { label: "Correção conferida", completedAt: correctionAt }
    : lastStep;
  if (!last || last.completedAt == null) return null;
  return (
    <section aria-label="Andamento da entrega" className="min-w-0 space-y-1 border-t border-border pt-2">
      <p className={catalogProductDescriptionToneClassName}>
        {last.label} · {formatOperationalOrderTime(last.completedAt, Date.now())}
      </p>
    </section>
  );
}

const setPixOnTerminal = makeFunctionReference<"mutation", {
  credential: string; unit: string; order: BasketOrder; pixOnTerminal: boolean;
}>("operations/deliveryPaymentSettings:setPixOnTerminal");

/** The canonical solution editor keeps assignment and conference facts intact. */
export function DeliveryIssueAction({
  credential,
  unit,
  order,
  disabled = false,
}: {
  credential: string;
  unit: string;
  order: BasketOrder;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false);
  return (
    <>
      <DeliveryActionButton
        tone="conference"
        disabled={disabled || busy}
        onClick={() => setOpen(true)}
      >
        Resolver pendência
      </DeliveryActionButton>
      <OperationalDialog
        open={open}
        title="Resolver pendência"
        busy={busy}
        onClose={() => !busy && setOpen(false)}
      >
        {open && <ContextualResolution scope={{ credential, unit }} order={order} action="resolve_delivery_issue" />}
        <DispatchControl
          credential={credential}
          unit={unit}
          order={order}
          issueOnly
          showChanges={false}
          showProgress={false}
          showHistory={false}
          showPayment={false}
          onBusyChange={setBusy}
          onReasonSaved={() => setOpen(false)}
        />
      </OperationalDialog>
    </>
  );
}

export function DispatchControl({
  credential,
  unit,
  order,
  showChanges = true,
  timelinePresentation,
  showProgress = true,
  showHistory = true,
  showPayment = true,
  inlineHandoff = false,
  receiptOnly = false,
  returnOnly = false,
  hideNameWhenExpanded = false,
  courierPresented = false,
  courierDialog = false,
  onReasonSaved,
  courierActionsHost,
  onCourierName,
  linkedOrderAction,
  issueOnly = false,
  onBusyChange,
  courierHome,
}: {
  credential: string;
  unit: string;
  order: BasketOrder;
  showChanges?: boolean;
  timelinePresentation?: "full" | "compact";
  showProgress?: boolean;
  showHistory?: boolean;
  showPayment?: boolean;
  inlineHandoff?: boolean;
  receiptOnly?: boolean;
  returnOnly?: boolean;
  hideNameWhenExpanded?: boolean;
  courierPresented?: boolean;
  courierDialog?: boolean;
  onReasonSaved?: () => void;
  courierActionsHost?: HTMLElement | null;
  onCourierName?: (name: string) => void;
  linkedOrderAction?: (key: string) => (() => void) | undefined;
  issueOnly?: boolean;
  onBusyChange?: (busy: boolean) => void;
  courierHome?: CourierHomeControl;
}) {
  const { operator } = useOperatorAccess();
  const scope: Scope = {
    credential,
    unit,
    mode:
      hasOperationalRole(operator, ["delivery"], unit) &&
      !hasOperationalRole(operator, ["atendente", "gerente"], unit)
        ? "delivery"
        : "atendimento",
  };
  return (
    <TrackingBoundary
      key={`${credential}:${unit}:${JSON.stringify(order)}`}
      audience="operator"
    >
      <Control
        scope={scope}
        order={order}
        showChanges={showChanges}
        timelinePresentation={timelinePresentation}
        showProgress={showProgress}
        showHistory={showHistory}
        showPayment={showPayment}
        inlineHandoff={inlineHandoff}
        receiptOnly={receiptOnly}
        returnOnly={returnOnly}
        hideNameWhenExpanded={hideNameWhenExpanded}
        courierPresented={courierPresented}
        courierDialog={courierDialog}
        onReasonSaved={onReasonSaved}
        courierActionsHost={courierActionsHost}
        onCourierName={onCourierName}
        linkedOrderAction={linkedOrderAction}
        issueOnly={issueOnly}
        onBusyChange={onBusyChange}
        courierHome={courierHome}
      />
    </TrackingBoundary>
  );
}
type CourierHomeControl =
  | { stage: "assigned" | "settlement" }
  | { stage: "en_route"; paymentFailureOpen: boolean; closePaymentFailure: () => void };

function Control({
  scope,
  order,
  showChanges,
  timelinePresentation,
  showProgress,
  showHistory,
  showPayment,
  inlineHandoff,
  receiptOnly,
  returnOnly,
  hideNameWhenExpanded,
  courierPresented,
  courierDialog,
  onReasonSaved,
  courierActionsHost,
  onCourierName,
  linkedOrderAction,
  issueOnly,
  onBusyChange,
  courierHome,
}: {
  scope: Scope;
  order: BasketOrder;
  showChanges: boolean;
  timelinePresentation?: "full" | "compact";
  showProgress: boolean;
  showHistory: boolean;
  showPayment: boolean;
  inlineHandoff: boolean;
  receiptOnly: boolean;
  returnOnly: boolean;
  hideNameWhenExpanded: boolean;
  courierPresented: boolean;
  courierDialog: boolean;
  onReasonSaved?: () => void;
  courierActionsHost?: HTMLElement | null;
  onCourierName?: (name: string) => void;
  linkedOrderAction?: (key: string) => (() => void) | undefined;
  issueOnly?: boolean;
  onBusyChange?: (busy: boolean) => void;
  courierHome?: CourierHomeControl;
}) {
  const { operator } = useOperatorAccess();
  const departureHintId = useId();
  const pendingDeparture = usePendingActionNotice();
  const returnHintId = useId();
  const data = useQuery(api.operations.dispatch.detail, { ...scope, order });
  const canAssign = hasOperationalRole(operator, ["gerente", "atendente"], scope.unit);
  const canChangeBeforeRelease = useCourierChangeBeforeRelease(
    scope,
    order,
    courierDialog && canAssign && data?.ready === false &&
      !data.cancelled && data.dispatch?.state === "assigned",
  );
  const [expedition, setExpedition] = useState(false);
  const canManageTerminal = scope.unit === "matriz" && hasOperationalRole(operator, ["gerente", "caixa"], scope.unit);
  const expeditionTerminals = useQuery(api.operations.terminals.list,
    expedition && canManageTerminal ? { credential: scope.credential, unit: scope.unit } : "skip");
  const cash = useQuery(
    cashHandoffDetail,
    scope.unit === "matriz"
      ? { credential: scope.credential, unit: scope.unit, order }
      : "skip",
  );
  const assignedName = data?.dispatch?.assignedName;
  useEffect(() => {
    if (assignedName !== undefined) onCourierName?.(assignedName);
  }, [assignedName, onCourierName]);
  const card = useOrderCardControls();
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback();
  const announceTransfer = useOrderTransferNotice();
  const [editing, setEditing] = useState(Boolean(issueOnly)),
    [issueIntent, setIssueIntent] = useState<"report_issue" | "resolve_issue">(
      issueOnly ? "resolve_issue" : "report_issue",
    ),
    [note, setNote] = useState(""),
    [busy, setBusy] = useState(false),
    [reasonAttempted, setReasonAttempted] = useState(false),
    [denied, setDenied] = useState(false);
  useEffect(() => {
    onBusyChange?.(busy);
    return () => onBusyChange?.(false);
  }, [busy, onBusyChange]);
  const issueScroll = useIssueFieldScroll(editing);
  const [paymentFailureOpen, setPaymentFailureOpen] = useState(false);
  const [paymentFailureNote, setPaymentFailureNote] = useState("");
  const issueTrigger = useRef<HTMLButtonElement>(null);
  const mediaScope = {
    ...scope,
    order,
    purpose:
      issueIntent === "resolve_issue"
        ? ("dispatch_solution" as const)
        : ("dispatch_issue" as const),
  };
  const media = useReasonMedia(
    editing ? mediaScope : null,
    data
      ? {
          number: data.number,
          customer: data.customer,
          purpose: mediaScope.purpose,
        }
      : undefined,
  );
  const reasonError =
    reasonAttempted && !media.recording && !media.validReason(note)
      ? issueIntent === "resolve_issue"
        ? "Descreva a solução por texto ou grave um áudio."
        : "Descreva o problema por texto ou grave um áudio."
      : undefined;
  const inFlight = useRef(false),
    pending = useRef<{
      intent: string;
      operationId: string;
      version: number;
    } | null>(null);
  async function act(action: DispatchAction, failureNote?: string) {
    if (!data || inFlight.current) return;
    const issueAction = action === "report_issue" || action === "resolve_issue";
    if (issueAction && !media.validReason(note)) {
      if (!media.recording) {
        setReasonAttempted(true);
        issueScroll.fieldRef.current?.focus();
        issueScroll.reveal();
      }
      return;
    }
    feedback.clear();
    inFlight.current = true;
    setBusy(true);
    feedback.clear();
    if (issueAction)
      feedback.show({
        kind: "loading",
        message: "Salvando…",
        source: issueScroll.fieldRef.current,
      });
    const intent = JSON.stringify({
      action,
      note,
      failureNote,
      files: issueAction ? media.drafts.map((file) => file.key) : [],
    });
    if (pending.current?.intent !== intent)
      pending.current = {
        intent,
        operationId: clientRequestId(),
        version: data.dispatch?.version ?? 0,
      };
    try {
      const attachmentIds = issueAction ? await media.upload() : [];
      await http.mutation(api.operations.dispatch.change, {
        ...scope,
        mode: ["depart", "deliver", "return_store"].includes(action)
          ? "delivery"
          : scope.mode,
        order,
        action,
        expectedVersion: pending.current.version,
        ...(failureNote ? { paymentFailureNote: failureNote } :
          action === "deliver" ? { paidConfirmation: true as const } : {}),
        operationId: pending.current.operationId,
        note:
          action === "report_issue" || action === "resolve_issue"
            ? note.trim()
            : undefined,
        ...(attachmentIds.length ? { attachmentIds } : {}),
      });
      if (issueAction) media.committed();
      setReasonAttempted(false);
      pending.current = null;
      setEditing(false);
      setNote("");
      if (failureNote) {
        setPaymentFailureOpen(false);
        setPaymentFailureNote("");
        if (courierHome?.stage === "en_route") courierHome.closePaymentFailure();
      }
      if (announceTransfer && (action === "depart" || action === "deliver" || action === "return_store")) {
        announceTransfer({
          title: action === "depart" ? "Saiu para entrega" : action === "deliver" ? "Entrega confirmada" : "Retorno registrado",
          protocol: data.number,
        });
      }
      else if (action === "return_store") toast.success("Retorno registrado.");
      else feedback.show({
        kind: "success",
        source: issueAction ? issueScroll.fieldRef.current : undefined,
        message:
          action === "depart"
            ? "A caminho"
            : action === "deliver"
              ? "Entregue"
              : action === "report_issue"
                  ? "Problema registrado"
                  : action === "resolve_issue"
                    ? "Problema resolvido"
                    : "Salvo",
      });
      if (issueAction) {
        if (!issueOnly) card?.returnToSummary();
        onReasonSaved?.();
      }
    } catch (reason) {
      if (issueAction) feedback.clear();
      const code = reason instanceof ConvexError ? String(reason.data) : "";
      if (code === "client_unauthenticated" || code === "client_forbidden") {
        pending.current = null;
        setDenied(true);
        return;
      }
      if (code === "dispatch_outing_pending") {
        feedback.show({
          kind: "error",
          message:
            "Há pedido desta saída ainda em rota. Conclua a entrega ou registre a devolução antes de confirmar a volta.",
        });
      } else if (code === "dispatch_settlement_pending") {
        feedback.show({ kind: "error", message: "Aguarde a conferência do Caixa para iniciar outra saída." });
      } else if (code === "dispatch_terminal_required") {
        feedback.show({
          kind: "error",
          message: "Confira a retirada e o aceite do entregador em Maquinetas.",
        });
      } else if (code === "dispatch_sachets_required") {
        feedback.show({ kind: "error", message: "Confira os sachês antes de sair." });
      } else if (code === "dispatch_payment_required") {
        feedback.show({ kind: "error", message: "Registre o pagamento e a entrega na mesma ação." });
      } else if (code === "dispatch_conflict") {
        pending.current = null;
        feedback.show({
          kind: "error",
          message: "Pedido alterado. Revise antes de aceitar.",
        });
      } else
        feedback.show({
          kind: "error",
          message: "Não foi possível salvar. Tente novamente.",
        });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  if (denied) throw new ConvexError("client_unauthenticated");
  if (!data) return <p role="status">Carregando...</p>;
  if (data.currentDelivery === false)
    return (
      <p className={catalogReadingTextClassName}>
        Modalidade alterada para retirada no balcão. Consulte o pedido.
      </p>
    );
  if (!data.ready && !data.dispatch) return null;
  const dispatch = data.dispatch,
    canDeliver = hasOperationalRole(
      operator,
      ["gerente", "delivery"],
      scope.unit,
    );
  const issueEditor = editing && (
    <div
      ref={issueScroll.formRef}
      className="space-y-2"
      style={{ paddingBottom: issueScroll.keyboardSpace || undefined }}
    >
      <OperationalReasonField
        quiet
        onClose={() => {
          media.reset();
          setReasonAttempted(false);
          setEditing(false);
          if (issueOnly) onReasonSaved?.();
          requestAnimationFrame(() => issueTrigger.current?.focus());
        }}
        label={issueIntent === "resolve_issue" ? "Solução" : "Problema"}
        validationError={reasonError}
        value={note}
        onChange={(value) => {
          setNote(value);
          issueScroll.reveal();
        }}
        multiline
        audioReason
        disabled={busy}
        fieldRef={(node) => {
          issueScroll.fieldRef.current = node as HTMLTextAreaElement | null;
        }}
        onFocus={issueScroll.onFieldFocus}
      >
        <ReasonMediaComposer
          compact
          files={media.drafts}
          onChange={media.changeDrafts}
          onRecordingChange={media.setRecording}
          disabled={busy}
        />
      </OperationalReasonField>
      <div className="min-h-[52px]">
        <div ref={issueScroll.actionRef} style={issueScroll.actionStyle}>
          <Button
            type="button"
            size="lg"
            className={`h-auto min-h-[52px] w-full rounded-xl py-3 font-bold shadow-none ${catalogReadingTextClassName}`}
            disabled={
              busy ||
              media.recording ||
              (!media.validReason(note) && !media.drafts.length)
            }
            onClick={() => void act(issueIntent)}
          >
            Salvar
          </Button>
        </div>
      </div>
    </div>
  );
  if (issueOnly)
    return (
      <section className="min-w-0 space-y-3">
        <ConferenceIdentity customer={data.customer} number={data.number} />
        {!dispatch?.issue ? (
          <p role="status">Pendência resolvida.</p>
        ) : !canAssign ? (
          <p role="status">Aguardando solução pelo responsável autorizado.</p>
        ) : (
          <>
            <p className="break-words font-semibold text-red-700 dark:text-red-200">
              Problema · {dispatch.issue}
            </p>
            <ReasonMediaList
              ids={dispatch.issueAttachmentIds}
              scope={{ ...scope, order, purpose: "dispatch_issue" }}
            />
            {issueEditor}
          </>
        )}
        {feedback.node}
      </section>
    );
  const primaryActionClassName =
    "h-auto min-h-[52px] w-full gap-1.5 whitespace-normal rounded-[10px] px-2 py-2.5 text-center text-[length:var(--catalog-text-sm,15px)] font-bold has-[>svg]:px-2 [&_svg]:size-5";
  const stageCheckout = Boolean(card?.deliveryStageSummary && receiptOnly && !courierDialog);
  const showDepartureChecklist =
    dispatch?.state === "assigned" && (data.ready || stageCheckout) && !data.cancelled &&
    !courierDialog && !returnOnly;
  const receiveButton = (
    <div data-pending-depart-receipt data-operational-guide-unit={scope.unit} data-operational-guide-step={10} className="contents"><DispatchReceiptControl
      scope={scope}
      order={order}
      data={data}
      checklist={showDepartureChecklist}
      checklistLabel={stageCheckout ? "Recebi e conferi o pedido" : courierHome ? "Recebi o pedido físico" : undefined}
      singleStep={stageCheckout}
      disabled={busy || !data.ready || !!dispatch?.issue}
      onBusyChange={setBusy}
      onFeedback={feedback.show}
    /></div>
  );
  const departureGuide = dispatch?.state !== "assigned" ? null
    : stageCheckout && (dispatch.issue || !data.ready && card?.deliveryStageHasCorrection)
      ? { message: "Aguarde a correção do item para sair.", responsible: "Conferência", correction: true }
    : !data.ready ? { message: "Aguarde a liberação do pedido.", responsible: "Conferência" }
    : dispatch.issue ? { message: "Resolva o problema registrado antes de sair.", responsible: "Conferência", correction: true }
    : data.departureSettlementBlocked ? { message: stageCheckout
      ? "Aguardando o Caixa liberar o acerto da saída anterior."
      : "Aguarde a conferência do Caixa para iniciar outra saída.", responsible: "Caixa" }
    : data.courierEligible === false ? { message: "Escolha um entregador habilitado para sair.", responsible: "Expedição" }
    : !data.handoff?.confirmed ? { message: "Confirme o recebimento do pedido para sair.", responsible: dispatch.assignedName, selector: "[data-pending-depart-receipt]" }
    : data.sachets && !data.sachets.check?.confirmed ? { message: "Confira os sachês antes de sair.", responsible: dispatch.assignedName, selector: "[data-pending-depart-sachets]" }
    : data.terminalBlocked ? { message: "Registre a retirada da maquineta na Expedição para liberar a saída.",
      responsible: data.terminalAcceptancePending ? dispatch.assignedName : "Caixa", selector: "[data-pending-depart-terminal]" }
    : scope.unit === "matriz" && cash === undefined ? { message: "Conferindo a liberação do Caixa…", responsible: "Caixa" }
    : scope.unit === "matriz" && cash?.blocked ? { message: "Confira a liberação do Caixa.", responsible: "Caixa" }
    : null;
  const departureBlock = departureGuide?.message ?? null;
  const showStageDepartureReason = stageCheckout && showDepartureChecklist && departureBlock &&
    departureGuide?.selector !== "[data-pending-depart-receipt]";
  const guideWaiting = dispatch?.state === "assigned" && (!canDeliver || (departureGuide?.responsible === "Caixa" && !data.terminalAcceptancePending &&
    (data.departureSettlementBlocked || (cash !== undefined && !cash?.canDeliver)))) ? (
      <GuideWaiting unit={scope.unit} responsible={departureGuide?.responsible || dispatch.assignedName || "Entregador"}
        action={departureGuide?.message || "A sequência depende de registrar a saída para entrega."} />
    ) : dispatch?.state === "delivered" && !dispatch.storeReturn && !canDeliver ? (
      <GuideWaiting unit={scope.unit} responsible={dispatch.assignedName || "Entregador"}
        action="A sequência depende de registrar a volta à loja." />
    ) : null;
  const highlightDepartureBlock = !guideWaiting && departureGuide?.selector !== "[data-pending-depart-receipt]";
  const departureHint = departureBlock && !showDepartureChecklist && (
    <p id={departureHintId} role="status" data-operational-guide-blocker={highlightDepartureBlock || undefined} data-operational-guide-unit={scope.unit}
      className="rounded-lg bg-amber-50 p-2 text-[length:var(--catalog-text-sm)] font-semibold text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
      {departureBlock}
    </p>
  );
  const orderReceived = Boolean(data.handoff?.confirmed);
  const terminalRequired = Boolean(data.terminalRequired || data.terminalBlocked);
  const terminalReady = terminalRequired && !data.terminalBlocked;
  const changeRequired = Boolean(cash?.required || cash?.invalid);
  const changeReady = changeRequired && Boolean(cash?.acknowledged && !cash.blocked);
  const requiredCount = 1 + Number(terminalRequired) + Number(changeRequired);
  const readyCount = Number(orderReceived) + Number(terminalReady) + Number(changeReady);
  const checkoutProgress = (
    <span aria-live="polite" className="text-[length:var(--catalog-text-sm,13px)] font-medium text-muted-foreground">
      {courierHome || stageCheckout ? `${readyCount} de ${requiredCount}` : `${readyCount}/${requiredCount}`} conferidos
    </span>
  );
  const terminalNames = data.equipment?.map((terminal) => terminal.name).join(" · ");
  const departureChecklist = showDepartureChecklist && (
    <fieldset id={departureHintId} data-delivery-stage-checklist={stageCheckout || undefined}
      className={stageCheckout ? "min-w-0 text-left" : "min-w-0 space-y-1 text-left"}>
      {stageCheckout ? (
        <>
          <legend className="sr-only">Antes de sair</legend>
          <div data-delivery-stage-checklist-heading>
            <strong aria-hidden="true">Antes de sair</strong>
            {checkoutProgress}
          </div>
        </>
      ) : (
        <legend className="flex w-full flex-wrap items-baseline justify-between gap-x-2 font-bold">
          <span>Antes de sair</span>
          {!courierHome && checkoutProgress}
        </legend>
      )}
      {orderReceived || !canDeliver || !data.handoff ? (
        <DepartureCheckRow
          label={stageCheckout ? "Recebi e conferi o pedido" : courierHome ? "Recebi o pedido físico" : "Recebi o pedido"}
          checked={orderReceived}
          compactStatus={stageCheckout}
          status={orderReceived ? stageCheckout ? undefined : "Confirmado" : "Aguardando entregador"}
        />
      ) : receiveButton}
      {terminalRequired && (
        <DepartureCheckRow
          label="Maquineta"
          checked={terminalReady}
          compactStatus={stageCheckout}
          status={terminalReady
            ? (terminalNames ? stageCheckout ? terminalNames : `${terminalNames} · Registrada pelo Caixa` : "Registrada pelo Caixa")
            : data.terminalAcceptancePending
              ? "Aguardando aceite do entregador"
              : "Aguardando registro do Caixa"}
        />
      )}
      {courierHome && !terminalRequired ? <p className="courier-home-support">
        Maquineta dispensada{changeRequired ? " · saldo em dinheiro" : ""}
      </p> : !stageCheckout && data.departureBalance && !terminalRequired && (
        <DepartureCheckRow label="Maquineta" checked status="Dispensada · pedidos pagos" />
      )}
      {canManageTerminal && data.terminalBlocked && !data.terminalAcceptancePending && (
        <Button type="button" variant="outline" className="min-h-11 w-full whitespace-normal" data-pending-depart-terminal
          data-operational-guide-step={departureGuide?.selector === "[data-pending-depart-terminal]" && data.terminalAcceptancePending ? 12 : undefined}
          onClick={() => setExpedition(true)}>
          Ver maquinetas na Expedição
        </Button>
      )}
      {canManageTerminal && (data.canPlanTerminalPix || data.pixOnTerminal) && (
        <button type="button" role="checkbox" aria-checked={data.pixOnTerminal} disabled={busy}
          className={`flex min-h-11 items-center gap-2 text-left ${catalogChoiceRowClassName}`}
          onClick={async () => {
            setBusy(true);
            try {
              await http.mutation(setPixOnTerminal, {
                credential: scope.credential, unit: scope.unit, order, pixOnTerminal: !data.pixOnTerminal,
              });
            } catch { feedback.show({ kind: "error", message: "Não foi possível alterar a forma de cobrar Pix. Confira a configuração." }); }
            finally { setBusy(false); }
          }}>
          <CatalogChoiceMarker active={data.pixOnTerminal} disabled={busy} />
          Mostrar o Pix na maquineta nesta entrega
        </button>
      )}
      {canManageTerminal && expedition && (
        <OperationalDialog open title="Expedição · Maquinetas" onClose={() => setExpedition(false)}>
          <DepartureTerminalControl scope={scope} courierId={dispatch.assignedTo} data={expeditionTerminals} />
          <TerminalResolution scope={scope} order={order} />
        </OperationalDialog>
      )}
      {!canManageTerminal && data.terminalBlocked && !data.terminalAcceptancePending && (
        <div data-pending-depart-terminal><TerminalResolution scope={scope} order={order} /></div>
      )}
      {changeRequired && <CashChangeHandoff {...scope} order={order} checklist deliveryStage={stageCheckout} courierHome={Boolean(courierHome)} />}
      {data.sachets && (
        <div data-pending-depart-sachets data-operational-guide-step={departureGuide?.selector === "[data-pending-depart-sachets]" && canDeliver ? 11 : undefined}><SachetDepartureChecklist
          key={`${dispatch.version}:${data.sachets.version}:${data.sachets.mayonnaise.count}:${data.sachets.ketchup.count}`}
          scope={{ credential: scope.credential, unit: scope.unit }}
          order={order}
          sachets={data.sachets}
          dispatchVersion={dispatch.version}
          disabled={busy || Boolean(dispatch.issue)}
        /></div>
      )}
      {!stageCheckout && dispatch.issue && (
        <p role="status" className="text-[length:var(--catalog-text-sm)] font-medium text-amber-800 dark:text-amber-200">
          Problema pendente
        </p>
      )}
      {!stageCheckout && data.departureSettlementBlocked && (
        <p role="status" className="text-[length:var(--catalog-text-sm)] font-medium text-amber-800 dark:text-amber-200">
          Aguarde a conferência do Caixa para iniciar outra saída.
        </p>
      )}
      {!stageCheckout && scope.unit === "matriz" && cash === undefined && (
        <p role="status" className="text-[length:var(--catalog-text-sm)] text-muted-foreground">
          Conferindo Caixa…
        </p>
      )}
    </fieldset>
  );
  const settlementEquipment = receiptOnly && card?.expandedSettlement
    ? (dispatch?.equipment ?? [])
    : undefined;
  const equipment = settlementEquipment ?? data.equipment;
  const equipmentInFinance = settlementEquipment !== undefined &&
    Boolean(dispatch?.storeReturn) && !returnOnly;
  const equipmentSummary = equipment?.length ? (
    <div className={settlementEquipment || (card?.deliveryFocus && dispatch?.state === "en_route")
      ? undefined : "rounded-xl bg-muted/60 p-2"}>
      <DeliveryEquipmentSummary equipment={equipment} />
    </div>
  ) : null;
  const progressButton =
    dispatch && dispatch.state !== "delivered" ? (<>
      {pendingDeparture.node}
      <DeliveryActionButton
        tone={dispatch.state === "assigned" ? "depart" : "deliver"}
        data-delivery-stage-progress={stageCheckout || undefined}
        data-operational-guide-unit={scope.unit} data-operational-guide-step={!departureBlock ? 20 : undefined}
        icon={
          courierHome ? undefined : dispatch.state === "assigned" ? (
            departureBlock ? <LockKeyhole aria-hidden="true" /> : <Bike aria-hidden="true" />
          ) : (
            <MapPinCheck aria-hidden="true" />
          )
        }
        type="button"
        size="lg"
        className={`${
          courierHome ? "courier-home-primary" : receiptOnly
            ? primaryActionClassName
            : `min-h-11 w-full font-bold ${catalogReadingTextClassName}`
        } ${dispatch.state === "assigned" ? "disabled:!bg-muted disabled:!text-muted-foreground dark:disabled:!bg-muted dark:disabled:!text-muted-foreground" : ""}`}
        aria-busy={busy}
        aria-describedby={showStageDepartureReason
          ? `${departureHintId}-reason` : showDepartureChecklist || departureBlock ? departureHintId : undefined}
        disabled={busy || (!data.ready && !departureBlock)}
        aria-disabled={Boolean(departureBlock) || undefined}
        onClick={(event) => {
          if (!departureGuide) return void act(dispatch.state === "assigned" ? "depart" : "deliver");
          const anchor = event.currentTarget;
          const selector = departureGuide.selector;
          const target = selector ? () => pendingControl(document.getElementById(departureHintId), selector) : undefined;
          const assigned = departureGuide.correction && anchor.closest("[data-operational-order-card]")?.getAttribute("data-pending-responsible");
          pendingDeparture.show(departureGuide.message, target, target?.() ? undefined : assigned || departureGuide.responsible);
        }}
      >
        <span className="min-w-0">
          {dispatch.state === "assigned"
            ? "Sair para entrega"
            : "Confirmar entrega"}
        </span>
      </DeliveryActionButton>
    </>) : null;
  const handoffControls = (
    <div className="space-y-3">{!courierDialog && receiveButton}</div>
  );
  const awaitingPayment = (data.paymentProgress?.balanceCents ?? 0) > 0;
  const selectedPayment = selectedPaymentLabel(data.selectedPayment);
  const stagePaymentMethods = stageCheckout && card?.deliveryPayment
    ? new Set([...card.deliveryPayment.received, ...card.deliveryPayment.remaining].map(part => part.method))
    : undefined;
  const stagePaymentRepeated = stagePaymentMethods?.size === 1 && data.selectedPayment &&
    !data.selectedPayment.portions?.length && stagePaymentMethods.has(data.selectedPayment.method);
  const paymentChoice = selectedPayment && (
    <p className={catalogReadingTextClassName}>
      <strong>Forma escolhida</strong> · {selectedPayment}
    </p>
  );
  const failureSummary = dispatch?.paymentFailure && awaitingPayment && (
    <div className="space-y-1 rounded-lg border border-red-300 p-2 dark:border-red-800">
      <OrderCardStatus tone="danger">Falha no pagamento</OrderCardStatus>
      <p className="font-semibold">{formatPaymentCents(data.paymentProgress.balanceCents)} a receber</p>
      <p className="break-words">{dispatch.paymentFailure.note}</p>
    </div>
  );
  const paymentFailureForm = (
    <div className="space-y-3">
      {paymentChoice}
      <p>{formatPaymentCents(data.paymentProgress?.balanceCents ?? 0)} a receber</p>
      <OperationalReasonField label="O que aconteceu com o pagamento?" value={paymentFailureNote}
        onChange={setPaymentFailureNote} multiline disabled={busy} />
      <Button type="button" disabled={busy || !paymentFailureNote.trim() || paymentFailureNote.trim().length > 2000}
        onClick={() => void act("deliver", paymentFailureNote.trim())}>Registrar falha e concluir entrega</Button>
    </div>
  );
  const routeAction = dispatch?.state === "en_route" && awaitingPayment ? (
    <>
      <DeliveryFinanceAction scope={scope} order={order} deliveryVersion={dispatch.version} />
      <Button type="button" variant="outline" disabled={busy || Boolean(dispatch.issue)}
        onClick={() => setPaymentFailureOpen(true)}>Problema no pagamento</Button>
      <OperationalDialog open={paymentFailureOpen} busy={busy} title="Problema no pagamento" subtitle={data.number}
        onClose={() => { if (!busy) setPaymentFailureOpen(false); }}>
        {paymentFailureForm}
      </OperationalDialog>
    </>
  ) : progressButton;
  const compactSettlement = receiptOnly && card?.compactSettlement;
  const returnLabel = busy ? "Confirmando…" : compactSettlement ? "Registrar volta à loja" : "Voltei à loja";
  const returnDisabled = busy || !data.ready || !!dispatch?.issue || !canDeliver || data.returnBlocked;
  const returnButton =
    dispatch?.state === "delivered" &&
    !dispatch.storeReturn &&
    !data.completion?.completed ? (
      <div className="space-y-1">
        {!compactSettlement && <>
          <p id={returnHintId} className={catalogReadingTextClassName}>Toque no botão quando chegar à loja.</p>
          <p className={catalogReadingTextClassName}>A confirmação vale para todos os pedidos desta saída.</p>
        </>}
        {data.returnBlocked && <p id={compactSettlement ? returnHintId : undefined} role="status" className={catalogReadingTextClassName}>Resolva a entrega ou devolução pendente antes de registrar a volta.</p>}
        <DeliveryActionButton tone="return" icon={<Store aria-hidden="true" />}
          data-operational-guide-unit={scope.unit} data-operational-guide-step={30}
          aria-describedby={!compactSettlement || data.returnBlocked ? returnHintId : undefined}
          className="disabled:!bg-muted disabled:!text-muted-foreground dark:disabled:!bg-muted dark:disabled:!text-muted-foreground"
          disabled={returnDisabled} onClick={() => void act("return_store")}>
          {returnLabel}
        </DeliveryActionButton>
      </div>
    ) : null;
  const financeAction = (
    <DeliveryFinanceAction
      scope={scope}
      order={order}
      returnedDispatch={dispatch?.storeReturn ? dispatch : undefined}
      settlementEquipment={equipmentInFinance ? settlementEquipment : undefined}
      linkedOrderAction={linkedOrderAction}
      soloShiftCourier={data.soloShiftCourier}
    />
  );
  const canChooseCourier =
    canAssign &&
    (data.ready || canChangeBeforeRelease) &&
    !data.cancelled &&
    dispatch?.state === "assigned";
  if (courierHome && dispatch && !data.cancelled) {
    if (courierHome.stage === "assigned" && dispatch.state === "assigned") return (
      <>
        <div className="courier-home-state"><strong>Aguardando saída</strong>{checkoutProgress}</div>
        {departureChecklist}
        {guideWaiting}
        {data.courierCorrections?.length ? <section aria-label="Itens corrigidos">
          <h4>Nova conferência</h4>
          <ul>{data.courierCorrections.map((issue) => (
            <li key={issue.id}><strong>{issue.item}</strong> · {issue.reason}</li>
          ))}</ul>
        </section> : null}
        {departureBlock && <p id={!showDepartureChecklist ? departureHintId : undefined}
          role="status" className="courier-home-blocker">{
            changeRequired && !changeReady && departureBlock === "Confirme o recebimento do pedido para sair."
              ? "Confirme o pedido e o troco para sair." : departureBlock
          }</p>}
        {canDeliver && progressButton}
        {feedback.node}
      </>
    );
    if (courierHome.stage === "en_route" && dispatch.state === "en_route") return (
      <>
        {dispatch.issue && <p role="status" className="courier-home-blocker">{dispatch.issue}</p>}
        {canDeliver && (awaitingPayment
          ? <DeliveryFinanceAction scope={scope} order={order} deliveryVersion={dispatch.version} courierHome />
          : progressButton)}
        {canDeliver && awaitingPayment && !dispatch.issue && courierHome.paymentFailureOpen && (
          <section className="courier-home-panel" aria-label="Problema no pagamento">
            <header className="courier-home-state">
              <h4>Problema no pagamento</h4>
              <Button variant="outline" disabled={busy} onClick={() => {
                setPaymentFailureNote("");
                courierHome.closePaymentFailure();
              }}>Fechar</Button>
            </header>
            {paymentFailureForm}
          </section>
        )}
        {feedback.node}
      </>
    );
    if (courierHome.stage === "settlement" && dispatch.state === "delivered") return (
      <>
        {data.returnBlocked && <p role="status" className="courier-home-blocker">
          Resolva a entrega ou devolução pendente antes de registrar a volta.
        </p>}
        {!dispatch.storeReturn && !data.completion?.completed && canDeliver && (
          <DeliveryActionButton tone="return" className="courier-home-primary"
            disabled={returnDisabled} onClick={() => void act("return_store")}>
            {returnLabel}
          </DeliveryActionButton>
        )}
        {feedback.node}
      </>
    );
    return null;
  }
  if (receiptOnly && !dispatch)
    return !data.cancelled && !courierPresented ? (
      <OrderFooterLabel>{courierState(data)}</OrderFooterLabel>
    ) : null;
  if (compactSettlement && dispatch?.state === "delivered" && !data.cancelled) return (
    <>
      {failureSummary}
      {dispatch.storeReturn || data.completion?.completed ? financeAction
        : canDeliver ? returnButton
        : <p role="status" className="text-sm text-muted-foreground">
          Retorno a registrar por {dispatch.assignedName || "quem fez a entrega"}.
        </p>}
      {feedback.node}
    </>
  );
  if (receiptOnly)
    return !data.cancelled && dispatch ? (
      <div data-delivery-stage-checkout={stageCheckout && showDepartureChecklist || undefined}
        className={stageCheckout && showDepartureChecklist ? "min-w-0" : "min-w-0 space-y-2"}>
        {(!stageCheckout || awaitingPayment) && !stagePaymentRepeated && !card?.settlementPaymentInFinance &&
          !(card?.deliveryFocus && dispatch.state === "en_route") && paymentChoice}
        {failureSummary}
        {!showDepartureChecklist && !equipmentInFinance && (settlementEquipment !== undefined
          ? <DeliverySettlementEquipment scope={scope} order={order}
              fallback={equipmentSummary ?? <p role="status">Aguardando volta à loja.</p>} />
          : equipmentSummary)}
        {!showDepartureChecklist && dispatch.state === "assigned" && card?.detailsOpen !== false && (
          <DispatchHandoffSupport scope={scope} order={order} />
        )}
        {!courierPresented && !(hideNameWhenExpanded && card?.detailsOpen) && (
          <OrderFooterLabel>
            <CourierIdentity name={dispatch.assignedName} />
          </OrderFooterLabel>
        )}
        {scope.mode === "delivery" && card?.detailsOpen && Boolean(data.courierCorrections?.length) && (
          <section aria-label="Itens corrigidos" className={catalogReadingTextClassName}>
            <h3 className="font-semibold">Nova conferência</h3>
            <ul className="space-y-1">
              {data.courierCorrections?.map((issue) => (
                <li key={issue.id}>
                  <strong>{issue.item}</strong>
                  <p className={catalogProductDescriptionToneClassName}>Motivo do retorno · {issue.reason}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
        {departureChecklist}
        {departureHint}
        {guideWaiting}
        {showStageDepartureReason && (
          <p id={`${departureHintId}-reason`} data-delivery-stage-blocker role="status"
            data-operational-guide-blocker={highlightDepartureBlock || undefined} data-operational-guide-unit={scope.unit}>
            <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
            <span>{departureBlock}</span>
          </p>
        )}
        {!stageCheckout && scope.mode === "delivery" && showDepartureChecklist && orderReceived && departureBlock && (
          <p role="status" data-operational-guide-blocker={highlightDepartureBlock || undefined} data-operational-guide-unit={scope.unit}
            className={catalogReadingTextClassName}>{departureBlock}</p>
        )}
        {returnOnly && dispatch.storeReturn ? (
          <p role="status" className="rounded-lg bg-muted p-2 font-semibold">
            Retorno confirmado. Consulte o acerto de cada pedido.
          </p>
        ) : data.completion?.completed || dispatch.storeReturn ? (
          financeAction
        ) : dispatch.state === "delivered" ? (
          <>
            {awaitingPayment && !returnOnly && financeAction}
            {canDeliver && returnButton}
          </>
        ) : stageCheckout && showDepartureChecklist ? (
          <div data-delivery-stage-departure-actions>
            <DeliveryStageRoute scope={scope} order={order} address={card?.deliveryAddress} />
            {canDeliver && progressButton}
          </div>
        ) : !canDeliver ? null : dispatch.state === "en_route" ? (
          routeAction
        ) : scope.mode === "delivery" && showDepartureChecklist && !orderReceived ? null
        : showDepartureChecklist || data.handoff?.confirmed ? (
          progressButton
        ) : (
          receiveButton
        )}
        {scope.mode === "delivery" && card?.detailsOpen && <CourierProgressSummary data={data} />}
        {feedback.node}
      </div>
    ) : null;
  const courierPicker = canChooseCourier ? (
    <div className="space-y-2">
      {scope.mode === "atendimento" && <DeliveryLocationControl scope={scope} order={order} placement="flag" />}
      <CourierAssignment
        scope={scope}
        order={order}
        version={dispatch?.version ?? 0}
        currentId={dispatch?.assignedTo}
        currentName={dispatch?.assignedName}
        presentation={courierDialog ? "dialog" : "icon"}
      />
    </div>
  ) : null;
  const pendingStateExplainedByAction = Boolean(
    dispatch?.state === "assigned" &&
    data.ready &&
    canDeliver &&
    !data.cancelled &&
    !dispatch.issue &&
    !dispatch.storeReturn &&
    !dispatch.cancelledReturn &&
    !data.completion?.completed &&
    (!courierDialog || card),
  );
  const showCourierState =
    !pendingStateExplainedByAction &&
    Boolean(dispatch || !courierPicker) &&
    !(
      inlineHandoff &&
      ["A caminho", "Entregue"].includes(courierState(data)) &&
      visibleOperationalStatus(courierState(data), card?.queueStatus) === null
    );
  return (
    <section
      className={inlineHandoff ? "min-w-0 space-y-3" : panel}
      aria-label="Entrega"
      data-operational-guide-scope={!card || undefined}
      data-operational-guide-unit={scope.unit}
    >
      {courierDialog && (courierPicker ?? (
        dispatch?.assignedName && <CurrentCourierIdentity name={dispatch.assignedName} />
      ))}
      {(!inlineHandoff ||
        showCourierState ||
        (!courierDialog && courierPicker && !courierActionsHost)) && (
        <div className="flex min-w-0 items-center justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-1">
            {!inlineHandoff && (
              <h3 className={catalogSectionTitleClassName}>
                <CourierIdentity
                  name={dispatch?.assignedName ?? "Entregador"}
                />
              </h3>
            )}
            {showCourierState && (
              <OrderCardStatus tone={courierStatusTone(courierState(data))}>
                {courierState(data)}
              </OrderCardStatus>
            )}
          </div>
          {!courierDialog && dispatch && !courierActionsHost && courierPicker}
        </div>
      )}
      {!courierDialog &&
        dispatch &&
        courierActionsHost &&
        createPortal(courierPicker, courierActionsHost)}
      {!courierDialog && !dispatch && courierPicker}
      {data.cancelled &&
        dispatch?.departed &&
        !dispatch.cancelledReturn &&
        canDeliver && (
          <Button
            className="min-h-11 w-full"
            disabled={busy}
            onClick={() => void act("return_cancelled")}
          >
            Confirmar retorno do pedido cancelado
          </Button>
        )}
      {showChanges && scope.mode !== "delivery" && (
        <OrderChanges scope={scope} order={order} hideEditAction />
      )}
      {dispatch?.issue && (
        <OrderCardStatus tone="danger" role="alert">
          Problema · {dispatch.issue}
        </OrderCardStatus>
      )}
      {dispatch?.issue && (
        <ReasonMediaList
          compact
          ids={dispatch.issueAttachmentIds}
          scope={{ ...scope, order, purpose: "dispatch_issue" }}
        />
      )}
      {!showDepartureChecklist && canDeliver && dispatch?.state === "assigned" && !data.cancelled && (
        <CashChangeHandoff {...scope} order={order} />
      )}
      {!showDepartureChecklist && equipmentSummary}
      {paymentChoice}
      {failureSummary}
      {departureChecklist}
      {departureHint}
      {guideWaiting}
      {canDeliver &&
        !showDepartureChecklist &&
        !data.cancelled &&
        dispatch?.state === "assigned" &&
        !data.handoff?.confirmed &&
        handoffControls}
      {canDeliver &&
        !data.cancelled &&
        dispatch &&
        dispatch.state !== "delivered" &&
        (dispatch.state === "en_route" || showDepartureChecklist || data.handoff?.confirmed) &&
        !courierDialog &&
        routeAction}
      {!courierDialog && canDeliver && !data.cancelled && returnButton}
      {!editing && !courierDialog && !data.cancelled && dispatch?.issue && (
        <ContextualResolution scope={scope} order={order} action="resolve_delivery_issue" />
      )}
      {!editing && dispatch && (!dispatch.issue || canAssign) && (
        <Button
          ref={issueTrigger}
          type="button"
          variant="contextual"
          size="lg"
          className={`h-auto min-h-11 max-w-full gap-2 rounded-xl px-3 py-2 text-left whitespace-normal ${catalogReadingTextClassName}`}
          disabled={busy}
          onClick={() => {
            setReasonAttempted(false);
            setIssueIntent(dispatch.issue ? "resolve_issue" : "report_issue");
            setEditing(true);
          }}
        >
          {dispatch.issue ? (
            <Wrench aria-hidden="true" className="size-5" />
          ) : (
            <MessageSquareWarning aria-hidden="true" className="size-5" />
          )}
          {dispatch.issue ? "Registrar solução" : "Registrar problema"}
        </Button>
      )}
      {issueEditor}
      {feedback.node}
      {showHistory && (
        <InlineOrderSection title="Histórico do pedido">
          <OrderHistoryPrelude data={data.historyPrelude} />
          <DispatchTimeline data={data} presentation="history" />
          {dispatch && <DispatchEvents scope={scope} order={order} />}
          {scope.mode === "delivery" && scope.unit === "matriz" && (
            <OrderChangeHistory scope={scope} order={order} />
          )}
          <ProductionPrintHistory
            credential={scope.credential}
            unit={scope.unit}
            order={order}
          />
        </InlineOrderSection>
      )}
      {showPayment && !(canDeliver && dispatch?.state === "en_route") && (
        <PaymentControl
          scope={scope}
          order={order}
          timelinePresentation={timelinePresentation}
          showProgress={showProgress}
          showHistory={showHistory}
        />
      )}
    </section>
  );
}
/** Delivery support belongs above the action row, never inside its CTA column. */
function DispatchHandoffSupport({
  scope,
  order,
}: {
  scope: Scope;
  order: BasketOrder;
}) {
  const card = useOrderCardControls();
  const cash = useQuery(cashHandoffDetail, scope.unit === "matriz" ? { credential: scope.credential, unit: scope.unit, order } : "skip");
  if (!card) return <CashChangeHandoff {...scope} order={order} />;
  if (!card.detailsOpen || !card.conferenceSupportHost) return null;
  return createPortal(
    <CashChangeHandoff
      {...scope}
      order={order}
      summary={false}
      showTotals={false}
      expedition={card.readySummary && Boolean(cash?.required || cash?.invalid)}
    />,
    card.conferenceSupportHost,
  );
}
function CourierOrderIdentity({
  scope,
  order,
  name,
  ready,
}: {
  scope: Scope;
  order: BasketOrder;
  name?: string;
  ready: boolean;
}) {
  const card = useOrderCardControls();
  const { operator } = useOperatorAccess();
  const delivery = useQuery(api.operations.dispatch.detail, {
    ...scope,
    order,
  });
  const data = useQuery(api.operations.fulfillment.detail, {
    credential: scope.credential,
    unit: scope.unit,
    order,
  });
  const currentName =
    data?.courier?.name ?? delivery?.dispatch?.assignedName ?? name;
  if (
    !card?.detailsOpen ||
    !(card.readySummary ? card.preparationAssignmentHost : card.conferenceSupportHost) ||
    (!currentName && !data?.canAssignCourier)
  )
    return null;
  const canChange =
    hasOperationalRole(operator, ["gerente", "atendente"], scope.unit) &&
    !delivery?.cancelled &&
    ((!delivery?.dispatch && data?.canAssignCourier) ||
      (delivery?.dispatch?.state === "assigned" &&
        (delivery.ready ||
          (data?.confirmed && !data.changed && !data.released) ||
          data?.paperPreparation?.submitted)));
  return createPortal(
    <div className="min-w-0" data-order-courier-identity>
      {canChange || card.readySummary ? (
        <div className="space-y-2">
          {!card.readySummary && scope.mode === "atendimento" && <DeliveryLocationControl scope={scope} order={order} placement="flag" />}
          <CourierAssignment
            scope={scope}
            order={order}
            version={delivery?.dispatch?.version ?? data?.courier?.version ?? 0}
            currentName={currentName}
            currentId={delivery?.dispatch?.assignedTo}
            presentation={card.readySummary ? "selector" : "identity"}
            suggestUnique={ready && !data?.released && !delivery?.ready}
            disabled={!canChange}
          />
        </div>
      ) : (
        <p className="break-words font-semibold">
          <CourierIdentity name={currentName} />
        </p>
      )}
    </div>,
    (card.readySummary ? card.preparationAssignmentHost : card.conferenceSupportHost)!,
  );
}

function AssignedCourierFooter({ scope, order, dispatch, ready, canAssign, compactShortcut = false }: {
  scope: Scope;
  order: BasketOrder;
  dispatch: NonNullable<Row["dispatch"]>;
  ready: boolean;
  canAssign: boolean;
  compactShortcut?: boolean;
}) {
  const canChange = canAssign && dispatch.state === "assigned";
  const canChangeBeforeRelease = useCourierChangeBeforeRelease(scope, order, canChange && !ready);
  return (
    <div data-delivery-courier-footer className="min-w-0 text-center text-[length:var(--catalog-text-sm,15px)] font-semibold">
      {canChange && (ready || canChangeBeforeRelease) ? (
        <CourierAssignment
          scope={scope}
          order={order}
          version={dispatch.version}
          currentId={dispatch.assignedTo}
          currentName={dispatch.assignedName}
          presentation="shortcut"
          compactShortcut={compactShortcut}
        />
      ) : (
        <CourierIdentity name={dispatch.assignedName || "Sem entregador"} />
      )}
    </div>
  );
}

function DispatchEvents({
  scope,
  order,
  cursor = null,
}: {
  scope: Scope;
  order: BasketOrder;
  cursor?: string | null;
}) {
  const data = useQuery(api.operations.dispatch.events, {
    ...scope,
    order,
    paginationOpts: { numItems: 20, cursor },
  });
  const [more, setMore] = useState(false);
  if (!data) return <p role="status">Carregando...</p>;
  const names: Record<DispatchAction | "reopen_delivery", string> = {
    reopen_delivery: "Entrega reaberta",
    return_store: "Volta à loja",
    return_cancelled: "Retorno de pedido cancelado",
    assign: "Entregador",
    depart: "A caminho",
    deliver: "Entregue",
    report_issue: "Problema registrado",
    resolve_issue: "Problema resolvido",
  };
  return (
    <div className={`space-y-2 ${catalogReadingTextClassName}`}>
      {data.page.map((event) => (
        <div key={event.id} className="border-l-2 border-[#cbd3ba] pl-3">
          <p className="font-semibold">
            {names[event.action]}
            {event.action === "assign" ? ` · ${event.assignedName}` : ""}
          </p>
          {event.note && <p>{event.note}</p>}
          {(event.action === "report_issue" ||
            event.action === "resolve_issue") && (
            <ReasonMediaList
              compact
              ids={event.attachmentIds}
              scope={{
                ...scope,
                order,
                purpose:
                  event.action === "report_issue"
                    ? "dispatch_issue"
                    : "dispatch_solution",
              }}
            />
          )}
          <p className={catalogProductDescriptionToneClassName}>
            {event.actorName} ·{" "}
            <time dateTime={new Date(event.timestamp).toISOString()}>
              {new Date(event.timestamp).toLocaleString("pt-BR")}
            </time>
          </p>
        </div>
      ))}
      {!data.isDone &&
        (more ? (
          <DispatchEvents
            scope={scope}
            order={order}
            cursor={data.continueCursor}
          />
        ) : (
          <Button
            type="button"
            variant="outline"
            className="w-full min-h-11"
            onClick={() => setMore(true)}
          >
            Carregar mais
          </Button>
        ))}
    </div>
  );
}
type DeliveryJourneyStage = "received" | "preparing" | "ready" | "delivery" | "returning" | "settlement" | "completed";
type CourierHomeStage = "assigned" | "en_route" | "delivered" | "settlement";

function CourierHomeDispatchCard({ scope, row, stage, expanded, onToggle, onOpenSettlement }: {
  scope: Scope;
  row: Row;
  stage: CourierHomeStage;
  expanded: boolean;
  onToggle: () => void;
  onOpenSettlement?: () => void;
}) {
  const [paymentFailureOpen, setPaymentFailureOpen] = useState(false);
  const { order, dispatch } = row;
  const facts = dispatchCardFacts(row);
  const destination = useQuery(api.operations.deliveryCorrections.detail,
    stage === "settlement" ? "skip" : { ...scope, order });
  const locationAction = <DeliveryLocationControl scope={scope} order={order} placement="menu" />;
  const history = <DispatchOrderHistory scope={scope} order={order} />;
  const control = (courierHome: CourierHomeControl) => (
    <DispatchControl {...scope} order={order} receiptOnly courierHome={courierHome}
      showChanges={false} showProgress={false} showPayment={false} showHistory={false} />
  );
  if (stage === "settlement") return (
    <CourierHomeOutingCard scope={{ ...scope, mode: "delivery" }} order={order}
      expanded={expanded} onToggle={onToggle} returnControl={control({ stage })} />
  );
  const departure = courierHomeTime(dispatch?.departed?.at);
  const delivery = courierHomeTime(dispatch?.delivered?.at);
  const time = stage === "assigned" ? "Antes da saída"
    : stage === "en_route" ? departure && `Saiu às ${departure}` : delivery && `Entregue às ${delivery}`;
  const problem = stage === "en_route" && !dispatch?.issue &&
    ((facts.deliveryPayment?.balanceCents ?? facts.payment?.balanceCents ?? 0) > 0);
  return (
    <CourierHomeCard stage={stage} protocol={`Pedido ${row.number}`} title={row.customer.trim() || "Consumidor final"}
      time={time} address={facts.deliveryAddress} reference={destination?.approved?.reference}
      expanded={expanded} onToggle={onToggle} history={history} extraActions={locationAction}
      paymentProblem={problem ? () => setPaymentFailureOpen(true) : undefined}
      details={<CourierHomeOrderDetails facts={facts} items={row.items} scope={scope} order={order} />}
    >
      {stage === "assigned" ? control({ stage }) : stage === "en_route" ? (
        <>
          <div className="courier-home-state">
            <strong><Clock3 aria-hidden="true" /> Em rota</strong>
            {!dispatch?.issue && <div className="courier-home-route">
              <DeliveryRouteControl address={facts.deliveryAddress} point={destination?.approved?.point} inline />
            </div>}
          </div>
          <CourierHomePayment facts={facts} stage={stage} />
          {control({ stage, paymentFailureOpen, closePaymentFailure: () => setPaymentFailureOpen(false) })}
        </>
      ) : (
        <>
          <div className="courier-home-state">
            <strong><CircleCheck aria-hidden="true" /> Entregue</strong>
            {delivery && <span>{delivery}</span>}
          </div>
          <CourierHomePayment facts={facts} stage={stage} />
          {dispatch?.paymentFailure && <p role="status" className="courier-home-blocker">
            {dispatch.paymentFailure.note}
          </p>}
          {onOpenSettlement && <Button variant="outline" className="courier-home-secondary w-full"
            onClick={onOpenSettlement}>Ver acerto da saída</Button>}
        </>
      )}
    </CourierHomeCard>
  );
}

export function DispatchRows({
  rows,
  scope,
  selected,
  source,
  onSelect,
  journey,
  detail,
  queueStatus,
  readOnly = false,
  courierHomeStage,
  onOpenSettlement,
  inQueueGrid = false,
}: {
  rows: Row[];
  scope: Scope;
  selected: DispatchSelection | null;
  source: string;
  detail?: FunctionReturnType<typeof api.operations.dispatch.detail>;
  onSelect: (row: Row, source: string, position: number) => void;
  journey?: DeliveryJourneyStage;
  queueStatus?: OperationalQueueStatus;
  readOnly?: boolean;
  courierHomeStage?: CourierHomeStage;
  onOpenSettlement?: () => void;
  inQueueGrid?: boolean;
}) {
  const { operator } = useOperatorAccess();
  const mobileReceived = useMobileReceivedSummary();
  const mobileReady = useMobileReadySummary();
  const mobileDeliveryStage = useContext(DeliveryStageCardScope);
  const canAssignCourier = !readOnly && scope.mode === "atendimento" &&
    hasOperationalRole(operator, ["gerente", "atendente"], scope.unit);
  const [courierNames, setCourierNames] = useState<Record<string, string>>({});
  const reportCourierName = useCallback((key: string, name: string) => {
    setCourierNames((current) =>
      current[key] === name ? current : { ...current, [key]: name },
    );
  }, []);
  const selectedKey = selected ? JSON.stringify(selected.row.order) : null;
  const courierView = scope.mode === "delivery";
  const visible = retainedQueueRows(
    rows,
    (row) => JSON.stringify(row.order),
    selected && selectedKey
      ? {
          key: selectedKey,
          row: selected.row,
          position: selected.position,
          ownsPage: selected.source === source,
          current: detail
            ? { ...selected.row, ...detail, order: selected.row.order }
            : undefined,
        }
      : null,
  );
  const returnOutings = new Map<string, Row[]>();
  if (journey === "returning" && (!courierHomeStage || courierHomeStage === "settlement")) {
    for (const row of visible) {
      const outing = row.dispatch?.outingKey;
      if (!outing || row.dispatch?.storeReturn || row.cancelled) continue;
      const orders = returnOutings.get(outing) ?? [];
      orders.push(row);
      returnOutings.set(outing, orders);
    }
  }
  const cards = visible.map((row, position) => {
          const outing = row.dispatch?.outingKey
            ? returnOutings.get(row.dispatch.outingKey)
            : undefined;
          if (outing && outing[0] !== row) return null;
          const readySummary = mobileReady && journey === "ready" && !courierView && !readOnly && !row.cancelled;
          const deliveryStageSummary = mobileDeliveryStage && journey === "delivery" && !courierView &&
            !readOnly && !row.cancelled && row.currentDelivery;
          const focusDelivery = !readySummary && !readOnly && !row.cancelled && row.currentDelivery &&
            Boolean(row.dispatch);
          const liveDetail = selectedKey === JSON.stringify(row.order) ? detail : undefined;
          if (courierHomeStage && courierView && !readOnly && !row.cancelled && row.currentDelivery && row.dispatch) {
            return <CourierHomeDispatchCard key={JSON.stringify(row.order)}
              scope={scope} row={liveDetail ? { ...row, ...liveDetail } : row} stage={courierHomeStage}
              expanded={selected?.source === source && selectedKey === JSON.stringify(row.order)}
              onToggle={() => onSelect(row, source, position)} onOpenSettlement={onOpenSettlement} />;
          }
          const courierDeparture = courierView && focusDelivery &&
            row.dispatch?.state === "assigned" && Boolean(liveDetail?.handoff?.confirmed);
          const routeInHeading = focusDelivery && row.dispatch?.state === "assigned" &&
            !row.dispatch.issue;
          const headingDelivery = !readySummary && !row.cancelled && row.currentDelivery &&
            (journey === "ready" ? row.ready && Boolean(row.dispatch) :
              Boolean(row.dispatch) || journey === "delivery");
          const courierInHeading = headingDelivery && !focusDelivery;
          const expandedDestination = focusDelivery &&
            (row.dispatch?.state === "en_route" || courierDeparture);
          const deferDeliveryItems = courierView &&
            (expandedDestination || row.dispatch?.state === "delivered");
          const facts = dispatchCardFacts(row);
          const settlementCard = focusDelivery &&
            (journey === "returning" || journey === "settlement");
          const compactSettlement = settlementCard && scope.mode === "atendimento";
          const protocol = compactSettlement ? row.number.trim().replace(/^(?:Pedido\s*)?#*\s*/i, "") : row.number;
          const outingDetails = outing && outing.length > 1 && (
            <div className={catalogReadingTextClassName}>
              <p className="font-semibold">Pedidos desta saída</p>
              <ul className="space-y-1">
                {outing.map(order => <li key={JSON.stringify(order.order)}>
                  Pedido {order.number} · {order.customer} · {formatPaymentCents(order.totalCents)}
                </li>)}
              </ul>
            </div>
          );
          const footerAction = (
            !readOnly &&
            !row.cancelled &&
            journey === "received" &&
            row.order.kind === "presencial" ? (
              <BalcaoOrderConfirmation
                scope={scope}
                pedidoId={row.order.pedidoId}
              />
            ) : !readOnly && !row.cancelled && journey !== "received" ? (
              journey === "preparing" ? (
                <OrderPreparationControl
                  credential={scope.credential}
                  unit={scope.unit}
                  order={row.order}
                />
              ) : !row.ready && row.dispatch?.state !== "delivered" &&
                !(deliveryStageSummary && row.dispatch?.state === "assigned") ? (
                <OrderConferencePrimary
                  credential={scope.credential}
                  unit={scope.unit}
                  order={row.order}
                  showCourierIdentity={false}
                />
              ) : (
                <>
                {!compactSettlement && outingDetails}
                <DispatchControl
                  credential={scope.credential}
                  unit={scope.unit}
                  order={row.order}
                  receiptOnly
                  returnOnly={journey === "returning"}
                  linkedOrderAction={settlementCard ? key => {
                    const index = visible.findIndex(candidate => dispatchKey(candidate.order) === key);
                    return index < 0 || index === position
                      ? undefined : () => onSelect(visible[index], source, index);
                  } : undefined}
                  courierPresented={readySummary || courierInHeading || focusDelivery}
                  hideNameWhenExpanded={!focusDelivery}
                  onCourierName={(name) =>
                    reportCourierName(JSON.stringify(row.order), name)
                  }
                  showChanges={false}
                  showProgress={false}
                  showHistory={false}
                  showPayment={false}
                />
                </>
              )
            ) : undefined
          );
          const settlement = settlementCard ? {
            compact: compactSettlement,
            footerContent: footerAction,
            paymentMethod: scope.mode === "atendimento" ? undefined : selectedPaymentLabel(
              selectedKey === JSON.stringify(row.order) && detail
                ? detail.selectedPayment
                : deliveryPreference(facts.payment),
            ),
          } : undefined;
          const address = facts.deliveryAddress;
          const statusMessage = !readOnly && !row.cancelled && row.currentDelivery &&
            journey !== "completed" && row.dispatch?.state !== "delivered"
              ? <OrderStatusMessage scope={scope} order={row.order} /> : null;
          return (
          <OrderSummaryCard
            counterSheet
            paymentByTotal
            deliveryFocus={focusDelivery}
            deliveryFinanceSummary={journey === "delivery" && focusDelivery && !courierView}
            deliveryStageSummary={deliveryStageSummary}
            deferDeliveryItems={deferDeliveryItems}
            hideDuplicatePaidBadge={settlementCard}
            settlement={settlement}
            expandedDestination={expandedDestination ? (
              <>
                {courierView && (
                  <CourierOrderDestination address={address} customer={row.customer}
                    showCustomer={false} location={{ ...scope, order: row.order }} />
                )}
                <DeliveryLocationControl scope={scope} order={row.order} address={address}
                  placement="destination" routeBlocked={Boolean(row.dispatch?.issue)}
                  routeInHeading={courierDeparture && routeInHeading} />
              </>
            ) : undefined}
            compactPaymentEditor={focusDelivery && row.dispatch?.state === "en_route"
              ? <DeliveryCardPaymentEditor scope={scope} order={row.order} number={row.number} />
              : undefined}
            orderIdentity={
              row.order.kind === "catalog"
                ? `catalog:${row.order.requestId}`
                : `presencial:${row.order.pedidoId}`
            }
            compact
            queueStatus={queueStatus ?? operationalQueueStatus(journey)}
            readyNotice={readySummary ? <ReadyDepartureNotice scope={scope} order={row.order} /> : undefined}
            revealDetails={
              selected?.source === source &&
              selectedKey === JSON.stringify(row.order)
            }
            onDetailsOpenChange={(open) => {
              if (
                open &&
                (selected?.source !== source ||
                  selectedKey !== JSON.stringify(row.order))
              ) {
                onSelect(row, source, position);
                return;
              }
              if (
                !open &&
                selected?.source === source &&
                selectedKey === JSON.stringify(row.order)
              )
                onSelect(row, source, position);
            }}
            itemCount={
              row.cardSummary?.itemCount ??
              row.items.reduce((sum, item) => sum + item.quantity, 0)
            }
            deliveryStageRoute={deliveryStageSummary && row.dispatch?.state === "assigned" ? (
              <DeliveryStageRoute scope={scope} order={row.order} address={address} />
            ) : undefined}
            deliveryStageConference={deliveryStageSummary ? (showItemCount) => (
              <DeliveryStageConference scope={scope} order={row.order} total={row.items.length}
                released={row.ready} confirmed={facts.conference?.kind !== "pending"} showItemCount={showItemCount} />
            ) : undefined}
            attention={
              row.dispatch?.issue ? (
                <OrderCardStatus tone="danger">
                  Problema · {row.dispatch.issue}
                </OrderCardStatus>
              ) : !mobileReceived && !readOnly && !row.cancelled && !courierView && journey === "received" ? (
                <OrderQueueWait since={facts.submittedAt} />
              ) : !readOnly && !row.cancelled && !courierView && row.currentDelivery && journey === "ready" ? (
                <ReadyQueueStatus scope={scope} order={row.order} released={row.ready} assigned={Boolean(row.dispatch)} />
              ) : undefined
            }
            key={JSON.stringify(row.order)}
            title={`Pedido ${compactSettlement ? `#${protocol}` : row.number}`}
            protocol={protocol}
            headingLeading={compactSettlement ? (
              <div className="mt-1 flex min-w-0 items-center justify-between gap-2">
                <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{row.dispatch?.assignedName || "Sem entregador"}</span>
                <OperationalQueueBadge stage={journey === "returning" ? "returning" : "settlement"}
                  label={journey === "returning" ? "Aguardando volta à loja" : "Acerto pendente"}
                  className="max-w-[60%] shrink-0 text-sm" />
              </div>
            ) : headingDelivery ? (
              <CourierCardHeading
                address={address}
                location={{ ...scope, order: row.order }}
                dispatch={row.dispatch}
                settlementComplete={
                  journey === "completed" &&
                  row.dispatch?.state === "delivered" &&
                  (selectedKey !== JSON.stringify(row.order) ||
                    detail?.completion?.completed !== false)
                }
                prepaidClosed={Boolean(row.prepaidClosedAt)}
                followUp={journey === "returning" || journey === "settlement" ? journey : undefined}
                showRoute={routeInHeading && !deliveryStageSummary}
                deliveryStage={deliveryStageSummary}
                courierHandoff={courierView && row.dispatch?.state === "assigned"}
                showCourier={deliveryStageSummary || courierInHeading}
                showAddressDetails={deliveryStageSummary}
                courierControl={deliveryStageSummary && row.dispatch ? (
                  <AssignedCourierFooter scope={scope} order={row.order} dispatch={row.dispatch}
                    ready={row.ready} canAssign={canAssignCourier} compactShortcut />
                ) : undefined}
                canAssign={canAssignCourier && row.ready && !row.dispatch}
              />
            ) : undefined}
            footerIdentity={!deliveryStageSummary && focusDelivery && !settlementCard && row.dispatch && row.dispatch.state !== "en_route" ? (
              <AssignedCourierFooter
                scope={scope}
                order={row.order}
                dispatch={row.dispatch}
                ready={row.ready}
                canAssign={canAssignCourier}
              />
            ) : undefined}
            heading={
              settlement?.compact ? (
                `Pedido #${protocol} · ${row.customer}`
              ) :
              <OperationalOrderHeading
                keepProtocolDetail={expandedDestination || settlementCard || (row.cancelled && readOnly)}
                name={!deliveryStageSummary && (courierView || focusDelivery) ? (
                  <CourierOrderDestination
                    address={address}
                    customer={row.customer}
                    compactSummary={courierView}
                    location={focusDelivery ? { ...scope, order: row.order } : undefined}
                    status={!headingDelivery && courierView && row.dispatch ? courierStateLabel(row.dispatch.state) : undefined}
                  />
                ) : row.customer}
                timestamp={row.cardSummary?.submittedAt}
                collapsedProtocolDetail={
                  !deliveryStageSummary && (row.cancelled || (!courierView && focusDelivery)) && row.dispatch?.assignedName.trim()
                    ? <CourierIdentity name={row.dispatch.assignedName} />
                    : undefined
                }
              />
            }
            tools={
              !focusDelivery && <>
                <OperationalOrderContact
                  credential={scope.credential}
                  unit={scope.unit}
                  order={row.order}
                  protocol={row.number}
                />
              </>
            }

            secondaryTools={
              !row.cancelled && (
                <ProductionPrintControl
                  attendance
                  credential={scope.credential}
                  unit={scope.unit}
                  order={row.order}
                  preliminary={journey === "received"}
                  presentation="menu"
                />
              )
            }
            footerAction={settlementCard ? undefined : footerAction}
            showCollapsedPrimaryAction={!readOnly && !row.cancelled && !courierView && journey === "received"}
            footerActionFullWidth={!row.cancelled}
            totalCents={row.totalCents}
            orderItems={
              <>
                {settlement?.compact && <CourierOrderDestination address={address} customer={row.customer}
                  showCustomer={false} location={{ ...scope, order: row.order }} />}
                {compactSettlement && outingDetails}
                {!readOnly && scope.mode === "atendimento" && row.currentDelivery &&
                  !row.cancelled && selectedKey === JSON.stringify(row.order) &&
                  ["received", "preparing", "ready"].includes(journey ?? "") && (
                    <OrderActionsMenu scope={scope} order={row.order} placement="primary" deliveryRevision />
                  )}
                {focusDelivery && row.dispatch?.state === "assigned" && !courierView && !deliveryStageSummary ? (
                  <DeliveryLocationControl
                    scope={scope}
                    order={row.order}
                    address={address}
                    placement="destination"
                    routeBlocked={Boolean(row.dispatch?.issue)}
                    routeInHeading={routeInHeading}
                  />
                ) : !focusDelivery && courierView && !row.cancelled &&
                  row.dispatch && row.dispatch.state !== "delivered" && !row.dispatch.issue ? (
                    <DeliveryRouteControl address={address} />
                  ) : null}
                <PaperPreparationChecklist
                  credential={scope.credential}
                  unit={scope.unit}
                  order={row.order}
                  presentation="items"
                  showCourierIdentity={false}
                  enabled={
                    !readOnly &&
                    !row.cancelled &&
                    (["preparing", "ready"].includes(journey ?? "") ||
                      (!journey && row.dispatch?.state === "assigned"))
                  }
                  phase={journey === "preparing" ? "preparing" : "handoff"}
                  fallback={
                    scope.unit === "matriz" && !readOnly ? (
                      <ChangesOrderItemsSection
                        scope={scope}
                        order={row.order}
                        actions={courierView || focusDelivery ? undefined : (
                          <OrderSectionActions
                            scope={scope}
                            order={row.order}
                            disabled={row.cancelled}
                          />
                        )}
                        count={
                          row.cardSummary?.itemCount ??
                          row.items.reduce((sum, item) => sum + item.quantity, 0)
                        }
                        open={
                          deferDeliveryItems ? undefined : selected?.source === source &&
                          selectedKey === JSON.stringify(row.order)
                        }
                        onOpenChange={deferDeliveryItems ? undefined : () => onSelect(row, source, position)}
                      />
                    ) : (
                      <KnownOrderItemsSection
                        items={row.items}
                        count={row.cardSummary?.itemCount}
                        open={
                          deferDeliveryItems ? undefined : selected?.source === source &&
                          selectedKey === JSON.stringify(row.order)
                        }
                        onOpenChange={deferDeliveryItems ? undefined : () => onSelect(row, source, position)}
                      />
                    )
                  }
                />
              </>
            }

            actions={
              <OrderActionsMenu
                scope={scope}
                order={row.order}
                hideEditAction
                readOnly={readOnly}
                deliverySettlement={row.dispatch?.state === "delivered" && Boolean(row.dispatch.storeReturn)}
                deliveryChecklistShortcut={row.currentDelivery && !row.cancelled
                  ? onOpen => <DeliveryChecklistShortcut scope={scope} order={row.order} journey={journey} onOpen={onOpen} />
                  : undefined}
                journeyOperations={step => {
                  if (row.cancelled) return null;
                  if (step === "entry" && !readOnly && row.order.kind === "presencial") {
                    return <BalcaoOrderConfirmation scope={scope} pedidoId={row.order.pedidoId} />;
                  }
                  return ["conference", "departure", "delivery", "settlement"].includes(step) && row.currentDelivery
                    ? <DispatchControl credential={scope.credential} unit={scope.unit} order={row.order}
                        showProgress={false} showHistory={false} showChanges={false} showPayment={false}
                        returnOnly={step === "settlement"} />
                    : null;
                }}
                journeyChecks={step => step === "departure" && row.currentDelivery
                  ? <DeliveryChecklists scope={scope} order={row.order} journey={journey} departureOnly />
                  : null}
                deliveryDetails={focusDelivery ? {
                  canChangeCourier: scope.mode === "atendimento" && row.dispatch?.state === "assigned" && row.ready,
                  info: (
                    <div className="space-y-2 text-sm">
                      <p className="font-semibold">Pedido {row.number}</p>
                      {facts.phone && <OperationalOrderPhoneLink phone={facts.phone}
                        displayPhone={formatExistingBrazilianPhone(facts.phone)} />}
                      {facts.submittedAt !== undefined && <p>Registrado em {formatOperationalOrderTime(facts.submittedAt, Date.now())}</p>}
                      {facts.attendant && <p>Atendimento · {facts.attendant.name}</p>}
                      {facts.conference && (
                        <p>Conferência · {facts.conference.kind === "pending" ? "Pendente" : facts.conference.actor?.name ?? "Conferido"}</p>
                      )}
                      <DeliveryLocationControl scope={scope} order={row.order} placement="menu" />
                    </div>
                  ),
                  payment: (
                    <>
                      <OrderFinancialBreakdown
                        charges={facts.charges}
                        paymentComplete={isOrderPaymentComplete(
                          facts.payment,
                          facts.deliveryPayment,
                        )}
                      />
                      {facts.deliveryPayment && <OrderDeliveryPayment payment={facts.deliveryPayment} />}
                    </>
                  ),
                  message: statusMessage,
                } : undefined}
                deliveryControl={
                  !row.cancelled && !readOnly && (row.ready || row.dispatch)
                    ? (close, onBusyChange) => (
                        <DispatchControl
                          credential={scope.credential}
                          unit={scope.unit}
                          order={row.order}
                          showChanges={false}
                          showProgress={false}
                          showHistory={false}
                          showPayment={false}
                          onReasonSaved={close}
                          onBusyChange={onBusyChange}
                          inlineHandoff
                          courierDialog
                        />
                      )
                    : undefined
                }
              />
            }

            sections={
              <>
                {!focusDelivery && statusMessage}
                {readySummary ? (
                  <OrderDeliveryDestination scope={scope} order={row.order} address={row.destination ?? undefined} />
                ) : !focusDelivery && scope.mode !== "delivery" && (
                  <OrderDeliveryDestination scope={scope} order={row.order} address={row.destination ?? undefined}
                    preparingFallback={
                      <InlineOrderSection title="Entrega" summary={row.destination?.bairro}
                        actions={!readOnly ? <OrderFulfillmentControl scope={scope} order={row.order} /> : undefined}>
                        <OperationalOrderAddress address={row.destination} />
                      </InlineOrderSection>
                    }
                  />
                )}
                {!courierInHeading && !focusDelivery && !readOnly &&
                  (journey === "ready" ||
                  (row.ready ||
                    row.dispatch ||
                    row.cardSummary?.conference?.kind === "preparation")) && (
                    <CourierOrderIdentity
                      scope={scope}
                      order={row.order}
                      ready={journey === "ready"}
                      name={
                        courierNames[JSON.stringify(row.order)] ??
                        row.dispatch?.assignedName
                      }
                    />
                  )}
              </>
            }
            paymentControl={(onBusyChange) => (
              <OrderPaymentDetails
                scope={scope}
                order={row.order}
                onBusyChange={onBusyChange}
                showReceive={!readOnly}
              />
            )}
            facts={readySummary ? { ...facts, conference: undefined } : courierView && !focusDelivery
              ? { ...facts, conference: undefined, attendant: undefined }
              : journey === "ready" && row.currentDelivery && !readOnly && facts.conference?.kind === "pending"
              ? { ...facts, conference: undefined }
              : facts}
            accountHistory={
              <DispatchOrderHistory scope={scope} order={row.order} />
            }
            operational
          />
          );
  });
  if (inQueueGrid) return <>{cards}</>;
  return (
    <OrderQueueGrid className={courierView ? "[&_[data-order-card-header-address]]:hidden" : undefined}>
      {cards}
    </OrderQueueGrid>
  );
}

export function OrderDeliveryDestination({ scope, order, address, preparingFallback }: {
  scope: Scope; order: BasketOrder; address?: OrderCardSummary["deliveryAddress"]; preparingFallback?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const card = useOrderCardControls();
  if (preparingFallback && !card?.preparingDeliverySummary) return preparingFallback;
  return <>
    <Button type="button" variant="orderOutline" className="min-h-11 w-full px-2 text-xs font-semibold" onClick={() => setOpen(true)}>Entrega</Button>
    <OperationalDialog open={open} title="Entrega" onClose={() => setOpen(false)}>
      {open && <div className="space-y-3"><OperationalOrderAddress address={address ?? (preparingFallback ? card?.deliveryAddress : undefined)} /><OrderFulfillmentControl scope={scope} order={order} /></div>}
    </OperationalDialog>
  </>;
}

function ReadyDepartureNotice({ scope, order }: { scope: Scope; order: BasketOrder }) {
  const data = useQuery(api.operations.dispatch.detail, { ...scope, order });
  const cash = useQuery(cashHandoffDetail, scope.unit === "matriz" ? { credential: scope.credential, unit: scope.unit, order } : "skip");
  const [open, setOpen] = useState(false);
  const terminalBlocked = data?.ready && data.dispatch?.state === "assigned" && data.terminalBlocked;
  const cashBlocked = cash?.required && cash.blocked;
  if (!data || data.cancelled || (!terminalBlocked && !cashBlocked)) return null;
  return (
    <div data-ready-departure-notice className="min-w-0 border-t px-3 py-2 text-[length:var(--catalog-text-sm)]">
      <div role="status" className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <div className="grid min-w-0 gap-1">
          {terminalBlocked && <OrderCardStatus tone="warning">Maquineta pendente</OrderCardStatus>}
          {cashBlocked && <OrderCardStatus tone="warning">Troco pendente · {formatPaymentCents(cash.changeCents)}</OrderCardStatus>}
        </div>
        <Button type="button" variant="ghost" className="min-h-11 px-0 underline" onClick={() => setOpen(true)}>Ver pendência</Button>
      </div>
      <OperationalDialog open={open} title="Checklists da ficha" onClose={() => setOpen(false)}>
        {open && <DeliveryChecklists scope={scope} order={order} journey="ready" />}
      </OperationalDialog>
    </div>
  );
}

function ReadyQueueStatus({ scope, order, released, assigned }: {
  scope: Scope; order: BasketOrder; released: boolean; assigned: boolean;
}) {
  const mobileReady = useMobileReadySummary();
  const conference = useQuery(api.operations.fulfillment.detail,
    released ? "skip" : { credential: scope.credential, unit: scope.unit, order },
  );
  if (!released && (conference === undefined || conference?.cancelled)) return null;
  const confirmed = released || Boolean(conference?.confirmed && !conference.changed &&
    !conference.correctionsPending && !conference.problemRoutingRequired);
  if (mobileReady) return <ReadyConferenceStatus credential={scope.credential} unit={scope.unit} order={order}
    released={released} assigned={assigned} confirmed={confirmed} />;
  if (!confirmed) return <OrderCardStatus compact={mobileReady} tone="warning">A conferir</OrderCardStatus>;
  if (assigned && !mobileReady) return null;
  return <OrderCardStatus compact={mobileReady} tone="neutral">{assigned ? "Aguardando saída" : "Aguardando entregador"}</OrderCardStatus>;
}

function useDepartureChecklist(scope: Scope, order: BasketOrder, enabled = true) {
  const data = useQuery(api.operations.dispatch.detail, enabled ? { ...scope, order } : "skip");
  const cashReady = data?.departureCashBlocked === false || scope.unit !== "matriz";
  return { data, cashReady };
}

export function selectedPaymentLabel(payment: {
  method: "cash" | "pix" | "credit" | "debit";
  portions?: { method: "cash" | "pix" | "credit" | "debit"; amountCents: number }[];
} | null | undefined) {
  if (!payment) return;
  const labels = { cash: "Dinheiro", pix: "Pix", credit: "Cartão de crédito", debit: "Cartão de débito" };
  return payment.portions?.length
    ? payment.portions.map((part) => `${labels[part.method]} ${formatPaymentCents(part.amountCents)}`).join(" + ")
    : labels[payment.method];
}

function DepartureChecklistBadge({ scope, order, courierHandoff = false }: {
  scope: Scope; order: BasketOrder; courierHandoff?: boolean;
}) {
  const { data, cashReady } = useDepartureChecklist(scope, order);
  const terminalBlocked = Boolean(data?.terminalBlocked && data.ready && !data.cancelled &&
    data.dispatch?.state === "assigned" && !data.dispatch.issue);
  const otherStatus = (() => {
    if (courierHandoff && !data)
      return <OrderCardStatus tone="neutral">Antes de sair</OrderCardStatus>;
    if (courierHandoff && data?.handoff?.refused)
      return <OrderCardStatus tone="warning">A corrigir</OrderCardStatus>;
    if (courierHandoff && data?.courierCorrections?.length)
      return <OrderCardStatus tone="neutral">Nova conferência</OrderCardStatus>;
    if (courierHandoff && !data?.handoff?.confirmed)
      return <OrderCardStatus tone="neutral">Aguardando recebimento</OrderCardStatus>;
    if (data?.courierEligible === false)
      return <OrderCardStatus tone="warning">Entregador indisponível</OrderCardStatus>;
    if (data?.sachets && !data.sachets.check?.confirmed)
      return <OrderCardStatus tone="warning">Sachês pendentes</OrderCardStatus>;
    if (!terminalBlocked && data?.departureBalance && data.ready && !data.cancelled && !data.dispatch?.issue &&
        data.handoff?.confirmed && cashReady)
      return <OrderCardStatus tone="success">Saída liberada</OrderCardStatus>;
    return <OrderCardStatus tone="neutral">Aguardando saída</OrderCardStatus>;
  })();
  return (
    <>
      {otherStatus}
      {terminalBlocked && (
        <OrderCardStatus tone="warning">Maquineta pendente · Saída bloqueada</OrderCardStatus>
      )}
    </>
  );
}

type DeliveryChecklistProps = {
  scope: Scope;
  order: BasketOrder;
  journey?: DeliveryJourneyStage;
};

function deliveryChecklistState(
  data: NonNullable<ReturnType<typeof useDepartureChecklist>["data"]>,
  cashReady: boolean,
  journey?: DeliveryJourneyStage,
) {
  const dispatch = data.dispatch;
  const departed = Boolean(dispatch?.departed);
  const delivered = dispatch?.state === "delivered";
  const prepared = Boolean(data.ready || departed ||
    data.historyPrelude?.initial.some(step => step.icon === "ready"));
  const returned = Boolean(dispatch?.storeReturn);
  const paid = data.paymentProgress?.balanceCents === 0 && Boolean(data.paymentProgress.confirmed);
  const showSachets = data.ready && !data.cancelled && dispatch?.state === "assigned" ? data.sachets : undefined;
  const checks = {
    accepted: journey !== "received",
    address: Boolean(data.destination?.logradouro && data.destination?.numero),
    payment: Boolean(data.payment?.method || paid),
    prepared,
    released: Boolean(data.ready || departed),
    assigned: Boolean(dispatch && data.courierEligible !== false),
    received: Boolean(data.handoff?.confirmed || departed),
    terminal: departed || Boolean(data.departureBalance && !data.terminalBlocked),
    cash: departed || cashReady,
    sachets: !showSachets || Boolean(showSachets.check?.confirmed && !showSachets.check.adjustment),
    delivered,
    paid,
    returned,
    settled: Boolean(data.prepaidClosedAt || data.paymentProgress?.checkedAt),
  };
  const active = journey === "returning" || journey === "settlement" || journey === "completed" ? 4
    : journey === "received" || journey === "preparing" || (journey !== "ready" && !prepared && !dispatch) ? 0
    : !departed && (!dispatch || !data.ready) ? 1
    : !departed ? 2
    : !delivered || (!paid && !returned) ? 3 : 4;
  const pending = [
    [checks.accepted, checks.address, checks.payment, checks.prepared],
    [checks.released, checks.assigned],
    [checks.received, checks.terminal, checks.cash, checks.sachets],
    [checks.delivered, checks.paid],
    [checks.returned, checks.settled],
  ][active].some(checked => !checked);
  return { active, checks, pending, departed, showSachets };
}

function DeliveryChecklistPending({ scope, order, journey, descriptionId }: DeliveryChecklistProps & { descriptionId: string }) {
  const { data, cashReady } = useDepartureChecklist(scope, order, journey !== "received");
  const pending = journey === "received" || (data && !data.cancelled && deliveryChecklistState(data, cashReady, journey).pending);
  return <>
    {pending && <span data-checklist-pending aria-hidden="true" className="absolute right-2 top-2 size-2 rounded-full bg-amber-600 ring-2 ring-background dark:bg-amber-400" />}
    <span id={descriptionId} className="sr-only">{pending ? "Pendências nesta etapa" : null}</span>
  </>;
}

export function DeliveryChecklistShortcut({ onOpen, ...props }: DeliveryChecklistProps & { onOpen?: () => void }) {
  const [open, setOpen] = useState(false);
  const descriptionId = useId();
  return <>
    <Button type="button" variant="ghost" size="icon" title="Checklists da ficha" aria-haspopup="dialog"
      aria-label="Checklists da ficha" aria-describedby={descriptionId}
      aria-expanded={onOpen ? undefined : open} className="relative size-11 shrink-0 rounded-full" onClick={onOpen ?? (() => setOpen(true))}>
      <ClipboardCheck className="size-5" aria-hidden="true" />
      <OperationalActionReadBoundary fallback={<span id={descriptionId} />}>
        <DeliveryChecklistPending {...props} descriptionId={descriptionId} />
      </OperationalActionReadBoundary>
    </Button>
    <OperationalDialog open={open} title="Checklists da ficha" onClose={() => setOpen(false)}>
      {open && <OperationalActionReadBoundary fallback={<p role="alert">Não foi possível consultar os checklists.</p>}>
        <DeliveryChecklists {...props} />
      </OperationalActionReadBoundary>}
    </OperationalDialog>
  </>;
}

function DeliveryChecklists({ scope, order, journey, departureOnly }: DeliveryChecklistProps & { departureOnly?: boolean }) {
  const { data, cashReady } = useDepartureChecklist(scope, order);
  if (!data) return <p role="status">Carregando checklists…</p>;
  const dispatch = data.dispatch;
  const { active, checks, departed, showSachets } = deliveryChecklistState(data, cashReady, journey);
  const terminalStatus = data.terminalBlocked
    ? data.terminalAcceptancePending ? "Aguardando aceite do entregador" : "Aguardando registro do Caixa"
    : data.terminalRequired || (departed && data.equipment?.length)
      ? "Registrada pelo Caixa"
      : data.departureBalance || departed
        ? "Dispensada · pedidos pagos"
        : "Aguardando designação";
  const titleTone = (title: string, index: number) => active < index
    ? <span className="text-muted-foreground">{title}</span> : title;
  return (
    <div key={active} className="space-y-1">
      {!departureOnly && <InlineOrderSection title="Aceite e preparo" defaultOpen={active === 0}>
        <DepartureCheckRow label="Pedido aceito" checked={checks.accepted} />
        <DepartureCheckRow label="Endereço da entrega informado" checked={checks.address} />
        <DepartureCheckRow label="Forma de pagamento informada" checked={checks.payment}
          status={selectedPaymentLabel(data.selectedPayment)} />
        <DepartureCheckRow label="Itens preparados" checked={checks.prepared} />
      </InlineOrderSection>}
      {!departureOnly && <InlineOrderSection title="Conferência" titleContent={titleTone("Conferência", 1)} defaultOpen={active === 1}>
        <DepartureCheckRow label="Itens conferidos e pedido liberado" checked={checks.released} />
        <DepartureCheckRow label="Entregador designado"
          checked={checks.assigned}
          status={data.courierEligible === false ? "Entregador indisponível" : dispatch?.assignedName} />
      </InlineOrderSection>}
      <InlineOrderSection title={departureOnly ? "Conferência de saída" : "Antes de sair"}
        titleContent={titleTone(departureOnly ? "Conferência de saída" : "Antes de sair", 2)} defaultOpen={departureOnly || active === 2}>
        {data.selectedPayment && <DepartureCheckRow label="Forma escolhida" checked status={selectedPaymentLabel(data.selectedPayment)} />}
        {data.paymentProgress?.balanceCents > 0 && <p>A cobrar · {formatPaymentCents(data.paymentProgress.balanceCents)}</p>}
        {showSachets && dispatch && (
          <SachetDepartureChecklist
            key={`${dispatch.version}:${showSachets.version}:${showSachets.mayonnaise.count}:${showSachets.ketchup.count}`}
            scope={{ credential: scope.credential, unit: scope.unit }}
            order={order} sachets={showSachets} dispatchVersion={dispatch.version} disabled={Boolean(dispatch.issue)}
          />
        )}
        <DepartureCheckRow label="Pedido recebido pelo entregador" checked={checks.received} />
        <DepartureCheckRow label="Maquineta" checked={checks.terminal} status={terminalStatus} />
        <DepartureCheckRow label="Liberação do Caixa" checked={checks.cash} />
        {data.departureBalance && (
          <p role="status">{data.departureBalance.orders > 0
            ? `${data.departureBalance.orders} pedido(s) com saldo · ${(data.departureBalance.cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`
            : "Todos os pedidos da saída estão pagos."}</p>
        )}
      </InlineOrderSection>
      {!departureOnly && <InlineOrderSection title="Entrega e recebimento" titleContent={titleTone("Entrega e recebimento", 3)} defaultOpen={active === 3}>
        <DepartureCheckRow label="Entrega ao cliente" checked={checks.delivered} />
        <DepartureCheckRow label="Pagamento quitado" checked={checks.paid} />
      </InlineOrderSection>}
      {!departureOnly && <InlineOrderSection title="Retorno e acerto" titleContent={titleTone("Retorno e acerto", 4)} defaultOpen={active === 4}>
        <DepartureCheckRow label="Volta à loja" checked={checks.returned} />
        <DepartureCheckRow
          label={data.prepaidClosedAt ? "Pago antes da saída" : "Acerto conferido pelo Caixa"}
          checked={checks.settled}
        />
      </InlineOrderSection>}
    </div>
  );
}

function courierStateLabel(state: "assigned" | "en_route" | "delivered" | undefined) {
  if (state === "delivered") return "Entregue";
  if (state === "en_route") return "A caminho";
  return state === "assigned" ? "Aguardando saída" : "Aguardando entregador";
}

type CourierStatus =
  | ReturnType<typeof courierStateLabel>
  | ReturnType<typeof courierState>;

function courierStatusTone(status: CourierStatus): OrderCardStatusTone {
  if (status === "Entregue" || status === "Concluído" || status === "Retorno confirmado") {
    return "success";
  }
  if (status === "Pedido cancelado") return "danger";
  if (status === "Aguardando entregador" || status === "Aguardando recebimento") {
    return "warning";
  }
  if (status === "Acerto pendente") return "warning";
  return "neutral";
}

function DeliveryStageRoute({ scope, order, address }: {
  scope: Scope;
  order: BasketOrder;
  address: OrderCardSummary["deliveryAddress"];
}) {
  const data = useQuery(api.operations.deliveryCorrections.detail, { ...scope, order });
  const point = data?.approved?.point;
  if (!point && (!address?.logradouro.trim() || !address.bairro.trim())) return null;
  return <div data-delivery-stage-route><DeliveryRouteControl address={address} point={point} inline /></div>;
}

type PaperPreparationApi = ApiFromModules<{
  paper: typeof import("@/convex/operations/paperPreparation");
}>["paper"];
const stageConferenceDetail = makeFunctionReference<
  "query",
  PaperPreparationApi["detail"]["_args"],
  PaperPreparationApi["detail"]["_returnType"]
>("operations/paperPreparation:detail");

function DeliveryStageConference({ scope, order, total, released, confirmed, showItemCount }: {
  scope: Scope;
  order: BasketOrder;
  total: number;
  released: boolean;
  confirmed: boolean;
  showItemCount: boolean;
}) {
  const card = useOrderCardControls();
  const pending = card?.deliveryStageHasCorrection;
  const complete = released && confirmed && !pending;
  const detail = useQuery(stageConferenceDetail,
    complete ? "skip" : { credential: scope.credential, unit: scope.unit, order, readyHandoff: true });
  const itemCount = detail?.items.length ?? total;
  const checked = complete ? itemCount : detail?.items.filter(item => item.handoffChecked).length ?? 0;
  return (
    <span className="flex-wrap" data-delivery-stage-conference data-conference-complete={itemCount > 0 && checked === itemCount && !pending}>
      <strong>Itens do pedido{showItemCount && card?.itemCount !== undefined && ` · ${formatItemCount(card.itemCount)}`}</strong>
      <span role="status">{checked} de {itemCount}{itemCount > 0 && (itemCount === 1 ? " conferido" : " conferidos")}</span>
    </span>
  );
}

function CourierCardHeading({
  address,
  location,
  dispatch,
  settlementComplete,
  prepaidClosed,
  followUp,
  showRoute,
  deliveryStage = false,
  courierHandoff = false,
  showCourier,
  showAddressDetails = false,
  courierControl,
  canAssign,
}: {
  address: OrderCardSummary["deliveryAddress"];
  location: Scope & { order: BasketOrder };
  dispatch: Row["dispatch"];
  settlementComplete: boolean;
  prepaidClosed: boolean;
  followUp?: "returning" | "settlement";
  showRoute: boolean;
  deliveryStage?: boolean;
  courierHandoff?: boolean;
  showCourier: boolean;
  showAddressDetails?: boolean;
  courierControl?: ReactNode;
  canAssign: boolean;
}) {
  const data = useQuery(api.operations.deliveryCorrections.detail,
    showRoute || showAddressDetails && dispatch?.state === "assigned" ? location : "skip");
  const status = courierStateLabel(dispatch?.state);
  const reference = data?.approved?.reference || address?.referencia;
  const courier = showCourier && (courierControl ?? (canAssign ? (
    <CourierAssignment scope={location} order={location.order} version={dispatch?.version}
      currentId={dispatch?.assignedTo} currentName={dispatch?.assignedName} presentation="shortcut" compactShortcut={deliveryStage} />
  ) : (
    <CourierIdentity name={dispatch?.assignedName || "Sem entregador"} />
  )));
  return (
    <div className="min-w-0 space-y-1">
      {showAddressDetails && (address?.complemento || reference) &&
        <p data-delivery-stage-address-detail>{[address?.complemento, reference].filter(Boolean).join(" · ")}</p>}
      {deliveryStage ? <div data-delivery-stage-courier-row>
        {courier && (dispatch || canAssign) && <div data-delivery-courier-heading>{courier}</div>}
        <OrderCardStatus tone={courierStatusTone(status)}>{status}</OrderCardStatus>
      </div> : <>
      <div data-delivery-departure-heading={showRoute || undefined} className={`flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 ${settlementComplete ? "" : "justify-between"}`}>
        {showRoute || courierHandoff ? (
          <DepartureChecklistBadge scope={{ credential: location.credential, unit: location.unit, mode: location.mode }}
            order={location.order} courierHandoff={courierHandoff} />
        ) : followUp ? (
          <OperationalQueueBadge stage={followUp} label={followUp === "returning" ? "Aguardando volta à loja" : "Acerto pendente"} />
        ) : <OrderCardStatus tone={courierStatusTone(status)}>{status}</OrderCardStatus>}
        {settlementComplete && (
          <OrderCardStatus tone="success">{prepaidClosed ? "Pago antes da saída" : "Acerto conferido"}</OrderCardStatus>
        )}
        {showRoute && <DeliveryRouteControl address={address} point={data?.approved?.point} inline />}
      </div>
      {courier && <div data-delivery-courier-heading className="min-w-0 text-[length:var(--catalog-text-sm,15px)] font-semibold">{courier}</div>}
      </>}
    </div>
  );
}

export function CourierOrderDestination({
  address,
  customer,
  status,
  location,
  compactSummary = false,
  showCustomer = true,
}: {
  address: OrderCardSummary["deliveryAddress"];
  customer: string;
  status?: ReturnType<typeof courierStateLabel>;
  location?: Scope & { order: BasketOrder };
  compactSummary?: boolean;
  showCustomer?: boolean;
}) {
  const card = useOrderCardControls();
  const data = useQuery(api.operations.deliveryCorrections.detail, !compactSummary && location ? location : "skip");
  const reference = data?.approved?.reference || address?.referencia;
  return (
    <span className="block min-w-0 space-y-1 break-words">
      {status && <OrderCardStatus tone={courierStatusTone(status)}>{status}</OrderCardStatus>}
      {showCustomer && <span data-delivery-customer className="block text-[length:calc(1.2*var(--catalog-text-lg,20px))] font-extrabold leading-tight">
        {customer.trim() || "Consumidor final"}
      </span>}
      {compactSummary ? (
        !card?.detailsOpen && address?.bairro && (
          <span className="block text-[length:var(--catalog-text-sm)] font-medium">{address.bairro}</span>
        )
      ) : address ? (
        <span className="block [&_[data-order-card-address-compact]]:whitespace-normal [&_[data-order-card-address-compact]]:font-semibold [&_[data-order-card-address-compact]]:text-[length:calc(0.8*var(--catalog-text-lg,20px))]">
          <OperationalOrderAddress address={address} compact />
        </span>
      ) : (
        <span className="block">Endereço pendente</span>
      )}
      {!compactSummary && address?.complemento && (
        <span className="block text-[length:var(--catalog-text-sm)] font-medium">
          {address.complemento}
        </span>
      )}
      {!compactSummary && reference && (
        <span className="block text-[length:var(--catalog-text-sm)] font-medium">
          {reference}
        </span>
      )}
    </span>
  );
}
const Rows = DispatchRows;

function CourierRouteOrder({
  scope,
  order,
  onNext,
}: {
  scope: Scope;
  order: BasketOrder;
  onNext?: () => void;
}) {
  const detail = useQuery(api.operations.dispatch.detail, { ...scope, order });
  const [expanded, setExpanded] = useState(true);
  if (!detail) return <p role="status">Carregando pedido…</p>;
  const row = { ...detail, order };
  return (
    <>
      <DispatchRows
        rows={[row]}
        scope={scope}
        source="route"
        detail={detail}
        selected={expanded ? { row, source: "route", position: 0 } : null}
        onSelect={() => setExpanded((value) => !value)}
      />
      {onNext && detail.dispatch?.state === "delivered" &&
        !detail.dispatch.storeReturn && detail.paymentProgress.balanceCents === 0 && (
          <Button type="button" className="min-h-11 w-full" onClick={onNext}>
            Ver próxima parada
          </Button>
        )}
    </>
  );
}
function AssignedPage({
  scope,
  state,
  selected,
  detail,
  onSelect,
  cursor = null,
  onEmpty,
  filters,
  parentNoticeScope,
  search,
  courierHomeStage,
  onOpenSettlement,
  previousOutings = [],
}: {
  scope: Scope;
  state: DispatchState;
  selected: DispatchSelection | null;
  detail?: FunctionReturnType<typeof api.operations.dispatch.detail>;
  onSelect: (row: Row, source: string, position: number) => void;
  cursor?: string | null;
  onEmpty?: (key: string, empty: boolean) => void;
  filters: Filter;
  parentNoticeScope?: QueueNoticeScope;
  search: string;
  courierHomeStage?: CourierHomeStage;
  onOpenSettlement?: () => void;
  previousOutings?: string[];
}) {
  const orderBy = useContext(OrderQueueOrderingScope);
  const [more, setMore] = useState<string | null>(null);
  const data = useQuery(api.operations.dispatch.list, {
    ...scope,
    state,
    filters,
    ...(search.trim() ? { search } : {}),
    ...(orderBy ? { orderBy } : {}),
    paginationOpts: { numItems: 20, cursor, ...(orderBy && more ? { endCursor: more } : {}) },
  });
  const emptyPage = data?.page.length === 0;
  const continuation = data?.isDone === false && data.continueCursor !== cursor
    ? data.continueCursor || null
    : null;
  const skipEmpty = state === "en_route" && emptyPage;
  const nextCursor = more ?? (skipEmpty ? continuation : null);
  const checkNextPage = skipEmpty && nextCursor !== null;
  useQueueRowsViewed(
    { ...scope, context: "dispatch", filters },
    state,
    data?.page.map((row) => row.noticeToken),
  );
  useQueueRowsViewed(
    parentNoticeScope ?? null,
    state === "delivered" ? "returning" : "delivery",
    data?.page.map((row) => row.noticeToken),
  );
  useEffect(() => {
    if (!checkNextPage)
      onEmpty?.(`assigned:${state}`, !!data?.isDone && emptyPage);
  }, [checkNextPage, data?.isDone, emptyPage, onEmpty, state]);
  if (!data) return <p role="status">Carregando...</p>;
  const rows = courierHomeStage === "settlement" ? data.page.filter((row) =>
    !row.dispatch?.outingKey || !previousOutings.includes(row.dispatch.outingKey)) : data.page;
  const nextOutings = courierHomeStage === "settlement" ? [
    ...previousOutings,
    ...rows.flatMap((row) => !row.cancelled && row.dispatch?.outingKey ? [row.dispatch.outingKey] : []),
  ] : previousOutings;
  return (
    <>
      <Rows
        rows={rows}
        source={`assigned:${state}:${cursor ?? "first"}`}
        queueStatus={operationalQueueStatus(state)}
        journey={state === "delivered" ? "returning" : undefined}
        scope={scope}
        selected={selected}
        detail={detail}
        onSelect={onSelect}
        courierHomeStage={courierHomeStage}
        onOpenSettlement={onOpenSettlement}
      />
      {nextCursor !== null ? (
        <AssignedPage
          key={nextCursor}
          search={search}
          scope={scope}
          state={state}
          selected={selected}
          detail={detail}
          onSelect={onSelect}
          cursor={nextCursor}
          onEmpty={checkNextPage ? onEmpty : undefined}
          filters={filters}
          parentNoticeScope={parentNoticeScope}
          courierHomeStage={courierHomeStage}
          onOpenSettlement={onOpenSettlement}
          previousOutings={nextOutings}
        />
      ) : continuation !== null ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full"
          onClick={() => setMore(continuation)}
        >
          Carregar mais
        </Button>
      ) : null}
    </>
  );
}
function ReadyPage({
  scope,
  origin,
  selected,
  detail,
  onSelect,
  cursor = null,
  onEmpty,
  filters,
  parentNoticeScope,
  search,
}: {
  scope: Scope;
  origin: "catalog" | "pdv";
  selected: DispatchSelection | null;
  detail?: FunctionReturnType<typeof api.operations.dispatch.detail>;
  onSelect: (row: Row, source: string, position: number) => void;
  cursor?: string | null;
  onEmpty: (key: string, empty: boolean) => void;
  filters: Filter;
  parentNoticeScope?: QueueNoticeScope;
  search: string;
}) {
  const data = useQuery(api.operations.dispatch.ready, {
      ...scope,
      origin,
      filters,
      ...(search.trim() ? { search } : {}),
      paginationOpts: { numItems: 20, cursor },
    }),
    [more, setMore] = useState<string | null>(null);
  useQueueRowsViewed(
    { ...scope, context: "dispatch", filters },
    "assigned",
    data?.page.map((row) => row.noticeToken),
  );
  useQueueRowsViewed(
    parentNoticeScope ?? null,
    "delivery",
    data?.page.map((row) => row.noticeToken),
  );
  useEffect(() => {
    if (cursor === null)
      onEmpty(`ready:${origin}`, !!data?.isDone && data.page.length === 0);
  }, [cursor, data, onEmpty, origin]);
  if (!data) return <p role="status">Carregando...</p>;
  return (
    <>
      <Rows
        rows={data.page}
        source={`ready:${origin}:${cursor ?? "first"}`}
        scope={scope}
        selected={selected}
        detail={detail}
        onSelect={onSelect}
      />
      {more !== null ? (
        <ReadyPage
          search={search}
          scope={scope}
          origin={origin}
          selected={selected}
          detail={detail}
          onSelect={onSelect}
          cursor={more}
          onEmpty={onEmpty}
          filters={filters}
          parentNoticeScope={parentNoticeScope}
        />
      ) : !data.isDone ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full"
          onClick={() => setMore(data.continueCursor)}
        >
          Carregar mais
        </Button>
      ) : null}
    </>
  );
}
export function DispatchPanel({
  credential,
  unit,
  mode,
  queue,
  onQueueChange,
  onQueueOptionsChange,
  onPhoneChange,
  onConversationScopeChange,
  showQueuePicker = true,
  showStageFooter = showQueuePicker,
  showViewControl = true,
  noticeScope,
  courierHome = false,
  showCourierRoute = !courierHome,
}: {
  credential: string;
  unit: string;
  mode?: "delivery" | "atendimento";
  queue?: DispatchQueueValue;
  onQueueChange?: (queue: DispatchQueueValue) => void;
  onQueueOptionsChange?: (options: readonly DispatchQueueOption[]) => void;
  onPhoneChange?: (phone: string | undefined) => void;
  onConversationScopeChange?: (scope: DispatchConversationScope) => void;
  showQueuePicker?: boolean;
  showStageFooter?: boolean;
  showViewControl?: boolean;
  noticeScope?: QueueNoticeScope;
  courierHome?: boolean;
  showCourierRoute?: boolean;
}) {
  return (
    <TrackingBoundary key={`${credential}:${unit}`} audience="operator">
      <Panel
        credential={credential}
        unit={unit}
        mode={mode}
        queue={queue}
        onQueueChange={onQueueChange}
        onQueueOptionsChange={onQueueOptionsChange}
        onPhoneChange={onPhoneChange}
        onConversationScopeChange={onConversationScopeChange}
        showQueuePicker={showQueuePicker}
        showStageFooter={showStageFooter}
        showViewControl={showViewControl}
        noticeScope={noticeScope}
        courierHome={courierHome}
        showCourierRoute={showCourierRoute}
      />
    </TrackingBoundary>
  );
}
function Panel({
  credential,
  unit,
  mode,
  queue,
  onQueueChange,
  onQueueOptionsChange,
  onPhoneChange,
  onConversationScopeChange,
  showQueuePicker,
  showStageFooter,
  showViewControl,
  noticeScope,
  courierHome,
  showCourierRoute,
}: {
  credential: string;
  unit: string;
  mode?: "delivery" | "atendimento";
  queue?: DispatchQueueValue;
  onQueueChange?: (queue: DispatchQueueValue) => void;
  onQueueOptionsChange?: (options: readonly DispatchQueueOption[]) => void;
  onPhoneChange?: (phone: string | undefined) => void;
  onConversationScopeChange?: (scope: DispatchConversationScope) => void;
  showQueuePicker: boolean;
  showStageFooter: boolean;
  showViewControl: boolean;
  noticeScope?: QueueNoticeScope;
  courierHome: boolean;
  showCourierRoute: boolean;
}) {
  const { operator } = useOperatorAccess();
  const scope: Scope = {
    credential,
    unit,
    mode:
      mode ??
      (hasOperationalRole(operator, ["delivery"], unit) &&
      !hasOperationalRole(operator, ["atendente", "gerente"], unit)
        ? "delivery"
        : "atendimento"),
  };
  const [localState, setLocalState] = useState<DispatchQueueValue>("assigned");
  const { selected, setSelected, detail } = useSearchDispatchSelection(scope);
  const toggleOrder = (row: Row, source: string, position: number) =>
    setSelected((current) =>
      JSON.stringify(current?.row.order) === JSON.stringify(row.order)
        ? null
        : { row, source, position },
    );
  const requestedState = queue ?? localState;
  const state = !courierHome && requestedState === "delivered" ? "settlement" : requestedState;
  const labels = courierHome ? courierHomeQueueLabels : dispatchQueueLabels;
  const previousState = useRef(state);
  const changeQueue = (value: string) => {
    if (!labels.some(([key]) => key === value)) return;
    setSelected(null);
    setLocalState(value as DispatchQueueValue);
    onQueueChange?.(value as DispatchQueueValue);
  };
  useEffect(() => {
    if (previousState.current !== state) setSelected(null);
    previousState.current = state;
  }, [state, setSelected]);
  const [filters, setFilters] = useState<Filter>({});
  const [search, setSearch] = useState("");
  const financialMode = isManagerRole(operator?.role) ? "caixa" : scope.mode;
  useEffect(() => {
    onConversationScopeChange?.({ mode: scope.mode, financialMode, filters });
  }, [onConversationScopeChange, scope.mode, financialMode, filters]);
  const conversationSelection = (value: string): StageConversationSelection =>
    value === "settlement" || value === "finalized"
      ? {
          kind: "finance",
          view: value,
          mode: isManagerRole(operator?.role) ? "caixa" : scope.mode,
          filters,
        }
      : {
          kind: "dispatch",
          view: value as "assigned" | "en_route" | "delivered",
          mode: scope.mode,
          filters,
        };
  const stageConversation = (value: string) => {
    const option = queueOptions.find((item) => item.value === value);
    return (
      <OperationalStageConversations
        credential={credential}
        unit={unit}
        selection={conversationSelection(value)}
        label={option?.label ?? value}
        pending={Boolean(
          manualContacts?.orders.some((order) => order.dispatchQueue === value ||
            (value === "settlement" && order.dispatchQueue === "delivered")),
        )}
        disabled={option?.count === 0}
      />
    );
  };
  const manualContacts = useManualOrderContacts({ credential, unit });
  const counts = useQuery(api.operations.finance.counts, { ...scope, filters });
  const settlementComplete = useSettlementQueueCompletion(
    state === "settlement" && Object.keys(filters).length === 0 ? counts?.settlement : undefined,
    counts?.delivered,
  );
  const showCompletion = !courierHome && state === "en_route" && Object.keys(filters).length === 0 &&
    counts?.en_route === 0 && counts.delivered + counts.settlement > 0;
  const movedOutOfSelection =
    (state === "en_route" && detail?.dispatch?.state === "delivered") ||
    ((courierHome ? state === "delivered" : state === "settlement") &&
      selected?.source.startsWith("assigned:delivered:") &&
      Boolean(detail?.dispatch?.storeReturn));
  const queueSelection = movedOutOfSelection ? null : selected;
  const dispatchNoticeScope: QueueNoticeScope = {
    ...scope,
    context: "dispatch",
    filters,
  };
  const notices = useOperationalQueueNotices(dispatchNoticeScope);
  const queueOptions = useMemo(
    () =>
      labels.map(([value, label, stage]) => ({
        value,
        label,
        stage,
        // Use the same visible-order snapshot as the list for paper handoffs
        // awaiting the courier, while keeping financial archive counts intact.
        count:
          value === "assigned"
            ? (notices.data?.queues.find((item) => item.value === value)
                ?.count ?? counts?.[value])
            : value === "settlement" && counts
              ? (counts.delivered ?? 0) + (counts.settlement ?? 0)
              : counts?.[value],
        unread:
          (notices.data?.queues.find((item) => item.value === value)?.unread ??
            false) ||
          (value === "settlement" &&
            Boolean(notices.data?.queues.find((item) => item.value === "delivered")?.unread)) ||
          Boolean(
            manualContacts?.orders.some(
              (order) => order.dispatchQueue === value ||
                (value === "settlement" && order.dispatchQueue === "delivered"),
            ),
          ),
      })),
    [counts, notices.data, manualContacts, labels, courierHome],
  );
  useEffect(() => {
    onQueueOptionsChange?.(queueOptions);
  }, [onQueueOptionsChange, queueOptions]);
  const couriers = useQuery(
    api.operations.dispatch.couriers,
    scope.mode === "atendimento" ? { ...scope, includeHistory: true } : "skip",
  );
  const [emptyPages, setEmptyPages] = useState<Record<string, boolean>>({});
  const onEmpty = useCallback((key: string, empty: boolean) => {
    setEmptyPages((previous) =>
      previous[key] === empty ? previous : { ...previous, [key]: empty },
    );
  }, []);
  const empty =
    emptyPages[`assigned:${state}`] &&
    (state !== "assigned" ||
      scope.mode !== "atendimento" ||
      (emptyPages["ready:catalog"] && emptyPages["ready:pdv"]));
  useEffect(() => {
    onPhoneChange?.(selected ? detail?.phone : undefined);
  }, [selected, detail?.phone, onPhoneChange]);
  useEffect(() => () => onPhoneChange?.(undefined), [onPhoneChange]);
  const deliveryFilters = (
    <DeliveryFilters
      hideTitle
      value={filters}
      couriers={couriers}
      ownName={scope.mode === "delivery" ? operator?.name : undefined}
      onApply={(next) => {
        setFilters(next);
        setSelected(null);
        setEmptyPages({});
      }}
    />
  );
  return (
    <TrackingBoundary key={`${credential}:${unit}`} audience="operator">
      <section className="mx-auto w-full max-w-2xl space-y-3 p-3">
        {showQueuePicker && (
          <OperationalPageHeader
            level="h2"
            title="Entregas"
            queueView={showViewControl}
            titleControl={
              <OperationalQueuePicker
                title="Entregas"
                viewControl={
                  showViewControl ? <OrderQueueViewControl /> : undefined
                }
                value={state}
                onChange={changeQueue}
                groups={[{ label: "Etapas da entrega", options: queueOptions }]}
                selectedAction={stageConversation(state)}
                renderOptionAction={stageConversation}
              />
            }
          />
        )}
        {showQueuePicker && scope.mode === "atendimento" && (
          <CourierPeriodsControl scope={scope} />
        )}
        {showCourierRoute && scope.mode === "delivery" && !showCompletion &&
          (state === "assigned" || state === "en_route") && (
          <div className="space-y-2">
            {operator?.name && (
              <p className="text-[length:var(--catalog-text-sm)] font-semibold">
                {operator.name} · {operationalUnitLabel(unit)}
              </p>
            )}
            <CourierRoutePreview
              credential={credential}
              unit={unit}
              renderOrder={(order, returnOnly, onNext) => returnOnly ? null : (
                <TrackingBoundary key={JSON.stringify(order)} audience="operator">
                  <CourierRouteOrder scope={scope} order={order} onNext={onNext} />
                </TrackingBoundary>
              )}
            />
          </div>
        )}
        {!courierHome && deliveryFilters}
        {state !== "settlement" && state !== "finalized" && (
          <OperationalOrderSearch
            value={search}
            onChange={(value) => {
              setSearch(value);
              setSelected(null);
              setEmptyPages({});
            }}
          />
        )}
        {settlementComplete ? (
          <DeliveryQueueCompletion settled />
        ) : state === "settlement" || state === "finalized" ? (
          <>
          {state === "settlement" && counts?.delivered !== 0 && (
            <AssignedPage
              key={JSON.stringify(filters)}
              search={courierHome ? search : ""}
              scope={scope}
              state="delivered"
              selected={queueSelection}
              detail={detail}
              onSelect={toggleOrder}
              onEmpty={onEmpty}
              filters={filters}
              parentNoticeScope={noticeScope}
              courierHomeStage={courierHome ? "settlement" : undefined}
            />
          )}
          {(courierHome || state === "finalized" || counts?.delivered === 0 || counts?.settlement !== 0) && <FinanceQueue
            key={`${state}:${JSON.stringify(filters)}:${search}`}
            scope={{
              ...scope,
              mode: isManagerRole(operator?.role) ? "caixa" : scope.mode,
            }}
            view={state}
            filters={filters}
            parentQueueScope={dispatchNoticeScope}
            outerQueueScope={noticeScope}
            courierHome={courierHome && scope.mode === "delivery"}
          />}
          </>
        ) : showCompletion ? (
          <DeliveryQueueCompletion />
        ) : (
          <div
            key={`${state}:${JSON.stringify(filters)}:${search}`}
            className="space-y-3"
          >
            <OrderSearchVisitContext.Provider value={null}>
              <DispatchRows
                rows={[]}
                scope={scope}
                source="search"
                selected={queueSelection}
                detail={detail}
                onSelect={toggleOrder}
              />
              {state === "assigned" && scope.mode === "atendimento" && (
                <>
                  <ReadyPage
                    search={search}
                    scope={scope}
                    origin="catalog"
                    selected={selected}
                    detail={detail}
                    onSelect={toggleOrder}
                    onEmpty={onEmpty}
                    filters={filters}
                    parentNoticeScope={noticeScope}
                  />
                  <ReadyPage
                    search={search}
                    scope={scope}
                    origin="pdv"
                    selected={selected}
                    detail={detail}
                    onSelect={toggleOrder}
                    onEmpty={onEmpty}
                    filters={filters}
                    parentNoticeScope={noticeScope}
                  />
                </>
              )}
              <AssignedPage
                search={search}
                scope={scope}
                state={state}
                selected={queueSelection}
                detail={detail}
                onSelect={toggleOrder}
                onEmpty={onEmpty}
                filters={filters}
                parentNoticeScope={noticeScope}
                courierHomeStage={courierHome ? state : undefined}
                onOpenSettlement={courierHome ? () => changeQueue("settlement") : undefined}
              />
            </OrderSearchVisitContext.Provider>
            {empty && !queueSelection && (
              <p role="status" className={catalogReadingTextClassName}>
                Nenhum pedido na fila de entrega
              </p>
            )}
          </div>
        )}
        {courierHome && (
          <details className="text-sm">
            <summary className="min-h-11 content-center font-medium">Filtros</summary>
            {deliveryFilters}
          </details>
        )}
      </section>
      {showStageFooter && (
        <OperationalStageFooter
          options={queueOptions}
          value={state}
          onChange={changeQueue}
        />
      )}
    </TrackingBoundary>
  );
}

function dispatchCardFacts(row: Row): OrderCardSummary {
  return {
    customerName: row.customer,
    itemCount: row.items.reduce((sum, item) => sum + item.quantity, 0),
    itemSummary: "",
    basketNumbers: [],
    ...(row.payment ? { payment: { ...row.payment, cashChange: null } } : {}),
    ...row.cardSummary,
    phone: row.cardSummary?.phone?.trim() ? row.cardSummary.phone : row.phone,
    deliveryAddress:
      row.cardSummary?.deliveryAddress ?? row.destination ?? undefined,
  };
}
export function DispatchOrderHistory({
  scope,
  order,
}: {
  scope: Scope;
  order: BasketOrder;
}) {
  const { credential, unit, mode } = scope;
  const historyScope = { credential, unit, mode };
  return (
    <>
      <HistoryReadBoundary message="Não foi possível carregar as etapas da entrega.">
        <DispatchHistoryMilestones scope={historyScope} order={order} />
      </HistoryReadBoundary>
      <HistoryReadBoundary message="Não foi possível carregar os eventos da entrega.">
        <DispatchEvents scope={historyScope} order={order} />
      </HistoryReadBoundary>
      <HistoryReadBoundary message="Não foi possível carregar as impressões do pedido.">
        <ProductionPrintHistory credential={credential} unit={unit} order={order} />
      </HistoryReadBoundary>
      <HistoryReadBoundary message="Não foi possível carregar o histórico de pagamentos.">
        <PaymentHistory scope={historyScope} order={order} />
      </HistoryReadBoundary>
      {unit === "matriz" && (
        <HistoryReadBoundary message="Não foi possível carregar as alterações do pedido.">
          <OrderChangeHistory scope={historyScope} order={order} />
        </HistoryReadBoundary>
      )}
    </>
  );
}

function DispatchHistoryMilestones({ scope, order }: { scope: Scope; order: BasketOrder }) {
  const data = useQuery(api.operations.dispatch.detail, { ...scope, order });
  if (!data) return <p role="status">Carregando etapas da entrega...</p>;
  return (
    <>
      <OrderHistoryPrelude data={data.historyPrelude} />
      <DispatchTimeline data={data} presentation="history" />
    </>
  );
}
