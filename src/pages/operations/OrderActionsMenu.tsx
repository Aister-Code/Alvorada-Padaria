import { useReasonMedia } from "./useReasonMedia";
import { useOrderCustomerControl } from "./OrderCustomerControl";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import {
  HistoryRecord,
  HistoryGroup,
  HistoryPortalBridge,
  newestHistoryFirst,
  useCombinedHistory,
} from "./OperationalHistory";
import { AuthorizedOrderFinancialHistory } from "./OrderFinancialHistory";
import { OrderCorrectionRequest } from "./OrderCorrectionRequest";
import { OrderItemExchange } from "./OrderItemExchange";
import {
  OrderTransferDialog,
  useOrderTransfer,
  useTransferOriginRelease,
} from "./OrderTransferControl";
import { transferDetailRef } from "./orderTransferReferences";
import { useOrderSearchVisit } from "./OrderSearchContext";
import { exchangeContextRef } from "./correctionTaskReferences";
import { OperationalHistorySearch } from "./OperationalHistorySearch";
import { ReasonMediaComposer, ReasonMediaList } from "./ReasonMedia";
import { ReturnStageSummary } from "./ReturnStageSummary";
import { EditIconButton } from "@/components/ui/EditIconButton";
import {
  orderCardIconControlClassName,
  orderCardIconStrokeWidth,
} from "../catalog/_components/orderCardIconControl";
import { useContext, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "convex/react";
import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionReturnType,
} from "convex/server";
import { ConvexError } from "convex/values";
import {
  Ellipsis,
  EllipsisVertical,
  History,
  Pencil,
  Plus,
  RotateCcw,
  CircleX,
  Wallet,
  MessageSquareWarning,
  Trash2,
  ArrowRightLeft,
  MapPin,
  Bike,
  CreditCard,
  Clock3,
  ClipboardCheck,
  UserRound,
} from "lucide-react";
import { OperatorContext, OperatorDelegationContext } from "@/auth/sessionCredential";
import { hasOperationalRole, isManagerRole } from "@/convex/auth/rolePermissions";
import { api } from "@/convex/_generated/api";
import type * as ReturnApi from "@/convex/operations/returns";
import type { SectorReturnOrderRef } from "@/convex/operations/returnsContracts";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { Button } from "@/components/ui/button";
import { OperationalReasonField } from "../dashboard/_components/OperationalReasonField";
import { operationalReasonLabel } from "@/convex/operations/reasonMediaContracts";
import { OperationalActionsMenu } from "../dashboard/_components/OperationalActionsMenu";
import { OrderRequestHistoryButton } from "../dashboard/_components/OperationalRequestNavigation";
import {
  catalogReadingTextClassName,
  catalogSectionTitleClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { OperationalQueueBadge } from "../dashboard/_components/OperationalQueueBadge";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import type { FinanceScope } from "./PaymentControl";
import { OrderChangeEditor, OrderChangeHistory } from "./OrderChanges";
import { OrderDraftResume } from "./OrderDraftResume";
import { cancellationOptionsRef } from "./cancellationReferences";
import { ProductionPrintHistory } from "./ProductionPrintHistory";
import { useOrderCardControls, useOrderCardDirectAction } from "../catalog/_components/OrderSummaryCard";
import { OrderAttendant } from "../catalog/_components/OrderAttendant";
import { NativeCancelledOrderItems } from "../catalog/_components/NativeCancelledOrderItems";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { usePreparationReturnMenu } from "./ItemPreparationReturn";
import { ReturnDestinationChoices } from "./ReturnDestinationChoices";
import type { ProductionStation } from "@/convex/production/contracts";
import { sectorReturnTargetNames } from "@/convex/operations/returnsContracts";
import { catalogContactFieldClassName } from "../catalog/_components/CatalogContactFields";
import {
  AttendancePrintBoundary,
  AttendancePrintControl,
} from "./AttendancePrintControl";
import { canReadAttendancePrints } from "@/convex/operations/attendancePrintContracts";
import { DineInVisitControl } from "./DineInVisitControl";
import { dineInRefs } from "./dineInReferences";
import {
  ServiceDetails,
  OrderTimingSummary,
  ServiceTimingControl,
  useServiceStatus,
} from "../catalog/_components/OrderServiceIndicator";
import { halfGuidancePulseCss } from "../catalog/_components/halfGuidance";
import { DeliveryRefundControl } from "./DeliveryRefundControl";
import { DeliverySettlementDialog, type SettlementDialog } from "./DeliverySettlementControls";
import {
  deliveryRefundDetailRef,
  type DeliveryRefundDetails,
} from "./deliveryRefundReferences";
import { FulfillmentForm } from "./OrderFulfillmentControl";
import { DepartureTerminalControl } from "./TerminalPanel";
import { ReadyDeliveryCorrection, ReadyProblemFlag } from "../catalog-reception/ReadyDeliveryCorrection";
import { ReceivedDeliveryCorrections } from "../catalog-reception/ReceivedDelivery";
import { canManageDeliveryEstimates, DeliveryEstimateSettings } from "./DeliveryEstimateSettings";
import { OrderJourneyDialog, OrderJourneyShortcut, type JourneyActions, type JourneyChecks } from "./OrderJourney";
import { PaperPreparationChecklist } from "./PaperPreparationChecklist";
import { PaymentControl } from "./PaymentControl";
import { BalcaoOrderConfirmation } from "../presencial/BalcaoOrderConfirmation";

type Functions = ApiFromModules<{
  "operations/returns": typeof ReturnApi;
}>["operations"]["returns"];
const availabilityRef = makeFunctionReference<
  "query",
  Functions["availability"]["_args"],
  Functions["availability"]["_returnType"]
>("operations/returns:availability");
const applyRef = makeFunctionReference<
  "mutation",
  Functions["apply"]["_args"],
  Functions["apply"]["_returnType"]
>("operations/returns:apply");
const historyRef = makeFunctionReference<
  "query",
  Functions["history"]["_args"],
  Functions["history"]["_returnType"]
>("operations/returns:history");
type Availability = FunctionReturnType<typeof availabilityRef>;
type HistoryPage = FunctionReturnType<typeof historyRef>;
export type OrderActionScope = Omit<FinanceScope, "mode"> & {
  mode: "atendimento" | "caixa" | "delivery" | "producao" | "separacao";
};
const actionClass =
  "h-auto min-h-11 w-full justify-start gap-3 whitespace-normal py-3 text-left " +
  catalogReadingTextClassName;
const requestScope = (scope: OrderActionScope) => ({
  credential: scope.credential,
  unit: scope.unit,
  mode: scope.mode,
});
function orderSectionActionsEligible(
  scope: OrderActionScope,
  commercialActions = true,
  role?: string,
) {
  return (
    scope.unit === "matriz" &&
    commercialActions &&
    (["atendimento", "caixa", "delivery"].includes(scope.mode) ||
      isManagerRole(role))
  );
}

export function OrderActionsMenu({
  scope,
  order,
  commercialActions = true,
  editing = false,
  readOnly = false,
  disabled = false,
  onCancelOrder,
  placement = "menu",
  deliveryRevision = false,
  hideEditAction = false,
  deliveryControl,
  deliveryDetails,
  deliveryChecklistShortcut,
  deliverySettlement = false,
  journeyOperations,
  journeyChecks,
}: {
  scope: OrderActionScope;
  order: SectorReturnOrderRef;
  commercialActions?: boolean;
  editing?: boolean;
  readOnly?: boolean;
  deliveryChecklistShortcut?: (onOpen: () => void) => ReactNode;
  deliverySettlement?: boolean;
  journeyOperations?: JourneyActions;
  journeyChecks?: JourneyActions;
  disabled?: boolean;
  onCancelOrder?: () => void;
  placement?: "menu" | "section" | "primary";
  deliveryRevision?: boolean;
  hideEditAction?: boolean;
  deliveryDetails?: {
    info: ReactNode;
    payment: ReactNode;
    message?: ReactNode;
    canChangeCourier?: boolean;
  };
  deliveryControl?: (
    onClose: () => void,
    onBusyChange: (busy: boolean) => void,
  ) => ReactNode;
}) {
  const access = useContext(OperatorContext);
  const delegation = useContext(OperatorDelegationContext);
  const card = useOrderCardControls();
  const feedback = useCatalogOperationFeedback();
  const returnSource = useRef<HTMLElement | null>(null);
  const menuTrigger = useRef<HTMLButtonElement | null>(null);
  const integrated = placement === "menu" && card !== null;
  const nestedSection =
    placement === "section" && card?.hasHeaderActions === true;
  const cleanReception = integrated && card.cleanReception;
  const cleanTable = integrated && card.cleanTable;
  const cleanCounter = integrated && card.cleanCounter;
  const compactHistory = card?.readySummary || card?.receivedDeliverySummary || card?.preparingDeliverySummary;
  const flatMenu = integrated;
  const sectionEligible = orderSectionActionsEligible(
    scope,
    commercialActions,
    access?.operator?.role,
  );
  const [open, setOpen] = useState(false);
  const [readyReportOpen, setReadyReportOpen] = useState(false);
  const receivedProblemOrder = integrated && card.receivedDeliveryActions &&
    scope.unit === "matriz" && scope.mode === "atendimento" &&
    hasOperationalRole(access?.operator, ["gerente", "atendente"], scope.unit) &&
    !editing && !readOnly && order.kind !== "catalogWork" ? order : undefined;
  const readyProblemOrder = integrated && card.readyDeliveryActions &&
    scope.unit === "matriz" && scope.mode === "atendimento" &&
    hasOperationalRole(access?.operator, ["gerente", "atendente"], scope.unit) &&
    !editing && !readOnly && order.kind !== "catalogWork" ? order : undefined;
  const preparingProblemOrder = integrated && card.preparingDeliveryActions &&
    scope.unit === "matriz" && scope.mode === "atendimento" &&
    hasOperationalRole(access?.operator, ["gerente", "atendente"], scope.unit) &&
    !editing && !readOnly && order.kind !== "catalogWork" ? order : undefined;
  const [settlementDialog, setSettlementDialog] = useState<SettlementDialog | null>(null);
  const settlementCashier = hasOperationalRole(access?.operator, ["gerente", "caixa"], scope.unit);
  const settlementScope = {
    credential: scope.credential, unit: scope.unit,
    mode: settlementCashier ? "caixa" as const : "delivery" as const,
  };
  const settlementEnabled = !disabled && !editing && !readOnly && scope.unit === "matriz";
  const cashierDelivery = useQuery(api.operations.finance.detail,
    settlementEnabled && !deliverySettlement && (open || settlementDialog) &&
    scope.mode === "caixa" && settlementCashier && order.kind !== "catalogWork"
      ? { ...settlementScope, order } : "skip");
  const settlementAccess = settlementEnabled &&
    (deliverySettlement || (cashierDelivery?.dispatchState === "delivered" && Boolean(cashierDelivery.storeReturn))) &&
    (settlementCashier || hasOperationalRole(access?.operator, ["delivery"], scope.unit));
  const settlementOuting = useQuery(api.operations.terminals.settlement,
    open && settlementAccess && settlementCashier && order.kind !== "catalogWork"
      ? { credential: scope.credential, unit: scope.unit, order } : "skip");
  const [terminalOpen, setTerminalOpen] = useState(false);
  const terminalScope = { credential: scope.credential, unit: scope.unit };
  const dispatchMode = scope.mode === "delivery" ? "delivery" : "atendimento";
  const canManageDepartureTerminal = deliveryChecklistShortcut && (open || terminalOpen) &&
    !editing && !readOnly && !disabled && scope.unit === "matriz" &&
    hasOperationalRole(access?.operator, ["gerente", "caixa"], scope.unit) &&
    hasOperationalRole(
      access?.operator,
      dispatchMode === "delivery" ? ["gerente", "delivery"] : ["gerente", "atendente"],
      scope.unit,
    );
  const delivery = useQuery(
    api.operations.dispatch.detail,
    canManageDepartureTerminal && order.kind !== "catalogWork"
      ? { ...terminalScope, mode: dispatchMode, order }
      : "skip",
  );
  const departureCourierId = delivery?.currentDelivery && delivery.ready &&
    !delivery.cancelled && delivery.dispatch?.state === "assigned"
    ? delivery.dispatch.assignedTo
    : undefined;
  const terminals = useQuery(
    api.operations.terminals.list,
    departureCourierId && terminalOpen ? terminalScope : "skip",
  );
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundSnapshot, setRefundSnapshot] = useState<DeliveryRefundDetails>();
  const [refundCredit, setRefundCredit] =
    useState<
      Pick<DeliveryRefundDetails, "recordId" | "version" | "amountCents">
    >();
  const [deliveryOpen, setDeliveryOpen] = useState(false);
  const [deliveryBusy, setDeliveryBusy] = useState(false);
  const [fulfillmentOpen, setFulfillmentOpen] = useState(false);
  const [fulfillmentBusy, setFulfillmentBusy] = useState(false);
  const [serviceOrigin, setServiceOrigin] = useState<"card" | "menu" | "checklists" | null>(null);
  const [serviceItemsOpen, setServiceItemsOpen] = useState(false);
  const serviceOpen = serviceOrigin !== null;
  const [orderActionsExpanded, setOrderActionsExpanded] = useState(false);
  const [estimateOpen, setEstimateOpen] = useState(false);
  const [editor, setEditor] = useState<
    "edit" | "add" | "remove" | "resume" | "cancel" | null
  >(null);
  const activeEditor =
    editor ??
    (!editing && !readOnly && integrated && card?.itemEditorKey
      ? "edit"
      : null);
  const closeEditor = () => {
    setEditor(null);
    setRefundCredit(undefined);
    if (!editing && integrated) card?.editItem(null);
  };
  const [history, setHistory] = useState(false);
  const [transferring, setTransferring] = useState(false);
  const transferSession = useOrderTransfer();
  const releaseOrigin = useTransferOriginRelease(),
    searchVisit = useOrderSearchVisit();
  const [tracking, setTracking] = useState(false);
  const [returning, setReturning] = useState(false);
  const [correctionAction, setCorrectionAction] = useState<
    "request" | "exchange" | null
  >(null);
  const [correctionMenu, setCorrectionMenu] = useState(false);
  const [returnTarget, setReturnTarget] = useState<
    Availability["targets"][number]["value"] | undefined
  >();
  const readActive =
    !nestedSection &&
    (placement === "primary" ||
      integrated ||
      open ||
      serviceOpen ||
      editor !== null ||
      history ||
      returning ||
      correctionAction !== null ||
      correctionMenu);
  const availability = useQuery(
    availabilityRef,
    readActive && scope.unit === "matriz"
      ? { ...requestScope(scope), order }
      : "skip",
  );
  const resolvedOrder =
    order.kind === "catalogWork" ? availability?.commercialOrder : order;
  const commercial =
    commercialActions &&
    Boolean(resolvedOrder) &&
    (["atendimento", "caixa", "delivery"].includes(scope.mode) ||
      Boolean(availability?.commercialOrder)) &&
    scope.unit === "matriz";
  const financeScope: FinanceScope & { unit: "matriz" } = {
    credential: scope.credential,
    unit: "matriz",
    mode:
      scope.mode === "delivery"
        ? "delivery"
        : scope.mode === "caixa"
          ? "caixa"
          : "atendimento",
  };
  const basketOrder = resolvedOrder as BasketOrder;
  const serviceOrder =
    resolvedOrder?.kind === "presencial" || resolvedOrder?.kind === "catalog"
      ? resolvedOrder
      : undefined;
  const serviceIdentity =
    serviceOrder?.kind === "presencial"
      ? `presencial:${serviceOrder.pedidoId}`
      : serviceOrder
        ? `catalog:${serviceOrder.requestId}`
        : undefined;
  const hasCardServiceSource =
    !editing && !!card && card.serviceIdentity === serviceIdentity;
  const providedService = hasCardServiceSource ? card.service : undefined;
  const queriedService = useQuery(
    dineInRefs.summary,
    !editing &&
      !nestedSection &&
      placement === "menu" &&
      scope.unit === "matriz" &&
      serviceOrder &&
      !hasCardServiceSource
      ? { credential: scope.credential, unit: scope.unit, order: serviceOrder }
      : "skip",
  );
  const serviceSummary = providedService ?? queriedService;
  const timingInHeader = Boolean(integrated && card.timingHost && serviceSummary && serviceOrder);
  const cardEntryAt = card?.submittedAt;
  const hasCardEntry = cardEntryAt !== undefined && cardEntryAt > 0 && Number.isFinite(cardEntryAt);
  const menuServiceDetail = useQuery(
    dineInRefs.detail,
    open && serviceSummary && serviceOrder && !editing &&
      (!hasCardEntry || availability?.isDelivery || card?.deliveryOrder)
      ? { credential: scope.credential, unit: scope.unit, order: serviceOrder }
      : "skip",
  );
  const submittedAt = hasCardEntry ? cardEntryAt : menuServiceDetail?.entryAt ?? undefined;
  const servicePresentation = useServiceStatus(
    serviceSummary,
    card?.preparingSummary && !card.deliveryStageSummary,
    card?.readySummary,
    submittedAt,
  );
  const transfer = useQuery(
    transferDetailRef,
    readActive &&
      commercial &&
      !editing &&
      !readOnly &&
      resolvedOrder?.kind === "presencial" &&
      ["atendimento", "caixa"].includes(scope.mode)
      ? {
          credential: scope.credential,
          unit: scope.unit,
          pedidoId: resolvedOrder.pedidoId,
        }
      : "skip",
  );
  const printOrder =
    resolvedOrder?.kind === "catalog" || resolvedOrder?.kind === "presencial"
      ? resolvedOrder
      : undefined;
  const printInHeader = Boolean(integrated && !editing && (!deliveryDetails || card.deliveryStageSummary) &&
    card.printHost && card.protocol && card.secondaryTools && printOrder &&
    canReadAttendancePrints(access?.operator, scope.unit) && !disabled);
  const menuTools = printInHeader ? undefined : card?.secondaryTools;
  const estimateSettingsAvailable = commercial && !editing && !readOnly && !disabled &&
    canManageDeliveryEstimates(access?.operator, scope.unit, Boolean(delegation?.active));
  const changes = useQuery(
    api.operations.changes.detail,
    readActive && commercial ? { ...financeScope, order: basketOrder } : "skip",
  );
  const canOpenPrimaryEditor = commercial && changes && !changes.cancelled &&
    (!deliveryRevision || changes.deliveryRevisionWindow);
  const primaryEditOnCard = placement === "primary" && deliveryRevision &&
    changes?.deliveryRevisionWindow === "received" && !card?.receivedDeliveryActions &&
    !card?.preparingDeliverySummary && Boolean(canOpenPrimaryEditor);
  const sectionEditOnCard = placement === "section" && !nestedSection && !changes?.cancelled;
  useOrderCardDirectAction("edit", !disabled && (primaryEditOnCard || sectionEditOnCard));
  const refund = useQuery(
    deliveryRefundDetailRef,
    !editing && !readOnly && commercial && (open || refundOpen)
      ? { ...financeScope, order: basketOrder }
      : "skip",
  );
  const exchangeAvailability = useQuery(
    exchangeContextRef,
    readActive &&
      resolvedOrder?.kind === "presencial" &&
      scope.unit === "matriz" &&
      scope.mode === "atendimento"
      ? { ...financeScope, order: resolvedOrder }
      : "skip",
  );
  const cancellation = useQuery(
    cancellationOptionsRef,
    readActive && commercial
      ? { credential: scope.credential, unit: "matriz" }
      : "skip",
  );
  const ownCancellation =
    cancellation?.canConfigure &&
    cancellation.routing?.responsible.operatorId === cancellation.actorId;
  const preparationReturn = usePreparationReturnMenu(scope, order, {
    active: scope.unit === "matriz" && readActive && !editing && !readOnly,
    disabled,
    targets: availability?.canApply ? availability.targets : [],
    onTarget: (target, source) => startReturn(source, target),
  });
  const choose = (action: () => void) => {
    if (disabled) return;
    setOpen(false);
    action();
  };
  const requestAccess = integrated ? card.requestAccess : null;
  const requestHistory = requestAccess?.hasResolved && (
    <OrderRequestHistoryButton
      disabled={requestAccess.disabled}
      onOpen={() => {
        setOpen(false);
        requestAccess.open("closed");
      }}
    />
  );
  const customerControl = useOrderCustomerControl({
    credential: scope.credential,
    unit: scope.unit,
    order: integrated && commercial && resolvedOrder ? resolvedOrder : null,
    choose,
  });
  const journeyScope = serviceOrder
    ? { credential: scope.credential, unit: scope.unit, order: serviceOrder }
    : null;
  if (scope.unit !== "matriz") return placement === "menu" && !editing && journeyScope
    ? <OrderJourneyShortcut scope={journeyScope} disabled={disabled || editing}
        actions={readOnly ? undefined : journeyOperations} />
    : null;
  if ((placement === "section" || placement === "primary") && !sectionEligible)
    return null;
  const startReturn = (
    source: HTMLElement,
    target?: Availability["targets"][number]["value"],
  ) => {
    returnSource.current = source;
    setReturnTarget(target);
    choose(() => setReturning(true));
  };
  const paymentEntry =
    cleanCounter && !editing && card.paymentAvailable && !card.directActions.payment ? (
      <Button
        variant="ghost"
        className={actionClass}
        onClick={() => choose(() => card.setCounterPaymentOpen(true))}
      >
        <Wallet className="size-5 shrink-0" aria-hidden="true" />
        Pagamento
      </Button>
    ) : null;
  const serviceEntry =
    serviceOrder && !editing && (servicePresentation || submittedAt !== undefined) ? (
      <OrderTimingSummary
        presentation={servicePresentation ?? undefined}
        submittedAt={submittedAt}
        elapsed={servicePresentation?.orderElapsed}
        estimate={menuServiceDetail?.estimate}
        disabled={disabled || deliveryBusy || fulfillmentBusy}
        onOpen={scope.unit === "matriz" ? () => choose(() => setServiceOrigin("menu")) : undefined}
      />
    ) : serviceOrder && !editing && !readOnly ? (
      <Button type="button" variant="ghost" className={actionClass} disabled={disabled}
        onClick={() => choose(() => setServiceOrigin("menu"))}>
        <Clock3 className="size-5 shrink-0" aria-hidden="true" />Jornada 360º
      </Button>
    ) : null;
  const deliveryStageMenu = availability?.isDelivery ??
    Boolean(card?.readySummary || changes?.fulfillmentOptions?.current === "delivery");
  const canManageReturns = availability?.canManageReturns ?? isManagerRole(access?.operator?.role);
  const canReturnLocal = !editing && !readOnly && !deliveryStageMenu &&
    (preparationReturn.available || availability?.canApply);
  const returnLocal = (event: MouseEvent<HTMLButtonElement>) => {
    const source = menuTrigger.current ?? event.currentTarget;
    if (preparationReturn.available && !(availability?.canApply && availability.items?.length)) {
      choose(() => preparationReturn.request(source));
    } else {
      startReturn(source);
    }
  };
  const stageReturnEntry = deliveryStageMenu && canManageReturns && !editing && !readOnly &&
    availability?.canApply && Boolean(availability.returnStages?.length) &&
    availability.stage !== "Recebidos" && availability.stage !== "A confirmar" && (
    <Button type="button" variant="ghost" className={actionClass}
      disabled={disabled || preparationReturn.busy || preparationReturn.loading}
      onClick={event => startReturn(menuTrigger.current ?? event.currentTarget)}>
      <RotateCcw className="size-5 shrink-0" aria-hidden="true" />Retornar etapa
    </Button>
  );
  const settlementEntries = settlementAccess && (
    <div className="space-y-1">
      {settlementCashier && (
        <>
          <Button type="button" variant="ghost" className={actionClass}
            onClick={() => choose(() => setSettlementDialog("payment"))}>
            <Wallet className="size-5 shrink-0" aria-hidden="true" />Corrigir pagamento
          </Button>
          {settlementOuting?.equipment.some(terminal => terminal.canCorrect) && (
            <Button type="button" variant="ghost" className={actionClass}
              onClick={() => choose(() => setSettlementDialog("return"))}>
              <RotateCcw className="size-5 shrink-0" aria-hidden="true" />Corrigir devolução
            </Button>
          )}
        </>
      )}
      <Button type="button" variant="ghost" className={actionClass}
        onClick={() => choose(() => setSettlementDialog("history"))}>
        <History className="size-5 shrink-0" aria-hidden="true" />Histórico da saída
      </Button>
    </div>
  );
  const problemEntry = (readyProblemOrder || receivedProblemOrder || preparingProblemOrder) && (
    <Button type="button" variant="ghost" className={`${actionClass} text-[#8b3e23] dark:text-[#f3b393]`}
      disabled={disabled} onClick={() => choose(() => setReadyReportOpen(true))}>
      <ReadyProblemFlag />
      Registrar problema
    </Button>
  );
  const journeyAction = (action: () => void) => {
    setServiceOrigin(null);
    action();
  };
  const renderJourneyChecks: JourneyChecks = (step, data, primaryActionHost) => editing || disabled || !journeyScope ? null : <>
    {!readOnly && (step === "preparation" || step === "conference") && (
      <PaperPreparationChecklist {...journeyScope} presentation={step === "preparation" ? "full" : "items"}
        phase={step === "conference" ? "handoff" : "preparing"} journeyActionHost={primaryActionHost} />
    )}
    {journeyChecks?.(step, data)}
  </>;
  const journeyActions: JourneyActions = (step, data) => {
    if (editing || disabled || !journeyScope) return null;
    const early = ["entry", "round", "sale", "preparation", "conference", "pickup"].includes(step);
    const delivery = data.channel === "delivery";
    return <>
      {!readOnly && early && canOpenPrimaryEditor && (
        <Button type="button" variant="outline" className="min-h-11"
          onClick={() => journeyAction(() => setEditor("edit"))}>Editar pedido</Button>
      )}
      {!readOnly && early && delivery && changes?.canChangeFulfillment && changes.fulfillmentOptions?.eligible && (
        <Button type="button" variant="outline" className="min-h-11"
          onClick={() => journeyAction(() => setFulfillmentOpen(true))}>Alterar entrega</Button>
      )}
      {!readOnly && step === "sale" && serviceOrder?.kind === "presencial" && (
        <BalcaoOrderConfirmation scope={journeyScope} pedidoId={serviceOrder.pedidoId} />
      )}
      {!readOnly && (step === "service" || step === "pickup") && (
        <Button type="button" variant="outline" className="min-h-11"
          onClick={() => setServiceItemsOpen(true)}>{step === "service" ? "Registrar itens servidos" : "Registrar retirada"}</Button>
      )}
      {!readOnly && ["payment", "settlement"].includes(step) && (
        <PaymentControl scope={financeScope} order={journeyScope.order} showProgress={false}
          showHistory={false} embedded />
      )}
      {!readOnly && problemEntry && (
        <Button type="button" variant="outline" className="min-h-11"
          onClick={() => journeyAction(() => setReadyReportOpen(true))}>Registrar problema</Button>
      )}
      {!readOnly && stageReturnEntry && (
        <Button type="button" variant="outline" className="min-h-11"
          disabled={preparationReturn.busy || preparationReturn.loading}
          onClick={event => journeyAction(() => startReturn(menuTrigger.current ?? event.currentTarget))}>Retornar etapa</Button>
      )}
      {canReturnLocal && (
        <Button type="button" variant="outline" className="min-h-11"
          disabled={preparationReturn.busy || preparationReturn.loading}
          onClick={event => journeyAction(() => returnLocal(event))}>Retornar etapa</Button>
      )}
      {journeyOperations?.(step, data)}
    </>;
  };
  const orderOrigin = card?.receivedSource ?? (resolvedOrder?.kind === "catalog" ? "Cardápio" : undefined);
  const actions =
    readOnly && cleanCounter ? (
      <div className="space-y-1">
        {serviceEntry}
        {!editing && menuTools}
        {paymentEntry}
        {requestHistory}
        {customerControl.actions && (
          <InlineOrderSection title="Cliente" insideMenu>
            {customerControl.actions}
          </InlineOrderSection>
        )}
      </div>
    ) : (
      <div className="space-y-1">
        <InlineOrderSection
          title="Pedido e atendimento"
          titleContent="Pedido"
          headerDetails={serviceEntry}
          chevronOnly={Boolean(serviceEntry)}
          insideMenu
          open={orderActionsExpanded}
          onOpenChange={setOrderActionsExpanded}
        >
          {estimateSettingsAvailable && <Button type="button" variant="ghost" className={actionClass}
            onClick={() => choose(() => setEstimateOpen(true))}>
            <Clock3 className="size-5 shrink-0" aria-hidden="true" />Prazos por etapa
          </Button>}
          {!deliveryDetails && paymentEntry}
          {card?.deliveryOrder &&
            !editing &&
            !readOnly &&
            !card.directActions.fulfillment &&
            changes?.canChangeFulfillment &&
            changes.fulfillmentOptions?.eligible && (
              <Button
                type="button"
                variant="ghost"
                className={actionClass}
                onClick={() => choose(() => setFulfillmentOpen(true))}
              >
                <MapPin className="size-5 shrink-0" aria-hidden="true" />
                Alterar entrega
              </Button>
            )}
          {!editing &&
            (integrated ? !card.directActions.edit : !(hideEditAction && sectionEligible)) &&
            commercial &&
            changes &&
            !changes.cancelled && (
              <Button
                variant="ghost"
                className={actionClass}
                onClick={() => choose(() => setEditor("edit"))}
              >
                <Pencil className="size-5 shrink-0" aria-hidden="true" />
                Editar pedido
              </Button>
            )}
        </InlineOrderSection>
        {customerControl.actions && (
          <InlineOrderSection title="Cliente" insideMenu>
            {customerControl.actions}
          </InlineOrderSection>
        )}
        <InlineOrderSection title="Outras ações" insideMenu>
          {problemEntry}
          {stageReturnEntry}
          {!deliveryDetails && settlementEntries}
          {commercial && !editing && !readOnly && resolvedOrder && (
            <DineInVisitControl
              credential={scope.credential}
              unit={scope.unit}
              order={resolvedOrder}
            />
          )}
          {!cleanCounter && card?.accountTracking && (
            <Button
              variant="ghost"
              className={actionClass}
              onClick={() => choose(() => setTracking(true))}
            >
              Acompanhamento
            </Button>
          )}
          {!editing &&
            resolvedOrder &&
            scope.mode !== "delivery" &&
            scope.mode !== "caixa" &&
            !(
              integrated &&
              commercial &&
              !readOnly &&
              changes?.canSaveDirect
            ) && (
              <>
                <Button
                  variant="ghost"
                  className={actionClass}
                  onClick={() => choose(() => setCorrectionAction("request"))}
                >
                  <MessageSquareWarning
                    className="size-5 shrink-0"
                    aria-hidden="true"
                  />
                  Pedir correção
                </Button>
                {exchangeAvailability?.eligible &&
                  exchangeAvailability.items.length > 0 && (
                    <Button
                      variant="ghost"
                      className={actionClass}
                      onClick={() =>
                        choose(() => setCorrectionAction("exchange"))
                      }
                    >
                      Trocar item
                    </Button>
                  )}
              </>
            )}
          {flatMenu && (!cleanCounter || !editing) && menuTools}
          {!editing && !readOnly && deliveryControl && (
            <Button
              type="button"
              variant="ghost"
              className={actionClass}
              onClick={() => choose(() => setDeliveryOpen(true))}
            >
              <Bike aria-hidden="true" className="size-5 shrink-0" />
              {deliveryDetails?.canChangeCourier ? "Trocar entregador" : "Entregador"}
            </Button>
          )}
          {departureCourierId && Boolean(delivery?.equipment?.length) && (
              <Button
                type="button"
                variant="ghost"
                className={actionClass}
                onClick={() => choose(() => setTerminalOpen(true))}
              >
                <CreditCard aria-hidden="true" className="size-5 shrink-0" />
                Trocar maquineta
              </Button>
            )}
          {transfer?.eligible && (
            <Button
              variant="ghost"
              className={actionClass}
              onClick={() =>
                choose(() => {
                  if (transferSession && resolvedOrder?.kind === "presencial")
                    transferSession({
                      scope: {
                        ...financeScope,
                        mode: scope.mode === "caixa" ? "caixa" : "atendimento",
                      },
                      pedidoId: resolvedOrder.pedidoId,
                      releaseOrigin: releaseOrigin ?? undefined,
                      onReturn: searchVisit?.onBack,
                    });
                  else setTransferring(true);
                })
              }
            >
              <ArrowRightLeft aria-hidden="true" className="size-5 shrink-0" />
              Transferir atendimento
            </Button>
          )}
          {!deliveryDetails &&
            !cleanCounter &&
            !(card?.detailsOpen && card.addItemsHost) &&
            !editing &&
            commercial &&
            changes &&
            !changes.cancelled && (
              <Button
                variant="ghost"
                className={actionClass}
                onClick={() =>
                  choose(() =>
                    setEditor(changes?.canResumeDraft ? "resume" : "add"),
                  )
                }
              >
                <Plus className="size-5 shrink-0" aria-hidden="true" />
                Adicionar produto
              </Button>
            )}
          {!editing &&
            !readOnly &&
            commercial &&
            changes &&
            !changes.cancelled &&
            !changes.canResumeDraft &&
            changes.canRemoveItems &&
            changes.items.some((item) => item.quantity > 0) &&
            (changes.items.filter((item) => item.quantity > 0).length > 1 ||
              changes.canCancelDirect) && (
              <Button
                variant="ghost"
                className={actionClass}
                onClick={() => choose(() => setEditor("remove"))}
              >
                <Trash2 className="size-5 shrink-0" aria-hidden="true" />
                Remover item
              </Button>
            )}
          {!editing &&
            refund &&
            refund.amountCents > 0 &&
            (refund.canRefund || refund.canUseProducts) && (
              <Button
                variant="ghost"
                className={actionClass}
                onClick={() =>
                  choose(() => {
                    setRefundSnapshot(refund);
                    setRefundOpen(true);
                  })
                }
              >
                {refund.deliveryOnly ? (
                  <Bike aria-hidden="true" className="size-5 shrink-0" />
                ) : (
                  <RotateCcw aria-hidden="true" className="size-5 shrink-0" />
                )}
                {refund.deliveryOnly
                  ? "Devolver taxa de entrega"
                  : "Devolver valor"}
              </Button>
            )}
          {canReturnLocal && (
              <Button
                variant="ghost"
                className={actionClass}
                disabled={preparationReturn.busy || preparationReturn.loading}
                onClick={returnLocal}
              >
                <RotateCcw className="size-5 shrink-0" aria-hidden="true" />
                {availability?.preparationOnly
                  ? "Retornar ao preparo"
                  : preparationReturn.available
                  ? "Retornar preparo"
                  : availability?.targets.length === 1
                    ? "Retornar para " + availability.targets[0].label
                    : "Retornar para outro setor"}
              </Button>
            )}
          {!editing && !cleanReception && !cleanCounter && (
            <Button
              variant="ghost"
              className={actionClass}
              onClick={() => choose(() => setHistory(true))}
            >
              <History className="size-5 shrink-0" aria-hidden="true" />
              {card?.accountOpen ? "Histórico" : "Ver histórico"}
            </Button>
          )}
          {!deliveryDetails && requestHistory}
          {commercial && changes && !changes.cancelled && (
            <div
              className={
                flatMenu
                  ? ""
                  : "mt-2 border-t border-[#e6e0d5] pt-2 dark:border-white/10"
              }
            >
              <Button
                variant="ghost"
                className={
                  actionClass +
                  " text-red-700 hover:text-red-800 dark:text-red-300 dark:hover:text-red-200"
                }
                onClick={() =>
                  choose(onCancelOrder ?? (() => setEditor("cancel")))
                }
              >
                <CircleX className="size-5 shrink-0" aria-hidden="true" />
                {ownCancellation ? "Cancelar pedido" : "Solicitar cancelamento"}
              </Button>
            </div>
          )}
        </InlineOrderSection>
      </div>
    );
  const trigger = (
    <Button
      ref={menuTrigger}
      type="button"
      variant={
        integrated && !editing ? "ghost" : flatMenu ? "contextual" : "ghost"
      }
      size="icon"
      aria-label={`Ações do pedido${changes?.changes?.some((c) => c.state === "pending") ? ". Autorização pendente" : ""}`}
      aria-expanded={open}
      aria-description={
        servicePresentation
          ? `${servicePresentation.title}. ${servicePresentation.text}`
          : undefined
      }
      data-service-menu-control={servicePresentation ? "true" : undefined}
      data-service-tone={servicePresentation?.tone}
      disabled={disabled && !requestHistory}
      className={`relative ${integrated && !editing ? `${orderCardIconControlClassName} border-0 bg-transparent text-[#c84b2b] hover:bg-transparent hover:text-[#a13b20] dark:text-[#ff9779] dark:hover:text-[#ffb49f]` : "size-11 shrink-0"} ${flatMenu ? "rounded-xl" : "rounded-full"}`}
    >
      {integrated || servicePresentation || cleanTable || cleanCounter ? (
        <EllipsisVertical
          className="size-5"
          aria-hidden="true"
          strokeWidth={integrated && !editing ? orderCardIconStrokeWidth : 2}
        />
      ) : (
        <Ellipsis
          className="size-5"
          aria-hidden="true"
          strokeWidth={integrated && !editing ? orderCardIconStrokeWidth : 2}
        />
      )}
      {servicePresentation && (serviceSummary?.newRequests ?? 0) > 0 && (
        <>
          <style>{halfGuidancePulseCss}</style>
          <span
            key={serviceSummary?.newRequests}
            aria-hidden="true"
            data-service-menu-pulse
            data-order-search-arrival="true"
            className="pointer-events-none absolute inset-[2px] rounded-[9px]"
          />
        </>
      )}
      {changes?.changes?.some((c) => c.state === "pending") && (
        <span
          className="absolute right-1 top-1 size-2 rounded-full bg-[#ef542b]"
          aria-label="Autorização pendente"
        />
      )}
    </Button>
  );
  const overlays = (
    <>
      {customerControl.overlays}
      {settlementDialog && settlementAccess && order.kind !== "catalogWork" && (
        <DeliverySettlementDialog kind={settlementDialog} scope={settlementScope} order={order}
          onClose={() => setSettlementDialog(null)} />
      )}
      {printInHeader && card?.printHost && printOrder &&
        createPortal(
          <AttendancePrintControl
            credential={scope.credential}
            unit={scope.unit}
            order={printOrder}
            presentation="protocol"
            protocol={card.protocol}
          />,
          card.printHost,
        )}
      {timingInHeader &&
        card?.timingHost &&
        servicePresentation &&
        createPortal(
          <ServiceTimingControl
            presentation={servicePresentation}
            preparation={servicePresentation.preparation}
            orderElapsed={card.deliveryStageSummary ? servicePresentation.orderElapsed : undefined}
            disabled={disabled || deliveryBusy || fulfillmentBusy}
            onClick={() => {
              setOpen(false);
              setServiceOrigin("card");
            }}
          />,
          card.timingHost,
        )}
      {terminalOpen && departureCourierId && (
        <OperationalDialog open title="Trocar maquineta" onClose={() => setTerminalOpen(false)}>
          <DepartureTerminalControl
            key={departureCourierId}
            scope={terminalScope}
            courierId={departureCourierId}
            data={terminals}
            allowReplacement
          />
        </OperationalDialog>
      )}
      {deliveryOpen && deliveryControl && (
        <OperationalDialog
          open
          title="Entregador"
          busy={deliveryBusy}
          onClose={() => !deliveryBusy && setDeliveryOpen(false)}
        >
          {deliveryControl(() => setDeliveryOpen(false), setDeliveryBusy)}
        </OperationalDialog>
      )}
      {fulfillmentOpen &&
        changes?.canChangeFulfillment &&
        changes.fulfillmentOptions?.eligible && (
          <OperationalDialog
            open
            title="Alterar entrega"
            busy={fulfillmentBusy}
            onClose={() => !fulfillmentBusy && setFulfillmentOpen(false)}
          >
            <FulfillmentForm
              scope={financeScope}
              order={basketOrder}
              initial={changes.fulfillmentOptions}
              onBusyChange={setFulfillmentBusy}
              onSaved={() => setFulfillmentOpen(false)}
            />
          </OperationalDialog>
        )}
      {serviceOpen && journeyScope && !serviceItemsOpen && (
        <OrderJourneyDialog scope={journeyScope} actions={journeyActions} checks={renderJourneyChecks}
          onClose={() => setServiceOrigin(null)}
          onBack={serviceOrigin === "menu" ? () => {
            setServiceOrigin(null);
            setOpen(true);
          } : undefined}
        />
      )}
      {serviceItemsOpen && serviceOrder && (
        <ServiceDetails
          credential={scope.credential}
          order={serviceOrder}
          onClose={() => setServiceItemsOpen(false)}
          onBack={() => setServiceItemsOpen(false)}
        />
      )}
      {estimateOpen && estimateSettingsAvailable && <DeliveryEstimateSettings
        scope={{ credential: scope.credential, unit: scope.unit }} openFromMenu onClose={() => setEstimateOpen(false)} />}
      {transferring && resolvedOrder?.kind === "presencial" && (
        <OrderTransferDialog
          scope={{
            ...financeScope,
            mode: scope.mode === "caixa" ? "caixa" : "atendimento",
          }}
          pedidoId={resolvedOrder.pedidoId}
          onClose={() => setTransferring(false)}
        />
      )}
      {correctionAction && resolvedOrder && (
        <>
          {correctionAction === "request" ? (
            <OrderCorrectionRequest
              scope={scope}
              order={resolvedOrder}
              onClose={() => setCorrectionAction(null)}
            />
          ) : (
            <OrderItemExchange
              scope={scope}
              order={resolvedOrder}
              onClose={() => setCorrectionAction(null)}
            />
          )}
        </>
      )}
      {editor === "resume" && basketOrder.kind === "presencial" && (
        <OrderDraftResume
          scope={scope}
          pedidoId={basketOrder.pedidoId}
          onClose={() => setEditor(null)}
        />
      )}
      {refundOpen && refundSnapshot && (
        <DeliveryRefundControl
          scope={financeScope}
          order={basketOrder}
          data={refundSnapshot}
          onCompleted={() =>
            feedback.show({ kind: "success", message: "Devolução registrada." })
          }
          onClose={() => {
            setRefundOpen(false);
            setRefundSnapshot(undefined);
            card?.revealHeading();
          }}
          onUseProducts={(credit) => {
            setRefundCredit(credit);
            setRefundOpen(false);
            setEditor("add");
          }}
        />
      )}
      {activeEditor &&
        activeEditor !== "resume" &&
        changes &&
        commercial &&
        !changes.cancelled && (
          <OrderChangeEditor
            scope={financeScope}
            order={basketOrder}
            initial={changes}
            current={changes}
            refundCredit={refundCredit}
            cancelAllInitially={activeEditor === "cancel"}
            initialAction={
              activeEditor === "add"
                ? "add"
                : activeEditor === "remove"
                  ? "remove"
                  : "edit"
            }
            initialItemKey={
              integrated ? (card?.itemEditorKey ?? undefined) : undefined
            }
            onClose={closeEditor}
            deliveryRevision={deliveryRevision}
          />
        )}
      {(placement === "section" || placement === "primary" || integrated) &&
        activeEditor &&
        (!changes || !commercial || changes.cancelled) && (
          <OperationalDialog
            open
            title={
              activeEditor === "cancel"
                ? ownCancellation
                  ? "Cancelar pedido"
                  : "Solicitar cancelamento"
                : activeEditor === "add"
                  ? "Adicionar produto"
                  : "Editar pedido"
            }
            onClose={closeEditor}
          >
            <p
              role={
                availability === undefined ||
                (commercial && changes === undefined)
                  ? "status"
                  : "alert"
              }
              className={catalogReadingTextClassName}
            >
              {availability === undefined ||
              (commercial && changes === undefined)
                ? "Carregando..."
                : changes?.cancelled
                  ? "Pedido cancelado"
                  : "Acesso não autorizado. Faça login novamente."}
            </p>
          </OperationalDialog>
        )}
      {returning && availability && (
        <ReturnDialog
          scope={scope}
          order={order}
          availability={availability}
          initialTarget={returnTarget}
          protocol={card?.protocol ?? changes?.number?.replace(/^#/, "")}
          stageLabel={
            availability.stage === "Liberado" &&
            (scope.mode === "delivery" ||
              changes?.fulfillmentOptions?.current === "delivery")
              ? "Aguardando saída"
              : availability.stage
          }
          onSuccess={(destination, returnsStage) =>
            feedback.show({
              kind: "success",
              message:
                returnsStage === false
                  ? "Problema encaminhado ao setor."
                  : `Pedido retornado para ${destination}.`,
              source: returnSource.current ?? undefined,
            })
          }
          onClose={() => setReturning(false)}
        />
      )}
      {feedback.node}
      {preparationReturn.node}
    </>
  );
  if (placement === "primary") {
    if (card?.receivedDeliveryActions) return null;
    const deliveryReadyActions = card?.readySummary || card?.readyDeliveryActions || card?.preparingDeliverySummary;
    const action = canOpenPrimaryEditor ? (
      <Button
        type="button"
        variant={deliveryReadyActions ? "orderSecondary" : deliveryRevision ? "outline" : "default"}
        className="min-h-12 w-full gap-2 whitespace-normal font-bold"
        aria-label={deliveryReadyActions && changes.deliveryRevisionWindow !== "received" ? "Adicionar itens" : undefined}
        disabled={disabled}
        onClick={() =>
          choose(() =>
            setEditor(card?.preparingDeliverySummary ? "add" : deliveryRevision ? "edit" : changes?.canResumeDraft ? "resume" : "add"),
          )
        }
      >
        {deliveryRevision && changes.deliveryRevisionWindow === "received"
          ? <><Pencil className="size-5" aria-hidden="true" />Editar pedido</>
          : <><Plus className="size-5" aria-hidden="true" />
            {deliveryReadyActions ? <span data-ready-cta-label><span>Adicionar</span>{" "}<span>itens</span></span>
              : <span className="min-w-0">{deliveryRevision ? "Adicionar conveniência" : "Adicionar itens"}</span>}</>}
      </Button>
    ) : null;
    const host = deliveryRevision
      ? deliveryReadyActions ? card?.addItemsHost : card?.preparingSummary ? card.conferenceSupportHost : null
      : null;
    return <>{host ? createPortal(action, host) : action}{overlays}</>;
  }
  if (nestedSection) return null;
  const menuControl = placement === "section" ? (
        <div className="flex shrink-0 items-center">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 shrink-0 rounded-full"
            aria-label="Adicionar produto"
            disabled={disabled || Boolean(changes?.cancelled)}
            onClick={() => {
              if (!disabled)
                setEditor(changes?.canResumeDraft ? "resume" : "add");
            }}
          >
            <Plus className="size-5" aria-hidden="true" />
          </Button>
          <EditIconButton
            label="Editar pedido"
            disabled={disabled || Boolean(changes?.cancelled)}
            onClick={() => {
              if (!disabled) setEditor("edit");
            }}
          />
          {!editing && resolvedOrder && scope.mode === "atendimento" && (
            <OperationalActionsMenu
              title="Correções e trocas"
              orientation="vertical"
              closeOnAction
              open={correctionMenu}
              onOpenChange={setCorrectionMenu}
            >
              <Button
                variant="ghost"
                className={actionClass}
                onClick={() => setCorrectionAction("request")}
              >
                <MessageSquareWarning
                  className="size-5 shrink-0"
                  aria-hidden="true"
                />
                Pedir correção
              </Button>
              {exchangeAvailability?.eligible &&
                exchangeAvailability.items.length > 0 && (
                  <Button
                    variant="ghost"
                    className={actionClass}
                    onClick={() => setCorrectionAction("exchange")}
                  >
                    Trocar item
                  </Button>
                )}
            </OperationalActionsMenu>
          )}
        </div>
      ) : readOnly &&
        cleanCounter &&
        !paymentEntry &&
        !serviceEntry &&
        !requestHistory &&
        !customerControl.actions &&
        (editing || !menuTools) ? null : (
        <OperationalActionsMenu
          title={deliveryDetails ? "Detalhes do pedido" : "Ações do pedido"}
          open={open}
          onOpenChange={(next) => {
            if (next) setOrderActionsExpanded(false);
            setOpen(next);
          }}
          trigger={trigger}
          onCloseAutoFocus={(event) => {
            if (
              editor ||
              history ||
              returning ||
              serviceOpen ||
              estimateOpen ||
              customerControl.overlayOpen ||
              terminalOpen ||
              settlementDialog ||
              readyReportOpen ||
              card?.counterPaymentOpen
            )
              event.preventDefault();
          }}
        >
          {orderOrigin && <div className="mb-3">
            <OperationalQueueBadge label={`Origem · ${orderOrigin}`}
              className="rounded-full bg-[#e8ecdc] px-3 font-semibold text-[#38432d] dark:bg-[#3b4732] dark:text-[#e8eedd]" />
          </div>}
          {(card?.readySummary || card?.preparingDeliverySummary) && card.attendant && (
            <div data-order-menu-operator className="mb-1 flex min-w-0 items-center gap-2 border-b border-border py-2 pb-3">
              <UserRound className="size-4 shrink-0" aria-hidden="true" />
              <div className="grid min-w-0 gap-1">
                <span className="text-xs text-muted-foreground">Operador do pedido</span>
                <OrderAttendant attendant={card.attendant} label="Operador" />
              </div>
            </div>
          )}
          {disabled && requestHistory ? requestHistory : deliveryDetails ? (
            <div className="space-y-1">
              <InlineOrderSection title="Informações do pedido" insideMenu>{deliveryDetails.info}</InlineOrderSection>
              <InlineOrderSection title="Valores e pagamento" insideMenu>
                {deliveryDetails.payment}
                {paymentEntry}
              </InlineOrderSection>
              <InlineOrderSection title="Histórico do pedido" insideMenu>
                {card?.accountHistory}
                {integrated && !cleanCounter && !cleanTable && <ReturnHistory scope={scope} order={order} embedded />}
              </InlineOrderSection>
              {settlementEntries}
              {requestHistory}
              <InlineOrderSection title="Ações do pedido" insideMenu>
                {deliveryDetails.message}
                {actions}
              </InlineOrderSection>
            </div>
          ) : actions}
        </OperationalActionsMenu>
      );
  return (
    <AttendancePrintBoundary onEnter={() => setOpen(false)}>
      {placement === "menu" && !editing && journeyScope ? (
        <div className="flex shrink-0 items-center">
          {deliveryChecklistShortcut ? deliveryChecklistShortcut(() => setServiceOrigin("checklists")) : (
            <Button type="button" size="icon" variant="ghost" className="size-11 shrink-0"
              disabled={disabled} aria-haspopup="dialog" aria-label="Checklists da ficha" title="Checklists da ficha"
              onClick={() => setServiceOrigin("checklists")}>
              <ClipboardCheck className="size-5" aria-hidden="true" />
            </Button>
          )}
          {menuControl}
        </div>
      ) : menuControl}
      {integrated &&
        !cleanCounter &&
        !cleanTable &&
        card.historyHost &&
        createPortal(
          <HistoryPortalBridge host={card.historyHost}>
            <ReturnHistory scope={scope} order={order} embedded />
          </HistoryPortalBridge>,
          card.historyHost,
        )}
      {overlays}
      {readyReportOpen && receivedProblemOrder && (
        <ReceivedDeliveryCorrections scope={{ credential: scope.credential, unit: scope.unit }} order={receivedProblemOrder}
          number={card?.protocol} startInReport onClose={() => {
            setReadyReportOpen(false);
            requestAnimationFrame(() => menuTrigger.current?.focus());
          }} />
      )}
      {readyReportOpen && preparingProblemOrder && (
        <ReceivedDeliveryCorrections scope={{ credential: scope.credential, unit: scope.unit }} order={preparingProblemOrder}
          number={card?.protocol} preparing startInReport onClose={() => {
            setReadyReportOpen(false);
            requestAnimationFrame(() => menuTrigger.current?.focus());
          }} />
      )}
      {readyReportOpen && readyProblemOrder && (
        <ReadyDeliveryCorrection scope={{ credential: scope.credential, unit: scope.unit }} order={readyProblemOrder}
          orderNumber={card?.protocol} startInReport onClose={() => {
            setReadyReportOpen(false);
            requestAnimationFrame(() => menuTrigger.current?.focus());
          }} />
      )}
      {!deliveryDetails &&
        !editing &&
        !readOnly &&
        !card?.readySummary &&
        !card?.readyDeliveryActions &&
        !card?.preparingDeliverySummary &&
        integrated &&
        !card.accountOpen &&
        card.detailsOpen &&
        card?.addItemsHost &&
        commercial &&
        changes &&
        !changes.cancelled &&
        createPortal(
          <Button
            type="button"
            variant={card.receivedDeliveryActions ? "orderSecondary" : "contextual"}
            disabled={disabled}
            className="min-h-11 w-full gap-2 whitespace-normal text-[length:var(--catalog-choice-label,14px)] font-semibold"
            onClick={() => choose(() => setEditor("add"))}
          >
            <Plus className="size-5 shrink-0" aria-hidden="true" />
            <span className="min-w-0">Adicionar itens</span>
          </Button>,
          card.addItemsHost,
        )}
      {!deliveryDetails &&
        !editing &&
        cleanCounter &&
        card?.historyActionHost &&
        createPortal(
          <div
            className={compactHistory ? "contents" : "mt-4 border-t border-border"}
            data-order-history-divider
          >
            <Button
              type="button"
              variant={compactHistory ? "orderOutline" : "ghost"}
              className={compactHistory ? "min-h-11 w-full px-2 text-xs font-semibold" : actionClass + " w-full py-4"}
              onClick={() => choose(() => setHistory(true))}
            >
              {!compactHistory && <History className="size-5 shrink-0" aria-hidden="true" />}
              Histórico
            </Button>
          </div>,
          card.historyActionHost,
        )}
      {history && (
        <OperationalDialog
          open
          title="Histórico do pedido"
          onClose={() => setHistory(false)}
        >
          {card?.accountHistory}
          {printOrder?.kind === "presencial" && !card?.accountHistory && (
            <AuthorizedOrderFinancialHistory scope={scope} order={printOrder} />
          )}
          {printOrder && !card?.accountHistory && (
            <OperationalHistorySearch scope={scope} order={printOrder} />
          )}
          {printOrder && !card?.accountHistory && (
            <ProductionPrintHistory
              credential={scope.credential}
              unit={scope.unit}
              order={printOrder}
            />
          )}
          {commercial && !card?.accountHistory && (
            <HistoryGroup
              className="space-y-3"
              heading={
                <h3 className={catalogSectionTitleClassName}>
                  Alterações e cancelamentos
                </h3>
              }
            >
              <OrderChangeHistory scope={financeScope} order={basketOrder} />
            </HistoryGroup>
          )}
          {!commercial &&
            !card?.accountHistory &&
            printOrder?.kind === "presencial" && (
              <NativeCancelledOrderItems
                scope={financeScope}
                order={printOrder}
              />
            )}
          <HistoryGroup
            className="space-y-3"
            heading={
              <h3 className={catalogSectionTitleClassName}>
                Retornos entre setores
              </h3>
            }
          >
            <ReturnHistory scope={scope} order={order} />
          </HistoryGroup>
        </OperationalDialog>
      )}
      {tracking && (
        <OperationalDialog
          open
          title="Acompanhamento"
          onClose={() => setTracking(false)}
        >
          {card?.accountTracking}
        </OperationalDialog>
      )}
    </AttendancePrintBoundary>
  );
}

function ReturnDialog({
  scope,
  order,
  availability,
  initialTarget,
  onClose,
  protocol,
  stageLabel,
  onSuccess,
}: {
  scope: OrderActionScope;
  order: SectorReturnOrderRef;
  availability: Availability;
  initialTarget?: Availability["targets"][number]["value"];
  onClose: () => void;
  protocol?: string;
  stageLabel: string;
  onSuccess: (destination: string, returnsStage?: boolean) => void;
}) {
  const http = useClientRequests();
  const media = useReasonMedia({ ...scope, order, purpose: "return" });
  const stages = availability.returnStages ?? [];
  const stageMode = availability.isDelivery && stages.length > 0;
  const [returnStage, setReturnStage] = useState<"preparing" | "ready">(stages[0]?.value ?? "preparing");
  const [stageDestination, setStageDestination] = useState<
    Availability["targets"][number]["value"] | null
  >(null);
  const fingerprint = useRef(availability.fingerprint);
  const [target, setTarget] = useState<
    Availability["targets"][number]["value"] | null
  >(stageMode && stages[0]?.value === "ready" ? "separacao" : initialTarget ?? ((stageMode || availability.preparationOnly) && availability.items?.length === 1 ? availability.items[0].sector : null));
  const [reason, setReason] = useState("");
  const [problemItem, setProblemItem] = useState(
    availability.items?.length === 1 ? availability.items[0].key : "",
  );
  const [station, setStation] = useState<ProductionStation | null>(null);
  const [requiresReturn, setRequiresReturn] = useState(() => {
    const initial =
      availability.items?.length === 1 ? availability.items[0] : null;
    return stageMode || (!!initial?.canReturn && (availability.preparationOnly || initialTarget === initial.sector));
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const flight = useRef(false);
  const pending = useRef<{ signature: string; id: string } | null>(null);
  const stale = fingerprint.current !== availability.fingerprint;
  const item = availability.items?.find(
    (candidate) => candidate.key === problemItem,
  );
  const availableTargets = item?.targets ?? availability.targets;
  const destination = availableTargets.find(
    (option) => option.value === target,
  );
  const targets = [...availableTargets].sort(
    (a, b) => Number(b.value === "separacao") - Number(a.value === "separacao"),
  );
  const targetLabel = (option: Availability["targets"][number]) =>
    option.value === "separacao" ? "Conferência" : option.label;
  const canReturnStage = item?.returnTargets
    ? item.returnTargets.some(
        (option) => option.value === (stageMode && returnStage === "ready" ? "separacao" : stageDestination ?? item.sector),
      )
    : !!item?.canReturn;
  const valid =
    availability.canApply &&
    !media.recording &&
    (!requiresReturn || canReturnStage) &&
    !stale &&
    target &&
    availability.targets.some((t) => t.value === target) &&
    (!availability.items?.length || !!item) &&
    (!destination?.requiresStation || !!station) &&
    media.validReason(reason);
  async function submit() {
    if (!valid || !target || flight.current) return;
    const payload = {
      ...requestScope(scope),
      order,
      target,
      ...(stageMode ? { returnStage } : {}),
      ...(requiresReturn && item?.returnTargets
        ? { returnTarget: stageMode && returnStage === "ready" ? "separacao" : stageDestination ?? item.sector }
        : {}),
      reason: reason.trim(),
      expectedFingerprint: fingerprint.current,
      ...(item
        ? {
            itemKey: item.key,
            requiresReturn: requiresReturn && canReturnStage,
          }
        : {}),
      ...(station ? { station } : {}),
    };
    flight.current = true;
    setBusy(true);
    setError("");
    let uploadingAttachments = media.drafts.length > 0;
    try {
      const attachmentIds = media.drafts.length ? await media.upload() : [];
      uploadingAttachments = false;
      const fullPayload = {
        ...payload,
        ...(attachmentIds.length ? { attachmentIds } : {}),
      };
      const signature = JSON.stringify(fullPayload);
      if (pending.current?.signature !== signature)
        pending.current = { signature, id: clientRequestId() };
      await http.mutation(applyRef, {
        ...fullPayload,
        operationId: pending.current.id,
      });
      pending.current = null;
      media.committed();
      onSuccess(
        stageMode ? stages.find(option => option.value === returnStage)!.label : requiresReturn && item
          ? sectorReturnTargetNames[stageDestination ?? item.sector]
          : destination!.label,
        item ? requiresReturn && canReturnStage : undefined,
      );
      onClose();
    } catch (error) {
      const code = error instanceof ConvexError ? String(error.data) : "";
      setError(
        code === "sector_return_conflict"
          ? "Pedido atualizado. Feche e confira a situação atual antes de retornar."
          : code === "client_forbidden"
            ? "Retorno não autorizado para este perfil."
            : uploadingAttachments
              ? "Não foi possível enviar o anexo. Confira o arquivo, a conexão e tente novamente."
            : code === "reason_media_unavailable"
              ? "O anexo não pôde ser validado. Atualize a ficha e anexe o arquivo novamente."
            : "Não foi possível retornar. Confira o pedido e tente novamente.",
      );
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  return (
    <OperationalDialog
      open
      compact
      title={`Retornar ${protocol ? `#${protocol}` : "este pedido"}?`}
      followFormProgress
      onClose={() => {
        media.reset();
        onClose();
      }}
      busy={busy}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            className="h-auto min-h-11 whitespace-normal"
            disabled={busy}
            onClick={() => {
              media.reset();
              onClose();
            }}
          >
            Manter
          </Button>
          <Button
            className={
              "h-auto min-h-11 w-full whitespace-normal py-2 " +
              catalogReadingTextClassName
            }
            disabled={!valid || busy}
            onClick={() => void submit()}
          >
            {busy ? "Registrando..." : "Retornar"}
          </Button>
        </div>
      }
    >
      <ReturnStageSummary current={stageLabel} />
      {stageMode && (
        <label className="block space-y-2 font-semibold">
          Etapa de destino
          <select aria-label="Etapa de destino" className={catalogContactFieldClassName + " w-full"}
            value={returnStage} disabled={busy || stale || !availability.canApply}
            onChange={event => {
              const next = event.target.value as "preparing" | "ready";
              setReturnStage(next);
              setTarget(next === "ready" ? "separacao" : item?.sector ?? null);
              setStageDestination(null);
              setRequiresReturn(true);
              setStation(null);
            }}>
            {stages.map(option => <option key={option.value} value={option.value}>{option.label}{option.suggested ? " · Etapa anterior" : ""}</option>)}
          </select>
        </label>
      )}
      {availability.items?.length > 1 && (
        <label className="block space-y-2 font-semibold">
          Item com problema
          <select
            aria-label="Item com problema"
            className={catalogContactFieldClassName + " w-full"}
            value={problemItem}
            disabled={busy || stale || !availability.canApply}
            onChange={(event) => {
              setProblemItem(event.target.value);
              setStation(null);
              setStageDestination(null);
              const next = availability.items.find(
                (candidate) => candidate.key === event.target.value,
              );
              setRequiresReturn(stageMode || (!!next?.canReturn && (availability.preparationOnly || next.sector === target)));
              if (stageMode) setTarget(returnStage === "ready" ? "separacao" : next?.sector ?? null);
              else if (availability.preparationOnly && next) setTarget(next.sector);
            }}
          >
            <option value="" disabled>
              Selecionar item
            </option>
            {availability.items.map((candidate) => (
              <option key={candidate.key} value={candidate.key}>
                {candidate.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {targets.length > 0 && (!stageMode || destination?.requiresStation) && (
        <div className="space-y-1.5">
          <h3 className={catalogSectionTitleClassName}>Setor responsável</h3>
          <ReturnDestinationChoices
            targets={targets.filter(option => !stageMode || option.value === target).map((option) => ({
              ...option,
              label: targetLabel(option),
            }))}
            selected={target}
            disabled={busy || !availability.canApply || stale}
            onSelect={(value) => {
              setTarget(value);
              setStation(null);
              setStageDestination(null);
              setRequiresReturn(!!item?.canReturn && item.sector === value);
            }}
            station={station}
            onStationSelect={setStation}
            returnPreparation={
              item && !availability.preparationOnly && !stageMode
                ? {
                    value: requiresReturn,
                    onChange: setRequiresReturn,
                    available: item.canReturn,
                    label: sectorReturnTargetNames[item.sector],
                    destinations: item.returnTargets,
                    destination: stageDestination ?? item.sector,
                    onDestinationChange: setStageDestination,
                  }
                : undefined
            }
          />
        </div>
      )}
      <OperationalReasonField
        label="Motivo"
        multiline
        quickReasons={
          target === "cozinha"
            ? "preparo"
            : target === "atendimento"
              ? "atendimento"
              : "separacao"
        }
        audioReason
        value={reason}
        onChange={setReason}
        disabled={busy}
      >
        <ReasonMediaComposer
          files={media.drafts}
          onChange={media.changeDrafts}
          onRecordingChange={media.setRecording}
          disabled={busy}
        />
      </OperationalReasonField>
      <ReturnStageSummary
        responsible={destination?.label}
        destination={
          requiresReturn && item ? (stageMode && returnStage === "ready" ? "separacao" : stageDestination ?? item.sector) : null
        }
      />
      {stale && (
        <p role="alert" className={catalogReadingTextClassName}>
          Pedido atualizado. Feche e confira a situação atual antes de retornar.
        </p>
      )}
      {error && (
        <p role="alert" className={catalogReadingTextClassName}>
          {error}
        </p>
      )}
    </OperationalDialog>
  );
}

function ReturnHistory({
  scope,
  order,
  embedded = false,
}: {
  scope: OrderActionScope;
  order: SectorReturnOrderRef;
  embedded?: boolean;
}) {
  const [cursor, setCursor] = useState<string | null>(null);
  const combined = useCombinedHistory();
  const [previous, setPrevious] = useState<HistoryPage["page"]>([]);
  const data = useQuery(historyRef, {
    ...requestScope(scope),
    order,
    paginationOpts: { numItems: 20, cursor },
  });
  const rows = [...previous, ...(data?.page ?? [])].filter(
    (row, index, all) => all.findIndex((item) => item.id === row.id) === index,
  );
  if (!data)
    return (
      <p role="status" className={catalogReadingTextClassName}>
        Carregando histórico...
      </p>
    );
  if ((embedded || combined) && rows.length === 0) return null;
  return (
    <div className="space-y-3">
      <HistoryGroup
        heading={
          embedded ? (
            <h4 className={catalogSectionTitleClassName}>
              Retornos entre setores
            </h4>
          ) : undefined
        }
      >
        {rows.length === 0 ? (
          <p className={catalogReadingTextClassName}>
            Nenhum retorno registrado.
          </p>
        ) : (
          newestHistoryFirst(
            rows.map((event) => ({ event, at: event.fact.at })),
          ).map(({ event }) => (
            <HistoryRecord
              key={event.id}
              as="article"
              eventKey={`return:${event.id}`}
              at={event.fact.at}
              className={
                "space-y-2 rounded-[14px] border border-[#e6dfd5] p-3 dark:border-white/12 " +
                catalogReadingTextClassName
              }
            >
              <p className="font-bold">
                {event.sourceStage} → {event.label}
              </p>
              <p>{operationalReasonLabel(event.reason)}</p>
              {event.returnLabel && <p>Retornar para: {event.returnLabel}</p>}
              <ReasonMediaList
                ids={event.attachmentIds}
                scope={{ ...scope, order, purpose: "return" }}
              />
              <p>
                {event.fact.actor.name} ·{" "}
                {new Date(event.fact.at).toLocaleString("pt-BR")}
              </p>
            </HistoryRecord>
          ))
        )}
      </HistoryGroup>
      {!data.isDone && (
        <Button
          variant="outline"
          className={actionClass}
          onClick={() => {
            setPrevious(rows);
            setCursor(data.continueCursor);
          }}
        >
          Carregar mais
        </Button>
      )}
    </div>
  );
}
