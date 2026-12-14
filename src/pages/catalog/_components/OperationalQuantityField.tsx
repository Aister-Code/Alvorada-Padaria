/* eslint-disable react-refresh/only-export-components -- Shared quantity parser and control are one operational input contract. */
import { useState, type Ref } from "react";
import { cn } from "@/lib/utils";
import {
  isValidSaleQuantity,
  type SaleUnit,
} from "@/convex/catalog/saleQuantity";
import { catalogContactFieldClassName } from "./CatalogContactFields";
import {
  catalogQuantityValueClassName,
  formatQuantityInput,
} from "./catalogQuantityPresentation";

export function parseOperationalQuantity(value: string, unit?: SaleUnit) {
  const text = value.trim();
  if (!/^\d+(?:[.,]\d+)?$/.test(text)) return NaN;
  const quantity = Number(text.replace(",", "."));
  return isValidSaleQuantity(quantity, unit) ? quantity : NaN;
}

export function OperationalQuantityField({
  value,
  onChange,
  saleUnit,
  disabled,
  inputRef,
  compact = false,
  label,
  ariaLabel = "Quantidade",
  allowZero = false,
}: {
  value: string;
  onChange: (value: string) => void;
  saleUnit?: SaleUnit;
  disabled?: boolean;
  inputRef?: Ref<HTMLInputElement>;
  compact?: boolean;
  label?: string;
  ariaLabel?: string;
  allowZero?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const zeroAllowed = allowZero && /^0+(?:[.,]0+)?$/.test(value.trim());
  return (
    <label className="grid min-w-0 gap-1">
      <span className={compact ? "text-xs font-semibold" : "font-semibold"}>
        {label ?? (saleUnit === "kg" ? "Qtd. kg" : "Qtd.")}
      </span>
      <input
        ref={inputRef}
        aria-label={ariaLabel}
        inputMode={saleUnit === "kg" ? "decimal" : "numeric"}
        value={editing ? value : formatQuantityInput(value, saleUnit)}
        onChange={(e) => {
          setEditing(true);
          onChange(e.target.value);
        }}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={() => setEditing(false)}
        disabled={disabled}
        autoComplete="off"
        className={cn(
          catalogContactFieldClassName,
          "px-2 text-center",
          catalogQuantityValueClassName,
        )}
        aria-invalid={
          (value !== "" &&
            !zeroAllowed &&
            !Number.isFinite(parseOperationalQuantity(value, saleUnit))) ||
          undefined
        }
      />
    </label>
  );
}
