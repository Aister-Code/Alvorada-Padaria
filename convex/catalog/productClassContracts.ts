import { v, type Infer } from "convex/values";

export const productClass = v.union(
  v.literal("own"),
  v.literal("resale"),
  v.literal("supply"),
);
export type ProductClass = Infer<typeof productClass>;

export const productClassLabels: Record<ProductClass, string> = {
  own: "Produto de fabricação própria",
  resale: "Mercadoria de revenda",
  supply: "Insumo, embalagem ou sachê",
};

type ClassifiedProduct = {
  productClass?: ProductClass;
  origin?: "produzido" | "revendido" | "misto";
  internalSale?: boolean;
};

export function resolveProductClass(
  product: ClassifiedProduct,
): ProductClass | undefined {
  return (
    product.productClass ??
    (product.origin === "produzido"
      ? "own"
      : product.origin === "revendido"
        ? "resale"
        : undefined)
  );
}

export function productCanAppearInSale(
  product: ClassifiedProduct,
  internal = false,
) {
  return (
    resolveProductClass(product) !== "supply" ||
    (internal && product.internalSale === true)
  );
}

export function supportsInternalSupplies(order: {
  canalOrigem: string;
  modalidadeAtendimento: string;
}) {
  return (
    (order.canalOrigem === "pdv" || order.canalOrigem === "balcao") &&
    order.modalidadeAtendimento !== "mesa"
  );
}

export const operationalCatalogScope = v.object({
  credential: v.string(),
  unit: v.string(),
  allowSupplies: v.boolean(),
});
export type OperationalCatalogScope = Infer<typeof operationalCatalogScope>;

export const priceOption = v.object({
  optionId: v.id("productOptions"),
  price: v.number(),
});
export const priceLegacySize = v.object({
  label: v.string(),
  extraPrice: v.number(),
});
export const unitPriceFields = {
  basePrice: v.optional(v.number()),
  options: v.array(priceOption),
  legacySizes: v.optional(v.array(priceLegacySize)),
};
