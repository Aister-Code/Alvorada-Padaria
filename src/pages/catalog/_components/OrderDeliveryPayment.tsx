import type { OrderDeliveryPayment as DeliveryPayment } from "@/convex/operations/orderDeliveryModel";
import type { OrderCharges } from "@/convex/operations/orderDeliveryFees";
import type { OrderCardSummary } from "@/convex/operations/orderCardContracts";
import type { PaymentPortion } from "@/convex/operations/paymentPlan";
import { deliveryPreference } from "@/convex/operations/orderDeliveryModel";
import { Banknote, Check, CreditCard, Smartphone, Wallet } from "lucide-react";
import type { ReactNode } from "react";
import { formatCheckoutMoney as money } from "./checkoutPayment";
import { catalogReadingTextClassName } from "./CatalogChoicePrimitives";
import { OrderFinancialBreakdown } from "./OrderFinancialBreakdown";
import { OperationalFinancialBadge } from "../../operations/OperationalFinancialBadge";

const names = {
  cash: "Dinheiro",
  credit: "Crédito",
  debit: "Débito",
  pix: "Pix",
};

const preparationMethodNames = {
  ...names,
  credit: "Cartão de crédito",
  debit: "Cartão de débito",
};

export function deliveryFinanceMethodLabel(
  payment: DeliveryPayment | undefined,
  preference: OrderCardSummary["payment"],
  paid: boolean,
) {
  const parts = (paid ? payment?.received : payment?.remaining) ?? [];
  let methods = parts.filter(({ amountCents }) => amountCents > 0).map(({ method }) => method);
  const online = paid && preference?.onlinePaidAt !== undefined;
  const documentedReceipt = preference?.balanceCents === 0 && (preference.receivedCents ?? 0) > 0;
  if (!methods.length && (paid ? online || (!payment && documentedReceipt)
    : !payment && !preference?.receivedCents)) {
    const chosen = deliveryPreference(preference);
    methods = chosen?.portions?.length
      ? chosen.portions.filter(({ amountCents }) => amountCents > 0).map(({ method }) => method)
      : chosen ? [chosen.method] : [];
  }
  const labels: Record<PaymentPortion["method"], string> = {
    cash: "Dinheiro",
    credit: "Maquineta",
    debit: "Maquineta",
    pix: online ? "Pix Online" : "Pix",
  };
  return [...new Set(methods.map(method => labels[method]))].join(" / ");
}

export function DeliveryFinanceLine({ label, method, amountCents, paid = false }: {
  label: string;
  method?: string;
  amountCents: number;
  paid?: boolean;
}) {
  return <p className="min-w-0 py-1 font-bold tabular-nums">
    <span className={paid ? "text-green-800 dark:text-green-300" : undefined}>{label}</span>
    {method && <> · {method}</>} · <span className="whitespace-nowrap">{money(amountCents)}</span>
  </p>;
}

