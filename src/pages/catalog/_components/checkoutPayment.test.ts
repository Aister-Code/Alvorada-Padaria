import { describe, expect, it } from "vitest";
import type { CheckoutCustomerDraft } from "./CheckoutCustomerStep";
import {
  canContinueCheckoutCustomer,
  getCheckoutChange,
  getCheckoutPaymentIssue,
  getCheckoutTotals,
  parseCheckoutMoney,
  type CheckoutPaymentDraft,
} from "./checkoutPayment";

const customer: CheckoutCustomerDraft = {
  name: "Cliente",
  phone: "69999990000",
  fulfillment: "pickup",
  addresses: [],
  selectedAddressId: null,
  addressEditor: null,
};
const cash: CheckoutPaymentDraft = {
  method: "cash",
  cashChange: "change",
  cashAmount: "100,00",
};

describe("checkout monetary declarations", () => {
  it.each([
    ["100", 10000],
    ["50,5", 5050],
    ["50,50", 5050],
    ["50.50", 5050],
    ["1.000", 100000],
    ["1.234,56", 123456],
    [" 0,01 ", 1],
    ["0", 0],
  ])("parses %s as %i cents without float decimals", (value, cents) => {
    expect(parseCheckoutMoney(value)).toBe(cents);
  });
  it.each([
    "",
    " ",
    "-10",
    "1e3",
    "10,123",
    "10.1234",
    "R$ 50",
    "NaN",
    "Infinity",
    "1.00,50",
    "1,000.50",
    "999999999999999999999",
  ])("rejects invalid or unsafe cash declaration %s", (value) => {
    expect(parseCheckoutMoney(value)).toBeNull();
  });
  it("requires explicit payment and cash change choice and rejects insufficient cash", () => {
    expect(getCheckoutPaymentIssue({ ...cash, method: null }, 6300)).toBe(
      "method",
    );
    expect(getCheckoutPaymentIssue({ ...cash, cashChange: null }, 6300)).toBe(
      "change",
    );
    expect(
      getCheckoutPaymentIssue({ ...cash, cashAmount: "62,99" }, 6300),
    ).toBe("insufficient");
    expect(
      getCheckoutPaymentIssue({ ...cash, cashAmount: "63,00" }, 6300),
    ).toBeNull();
    expect(
      getCheckoutPaymentIssue(
        { ...cash, cashChange: "exact", cashAmount: "" },
        6300,
      ),
    ).toBeNull();
  });
  it("revalidates after amount changes and never carries cash change into card or Pix", () => {
    const draft = { ...cash, cashAmount: "20,00" };
    expect(getCheckoutPaymentIssue(draft, 1800)).toBeNull();
    expect(getCheckoutPaymentIssue(draft, 2700)).toBe("insufficient");
    for (const method of ["credit", "debit", "pix"] as const) {
      expect(getCheckoutPaymentIssue({ ...draft, method }, 2700)).toBeNull();
      expect(getCheckoutChange({ ...draft, method }, 1800)).toBeNull();
    }
  });
  it("keeps subtotal freight and forecast change separate without a fabricated total", () => {
    const delivery = getCheckoutTotals(6000, 300);
    expect(delivery).toEqual({
      subtotalCents: 6000,
      freightCents: 300,
      totalCents: 6300,
    });
    expect(getCheckoutChange(cash, delivery.totalCents)).toBe(3700);
    expect(getCheckoutTotals(6000, 0).totalCents).toBe(6000);
    expect(getCheckoutTotals(6000, null).totalCents).toBeNull();
    expect(getCheckoutChange(cash, null)).toBeNull();
    expect(getCheckoutChange({ ...cash, cashAmount: "50" }, 6300)).toBeNull();
  });
});

describe("checkout customer readiness", () => {
  it("requires contact and an explicit fulfillment without silently selecting delivery", () => {
    expect(canContinueCheckoutCustomer(null)).toBe(false);
    expect(canContinueCheckoutCustomer(customer)).toBe(true);
    expect(canContinueCheckoutCustomer({ ...customer, name: " " })).toBe(false);
    expect(canContinueCheckoutCustomer({ ...customer, phone: " " })).toBe(
      false,
    );
    expect(
      canContinueCheckoutCustomer({ ...customer, fulfillment: null }),
    ).toBe(false);
  });
  it("requires the selected saved address and blocks an unfinished edit only for delivery", () => {
    const delivery: CheckoutCustomerDraft = {
      ...customer,
      fulfillment: "delivery",
      addresses: [
        {
          id: "one",
          logradouro: "Linha 12",
          numero: "Sem número",
          bairro: "Localidade",
          complemento: "",
          referencia: "",
        },
      ],
      selectedAddressId: "one",
    };
    expect(canContinueCheckoutCustomer(delivery)).toBe(true);
    expect(
      canContinueCheckoutCustomer({
        ...delivery,
        selectedAddressId: "missing",
      }),
    ).toBe(false);
    expect(
      canContinueCheckoutCustomer({
        ...delivery,
        addressEditor: { id: "one", values: delivery.addresses[0] },
      }),
    ).toBe(false);
    expect(
      canContinueCheckoutCustomer({
        ...delivery,
        fulfillment: "pickup",
        selectedAddressId: null,
      }),
    ).toBe(true);
  });
});
