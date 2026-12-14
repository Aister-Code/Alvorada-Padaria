import { ConvexError } from "convex/values";

export type ReceivableBalance = {
  key: string;
  balanceCents: number;
  dueAt: number | null;
  openedAt: number;
};
export type ReceivableAllocation = { key: string; amountCents: number };
export function validMoney(value: number) {
  if (!Number.isSafeInteger(value) || value < 0 || value > 1_000_000_000)
    throw new ConvexError("receivable_invalid_amount");
  return value;
}
/** Unknown due dates sort after dated accounts, never become overdue. */
export function oldestAccounts<T extends ReceivableBalance>(accounts: T[]) {
  return [...accounts].sort(
    (a, b) =>
      (a.dueAt ?? Infinity) - (b.dueAt ?? Infinity) ||
      a.openedAt - b.openedAt ||
      a.key.localeCompare(b.key),
  );
}
/** A suggestion is explicit. Callers never re-run it over manual entries. */
export function suggestAllocations(
  accounts: ReceivableBalance[],
  amountCents: number,
): ReceivableAllocation[] {
  let remaining = validMoney(amountCents);
  return oldestAccounts(accounts)
    .map((account) => {
      const amountCents = Math.min(validMoney(account.balanceCents), remaining);
      remaining -= amountCents;
      return { key: account.key, amountCents };
    })
    .filter((row) => row.amountCents > 0);
}
export function allocationSummary(
  accounts: ReceivableBalance[],
  allocations: ReceivableAllocation[],
  receivedCents: number,
) {
  validMoney(receivedCents);
  if (
    new Set(accounts.map((a) => a.key)).size !== accounts.length ||
    new Set(allocations.map((a) => a.key)).size !== allocations.length
  )
    throw new ConvexError("receivable_duplicate");
  let distributedCents = 0;
  for (const row of allocations) {
    const account = accounts.find((a) => a.key === row.key);
    if (
      !account ||
      validMoney(row.amountCents) > validMoney(account.balanceCents)
    )
      throw new ConvexError("receivable_allocation_conflict");
    distributedCents += row.amountCents;
  }
  const totalBalanceCents = accounts.reduce(
    (sum, a) => sum + validMoney(a.balanceCents),
    0,
  );
  return {
    distributedCents,
    unallocatedCents: receivedCents - distributedCents,
    debtAfterCents: totalBalanceCents - distributedCents,
    valid: receivedCents > 0 && distributedCents === receivedCents,
  };
}
export function requireAllocation(
  accounts: ReceivableBalance[],
  allocations: ReceivableAllocation[],
  receivedCents: number,
  partialReason: string,
) {
  const result = allocationSummary(accounts, allocations, receivedCents);
  if (!result.valid) throw new ConvexError("receivable_distribution_required");
  if (
    result.debtAfterCents > 0 &&
    (partialReason.trim().length < 3 || partialReason.trim().length > 500)
  )
    throw new ConvexError("receivable_partial_reason_required");
  return result;
}

/** Item allocations are money facts; they never invent fractional unit quantities. */
export function validateItemAllocation(
  lines: Array<{ key: string; remainingCents: number }>,
  selected: ReceivableAllocation[],
  accountCents: number,
) {
  if (
    !selected.length ||
    new Set(selected.map((r) => r.key)).size !== selected.length
  )
    throw new ConvexError("receivable_item_invalid");
  let total = 0;
  for (const item of selected) {
    const line = lines.find((l) => l.key === item.key);
    if (
      !line ||
      item.amountCents <= 0 ||
      validMoney(item.amountCents) > line.remainingCents
    )
      throw new ConvexError("receivable_item_conflict");
    total += item.amountCents;
  }
  if (total !== validMoney(accountCents))
    throw new ConvexError("receivable_distribution_required");
}
