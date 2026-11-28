import { netReceived, totalFunds } from "./financeContracts";
import { paymentBreakdown, type PaymentPortion } from "./paymentPlan";

export type CashPreference = {
  method: PaymentPortion["method"];
  portions?: PaymentPortion[];
  cashChange: "exact" | "change" | null;
  cashTenderCents: number | null;
};
type MoneyRecord =
  | (NonNullable<Parameters<typeof netReceived>[0]> &
      Parameters<typeof totalFunds>[0] & {
        receipt?: PaymentPortion;
        supplements?: PaymentPortion[];
        refunds?: PaymentPortion[];
        fundAccountedCents?: number;
      })
  | null;

/** Custody is never customer revenue. Outstanding cash follows actual receipts. */
export function deliveryCashSummary(
  totalCents: number,
  preference: CashPreference | null,
  record: MoneyRecord,
) {
  const receivedCents = netReceived(record);
  const balanceCents = Math.max(0, totalCents - receivedCents);
  const paid = new Map(
    paymentBreakdown(record ?? {}).map((p) => [
      p.method,
      Math.max(0, p.amountCents),
    ]),
  );
  let availableBalance = balanceCents;
  const parts = (
    preference?.portions ??
    (preference ? [{ method: preference.method, amountCents: totalCents }] : [])
  )
    .map((part) => {
      const used = Math.min(part.amountCents, paid.get(part.method) ?? 0);
      paid.set(part.method, (paid.get(part.method) ?? 0) - used);
      const amountCents = Math.min(availableBalance, part.amountCents - used);
      availableBalance -= amountCents;
      return { method: part.method, amountCents };
    })
    .filter((p) => p.amountCents > 0);
  const cashCents = Math.min(
    balanceCents,
    parts
      .filter((p) => p.method === "cash")
      .reduce((s, p) => s + p.amountCents, 0),
  );
  const tenderCents =
    cashCents > 0 && preference?.cashChange === "change"
      ? preference.cashTenderCents
      : null;
  const invalid =
    cashCents > 0 &&
    (preference?.cashChange === null ||
      (preference?.cashChange === "change" &&
        (tenderCents === null ||
          !Number.isSafeInteger(tenderCents) ||
          tenderCents < cashCents)));
  const changeCents =
    tenderCents !== null && !invalid ? tenderCents - cashCents : 0;
  return {
    totalCents,
    receivedCents,
    balanceCents,
    parts,
    cashCents,
    tenderCents,
    changeCents,
    fundCents: Math.max(
      0,
      totalFunds(record ?? {}) - (record?.fundAccountedCents ?? 0),
    ),
    invalid,
  };
}
