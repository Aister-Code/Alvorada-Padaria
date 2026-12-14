import { describe, it, expect } from "vitest";
import { selectedItemAmounts, type PayableLine } from "./dineInContracts";
const line: PayableLine = {
  key: "coffee",
  name: "Café",
  quantity: 3,
  totalCents: 1000,
  paidQuantity: 0,
};
describe("DEC525 quantidades e centavos", () => {
  it("distribui o último centavo sem duplicar nem perder valor", () => {
    let paid = 0,
      sum = 0;
    const amounts = [];
    for (let i = 0; i < 3; i++) {
      const [value] = selectedItemAmounts(
        [{ ...line, paidQuantity: paid }],
        [{ key: "coffee", quantity: 1 }],
      );
      amounts.push(value.amountCents);
      sum += value.amountCents;
      paid++;
    }
    expect(amounts).toEqual([333, 334, 333]);
    expect(sum).toBe(1000);
  });
  it("permite fração de kg e proíbe fração de unidade, repetição e excesso", () => {
    expect(
      selectedItemAmounts(
        [{ ...line, saleUnit: "kg", quantity: 1.2 }],
        [{ key: "coffee", quantity: 0.3 }],
      )[0].amountCents,
    ).toBe(250);
    for (const choices of [
      [{ key: "coffee", quantity: 0.5 }],
      [{ key: "coffee", quantity: 4 }],
      [
        { key: "coffee", quantity: 1 },
        { key: "coffee", quantity: 1 },
      ],
    ])
      expect(() => selectedItemAmounts([line], choices)).toThrow();
    expect(() =>
      selectedItemAmounts(
        [{ ...line, paidQuantity: 3 }],
        [{ key: "coffee", quantity: 1 }],
      ),
    ).toThrow();
  });
});
