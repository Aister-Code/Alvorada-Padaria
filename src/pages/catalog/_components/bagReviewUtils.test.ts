import { describe, expect, it } from "vitest";
import { alvoradaProducts } from "../../../../convex/catalog/alvoradaCatalogData";
import type { Id } from "../../../../convex/_generated/dataModel";
import type { Product, PizzaCartSelection } from "./ProductSheet";
import { getBagComposition, getBagReviewSections } from "./bagReviewUtils";

const product = (name: string, description?: string): Product => ({
  _id: "product-test" as Id<"products">,
  name,
  description,
  price: 24,
});

describe("DEC-CATALOGO-196: conferência por metade", () => {
  const half1 = {
    label: "1ª metade · Calabresa",
    additions: ["Bacon (+ R$ 6,00)"],
    removals: ["Sem cebola"],
  };
  const half2 = {
    label: "2ª metade · Frango",
    additions: ["Catupiry x2 (+ R$ 10,00)"],
    removals: ["Sem tomate"],
  };
  const global = {
    label: "Pizza inteira",
    additions: ["Queijo extra (+ R$ 8,00)"],
    removals: [],
  };
  const item: Product = {
    ...product("Pizza M - Calabresa / Frango"),
    cartPizzaSelection: pizza,
    cartReview: { size: "Média", sections: [global, half2, half1] },
  };

  it("mantém as escolhas na metade correta e os adicionais globais ao final", () => {
    const original = JSON.stringify(item);
    expect(getBagReviewSections(item)).toEqual([
      { ...half1, description: flavors[0].description },
      { ...half2, description: flavors[1].description },
      global,
    ]);
    expect(JSON.stringify(item)).toBe(original);
  });

  it("mantém cada composição sem criar personalizações vazias", () => {
    expect(
      getBagReviewSections({ ...item, cartReview: { sections: [] } }),
    ).toEqual([
      {
        label: half1.label,
        description: flavors[0].description,
        additions: [],
        removals: [],
      },
      {
        label: half2.label,
        description: flavors[1].description,
        additions: [],
        removals: [],
      },
    ]);
  });

  it("não perde nem desloca as escolhas se faltar descrição ou snapshot do sabor", () => {
    const withoutDescriptions = {
      ...pizza,
      availableFlavors: flavors.map((flavor) => ({
        ...flavor,
        description: undefined,
      })),
    };
    const sections = getBagReviewSections({
      ...item,
      cartPizzaSelection: withoutDescriptions,
    });
    expect(sections).toEqual([
      { ...half1, description: undefined },
      { ...half2, description: undefined },
      global,
    ]);
    expect(
      getBagReviewSections({
        ...item,
        cartPizzaSelection: { ...pizza, availableFlavors: [] },
      }),
    ).toEqual(sections);
  });

  it("preserva a conferência de pizzas de um sabor e produtos comuns", () => {
    expect(
      getBagReviewSections({
        ...item,
        cartPizzaSelection: { ...pizza, mode: "single", flavor2Key: null },
      }),
    ).toBe(item.cartReview?.sections);
    expect(
      getBagReviewSections({ ...item, cartPizzaSelection: undefined }),
    ).toBe(item.cartReview?.sections);
  });
});

const flavors = [
  {
    _id: "flavor-1" as Id<"products">,
    documentKey: "pizza-1",
    name: "Pizza Calabresa",
    description: "Presunto, mucarela, calabresa, cebola e orégano.",
  },
  {
    _id: "flavor-2" as Id<"products">,
    documentKey: "pizza-2",
    name: "Pizza Frango",
    description: "Frango, mucarela e tomate.",
  },
];
const pizza: PizzaCartSelection = {
  mode: "double",
  selectedFlavorKind: "savory",
  selectedSize: "M",
  flavor1Key: "pizza-1",
  flavor2Key: "pizza-2",
  borderKey: "none",
  quantity: 1,
  observation: "",
  removedIngredients: { flavor1: [], flavor2: [] },
  selectedComplements: {},
  selectedPreviewComplements: {},
  availableFlavors: flavors,
};

