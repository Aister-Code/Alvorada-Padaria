import { describe, expect, it } from "vitest";
import {
  addSoldItemQuantities,
  buildHighlightSelection,
  getCategoryHighlightMaximum,
  initialHighlights,
  type HighlightsConfig,
} from "./highlightsUtils";
import { initialMerchandising } from "./merchandisingUtils";

const product = (
  id: string,
  categoryId: string,
  featured = false,
  documentKey?: string,
) => ({ _id: id, categoryId, featured, documentKey });
const misto = product(
  "misto",
  "lanches",
  false,
  initialMerchandising.dayPriorityKeys[0],
);
const bauru = product(
  "bauru",
  "lanches",
  false,
  initialMerchandising.dayPriorityKeys[1],
);
const x = product(
  "x",
  "lanches",
  true,
  initialMerchandising.nightPriorityKeys[0],
);
const art = product(
  "art",
  "lanches",
  true,
  initialMerchandising.nightPriorityKeys[1],
);
const pizza = product(
  "pizza",
  "pizzas",
  true,
  initialMerchandising.nightPriorityKeys[2],
);
const chips = product(
  "chips",
  "porcoes",
  true,
  "CATALOG-ALVORADA:PRODUCT:POR-004",
);
const all = [misto, bauru, x, art, pizza, chips];
const limits = new Map([
  ["lanches", 2],
  ["pizzas", 2],
  ["porcoes", 1],
]);
const live: HighlightsConfig = {
  ...initialHighlights,
  mode: "live",
  startedAt: "2026-10-04T10:00:00.000Z",
};

describe("DEC-CATALOGO-212: bounded examples and truthful live tags", () => {
  it.each([
    [0, 0],
    [1, 1],
    [4, 1],
    [5, 2],
    [24, 2],
  ])("category with %i products allows %i", (count, maximum) => {
    expect(getCategoryHighlightMaximum(count)).toBe(maximum);
  });
  it("caps combined priorities and featured by category and preserves day/night examples", () => {
    expect(
      buildHighlightSelection(
        all,
        initialMerchandising,
        "day",
        initialHighlights,
        limits,
        new Map(),
      ).map((item) => item.productId),
    ).toEqual(["misto", "bauru", "pizza", "chips"]);
    expect(
      buildHighlightSelection(
        all,
        initialMerchandising,
        "night",
        initialHighlights,
        limits,
        new Map(),
      ).map((item) => item.productId),
    ).toEqual(["x", "art", "pizza", "chips"]);
    expect(all).toEqual([misto, bauru, x, art, pizza, chips]);
  });
  it("does not fill empty highlights with arbitrary catalog products", () => {
    expect(
      buildHighlightSelection(
        [product("other", "lanches")],
        initialMerchandising,
        "day",
        initialHighlights,
        limits,
        new Map(),
      ),
    ).toEqual([]);
  });
  it("keeps unsold examples without any historical tag in live mode", () => {
    const selected = buildHighlightSelection(
      all,
      initialMerchandising,
      "night",
      live,
      limits,
      new Map(),
    );
    expect(selected).toHaveLength(4);
    expect(selected.every((item) => item.tag === null)).toBe(true);
  });
  it("ranks by quantity only within category quota with stable ties and no unsold fillers", () => {
    const quantities = new Map([
      ["misto", 8],
      ["bauru", 8],
      ["x", 2],
      ["pizza", 20],
    ]);
    expect(
      buildHighlightSelection(
        all,
        initialMerchandising,
        "night",
        live,
        limits,
        quantities,
      ),
    ).toEqual([
      { productId: "pizza", tag: "maisPedido" },
      { productId: "misto", tag: "maisPedido" },
      { productId: "bauru", tag: "maisPedido" },
      { productId: "chips", tag: null },
    ]);
  });
  it("manual campaigns occupy slots without generating fake sales labels or duplicates", () => {
    const config: HighlightsConfig = {
      ...live,
      manualTags: [
        { productId: "x", tag: "promocao" },
        { productId: "pizza", tag: "novidade" },
      ],
    };
    const selected = buildHighlightSelection(
      all,
      initialMerchandising,
      "day",
      config,
      limits,
      new Map([
        ["misto", 9],
        ["x", 5],
      ]),
    );
    expect(selected).toEqual([
      { productId: "x", tag: "promocao" },
      { productId: "pizza", tag: "novidade" },
      { productId: "misto", tag: "maisPedido" },
      { productId: "chips", tag: null },
    ]);
  });
  it("zero quota removes examples and tags", () => {
    expect(
      buildHighlightSelection(
        all,
        initialMerchandising,
        "day",
        initialHighlights,
        new Map(),
        new Map(),
      ),
    ).toEqual([]);
  });
  it("counts quantities instead of lines and ignores canceled or invalid items", () => {
    const quantities = new Map<string, number>();
    for (const [quantidade, statusEntidade] of [
      [3, "ativo"],
      [2, "ativo"],
      [10, "cancelado"],
      [0, "ativo"],
      [-2, "ativo"],
      [NaN, "ativo"],
    ] as const) {
      addSoldItemQuantities(
        quantities,
        { produtoId: "x", quantidade, statusEntidade },
        new Map(),
      );
    }
    expect(quantities.get("x")).toBe(5);
  });
  it("shares two-flavor quantity equally and resolves documented second flavor without doubling", () => {
    const quantities = new Map<string, number>();
    addSoldItemQuantities(
      quantities,
      {
        produtoId: "pizza1",
        quantidade: 3,
        statusEntidade: "ativo",
        catalogSnapshot: {
          pizzaConfiguration: {
            firstFlavorProductId: "pizza1",
            firstFlavorDocumentKey: "p1",
            secondFlavorDocumentKey: "p2",
          },
        },
      },
      new Map([["p2", "pizza2"]]),
    );
    expect([...quantities]).toEqual([
      ["pizza1", 1.5],
      ["pizza2", 1.5],
    ]);
  });
});
