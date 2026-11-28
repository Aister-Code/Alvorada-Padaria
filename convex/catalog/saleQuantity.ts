export type SaleUnit = "unidade" | "kg";

// Weight is entered in kg, but validated and combined as integer grams.
export function isValidSaleQuantity(value: number, unit?: SaleUnit): boolean {
  if (!Number.isFinite(value) || value <= 0) return false;
  if (unit !== "kg") return Number.isSafeInteger(value);
  const grams = value * 1000;
  return (
    Number.isSafeInteger(Math.round(grams)) &&
    Math.round(grams) >= 1 &&
    Math.abs(grams - Math.round(grams)) < 0.000001
  );
}

export function saleTotalCents(
  unitCents: number,
  quantity: number,
  unit?: SaleUnit,
): number {
  if (!isValidSaleQuantity(quantity, unit))
    throw new Error("bag_invalid_quantity");
  if (!Number.isSafeInteger(unitCents) || unitCents < 0)
    throw new Error("bag_invalid_price");
  const total =
    unit === "kg"
      ? Number(
          (BigInt(unitCents) * BigInt(Math.round(quantity * 1000)) + 500n) /
            1000n,
        )
      : unitCents * quantity;
  if (
    !Number.isSafeInteger(unitCents) ||
    unitCents < 0 ||
    !Number.isSafeInteger(total)
  )
    throw new Error("bag_invalid_price");
  return total;
}

export function addSaleQuantities(
  a: number,
  b: number,
  unit?: SaleUnit,
): number {
  if (!isValidSaleQuantity(a, unit) || !isValidSaleQuantity(b, unit))
    throw new Error("bag_invalid_quantity");
  const result =
    unit === "kg"
      ? (Math.round(a * 1000) + Math.round(b * 1000)) / 1000
      : a + b;
  if (!isValidSaleQuantity(result, unit))
    throw new Error("bag_invalid_quantity");
  return result;
}

export function formatSaleQuantity(value: number, unit?: SaleUnit): string {
  if (unit === "kg")
    return `${value.toLocaleString("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 3 })} kg`;
  // Older projections may omit unit metadata. Never invent units for a fraction.
  if (!Number.isSafeInteger(value)) return String(value);
  return `${formatControlQuantity(value)} un.`;
}

export function formatControlQuantity(value: number): string {
  return Number.isSafeInteger(value) && value >= 1 && value <= 9
    ? String(value).padStart(2, "0")
    : String(value);
}

export function formatItemCount(value: number): string {
  return `${formatControlQuantity(value)} ${value === 1 ? "item" : "itens"}`;
}
