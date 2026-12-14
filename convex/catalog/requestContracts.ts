import { v, type Infer } from "convex/values";
import { bagQuoteValidator } from "./bagContracts";
import { deliveryQuoteValidator } from "./deliveryContracts";
import { paymentPreference } from "../operations/paymentPlan";
import {
  catalogCustomerUnit,
  customerDataFields,
} from "./customerContextContracts";

export const requestPaymentMethod = v.union(
  v.literal("credit"),
  v.literal("debit"),
  v.literal("pix"),
  v.literal("cash"),
);
export const requestCashChange = v.union(
  v.literal("exact"),
  v.literal("change"),
  v.null(),
);
export const requestPaymentInput = paymentPreference;
export type RequestPaymentInput = Infer<typeof requestPaymentInput>;
export const requestPaymentSnapshot = v.object({
  ...requestPaymentInput.fields,
  collectionAt: v.union(v.literal("delivery"), v.literal("counter")),
  changeCents: v.union(v.number(), v.null()),
  onlinePaidAt: v.optional(v.number()),
});
export const requestSnapshotFields = {
  contractVersion: v.literal("catalog-order-request-v1"),
  version: v.number(),
  unit: v.literal(catalogCustomerUnit),
  status: v.literal("aguardando_atendente"),
  contextVersion: v.number(),
  contact: customerDataFields.contact,
  bag: bagQuoteValidator,
  delivery: deliveryQuoteValidator,
  subtotalCents: v.number(),
  deliveryCents: v.number(),
  totalCents: v.number(),
  payment: requestPaymentSnapshot,
  origin: v.literal("catalog"),
  submittedAt: v.number(),
};
export const requestReceiptValidator = v.object({
  ...requestSnapshotFields,
  requestId: v.id("catalogOrderRequests"),
  protocol: v.string(),
});
export type CatalogRequestReceipt = Infer<typeof requestReceiptValidator>;
