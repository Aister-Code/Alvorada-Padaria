import { describe, expect, it } from "vitest";
import {
  getDeliveryFeeCents,
  getRuralCustomerCondition,
  isRuralDeliveryAddress,
} from "./deliveryFeeUtils";

describe("approved customer delivery condition", () => {
  it.each([
    "Linha 12",
    " linha 3 ",
    "Chácara São José",
    "CHACARA Dois",
    "Lote 14",
    "BR-364, km 5",
    "BR364",
    "Rodovia RO 010",
    "RO010",
    "RO-135",
  ])("identifies the rural designation %s", (logradouro) => {
    expect(isRuralDeliveryAddress(logradouro)).toBe(true);
  });

  it.each([
    "Rua Eça de Queiroz",
    "Avenida Brasil",
    "Rua Roberto",
    "Loteamento Centro",
    "Rua das Flores",
    "Avenida Rosa",
    "",
  ])("does not charge rural freight for a substring in %s", (logradouro) => {
    expect(isRuralDeliveryAddress(logradouro)).toBe(false);
  });

  it("applies to the whole customer and survives a later urban text edit", () => {
    const addresses = [{ logradouro: "Rua Um" }, { logradouro: "Linha 12" }];
    const ruralCustomer = getRuralCustomerCondition(false, addresses);
    expect(ruralCustomer).toBe(true);
    expect(
      getRuralCustomerCondition(ruralCustomer, [{ logradouro: "Rua Dois" }]),
    ).toBe(true);
    expect(getRuralCustomerCondition(false, [{ logradouro: "Rua Um" }])).toBe(
      false,
    );
  });

  it("quotes 3 or 5 reais only with a saved address and keeps pickup free", () => {
    for (const ruralCustomer of [false, true]) {
      expect(
        getDeliveryFeeCents({
          fulfillment: "delivery",
          ruralCustomer,
          hasAddress: true,
        }),
      ).toBe(ruralCustomer ? 500 : 300);
      expect(
        getDeliveryFeeCents({
          fulfillment: "delivery",
          ruralCustomer,
          hasAddress: false,
        }),
      ).toBeNull();
      expect(
        getDeliveryFeeCents({
          fulfillment: "pickup",
          ruralCustomer,
          hasAddress: true,
        }),
      ).toBe(0);
    }
    expect(
      getDeliveryFeeCents({
        fulfillment: null,
        ruralCustomer: false,
        hasAddress: true,
      }),
    ).toBeNull();
  });
  it("manager choice overrides accumulated rural detection in both directions", () => {
    expect(
      getRuralCustomerCondition(true, [{ logradouro: "Linha 12" }], false),
    ).toBe(false);
    expect(
      getRuralCustomerCondition(false, [{ logradouro: "Rua Um" }], true),
    ).toBe(true);
  });
});
