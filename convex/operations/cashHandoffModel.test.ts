import { describe, it, expect } from "vitest";
import { deliveryCashSummary } from "./cashHandoffModel";
describe("DEC528 troco separado de pagamento", () => {
  it("não reutiliza troco que já foi devolvido e acertado com o caixa", () => {
    const data = deliveryCashSummary(
      10000,
      { method: "cash", cashChange: "change", cashTenderCents: 12000 },
      { fund: { amountCents: 3000 }, fundAccountedCents: 3000 },
    );
    expect(data.fundCents).toBe(0);
    expect(data.changeCents).toBe(2000);
  });
  const preference = {
    method: "pix" as const,
    portions: [
      { method: "pix" as const, amountCents: 5000 },
      { method: "cash" as const, amountCents: 7000 },
    ],
    cashChange: "change" as const,
    cashTenderCents: 10000,
  };
  it("mantém recebido parcial 50, saldo 70 e troco 30", () => {
    const data = deliveryCashSummary(12000, preference, {
      receipt: { method: "pix", amountCents: 5000 },
      fund: { amountCents: 3000 },
    });
    expect(data).toMatchObject({
      receivedCents: 5000,
      balanceCents: 7000,
      cashCents: 7000,
      tenderCents: 10000,
      changeCents: 3000,
      fundCents: 3000,
      invalid: false,
    });
  });
  it.each(["pix", "credit", "debit"] as const)(
    "não pede troco em %s",
    (method) => {
      expect(
        deliveryCashSummary(
          12000,
          { method, cashChange: null, cashTenderCents: null },
          null,
        ),
      ).toMatchObject({ changeCents: 0, cashCents: 0, invalid: false });
    },
  );
  it("não presume troco em dinheiro sem instrução", () =>
    expect(
      deliveryCashSummary(
        12000,
        { method: "cash", cashChange: null, cashTenderCents: null },
        null,
      ).invalid,
    ).toBe(true));
  it("sem troco mantém zero; quitação retira cobrança futura", () => {
    expect(
      deliveryCashSummary(
        12000,
        { method: "cash", cashChange: "exact", cashTenderCents: null },
        null,
      ).changeCents,
    ).toBe(0);
    expect(
      deliveryCashSummary(12000, preference, {
        receipt: { method: "pix", amountCents: 5000 },
        supplements: [{ method: "cash", amountCents: 7000 }],
      }),
    ).toMatchObject({ balanceCents: 0, cashCents: 0, changeCents: 0 });
  });
});
