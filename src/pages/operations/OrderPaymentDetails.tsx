import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { EditIconButton } from "@/components/ui/EditIconButton";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { useOrderPaymentSection } from "../catalog/_components/orderPaymentSection";
import { useQuery } from "convex/react";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { hasOperationalRole } from "@/convex/auth/rolePermissions";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { Button } from "@/components/ui/button";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { CheckoutPaymentStep } from "../catalog/_components/CheckoutPaymentStep";
import {
  checkoutPaymentInput,
  formatCheckoutMoney,
  getCheckoutPaymentIssue,
  parseCheckoutMoney,
  type CheckoutPaymentDraft,
} from "../catalog/_components/checkoutPayment";
import { catalogContactFieldClassName } from "../catalog/_components/CatalogContactFields";
import { CatalogMoneyInput } from "../catalog/_components/CatalogMoneyInput";
import { operationalSaveErrorMessage } from "../catalog/_components/operationalFeedback";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import { PaymentControl, type FinanceScope } from "./PaymentControl";
import { TableSplitControl } from "./TableSplitControl";
import { useOrderCardControls, useOrderCardDirectAction } from "../catalog/_components/OrderSummaryCard";
import { CounterOrderPayment } from "./CounterOrderPayment";
import { PaymentCashLink } from "./PaymentPageTools";
import { CashWorkspaceContext } from "./paymentCashVisit";
import { useContext } from "react";
import { HeaderSurfaceBackButton } from "../catalog/_components/HeaderSurfaceBackButton";
import { OperationalFinancialBadge } from "./OperationalFinancialBadge";
import {
  orderPaymentDetailRef,
  orderPaymentReportRef,
  orderPaymentSaveRef,
  type OrderPaymentSelection,
} from "./orderPaymentReferences";

export type OrderPaymentDetailsProps = {
  scope: FinanceScope;
  order: BasketOrder;
  onBusyChange?: (busy: boolean) => void;
  showReceive?: boolean;
  clientCollection?: boolean;
  onPaymentRegistered?: (result: {
    balanceCents: number;
    version: number;
  }) => void;
};

export function OrderPaymentDetails(props: OrderPaymentDetailsProps) {
  const card = useOrderCardControls();
  return card?.cleanCounter ? (
    <CounterOrderPayment {...props} />
  ) : (
    <InlineOrderPaymentDetails {...props} />
  );
}

