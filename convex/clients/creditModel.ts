import { ConvexError } from "convex/values";
import type { CreditPlan } from "./creditContracts";
import { validMoney } from "./receivableModel";

export const defaultCreditPlans: CreditPlan[] = [
  {
    key: "15",
    offsets: [15],
    interestCents: 0,
    monthlyRateBps: 0,
    calculation: "none",
  },
  {
    key: "30",
    offsets: [30],
    interestCents: 0,
    monthlyRateBps: 0,
    calculation: "none",
  },
  {
    key: "2x",
    offsets: [30, 60],
    interestCents: 0,
    monthlyRateBps: 0,
    calculation: "none",
  },
];
export function creditPlanSignature(plan: CreditPlan) {
  return JSON.stringify([
    plan.key,
    plan.offsets,
    plan.interestCents,
    plan.monthlyRateBps ?? 0,
    plan.calculation ?? "none",
    plan.interestAccountId ?? null,
  ]);
}
export function validateCreditPlan(plan: CreditPlan) {
  if (
    plan.offsets.length !== (plan.key === "2x" ? 2 : 1) ||
    plan.offsets.some(
      (day, i) =>
        !Number.isSafeInteger(day) ||
        day < 1 ||
        day > 36500 ||
        (i > 0 && day <= plan.offsets[i - 1]),
    )
  )
    throw new ConvexError("credit_invalid_term");
  const rate = plan.monthlyRateBps ?? 0;
  if (
    !Number.isSafeInteger(rate) ||
    rate < 0 ||
    rate > 1_000_000 ||
    plan.interestCents !== 0 ||
    (rate > 0 && !["simple", "compound"].includes(plan.calculation ?? "")) ||
    (!rate && plan.calculation && plan.calculation !== "none")
  )
    throw new ConvexError("credit_invalid_rate");
  return plan;
}
/** Monthly rate, 30-day commercial month, rounded once on each installment. */
export function creditInstallments(
  principalCents: number,
  plan: CreditPlan,
  startAt?: number,
) {
  validMoney(principalCents);
  validateCreditPlan(plan);
  if (startAt !== undefined && (!Number.isFinite(startAt) || startAt <= 0))
    throw new ConvexError("credit_invalid_start");
  const parts = plan.offsets.length;
  const result = plan.offsets.map((days, i) => {
    const principal =
      Math.floor(principalCents / parts) + (i < principalCents % parts ? 1 : 0);
    const rate = plan.monthlyRateBps ?? 0;
    const interestCents = !rate
      ? 0
      : plan.calculation === "simple"
        ? Number(
            (BigInt(principal) * BigInt(rate) * BigInt(days) + 150000n) /
              300000n,
          )
        : Math.round(principal * (Math.pow(1 + rate / 10000, days / 30) - 1));
    validMoney(interestCents);
    return {
      number: i + 1,
      days,
      principalCents: principal,
      interestCents,
      totalCents: principal + interestCents,
      dueAt: startAt === undefined ? null : startAt + days * 86400000,
    };
  });
  validMoney(result.reduce((sum, p) => sum + p.totalCents, 0));
  return result;
}
export function remainingInstallments(
  parts: ReturnType<typeof creditInstallments>,
  receivedSinceGrantCents: number,
  explicit: Record<number, number> = {},
) {
  const explicitTotal = Object.values(explicit).reduce(
    (s, n) => s + validMoney(n),
    0,
  );
  let paid = validMoney(Math.max(0, receivedSinceGrantCents)) - explicitTotal;
  if (paid < 0 || parts.some((p) => (explicit[p.number] ?? 0) > p.totalCents))
    throw new ConvexError("credit_allocation_conflict");
  return parts.map((part) => {
    const fixed = explicit[part.number] ?? 0;
    const extra = Math.min(part.totalCents - fixed, paid);
    const appliedCents = fixed + extra;
    paid -= extra;
    return {
      ...part,
      appliedCents,
      remainingCents: part.totalCents - appliedCents,
    };
  });
}
