import { EditIconButton } from "@/components/ui/EditIconButton";
import {
  catalogReadingTextClassName,
  catalogProductDescriptionToneClassName,
  catalogSectionTitleClassName,
  catalogMoneyTextClassName,
  catalogTotalMoneyClassName,
} from "./CatalogChoicePrimitives";
import type { CheckoutCustomerDraft } from "./CheckoutCustomerStep";
import {
  checkoutPaymentLabel,
  formatCheckoutMoney,
  getCheckoutChange,
  getCheckoutPaymentIssue,
  getCheckoutTotals,
  parseCheckoutMoney,
  type CheckoutPaymentDraft,
} from "./checkoutPayment";

export function CheckoutReviewSummary({
  customer,
  payment,
  onEditCustomer,
  onEditPayment,
  showTitle = true,
  sections = "all",
  onlinePix = false,
}: {
  customer: CheckoutCustomerDraft;
  payment: CheckoutPaymentDraft;
  onEditCustomer?: () => void;
  onEditPayment?: () => void;
  showTitle?: boolean;
  sections?: "all" | "customer" | "payment";
  onlinePix?: boolean;
}) {
  const address = customer.addresses.find(
    (entry) => entry.id === customer.selectedAddressId,
  );
  const cashAmount = parseCheckoutMoney(payment.cashAmount);
  return (
    <div className="space-y-3 pb-2">
      {onEditCustomer && showTitle && (
        <h3 className={catalogSectionTitleClassName}>Revisão do pedido</h3>
      )}
      {sections !== "payment" && (
        <section className="border-b border-[#e6dfd5] pb-3 dark:border-border/50">
          <div className="flex items-center justify-between gap-3">
            <h4 className={catalogSectionTitleClassName}>Seus dados</h4>
            {onEditCustomer && (
              <EditIconButton
                label="Editar dados e endereço"
                onClick={onEditCustomer}
              />
            )}
          </div>
          <div
            className={`${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName} break-words`}
          >
            <p>{customer.name.trim()}</p>
            <p>{customer.phone.trim()}</p>
          </div>
          <h4 className={`mt-3 ${catalogSectionTitleClassName}`}>
            {customer.fulfillment === "delivery"
              ? "Entrega"
              : "Retirada no balcão"}
          </h4>
          <div
            className={`mt-1 ${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName} break-words`}
          >
            {customer.fulfillment === "delivery" && address ? (
              <>
                <p>
                  {address.logradouro}, {address.numero}
                </p>
                <p>{address.bairro}</p>
                {address.complemento && (
                  <p>Complemento: {address.complemento}</p>
                )}
                {address.referencia && <p>Referência: {address.referencia}</p>}
              </>
            ) : (
              <p>Matriz · Unidade 1</p>
            )}
          </div>
        </section>
      )}
      {sections !== "customer" && (
        <section className="border-b border-[#e6dfd5] pb-3 dark:border-border/50">
          <div className="flex items-center justify-between gap-3">
            <h4 className={catalogSectionTitleClassName}>Pagamento</h4>
            {onEditPayment && (
              <EditIconButton
                label="Editar pagamento"
                onClick={onEditPayment}
              />
            )}
          </div>
          <div
            className={`${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName}`}
          >
            <p>
              {payment.portions
                ? "Pagamento dividido"
                : payment.method && checkoutPaymentLabel(payment.method)}{" "}
              ·{" "}
              {onlinePix ? "online" : customer.fulfillment === "delivery" ? "na entrega" : "no balcão"}
            </p>
            {payment.portions?.map((part, index) => (
              <p key={index}>
                {checkoutPaymentLabel(part.method)} ·{" "}
                {formatCheckoutMoney(parseCheckoutMoney(part.amount) ?? 0)}
              </p>
            ))}
            {(payment.method === "cash" ||
              payment.portions?.some((p) => p.method === "cash")) && (
              <p className={catalogMoneyTextClassName}>
                {payment.cashChange === "exact"
                  ? "Sem troco"
                  : cashAmount !== null
                    ? `Troco para ${formatCheckoutMoney(cashAmount)}`
                    : "Revise o valor para troco."}
              </p>
            )}
          </div>
        </section>
      )}
      {sections === "all" && (
        <h4 className={catalogSectionTitleClassName}>Itens</h4>
      )}
    </div>
  );
}

export function CheckoutReviewTotals({
  totals,
  payment,
  showPaymentDetails = true,
  showTotal = true,
}: {
  totals: ReturnType<typeof getCheckoutTotals>;
  payment: CheckoutPaymentDraft;
  showPaymentDetails?: boolean;
  showTotal?: boolean;
}) {
  const change = getCheckoutChange(payment, totals.totalCents);
  const issue = getCheckoutPaymentIssue(
    payment,
    totals.totalCents ?? totals.subtotalCents,
  );
  return (
    <section
      className={`space-y-2 border-t border-[#e6dfd5] pt-3 dark:border-border/50 ${catalogMoneyTextClassName}`}
    >
      <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-2">
        <dt className={catalogProductDescriptionToneClassName}>Subtotal</dt>
        <dd className="text-right font-semibold">
          {formatCheckoutMoney(totals.subtotalCents)}
        </dd>
        <dt className={catalogProductDescriptionToneClassName}>Entrega</dt>
        <dd className="text-right font-semibold">
          {totals.freightCents === null
            ? "A confirmar"
            : formatCheckoutMoney(totals.freightCents)}
        </dd>
        {showTotal && (
          <>
            <dt className={catalogTotalMoneyClassName}>Total</dt>
            <dd className={`text-right ${catalogTotalMoneyClassName}`}>
              {totals.totalCents === null
                ? "A confirmar"
                : formatCheckoutMoney(totals.totalCents)}
            </dd>
          </>
        )}
        {showPaymentDetails &&
          change !== null &&
          payment.cashChange === "change" && (
            <>
              <dt className={catalogProductDescriptionToneClassName}>
                Troco previsto
              </dt>
              <dd className="text-right font-semibold">
                {formatCheckoutMoney(change)}
              </dd>
            </>
          )}
      </dl>
      {showPaymentDetails && issue && (
        <p role="alert" className={catalogProductDescriptionToneClassName}>
          Revise o pagamento antes de enviar.
        </p>
      )}
    </section>
  );
}
