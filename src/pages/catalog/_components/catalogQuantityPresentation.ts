import {
  formatSaleQuantity,
  formatControlQuantity,
  type SaleUnit,
} from "@/convex/catalog/saleQuantity";

export const catalogQuantityValueClassName =
  "text-[length:calc(22px*var(--catalog-text-scale,1))] font-bold tabular-nums";

export {
  formatControlQuantity,
  formatItemCount,
} from "@/convex/catalog/saleQuantity";
export const formatItemQuantity = formatSaleQuantity;

export function formatQuantityInput(value: string, saleUnit?: SaleUnit) {
  if (saleUnit === "kg" || !/^\d+$/.test(value.trim())) return value;
  const quantity = Number(value);
  return quantity >= 1 && quantity <= 9
    ? formatControlQuantity(quantity)
    : value;
}
