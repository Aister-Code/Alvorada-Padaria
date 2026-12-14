import { describe, expect, it } from "vitest";
import { alvoradaProducts } from "../../../../convex/catalog/alvoradaCatalogData";
import { getProductEditTitle } from "./productEditTitle";

const categoryTitles: Record<string, string> = {
  LANCHES: "Editar lanche",
  PIZZAS: "Editar pizza",
  CALDOS: "Editar caldo",
  PORCOES: "Editar porção",
  BEBIDAS: "Editar bebida",
};

describe("product edit title", () => {
  it.each(alvoradaProducts)(
    "identifies $name ($documentalId) by its documentary category",
    (product) => {
      expect(getProductEditTitle(product)).toBe(
        categoryTitles[product.categoryCode] ?? "Editar produto",
      );
    },
  );

  it("distinguishes products with the same name without guessing from their name", () => {
    const pizza = {
      name: "Calabresa",
      documentKey: "CATALOG-ALVORADA:PRODUCT:PIZ-S-004",
    };
    const portion = {
      name: "Calabresa",
      documentKey: "CATALOG-ALVORADA:PRODUCT:POR-002",
    };
    expect(getProductEditTitle(pizza)).toBe("Editar pizza");
    expect(getProductEditTitle(portion)).toBe("Editar porção");
    expect(getProductEditTitle({ ...pizza, documentKey: undefined })).toBe(
      "Editar produto",
    );
  });

  it.each([
    { productType: "Lanche" },
    { catalogProductType: "Lanches" },
    { productKind: " lanche " },
  ])(
    "uses explicit type before the legacy documentary classification: %j",
    (identity) => {
      expect(
        getProductEditTitle({
          ...identity,
          documentKey: "CATALOG-ALVORADA:PRODUCT:POR-001",
        }),
      ).toBe("Editar lanche");
    },
  );

  it.each([
    ["pizza_dois_sabores", "Editar pizza"],
    ["pizza-um-sabor", "Editar pizza"],
    ["Pizzaria", "Editar pizza"],
    ["Caldo", "Editar caldo"],
    ["Porções", "Editar porção"],
    ["Bebida", "Editar bebida"],
  ])("uses the explicit type %s", (productType, title) => {
    expect(getProductEditTitle({ productType })).toBe(title);
  });

  it("preserves pizza configuration recognition and keeps unknown identities generic", () => {
    expect(getProductEditTitle({}, true)).toBe("Editar pizza");
    expect(getProductEditTitle({ documentKey: "OTHER:PRODUCT:LAN-001" })).toBe(
      "Editar produto",
    );
    expect(getProductEditTitle({ productType: "Desconhecido" })).toBe(
      "Editar produto",
    );
    expect(
      getProductEditTitle({
        documentKey: "CATALOG-ALVORADA:PRODUCT:LAN-invalido",
      }),
    ).toBe("Editar produto");
  });
});
