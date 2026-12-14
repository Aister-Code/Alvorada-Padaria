import { EditIconButton } from "@/components/ui/EditIconButton";
import { ShoppingBagIcon, Trash2Icon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  catalogQuantityValueClassName,
  formatControlQuantity,
} from "./catalogQuantityPresentation";
import {
  isValidSaleQuantity,
  formatSaleQuantity,
  type SaleUnit,
} from "@/convex/catalog/saleQuantity";

export const catalogBagDockClassName =
  "relative flex min-h-[var(--catalog-bag-height,48px)] w-full overflow-hidden rounded-[7px] border border-[#394822]/40 bg-[#4f642e] text-white shadow-[0_10px_22px_rgba(31,36,24,0.22)] dark:border-[#6f7429]/55 dark:bg-[#4f642e]";
export function CatalogBagButton({
  label,
  onOpen,
  children,
}: {
  label: string;
  onOpen: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="relative z-10 flex min-w-0 flex-1 self-stretch items-center gap-2.5 px-3 py-2 text-left transition-colors hover:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f04a2a]/35"
      onClick={onOpen}
      aria-label={label}
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center text-white">
        <ShoppingBagIcon className="h-[24px] w-[24px] stroke-[1.9]" />
      </span>
      {children}
    </button>
  );
}

export function CatalogItemQuantity({
  name,
  quantity,
  locked = false,
  readOnly = false,
  onChange,
  saleUnit,
  commitOnBlur = false,
  onValidityChange,
  minQuantity = 1,
  maxQuantity,
}: {
  name: string;
  quantity: number;
  locked?: boolean;
  readOnly?: boolean;
  onChange: (quantity: number) => void;
  saleUnit?: SaleUnit;
  commitOnBlur?: boolean;
  onValidityChange?: (valid: boolean) => void;
  minQuantity?: number;
  maxQuantity?: number;
}) {
  const input = useRef<HTMLInputElement>(null);
  const display = (value: number) => value.toFixed(3).replace(".", ",");
  const [weight, setWeight] = useState(display(quantity));
  const [valid, setValid] = useState(true);
  useEffect(() => {
    if (document.activeElement !== input.current) {
      setWeight(display(quantity));
      setValid(true);
    }
  }, [quantity]);
  if (saleUnit === "kg") {
    return (
      <div className="flex min-h-[var(--catalog-item-quantity-height,44px)] min-w-[var(--catalog-item-quantity-min-width,auto)] items-center gap-1 rounded-[11px] bg-[var(--catalog-item-quantity-surface,#f3f1eb)] px-2 text-[#242824] dark:text-foreground dark:bg-[var(--catalog-quantity-surface)] dark:shadow-[inset_0_0_0_1px_var(--catalog-control-border)]">
        {readOnly ? (
          <span className={catalogQuantityValueClassName}>
            {formatSaleQuantity(quantity, saleUnit)}
          </span>
        ) : (
          <>
            <input
              ref={input}
              type="text"
              inputMode="decimal"
              aria-label={`Peso em kg de ${name}`}
              aria-invalid={!valid}
              placeholder="0,250"
              value={weight}
              disabled={locked}
              className={`h-11 w-20 rounded-[9px] bg-transparent text-center outline-none focus-visible:ring-2 focus-visible:ring-primary/25 aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-destructive ${catalogQuantityValueClassName}`}
              onChange={(event) => {
                const text = event.target.value;
                const value = Number(text.replace(",", "."));
                const isValid =
                  /^\d+(?:[.,]\d{0,3})?$/.test(text) &&
                  isValidSaleQuantity(value, "kg");
                setWeight(text);
                setValid(isValid);
                onValidityChange?.(isValid);
                if (isValid && !commitOnBlur) onChange(value);
              }}
              onBlur={() => {
                if (valid) {
                  const value = Number(weight.replace(",", "."));
                  if (commitOnBlur && value !== quantity) onChange(value);
                  setWeight(display(value));
                } else if (commitOnBlur) {
                  setWeight(display(quantity));
                  setValid(true);
                }
              }}
            />
            <span className="text-[length:calc(14px*var(--catalog-text-scale,1))] font-bold">
              kg
            </span>
          </>
        )}
      </div>
    );
  }
  return (
    <div
      data-catalog-unit-quantity
      className="flex min-h-[var(--catalog-item-quantity-height,44px)] min-w-[var(--catalog-item-quantity-min-width,auto)] items-center gap-1 rounded-[11px] bg-[var(--catalog-item-quantity-surface,#f3f1eb)] px-1 text-[#242824] max-[340px]:gap-0 max-[340px]:px-0 dark:text-foreground dark:bg-[var(--catalog-quantity-surface)] dark:shadow-[inset_0_0_0_1px_var(--catalog-control-border)]"
    >
      {!readOnly && (
        <button
          type="button"
          disabled={locked || quantity <= minQuantity}
          onClick={() => onChange(Math.max(minQuantity, quantity - 1))}
          className={`flex h-[var(--catalog-item-quantity-height,44px)] w-11 items-center justify-center rounded-[9px] leading-none text-[#242824] hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-45 dark:text-foreground dark:hover:bg-white/10 ${catalogQuantityValueClassName}`}
          aria-label={`Diminuir quantidade de ${name}`}
        >
          −
        </button>
      )}
      <span
        className={`min-w-[2ch] whitespace-nowrap text-center ${catalogQuantityValueClassName}`}
        aria-live="polite"
      >
        {formatControlQuantity(quantity)}
      </span>
      {!readOnly && (
        <button
          type="button"
          onClick={() =>
            onChange(Math.min(maxQuantity ?? Infinity, quantity + 1))
          }
          className={`flex h-[var(--catalog-item-quantity-height,44px)] w-11 items-center justify-center rounded-[9px] leading-none text-[#242824] hover:bg-black/5 dark:text-foreground dark:hover:bg-white/10 ${catalogQuantityValueClassName}`}
          aria-label={`Aumentar quantidade de ${name}`}
          disabled={
            locked || (maxQuantity !== undefined && quantity >= maxQuantity)
          }
        >
          +
        </button>
      )}
    </div>
  );
}
export function CatalogItemRemove({
  name,
  locked = false,
  onRemove,
}: {
  name: string;
  locked?: boolean;
  onRemove: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onRemove}
      className="flex h-9 w-9 items-center justify-center rounded-[11px] text-[#6b7280] transition-colors hover:bg-black/5 hover:text-[#f04a2a] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 dark:text-muted-foreground dark:hover:bg-white/10"
      aria-label={`Remover ${name}`}
      disabled={locked}
    >
      <Trash2Icon className="h-[17px] w-[17px]" />
    </button>
  );
}
export function CatalogItemEdit({
  name,
  locked = false,
  onEdit,
}: {
  name: string;
  locked?: boolean;
  onEdit: () => void;
}) {
  return (
    <EditIconButton
      label={`Editar ${name}`}
      onClick={onEdit}
      disabled={locked}
    />
  );
}
