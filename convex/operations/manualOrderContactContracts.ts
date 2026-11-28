import { v, type Infer } from "convex/values";
import { basketOrder } from "./basketContracts";

export const manualContactStatus = v.union(
  v.literal("pending"),
  v.literal("active"),
  v.literal("done"),
);
export type ManualContactStatus = Infer<typeof manualContactStatus>;
export const manualContactFields = {
  unit: v.string(),
  orderKey: v.string(),
  order: basketOrder,
  status: manualContactStatus,
  version: v.number(),
  responsibleId: v.optional(v.id("operators")),
  responsibleName: v.optional(v.string()),
  pendingAt: v.number(),
  updatedAt: v.number(),
};
export const manualContactResult = v.object({
  status: manualContactStatus,
  version: v.number(),
});
export const manualContactView = v.object({
  phone: v.string(),
  status: v.union(manualContactStatus, v.null()),
  version: v.number(),
  responsibleId: v.optional(v.id("operators")),
  responsibleName: v.optional(v.string()),
  updatedAt: v.optional(v.number()),
});
