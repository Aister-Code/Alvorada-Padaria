import { v } from "convex/values";
import { basketFact } from "./basketContracts";
import { paymentMethod } from "./financeContracts";
import { terminalSnapshot } from "./terminalsContracts";

// DEC-281: storage foundation only. No callable bank reconciliation is enabled.
export const reconciliationPayment = v.object({
  recordId: v.id("orderFinancialRecords"),
  recordVersion: v.number(),
  source: v.union(
    v.literal("receipt"),
    v.literal("supplement"),
    v.literal("refund"),
  ),
  index: v.optional(v.number()),
  amountCents: v.number(),
  method: paymentMethod,
  equipment: v.optional(terminalSnapshot),
  reference: v.union(v.string(), v.null()),
  fact: basketFact,
});
export const reconciliationFields = {
  unit: v.string(),
  payments: v.array(reconciliationPayment),
  grossCents: v.number(),
  feeCents: v.optional(v.number()),
  netCents: v.optional(v.number()),
  creditedCents: v.optional(v.number()),
  creditedAt: v.optional(v.number()),
  bank: v.string(),
  reference: v.optional(v.string()),
  version: v.number(),
  recorded: basketFact,
};
export const reconciliationEventFields = {
  reconciliationId: v.id("bankReconciliations"),
  unit: v.string(),
  fact: basketFact,
  version: v.number(),
  before: v.string(),
  after: v.string(),
  reason: v.string(),
};

export function reconciliationAmounts(
  grossCents: number,
  feeCents: number | null = null,
) {
  if (
    !Number.isSafeInteger(grossCents) ||
    grossCents < 0 ||
    (feeCents !== null &&
      (!Number.isSafeInteger(feeCents) ||
        feeCents < 0 ||
        feeCents > grossCents))
  )
    throw new Error("invalid_reconciliation_amount");
  return {
    grossCents,
    feeCents,
    netCents: feeCents === null ? null : grossCents - feeCents,
  };
}
