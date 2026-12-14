import { describe, expect, it } from "vitest";
import { buildDeliveryPayment, deliveryPreference } from "./orderDeliveryModel";

const preference = {
  method: "pix" as const,
  portions: [
    { method: "pix" as const, amountCents: 5000 },
    { method: "cash" as const, amountCents: 7000 },
  ],
  cashChange: "change" as const,
  cashTenderCents: 10000,
};
describe("DEC529: recebimentos e cobrança na entrega", () => {
  it("separa Pix recebido da cobrança restante em dinheiro com troco real", () => {
    expect(
      buildDeliveryPayment(12000, preference, {
        version: 3,
        receipt: { method: "pix", amountCents: 5000 },
      }),
    ).toMatchObject({
      receivedCents: 5000,
      balanceCents: 7000,
      status: "partial",
      received: [{ method: "pix", amountCents: 5000 }],
      remaining: [{ method: "cash", amountCents: 7000 }],
      tenderCents: 10000,
      changeCents: 3000,
      version: 3,
    });
  });
  it("agrupa recebimentos líquidos por forma e desconta devolução, sem alterar o registro", () => {
    const record = {
      receipt: { method: "pix" as const, amountCents: 2000 },
      supplements: [{ method: "pix" as const, amountCents: 3000 }],
      refunds: [{ method: "pix" as const, amountCents: 1000 }],
    };
    const before = JSON.stringify(record),
      result = buildDeliveryPayment(12000, preference, record);
    expect(result.received).toEqual([{ method: "pix", amountCents: 4000 }]);
    expect(result.balanceCents).toBe(8000);
    expect(result.remaining).toEqual([
      { method: "pix", amountCents: 1000 },
      { method: "cash", amountCents: 7000 },
    ]);
    expect(JSON.stringify(record)).toBe(before);
  });
  it("não declara recebido ao existir apenas uma preferência", () => {
    const result = buildDeliveryPayment(12000, preference, null);
    expect(result.status).toBe("pending");
    expect(result.received).toEqual([]);
    expect(result.balanceCents).toBe(12000);
  });
  it("quita sem manter cobrança ou troco futuro", () => {
    const result = buildDeliveryPayment(12000, preference, {
      receipt: { method: "pix", amountCents: 12000 },
    });
    expect(result.status).toBe("paid");
    expect(result.remaining).toEqual([]);
    expect(result.tenderCents).toBeNull();
    expect(result.changeCents).toBeNull();
  });
  it("não declara Pago quando há problema ou devolução pendente", () => {
    expect(
      buildDeliveryPayment(5000, null, {
        receipt: { method: "pix", amountCents: 5000 },
        issue: {},
      }).status,
    ).toBe("attention");
    expect(
      buildDeliveryPayment(4000, null, {
        receipt: { method: "pix", amountCents: 5000 },
      }).status,
    ).toBe("attention");
  });
  it("não inventa instrução de troco ou método ausente", () => {
    expect(
      buildDeliveryPayment(
        5000,
        { method: "cash", cashChange: null, cashTenderCents: null },
        null,
      ).changeCents,
    ).toBeNull();
    expect(deliveryPreference(undefined)).toBeNull();
    expect(
      deliveryPreference({
        method: "dinheiro",
        cashChange: null,
        cashTenderCents: null,
      })?.method,
    ).toBe("cash");
  });
});
