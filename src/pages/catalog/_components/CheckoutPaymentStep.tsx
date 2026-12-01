import {
  CatalogChoiceLabel,
  CatalogChoiceMarker,
  catalogChoiceRowClassName,
  catalogReadingTextClassName,
  catalogProductDescriptionToneClassName,
  catalogSectionTitleClassName,
  catalogMoneyTextClassName,
  catalogTotalMoneyClassName,
} from "./CatalogChoicePrimitives";
import { catalogContactFieldClassName } from "./CatalogContactFields";
import type { CheckoutFulfillment } from "./CheckoutCustomerStep";
import {
  formatCheckoutMoney,
  checkoutCashCents,
  getCheckoutPaymentIssue,
  type CheckoutPaymentDraft,
} from "./checkoutPayment";
import { Button } from "@/components/ui/button";
import { PaymentAllocationEditor } from "./PaymentAllocationEditor";
import { CatalogMoneyInput } from "./CatalogMoneyInput";
import { useId } from "react";
import { CheckoutMethodAvailability } from "./PaymentMethodSelect";
import type { ReceivingMethod } from "@/convex/business/receivingSetupContracts";

const choices = [["credit", "Crédito"], ["debit", "Débito"], ["pix", "Pix"], ["cash", "Dinheiro"]] as const;
const deliveryCardChoices = [["cash", "Dinheiro"], ["pix", "Pix"], ["credit", "Cartão de crédito"], ["debit", "Cartão de débito"]] as const;