function InlineOrderPaymentDetails({
  scope,
  order,
  onBusyChange,
  showReceive = true,
  clientCollection = false,
  onPaymentRegistered,
}: OrderPaymentDetailsProps) {
  const { operator } = useOperatorAccess();
  const inCash = useContext(CashWorkspaceContext);
  const financialScope = {
    ...scope,
    mode:
      scope.mode === "delivery"
        ? ("delivery" as const)
        : hasOperationalRole(operator, ["gerente", "caixa"], scope.unit)
          ? ("caixa" as const)
          : ("atendimento" as const),
  };
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const card = useOrderCardControls();
  const section = useOrderPaymentSection();
  const data = useQuery(orderPaymentDetailRef, { ...financialScope, order });
  if (!data)
    return section ? null : <p role="status">Carregando pagamento...</p>;
  const body = (
    <>
      {section && data.canReceive && showReceive && (
        <span
          className="flex items-center justify-between"
          inert={busy || undefined}
        >
          <HeaderSurfaceBackButton
            ariaLabel="Voltar para o pedido"
            onBack={() => {
              card?.closePaymentSection();
              card?.revealHeading();
            }}
          />
          <PaymentCashLink
            scope={scope}
            order={order}
            available={Boolean(data.record?.receipt)}
            busy={busy}
            onBusyChange={onBusyChange}
          />
        </span>
      )}
      {data.collectionAt === "table" && !(data.canReceive && showReceive) && (
        <TableSplitControl
          scope={financialScope}
          order={order}
          onBusyChange={onBusyChange}
        />
      )}
      {data.canReceive && showReceive && (
        <PaymentControl
          scope={financialScope}
          order={order}
          embedded={Boolean(section)}
          showProgress={false}
          showHistory={false}
          collectionOnly={!inCash}
          clientCollection={clientCollection}
          onBusyChange={(next) => {
            setBusy(next);
            onBusyChange?.(next);
          }}
          onPaymentRegistered={(result) => {
            onPaymentRegistered?.(result);
            if (result.balanceCents === 0 && !onPaymentRegistered) {
              card?.closePaymentSection();
              card?.revealHeading();
            }
          }}
        />
      )}
    </>
  );
  return (
    <>
      {data.record?.receipt &&
        !data.record.issue &&
        !data.cancelled &&
        data.receivedCents === data.totalCents && (
          <OperationalFinancialBadge text="Pago" warning={false} />
        )}
      {data.canEdit && (
        <>
          <EditIconButton
            label="Alterar forma de pagamento"
            disabled={busy}
            aria-haspopup="dialog"
            aria-expanded={editing}
            onClick={() => setEditing(true)}
          />
          <OperationalDialog
            open={editing}
            title="Alterar forma de pagamento"
            busy={busy}
            onClose={() => !busy && setEditing(false)}
          >
            <OrderPaymentPreference
              scope={financialScope}
              order={order}
              data={data}
              onBusyChange={(next) => {
                setBusy(next);
                onBusyChange?.(next);
              }}
              onSaved={() => setEditing(false)}
              onCancel={() => setEditing(false)}
              showCollectionAt={data.collectionAt === "table"}
            />
          </OperationalDialog>
        </>
      )}
      {section
        ? section.bodyHost && createPortal(body, section.bodyHost)
        : body}
    </>
  );
}
export function DeliveryCardPaymentEditor({ scope, order, number }: {
  scope: FinanceScope;
  order: BasketOrder;
  number: string;
}) {
  const data = useQuery(orderPaymentDetailRef, { ...scope, order });
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const hasPaymentRecord = Boolean(data?.record?.receipt || data?.record?.issue);
  useOrderCardDirectAction("payment", Boolean(data?.canEdit && !data.canReceive && !hasPaymentRecord && !busy));
  if (!data?.canEdit && !open) return null;
  const close = () => { if (!busy) setOpen(false); };
  return (
    <>
      {data?.canEdit && <EditIconButton
        label="Editar pagamento"
        appearance="plain"
        className="[&_svg]:size-4"
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={busy}
        onClick={() => setOpen(true)}
      />}
      <OperationalDialog open={open} title="Editar pagamento" subtitle={number} busy={busy} onClose={close}>
        {open && data && (
          <OrderPaymentPreference scope={scope} order={order} data={data}
            deliveryCardEditor showCollectionAt={false} onBusyChange={setBusy}
            onSaved={() => setOpen(false)} onCancel={close} />
        )}
      </OperationalDialog>
    </>
  );
}

