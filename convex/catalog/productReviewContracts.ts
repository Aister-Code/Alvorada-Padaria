import { v, type Infer } from "convex/values";
import { saleUnitValidator } from "./contracts";

export const commercialSector = v.union(
  v.literal("padaria"), v.literal("lanchonete"), v.literal("pizzaria"), v.literal("conveniencia"),
);
export const productCostSource = v.union(v.literal("purchase"), v.literal("recipe"), v.literal("reference"));
export type CommercialSector = Infer<typeof commercialSector>;
export type ProductCostSource = Infer<typeof productCostSource>;
export const productCostScope = {
  unit: v.string(), productId: v.id("products"), measure: saleUnitValidator,
};
export const productRecipeComponent = v.object({
  productId: v.id("products"), measure: saleUnitValidator, quantityMilli: v.number(),
  usableMilli: v.optional(v.number()),
  packaging: v.optional(v.literal(true)),
});
export const productCostOrigin = v.union(
  v.object({ kind: v.literal("purchase"), quantityMilli: v.number(), totalCents: v.number(), newEntry: v.boolean() }),
  v.object({ kind: v.literal("recipe"), yieldMilli: v.number(), components: v.array(productRecipeComponent) }),
  v.object({ kind: v.literal("reference"), cents: v.number() }),
);
export const commercialSectorLabels: Record<CommercialSector, string> = {
  padaria: "Padaria", lanchonete: "Lanchonete", pizzaria: "Pizzaria", conveniencia: "Conveniência",
};
export const productCostSourceLabels: Record<ProductCostSource, string> = {
  recipe: "Ficha técnica", purchase: "Compra", reference: "Referência gerencial",
};

const sectorTerms: [CommercialSector, RegExp][] = [
  ["pizzaria", /\b(pizzas?|pizzaria|calzones?)\b/],
  ["padaria", /\b(padaria|pao|paes|bolos?|tortas?|biscoitos?|confeitaria)\b/],
  ["lanchonete", /\b(lanchonete|lanches?|hamburguer(?:es)?|burguer(?:es)?|sanduiches?|salgados?|suco natural)\b/],
  ["conveniencia", /\b(conveniencia|bebidas?|refrigerantes?|aguas? minerais?|gatorade|chocolates?|bombons?)\b/],
];
export function suggestCommercialSector(category: string | undefined, name: string): CommercialSector | undefined {
  const normalize = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const categoryKey = normalize(category ?? "").trim();
  const registered = Object.keys(commercialSectorLabels).find(sector => sector === categoryKey);
  if (registered) return registered as CommercialSector;
  return sectorTerms.find(([, terms]) => terms.test(normalize(name)))?.[0] ??
    sectorTerms.find(([, terms]) => terms.test(categoryKey))?.[0];
}
export const photoMime = v.union(v.literal("image/jpeg"), v.literal("image/png"), v.literal("image/webp"));
export const productReviewPhoto = v.object({
  uploadId: v.id("catalogProductPhotoUploads"),
  storageId: v.id("_storage"),
});
export const reviewProductFields = v.object({
  name: v.string(),
  description: v.string(),
  categoryId: v.optional(v.id("categories")),
  origin: v.optional(v.union(v.literal("produzido"), v.literal("revendido"), v.literal("misto"))),
  sector: v.optional(commercialSector),
  saleUnit: v.optional(v.union(v.literal("unidade"), v.literal("kg"))),
  basePrice: v.optional(v.number()),
  optionPrices: v.array(v.object({ optionId: v.id("productOptions"), price: v.optional(v.number()) })),
  costCents: v.optional(v.number()),
  costSource: v.optional(productCostSource),
  available: v.optional(v.boolean()),
  unavailableReason: v.string(),
  photo: v.optional(productReviewPhoto),
});
export type ReviewProductFields = Infer<typeof reviewProductFields>;
export const productReviewPhotoLimit = 8 * 1024 * 1024;

export function reviewPriceValid(value: number | undefined): value is number {
  return value !== undefined && Number.isSafeInteger(Math.round(value * 100)) &&
    value > 0 && Math.round(value * 100) / 100 === value;
}
