import type {
  PriceProduct,
  PriceSelection,
} from "@/pages/price-list/selection";
import { hasConfirmedPrice, hasLegacyPrice } from "@/convex/catalog/helpers";
import type { Product, ProductCartSelection } from "./ProductSheet";
import {
  mergeCheckoutItems,
  toCheckoutBag,
  withCheckoutIdentity,
} from "./checkoutBag";

export function operationalProduct(
  product: PriceProduct,
): Product & PriceProduct {
  // A pending/absent structured price must never fall back to the legacy field.
  const price = product.options.length
    ? product.priceFrom
    : hasConfirmedPrice(product.priceStatus, product.basePrice)
      ? product.basePrice
      : product.priceStatus === undefined && hasLegacyPrice(product.price)
        ? product.price
        : undefined;
  return {
    ...product,
    price,
    source: product.documentKey ? "structured" : "legacy",
  };
}
export function operationalInitialSelection(
  product: PriceProduct,
  selection?: PriceSelection,
): ProductCartSelection | undefined {
  if (selection?.productId !== product._id || !selection.selectedOptionId)
    return undefined;
  const option = product.options.find(
    (option) => option._id === selection.selectedOptionId,
  );
  if (!option) return undefined;
  return {
    quantity: 1,
    sizeIdx: 0,
    selectedOptionKey: option.documentKey ?? String(option._id),
    selectedComplements: {},
    selectedUpgradeKey: null,
    selectedSecondFlavorKey: null,
    observation: "",
  };
}
export function operationalInputs(
  items: { product: Product; quantity: number }[],
) {
  return toCheckoutBag(
    mergeCheckoutItems(
      items.map((item) => ({
        ...item,
        product: withCheckoutIdentity(item.product),
      })),
    ),
  );
}
