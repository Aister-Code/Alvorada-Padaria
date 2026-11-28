import { describe, expect, it } from "vitest";
import {
  remainingPaymentPlan,
  paymentBreakdown,
  validatePaymentPreference,
} from "./paymentPlan";
describe("DEC356 pagamentos por partes", () => {
  it("troco considera apenas a parcela em dinheiro", () => {
    expect(
      validatePaymentPreference(
        {
          method: "cash",
          cashChange: "change",
          cashTenderCents: 5000,
          portions: [
            { method: "cash", amountCents: 2000 },
            { method: "credit", amountCents: 3300 },
          ],
        },
        5300,
      ).changeCents,
    ).toBe(3000);
  });
  it.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    "recusa valor inválido %s",
    (amountCents) => {
      expect(() =>
        validatePaymentPreference(
          {
            method: "pix",
            cashChange: null,
            cashTenderCents: null,
            portions: [
              { method: "pix", amountCents },
              { method: "credit", amountCents: 3300 },
            ],
          },
          5300,
        ),
      ).toThrow();
    },
  );
  it("recusa soma diferente, troco sem dinheiro e método principal divergente", () => {
    const valid = {
      method: "pix" as const,
      cashChange: null,
      cashTenderCents: null,
      portions: [
        { method: "pix" as const, amountCents: 2000 },
        { method: "credit" as const, amountCents: 3300 },
      ],
    };
    expect(() => validatePaymentPreference(valid, 5301)).toThrow();
    expect(() =>
      validatePaymentPreference({ ...valid, cashChange: "exact" }, 5300),
    ).toThrow();
    expect(() =>
      validatePaymentPreference({ ...valid, method: "debit" }, 5300),
    ).toThrow();
  });
  it("preserva cada meio e devolução no saldo", () => {
    expect(
      paymentBreakdown({
        receipt: { method: "pix", amountCents: 2000 },
        supplements: [{ method: "credit", amountCents: 3300 }],
        refunds: [{ method: "credit", amountCents: 1000 }],
      }),
    ).toEqual([
      { method: "pix", amountCents: 2000 },
      { method: "credit", amountCents: 2300 },
    ]);
  });
});

it("parcelas no mesmo meio abatem recebimento uma única vez", () => {
  expect(
    remainingPaymentPlan(
      [
        { method: "credit", amountCents: 2000 },
        { method: "credit", amountCents: 3300 },
      ],
      { receipt: { method: "credit", amountCents: 2000 } },
    ),
  ).toEqual([{ method: "credit", amountCents: 3300 }]);
});
