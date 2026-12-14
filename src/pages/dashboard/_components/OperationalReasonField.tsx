import { useId, useRef, useState, type ReactNode } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { catalogContactFieldClassName } from "@/pages/catalog/_components/CatalogContactFields";
import {
  CatalogChoiceMarker,
  catalogReadingTextClassName,
} from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { HeaderSurfaceCloseButton } from "@/pages/catalog/_components/HeaderSurfaceCloseButton";

export function OperationalReasonField({
  value,
  onChange,
  disabled = false,
  children,
  multiline = false,
  label = "Motivo",
  fieldRef,
  onFocus,
  quiet = true,
  onClose,
  validationError,
  quickReasons,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  children?: ReactNode;
  multiline?: boolean;
  audioReason?: boolean;
  label?: string;
  fieldRef?: (node: HTMLInputElement | HTMLTextAreaElement | null) => void;
  onFocus?: () => void;
  quiet?: boolean;
  onClose?: () => void;
  validationError?: string;
  quickReasons?: "preparo" | "separacao" | "atendimento";
}) {
  const id = useId();
  const control = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const [other, setOther] = useState(false);
  const choices =
    quickReasons === "preparo"
      ? [
          "Quantidade incorreta",
          "Ponto do produto",
          "Preparo diferente do pedido",
        ]
      : quickReasons === "atendimento"
        ? ["Item incorreto", "Quantidade incorreta", "Observação não atendida"]
        : quickReasons
          ? ["Item faltando", "Quantidade incorreta", "Embalagem danificada"]
          : [];
  const lines = value.split("\n");
  const selected = choices.filter((choice) => lines.includes(choice));
  const message = quickReasons
    ? lines.filter((line) => !choices.includes(line)).join("\n")
    : value;
  const update = (next: string[], text: string) =>
    onChange([...next, text].filter(Boolean).join("\n"));
  const Control = multiline ? Textarea : Input;
  return (
    <div
      data-return-reason
      className={
        (quiet
          ? "relative grid gap-3 py-2 text-[#26281f] dark:text-foreground "
          : "relative grid gap-1.5 rounded-lg border border-primary/30 bg-[#fff1e8] p-2 text-[#26281f] dark:bg-[var(--surface-expanded)] dark:text-foreground ") +
        catalogReadingTextClassName
      }
    >
      {!quiet && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-lg border-2 border-primary/60 motion-safe:animate-[pulse_650ms_ease-in-out_2]"
        />
      )}
      <div className="flex min-h-11 items-center justify-between gap-3">
        <label htmlFor={id} className="relative min-w-0 flex-1 font-bold">
          {label}
        </label>
        {onClose && (
          <HeaderSurfaceCloseButton
            onClose={onClose}
            ariaLabel={`Fechar ${label.toLocaleLowerCase("pt-BR")}`}
            disabled={disabled}
          />
        )}
      </div>
      {quickReasons && (
        <div
          role="group"
          aria-label="Problemas frequentes"
          className="grid grid-cols-2 gap-2"
        >
          {[...choices, "Outro"].map((choice) => {
            const active =
              choice === "Outro" ? other : selected.includes(choice);
            return (
              <button
                key={choice}
                type="button"
                role="checkbox"
                aria-checked={active}
                disabled={disabled}
                className="flex min-h-12 items-center gap-2 rounded-xl bg-[#edf1e6] p-2 text-left text-sm dark:bg-[#353d3d]"
                onClick={() => {
                  if (choice === "Outro") {
                    setOther(!other);
                    control.current?.focus();
                  } else
                    update(
                      active
                        ? selected.filter((item) => item !== choice)
                        : [...selected, choice],
                      message,
                    );
                }}
              >
                <CatalogChoiceMarker active={active} disabled={disabled} />
                <span>{choice}</span>
              </button>
            );
          })}
        </div>
      )}
      <div
        data-reason-message
        className="min-w-0 rounded-2xl border border-[#dce2d5] bg-white p-2 shadow-none focus-within:ring-2 focus-within:ring-primary/15 dark:border-white/15 dark:bg-[var(--catalog-control-surface)]"
      >
        <Control
          ref={(node: HTMLInputElement | HTMLTextAreaElement | null) => {
            control.current = node;
            fieldRef?.(node);
          }}
          onFocus={onFocus}
          id={id}
          aria-describedby={validationError ? `${id}-error` : undefined}
          aria-invalid={validationError ? true : undefined}
          value={message}
          placeholder={quickReasons ? "Mensagem" : undefined}
          maxLength={Math.max(
            0,
            500 - selected.join("\n").length - (selected.length ? 1 : 0),
          )}
          disabled={disabled}
          className={
            catalogContactFieldClassName +
            " relative border-0 bg-transparent px-2 font-normal shadow-none focus-visible:ring-0 dark:border-0 dark:bg-transparent " +
            catalogReadingTextClassName
          }
          onChange={(event) =>
            quickReasons
              ? update(selected, event.target.value)
              : onChange(event.target.value)
          }
        />
        {children}
      </div>
      {validationError && (
        <p
          id={`${id}-error`}
          role="alert"
          className="relative text-sm text-red-700 dark:text-red-300"
        >
          {validationError}
        </p>
      )}
    </div>
  );
}
