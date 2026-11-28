import { expect, it } from "vitest";
import { paymentCashVisit } from "./paymentCashVisit";
const order = { kind: "presencial" as const, pedidoId: "order" as never };
const receipt = { amountCents: 5000, method: "cash", fact: { at: 10 } };
it.each([
  ["pending", false, "check"],
  ["pending", true, "check"],
  ["settled", false, "completion"],
  ["settled", true, "finalized"],
  ["finalized", true, "finalized"],
])(
  "DEC516 resolves the existing queue for %s, completed=%s",
  (state, completed, view) => {
    const data = { record: { state, receipt }, completion: { completed } };
    expect(paymentCashVisit("matriz", order, data as never)).toEqual({
      unit: "matriz",
      order,
      view,
      receipt: { at: 10, amountCents: 5000, method: "cash" },
    });
    expect(data.record.state).toBe(state);
  },
);
it("DEC516 links the latest actual receipt without using the later order total", () => {
  const data = {
    record: {
      state: "pending",
      receipt,
      supplements: [{ amountCents: 2000, method: "pix", fact: { at: 20 } }],
    },
    completion: { completed: false },
  };
  expect(paymentCashVisit("filial-1", order, data as never)?.receipt).toEqual({
    at: 20,
    amountCents: 2000,
    method: "pix",
  });
});
it.each([
  null,
  {},
  { state: "pending", fund: { amountCents: 50 } },
  { state: "pending", receipt: { amountCents: 50 } },
  { state: "unknown", receipt },
])(
  "DEC516 does not invent a destination for incomplete record %j",
  (record) => {
    expect(
      paymentCashVisit("matriz", order, {
        record,
        completion: { completed: false },
      } as never),
    ).toBeNull();
  },
);
