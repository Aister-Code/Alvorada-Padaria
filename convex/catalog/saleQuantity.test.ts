import { describe, expect, it } from "vitest";
import {
  addSaleQuantities,
  formatSaleQuantity,
  isValidSaleQuantity,
  saleTotalCents,
} from "./saleQuantity";

describe("DEC-301: peso em kg e centavos por linha", () => {
  it("valida gramas, preserva unidades inteiras e rejeita valores invalidos", () => {
    expect(isValidSaleQuantity(0.25, "kg")).toBe(true);
    expect(isValidSaleQuantity(0.001, "kg")).toBe(true);
    for (const value of [0, -1, NaN, Infinity, 0.0001, 0.2501])
      expect(isValidSaleQuantity(value, "kg")).toBe(false);
    expect(isValidSaleQuantity(0.25)).toBe(false);
    expect(isValidSaleQuantity(2)).toBe(true);
  });
  it("arredonda uma vez por linha e combina pesos em gramas", () => {
    expect(saleTotalCents(100, 0.25, "kg")).toBe(25);
    expect(saleTotalCents(1999, 0.333, "kg")).toBe(666);
    expect(saleTotalCents(100, 0.005, "kg")).toBe(1);
    expect(addSaleQuantities(0.1, 0.2, "kg")).toBe(0.3);
    expect(saleTotalCents(100, 3)).toBe(300);
    expect(formatSaleQuantity(0.25, "kg")).toBe("0,250 kg");
    expect(() => saleTotalCents(100, 0.25)).toThrow("bag_invalid_quantity");
    expect(() => saleTotalCents(Number.MAX_SAFE_INTEGER, 3)).toThrow(
      "bag_invalid_price",
    );
  });
});
