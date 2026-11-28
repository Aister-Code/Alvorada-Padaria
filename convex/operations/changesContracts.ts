import { v, type Infer } from "convex/values";
import {
  bagInputValidator,
  bagResolvedItemValidator,
} from "../catalog/bagContracts";
import { basketActor, basketFact, basketOrder } from "./basketContracts";

export const changeLine = v.object({
  key: v.string(),
  quantity: v.number(),
  unitCents: v.number(),
  note: v.string(),
  configurationInput: v.optional(bagInputValidator),
});
export const changedItem = v.object({
  key: v.string(),
  productId: v.id("products"),
  name: v.string(),
  quantity: v.number(),
  unitCents: v.number(),
  note: v.string(),
  saleUnit: v.optional(v.union(v.literal("unidade"), v.literal("kg"))),
  configuration: v.optional(bagResolvedItemValidator),
});
export type ChangedItem = Infer<typeof changedItem>;
export const fulfillmentChange = v.object({
  fulfillment: v.union(v.literal("delivery"), v.literal("pickup")),
  addressId: v.union(v.string(), v.null()),
});
export const changeInput = v.object({
  deliveryRevision: v.optional(v.object({
    requestedBy: v.union(v.literal("customer"), v.literal("establishment")),
    customerConfirmed: v.literal(true),
  })),
  refundCredit: v.optional(
    v.object({
      recordId: v.id("orderFinancialRecords"),
      version: v.number(),
      amountCents: v.number(),
    }),
  ),
  fulfillment: v.optional(fulfillmentChange),
  lines: v.array(changeLine),
  additions: v.array(bagInputValidator),
  additionPrices: v.array(v.object({ key: v.string(), unitCents: v.number() })),
});
export const changeFields = {
  unit: v.literal("matriz"),
  order: basketOrder,
  orderKey: v.string(),
  version: v.number(),
  state: v.union(
    v.literal("pending"),
    v.literal("approved"),
    v.literal("rejected"),
  ),
  reason: v.string(),
  requested: basketFact,
  requiresExecutionGrant: v.optional(v.boolean()),
  executionGrant: v.optional(v.object({
    issued: basketFact,
    reason: v.string(),
    expiresAt: v.number(),
    revoked: v.optional(basketFact),
    used: v.optional(basketFact),
  })),
  decided: v.optional(basketFact),
  decisionNote: v.optional(v.string()),
  sourceFingerprint: v.string(),
  before: v.string(),
  input: changeInput,
  items: v.array(changedItem),
  previousItems: v.optional(v.array(changedItem)),
  appliedItems: v.optional(v.array(changedItem)),
  communications: v.optional(
    v.array(
      v.object({
        key: v.string(),
        itemName: v.string(),
        request: v.string(),
        completed: v.string(),
        recipient: basketActor,
        station: v.string(),
        fact: basketFact,
        personallyCommunicated: v.boolean(),
        queuedForSend: v.boolean(),
        taskId: v.optional(v.id("orderCorrectionTasks")),
        operationId: v.string(),
        signature: v.string(),
      }),
    ),
  ),
  previousDeliveryCents: v.optional(v.number()),
  previousTotalCents: v.number(),
  totalCents: v.number(),
  deliveryCents: v.number(),
  cancelAll: v.boolean(),
  cancellationRouting: v.optional(
    v.object({
      responsible: basketActor,
      substitute: v.optional(basketActor),
    }),
  ),
  refundCompletion: v.optional(
    v.object({ eventId: v.id("orderFinancialEvents") }),
  ),
};
export const changeEventFields = {
  unit: v.literal("matriz"),
  changeId: v.id("orderChanges"),
  orderKey: v.string(),
  actor: basketActor,
  at: v.number(),
  action: v.string(),
  version: v.number(),
  before: v.string(),
  after: v.string(),
  note: v.string(),
};