export function CheckoutPaymentStep({
  draft,
  fulfillment,
  collectionAt,
  minimumCents,
  totalCents,
  onChange,
  showTitle = true,
  showTotal = true,
  showCollectionAt = true,
  deliveryCardEditor = false,
  policy,
  publicCheckout,
}: {
  draft: CheckoutPaymentDraft;
  fulfillment: CheckoutFulfillment;
  collectionAt?: "delivery" | "counter" | "table";
  minimumCents: number;
  totalCents: number | null;
  onChange: (draft: CheckoutPaymentDraft) => void;
  showTitle?: boolean;
  showTotal?: boolean;
  showCollectionAt?: boolean;
  deliveryCardEditor?: boolean;
  policy?: { methods: ReceivingMethod[]; split: boolean };
  publicCheckout?: { pixOnline: boolean; cardOnline: boolean; onlineOnly: boolean; open: boolean };
}) {
  const issue = getCheckoutPaymentIssue(draft, minimumCents);
  const available = (deliveryCardEditor ? deliveryCardChoices : choices)
    .filter(([method]) => (!policy || policy.methods.includes(method)) && (!publicCheckout || method !== "pix"));
  const firstMethod = available.find(([method]) => method === draft.method)?.[0] ?? available[0]?.[0];
  const secondMethod = available.find(([method]) => method === (firstMethod === "pix" ? "credit" : "pix"))?.[0] ??
    available.find(([method]) => method !== firstMethod)?.[0];
  const invalidSelection = Boolean(policy && (
    (draft.method && !(draft.method === "pix" && publicCheckout?.pixOnline && !draft.portions) && !policy.methods.includes(draft.method)) ||
    (draft.portions && (!policy.split || draft.portions.some(({ method }) => !policy.methods.includes(method))))
  ));
  const id = useId(),
    cashMinimum = checkoutCashCents(draft, minimumCents);
  return (
    <div className="space-y-4">
      {publicCheckout && !publicCheckout.open && <p role="status">O catálogo está fechado no momento. A sacola continua disponível.</p>}
      {publicCheckout && <section aria-label="Pagar online agora">
        <h3 className={catalogSectionTitleClassName}>Pagar online agora</h3>
        <div className="mt-2 grid">
          <button type="button" role="checkbox" aria-checked={draft.method === "pix" && !draft.portions}
            disabled={!publicCheckout.pixOnline || !publicCheckout.open}
            className={`flex items-center gap-3 ${catalogChoiceRowClassName}`}
            onClick={() => onChange({ method: "pix", cashChange: null, cashAmount: "" })}>
            <CatalogChoiceMarker active={draft.method === "pix" && !draft.portions} />
            <span>Pix · {publicCheckout.pixOnline ? "QR Code ou Pix Copia e Cola" : "Indisponível no momento"}</span>
          </button>
          <p className={catalogProductDescriptionToneClassName}>Cartão online · Indisponível no momento</p>
        </div>
      </section>}
      {(!publicCheckout?.onlineOnly && (!publicCheckout || available.length > 0)) && <section
        aria-label={publicCheckout ? (fulfillment === "delivery" ? "Pagar na entrega" : "Pagar na retirada") : "Pagamento"}>
        {publicCheckout && <h3 className={catalogSectionTitleClassName}>
          {fulfillment === "delivery" ? "Pagar na entrega" : "Pagar na retirada"}
        </h3>}
        {showTitle && (
          <h3 className={catalogSectionTitleClassName}>Pagamento</h3>
        )}
        {showCollectionAt && !publicCheckout && (
          <p
            className={`mt-1 ${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName}`}
          >
            {collectionAt === "table"
              ? "Na mesa"
              : fulfillment === "delivery"
                ? "Na entrega"
                : "No balcão"}
          </p>
        )}
        {invalidSelection && <p role="alert">Escolha novamente a forma de pagamento disponível para este pedido.</p>}
        {(!draft.portions || invalidSelection) && (
          <div className="mt-2 grid">
            {available.map(([method, label]) => (
              <button
                key={method}
                type="button"
                role="checkbox"
                aria-checked={draft.method === method}
                onClick={() => onChange({ ...draft, method, portions: undefined })}
                className={`flex items-center gap-3 ${catalogChoiceRowClassName}`}
              >
                <CatalogChoiceMarker active={draft.method === method} />
                <CatalogChoiceLabel>{publicCheckout && method === "credit" ? "Crédito na maquineta" :
                  publicCheckout && method === "debit" ? "Débito na maquineta" : label}</CatalogChoiceLabel>
              </button>
            ))}
          </div>
        )}
        {draft.portions && !invalidSelection && (
          <CheckoutMethodAvailability.Provider value={policy?.methods}>
            <PaymentAllocationEditor
            value={draft.portions}
            totalCents={totalCents ?? minimumCents}
            onChange={(portions) =>
              onChange({
                ...draft,
                portions: portions.length > 1 ? portions : undefined,
                method: portions[0].method,
              })
            }
            />
          </CheckoutMethodAvailability.Provider>
        )}
        {!deliveryCardEditor && (!publicCheckout || draft.method !== "pix") && !draft.portions && firstMethod && secondMethod && policy?.split !== false && (
          <Button
            type="button"
            variant="outline"
            className="mt-3 min-h-11"
            onClick={() =>
              onChange({
                ...draft,
                method: firstMethod,
                portions: [
                  { method: firstMethod, amount: "" },
                  {
                    method: secondMethod,
                    amount: ((totalCents ?? minimumCents) / 100)
                      .toFixed(2)
                      .replace(".", ","),
                  },
                ],
              })
            }
          >
            Dividir pagamento
          </Button>
        )}
      </section>}
      {(!publicCheckout?.onlineOnly && (cashMinimum > 0 || draft.method === "cash")) && (
        <section className="border-t border-[#e6dfd5] pt-3 dark:border-border/50">
          <h3 className={catalogSectionTitleClassName}>Troco</h3>
          <div className="mt-2 grid">
            {(
              [
                ["exact", "Sem troco"],
                ["change", "Troco para"],
              ] as const
            ).map(([change, label]) => (
              <button
                key={change}
                type="button"
                role="checkbox"
                aria-checked={draft.cashChange === change}
                onClick={() => onChange({ ...draft, cashChange: change })}
                className={`flex items-center gap-3 ${catalogChoiceRowClassName}`}
              >
                <CatalogChoiceMarker active={draft.cashChange === change} />
                <CatalogChoiceLabel>{label}</CatalogChoiceLabel>
              </button>
            ))}
          </div>
          {draft.cashChange === "change" && (
            <div className="mt-2 grid gap-1.5">
              <label className="sr-only" htmlFor={`${id}-cash-amount`}>
                Valor para troco
              </label>
              <CatalogMoneyInput
                id={`${id}-cash-amount`}
                value={draft.cashAmount}
                onValueChange={(cashAmount) =>
                  onChange({ ...draft, cashAmount })
                }
                className={catalogContactFieldClassName.replace(
                  "text-[length:var(--catalog-choice-label)]",
                  "text-[length:var(--catalog-money-text,16px)]",
                )}
                placeholder="Ex.: 50,00"
                aria-invalid={
                  draft.cashAmount.trim() !== "" &&
                  (issue === "amount" || issue === "insufficient")
                }
                aria-describedby={`${id}-cash-hint`}
              />
              <span
                id={`${id}-cash-hint`}
                role={draft.cashAmount.trim() && issue ? "alert" : undefined}
                className={`${catalogMoneyTextClassName} ${catalogProductDescriptionToneClassName}`}
              >
                {draft.cashAmount.trim() && issue === "amount"
                  ? "Informe um valor válido."
                  : issue === "insufficient"
                    ? `Informe pelo menos ${formatCheckoutMoney(cashMinimum)}.`
                    : "Valor com que você vai pagar."}
              </span>
            </div>
          )}
        </section>
      )}
      {showTotal && (
        <p
          className={`${catalogMoneyTextClassName} ${catalogProductDescriptionToneClassName}`}
        >
          {totalCents === null ? "Subtotal dos produtos" : "Total do pedido"}
          {" · "}
          <span className={catalogTotalMoneyClassName}>
            {formatCheckoutMoney(totalCents ?? minimumCents)}
          </span>
        </p>
      )}
    </div>
  );
}
