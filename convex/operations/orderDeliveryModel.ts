import { v, type Infer } from "convex/values";
import { deliveryCashSummary, type CashPreference } from "./cashHandoffModel";
import { paymentBreakdown, paymentPortion } from "./paymentPlan";

export const orderDeliveryPayment = v.object({
  totalCents: v.number(),
  receivedCents: v.number(),
  balanceCents: v.number(),
  received: v.array(paymentPortion),
  remaining: v.array(paymentPortion),
  status: v.union(
    v.literal("pending"),
    v.literal("partial"),
    v.literal("paid"),
    v.literal("attention"),
  ),
  tenderCents: v.union(v.number(), v.null()),
  changeCents: v.union(v.number(), v.null()),
  exactCash: v.boolean(),
  version: v.optional(v.number()),
});
export type OrderDeliveryPayment = Infer<typeof orderDeliveryPayment>;
type Record = Parameters<typeof deliveryCashSummary>[2] & {
  version?: number;
  issue?: unknown;
};

/** Read-only summary: actual net receipts and future collection are distinct facts. */
export function buildDeliveryPayment(
  totalCents: number,
  preference: CashPreference | null,
  record: Record | null,
): OrderDeliveryPayment {
  const cash = deliveryCashSummary(totalCents, preference, record);
  const balanceCents = totalCents - cash.receivedCents;
  return {
    totalCents,
    receivedCents: cash.receivedCents,
    balanceCents,
    received: paymentBreakdown(record ?? {}).filter((p) => p.amountCents > 0),
    remaining: cash.parts,
    status:
      record?.issue || balanceCents < 0
        ? "attention"
        : cash.receivedCents > 0
          ? balanceCents === 0
            ? "paid"
            : "partial"
          : "pending",
    tenderCents: cash.invalid ? null : cash.tenderCents,
    changeCents: cash.cashCents > 0 && !cash.invalid ? cash.changeCents : null,
    exactCash: cash.cashCents > 0 && preference?.cashChange === "exact",
    ...(record?.version !== undefined ? { version: record.version } : {}),
  };
}

export function deliveryPreference(payment?: {
  method: string;
  portions?: CashPreference["portions"];
  cashChange: CashPreference["cashChange"];
  cashTenderCents: number | null;
}): CashPreference | null {
  if (!payment) return null;
  const aliases: { [key: string]: CashPreference["method"] | undefined } = {
    dinheiro: "cash",
    cartao_credito: "credit",
    cartao_debito: "debit",
    cash: "cash",
    credit: "credit",
    debit: "debit",
    pix: "pix",
  };
  const method = aliases[payment.method] ?? payment.portions?.[0]?.method;
  return method ? { ...payment, method } : null;
}