/** Compact preparation uses the same recorded receipts, collection plan and cash facts. */
export function OrderPreparationPayment({
  payment,
  preference,
  inline = false,
  cashDetails = "all",
  statusOverride,
}: {
  payment?: DeliveryPayment;
  preference?: OrderCardSummary["payment"];
  inline?: boolean;
  cashDetails?: "all" | "amounts" | "none";
  statusOverride?: DeliveryPayment["status"];
}) {
  const chosen = deliveryPreference(preference);
  const parts = payment
    ? [...payment.received, ...payment.remaining]
    : chosen?.portions ?? [];
  const methods = new Set(parts.map((part) => part.method));
  const method = methods.size === 1 ? [...methods][0] : chosen?.method;
  const divided = methods.size > 1 || (payment?.status !== "paid" &&
    ((chosen?.portions?.length ?? 0) > 1 || preference?.method === "mixed"));
  const label = divided ? "Dividido" : method ? (inline ? names : preparationMethodNames)[method] : "Pagamento a definir";
  const status = statusOverride ?? payment?.status ?? (preference?.onlinePaidAt !== undefined ? "paid" : "pending");
  const stateLabel = status === "attention" ? "Conferir"
    : status === "partial" ? "Parcial"
      : status === "paid" ? (preference?.onlinePaidAt !== undefined ? "Pago online" : "Pago")
        : !method && !divided ? null
          : divided ? "A receber"
            : method === "pix" && preference?.collectionAt !== "delivery" ? "Aguardando"
              : preference?.collectionAt === "counter" ? "A receber"
                : preference?.publicCheckout ? "A receber na entrega" : "Na entrega";
  const Icon = divided || !method ? Wallet
    : method === "cash" ? Banknote
      : method === "pix" ? Smartphone : CreditCard;
  const details: string[] = [];
  if (status === "attention") {
    details.push("Recebimento precisa de revisão");
  } else {
    if (divided || status === "partial") {
      const received = payment?.received ?? [];
      const remaining = payment ? payment.remaining : chosen?.portions ?? [];
      if (status === "paid") {
        details.push(received.map((part) =>
          `${preparationMethodNames[part.method]} · ${money(part.amountCents)}`,
        ).join(" + "));
      } else {
        details.push(...received.map((part) =>
          `${preparationMethodNames[part.method]} · ${money(part.amountCents)} recebido`,
        ));
        details.push(...remaining.map((part) =>
          `${preparationMethodNames[part.method]} · ${money(part.amountCents)} ${status === "partial" || (part.method === "pix" && preference?.collectionAt !== "delivery") ? "a receber" : "na entrega"}`,
        ));
      }
    }
    if (cashDetails !== "none" && status !== "paid") {
      const exactCash = payment ? payment.exactCash : chosen?.cashChange === "exact";
      const tenderCents = payment ? payment.tenderCents : preference?.cashTenderCents;
      const changeCents = payment ? payment.changeCents : preference?.changeCents;
      if (typeof tenderCents === "number" && typeof changeCents === "number") {
        details.push(`Troco para ${money(tenderCents)} · Devolver ${money(changeCents)}`);
      } else if (exactCash && cashDetails === "all") {
        details.push("Sem troco");
      }
    }
  }
  return (
    <div data-order-preparation-payment data-preparing-payment-inline={inline || undefined} className={inline ? "flex min-w-0 flex-wrap items-center gap-y-1" : "contents"}>
      <div data-preparing-payment-focus className={`flex min-w-0 flex-wrap items-center gap-y-1 ${inline ? "max-w-full justify-start gap-x-1.5" : "max-w-[calc(100%-48px)] justify-end gap-x-2"}`}>
        <span className={`inline-flex min-w-0 items-center gap-1.5 ${inline ? "text-[length:calc(12px*var(--catalog-text-scale,1))]" : "text-[length:calc(14px*var(--catalog-text-scale,1))]"}`}>
          <Icon className="size-4 shrink-0" aria-hidden="true" />
          <strong data-preparing-payment-method className="min-w-0 break-words font-bold">{label}</strong>
        </span>
        {stateLabel && <OperationalFinancialBadge text={stateLabel} status={status} compact />}
      </div>
      {details.length > 0 && (
        <div data-preparing-payment-details className="w-full min-w-0 basis-full space-y-0.5 text-[length:calc(12px*var(--catalog-text-scale,1))] text-[color:var(--order-card-secondary)]">
          {details.map((detail) => <p key={detail}>{detail}</p>)}
        </div>
      )}
    </div>
  );
}

