import { v, type Infer } from "convex/values";
import {
  catalogCustomerUnit,
  customerAddressValidator,
} from "./customerContextContracts";

export const deliveryRatesFields = {
  version: v.number(),
  urbanCents: v.number(),
  ruralCents: v.number(),
};
export const deliveryRatesValidator = v.object(deliveryRatesFields);
export const initialDeliveryRates = {
  version: 1,
  urbanCents: 300,
  ruralCents: 500,
};
export const deliveryFulfillment = v.union(
  v.literal("delivery"),
  v.literal("pickup"),
);
export const deliveryProjectionFields = {
  unit: v.literal(catalogCustomerUnit),
  contextVersion: v.number(),
  ratesVersion: v.number(),
  fulfillment: deliveryFulfillment,
  destination: v.union(customerAddressValidator, v.null()),
  rule: v.union(v.literal("urban"), v.literal("rural"), v.literal("pickup")),
  ruleSource: v.union(
    v.literal("manager"),
    v.literal("customer_condition"),
    v.literal("pickup"),
  ),
  amountCents: v.number(),
};
export const deliveryProjectionValidator = v.object(deliveryProjectionFields);
export type DeliveryProjection = Infer<typeof deliveryProjectionValidator>;
export const deliveryQuoteValidator = v.object({
  ...deliveryProjectionFields,
  quoteId: v.id("catalogDeliveryQuotes"),
  issuedAt: v.number(),
  confirmedAt: v.union(v.number(), v.null()),
});
export type DeliveryQuote = Infer<typeof deliveryQuoteValidator>;
export function matchesDeliveryQuote(
  quote: DeliveryProjection,
  current: DeliveryProjection,
) {
  return (
    JSON.stringify(quote.destination) === JSON.stringify(current.destination) &&
    quote.unit === current.unit &&
    quote.contextVersion === current.contextVersion &&
    quote.ratesVersion === current.ratesVersion &&
    quote.fulfillment === current.fulfillment &&
    quote.rule === current.rule &&
    quote.ruleSource === current.ruleSource &&
    quote.amountCents === current.amountCents
  );
}
