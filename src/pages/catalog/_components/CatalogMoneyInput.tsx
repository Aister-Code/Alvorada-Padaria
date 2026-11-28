import { useLayoutEffect, useRef, type InputHTMLAttributes } from "react";
import { catalogContactFieldClassName } from "./CatalogContactFields";
import { parseCheckoutMoney } from "./checkoutPayment";

type Props = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "value" | "defaultValue" | "onChange" | "type" | "inputMode"
> & {
  value: string;
  onValueChange?: (value: string) => void;
};

function decimal(cents: number) {
  const digits = String(cents).padStart(3, "0");
  return `${digits.slice(0, -2)},${digits.slice(-2)}`;
}

/** One cents mask for planned payments, cash receipts, change and settlement. */
export function CatalogMoneyInput({
  value,
  onValueChange,
  className = catalogContactFieldClassName,
  readOnly,
  disabled,
  ...props
}: Props) {
  const input = useRef<HTMLInputElement>(null);
  const cursor = useRef<number | null>(null);
  const cents = parseCheckoutMoney(value);
  const display = cents === null ? value : decimal(cents);
  useLayoutEffect(() => {
    if (cursor.current === null || document.activeElement !== input.current)
      return;
    const element = input.current!;
    let index = element.value.length,
      remaining = cursor.current;
    while (index > 0 && remaining > 0) {
      index--;
      if (/\d/.test(element.value[index])) remaining--;
    }
    element.setSelectionRange(index, index);
    cursor.current = null;
  });
  function change(raw: string, digitsAfter = 0) {
    const digits = raw.replace(/\D/g, "");
    const amount = Number(digits);
    if (!Number.isSafeInteger(amount)) return;
    cursor.current = digitsAfter;
    onValueChange?.(digits ? decimal(amount) : "");
  }
  return (
    <input
      {...props}
      ref={input}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      placeholder={props.placeholder ?? "0,00"}
      className={`${className} min-w-0 tabular-nums`}
      value={display}
      readOnly={readOnly}
      disabled={disabled}
      onChange={(event) => {
        let raw = event.target.value;
        const start = event.target.selectionStart ?? raw.length;
        const inputType = (event.nativeEvent as InputEvent).inputType;
        if (!/^[\d.,]*$/.test(raw)) return;
        let after = raw.slice(start).replace(/\D/g, "").length;
        // Deleting just the decimal separator should remove the adjacent digit.
        if (
          raw !== display &&
          raw.replace(/\D/g, "") === display.replace(/\D/g, "") &&
          inputType?.startsWith("delete")
        ) {
          let index = inputType === "deleteContentBackward" ? start - 1 : start;
          const direction = inputType === "deleteContentBackward" ? -1 : 1;
          while (index >= 0 && index < raw.length && !/\d/.test(raw[index]))
            index += direction;
          if (index >= 0 && index < raw.length) {
            raw = raw.slice(0, index) + raw.slice(index + 1);
            if (direction > 0) after = Math.max(0, after - 1);
          }
        }
        change(raw, after);
      }}
      onPaste={(event) => {
        if (readOnly || disabled) return;
        event.preventDefault();
        const text = event.clipboardData.getData("text").trim();
        if (!/^(?:R\$\s*)?\d[\d.,\s]*$/.test(text)) return;
        const pasted = text.replace(/^R\$\s*/, "").replace(/\s/g, "");
        const parsed = parseCheckoutMoney(pasted);
        if (/[.,]/.test(pasted) && parsed === null) return;
        const normalized = /[.,]/.test(pasted) ? decimal(parsed!) : pasted;
        const element = event.currentTarget;
        const start = element.selectionStart ?? 0,
          end = element.selectionEnd ?? display.length;
        change(
          display.slice(0, start) + normalized + display.slice(end),
          display.slice(end).replace(/\D/g, "").length,
        );
      }}
    />
  );
}