export function DeliveryStageFinance({ payment, preference, charges, totalCents, compact, compactPaymentEditor, showCashAmounts }: {
  payment?: DeliveryPayment;
  preference?: OrderCardSummary["payment"];
  charges?: OrderCharges | null;
  totalCents?: number;
  compact: boolean;
  compactPaymentEditor?: ReactNode;
  showCashAmounts: boolean;
}) {
  const current = payment && payment.totalCents === totalCents ? payment : undefined;
  const knownBalance = preference?.balanceCents;
  const knownReceived = preference?.receivedCents ?? 0;
  const coherentFallback = !payment && typeof knownBalance === "number" && typeof totalCents === "number" &&
    knownBalance >= 0 && knownReceived >= 0 && knownBalance + knownReceived === totalCents;
  const balance = current ? current.status === "attention" ? undefined : current.balanceCents
    : coherentFallback ? knownBalance : undefined;
  const hasBalance = balance !== undefined && balance > 0;
  const fallbackStatus = payment && !current ? "attention"
    : coherentFallback && knownReceived > 0 ? hasBalance ? "partial" : "paid" : undefined;
  const partialReceived = current?.status === "partial" ? current.receivedCents
    : fallbackStatus === "partial" ? knownReceived : undefined;
  const expandedTotal = !compact && hasBalance ? totalCents : undefined;
  if (totalCents === undefined && !charges && !payment && !preference) return null;
  if (totalCents !== undefined && (current?.status === "paid" || fallbackStatus === "paid" ||
    !payment && preference?.onlinePaidAt !== undefined && !hasBalance)) {
    return <div data-order-card-delivery-finance data-order-card-total data-preparing-order-amounts>
      <DeliveryFinanceLine label="Pago" method={deliveryFinanceMethodLabel(current, preference, true)}
        amountCents={totalCents} paid />
    </div>;
  }
  const tender = current ? current.tenderCents : preference?.cashTenderCents;
  const change = current ? current.changeCents : preference?.changeCents;
  const showChange = showCashAmounts && !compact && Boolean(compactPaymentEditor);

  return (
    <div data-order-card-delivery-finance data-order-card-total data-preparing-order-amounts>
      {!compact && <OrderFinancialBreakdown charges={charges} itemized itemLabel="Subtotal" />}
      {(expandedTotal !== undefined || partialReceived !== undefined) && <dl>
        {expandedTotal !== undefined && <div><dt>Total do pedido</dt><dd>{money(expandedTotal)}</dd></div>}
        {partialReceived !== undefined && <div><dt>Pago parcialmente</dt><dd>{money(partialReceived)}</dd></div>}
      </dl>}
      <div data-delivery-stage-payment>
        {hasBalance ? (
          <div data-order-card-balance>
            <DeliveryFinanceLine label="A receber" method={deliveryFinanceMethodLabel(current, preference, false)}
              amountCents={balance} />
            {showChange && typeof tender === "number" && typeof change === "number" && (
              <p>Troco para {money(tender)} · Devolver {money(change)}</p>
            )}
          </div>
        ) : (
          <>
            {(payment || preference) && <div data-delivery-stage-method>
              <OrderPreparationPayment payment={current} preference={preference} inline statusOverride={fallbackStatus}
                cashDetails={showChange ? "amounts" : "none"} />
            </div>}
            {totalCents !== undefined && <dl>
              <div data-delivery-stage-amount><dt>Total</dt><dd>{money(totalCents)}</dd></div>
            </dl>}
          </>
        )}
      </div>
      {hasBalance && compactPaymentEditor && <div data-order-card-compact-payment>{compactPaymentEditor}</div>}
    </div>
  );
}

