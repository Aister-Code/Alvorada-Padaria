import {
  PaymentFeeReconciliation,
  OrderRefundEntry,
} from "./DeliveryRefundControl";
import { OrderFinancialBreakdown } from "../catalog/_components/OrderFinancialBreakdown";
import { TerminalResolution, UnavailableTerminal } from "./TerminalResolution";
import { EditIconButton } from "@/components/ui/EditIconButton";
import { PaymentBalanceSummary } from "../catalog/_components/PaymentAllocationEditor";
import { CatalogMoneyInput } from "../catalog/_components/CatalogMoneyInput";
import { PaymentMethodSelect } from "../catalog/_components/PaymentMethodSelect";
import { usePaymentFieldReveal } from "../catalog/_components/usePaymentFieldReveal";
import { useEffect, useRef, useState, type RefObject } from "react";
import { remainingPaymentPlan } from "@/convex/operations/paymentPlan";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { toast } from "@/components/providers/operationToast";
import type { FunctionReturnType, FunctionArgs } from "convex/server";
import { makeFunctionReference } from "convex/server";
import { api } from "@/convex/_generated/api";
import { isManagerRole } from "@/convex/auth/rolePermissions";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { dispatchKey } from "@/convex/operations/dispatchContracts";
import type { Id } from "@/convex/_generated/dataModel";
import {
  formatPaymentCents as money,
  type FinanceAction,
  netReceived,
} from "@/convex/operations/financeContracts";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { OperationalNavigationContext } from "@/auth/operationalNavigation";
import { Button } from "@/components/ui/button";
import {
  CatalogChoiceMarker,
  catalogReadingTextClassName,
  catalogSectionTitleClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";

import { FinanceTimeline } from "./OperationalTimelines";
import { OrderFinancialHistory } from "./OrderFinancialHistory";
import { ChronologicalHistory } from "./OperationalHistory";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import type { TimelinePresentation } from "../catalog/_components/OrderStepTimeline";
import { PurchaseReceiptButton } from "./PurchaseReceiptButton";
import { TableSplitControl } from "./TableSplitControl";
import { DeliveryActionButton } from "./DeliveryActionButton";
import { Banknote, ClipboardCheck, ReceiptText } from "lucide-react";
import {
  ReceiptPaymentFields,
  type ReceiptPayment,
  type ReceiptEntryDraft,
} from "./ReceiptPaymentFields";
import { revealPaymentStart } from "./paymentViewport";
import { useContext } from "react";
import { CashWorkspaceContext } from "./paymentCashVisit";
import { PaymentCashLink } from "./PaymentPageTools";
import { paymentPrintOffer } from "./PaymentPrintOffer";
import { ItemPaymentSelector, type ItemPaymentCommand, type ItemPaymentDraft } from "./ItemPaymentSelector";
import { receiveItemsRef } from "./dineInReferences";
import { CashChangeHandoff } from "./CashChangeHandoff";
import { DeliveryPixCharge, DeliveryPixStatus, useDeliveryPix } from "./DeliveryPixCharge";
import { useOperationalDraft } from "../venda/_components/useSaleDraft";

export type FinanceScope = {
  credential: string;
  unit: string;
  mode: "atendimento" | "delivery" | "caixa";
};
type Details = FunctionReturnType<typeof api.operations.finance.detail>;
type PaymentControlAction = Exclude<FinanceAction, "fund">;
type PaymentChange = Omit<FunctionArgs<typeof api.operations.finance.change>, keyof FinanceScope | "order" | "operationId">;
type PaymentAttempt = { operationId: string } & (
  | { kind: "change"; command: PaymentChange }
  | { kind: "items"; command: ItemPaymentCommand }
  | { kind: "receipt"; payments: ReceiptPayment[]; expectedVersion: number; firstAction: "receive" | "receive_supplement"; deliveryVersion?: number }
);
type PaymentFieldsDraft = {
  participantId: string; partAmount: string; method: (typeof methods)[number][0]; tender: string; change: string;
  terminal: "Sipag" | "Cielo"; equipmentId: string; equipmentVersion?: number; reference: string;
  paymentByItems?: boolean;
};
const paymentAttemptStatus = makeFunctionReference<"query", FinanceScope & { order: BasketOrder; operationId: string }, { version: number } | null>("operations/finance:paymentAttemptStatus");
const panel =
  "space-y-3 rounded-[14px] border border-[#e6dfd5] bg-white p-3 dark:border-border/50 dark:bg-card";
const field = `mt-2 min-h-11 w-full rounded-[10px] border border-[#ded9cf] bg-background px-3 py-2 ${catalogReadingTextClassName}`;
const methods = [
  ["cash", "Dinheiro"],
  ["credit", "Crédito"],
  ["debit", "Débito"],
  ["pix", "Pix"],
] as const;
const amount = (text: string) =>
  /^\d+(?:[.,]\d{1,2})?$/.test(text.trim())
    ? Math.round(Number(text.replace(",", ".")) * 100)
    : NaN;
const displayAmount = (cents: number) =>
  (cents / 100).toFixed(2).replace(".", ",");

type PaymentControlProps = {
  scope: FinanceScope;
  order: BasketOrder;
  timelinePresentation?: TimelinePresentation;
  showHistory?: boolean;
  showProgress?: boolean;
  showReceiptMethods?: boolean;
  embedded?: boolean;
  settlementReview?: boolean;
  collectionOnly?: boolean;
  clientCollection?: boolean;
  serviceOnly?: boolean;
  showService?: boolean;
  initialCashAction?: "correct" | "refund";
  initialCashParticipant?: string;
  deliveryVersion?: number;
  onServiceConfirmed?: () => void;
  onBusyChange?: (busy: boolean) => void;
  onPaymentRegistered?: (result: {
    balanceCents: number;
    version: number;
  }) => void;
};

export function PaymentControl(props: PaymentControlProps) {
  return (
    <>
      <ScopedPaymentControl
        key={`${props.scope.credential}:${props.scope.unit}:${props.scope.mode}:${JSON.stringify(props.order)}`}
        {...props}
      />
      {props.scope.mode !== "caixa" && !props.collectionOnly &&
        !props.clientCollection && !props.serviceOnly && (
          <OrderRefundEntry scope={props.scope} order={props.order} reviewOnly />
        )}
    </>
  );
}

function ScopedPaymentControl({
  scope,
  order,
  timelinePresentation,
  showHistory = true,
  showProgress = true,
  showReceiptMethods = false,
  embedded = false,
  settlementReview = false,
  collectionOnly = false,
  clientCollection = false,
  serviceOnly = false,
  showService = true,
  initialCashAction,
  initialCashParticipant,
  deliveryVersion,
  onServiceConfirmed,
  onBusyChange,
  onPaymentRegistered,
}: PaymentControlProps) {
  const pending = useRef<{ signature: string; id: string } | null>(null);
  const inFlight = useRef(false);
  const mounted = useRef(true);
  const reporter = useRef(onBusyChange);
  reporter.current = onBusyChange;
  const [busy, setBusy] = useState(false);
  const retainedFormVersion = useRef<number | null>(null);
  const { operator } = useOperatorAccess();
  const actorKey = serviceOnly ? "" : operator?.operatorId ?? "";
  const target = `pagamento:${dispatchKey(order)}`;
  const attemptDraft = useOperationalDraft<PaymentAttempt>(scope.unit, actorKey, "pedido", `${target}:envio`);
  const receiptDraft = useOperationalDraft<ReceiptEntryDraft>(scope.unit, actorKey, "pedido", `${target}:parcelas`);
  const fieldsDraft = useOperationalDraft<PaymentFieldsDraft>(scope.unit, actorKey, "pedido", `${target}:campos`);
  const itemDraft = useOperationalDraft<ItemPaymentDraft>(scope.unit, actorKey, "pedido", `${target}:itens`);
  const receiptAttempt = useRef<PaymentAttempt | null>(null);
  const [retryReceipt, setRetryReceipt] = useState(false);
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [confirmedVersion, setConfirmedVersion] = useState<number | null>(null);
  const [guidedVersion, setGuidedVersion] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const registered = useRef(onPaymentRegistered);
  const cancelReveal = useRef<(() => void) | undefined>(undefined);
  registered.current = onPaymentRegistered;
  const http = useClientRequests();
  const feedback = useCatalogOperationFeedback();
  useEffect(() => {
    mounted.current = true;
    const flight = inFlight;
    return () => {
      mounted.current = false;
      cancelReveal.current?.();
      if (flight.current) reporter.current?.(false);
    };
  }, []);
  const reportBusy = (next: boolean) => {
    if (mounted.current) {
      setBusy(next);
      reporter.current?.(next);
    }
  };
  const data = useQuery(api.operations.finance.detail, { ...scope, order });
  useEffect(() => {
    if (!data) return;
    const version = data?.record?.version;
    if (
      busy ||
      confirmedVersion === null ||
      version === undefined ||
      version < confirmedVersion
    )
      return;
    setConfirmedVersion(null);
    const balanceCents =
      data.balanceCents ?? data.totalCents - netReceived(data.record);
    if (balanceCents > 0 && !data.cancelled) {
      setGuidedVersion(version);
      cancelReveal.current?.();
      if (root.current) cancelReveal.current = revealPaymentStart(root.current);
    }
    if (!data.record?.issue && !data.cancelled)
      registered.current?.({ balanceCents, version });
  }, [busy, confirmedVersion, data]);
  async function registerReceipt(payments?: ReceiptPayment[], command?: PaymentChange, itemsCommand?: ItemPaymentCommand) {
    if (inFlight.current || !data) return;
    const existing = receiptAttempt.current ?? attemptDraft.record?.value;
    const attempt =
      existing ??
      (itemsCommand ? { kind: "items" as const, command: itemsCommand, operationId: clientRequestId() } :
        command ? { kind: "change" as const, command, operationId: clientRequestId() } : payments
        ? {
            kind: "receipt" as const,
            payments,
            expectedVersion: data.record?.version ?? 0,
            firstAction: data.record?.receipt
              ? ("receive_supplement" as const)
              : ("receive" as const),
            operationId: clientRequestId(),
            ...(deliveryVersion === undefined ? {} : { deliveryVersion }),
          }
        : null);
    if (!attempt) return;
    const expectedVersion = attempt.kind === "receipt" ? attempt.expectedVersion : attempt.command.expectedVersion;
    const receiptDraftId = receiptDraft.record?.id;
    const fieldsDraftId = fieldsDraft.record?.id;
    const itemDraftId = itemDraft.record?.id;
    const active = document.activeElement;
    if (active instanceof HTMLElement && root.current?.contains(active))
      active.blur();
    receiptAttempt.current = attempt;
    inFlight.current = true;
    reportBusy(true);
    setPaymentConfirmed(false);
    const token = feedback.show({
      kind: "loading",
      message: "Registrando recebimento...",
    });
    try {
      if (!existing) {
        const saved = await attemptDraft.save(attempt, String(expectedVersion), attempt.operationId).saved;
        if (!saved && actorKey && typeof indexedDB !== "undefined") {
          receiptAttempt.current = null;
          await attemptDraft.clear(attempt.operationId);
          feedback.show({ kind: "error", message: "Não foi possível salvar a tentativa neste aparelho. O pagamento não foi enviado." });
          return false;
        }
      }
      const confirmed = existing ? await http.query(paymentAttemptStatus, { ...scope, order, operationId: attempt.operationId }) : null;
      const result = confirmed ?? (attempt.kind === "items"
        ? await http.mutation(receiveItemsRef, { ...scope, order, ...attempt.command, operationId: attempt.operationId })
        : attempt.kind === "change"
        ? await http.mutation(api.operations.finance.change, { ...scope, order, ...attempt.command, operationId: attempt.operationId })
        : attempt.payments.length === 1 && attempt.deliveryVersion === undefined
          ? await http.mutation(api.operations.finance.change, {
              ...scope,
              order,
              expectedVersion: attempt.expectedVersion,
              operationId: attempt.operationId,
              action: attempt.firstAction,
              payment: attempt.payments[0],
            })
          : await http.mutation(api.operations.finance.receivePayments, {
              ...scope,
              order,
              expectedVersion,
              payments: attempt.payments,
              firstAction: attempt.firstAction,
              operationId: attempt.operationId,
              ...(attempt.deliveryVersion === undefined ? {} : { deliveryVersion: attempt.deliveryVersion }),
            }));
      receiptAttempt.current = null;
      await attemptDraft.clear(attempt.operationId);
      if (receiptDraftId) await receiptDraft.clear(receiptDraftId);
      if (fieldsDraftId) await fieldsDraft.clear(fieldsDraftId);
      if (itemDraftId) await itemDraft.clear(itemDraftId);
      if (!mounted.current) return;
      setRetryReceipt(false);
      setPaymentConfirmed(true);
      setConfirmedVersion(result.version);
      feedback.show({
        kind: "success",
        message: attempt.kind === "items" ? (attempt.command.payments.length ? "Pagamento dos itens registrado." : "Crédito aplicado aos itens.")
          : attempt.kind === "change" && attempt.command.action === "correct_receipt" ? "Recebimento atualizado." : "Recebimento registrado.",
        source: root.current,
        action: attempt.kind === "items" && !attempt.command.payments.length ? undefined : paymentPrintOffer(
          http,
          scope,
          order,
          expectedVersion,
          result.version,
        ),
      });
      return true;
    } catch (reason) {
      if (!mounted.current) return;
      const code = reason instanceof ConvexError ? String(reason.data) : "";
      // A transport error may follow a committed receipt: retry its original identity and version.
      const unresolved = !code || Boolean(existing && ["client_unauthenticated", "client_forbidden"].includes(code));
      if (!unresolved) {
        receiptAttempt.current = null;
        await attemptDraft.clear(attempt.operationId);
      }
      setRetryReceipt(unresolved);
      const message = [
        "finance_conflict",
        "finance_operation_conflict",
      ].includes(code)
        ? "Pagamento atualizado. Revise antes de salvar."
        : ["client_unauthenticated", "client_forbidden"].includes(code)
          ? "Acesso não autorizado. Faça login novamente."
          : code === "finance_invalid_payment"
            ? "Confira o dinheiro recebido e o troco."
            : code.startsWith("terminal_")
              ? "Selecione uma maquineta disponível e revise antes de salvar."
              : code === "finance_fund_required"
                ? "O Caixa precisa registrar o dinheiro de troco deste pedido."
                : "Não foi possível confirmar o recebimento. Tente novamente.";
      feedback.show({ kind: "error", message });
    } finally {
      feedback.clear(token);
      inFlight.current = false;
      reportBusy(false);
    }
  }
  if (!data) return <p role="status">Carregando pagamento...</p>;
  if (!attemptDraft.ready || !receiptDraft.ready || !fieldsDraft.ready || !itemDraft.ready) return <p role="status">Consultando rascunho do pagamento…</p>;
  const waitingPayment = retryReceipt || Boolean(attemptDraft.record);
  const edited = fieldsDraft.status === "saved" || receiptDraft.status === "saved" || attemptDraft.status === "saved" || itemDraft.status === "saved";
  const serverVersion = String(data.record?.version ?? 0);
  if (!busy || retainedFormVersion.current === null)
    retainedFormVersion.current = data.record?.version ?? 0;
  return (
    <div ref={root} className="contents">
      {feedback.node}
      {(edited || paymentConfirmed) && <p role="status" className="text-sm text-muted-foreground">
        {paymentConfirmed ? "Confirmado no servidor" : "Salvo neste aparelho"}
      </p>}
      {(fieldsDraft.record && fieldsDraft.record.originVersion !== serverVersion ||
        receiptDraft.record && receiptDraft.record.originVersion !== serverVersion) && !waitingPayment &&
        <p role="status" className="text-sm text-muted-foreground">O pagamento mudou no servidor. Confira os valores antes de registrar.</p>}
      <PaymentForm
        key={`${scope.credential}:${scope.unit}:${scope.mode}:${JSON.stringify(order)}:${retainedFormVersion.current}:${guidedVersion}`}
        scope={scope}
        order={order}
        data={data}
        timelinePresentation={timelinePresentation}
        showHistory={showHistory}
        showProgress={showProgress}
        showReceiptMethods={showReceiptMethods}
        embedded={embedded}
        settlementReview={settlementReview}
        collectionOnly={collectionOnly}
        clientCollection={clientCollection}
        serviceOnly={serviceOnly}
        showService={showService}
        initialCashAction={initialCashAction}
        initialCashParticipant={initialCashParticipant}
        deliveryVersion={deliveryVersion}
        onServiceConfirmed={() => {
          if (mounted.current) onServiceConfirmed?.();
        }}
        busy={busy}
        setBusy={reportBusy}
        pending={pending}
        inFlight={inFlight}
        receiptGuided={
          guidedVersion !== null && guidedVersion === data.record?.version
        }
        receiptBlocked={waitingPayment || confirmedVersion !== null}
        onRegisterReceipt={(payments) => void registerReceipt(payments)}
        onRegisterPaymentChange={(command) => registerReceipt(undefined, command)}
        onRegisterItems={command => registerReceipt(undefined, undefined, command)}
        receiptEntry={receiptDraft.record?.originVersion === serverVersion ? receiptDraft.record.value : undefined}
        fieldsEntry={fieldsDraft.record?.originVersion === serverVersion ? fieldsDraft.record.value : undefined}
        itemEntry={itemDraft.record?.originVersion === serverVersion ? itemDraft.record.value : undefined}
        onReceiptEntry={value => { setPaymentConfirmed(false); receiptDraft.save(value, serverVersion); }}
        onFieldsEntry={value => { setPaymentConfirmed(false); fieldsDraft.save(value, serverVersion); }}
        onItemEntry={value => {
          if (!Object.keys(value.choices).length && !value.useCredit) {
            if (itemDraft.record) void itemDraft.clear(itemDraft.record.id);
            return;
          }
          setPaymentConfirmed(false);
          itemDraft.save(value, serverVersion);
        }}
        onItemRecorded={(version) => setConfirmedVersion(version)}
        onRefundFeedback={(kind, message) => {
          return mounted.current ? feedback.show({ kind, message }) : 0;
        }}
        onRefundClear={(token) => {
          if (mounted.current) feedback.clear(token);
        }}
      />
      {waitingPayment && (
        <Button
          type="button"
          className="min-h-11"
          disabled={busy}
          onClick={() => void registerReceipt()}
        >
          Tentar novamente
        </Button>
      )}
    </div>
  );
}
function PaymentForm({
  scope,
  order,
  data,
  timelinePresentation,
  showHistory,
  showProgress,
  showReceiptMethods,
  embedded,
  settlementReview,
  collectionOnly,
  clientCollection,
  serviceOnly,
  showService,
  initialCashAction,
  initialCashParticipant,
  deliveryVersion,
  onServiceConfirmed,
  busy,
  setBusy,
  pending,
  inFlight,
  onRefundFeedback,
  onRefundClear,
  receiptGuided,
  receiptBlocked,
  onRegisterReceipt,
  onRegisterPaymentChange,
  onRegisterItems,
  receiptEntry,
  fieldsEntry,
  itemEntry,
  onReceiptEntry,
  onFieldsEntry,
  onItemEntry,
  onItemRecorded,
}: {
  scope: FinanceScope;
  order: BasketOrder;
  data: Details;
  timelinePresentation?: TimelinePresentation;
  showHistory: boolean;
  showProgress: boolean;
  showReceiptMethods: boolean;
  embedded: boolean;
  settlementReview: boolean;
  collectionOnly: boolean;
  clientCollection: boolean;
  serviceOnly: boolean;
  showService: boolean;
  initialCashAction?: PaymentControlProps["initialCashAction"];
  initialCashParticipant?: string;
  deliveryVersion?: number;
  onServiceConfirmed: () => void;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  pending: RefObject<{ signature: string; id: string } | null>;
  inFlight: RefObject<boolean>;
  onRefundFeedback: (
    kind: "loading" | "success" | "error",
    message: string,
  ) => number;
  onRefundClear: (token: number) => void;
  receiptGuided: boolean;
  receiptBlocked: boolean;
  onRegisterReceipt: (payments: ReceiptPayment[]) => void;
  onRegisterPaymentChange: (command: PaymentChange) => Promise<boolean | undefined>;
  onRegisterItems: (command: ItemPaymentCommand) => Promise<boolean | undefined>;
  receiptEntry?: ReceiptEntryDraft;
  fieldsEntry?: PaymentFieldsDraft;
  itemEntry?: ItemPaymentDraft;
  onReceiptEntry: (draft: ReceiptEntryDraft) => void;
  onFieldsEntry: (draft: PaymentFieldsDraft) => void;
  onItemEntry: (draft: ItemPaymentDraft) => void;
  onItemRecorded: (version: number) => void;
}) {
  const { operator } = useOperatorAccess();
  const inCash = useContext(CashWorkspaceContext);
  const navigation = useContext(OperationalNavigationContext);
  const restrictCashTools = clientCollection || (collectionOnly && !inCash);
  const fieldRoot = usePaymentFieldReveal<HTMLElement>();
  const record = data.record;
  const receivedMethods = showReceiptMethods && record?.receipt
    ? [...new Set([record.receipt, ...(record.supplements ?? [])].map((payment) => payment.method))]
    : [];
  const [participantId, setParticipantId] = useState(fieldsEntry?.participantId ?? (scope.mode === "caixa" && initialCashAction === "refund" ? initialCashParticipant ?? "" : ""));
  const [paymentByItems, setPaymentByItems] = useState(fieldsEntry?.paymentByItems ?? false);
  const [pixPath, setPixPath] = useState<"auto" | "pix" | "other">("auto");
  const balance = data.balanceCents ?? data.totalCents - netReceived(record);
  const settlementBlock = settlementCheckMessage(data.settlementBlocker) ??
    (settlementReview && data.returnRequired && !data.storeReturn
      ? settlementCheckMessage("finance_settlement_return_pending")
      : undefined);
  const pixEligible = scope.unit === "matriz" && data.delivery && data.requiresLinkedTerminal && !clientCollection;
  const pixScope = { ...scope, order };
  const pix = useDeliveryPix(pixEligible ? pixScope : undefined);
  const hasActivePix = pix?.charge?.state === "pending" || pix?.charge?.state === "creating" || pix?.charge?.state === "review";
  const onlyPix = data.receivingPolicy?.methods.length === 1 && data.receivingPolicy.methods[0] === "pix";
  const showPix = pixEligible && (hasActivePix || pixPath === "pix" ||
    (pix?.configured && (onlyPix || (pixPath === "auto" && data.preference === "pix"))));
  const nextPlanned = remainingPaymentPlan(data.paymentPlan, record)?.[0];
  const dividing = Boolean(data.paymentPlan?.length);
  const [partAmount, setPartAmount] = useState(
    fieldsEntry?.partAmount ?? displayAmount(
      balance > 0
        ? Math.min(balance, nextPlanned?.amountCents ?? balance)
        : Math.max(0, -balance),
    ),
  );
  const [refundMode, setRefundMode] = useState(scope.mode === "caixa" && initialCashAction === "refund" && Boolean(record?.tableSplit) && balance < 0);
  const [refundConfirmed, setRefundConfirmed] = useState(false);
  const http = useClientRequests();
  const [method, setMethod] = useState<(typeof methods)[number][0]>(
    fieldsEntry?.method ?? nextPlanned?.method ??
      record?.receipt?.method ??
      (methods.some(([m]) => m === data.preference)
        ? (data.preference as (typeof methods)[number][0])
        : "cash"),
  );
  const [terminal, setTerminal] = useState<"Sipag" | "Cielo">(
    fieldsEntry?.terminal ?? (record?.receipt?.terminal === "Cielo" ? "Cielo" : "Sipag"),
  );
  const [equipmentId, setEquipmentId] = useState(
    fieldsEntry?.equipmentId ?? record?.receipt?.equipment?.id ?? "",
  );
  const [equipmentVersion, setEquipmentVersion] = useState(
    fieldsEntry?.equipmentVersion ?? record?.receipt?.equipment?.version,
  );
  const equipment = data.equipment?.rows.find((row) => row.id === equipmentId);
  const [tender, setTender] = useState(
    fieldsEntry?.tender ?? displayAmount(
      nextPlanned && balance > 0
        ? Math.min(balance, nextPlanned.amountCents)
        : balance > 0 && record?.receipt
          ? balance
          : (record?.receipt?.tenderCents ?? data.totalCents),
    ),
  );
  const [change, setChange] = useState(
    fieldsEntry?.change ?? displayAmount(
      balance > 0 && record?.receipt ? 0 : (record?.receipt?.changeCents ?? 0),
    ),
  );
  const [reference, setReference] = useState(
    fieldsEntry?.reference ?? (balance > 0 && record?.receipt ? "" : (record?.receipt?.reference ?? "")),
  );
  const [cash, setCash] = useState(
    displayAmount(record?.presented?.cashCents ?? data.expectedCashCents),
  );
  const [note, setNote] = useState("");
  const [edit, setEdit] = useState(scope.mode === "caixa" && initialCashAction === "correct" && isManagerRole(operator?.role) &&
    Boolean(record?.receipt && !record.saleId && !record.adjustmentVersion && !record.supplements?.length)),
    [issue, setIssue] = useState(false);
  const [error, setError] = useState("");
  const [denied, setDenied] = useState(false);
  const mounted = useRef(true);
  const saveFields = useRef(onFieldsEntry);
  saveFields.current = onFieldsEntry;
  const draftFields = { participantId, partAmount, method, tender, change, terminal, equipmentId, equipmentVersion, reference, paymentByItems };
  const fieldState = JSON.stringify(draftFields);
  const lastFields = useRef(fieldState);
  useEffect(() => {
    if (serviceOnly || lastFields.current === fieldState) return;
    lastFields.current = fieldState;
    saveFields.current(JSON.parse(fieldState) as PaymentFieldsDraft);
  }, [fieldState, serviceOnly]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const manager = isManagerRole(operator?.role),
    cashier = scope.mode === "caixa";
  async function act(action: PaymentControlAction) {
    if (inFlight.current || (receiptBlocked && !serviceOnly)) return;
    const selectedParticipant =
      action === "correct_receipt"
        ? record?.receipt?.participantId
        : participantId;
    if (
      record?.tableSplit &&
      ["receive", "receive_supplement", "correct_receipt", "refund"].includes(
        action,
      ) &&
      (!selectedParticipant ||
        (action !== "refund" && data.splitProgress?.needsReview))
    ) {
      setError("Selecione o participante e confira a divisão da conta.");
      return;
    }
    const payment: FunctionArgs<
      typeof api.operations.finance.change
    >["payment"] =
      action === "refund"
        ? {
            method,
            confirmedExternalRefund: refundConfirmed,
            reference: reference.trim(),
            amountCents: amount(partAmount),
            ...(selectedParticipant
              ? { participantId: selectedParticipant }
              : {}),
          }
        : action === "receive" ||
            action === "correct_receipt" ||
            action === "receive_supplement"
          ? {
              method,
              ...(selectedParticipant
                ? { participantId: selectedParticipant }
                : {}),
              ...((dividing || record?.tableSplit) &&
              action !== "correct_receipt"
                ? { amountCents: amount(partAmount) }
                : {}),
              ...(method === "cash"
                ? { tenderCents: amount(tender), changeCents: amount(change) }
                : {}),
              ...(method !== "cash" && equipment
                ? {
                    equipmentId: equipment.id,
                    equipmentVersion,
                    terminal: equipment.brand,
                  }
                : ["credit", "debit"].includes(method) &&
                    !data.equipment?.configured
                  ? { terminal }
                  : {}),
              ...(reference.trim() ? { reference: reference.trim() } : {}),
            }
          : undefined;
    const cashCents = ["present", "check"].includes(action)
      ? amount(cash)
      : undefined;
    if (
      payment?.amountCents !== undefined &&
      (!Number.isSafeInteger(payment.amountCents) ||
        payment.amountCents <= 0 ||
        payment.amountCents > (action === "refund" ? -balance : balance))
    ) {
      setError("Informe um valor maior que zero e até o saldo disponível.");
      onRefundFeedback("error", "Confira o valor desta forma de pagamento.");
      return;
    }
    if (
      (cashCents !== undefined && !Number.isSafeInteger(cashCents)) ||
      (payment?.tenderCents !== undefined &&
        (!Number.isSafeInteger(payment.tenderCents) ||
          !Number.isSafeInteger(payment.changeCents)))
    ) {
      setError("Confira os valores informados.");
      return;
    }
    const command = {
      action,
      expectedVersion: record?.version ?? 0,
      ...(payment ? { payment } : {}),
      ...(cashCents !== undefined ? { cashCents } : {}),
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(action === "release_table" && data.comanda
        ? { expectedComandaVersion: data.comanda.version }
        : {}),
    };
    if (action === "receive" || action === "receive_supplement" || action === "correct_receipt") {
      const confirmed = await onRegisterPaymentChange(command);
      if (confirmed && mounted.current) setEdit(false);
      return;
    }
    const payload = { ...scope, order, ...command };
    const signature = JSON.stringify(payload);
    if (pending.current?.signature !== signature)
      pending.current = { signature, id: clientRequestId() };
    inFlight.current = true;
    setBusy(true);
    setError("");
    const receivingAction =
      Boolean(
        dividing ||
        data.paymentPlan?.length ||
        (record?.receipt && balance > 0 && !record.adjustmentVersion),
      ) &&
      ["receive", "receive_supplement", "correct_receipt"].includes(action);
    const refundAction =
      receivingAction ||
      action === "refund" ||
      (action === "check" && data.refundStatus?.stage === "check");
    const physicalService = serviceOnly && action === "serve";
    const feedbackToken =
      refundAction || physicalService
        ? onRefundFeedback(
            "loading",
            physicalService
              ? "Confirmando..."
              : action === "refund"
                ? "Registrando devolução..."
                : receivingAction
                  ? "Registrando recebimento..."
                  : "Conferindo devolução...",
          )
        : undefined;
    try {
      await http.mutation(api.operations.finance.change, {
        ...payload,
        operationId: pending.current.id,
      });
      pending.current = null;
      if (action === "refund")
        onRefundFeedback("success", "Devolução registrada.");
      else if (action === "check" && data.refundStatus?.stage === "check")
        onRefundFeedback("success", "Devolução conferida.");
      else if (receivingAction)
        onRefundFeedback("success", "Recebimento registrado.");
      else if (physicalService) {
        onRefundFeedback("success", "Entrega confirmada.");
        onServiceConfirmed();
      }
      if (!mounted.current) return;
      setEdit(false);
      setIssue(false);
      setRefundMode(false);
      if (
        action !== "refund" &&
        !physicalService &&
        !receivingAction &&
        !(action === "check" && data.refundStatus?.stage === "check")
      )
        toast.success("Salvo.");
    } catch (reason) {
      if (!mounted.current) return;
      const code = reason instanceof ConvexError ? String(reason.data) : "";
      const settlementReason = action === "check" && data.delivery ? settlementCheckMessage(code) : undefined;
      if (
        refundAction &&
        !["client_unauthenticated", "client_forbidden"].includes(code)
      )
        onRefundFeedback(
          "error",
          ["finance_conflict", "finance_operation_conflict"].includes(code)
            ? "Pagamento atualizado. Revise antes de salvar."
            : ["client_unauthenticated", "client_forbidden"].includes(code)
              ? "Acesso não autorizado. Faça login novamente."
              : settlementReason ?? (code === "finance_note_required"
                ? "Informe o motivo."
                : "Não foi possível salvar. Tente novamente."),
        );
      if (["finance_conflict", "finance_operation_conflict"].includes(code)) {
        pending.current = null;
        if (!refundAction)
          setError("Pagamento atualizado. Revise antes de salvar.");
      } else if (
        ["client_unauthenticated", "client_forbidden"].includes(code)
      ) {
        pending.current = null;
        setDenied(true);
      } else if (!refundAction)
        setError(
          settlementReason ?? (code === "terminal_payment_required" ||
            code === "terminal_payment_unavailable"
            ? "Selecione uma maquineta disponível e revise antes de salvar."
            : code === "finance_invalid_payment"
              ? "O dinheiro recebido menos o troco deve corresponder ao total."
              : code === "finance_fund_required"
                ? "O Caixa precisa registrar o dinheiro de troco deste pedido."
                : code === "finance_note_required"
                  ? "Informe o motivo."
                  : "Não foi possível salvar. Tente novamente."),
        );
    } finally {
      if (feedbackToken !== undefined) onRefundClear(feedbackToken);
      inFlight.current = false;
      setBusy(false);
    }
  }
  if (denied)
    return (
      <p role="alert" className={catalogReadingTextClassName}>
        Acesso não autorizado. Faça login novamente.
      </p>
    );
  const action = (
    label: string,
    value: PaymentControlAction,
    disabled = false,
  ) =>
    (serviceOnly && value === "serve") ||
    (data.delivery &&
      ["receive", "receive_supplement", "present", "check"].includes(value)) ? (
      <DeliveryActionButton
        tone={value === "check" || value === "serve" ? "conference" : "payment"}
        data-operational-guide-unit={scope.unit}
        data-operational-guide-step={["serve", "receive", "receive_supplement", "refund", "present", "check"].includes(value) ? 35 : undefined}
        icon={
          value === "check" || value === "serve" ? (
            <ClipboardCheck aria-hidden="true" />
          ) : value === "present" ? (
            <ReceiptText aria-hidden="true" />
          ) : (
            <Banknote aria-hidden="true" />
          )
        }
        disabled={busy || disabled || (receiptBlocked && !serviceOnly)}
        onClick={() => void act(value)}
      >
        {label}
      </DeliveryActionButton>
    ) : (
      <Button
        type="button"
        size="lg"
        data-operational-guide-unit={scope.unit}
        data-operational-guide-step={["serve", "receive", "receive_supplement", "refund", "present", "check"].includes(value) ? 35 : undefined}
        className={`h-auto min-h-11 w-full whitespace-normal py-2 font-bold ${catalogReadingTextClassName}`}
        disabled={busy || disabled || receiptBlocked}
        onClick={() => void act(value)}
      >
        {label}
      </Button>
    );
  if (serviceOnly) {
    if (
      data.cancelled ||
      data.delivery ||
      data.table ||
      data.comanda ||
      !data.ready ||
      data.physicalConfirmed ||
      record?.served
    )
      return null;
    return (
      <>
        {action("Confirmar retirada", "serve")}
        {error && (
          <p
            role="alert"
            className={`font-semibold text-red-700 dark:text-red-300 ${catalogReadingTextClassName}`}
          >
            {error}
          </p>
        )}
      </>
    );
  }
  return (
    <section
      ref={fieldRoot}
      data-payment-fields
      className={embedded ? "min-w-0 space-y-3" : panel}
      aria-label="Pagamento do pedido"
    >
      {showProgress && (
        <FinanceTimeline
          data={data}
          presentation={timelinePresentation ?? "compact"}
          showSteps
        />
      )}
      {!embedded && (
        <div className="flex min-w-0 items-center justify-between gap-3">
          <h3 className={catalogSectionTitleClassName}>Pagamento</h3>
          <PaymentCashLink
            scope={scope}
            order={order}
            available={Boolean(record?.receipt)}
            busy={busy}
            onBusyChange={setBusy}
          />
        </div>
      )}
      {data.table && (
        <TableSplitControl scope={scope} order={order} data={data} />
      )}
      <OrderFinancialBreakdown
        charges={data.charges}
        showPaidDeliveryFee={settlementReview && (data.charges?.deliveryCents ?? 0) > 0}
        deliveryFeeLabel={settlementReview ? "Taxa de entrega" : undefined}
        paymentComplete={Boolean(
          record?.receipt && !record.issue && balance === 0 && !data.cancelled,
        )}
      />
      {receivedMethods.length > 0 && (
        <p className={catalogReadingTextClassName}>
          <strong>Recebido via</strong> · {receivedMethods.map((method) =>
            methods.find(([value]) => value === method)?.[1] ?? method
          ).join(" · ")}
        </p>
      )}
      <PaymentBalanceSummary
        totalCents={data.totalCents}
        receivedCents={netReceived(record)}
        refunding={data.cancelled || balance < 0}
      />
      {data.deliveryPix && !showPix && <DeliveryPixStatus state={data.deliveryPix.state} />}
      {balance < 0 && (
        <div>
          <p
            className={`font-bold text-amber-700 dark:text-amber-300 ${catalogReadingTextClassName}`}
          >
            Devolução pendente · {money(-balance)}
          </p>

          {cashier && !restrictCashTools && record?.tableSplit && (
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={busy}
              onClick={() => {
                setReference("");
                setPartAmount(displayAmount(-balance));
                setRefundMode((v) => !v);
              }}
            >
              Registrar devolução
            </Button>
          )}
        </div>
      )}
      {cashier &&
        !restrictCashTools &&
        record?.receipt &&
        !record.tableSplit && (
          <OrderRefundEntry
            scope={scope}
            order={order}
            onBusyChange={setBusy}
            onCompleted={() =>
              onRefundFeedback("success", "Devolução registrada.")
            }
          />
        )}
      {scope.mode === "caixa" &&
        !data.cancelled &&
        record?.receipt &&
        balance >= 0 && (clientCollection ? (
          <InlineOrderSection title="Recibo">
            <PurchaseReceiptButton scope={scope} order={order} />
          </InlineOrderSection>
        ) : <PurchaseReceiptButton scope={scope} order={order} />)}
      {((balance > 0 && !data.cancelled) || edit || refundMode) && (
        <div className="space-y-3">
          {data.splitProgress && (
            <label className="block font-semibold">
              Participante
              <PaymentMethodSelect
                containerClassName="mt-2"
                className={field}
                disabled={busy || edit}
                value={
                  edit ? (record?.receipt?.participantId ?? "") : participantId
                }
                onChange={(e) => {
                  const id = e.target.value;
                  setParticipantId(id);
                  const person = data.splitProgress!.participants.find(
                    (p) => p.id === id,
                  );
                  const cents = refundMode
                    ? Math.min(-balance, person?.receivedCents ?? 0)
                    : Math.min(balance, person?.remainingCents ?? 0);
                  setPartAmount(displayAmount(cents));
                  setTender(displayAmount(cents));
                  setChange("0,00");
                }}
              >
                <option value="" disabled>
                  Selecionar pessoa
                </option>
                {data.splitProgress.participants
                  .filter((p) =>
                    edit || refundMode
                      ? p.receivedCents > 0
                      : p.remainingCents > 0,
                  )
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ·{" "}
                      {money(refundMode ? p.receivedCents : p.remainingCents)}
                    </option>
                  ))}
              </PaymentMethodSelect>
            </label>
          )}
          {!edit && !refundMode && !showPix && (
            <div className="flex gap-2" aria-label="Modo de pagamento">
              <Button
                variant={paymentByItems ? "outline" : "default"}
                disabled={busy || receiptBlocked}
                onClick={() => setPaymentByItems(false)}
              >
                Por valor
              </Button>
              <Button
                variant={paymentByItems ? "default" : "outline"}
                disabled={busy || receiptBlocked}
                onClick={() => setPaymentByItems(true)}
              >
                Selecionar itens
              </Button>
            </div>
          )}
          {!edit && !refundMode && showPix ? (
            <>
              {pix?.configured && !pix.canGenerate && !hasActivePix && <p role="status">A emissão de nova cobrança Pix está indisponível para este pedido.</p>}
              <DeliveryPixCharge scope={pixScope} data={pix} onBack={() => setPixPath("other")} />
            </>
          ) : !edit && !refundMode && paymentByItems ? (
            <ItemPaymentSelector
              key={participantId}
              participantId={participantId || undefined}
              scope={scope}
              order={order}
              data={data}
              blocked={busy || receiptBlocked}
              deliveryVersion={deliveryVersion}
              onRecorded={onItemRecorded}
              onBusyChange={setBusy}
              initialDraft={itemEntry}
              onDraftChange={onItemEntry}
              onSubmitAttempt={onRegisterItems}
            />
          ) : !edit && !refundMode ? (
            <>
            <ReceiptPaymentFields
              key={participantId}
              data={data}
              availableCents={
                record?.tableSplit
                  ? Math.min(
                      balance,
                      data.splitProgress?.participants.find(
                        (person) => person.id === participantId,
                      )?.remainingCents ?? 0,
                    )
                  : balance
              }
              participantId={participantId || undefined}
              busy={busy || receiptBlocked}
              disabled={Boolean(
                record?.tableSplit &&
                (!participantId || data.splitProgress?.needsReview),
              )}
              guided={receiptGuided}
              confirmDelivery={deliveryVersion !== undefined}
              integratedPix={Boolean(pix?.configured)}
              onPixAccount={pixEligible && (!data.receivingPolicy || data.receivingPolicy.methods.includes("pix"))
                ? () => setPixPath("pix") : undefined}
              onRegister={onRegisterReceipt}
              initialDraft={receiptEntry}
              onDraftChange={onReceiptEntry}
              terminalResolution={<TerminalResolution scope={scope} order={order} paymentMode={scope.mode} disabled={busy || receiptBlocked} />}
            />
            </>
          ) : (
            <>
              {refundMode && (
                <label className={`block ${catalogReadingTextClassName}`}>
                  Valor da devolução
                  <CatalogMoneyInput
                    className={field}
                    disabled={busy}
                    value={partAmount}
                    onValueChange={(value) => {
                      if (tender === partAmount && amount(change) === 0)
                        setTender(value);
                      setPartAmount(value);
                    }}
                  />
                </label>
              )}
              <div
                role="group"
                aria-label="Forma recebida"
                className="grid grid-cols-2 gap-2"
              >
                {methods.map(([value, label]) => (
                  <Button
                    key={value}
                    type="button"
                    variant="outline"
                    size="lg"
                    className="min-h-11 justify-start gap-2"
                    aria-pressed={method === value}
                    disabled={busy}
                    onClick={() => setMethod(value)}
                  >
                    <CatalogChoiceMarker active={method === value} />
                    {label}
                  </Button>
                ))}
              </div>
              {method === "cash" && !refundMode && (
                <>
                  <label className={`block ${catalogReadingTextClassName}`}>
                    Dinheiro recebido
                    <CatalogMoneyInput
                      className={field}
                      value={tender}
                      data-operational-guide-unit={scope.unit}
                      data-operational-guide-step={!tender.trim() ? 10 : undefined}
                      disabled={busy}
                      onValueChange={setTender}
                    />
                  </label>
                  <label className={`block ${catalogReadingTextClassName}`}>
                    Troco devolvido
                    <CatalogMoneyInput
                      className={field}
                      value={change}
                      disabled={busy}
                      onValueChange={setChange}
                    />
                  </label>
                </>
              )}
              {!refundMode &&
                (["credit", "debit"].includes(method) &&
                  (data.equipment?.configured || data.requiresLinkedTerminal) &&
                  !data.equipment?.rows.length ? (
                  <UnavailableTerminal>
                    <TerminalResolution scope={scope} order={order} paymentMode={scope.mode} disabled={busy} />
                  </UnavailableTerminal>
                ) : method !== "cash" && data.equipment?.configured ? (
                  <label className={`block ${catalogReadingTextClassName}`}>
                    {method === "pix" ? "Maquineta (opcional)" : "Maquineta"}
                    <PaymentMethodSelect
                      containerClassName="mt-2"
                      className={field}
                      value={equipmentId}
                      data-operational-guide-unit={scope.unit}
                      data-operational-guide-step={!equipmentId && method !== "pix" ? 15 : undefined}
                      disabled={busy}
                      onChange={(e) => {
                        setEquipmentId(
                          e.target.value as Id<"paymentTerminals">,
                        );
                        setEquipmentVersion(
                          data.equipment.rows.find(
                            (row) => row.id === e.target.value,
                          )?.version,
                        );
                      }}
                    >
                      <option value="">
                        {method === "pix" ? "Pix na conta" : "Selecionar"}
                      </option>
                      {data.equipment.rows.map((row) => (
                        <option key={row.id} value={row.id}>
                          {row.name} · {row.brand} · {row.terminalNumber}
                        </option>
                      ))}
                    </PaymentMethodSelect>
                  </label>
                ) : (
                  ["credit", "debit"].includes(method) && (
                    <label className={`block ${catalogReadingTextClassName}`}>
                      Maquineta
                      <PaymentMethodSelect
                        containerClassName="mt-2"
                        className={field}
                        value={terminal}
                        disabled={busy}
                        onChange={(e) =>
                          setTerminal(e.target.value as "Sipag" | "Cielo")
                        }
                      >
                        <option>Sipag</option>
                        <option>Cielo</option>
                      </PaymentMethodSelect>
                    </label>
                  )
                ))}
              {((method !== "cash" && !refundMode) || refundMode) && (
                <label className={`block ${catalogReadingTextClassName}`}>
                  {refundMode
                    ? "Referência da devolução"
                    : "Referência da transação (opcional)"}
                  <input
                    className={field}
                    value={reference}
                    data-operational-guide-unit={scope.unit}
                    data-operational-guide-step={refundMode && !reference.trim() ? 12 : undefined}
                    maxLength={120}
                    disabled={busy}
                    onChange={(e) => setReference(e.target.value)}
                  />
                </label>
              )}
              {refundMode && (
                <Button
                  type="button"
                  variant="ghost"
                  role="checkbox"
                  aria-checked={refundConfirmed}
                  data-operational-guide-unit={scope.unit}
                  data-operational-guide-step={!refundConfirmed ? 20 : undefined}
                  className="min-h-11 h-auto w-full justify-start gap-3 whitespace-normal text-left"
                  onClick={() => setRefundConfirmed((value) => !value)}
                >
                  <CatalogChoiceMarker active={refundConfirmed} />
                  Confirmo que o valor foi devolvido ao cliente
                </Button>
              )}
              {action(
                refundMode
                  ? "Confirmar devolução realizada"
                  : edit
                    ? "Salvar correção"
                    : record?.receipt
                      ? record.adjustmentVersion
                        ? "Receber complemento"
                        : "Confirmar recebimento"
                      : "Confirmar recebimento",
                refundMode
                  ? "refund"
                  : edit
                    ? "correct_receipt"
                    : record?.receipt
                      ? "receive_supplement"
                      : "receive",
                (refundMode &&
                  (!refundConfirmed ||
                    !reference.trim() ||
                    note.trim().length < 3)) ||
                  Boolean(
                    record?.tableSplit &&
                    ((!edit && !participantId) ||
                      (!refundMode && data.splitProgress?.needsReview)),
                  ),
              )}
            </>
          )}
        </div>
      )}
      {!collectionOnly && record?.receipt && (
        <div className={catalogReadingTextClassName}>
          {record.saleId && (
            <p className="font-semibold">
              {record.state === "pending"
                ? "Venda registrada · ajuste pendente"
                : "Pagamento conferido · venda registrada"}
            </p>
          )}
          {(data.completion?.completed ?? record.state === "finalized") ? (
            <p className="font-bold text-green-700 dark:text-green-300">
              Atendimento finalizado
            </p>
          ) : record.saleId ? (
            <p>
              {!data.physicalConfirmed
                ? "Entrega ou retirada pendente"
                : data.comanda && !data.comanda.released
                  ? "Saída do cliente pendente"
                  : data.returnRequired && !data.storeReturn
                    ? "Volta à loja pendente"
                    : "Conferência ou ocorrência pendente"}
            </p>
          ) : null}
        </div>
      )}
      {record?.receipt &&
        !record.saleId &&
        !record.adjustmentVersion &&
        !record.supplements?.length &&
        manager &&
        !restrictCashTools &&
        !edit && (
          <EditIconButton
            label="Editar recebimento"
            disabled={busy}
            onClick={() => setEdit(true)}
          />
        )}
      {cashier &&
        !restrictCashTools &&
        !data.cancelled &&
        data.dispatchState === "assigned" && (
          <CashChangeHandoff {...scope} order={order} summary={false} />
        )}
      {data.settlementRequired &&
        (!restrictCashTools || !cashier) &&
        record &&
        (record.receipt ||
          data.cancelled ||
          (record.adjustmentVersion && data.totalCents === 0)) &&
        (!record.saleId || record.state === "pending") && (
          <div className="space-y-2">
            <h3 className={catalogSectionTitleClassName}>Acerto com o caixa</h3>
            <p>Dinheiro esperado · {money(data.expectedCashCents)}</p>
            {record.presented && (
              <p>
                Apresentado · {money(record.presented.cashCents)} ·{" "}
                {record.presented.fact.actor.name}
              </p>
            )}
            {(scope.mode === "delivery" ||
              manager ||
              (cashier && record.presented)) && (
              <label className={`block ${catalogReadingTextClassName}`}>
                {cashier
                  ? "Dinheiro conferido no Caixa"
                  : "Dinheiro entregue ao Caixa"}
                <CatalogMoneyInput
                  className={field}
                  value={cash}
                  disabled={busy}
                  onValueChange={setCash}
                />
              </label>
            )}
            {(scope.mode === "delivery" || (manager && !cashier)) &&
              action(
                record.presented ? "Corrigir acerto" : "Apresentar acerto",
                "present",
                (data.dispatchState !== "delivered" && !data.cancelled) ||
                  Boolean(data.returnRequired && !data.storeReturn) ||
                  balance !== 0,
              )}
          </div>
        )}
      {record?.checked?.differenceCents !== undefined &&
        record.checked.differenceCents !== 0 && (
          <p
            role="alert"
            className="rounded-[10px] border border-red-300 p-3 font-bold text-red-700 motion-safe:animate-pulse dark:text-red-300"
          >
            Diferença no acerto · {money(record.checked.differenceCents)}
            <br />
            {record.checked.note}
          </p>
        )}
      {data.delivery &&
        data.settlementRequired &&
        record?.presented &&
        !cashier && (
          <p
            role="status"
            className="rounded-[10px] border border-amber-300 bg-amber-50 p-2 text-center font-bold text-amber-900 dark:border-amber-600 dark:bg-amber-950/40 dark:text-amber-200"
          >
            Aguardando caixa
          </p>
        )}
      {cashier &&
        !restrictCashTools &&
        !data.settlementRequired &&
        record &&
        (record.receipt?.method === "cash" ||
          record.supplements?.some((r) => r.method === "cash") ||
          data.cancelled) &&
        (!record.saleId || record.state === "pending") && (
          <label className={`block ${catalogReadingTextClassName}`}>
            Dinheiro conferido no Caixa
            <CatalogMoneyInput
              className={field}
              value={cash}
              disabled={busy}
              onValueChange={setCash}
            />
          </label>
        )}
      {cashier && data.delivery && settlementBlock && <div className="grid gap-1.5">
        <p role="status">{settlementBlock}</p>
        {data.settlementBlocker === "cash_shift_in_closing" && !inCash && navigation &&
          <Button type="button" variant="outline" className="min-h-11"
            onClick={() => navigation.navigate("caixa")}>Abrir Turno do Caixa</Button>}
      </div>}
      {cashier &&
        !restrictCashTools &&
        record &&
        (record.receipt ||
          data.cancelled ||
          (record.adjustmentVersion && data.totalCents === 0)) &&
        (!record.saleId || record.state === "pending") &&
        action(
          data.delivery ? "Conferir acerto da entrega" : "Conferir no Caixa",
          "check",
          Boolean(
            record.issue ||
            settlementBlock ||
            balance !== 0 ||
            (data.settlementRequired &&
              (!record.presented ||
                (data.returnRequired && !data.storeReturn))),
          ),
        )}
      {showService &&
        !data.delivery &&
        data.ready &&
        !data.physicalConfirmed &&
        (!data.comanda ||
          (data.comanda.state === "fechamento" &&
            (!data.comanda.released || record?.adjustmentVersion))) &&
        !record?.served &&
        action(
          data.comanda
            ? "Confirmar atendimento"
            : "Confirmar retirada / atendimento",
          "serve",
        )}
      {data.comanda &&
        !data.comanda.released &&
        record &&
        (record.saleId ||
          ((data.cancelled ||
            (record.adjustmentVersion && data.totalCents === 0)) &&
            record.checked?.differenceCents === 0)) &&
        action(
          "Confirmar saída e liberar mesa",
          "release_table",
          (!record.served && !data.cancelled) ||
            Boolean(record.issue) ||
            (!data.ready && !data.cancelled) ||
            balance !== 0 ||
            record.state === "pending",
        )}
      {data.comanda?.released && (
        <div className={catalogReadingTextClassName}>
          <p className="font-semibold text-[#596442] dark:text-[#d6dfbd]">
            Mesa liberada
          </p>
          <p>
            {data.comanda.released.actor.name} ·{" "}
            {new Date(data.comanda.released.at).toLocaleString("pt-BR")}
          </p>
        </div>
      )}
      {cashier && !restrictCashTools && record?.receipt && (
        <PaymentFeeReconciliation
          scope={scope}
          order={order}
          onBusyChange={setBusy}
        />
      )}
      {record?.issue && (
        <p
          role="alert"
          className="rounded-[10px] border border-red-300 p-3 font-bold text-red-700 motion-safe:animate-pulse dark:text-red-300"
        >
          {record.issue}
        </p>
      )}
      <Button
        type="button"
        variant="outline"
        className={settlementReview ? "min-h-11 w-full" : "min-h-11"}
        disabled={busy}
        onClick={() => setIssue((v) => !v)}
      >
        {record?.issue ? "Registrar solução" : "Problema no pagamento"}
      </Button>
      {(edit ||
        refundMode ||
        issue ||
        record?.fund ||
        record?.presented ||
        record?.checked?.differenceCents) && (
        <label className={`block ${catalogReadingTextClassName}`}>
          Motivo / observação
          <textarea
            className={`${field} min-h-20`}
            maxLength={500}
            disabled={busy}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
      )}
      {issue &&
        action(
          "Salvar",
          record?.issue ? "resolve_issue" : "report_issue",
          !note.trim() ||
            (Boolean(record?.issue) && scope.mode === "delivery" && !manager),
        )}
      {error && (
        <p role="alert" className={catalogReadingTextClassName}>
          {error}
        </p>
      )}
      {showHistory && (
        <InlineOrderSection title="Histórico">
          <OrderFinancialHistory scope={scope} order={order} />
        </InlineOrderSection>
      )}
    </section>
  );
}

