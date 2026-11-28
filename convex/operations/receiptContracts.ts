import { v, type Infer } from "convex/values";
import { businessIdentity } from "../business/contracts";
export const purchaseReceiptDocument = v.object({
  number: v.string(),
  orderNumber: v.string(),
  issuedAt: v.number(),
  company: businessIdentity,
  items: v.array(
    v.object({
      name: v.string(),
      quantity: v.number(),
      saleUnit: v.string(),
      unitCents: v.number(),
      subtotalCents: v.number(),
      details: v.array(v.string()),
    }),
  ),
  subtotalCents: v.number(),
  discountCents: v.number(),
  deliveryCents: v.number(),
  totalCents: v.number(),
  payments: v.array(
    v.object({
      kind: v.union(v.literal("received"), v.literal("refund")),
      method: v.string(),
      amountCents: v.number(),
      at: v.number(),
      tenderCents: v.union(v.number(), v.null()),
      changeCents: v.union(v.number(), v.null()),
    }),
  ),
  paperWidthMm: v.literal(80),
});
export type PurchaseReceiptDocument = Infer<typeof purchaseReceiptDocument>;
