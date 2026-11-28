import { describe, expect, it } from "vitest";
import {
  inReceivablePeriod,
  periodBounds,
  receivableTotals,
} from "./receivableReportModel";
describe("DEC545 receivable report periods", () => {
  it("includes complete local days, distinguishes purchase and due and preserves unknown due only without date bounds", () => {
    const a = {
      purchasedAt: Date.parse("2026-11-04T23:59:59-04:00"),
      dueAt: null,
    };
    expect(
      inReceivablePeriod(a, {
        basis: "purchase",
        from: "2026-11-04",
        through: "2026-11-04",
      }),
    ).toBe(true);
    expect(inReceivablePeriod(a, { basis: "due", from: "2026-11-04" })).toBe(
      false,
    );
    expect(inReceivablePeriod(a, { basis: "due" })).toBe(true);
    expect(
      inReceivablePeriod(
        { ...a, purchasedAt: Date.parse("2026-11-05T00:00:00-04:00") },
        { basis: "purchase", through: "2026-11-04" },
      ),
    ).toBe(false);
  });
  it("rejects invalid dates and reversed ranges instead of querying a different period", () => {
    for (const from of ["2026-02-30", "04/11/2026", "2026-13-01"])
      expect(() => periodBounds({ basis: "due", from })).toThrow();
    expect(() =>
      periodBounds({ basis: "due", from: "2026-11-05", through: "2026-11-04" }),
    ).toThrow();
  });
  it("sums installment amounts once and never treats an unknown due date as overdue", () => {
    expect(
      receivableTotals(
        [
          {
            amountCents: 5000,
            appliedCents: 1000,
            balanceCents: 4000,
            dueAt: 1,
          },
          {
            amountCents: 5000,
            appliedCents: 0,
            balanceCents: 5000,
            dueAt: null,
          },
        ],
        100,
      ),
    ).toEqual({
      amountCents: 10000,
      appliedCents: 1000,
      balanceCents: 9000,
      overdueCents: 4000,
    });
  });
});