describe("DEC-CATALOGO-192: composição na Sacola", () => {
  it("recupera a composição de lanche mesmo sem personalizações", () => {
    const lanche = product(
      "Alvorada Burguer",
      "Pão brioche, hambúrguer artesanal, cheddar, bacon, alface e tomate.",
    );
    expect(getBagComposition(lanche)).toEqual([
      { description: lanche.description },
    ]);
  });
  it("cobre as composições dos 24 lanches e das duas porções compostas da fonte", () => {
    const lanches = alvoradaProducts.filter(
      (item) => item.categoryCode === "LANCHES",
    );
    expect(lanches).toHaveLength(24);
    for (const item of lanches)
      expect(
        getBagComposition(product(item.name, item.shortDescription)),
      ).toHaveLength(1);
    for (const name of ["Porção Mista", "Batata Frita c/ Cheddar e Bacon"]) {
      const item = alvoradaProducts.find((entry) => entry.name === name)!;
      expect(item).toBeDefined();
      expect(
        getBagComposition(product(item.name, item.shortDescription)),
      ).toHaveLength(1);
    }
  });
  it("não inventa ingredientes nem mostra repetições e alternativas genéricas", () => {
    for (const item of [
      product("Coca-Cola", "Coca-Cola."),
      product("Caldo de Carne", "Caldo de carne."),
      product("Água Mineral", "ÁGUA MINERAL."),
      product("Suco de Acerola", "Natural. Água ou leite."),
      product("Suco de Laranja", "Natural."),
      product("Sem descrição"),
    ]) {
      expect(getBagComposition(item)).toEqual([]);
    }
  });
  it("recupera a composição dos 14 sabores da fonte sem depender de adicionais", () => {
    const pizzas = alvoradaProducts.filter(
      (item) => item.categoryCode === "PIZZAS",
    );
    expect(pizzas).toHaveLength(14);
    for (const item of pizzas) {
      const flavor = {
        _id: "pizza-source" as Id<"products">,
        name: item.name,
        documentKey: item.documentKey,
        description: item.shortDescription,
      };
      const selection = {
        ...pizza,
        mode: "single" as const,
        flavor1Key: item.documentKey,
        flavor2Key: null,
        availableFlavors: [flavor],
      };
      expect(
        getBagComposition({
          ...product(item.name),
          cartPizzaSelection: selection,
        }),
      ).toEqual([{ description: item.shortDescription }]);
    }
  });
  it("usa os sabores confirmados por metade sem tratar a descrição de personalizações como composição", () => {
    const item = {
      ...product(
        "Pizza M - Calabresa / Frango",
        "Retiradas: Sem cebola | Obs.: cortar",
      ),
      cartPizzaSelection: pizza,
    };
    expect(getBagComposition(item)).toEqual([
      { label: "1ª metade · Calabresa", description: flavors[0].description },
      { label: "2ª metade · Frango", description: flavors[1].description },
    ]);
    const changed = {
      ...item,
      cartPizzaSelection: {
        ...pizza,
        flavor1Key: "pizza-2",
        flavor2Key: "pizza-1",
      },
    };
    expect(getBagComposition(changed)[0].description).toBe(
      flavors[1].description,
    );
    expect(item.cartPizzaSelection.removedIngredients.flavor1).toEqual([]);
  });
  it("mantém a composição original separada das retiradas na pizza de um sabor", () => {
    const item = {
      ...product("Pizza M - Calabresa", "Retiradas: Sem cebola"),
      cartPizzaSelection: {
        ...pizza,
        mode: "single" as const,
        flavor2Key: null,
        removedIngredients: { flavor1: ["cebola"], flavor2: [] },
      },
    };
    expect(getBagComposition(item)).toEqual([
      { description: flavors[0].description },
    ]);
    expect(item.cartPizzaSelection.removedIngredients.flavor1).toEqual([
      "cebola",
    ]);
    const missing = {
      ...item,
      cartPizzaSelection: { ...item.cartPizzaSelection, availableFlavors: [] },
    };
    expect(getBagComposition(missing)).toEqual([]);
  });
});
