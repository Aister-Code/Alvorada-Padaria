import { v, type Infer } from "convex/values";
import { paymentPortion } from "./paymentPlan";
import { serviceSummary } from "./dineInContracts";
import { orderDeliveryPayment } from "./orderDeliveryModel";

export const orderCharges = v.object({
  interestCents: v.optional(v.number()),
  subtotalCents: v.number(),
  discountCents: v.number(),
  deliveryCents: v.number(),
  totalCents: v.number(),
  delivery: v.boolean(),
  deliveryKnown: v.boolean(),
  consistent: v.boolean(),
});
export type OrderCharges = Infer<typeof orderCharges>;
export const orderCardDeliveryAddress = v.object({
  logradouro: v.string(),
  numero: v.optional(v.string()),
  bairro: v.string(),
  complemento: v.optional(v.string()),
  referencia: v.optional(v.string()),
  cidade: v.optional(v.string()),
  uf: v.optional(v.string()),
});

/** DEC-CATALOGO-335: a short operational projection, never a public receipt. */
export const orderCardPayment = v.object({
  method: v.string(),
  publicCheckout: v.optional(v.literal(true)),
  onlinePaidAt: v.optional(v.number()),
  portions: v.optional(v.array(paymentPortion)),
  receivedCents: v.optional(v.number()),
  balanceCents: v.optional(v.number()),
  cashChange: v.union(v.literal("exact"), v.literal("change"), v.null()),
  cashTenderCents: v.union(v.number(), v.null()),
  changeCents: v.union(v.number(), v.null()),
  collectionAt: v.optional(
    v.union(v.literal("delivery"), v.literal("counter")),
  ),
});
export type OrderCardPayment = Infer<typeof orderCardPayment>;
export const orderCardSummary = v.object({
  charges: v.optional(orderCharges),
  journeyStage: v.optional(v.string()),
  conference: v.optional(
    v.object({
      kind: v.union(
        v.literal("preparation"),
        v.literal("handoff"),
        v.literal("pending"),
      ),
      actor: v.optional(
        v.object({ id: v.optional(v.string()), name: v.string() }),
      ),
      at: v.optional(v.number()),
    }),
  ),
  service: v.optional(serviceSummary),
  itemSummary: v.string(),
  itemCount: v.optional(v.number()),
  basketNumbers: v.array(v.string()),
  customerName: v.optional(v.string()),
  attendant: v.optional(
    v.object({ id: v.optional(v.string()), name: v.string() }),
  ),
  catalogOrigin: v.optional(v.boolean()),
  phone: v.optional(v.string()),
  deliveryAddress: v.optional(orderCardDeliveryAddress),
  deliveryPayment: v.optional(orderDeliveryPayment),
  payment: v.optional(orderCardPayment),
  productionForwarded: v.optional(v.boolean()),
  submittedAt: v.optional(v.number()),
  totalCents: v.optional(v.number()),
});
export type OrderCardSummary = Infer<typeof orderCardSummary>;
export const compactAcceptance = v.object({
  version: v.number(),
  canAccept: v.boolean(),
});