export function OrderPaymentPreference({
  scope,
  order,
  data,
  onBusyChange,
  onSaved,
  onCancel,
  allowDiscount = false,
  showCollectionAt = true,
  deliveryCardEditor = false,
}: {
  scope: FinanceScope;
  order: BasketOrder;
  data: OrderPaymentSelection;
  onBusyChange?: (busy: boolean) => void;
  onSaved?: () => void;
  onCancel?: () => void;
  allowDiscount?: boolean;
  showCollectionAt?: boolean;
  deliveryCardEditor?: boolean;
}) {
  const [draft, setDraft] = useState<CheckoutPaymentDraft>(() => ({
    method: data.preference.method,
    cashChange: data.preference.cashChange,
    cashAmount:
      data.preference.cashTenderCents === null
        ? ""
        : (data.preference.cashTenderCents / 100).toFixed(2),
    ...(data.preference.portions
      ? {
          portions: data.preference.portions.map((p) => ({
            method: p.method,
            amount: (p.amountCents / 100).toFixed(2),
          })),
        }
      : {}),
  }));
  const [discount, setDiscount] = useState(
    (data.discountCents / 100).toFixed(2),
  );
  const [busy, setBusy] = useState(false),
    flight = useRef(false),
    mounted = useRef(true),
    pending = useRef<{ signature: string; id: string } | null>(null);
  const [expected] = useState(data.fingerprint);
  const reporter = useRef(onBusyChange);
  reporter.current = onBusyChange;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (flight.current) reporter.current?.(false);
    };
  }, []);
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback();
  const discountCents = allowDiscount ? parseCheckoutMoney(discount) : null;
  const total = allowDiscount
    ? data.totalBrutoCents - (discountCents ?? 0)
    : data.totalCents;
  const stale = expected !== data.fingerprint && !flight.current;
  const valid =
    !stale &&
    data.canEdit &&
    !getCheckoutPaymentIssue(draft, total) &&
    (!allowDiscount ||
      (discountCents !== null && discountCents >= 0 && total > 0));
  async function save() {
    if (flight.current || !valid) return;
    const payload = {
      ...scope,
      order,
      preference: checkoutPaymentInput(draft),
      expectedFingerprint: expected,
      ...(allowDiscount ? { discountCents: discountCents! } : {}),
    };
    const signature = JSON.stringify(payload);
    if (pending.current?.signature !== signature)
      pending.current = { signature, id: clientRequestId() };
    flight.current = true;
    setBusy(true);
    reporter.current?.(true);
    try {
      await http.mutation(orderPaymentSaveRef, {
        ...payload,
        operationId: pending.current.id,
      });
      if (mounted.current) {
        feedback.show({ kind: "success", message: "Pagamento atualizado." });
        onSaved?.();
      }
    } catch (error) {
      if (mounted.current)
        feedback.show({
          kind: "error",
          message: operationalSaveErrorMessage(error),
        });
    } finally {
      flight.current = false;
      if (mounted.current) {
        setBusy(false);
        reporter.current?.(false);
      }
    }
  }
  return (
    <>
      <fieldset disabled={busy} className="min-w-0 space-y-3">
        {deliveryCardEditor && (
          <p className="flex justify-between gap-2 rounded-lg bg-[#eaf6f8] p-2.5 dark:bg-[#203740]">
            <span>Saldo a pagar</span>
            <strong>{formatCheckoutMoney(Math.max(0, data.totalCents - data.receivedCents))}</strong>
          </p>
        )}
        {stale && (
          <p role="alert" className="text-red-700 dark:text-red-300">
            Pagamento atualizado. Feche e reabra para revisar.
          </p>
        )}
        {allowDiscount && (
          <label>
            Desconto (R$)
            <CatalogMoneyInput
              className={catalogContactFieldClassName}
              value={discount}
              onValueChange={setDiscount}
            />
          </label>
        )}
        <CheckoutPaymentStep
          draft={draft}
          fulfillment={data.fulfillment}
          collectionAt={data.collectionAt}
          minimumCents={Math.max(0, total)}
          totalCents={Math.max(0, total)}
          onChange={setDraft}
          showTitle={false}
          showCollectionAt={showCollectionAt}
          showTotal={!deliveryCardEditor}
          deliveryCardEditor={deliveryCardEditor}
        />
        <div className={deliveryCardEditor ? "grid" : "grid grid-cols-[auto_minmax(0,1fr)] items-stretch gap-2"}>
          {!deliveryCardEditor && (
          <Button
            type="button"
            variant="outline"
            className="h-auto min-h-11 whitespace-normal"
            disabled={busy}
            onClick={() => {
              if (flight.current) return;
              setDraft({
                method: data.preference.method,
                cashChange: data.preference.cashChange,
                cashAmount:
                  data.preference.cashTenderCents === null
                    ? ""
                    : (data.preference.cashTenderCents / 100).toFixed(2),
                ...(data.preference.portions
                  ? {
                      portions: data.preference.portions.map((p) => ({
                        method: p.method,
                        amount: (p.amountCents / 100).toFixed(2),
                      })),
                    }
                  : {}),
              });
              setDiscount((data.discountCents / 100).toFixed(2));
              pending.current = null;
              onCancel?.();
            }}
          >
            Cancelar
          </Button>
          )}
          <Button
            type="button"
            className="h-auto min-h-11 w-full whitespace-normal"
            disabled={busy || !valid}
            onClick={() => void save()}
          >
            {busy ? "Salvando..." : deliveryCardEditor ? "Salvar alteração" : "Salvar pagamento"}
          </Button>
        </div>
      </fieldset>
      {feedback.node}
    </>
  );
}

