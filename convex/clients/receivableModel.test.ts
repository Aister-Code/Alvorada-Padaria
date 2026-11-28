import { describe, expect, it } from "vitest";
import {
  allocationSummary,
  oldestAccounts,
  requireAllocation,
  suggestAllocations,
  validateItemAllocation,
} from "./receivableModel";
const accounts = [
  { key: "new", balanceCents: 3500, dueAt: 20, openedAt: 2 },
  { key: "old", balanceCents: 4000, dueAt: 10, openedAt: 1 },
  { key: "unknown", balanceCents: 900, dueAt: null, openedAt: 0 },
];
describe("customer receipt allocation", () => {
  it("suggests older due balances first, then unknown dates", () => {
    expect(oldestAccounts(accounts).map((a) => a.key)).toEqual([
      "old",
      "new",
      "unknown",
    ]);
    expect(suggestAllocations(accounts, 6000)).toEqual([
      { key: "old", amountCents: 4000 },
      { key: "new", amountCents: 2000 },
    ]);
  });
  it("preserves arbitrary manual choices and distinguishes both remainders", () => {
    const manual = [
      { key: "new", amountCents: 2500 },
      { key: "old", amountCents: 2000 },
    ];
    expect(allocationSummary(accounts, manual, 6000)).toEqual({
      distributedCents: 4500,
      unallocatedCents: 1500,
      debtAfterCents: 3900,
      valid: false,
    });
    expect(manual).toEqual([
      { key: "new", amountCents: 2500 },
      { key: "old", amountCents: 2000 },
    ]);
  });
  it("requires full allocation and a partial-payment agreement", () => {
    expect(() =>
      requireAllocation(
        accounts,
        [{ key: "old", amountCents: 4000 }],
        6000,
        "Pagará depois",
      ),
    ).toThrow();
    expect(() =>
      requireAllocation(accounts, suggestAllocations(accounts, 6000), 6000, ""),
    ).toThrow();
    expect(
      requireAllocation(
        accounts,
        suggestAllocations(accounts, 6000),
        6000,
        "Restante na sexta",
      ).debtAfterCents,
    ).toBe(2400);
  });
  it("rejects negative, fractional, duplicate, unknown and over-limit allocations", () => {
    for (const rows of [
      [{ key: "old", amountCents: -1 }],
      [{ key: "old", amountCents: 0.5 }],
      [{ key: "old", amountCents: 5000 }],
      [{ key: "missing", amountCents: 1 }],
      [
        { key: "old", amountCents: 1 },
        { key: "old", amountCents: 1 },
      ],
    ])
      expect(() => allocationSummary(accounts, rows, 1)).toThrow();
  });
  it("permits item money partials without claiming the item is fully paid", () => {
    expect(() =>
      validateItemAllocation(
        [{ key: "cake", remainingCents: 500 }],
        [{ key: "cake", amountCents: 300 }],
        300,
      ),
    ).not.toThrow();
    expect(() =>
      validateItemAllocation(
        [{ key: "cake", remainingCents: 500 }],
        [{ key: "cake", amountCents: 600 }],
        600,
      ),
    ).toThrow();
    expect(() =>
      validateItemAllocation(
        [{ key: "cake", remainingCents: 500 }],
        [{ key: "cake", amountCents: 300 }],
        400,
      ),
    ).toThrow();
  });
});
