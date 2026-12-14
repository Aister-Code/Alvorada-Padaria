import { useState, type ReactNode } from "react";
import { CatalogChoiceLabel } from "./CatalogChoicePrimitives";
import { formatExistingBrazilianPhone, maskBrazilianPhone } from "@/lib/brazilianPhone";

export const catalogContactFieldClassName =
  "min-h-11 w-full rounded-[11px] border border-[#e1ded5] bg-white px-3 text-[length:var(--catalog-choice-label)] font-semibold text-[#28251f] outline-none transition-shadow focus:ring-2 focus:ring-primary/20 aria-[invalid=true]:border-destructive dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)] dark:text-foreground";

export function CatalogContactFieldLabel({
  children,
}: {
  children: ReactNode;
  required?: boolean;
}) {
  return <CatalogChoiceLabel>{children}</CatalogChoiceLabel>;
}

export function CatalogContactFields({
  idPrefix,
  name,
  phone,
  onNameChange,
  onPhoneChange,
  showRequiredLabels = false,
}: {
  idPrefix: string;
  name: string;
  phone: string;
  onNameChange: (value: string) => void;
  onPhoneChange: (value: string) => void;
  showRequiredLabels?: boolean;
  requiredHintId?: string;
}) {
  const [touched, setTouched] = useState({ name: false, phone: false });
  const nameError = showRequiredLabels && touched.name && !name.trim();
  const phoneError = showRequiredLabels && touched.phone && !phone.trim();
  return (
    <div className="mt-2.5 grid gap-3">
      <label className="grid gap-1.5" htmlFor={`${idPrefix}-name`}>
        {showRequiredLabels ? (
          <CatalogContactFieldLabel required>Nome</CatalogContactFieldLabel>
        ) : (
          <span className="sr-only">Nome</span>
        )}
        <input
          id={`${idPrefix}-name`}
          value={name}
          onChange={(event) => onNameChange(event.target.value)}
          className={catalogContactFieldClassName}
          placeholder={showRequiredLabels ? undefined : "Seu nome"}
          aria-required={showRequiredLabels || undefined}
          onBlur={() => setTouched((value) => ({ ...value, name: true }))}
          aria-invalid={nameError || undefined}
          aria-describedby={nameError ? `${idPrefix}-name-error` : undefined}
          autoComplete="given-name"
        />
        {nameError && (
          <span
            id={`${idPrefix}-name-error`}
            className="text-sm text-destructive"
          >
            Informe seu nome.
          </span>
        )}
      </label>
      <label className="grid gap-1.5" htmlFor={`${idPrefix}-phone`}>
        {showRequiredLabels ? (
          <CatalogContactFieldLabel required>
            Celular (DDD)
          </CatalogContactFieldLabel>
        ) : (
          <span className="sr-only">Celular</span>
        )}
        <input
          id={`${idPrefix}-phone`}
          value={formatExistingBrazilianPhone(phone)}
          onChange={(event) => onPhoneChange(maskBrazilianPhone(event.target.value))}
          className={catalogContactFieldClassName}
          placeholder="(69) 99999-9999"
          aria-required={showRequiredLabels || undefined}
          onBlur={() => setTouched((value) => ({ ...value, phone: true }))}
          aria-invalid={phoneError || undefined}
          aria-describedby={phoneError ? `${idPrefix}-phone-error` : undefined}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
        />
        {phoneError && (
          <span
            id={`${idPrefix}-phone-error`}
            className="text-sm text-destructive"
          >
            Informe seu celular com DDD.
          </span>
        )}
      </label>
    </div>
  );
}
