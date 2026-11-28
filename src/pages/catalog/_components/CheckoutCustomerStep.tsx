import { EditIconButton } from "@/components/ui/EditIconButton";
import { useState } from "react";
import { getRuralCustomerCondition } from "@/convex/catalog/deliveryFeeUtils";
import {
  CatalogChoiceLabel,
  CatalogChoiceMarker,
  catalogChoiceRowClassName,
  catalogReadingTextClassName,
  catalogProductDescriptionToneClassName,
  catalogSectionTitleClassName,
} from "./CatalogChoicePrimitives";
import {
  CatalogContactFields,
  CatalogContactFieldLabel,
  catalogContactFieldClassName,
} from "./CatalogContactFields";

export type CheckoutFulfillment = "delivery" | "pickup";
export type CheckoutCustomerDraft = {
  name: string;
  phone: string;
  fulfillment: CheckoutFulfillment | null;
  addresses: CheckoutAddress[];
  ruralCustomer?: boolean;
  ruralOverride?: boolean;
  selectedAddressId: string | null;
  addressEditor: {
    id: string | null;
    newId?: string;
    values: Omit<CheckoutAddress, "id">;
  } | null;
};

export type CheckoutAddress = {
  id: string;
  logradouro: string;
  numero: string;
  bairro: string;
  complemento: string;
  referencia: string;
};

const emptyCheckoutAddress = (): Omit<CheckoutAddress, "id"> => ({
  logradouro: "",
  numero: "",
  bairro: "",
  complemento: "",
  referencia: "",
});

function newAddressEditor() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return {
    id: null,
    newId: Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
      "",
    ),
    values: emptyCheckoutAddress(),
  };
}

export function CheckoutAddressFields({
  address,
  onChange,
}: {
  address: Omit<CheckoutAddress, "id">;
  onChange: (address: Omit<CheckoutAddress, "id">) => void;
}) {
  const [touched, setTouched] = useState<
    Partial<Record<keyof typeof address, boolean>>
  >({});
  const fieldError = (key: keyof typeof address) =>
    Boolean(
      touched[key] &&
      ["logradouro", "numero", "bairro"].includes(key) &&
      !address[key].trim(),
    );
  const errorClass = "text-sm text-destructive";
  return (
    <div className="mt-2.5 grid gap-3">
      {(
        [
          ["logradouro", "Endereço", "Endereço"],
          ["numero", "Número", "Número"],
          ["bairro", "Bairro ou localidade", "Bairro ou localidade"],
          ["complemento", "Complemento", "Apto, bloco, casa..."],
          [
            "referencia",
            "Referência / Ponto de entrega",
            "Referência / Ponto de entrega",
          ],
        ] as const
      ).map(([key, label, placeholder]) =>
        key === "numero" ? (
          <div key={key} className="grid min-w-0 gap-1.5">
            <label htmlFor="checkout-address-numero">
              <CatalogContactFieldLabel required>
                Número
              </CatalogContactFieldLabel>
            </label>
            <div
              role="group"
              aria-label="Número"
              className={`${catalogContactFieldClassName.replaceAll("focus:", "focus-within:")} flex items-center gap-3`}
            >
              <input
                id="checkout-address-numero"
                value={address.numero === "Sem número" ? "" : address.numero}
                onChange={(event) =>
                  onChange({ ...address, numero: event.target.value })
                }
                className="h-full w-0 min-w-0 flex-1 bg-transparent outline-none disabled:cursor-not-allowed"
                placeholder="Número"
                enterKeyHint="next"
                disabled={address.numero === "Sem número"}
                aria-required={address.numero !== "Sem número"}
                onBlur={() =>
                  setTouched((values) => ({ ...values, numero: true }))
                }
                aria-invalid={fieldError("numero") || undefined}
                aria-describedby={
                  fieldError("numero")
                    ? "checkout-address-numero-error"
                    : undefined
                }
              />
              <button
                type="button"
                role="checkbox"
                aria-checked={address.numero === "Sem número"}
                onClick={() =>
                  onChange({
                    ...address,
                    numero: address.numero === "Sem número" ? "" : "Sem número",
                  })
                }
                className={`-my-1 flex shrink-0 items-center gap-2 whitespace-nowrap ${catalogChoiceRowClassName}`}
              >
                <CatalogChoiceMarker active={address.numero === "Sem número"} />
                <CatalogChoiceLabel>Sem número</CatalogChoiceLabel>
              </button>
            </div>
            {fieldError("numero") && (
              <span id="checkout-address-numero-error" className={errorClass}>
                Informe o número ou selecione Sem número.
              </span>
            )}
          </div>
        ) : (
          <label
            key={key}
            className="grid gap-1.5"
            htmlFor={`checkout-address-${key}`}
          >
            <CatalogContactFieldLabel>
              {label}
              {key === "complemento" || key === "referencia"
                ? " (opcional)"
                : ""}
            </CatalogContactFieldLabel>
            <input
              id={`checkout-address-${key}`}
              value={address[key]}
              onChange={(event) =>
                onChange({ ...address, [key]: event.target.value })
              }
              className={catalogContactFieldClassName}
              placeholder={placeholder}
              enterKeyHint={key === "referencia" ? "done" : "next"}
              aria-required={
                key === "logradouro" || key === "bairro" || undefined
              }
              onBlur={() =>
                setTouched((values) => ({ ...values, [key]: true }))
              }
              aria-invalid={fieldError(key) || undefined}
              aria-describedby={
                fieldError(key) ? `checkout-address-${key}-error` : undefined
              }
            />
            {fieldError(key) && (
              <span id={`checkout-address-${key}-error`} className={errorClass}>
                {key === "logradouro"
                  ? "Informe o endereço de entrega."
                  : "Informe o bairro ou localidade."}
              </span>
            )}
          </label>
        ),
      )}
    </div>
  );
}

