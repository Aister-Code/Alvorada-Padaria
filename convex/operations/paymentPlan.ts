import { ConvexError, v, type Infer } from "convex/values";

export const paymentMethod = v.union(
  v.literal("cash"),
  v.literal("credit"),
  v.literal("debit"),
  v.literal("pix"),
);
export const paymentPortion = v.object({
  method: paymentMethod,
  amountCents: v.number(),
});
export type PaymentPortion = Infer<typeof paymentPortion>;
export const paymentPreference = v.object({
  method: paymentMethod,
  cashChange: v.union(v.literal("exact"), v.literal("change"), v.null()),
  cashTenderCents: v.union(v.number(), v.null()),
  portions: v.optional(v.array(paymentPortion)),
});
export function validatePaymentPreference(
  input: Infer<typeof paymentPreference>,
  totalCents: number,
) {
  const invalid = () => {
    throw new ConvexError("request_payment_invalid");
  };
  if (!Number.isSafeInteger(totalCents) || totalCents < 0) invalid();
  if (
    input.portions &&
    (input.portions.length < 2 ||
      input.portions.length > 10 ||
      input.portions.some(
        (p) => !Number.isSafeInteger(p.amountCents) || p.amountCents <= 0,
      ) ||
      input.portions.reduce((s, p) => s + p.amountCents, 0) !== totalCents ||
      input.portions[0].method !== input.method)
  )
    invalid();
  const cashCents = input.portions
    ? input.portions
        .filter((p) => p.method === "cash")
        .reduce((s, p) => s + p.amountCents, 0)
    : input.method === "cash"
      ? totalCents
      : 0;
  let changeCents: number | null = null;
  if (cashCents === 0 && input.method !== "cash") {
    if (input.cashChange !== null || input.cashTenderCents !== null) invalid();
  } else if (input.cashChange === "exact") {
    if (input.cashTenderCents !== null) invalid();
    changeCents = 0;
  } else if (input.cashChange === "change") {
    if (
      input.cashTenderCents === null ||
      !Number.isSafeInteger(input.cashTenderCents) ||
      input.cashTenderCents < cashCents
    )
      invalid();
    changeCents = input.cashTenderCents! - cashCents;
  } else invalid();
  return { ...input, changeCents };
}
type Receipts = {
  receipt?: PaymentPortion;
  supplements?: PaymentPortion[];
  refunds?: PaymentPortion[];
};
export function receivedParts(record: Receipts | null): PaymentPortion[] {
  return record?.receipt
    ? [record.receipt, ...(record.supplements ?? [])].map(
        ({ method, amountCents }) => ({ method, amountCents }),
      )
    : [];
}
export function remainingPaymentPlan(
  plan: PaymentPortion[] | undefined,
  record: Receipts | null,
) {
  const paid = new Map<string, number>();
  for (const part of receivedParts(record))
    paid.set(part.method, (paid.get(part.method) ?? 0) + part.amountCents);
  return plan
    ?.map((part) => {
      const used = Math.min(part.amountCents, paid.get(part.method) ?? 0);
      paid.set(part.method, (paid.get(part.method) ?? 0) - used);
      return { ...part, amountCents: part.amountCents - used };
    })
    .filter((part) => part.amountCents > 0);
}
export function paymentBreakdown(record: Receipts): PaymentPortion[] {
  const sums = new Map<PaymentPortion["method"], number>();
  for (const p of receivedParts(record))
    sums.set(p.method, (sums.get(p.method) ?? 0) + p.amountCents);
  for (const p of record.refunds ?? [])
    sums.set(p.method, (sums.get(p.method) ?? 0) - p.amountCents);
  return [...sums]
    .filter(([, amount]) => amount !== 0)
    .map(([method, amountCents]) => ({ method, amountCents }));
}
export function paymentSetMethod(
  parts: PaymentPortion[],
  fallback: PaymentPortion["method"],
): PaymentPortion["method"] | "mixed" {
  const unique = [...new Set(parts.map((p) => p.method))];
  return unique.length > 1 ? "mixed" : (unique[0] ?? fallback);
}
