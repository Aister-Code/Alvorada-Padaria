import { v } from "convex/values";
import { saleUnitValidator } from "../catalog/contracts";

export const stockScope = { credential: v.string(), unit: v.string() };
export const movementKind = v.union(
  v.literal("purchase"), v.literal("sale"), v.literal("discard"), v.literal("inventory"),
);
export const stockItem = { productId: v.id("products"), measure: saleUnitValidator };
export const inventoryLine = v.object({
  ...stockItem, countedMilli: v.number(), expectedMilli: v.number(), revision: v.number(),
});
export const stockUse = v.object({
  ...stockItem, itemKey: v.string(), quantityMilli: v.number(),
  packaging: v.optional(v.literal(true)), recipeVersion: v.optional(v.number()),
});
export const stockRecipeRevision = v.object({
  productId: v.id("products"), version: v.number(),
});
