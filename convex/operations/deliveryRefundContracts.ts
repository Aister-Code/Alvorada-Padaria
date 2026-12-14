import { v, type Infer } from "convex/values";
import { basketFact } from "./basketContracts";

/** A measured cost against one original card receipt; never an assumed percentage. */
export const paymentFeeInput = v.object({
  sourceKey: v.string(),
  retainedCents: v.number(),
  reference: v.string(),
});
export const paymentFeeFact = v.object({
  ...paymentFeeInput.fields,
  grossCents: v.number(),
  fact: basketFact,
});
export type PaymentFeeInput = Infer<typeof paymentFeeInput>;
export type PaymentFeeFact = Infer<typeof paymentFeeFact>;

type Receipt = {
  method: string;
  amountCents: number;
  reference: string | null;
  fact: { at: number };
};
/** Stable identities survive later supplements and repeated refund attempts. */
export function originalCardPayments(record: {
  receipt?: Receipt;
  supplements?: Receipt[];
}) {
  return [
    ...(record.receipt
      ? [{ ...record.receipt, sourceKey: `receipt:${record.receipt.fact.at}` }]
      : []),
    ...(record.supplements ?? []).map((part, index) => ({
      ...part,
      sourceKey: `supplement:${index}:${part.fact.at}`,
    })),
  ].filter((part) => part.method === "credit" || part.method === "debit");
}
