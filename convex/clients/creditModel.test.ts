import { describe, expect, it } from "vitest";
import {
  creditInstallments,
  defaultCreditPlans,
  remainingInstallments,
  validateCreditPlan,
} from "./creditModel";
describe("customer credit terms", () => {
  it("starts with approved 15, 30 and 30/60 day terms without interest", () => {
    expect(defaultCreditPlans.map((p) => p.offsets)).toEqual([
      [15],
      [30],
      [30, 60],
    ]);
    expect(
      creditInstallments(10001, defaultCreditPlans[2]).map((p) => p.totalCents),
    ).toEqual([5001, 5000]);
    expect(
      creditInstallments(10001, defaultCreditPlans[2]).every(
        (p) => p.dueAt === null,
      ),
    ).toBe(true);
  });
  it("calculates a monthly rate by the actual configured term and disclosed method", () => {
    const simple = {
      ...defaultCreditPlans[2],
      monthlyRateBps: 200,
      calculation: "simple" as const,
    };
    expect(
      creditInstallments(10000, simple).map((p) => p.interestCents),
    ).toEqual([100, 200]);
    const compound = { ...simple, calculation: "compound" as const };
    expect(
      creditInstallments(10000, compound).map((p) => p.interestCents),
    ).toEqual([100, 202]);
  });
  it("begins due dates only from a factual delivery or consumption close", () => {
    const start = Date.UTC(2026, 10, 3, 14);
    expect(
      creditInstallments(10000, defaultCreditPlans[2], start).map(
        (p) => p.dueAt,
      ),
    ).toEqual([start + 30 * 86400000, start + 60 * 86400000]);
  });
  it("applies receipts oldest installment first without changing original due dates", () => {
    const parts = creditInstallments(
      10000,
      defaultCreditPlans[2],
      1790000000000,
    );
    const result = remainingInstallments(parts, 6000);
    expect(result.map((p) => p.remainingCents)).toEqual([0, 4000]);
    expect(result.map((p) => p.dueAt)).toEqual(parts.map((p) => p.dueAt));
  });
  it("rejects implicit interest, invalid dates, fractions and overflow", () => {
    expect(() =>
      validateCreditPlan({ ...defaultCreditPlans[2], offsets: [60, 30] }),
    ).toThrow();
    expect(() =>
      validateCreditPlan({
        ...defaultCreditPlans[0],
        monthlyRateBps: 200,
        calculation: undefined,
      }),
    ).toThrow();
    expect(() => creditInstallments(10.5, defaultCreditPlans[0])).toThrow();
    expect(() =>
      creditInstallments(1_000_000_000, {
        ...defaultCreditPlans[0],
        monthlyRateBps: 1_000_000,
        calculation: "compound",
      }),
    ).toThrow();
  });
  it("honors a manual payment of the second installment instead of reallocating it to the first", () => {
    const parts = creditInstallments(
      10000,
      defaultCreditPlans[2],
      1790000000000,
    );
    expect(
      remainingInstallments(parts, 2000, { 2: 2000 }).map(
        (p) => p.remainingCents,
      ),
    ).toEqual([5000, 3000]);
    expect(() => remainingInstallments(parts, 1000, { 2: 2000 })).toThrow();
  });
});