/** Expanded delivery facts supplement, never repeat, the canonical money hierarchy. */
export function OrderDeliveryPayment({
  payment,
  placement = "all",
  compact = false,
  charges,
  compactPaymentEditor,
  settlement,
}: {
  payment: DeliveryPayment;
  placement?: "all" | "methods" | "change" | "deliveryFocus";
  compact?: boolean;
  charges?: OrderCharges | null;
  compactPaymentEditor?: ReactNode;
  settlement?: { paymentMethod?: string };
}) {
  if (placement === "deliveryFocus" && payment.status !== "attention") {
    const paid = payment.status === "paid";
    const row = "grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-2 tabular-nums [&>dd]:whitespace-nowrap [&>dd]:text-right";
    return (
      <div data-order-card-delivery-finance className={`min-w-0 rounded-lg bg-[#eaf6f8] p-2.5 dark:bg-[#203740] ${catalogReadingTextClassName}`}>
        <dl className="m-0 space-y-0.5 [&_dd]:m-0">
          <div data-order-card-balance className={row}>
            <dt className="font-bold">{paid ? "Pago" : "Saldo a pagar"}</dt>
            <dd className="text-[length:var(--catalog-text-title,20px)] font-extrabold">
              {money(paid ? payment.receivedCents : payment.balanceCents)}
            </dd>
          </div>
          {!compact && settlement?.paymentMethod && (
            <div className="text-[length:var(--catalog-text-sm,13px)]">
              <dt className="inline font-bold">Forma escolhida</dt>
              <dd className="inline break-words"> · {settlement.paymentMethod}</dd>
            </div>
          )}
          {!paid && compactPaymentEditor && (
            <div data-order-card-compact-payment>
              <dt className="sr-only">Forma de pagamento</dt>
              <dd className="flex min-w-0 flex-wrap items-center gap-x-1">
                {payment.remaining.length > 0 && <span className="min-w-0 break-words font-semibold">
                  {payment.remaining.map(({ method, amountCents }) =>
                    `${method === "credit" ? "Cartão de crédito" : method === "debit" ? "Cartão de débito" : names[method]}${payment.remaining.length > 1 ? ` ${money(amountCents)}` : ""}`
                  ).join(" · ")}
                </span>}
                {compactPaymentEditor}
              </dd>
            </div>
          )}
          {payment.status === "partial" && (
            <div data-order-card-partial-received className={`${row} text-[#266071] dark:text-[#a9d6e1]`}>
              <dt className="flex min-w-0 items-start gap-1.5">
                <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span>Pago parcialmente</span>
              </dt>
              <dd className="font-semibold">{money(payment.receivedCents)}</dd>
            </div>
          )}
        </dl>
        {!compact && (
          <div className="mt-1.5 space-y-1 border-t border-border/70 pt-1.5 text-[length:var(--catalog-text-sm,13px)]">
            <OrderFinancialBreakdown
              charges={charges}
              paymentComplete={paid}
              showPaidDeliveryFee={Boolean(settlement)}
            />
            <div className="flex items-baseline justify-between gap-3 font-bold tabular-nums">
              <span>Total do pedido</span>
              <span className="whitespace-nowrap">{money(payment.totalCents)}</span>
            </div>
          </div>
        )}
      </div>
    );
  }
  if (
    placement === "change" &&
    (payment.status === "attention" ||
      (payment.tenderCents === null && !payment.exactCash))
  )
    return null;
  return (
    <div
      data-order-card-delivery-payment
      className={`w-full min-w-0 space-y-1 text-[color:var(--order-card-secondary)] ${catalogReadingTextClassName}`}
    >
      {payment.status === "attention" ? (
        <p className="font-semibold text-amber-800 dark:text-amber-200">
          Conferir pagamento
        </p>
      ) : (
        <>
          {placement !== "change" && payment.received.length > 0 && (
            <p className="flex flex-wrap gap-x-2">
              <strong>Recebido</strong>
              <span>
                {payment.received
                  .map(
                    (p) =>
                      `${names[p.method]}${placement !== "methods" && payment.received.length > 1 ? ` ${money(p.amountCents)}` : ""}`,
                  )
                  .join(" · ")}
              </span>
            </p>
          )}
          {placement !== "change" && payment.balanceCents > 0 && (
            <p className="flex flex-wrap gap-x-2">
              <strong>Na entrega</strong>
              <span>
                {payment.remaining.length
                  ? payment.remaining
                      .map(
                        (p) =>
                          `${names[p.method]}${placement !== "methods" && payment.remaining.length > 1 ? ` ${money(p.amountCents)}` : ""}`,
                      )
                      .join(" · ")
                  : "Forma a definir"}{" "}
                · A receber
              </span>
            </p>
          )}
          {placement !== "methods" && payment.tenderCents !== null && (
            <p>
              Troco para <strong>{money(payment.tenderCents)}</strong> · Troco{" "}
              <strong>{money(payment.changeCents ?? 0)}</strong>
            </p>
          )}
          {placement !== "methods" && payment.exactCash && <p>Sem troco</p>}
        </>
      )}
    </div>
  );
}
