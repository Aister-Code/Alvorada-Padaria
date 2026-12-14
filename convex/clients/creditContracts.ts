import { v, type Infer } from "convex/values";
import { basketOrder } from "../operations/basketContracts";
export const creditPlan = v.object({
  key: v.union(v.literal("15"), v.literal("30"), v.literal("2x")),
  offsets: v.array(v.number()),
  interestCents: v.number(),
  monthlyRateBps: v.optional(v.number()),
  interestAccountId: v.optional(v.id("financialAccounts")),
  calculation: v.optional(
    v.union(v.literal("none"), v.literal("simple"), v.literal("compound")),
  ),
});
export type CreditPlan = Infer<typeof creditPlan>;
export const customerCreditFields = {
  unit: v.string(),
  clientId: v.id("clientRegistrations"),
  version: v.number(),
  plans: v.array(creditPlan),
  updatedBy: v.id("operators"),
  updatedAt: v.number(),
};
export const orderCreditFields = {
  unit: v.string(),
  clientId: v.id("clientRegistrations"),
  order: basketOrder,
  orderKey: v.string(),
  version: v.number(),
  plan: creditPlan,
  principalCents: v.number(),
  sourceTotalCents: v.optional(v.number()),
  receivedAtGrantCents: v.optional(v.number()),
  fingerprint: v.optional(v.string()),
  grantedBy: v.id("operators"),
  grantedName: v.string(),
  grantedAt: v.number(),
  startedAt: v.optional(v.number()),
  contractId: v.optional(v.id("publicSupplyContracts")),
};
export const publicSupplyFields = {
  unit: v.string(),
  version: v.number(),
  reference: v.string(),
  organization: v.string(),
  document: v.string(),
  clientId: v.id("clientRegistrations"),
  startsOn: v.string(),
  endsOn: v.string(),
  limitCents: v.number(),
  dueDays: v.number(),
  active: v.boolean(),
  createdBy: v.id("operators"),
  createdAt: v.number(),
  updatedAt: v.number(),
};
export const publicInvoiceFields = {
  unit: v.string(),
  contractId: v.id("publicSupplyContracts"),
  month: v.string(),
  version: v.number(),
  reference: v.string(),
  issuedOn: v.string(),
  dueOn: v.string(),
  deliveries: v.array(
    v.object({
      order: basketOrder,
      orderKey: v.string(),
      amountCents: v.number(),
      fingerprint: v.string(),
    }),
  ),
  totalCents: v.number(),
  actorId: v.id("operators"),
  at: v.number(),
  operationId: v.string(),
  requestFingerprint: v.string(),
};
export const receivableAllocation = v.object({
  key: v.string(),
  order: basketOrder,
  amountCents: v.number(),
  expectedVersion: v.number(),
  fingerprint: v.string(),
  items: v.array(v.object({ key: v.string(), amountCents: v.number() })),
});
export const customerReceiptFields = {
  unit: v.string(),
  clientId: v.id("clientRegistrations"),
  actorId: v.id("operators"),
  operationId: v.string(),
  fingerprint: v.string(),
  at: v.number(),
  amountCents: v.number(),
  reason: v.string(),
  allocations: v.array(receivableAllocation),
  agendaId: v.optional(v.id("tarefasAgenda")),
};
export const clientFinanceEventFields = {
  unit: v.string(),
  clientId: v.id("clientRegistrations"),
  order: v.optional(basketOrder),
  kind: v.string(),
  actorId: v.id("operators"),
  actorName: v.string(),
  at: v.number(),
  detail: v.string(),
};
