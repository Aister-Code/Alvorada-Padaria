import { ConvexError } from "convex/values";

export type ReceivablePeriod = {
  basis: "purchase" | "due";
  from?: string;
  through?: string;
};
function localDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw new ConvexError("receivable_invalid_period");
  const at = Date.parse(value + "T00:00:00-04:00");
  if (
    !Number.isFinite(at) ||
    new Date(at - 4 * 3600000).toISOString().slice(0, 10) !== value
  )
    throw new ConvexError("receivable_invalid_period");
  return at;
}
export function periodBounds(period: ReceivablePeriod) {
  const start = period.from ? localDay(period.from) : null;
  const end = period.through ? localDay(period.through) + 86400000 : null;
  if (start !== null && end !== null && start >= end)
    throw new ConvexError("receivable_invalid_period");
  return { start, end };
}
export function inReceivablePeriod(
  account: { purchasedAt: number | null; dueAt: number | null },
  period: ReceivablePeriod,
) {
  const { start, end } = periodBounds(period);
  if (start === null && end === null) return true;
  const at = period.basis === "purchase" ? account.purchasedAt : account.dueAt;
  return (
    at !== null && (start === null || at >= start) && (end === null || at < end)
  );
}
export function receivableTotals(
  accounts: readonly {
    amountCents: number;
    appliedCents: number;
    balanceCents: number;
    dueAt: number | null;
  }[],
  now: number,
) {
  return accounts.reduce(
    (sum, a) => ({
      amountCents: sum.amountCents + a.amountCents,
      appliedCents: sum.appliedCents + a.appliedCents,
      balanceCents: sum.balanceCents + a.balanceCents,
      overdueCents:
        sum.overdueCents +
        (a.dueAt !== null && a.dueAt < now ? a.balanceCents : 0),
    }),
    { amountCents: 0, appliedCents: 0, balanceCents: 0, overdueCents: 0 },
  );
}
