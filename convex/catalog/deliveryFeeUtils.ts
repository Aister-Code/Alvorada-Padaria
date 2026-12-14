export function isRuralDeliveryAddress(logradouro: string): boolean {
  const normalized = logradouro
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
  return /\b(?:LINHA|CHACARA|LOTE)\b|\b(?:BR|RO)(?=\b|\d)/.test(normalized);
}

export function getRuralCustomerCondition(
  wasRural: boolean,
  addresses: readonly { logradouro: string }[],
  managerOverride?: boolean,
): boolean {
  if (managerOverride !== undefined) return managerOverride;
  return (
    wasRural ||
    addresses.some((address) => isRuralDeliveryAddress(address.logradouro))
  );
}

export function getDeliveryFeeCents({
  fulfillment,
  ruralCustomer,
  hasAddress,
}: {
  fulfillment: "delivery" | "pickup" | null;
  ruralCustomer: boolean;
  hasAddress: boolean;
}): number | null {
  if (fulfillment === "pickup") return 0;
  if (fulfillment !== "delivery" || !hasAddress) return null;
  return ruralCustomer ? 500 : 300;
}
