import { useEffect, useId } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { catalogContactFieldClassName } from "./CatalogContactFields";
import { CatalogMoneyInput } from "./CatalogMoneyInput";
import { PaymentMethodSelect } from "./PaymentMethodSelect";
import { usePaymentFieldReveal } from "./usePaymentFieldReveal";
import {
  catalogReadingTextClassName,
  catalogTotalMoneyClassName,
} from "./CatalogChoicePrimitives";
import {
  formatCheckoutMoney,
  checkoutPaymentLabel,
  parseCheckoutMoney,
  type CheckoutPaymentMethod,
  type CheckoutPaymentDraft,
} from "./checkoutPayment";
type Rows = NonNullable<CheckoutPaymentDraft["portions"]>;
const decimal = (n: number) => (n / 100).toFixed(2).replace(".", ",");
export function PaymentAllocationEditor({
  value,
  totalCents,
  onChange,
  disabled = false,
}: {
  value: Rows;
  totalCents: number;
  onChange: (value: Rows) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const fieldRoot = usePaymentFieldReveal<HTMLDivElement>();
  const remaining = Math.max(
    0,
    totalCents -
      value
        .slice(0, -1)
        .reduce((sum, row) => sum + (parseCheckoutMoney(row.amount) ?? 0), 0),
  );
  useEffect(() => {
    const last = value.at(-1);
    if (last && parseCheckoutMoney(last.amount) !== remaining) {
      onChange([
        ...value.slice(0, -1),
        { ...last, amount: decimal(remaining) },
      ]);
    }
  }, [value, remaining, onChange]);
  const excess = Math.max(
    0,
    value.reduce((sum, row) => sum + (parseCheckoutMoney(row.amount) ?? 0), 0) -
      totalCents,
  );
  const update = (rows: Rows) => {
    const first = rows
      .slice(0, -1)
      .reduce((s, p) => s + (parseCheckoutMoney(p.amount) ?? 0), 0);
    onChange(
      rows.map((p, i) =>
        i === rows.length - 1
          ? { ...p, amount: decimal(Math.max(0, totalCents - first)) }
          : p,
      ),
    );
  };
  return (
    <div
      ref={fieldRoot}
      data-payment-fields
      className={`@container/payment space-y-3 ${catalogReadingTextClassName}`}
    >
      {value.map((row, index) => (
        <div
          key={index}
          className="grid grid-cols-1 items-end gap-2 @min-[30rem]/payment:grid-cols-2"
        >
          <label
            htmlFor={`${id}-method-${index}`}
            className="grid min-w-0 gap-1"
          >
            Forma {index + 1}
            <PaymentMethodSelect
              id={`${id}-method-${index}`}
              className={`${catalogContactFieldClassName} min-w-0 pr-9`}
              value={row.method}
              disabled={disabled}
              onChange={(e) =>
                update(
                  value.map((p, i) =>
                    i === index
                      ? {
                          ...p,
                          method: e.target.value as CheckoutPaymentMethod,
                        }
                      : p,
                  ),
                )
              }
            >
              {(["cash", "pix", "debit", "credit"] as const).map((m) => (
                <option key={m} value={m}>
                  {checkoutPaymentLabel(m)}
                </option>
              ))}
            </PaymentMethodSelect>
          </label>
          <div className="grid min-w-0 gap-1">
            <label
              htmlFor={`${id}-amount-${index}`}
              className="whitespace-nowrap"
            >
              {index === value.length - 1 ? "Restante" : "Valor"}{" "}
              <span className="text-[0.85em]">(R$)</span>
            </label>
            <div className="grid grid-cols-[minmax(0,1fr)_44px] items-end gap-2">
              <CatalogMoneyInput
                id={`${id}-amount-${index}`}
                className={catalogContactFieldClassName}
                value={row.amount}
                aria-invalid={
                  row.amount !== "" &&
                  ((parseCheckoutMoney(row.amount) ?? 0) <= 0 || excess > 0)
                }
                aria-describedby={excess > 0 ? `${id}-excess` : undefined}
                disabled={disabled}
                readOnly={index === value.length - 1}
                onValueChange={(amount) =>
                  update(
                    value.map((p, i) => (i === index ? { ...p, amount } : p)),
                  )
                }
              />
              <Button
                variant="ghost"
                size="icon"
                type="button"
                className="h-11 w-11"
                aria-label={`Remover forma ${index + 1}`}
                disabled={disabled || value.length <= 1}
                onClick={() => update(value.filter((_, i) => i !== index))}
              >
                <Trash2 aria-hidden="true" className="h-5 w-5" />
              </Button>
            </div>
          </div>
        </div>
      ))}
      {excess > 0 && (
        <p
          id={`${id}-excess`}
          role="alert"
          className="text-red-700 dark:text-red-300"
        >
          {formatCheckoutMoney(excess)} acima do total.
        </p>
      )}
      <Button
        variant="outline"
        type="button"
        className="h-auto min-h-11 whitespace-normal"
        disabled={disabled || value.length >= 10}
        onClick={() => update([...value, { method: "pix", amount: "0,00" }])}
      >
        <Plus aria-hidden="true" className="h-5 w-5" />
        Adicionar forma
      </Button>
    </div>
  );
}

export function PaymentBalanceSummary({
  totalCents,
  receivedCents,
  refunding = false,
}: {
  totalCents: number;
  receivedCents: number;
  refunding?: boolean;
}) {
  const balance = totalCents - receivedCents;
  const settled = balance === 0;
  return (
    <section
      aria-label="Resumo do pagamento"
      className={`min-w-0 overflow-hidden rounded-[14px] border border-[#b9b6a7] bg-white dark:border-[#777465] dark:bg-card ${catalogReadingTextClassName}`}
    >
      <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 p-3">
        <dt>Total</dt>
        <dd className="text-right font-bold tabular-nums">
          {formatCheckoutMoney(totalCents)}
        </dd>
        <dt>Recebido</dt>
        <dd className="text-right font-bold tabular-nums text-green-800 dark:text-green-200">
          {formatCheckoutMoney(receivedCents)}
        </dd>
      </dl>
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className={`flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t px-3 py-3 ${settled ? "border-green-300 bg-green-50 text-green-900 dark:border-green-700 dark:bg-[#203324] dark:text-green-100" : "border-[#e8b192] bg-[#fff1e8] text-[#953515] dark:border-[#79503a] dark:bg-[var(--surface-expanded)] dark:text-[#ffbd91]"}`}
      >
        <span className="font-bold">
          {settled
            ? refunding
              ? "Sem saldo pendente"
              : "Falta pagar"
            : balance < 0
              ? "A devolver"
              : "Falta pagar"}
        </span>
        <strong
          className={`${catalogTotalMoneyClassName} min-w-0 break-words tabular-nums`}
        >
          {formatCheckoutMoney(Math.abs(balance))}
        </strong>
      </div>
    </section>
  );
}
