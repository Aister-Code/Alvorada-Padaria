import { describe, expect, it } from "vitest";
import { saleTotalCents } from "@/convex/catalog/saleQuantity";
import {
  formatControlQuantity,
  formatItemCount,
  formatItemQuantity,
  formatQuantityInput,
} from "./catalogQuantityPresentation";

describe("DEC-CATALOGO-457 — quantidade para leitura", () => {
  it.each([
    [0, "0"],
    [1, "01"],
    [9, "09"],
    [10, "10"],
    [15, "15"],
    [100, "100"],
  ])("formata %s sem truncar a quantidade", (quantity, expected) => {
    expect(formatControlQuantity(quantity)).toBe(expected);
    expect(formatItemQuantity(quantity)).toBe(`${expected} un.`);
  });

  it("distingue quantidade de produto e contagem de itens", () => {
    expect(formatItemCount(1)).toBe("01 item");
    expect(formatItemCount(9)).toBe("09 itens");
    expect(formatItemCount(10)).toBe("10 itens");
    expect(formatItemCount(0)).toBe("0 itens");
  });

  it("preserva pesos, edição e valores numéricos", () => {
    const quantity = 0.25;
    expect(formatItemQuantity(quantity, "kg")).toBe("0,250 kg");
    expect(formatItemQuantity(1, "kg")).toBe("1,000 kg");
    expect(formatItemQuantity(quantity)).toBe("0.25");
    expect(formatQuantityInput("0,250", "kg")).toBe("0,250");
    expect(formatQuantityInput("1")).toBe("01");
    expect(saleTotalCents(1200, quantity, "kg")).toBe(300);
    expect(saleTotalCents(6000, 9)).toBe(54000);
    expect(quantity).toBe(0.25);
  });
});
