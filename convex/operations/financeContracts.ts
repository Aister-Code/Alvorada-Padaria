import { v, type Infer } from "convex/values";
import { basketActor, basketFact, basketOrder } from "./basketContracts";
import { terminalSnapshot } from "./terminalsContracts";
import { paymentPreference, paymentMethod } from "./paymentPlan";
import { tableSplit } from "./tableSplitContracts";
import { paymentFeeFact } from "./deliveryRefundContracts";
import { accountSnapshot } from "./accountingContracts";
export { paymentMethod } from "./paymentPlan";

export const paymentInput = v.object({
  accountId: v.optional(v.id("financialAccounts")),
  accountVersion: v.optional(v.number()),
  confirmedExternalRefund: v.optional(v.boolean()),
  deliveryRefund: v.optional(v.boolean()),
  tipCents: v.optional(v.number()),
  changeDestination: v.optional(
    v.union(v.literal("balance"), v.literal("tip")),
  ),
  participantId: v.optional(v.string()),
  method: paymentMethod,
  amountCents: v.optional(v.number()),
  tenderCents: v.optional(v.number()),
  changeCents: v.optional(v.number()),
  terminal: v.optional(v.union(v.literal("Sipag"), v.literal("Cielo"))),
  equipmentId: v.optional(v.id("paymentTerminals")),
  equipmentVersion: v.optional(v.number()),
  reference: v.optional(v.string()),
});
export const financeState = v.union(
  v.literal("pending"),
  v.literal("settled"),
  v.literal("finalized"),
);
export const financeFields = {
  paymentFees: v.optional(v.array(paymentFeeFact)),
  fundReceived: v.optional(
    v.object({
      fingerprint: v.string(),
      amountCents: v.number(),
      fact: basketFact,
    }),
  ),
  tableSplit: v.optional(tableSplit),
  paymentPreference: v.optional(paymentPreference),
  refundNotice: v.optional(
    v.object({
      changes: v.array(v.id("orderChanges")),
      refundOffset: v.number(),
    }),
  ),
  cashRefundAccountedCents: v.optional(v.number()),
  fundAccountedCents: v.optional(v.number()),
  additionalFunds: v.optional(
    v.array(
      v.object({
        amountCents: v.number(),
        courierId: v.id("operators"),
        fact: basketFact,
      }),
    ),
  ),
  adjustmentVersion: v.optional(v.number()),
  cashAccountedCents: v.optional(v.number()),
  accountedTotalCents: v.optional(v.number()),
  settledThroughAt: v.optional(v.number()),
  settlementPending: v.optional(v.boolean()),
  paymentReview: v.optional(v.object({
    kind: v.union(v.literal("receipt"), v.literal("refund")),
    fact: basketFact,
  })),
  supplements: v.optional(
    v.array(
      v.object({
        account: v.optional(accountSnapshot),
        tipCents: v.optional(v.number()),
        changeDestination: v.optional(
          v.union(v.literal("balance"), v.literal("tip")),
        ),
        method: paymentMethod,
        participantId: v.optional(v.string()),
        amountCents: v.number(),
        tenderCents: v.union(v.number(), v.null()),
        changeCents: v.union(v.number(), v.null()),
        terminal: v.union(v.string(), v.null()),
        equipment: v.optional(terminalSnapshot),
        reference: v.union(v.string(), v.null()),
        fact: basketFact,
        courierId: v.optional(v.id("operators")),
      }),
    ),
  ),
  refunds: v.optional(
    v.array(
      v.object({
        account: v.optional(accountSnapshot),
        method: paymentMethod,
        participantId: v.optional(v.string()),
        receiptIndex: v.optional(v.number()),
        amountCents: v.number(),
        reference: v.string(),
        fact: basketFact,
      }),
    ),
  ),
  unit: v.string(),
  order: basketOrder,
  orderKey: v.string(),
  version: v.number(),
  state: financeState,
  fund: v.optional(
    v.object({
      amountCents: v.number(),
      courierId: v.id("operators"),
      fact: basketFact,
    }),
  ),
  receipt: v.optional(
    v.object({
      account: v.optional(accountSnapshot),
      tipCents: v.optional(v.number()),
      changeDestination: v.optional(
        v.union(v.literal("balance"), v.literal("tip")),
      ),
      method: paymentMethod,
      participantId: v.optional(v.string()),
      amountCents: v.number(),
      tenderCents: v.union(v.number(), v.null()),
      changeCents: v.union(v.number(), v.null()),
      terminal: v.union(v.string(), v.null()),
      equipment: v.optional(terminalSnapshot),
      reference: v.union(v.string(), v.null()),
      courierId: v.optional(v.id("operators")),
      fact: basketFact,
    }),
  ),
  presented: v.optional(v.object({ cashCents: v.number(), fact: basketFact })),
  checked: v.optional(
    v.object({
      cashCents: v.number(),
      differenceCents: v.number(),
      fact: basketFact,
      note: v.optional(v.string()),
    }),
  ),
  served: v.optional(basketFact),
  prepaidClosed: v.optional(basketFact),
  finalized: v.optional(basketFact),
  issue: v.optional(v.string()),
  saleId: v.optional(v.id("orderFinancialSales")),
  updatedAt: v.number(),
};
export const financeAction = v.union(
  v.literal("reconcile_fee"),
  v.literal("split_account"),
  v.literal("receive_supplement"),
  v.literal("refund"),
  v.literal("receive"),
  v.literal("correct_receipt"),
  v.literal("correct_delivery_receipt"),
  v.literal("record_delivery_refund"),
  v.literal("fund"),
  v.literal("present"),
  v.literal("check"),
  v.literal("serve"),
  v.literal("release_table"),
  v.literal("report_issue"),
  v.literal("resolve_issue"),
);
export type FinanceAction = Infer<typeof financeAction>;
export const formatPaymentCents = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const financeEventFields = {
  actorPublicId: v.optional(v.string()),
  unit: v.string(),
  orderKey: v.string(),
  actor: basketActor,
  version: v.number(),
  at: v.number(),
  action: v.string(),
  before: v.string(),
  after: v.string(),
  note: v.optional(v.string()),
};
export function expectedCash(record: {
  fund?: { amountCents: number };
  receipt?: {
    method: string;
    amountCents: number;
    courierId?: string;
    tipCents?: number;
  };
  supplements?: Array<{
    method: string;
    amountCents: number;
    courierId?: string;
    tipCents?: number;
  }>;
  cashAccountedCents?: number;
  cashRefundAccountedCents?: number;
  settlementPending?: boolean;
  refunds?: Array<{ method: string; amountCents: number }>;
  additionalFunds?: Array<{ amountCents: number }>;
}) {
  const courierCustody =
    record.settlementPending ??
    Boolean(
      record.fund ||
      record.receipt?.courierId ||
      record.supplements?.some((part) => part.courierId),
    );
  // Cashier refunds are drawer outflows, never a deduction from a courier's custody.
  const drawerRefundCents = courierCustody
    ? 0
    : Math.max(
        0,
        (record.refunds ?? [])
          .filter((part) => part.method === "cash")
          .reduce((sum, part) => sum + part.amountCents, 0) -
          (record.cashRefundAccountedCents ?? 0),
      );
  return Math.max(
    0,
    (record.fund?.amountCents ?? 0) +
      (record.additionalFunds ?? []).reduce(
        (sum, part) => sum + part.amountCents,
        0,
      ) +
      (record.receipt?.method === "cash" &&
      (record.receipt.courierId || !record.fund)
        ? record.receipt.amountCents + (record.receipt.tipCents ?? 0)
        : 0) +
      (record.supplements ?? [])
        .filter((part) => part.method === "cash")
        .reduce(
          (sum, part) => sum + part.amountCents + (part.tipCents ?? 0),
          0,
        ) -
      (record.cashAccountedCents ?? 0) -
      drawerRefundCents,
  );
}
export function totalFunds(record: {
  fund?: { amountCents: number };
  additionalFunds?: Array<{ amountCents: number }>;
}) {
  return (
    (record.fund?.amountCents ?? 0) +
    (record.additionalFunds ?? []).reduce((sum, f) => sum + f.amountCents, 0)
  );
}
export function settlementRequired(record: {
  fund?: { fact?: { at: number } };
  receipt?: { courierId?: string; fact?: { at: number } };
  supplements?: Array<{ courierId?: string; fact?: { at: number } }>;
  settledThroughAt?: number;
  settlementPending?: boolean;
}) {
  if (record.settlementPending !== undefined) return record.settlementPending;
  if (record.settledThroughAt !== undefined)
    return Boolean(
      (record.fund?.fact?.at ?? 0) > record.settledThroughAt ||
      [record.receipt, ...(record.supplements ?? [])].some(
        (r) => r?.courierId && (r.fact?.at ?? 0) > record.settledThroughAt!,
      ),
    );
  return Boolean(
    record.fund ||
    record.receipt?.courierId ||
    record.supplements?.some((r) => r.courierId),
  );
}

export function netReceived(
  record: {
    receipt?: { amountCents: number };
    supplements?: Array<{ amountCents: number }>;
    refunds?: Array<{ amountCents: number }>;
  } | null,
) {
  return (
    (record?.receipt?.amountCents ?? 0) +
    (record?.supplements ?? []).reduce((sum, r) => sum + r.amountCents, 0) -
    (record?.refunds ?? []).reduce((sum, r) => sum + r.amountCents, 0)
  );
}
