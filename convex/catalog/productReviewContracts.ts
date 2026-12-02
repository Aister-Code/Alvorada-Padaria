import { v, type Infer } from "convex/values";

export const commercialSector = v.union(
  v.literal("padaria"), v.literal("lanchonete"), v.literal("pizzaria"), v.literal("conveniencia"),
);
export const productCostSource = v.union(v.literal("purchase"), v.literal("recipe"), v.literal("reference"));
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
