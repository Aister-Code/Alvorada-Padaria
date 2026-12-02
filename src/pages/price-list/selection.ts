import type { FunctionReturnType } from "convex/server";
import type { Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import { hasConfirmedPrice, hasLegacyPrice } from "@/convex/catalog/helpers";

export type PriceSelection = {
  productId: Id<"products">;
  selectedOptionId?: Id<"productOptions">;
  legacySizeIndex?: number;
  name: string;
};
export type PriceProduct = FunctionReturnType<
  typeof api.catalog.list.listProducts
>[number];
export type PriceChoice = {
  optionId?: Id<"productOptions">;
  legacySizeIndex?: number;
  label?: string;
  price: number;
};

// Only concrete, confirmed choices from the canonical query are displayed.
// An absent price or an unresolved option is never converted to zero.
export function priceChoices(product: PriceProduct): PriceChoice[] {
  const basePrice = hasConfirmedPrice(product.priceStatus, product.basePrice)
    ? product.basePrice : product.priceStatus === undefined && hasLegacyPrice(product.price) ? product.price : undefined;
  if (product.hasOptions && product.legacySizes?.length && !product.options.length)
    return basePrice === undefined ? [] : product.legacySizes.map((size, index) => ({
      legacySizeIndex: index, label: size.label, price: basePrice + size.extraPrice,
    }));
  if (product.hasOptions)
    return product.options
      .filter(
        (option) =>
          typeof option._id === "string" &&
          typeof option.label === "string" &&
          hasConfirmedPrice(option.priceStatus, option.price),
      )
      .map((option) => ({
        optionId: option._id as Id<"productOptions">,
        label: option.label,
        price: option.price!,
      }));
  return basePrice === undefined ? [] : [{ price: basePrice }];
}

export function canSellChoice(product: PriceProduct, choice: PriceChoice) {
  return product.sellable && (!choice.optionId || Boolean(product.documentKey));
}