export function CheckoutCustomerStep({
  draft,
  onChange,
  canSaveAddress,
  busy = false,
  showTitle = true,
}: {
  draft: CheckoutCustomerDraft;
  onChange: (draft: CheckoutCustomerDraft) => void;
  canSaveAddress: boolean;
  busy?: boolean;
  showTitle?: boolean;
}) {
  const openAddressEditor = (address?: CheckoutAddress) =>
    onChange({
      ...draft,
      addressEditor: address
        ? { id: address.id, values: { ...address } }
        : newAddressEditor(),
    });
  const editor = draft.addressEditor;
  const saveAddress = () => {
    if (!editor || !canSaveAddress || busy) return;
    const address: CheckoutAddress = {
      ...editor.values,
      id: editor.id ?? editor.newId ?? newAddressEditor().newId,
      logradouro: editor.values.logradouro.trim(),
      numero: editor.values.numero.trim(),
      bairro: editor.values.bairro.trim(),
      complemento: editor.values.complemento.trim(),
      referencia: editor.values.referencia.trim(),
    };
    onChange({
      ...draft,
      addresses: editor.id
        ? draft.addresses.map((existing) =>
            existing.id === editor.id ? address : existing,
          )
        : [...draft.addresses, address],
      selectedAddressId: address.id,
      ruralCustomer: getRuralCustomerCondition(
        draft.ruralCustomer === true,
        [address],
        draft.ruralOverride,
      ),
      addressEditor: null,
    });
  };
  return (
    <div className="space-y-4" inert={busy} aria-busy={busy}>
      <section
        aria-labelledby={showTitle ? "checkout-contact-title" : undefined}
        aria-label={showTitle ? undefined : "Seus dados"}
      >
        {showTitle && (
          <h3
            id="checkout-contact-title"
            className={catalogSectionTitleClassName}
          >
            Seus dados
          </h3>
        )}
        <CatalogContactFields
          idPrefix="catalog-checkout"
          name={draft.name}
          phone={draft.phone}
          onNameChange={(name) => onChange({ ...draft, name })}
          onPhoneChange={(phone) => onChange({ ...draft, phone })}
          showRequiredLabels
        />
      </section>
      <section aria-labelledby="checkout-fulfillment-title">
        <h3
          id="checkout-fulfillment-title"
          className={catalogSectionTitleClassName}
        >
          Entrega ou retirada
        </h3>
        <div className="mt-2 divide-y divide-[#e6dfd5] dark:divide-white/10">
          {(
            [
              { value: "delivery", label: "Entrega" },
              { value: "pickup", label: "Retirada no balcão" },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              role="checkbox"
              aria-checked={draft.fulfillment === option.value}
              onClick={() =>
                onChange({
                  ...draft,
                  fulfillment: option.value,
                  addressEditor:
                    option.value === "delivery" && draft.addresses.length === 0
                      ? (draft.addressEditor ?? newAddressEditor())
                      : draft.addressEditor,
                })
              }
              className={`flex w-full items-center gap-3 ${catalogChoiceRowClassName}`}
            >
              <CatalogChoiceMarker
                active={draft.fulfillment === option.value}
              />
              <CatalogChoiceLabel>{option.label}</CatalogChoiceLabel>
            </button>
          ))}
        </div>
        {draft.fulfillment === "pickup" && (
          <p
            className={`mt-2 ${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName}`}
          >
            Sem taxa de entrega.
          </p>
        )}
      </section>
      {draft.fulfillment === "delivery" && (
        <section aria-labelledby="checkout-address-title">
          <h3
            id="checkout-address-title"
            className={catalogSectionTitleClassName}
          >
            Endereço de entrega
          </h3>
          <div className="mt-2 divide-y divide-[#e6dfd5] dark:divide-white/10">
            {draft.addresses.map((address) => (
              <div key={address.id} className="flex items-center gap-2">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={draft.selectedAddressId === address.id}
                  aria-label={`${address.logradouro}, ${address.numero}, ${address.bairro}`}
                  onClick={() =>
                    onChange({ ...draft, selectedAddressId: address.id })
                  }
                  className={`flex min-w-0 flex-1 items-center gap-3 ${catalogChoiceRowClassName}`}
                >
                  <CatalogChoiceMarker
                    active={draft.selectedAddressId === address.id}
                  />
                  <span className="min-w-0">
                    <CatalogChoiceLabel>
                      {address.logradouro}, {address.numero}
                    </CatalogChoiceLabel>
                    <span
                      className={`block ${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName}`}
                    >
                      {address.bairro}
                    </span>
                  </span>
                </button>
                <EditIconButton
                  label={`Editar endereço ${address.logradouro}`}
                  onClick={() => openAddressEditor(address)}
                />
              </div>
            ))}
          </div>
          {editor ? (
            <form
              id="checkout-address-form"
              onSubmit={(event) => {
                event.preventDefault();
                saveAddress();
              }}
            >
              <CheckoutAddressFields
                address={editor.values}
                onChange={(values) =>
                  onChange({ ...draft, addressEditor: { ...editor, values } })
                }
              />
              <div className="mt-2.5 flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => onChange({ ...draft, addressEditor: null })}
                  className="h-9 rounded-[10px] bg-[#f2eadb] px-3 text-[length:var(--catalog-text-body)] font-bold text-[#6b5f33] transition-colors hover:bg-[#eadfc9] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 dark:bg-white/10 dark:text-foreground/80 dark:hover:bg-white/15"
                >
                  Cancelar
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => openAddressEditor()}
              className={`mt-2 w-full ${catalogChoiceRowClassName} text-[length:var(--catalog-choice-label)] font-bold text-[#f04a2a]`}
            >
              Cadastrar outro endereço
            </button>
          )}
        </section>
      )}
    </div>
  );
}
