import type { CheckoutCustomerDraft } from "./CheckoutCustomerStep";

export type CheckoutPaymentMethod = "credit" | "debit" | "pix" | "cash";
export type CheckoutPaymentDraft = {
  method: CheckoutPaymentMethod | null;
  cashChange: "exact" | "change" | null;
  cashAmount: string;
  portions?: { method: CheckoutPaymentMethod; amount: string }[];
};

export function checkoutPaymentLabel(method: CheckoutPaymentMethod): string {
  return { credit: "Crédito", debit: "Débito", pix: "Pix", cash: "Dinheiro" }[
    method
  ];
}

export function parseCheckoutMoney(value: string): number | null {
  const text = value.trim();
  // Accept Brazilian grouping/comma decimals and a decimal keyboard's dot.
  const normalized = /^\d+\.\d{1,2}$/.test(text)
    ? text.replace(".", ",")
    : text;
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(normalized)) {
    return null;
  }
  const [whole, decimal = ""] = normalized.replaceAll(".", "").split(",");
  const cents = Number(whole) * 100 + Number(decimal.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}

export function formatCheckoutMoney(cents: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

export function canContinueCheckoutCustomer(
  draft: CheckoutCustomerDraft | null,
): boolean {
  if (!draft || !draft.name.trim() || !draft.phone.trim()) return false;
  if (draft.fulfillment === "pickup") return true;
  return Boolean(
    draft.fulfillment === "delivery" &&
    !draft.addressEditor &&
    draft.addresses.some(
      (address) =>
        address.id === draft.selectedAddressId &&
        address.logradouro.trim() &&
        address.numero.trim() &&
        address.bairro.trim(),
    ),
  );
}

export function getCheckoutPaymentIssue(
  draft: CheckoutPaymentDraft,
  minimumCents: number,
): "method" | "change" | "amount" | "insufficient" | "split" | null {
  if (!draft.method) return "method";
  if (
    draft.portions &&
    (draft.portions.length < 2 ||
      draft.portions.length > 10 ||
      draft.portions[0].method !== draft.method ||
      draft.portions.some((p) => (parseCheckoutMoney(p.amount) ?? 0) <= 0) ||
      draft.portions.reduce(
        (s, p) => s + (parseCheckoutMoney(p.amount) ?? 0),
        0,
      ) !== minimumCents)
  )
    return "split";
  if (checkoutCashCents(draft, minimumCents) === 0 && draft.method !== "cash")
    return null;
  if (!draft.cashChange) return "change";
  if (draft.cashChange === "exact") return null;
  const amount = parseCheckoutMoney(draft.cashAmount);
  if (amount === null) return "amount";
  return amount < checkoutCashCents(draft, minimumCents)
    ? "insufficient"
    : null;
}

export function getCheckoutChange(
  draft: CheckoutPaymentDraft,
  totalCents: number | null,
): number | null {
  if (
    totalCents === null ||
    (checkoutCashCents(draft, totalCents) === 0 && draft.method !== "cash")
  )
    return null;
  if (draft.cashChange === "exact") return 0;
  if (draft.cashChange !== "change") return null;
  const amount = parseCheckoutMoney(draft.cashAmount);
  const cash = checkoutCashCents(draft, totalCents);
  return amount !== null && amount >= cash ? amount - cash : null;
}

export function checkoutCashCents(
  draft: CheckoutPaymentDraft,
  totalCents: number,
) {
  return draft.portions
    ? draft.portions
        .filter((p) => p.method === "cash")
        .reduce((s, p) => s + (parseCheckoutMoney(p.amount) ?? 0), 0)
    : draft.method === "cash"
      ? totalCents
      : 0;
}
export function checkoutPaymentInput(draft: CheckoutPaymentDraft) {
  const cash = draft.portions
    ? draft.portions.some((p) => p.method === "cash")
    : draft.method === "cash";
  return {
    method: draft.method!,
    cashChange: cash ? draft.cashChange : null,
    cashTenderCents:
      cash && draft.cashChange === "change"
        ? parseCheckoutMoney(draft.cashAmount)
        : null,
    ...(draft.portions
      ? {
          portions: draft.portions.map((p) => ({
            method: p.method,
            amountCents: parseCheckoutMoney(p.amount) ?? NaN,
          })),
        }
      : {}),
  };
}

export function getCheckoutTotals(
  subtotalCents: number,
  freightCents: number | null,
) {
  return {
    subtotalCents,
    freightCents,
    totalCents: freightCents === null ? null : subtotalCents + freightCents,
  };
}
