import { describe, it, expect } from "vitest";
import {
  productionPrintParts,
  type ProductionPaperItem,
} from "./productionPrintModel";
const item = (
  key: string,
  station: ProductionPaperItem["station"],
  quantity = 1,
): ProductionPaperItem => ({
  key,
  station,
  quantity,
  name: key,
  saleUnit: "unidade",
  details: [
    { label: "Retiradas", text: "Sem cebola" },
    { label: "Adicionais", text: "Escolha registrada" },
    { label: "Observação", text: "Bem assado" },
  ],
});
describe("DEC527 production revisions", () => {
  it("orders only occupied canonical posts and preserves the full recipe", () => {
    const result = productionPrintParts([
      item("água", "separacao"),
      item("pizza", "pizzas"),
      item("misto", "tradicionais"),
    ]);
    expect(result.map((part) => part.station)).toEqual([
      "tradicionais",
      "pizzas",
      "separacao",
    ]);
    expect(result[1].items[0].details).toEqual(item("pizza", "pizzas").details);
    expect(result.every((part) => part.responsible === null)).toBe(true);
  });
  it("does not produce a second ticket for an unchanged recipe", () => {
    const items = [item("pizza", "pizzas")];
    expect(productionPrintParts(items, items)).toEqual([]);
  });
  it("prints only changes and stops removed instructions", () => {
    const before = [
      item("pizza", "pizzas"),
      item("misto", "tradicionais"),
      item("água", "separacao"),
    ];
    const parts = productionPrintParts(
      [item("pizza", "pizzas", 2), item("água", "separacao")],
      before,
    );
    expect(
      parts.map((part) => part.items.map((row) => [row.key, row.action])),
    ).toEqual([[["misto", "cancel"]], [["pizza", "replace"]]]);
  });
  it("cancels at the old post when an item changes station", () => {
    const parts = productionPrintParts(
      [item("item", "artesanais")],
      [item("item", "tradicionais")],
    );
    expect(parts.map((part) => part.items[0].action)).toEqual([
      "cancel",
      "replace",
    ]);
  });
});
