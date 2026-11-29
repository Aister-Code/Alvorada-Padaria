import { v } from "convex/values";
import { basketFact, basketOrder } from "./basketContracts";

export const sachetKinds = ["mayonnaise", "ketchup"] as const;
export const sachetCounts = v.object({ mayonnaise: v.number(), ketchup: v.number() });
const sachetSetup = v.object({ perSnack: v.number(), costTenThousandths: v.number() });
export const sachetSettings = v.object({ mayonnaise: sachetSetup, ketchup: sachetSetup });
export const sachetCheckFields = {
  unit: v.string(),
  dispatchId: v.id("orderDispatches"),
  version: v.number(),
  fingerprint: v.string(),
  counts: sachetCounts,
  refused: v.object({ mayonnaise: v.boolean(), ketchup: v.boolean() }),
  prepared: basketFact,
  confirmed: v.optional(basketFact),
  soloShift: v.optional(v.literal(true)),
  adjustment: v.optional(basketFact),
};
export const sachetMovementFields = {
  unit: v.string(),
  order: basketOrder,
  dispatchId: v.id("orderDispatches"),
  kind: v.union(v.literal("mayonnaise"), v.literal("ketchup")),
  quantityDelta: v.number(),
  costTenThousandths: v.number(),
  itemKey: v.optional(v.string()),
  prepared: basketFact,
  confirmed: basketFact,
  soloShift: v.optional(v.literal(true)),
  departed: basketFact,
};
