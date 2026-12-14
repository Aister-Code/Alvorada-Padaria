import { v } from "convex/values";
import { commercialSector } from "../catalog/productReviewContracts";

export const resultsItem = v.object({
  productId: v.id("products"),
  itemKey: v.string(),
  categoryKey: v.optional(v.string()),
  sector: v.optional(commercialSector),
  quantityMilli: v.number(),
  grossCents: v.number(),
  netCents: v.number(),
  costCents: v.optional(v.number()),
  packagingCents: v.optional(v.number()),
  ruleId: v.optional(v.id("commercialCommissionRules")),
});
export const resultsSale = v.object({
  sellerId: v.optional(v.id("operators")),
  sellerName: v.optional(v.string()),
  confirmedCents: v.number(),
  items: v.array(resultsItem),
});
export const fixedCostFields = {
  label: v.string(),
  monthlyCents: v.number(),
  category: v.string(),
};
export const commissionTarget = v.union(
  v.object({ kind: v.literal("operator"), operatorId: v.id("operators") }),
  v.object({ kind: v.literal("sector"), sector: commercialSector }),
);
