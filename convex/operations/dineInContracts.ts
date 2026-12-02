import { v, ConvexError, type Infer } from "convex/values";
import { isValidSaleQuantity, type SaleUnit } from "../catalog/saleQuantity";
import { basketFact } from "./basketContracts";
import {
  bagInputValidator,
  bagResolvedItemValidator,
} from "../catalog/bagContracts";

export const servicePhase = v.union(
  v.literal("requested"),
  v.literal("preparing"),
  v.literal("ready"),
  v.literal("served"),
);
export type ServicePhase = Infer<typeof servicePhase>;
const optionalMinutes = v.union(v.number(), v.null());
export const serviceLimits = v.object({
  confirmationMinutes: optionalMinutes,
  preparationMinutes: optionalMinutes,
  deliveryMinutes: optionalMinutes,
  warningMinutes: optionalMinutes,
});
export type ServiceLimits = Infer<typeof serviceLimits>;
export const emptyServiceLimits: ServiceLimits = {
  confirmationMinutes: null,
  preparationMinutes: null,
  deliveryMinutes: null,
  warningMinutes: null,
};
export const serviceTimer = v.object({
  key: v.string(),
  stage: servicePhase,
  startedAt: v.number(),
  dueAt: v.union(v.number(), v.null()),
  quantity: v.number(),
});
export const serviceSummary = v.object({
  pending: v.number(),
  ready: v.number(),
  served: v.number(),
  newRequests: v.number(),
  warningMinutes: optionalMinutes,
  timers: v.array(serviceTimer),
  serverNow: v.number(),
});
export type ServiceSummary = Infer<typeof serviceSummary>;
export const itemPaymentChoice = v.object({
  key: v.string(),
  quantity: v.number(),
});
export type ItemPaymentChoice = Infer<typeof itemPaymentChoice>;
export const settledItem = v.object({
  valueOnly: v.optional(v.boolean()),
  key: v.string(),
  name: v.string(),
  quantity: v.number(),
  amountCents: v.number(),
  lineQuantity: v.number(),
  lineCents: v.number(),
});

export const dineInSettingsFields = {
  unit: v.string(),
  version: v.number(),
  limits: serviceLimits,
  categories: v.array(
    v.object({
      categoryId: v.id("categories"),
      preparationMinutes: optionalMinutes,
    }),
  ),
  fact: basketFact,
};
export const dineInLocationFields = {
  nextConsumption: v.optional(v.number()),
  unit: v.string(),
  key: v.string(),
  label: v.string(),
  token: v.string(),
  enabled: v.boolean(),
  responsibleId: v.id("operators"),
  version: v.number(),
  fact: basketFact,
};
export const dineInVisitFields = {
  unit: v.string(),
  locationId: v.id("dineInLocations"),
  pedidoId: v.optional(v.id("pedidos")),
  responsibleId: v.id("operators"),
  state: v.union(v.literal("active"), v.literal("closed")),
  nextConsumption: v.number(),
  createdAt: v.number(),
  closedAt: v.optional(v.number()),
  version: v.number(),
};
export const dineInConsumptionFields = {
  unit: v.string(),
  locationId: v.id("dineInLocations"),
  visitId: v.id("dineInVisits"),
  credentialHash: v.string(),
  number: v.number(),
  alias: v.optional(v.string()),
  createdAt: v.number(),
};
export const dineInRequestFields = {
  unit: v.string(),
  visitId: v.id("dineInVisits"),
  consumptionId: v.id("dineInConsumptions"),
  operationId: v.string(),
  fingerprint: v.string(),
  conditionsHash: v.string(),
  inputs: v.array(bagInputValidator),
  items: v.array(bagResolvedItemValidator),
  state: v.union(
    v.literal("pending"),
    v.literal("accepted"),
    v.literal("rejected"),
  ),
  createdAt: v.number(),
  decision: v.optional(basketFact),
  guestAcceptedAt: v.optional(v.number()),
  itemIds: v.optional(v.array(v.id("itensPedido"))),
  reason: v.optional(v.string()),
};
export const dineInEventFields = {
  unit: v.string(),
  visitId: v.optional(v.id("dineInVisits")),
  orderKey: v.optional(v.string()),
  at: v.number(),
  action: v.string(),
  summary: v.string(),
  fact: v.optional(basketFact),
};
export const itemSettlementFields = {
  participantId: v.optional(v.string()),
  unit: v.string(),
  orderKey: v.string(),
  actorId: v.id("operators"),
  operationId: v.string(),
  fingerprint: v.string(),
  fromVersion: v.number(),
  throughVersion: v.number(),
  receivedCents: v.number(),
  creditCents: v.number(),
  items: v.array(settledItem),
  fact: basketFact,
  released: v.optional(basketFact),
};

export type PayableLine = {
  key: string;
  name: string;
  quantity: number;
  totalCents: number;
  saleUnit?: SaleUnit;
  consumption?: string;
  paidQuantity: number;
  paidCents?: number;
};
export function selectedItemAmounts(
  lines: PayableLine[],
  choices: ItemPaymentChoice[],
) {
  if (
    !choices.length ||
    new Set(choices.map((c) => c.key)).size !== choices.length
  )
    throw new ConvexError("item_payment_invalid");
  return choices.map((choice) => {
    const line = lines.find((l) => l.key === choice.key);
    if (
      !line ||
      !isValidSaleQuantity(choice.quantity, line.saleUnit) ||
      Math.round((line.paidQuantity + choice.quantity) * 1000) >
        Math.round(line.quantity * 1000)
    )
      throw new ConvexError("item_payment_conflict");
    const cumulative = (quantity: number) =>
      Number(
        (BigInt(line.totalCents) * BigInt(Math.round(quantity * 1000)) +
          BigInt(Math.round(line.quantity * 1000)) / 2n) /
          BigInt(Math.round(line.quantity * 1000)),
      );
    return {
      key: line.key,
      name: line.name,
      quantity: choice.quantity,
      amountCents: Math.max(
        0,
        cumulative(line.paidQuantity + choice.quantity) -
          (line.paidCents ?? cumulative(line.paidQuantity)),
      ),
      lineQuantity: line.quantity,
      lineCents: line.totalCents,
    };
  });
}