function settlementCheckMessage(code?: string | null) {
  switch (code) {
    case "finance_settlement_return_pending":
      return "Registre a volta do entregador à loja antes de conferir o acerto.";
    case "finance_settlement_equipment_pending":
      return "Confirme o recebimento físico da maquineta no Caixa antes de conferir o acerto.";
    case "finance_settlement_equipment_decision":
      return "O entregador precisa escolher se vai devolver ou manter a maquineta desta saída.";
    case "finance_settlement_equipment_unavailable":
      return "A maquineta vinculada está indisponível. Confira a situação em Caixa → Equipamentos do turno.";
    case "finance_settlement_presentation_pending":
      return "Aguarde o entregador apresentar o acerto ao Caixa.";
    case "cash_shift_in_closing":
      return "O turno está em fechamento. Se o repasse ainda aguarda confirmação, use Voltar à conferência no Turno do Caixa.";
    case "finance_already_closed":
      return "Já existe uma venda registrada para este pedido. Confira o histórico do acerto antes de prosseguir.";
    case "credit_order_changed":
      return "Revise as condições da venda a prazo antes de conferir o acerto.";
    default:
      return undefined;
  }
}

/** Same finance gate as the payment control, without exposing operational actions in History. */
export function PaymentHistory({
  scope,
  order,
}: {
  scope: FinanceScope;
  order: BasketOrder;
}) {
  return (
    <ChronologicalHistory>
      <OrderFinancialHistory scope={scope} order={order} />
    </ChronologicalHistory>
  );
}
