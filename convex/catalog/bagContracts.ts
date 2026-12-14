import { v, type Infer } from "convex/values";
import {
  saleUnitValidator,
  optionMetadataValidator,
  optionTypeValidator,
  pizzaKindValidator,
  pizzaPricingPolicyValidator,
} from "./contracts";

const nullableKey = v.union(v.string(), v.null());
const size = v.union(v.literal("P"), v.literal("M"), v.literal("G"));
export const bagSelectionValidator = v.object({
  key: v.string(),
  quantity: v.number(),
});
// Only identities and choices are accepted. Browser prices are comparisons, never prices to charge.
export const bagInputValidator = v.object({
  itemKey: v.string(),
  campaignClickId: v.optional(v.id("catalogCampaignClicks")),
  productKey: v.string(),
  quantity: v.number(),
  optionKey: nullableKey,
  legacySizeIndex: v.union(v.number(), v.null()),
  complements: v.array(bagSelectionValidator),
  upgradeKey: nullableKey,
  note: v.string(),
  expectedUnitCents: v.number(),
  pizza: v.union(
    v.null(),
    v.object({
      mode: v.union(v.literal("single"), v.literal("double")),
      size,
      flavorKeys: v.array(v.string()),
      borderKey: nullableKey,
      removed: v.object({
        flavor1: v.array(v.string()),
        flavor2: v.array(v.string()),
      }),
      previewComplements: v.array(bagSelectionValidator),
    }),
  ),
});
export type BagInput = Infer<typeof bagInputValidator>;
const option = v.object({
  id: v.id("productOptions"),
  key: v.string(),
  label: v.string(),
  type: optionTypeValidator,
  metadata: v.union(optionMetadataValidator, v.null()),
  version: v.string(),
});
const upgrade = v.object({
  id: v.id("commercialUpgrades"),
  key: v.string(),
  name: v.string(),
  amountCents: v.number(),
  version: v.string(),
  linkVersion: v.string(),
});
const removal = v.object({
  id: v.id("complementItems"),
  key: v.string(),
  name: v.string(),
  version: v.string(),
});
export const bagResolvedItemValidator = v.object({
  itemKey: v.string(),
  productId: v.id("products"),
  productKey: v.string(),
  name: v.string(),
  saleUnit: v.optional(saleUnitValidator),
  description: v.string(),
  categoryId: v.id("categories"),
  categoryName: v.string(),
  productVersion: v.string(),
  categoryVersion: v.string(),
  origin: v.union(
    v.literal("produzido"),
    v.literal("revendido"),
    v.literal("misto"),
    v.null(),
  ),
  productionSector: nullableKey,
  documentVersion: nullableKey,
  availabilityVersion: nullableKey,
  quantity: v.number(),
  note: v.string(),
  option: v.union(option, v.null()),
  legacySizeLabel: nullableKey,
  baseCents: v.number(),
  unitCents: v.number(),
  totalCents: v.number(),
  upgrade: v.union(upgrade, v.null()),
  complements: v.array(
    v.object({
      groupId: v.id("complementGroups"),
      groupKey: v.string(),
      groupName: v.string(),
      itemId: v.id("complementItems"),
      itemKey: v.string(),
      name: v.string(),
      quantity: v.number(),
      scope: v.union(
        v.literal("product"),
        v.literal("flavor1"),
        v.literal("flavor2"),
        v.literal("global"),
      ),
      operation: v.union(v.literal("addition"), v.literal("removal")),
      unitCents: v.number(),
      groupVersion: v.string(),
      itemVersion: v.string(),
      linkVersion: v.string(),
    }),
  ),
  pizza: v.union(
    v.null(),
    v.object({
      size,
      kind: pizzaKindValidator,
      policy: pizzaPricingPolicyValidator,
      border: v.union(upgrade, v.null()),
      flavors: v.array(
        v.object({
          id: v.id("products"),
          key: v.string(),
          name: v.string(),
          description: v.string(),
          unitCents: v.number(),
          productVersion: v.string(),
          configurationVersion: v.string(),
          availabilityVersion: nullableKey,
          option,
          removals: v.array(removal),
        }),
      ),
    }),
  ),
});
export type BagResolvedItem = Infer<typeof bagResolvedItemValidator>;
export const bagProjectionFields = {
  contractVersion: v.literal("catalog-checkout-bag-v2"),
  unit: v.literal("matriz"),
  contextVersion: v.number(),
  items: v.array(bagResolvedItemValidator),
  issues: v.array(
    v.object({
      itemKey: v.string(),
      productName: v.string(),
      code: v.string(),
    }),
  ),
  subtotalCents: v.union(v.number(), v.null()),
  conditionsHash: v.string(),
  priceChanged: v.boolean(),
};
export const bagProjectionValidator = v.object(bagProjectionFields);
export type BagProjection = Infer<typeof bagProjectionValidator>;
export const bagQuoteValidator = v.object({
  ...bagProjectionFields,
  quoteId: v.id("catalogBagQuotes"),
  issuedAt: v.number(),
  confirmedAt: v.union(v.number(), v.null()),
});
export type BagQuote = Infer<typeof bagQuoteValidator>;
export const bagReviewMessage =
  "Sacola atualizada. Confira os itens e o total e continue.";
export const bagUnavailableMessage =
  "Revise os itens da sacola antes de continuar.";
