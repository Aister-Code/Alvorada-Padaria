import { describe, expect, it } from "vitest";
import type { Product } from "./ProductSheet";
import {
  operationalProductDisplayName,
  pizzaDisplayName,
  withPizzaKind,
} from "./catalogPizzaProducts";

describe("DEC455 — nome de apresentação, sem renomear o cadastro", () => {
  it("DEC462 respeita tipo cadastrado mesmo quando o nome ou ingredientes sugerem outro tipo", () => {
    const flavors = withPizzaKind([
      {
        _id: "californiana" as never,
        name: "Californiana",
        description: "Pêssego, abacaxi, figo e creme de leite",
        catalogPizzaKind: "doce",
      },
      {
        _id: "savory" as never,
        name: "Pizza com banana",
        catalogPizzaKind: "salgada",
      },
    ]);
    expect(flavors.map((flavor) => flavor.pizzaKind)).toEqual([
      "sweet",
      "savory",
    ]);
  });
  it("identifica a pizza pela identidade canônica e preserva o objeto", () => {
    const product = Object.freeze({
      _id: "pizza" as never,
      documentKey: "CATALOG-ALVORADA:PRODUCT:PIZ-S-001",
      name: "Tradicional",
      price: 50,
    } satisfies Product);
    expect(operationalProductDisplayName(product)).toBe("Pizza Tradicional");
    expect(product.name).toBe("Tradicional");
    expect(product.documentKey).toBe("CATALOG-ALVORADA:PRODUCT:PIZ-S-001");
    expect(product.price).toBe(50);
  });
  it.each(["Pizza Tradicional", "Pão pizza", "Pastel frito - Pizza"])(
    "não duplica Pizza em %s",
    (name) => expect(pizzaDisplayName(name, "general")).toBe(name),
  );
  it("mantém o sabor curto na categoria e não prefixa produtos comuns", () => {
    expect(pizzaDisplayName("Tradicional", "category")).toBe("Tradicional");
    expect(
      operationalProductDisplayName({
        _id: "bread" as never,
        name: "Tradicional",
        productType: "pao",
      }),
    ).toBe("Tradicional");
    expect(
      operationalProductDisplayName({
        _id: "new" as never,
        name: "Especial",
        productType: "pizza",
      }),
    ).toBe("Pizza Especial");
  });
});