export function PaymentsReport({
  scope,
  allowedUnits,
}: {
  scope: { credential: string; unit: string };
  allowedUnits?: string[];
}) {
  const [unit, setUnit] = useState(scope.unit);
  const units = allowedUnits?.includes("*")
    ? ["matriz", "filial-1"]
    : (allowedUnits?.filter((u) => u !== "*") ?? [scope.unit]);
  return (
    <section
      aria-label="Pagamentos por forma"
      className={`mx-auto w-full max-w-2xl space-y-3 p-3 ${catalogReadingTextClassName}`}
    >
      <h2 className="font-bold">Recebimentos e devoluções por forma</h2>
      {units.length > 1 && (
        <label>
          Unidade
          <select
            className={catalogContactFieldClassName}
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
          >
            {units.map((u) => (
              <option key={u} value={u}>
                {u === "matriz" ? "Matriz" : u === "filial-1" ? "Filial" : u}
              </option>
            ))}
          </select>
        </label>
      )}
      <PaymentReportPage
        key={`${scope.credential}:${unit}`}
        scope={{ credential: scope.credential, unit }}
      />
    </section>
  );
}
function PaymentReportPage({
  scope,
  cursor = null,
}: {
  scope: { credential: string; unit: string };
  cursor?: string | null;
}) {
  const result = useQuery(orderPaymentReportRef, {
      ...scope,
      paginationOpts: { numItems: 20, cursor },
    }),
    [more, setMore] = useState<string | null>(null);
  if (!result) return <p role="status">Carregando pagamentos...</p>;
  return (
    <div className="space-y-3">
      {result.page.map((part) => (
        <article
          key={part.id}
          className="space-y-1 rounded-[14px] border border-[#e6dfd5] bg-white p-3 dark:border-border/50 dark:bg-card"
        >
          <p className="font-bold">
            Pedido {part.number} · {part.customer}
          </p>
          <p>
            {part.kind === "refund"
              ? "Devolução"
              : part.kind === "correction"
                ? "Correção do recebimento"
                : "Recebido"}{" "}
            ·{" "}
            {
              {
                cash: "Dinheiro",
                pix: "Pix",
                credit: "Crédito",
                debit: "Débito",
              }[part.method]
            }{" "}
            ·{" "}
            {(part.amountCents / 100).toLocaleString("pt-BR", {
              style: "currency",
              currency: "BRL",
            })}
          </p>
          <p>
            {part.actor} · {new Date(part.at).toLocaleString("pt-BR")}
          </p>
          {part.reference && <p>Referência: {part.reference}</p>}
        </article>
      ))}
      {cursor === null && result.isDone && !result.page.length && (
        <p>Nenhum recebimento ou devolução registrado.</p>
      )}
      {more !== null ? (
        <PaymentReportPage scope={scope} cursor={more} />
      ) : (
        !result.isDone && (
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full"
            onClick={() => setMore(result.continueCursor)}
          >
            Carregar mais pagamentos
          </Button>
        )
      )}
    </div>
  );
}
