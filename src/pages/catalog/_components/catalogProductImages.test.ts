import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { alvoradaProducts } from "../../../../convex/catalog/alvoradaCatalogData";
import {
  approvedBeverageImages,
  approvedCaldoImages,
  approvedCervejaImages,
  approvedLancheImages,
  approvedPizzaImages,
  approvedPortionImages,
  approvedSucoImages,
  withApprovedCatalogImages,
} from "./catalogProductImages";

describe("approved catalog images", () => {
  it.each([
    {
      category: "PORCOES",
      subcategory: undefined,
      images: approvedPortionImages,
      count: 4,
    },
    {
      category: "CALDOS",
      subcategory: undefined,
      images: approvedCaldoImages,
      count: 2,
    },
    {
      category: "BEBIDAS",
      subcategory: "Sucos",
      images: approvedSucoImages,
      count: 8,
    },
    {
      category: "BEBIDAS",
      subcategory: "Refrigerantes",
      images: Object.fromEntries(
        Object.entries(approvedBeverageImages).filter(([key]) =>
          /:BEB-00[123]$/.test(key),
        ),
      ),
      count: 3,
    },
    {
      category: "BEBIDAS",
      subcategory: "Água Mineral",
      images: {
        "CATALOG-ALVORADA:PRODUCT:BEB-004":
          approvedBeverageImages["CATALOG-ALVORADA:PRODUCT:BEB-004"],
      },
      count: 1,
    },
    {
      category: "BEBIDAS",
      subcategory: "Cervejas",
      images: approvedCervejaImages,
      count: 3,
    },
  ])(
    "covers $category with distinct project JPEGs and correct product bindings",
    ({ category, subcategory, images, count }) => {
      const portions = alvoradaProducts.filter(
        (product) =>
          product.categoryCode === category &&
          (!subcategory || product.subcategory === subcategory),
      );
      expect(portions).toHaveLength(count);
      expect(Object.keys(images).sort()).toEqual(
        portions.map((product) => product.documentKey).sort(),
      );
      expect(new Set(Object.values(images)).size).toBe(count);
      const mapped = withApprovedCatalogImages(portions)!;
      for (const [index, portion] of portions.entries()) {
        const url = images[portion.documentKey];
        const file = resolve("public", url.slice(1));
        expect(existsSync(file), portion.name).toBe(true);
        expect(readFileSync(file).subarray(0, 2).toString("hex")).toBe("ffd8");
        expect(mapped[index]).toEqual({ ...portion, imageUrl: url });
      }
    },
  );

  it("covers all 24 lanches with distinct project JPEGs", () => {
    const lanches = alvoradaProducts.filter(
      (product) => product.categoryCode === "LANCHES",
    );
    expect(lanches).toHaveLength(24);
    expect(Object.keys(approvedLancheImages).sort()).toEqual(
      lanches.map((product) => product.documentKey).sort(),
    );
    expect(new Set(Object.values(approvedLancheImages)).size).toBe(24);
    for (const lanche of lanches) {
      const file = resolve(
        "public",
        approvedLancheImages[lanche.documentKey].slice(1),
      );
      expect(existsSync(file), lanche.name).toBe(true);
      expect(readFileSync(file).subarray(0, 2).toString("hex")).toBe("ffd8");
    }
  });

  it("provides a project photo for every canonical catalog product", () => {
    const mapped = withApprovedCatalogImages<
      (typeof alvoradaProducts)[number] & { imageUrl?: string }
    >(alvoradaProducts)!;
    expect(mapped).toHaveLength(59);
    for (const product of mapped) {
      expect(product.imageUrl, product.name).toMatch(/^\/catalog\//);
      expect(
        existsSync(resolve("public", product.imageUrl!.slice(1))),
        product.name,
      ).toBe(true);
    }
  });

  it("replaces only the two verified provisional photos and keeps configured photos", () => {
    const misto = {
      documentKey: "CATALOG-ALVORADA:PRODUCT:LAN-001",
      imageUrl:
        "https://images.unsplash.com/photo-1619708976768-50451a0b3c86?w=400&q=80",
    };
    const bacon = {
      documentKey: "CATALOG-ALVORADA:PRODUCT:LAN-011",
      imageUrl:
        "https://images.unsplash.com/photo-1514904298838-b62571b3257d?w=400&q=80",
    };
    const custom = {
      ...bacon,
      imageUrl: "https://example.com/foto-do-gerente.jpg",
    };
    const result = withApprovedCatalogImages([misto, bacon, custom])!;
    expect(result[0].imageUrl).toBe(approvedLancheImages[misto.documentKey]);
    expect(result[1].imageUrl).toBe(approvedLancheImages[bacon.documentKey]);
    expect(result[2]).toBe(custom);
    expect(misto.imageUrl).toContain("images.unsplash.com");
  });

  it("covers every real pizza with a distinct project JPEG", () => {
    const pizzas = alvoradaProducts.filter(
      (product) => product.categoryCode === "PIZZAS",
    );
    expect(pizzas).toHaveLength(14);
    expect(Object.keys(approvedPizzaImages).sort()).toEqual(
      pizzas.map((p) => p.documentKey).sort(),
    );
    expect(new Set(Object.values(approvedPizzaImages)).size).toBe(14);
    for (const pizza of pizzas) {
      const file = resolve(
        "public",
        approvedPizzaImages[pizza.documentKey].slice(1),
      );
      expect(existsSync(file), pizza.name).toBe(true);
      expect(readFileSync(file).subarray(0, 2).toString("hex")).toBe("ffd8");
    }
  });

  it("binds by documentKey despite a renamed title and preserves product data", () => {
    const product = {
      documentKey: "CATALOG-ALVORADA:PRODUCT:PIZ-S-004",
      name: "Novo nome do gerente",
      basePrice: 42,
      options: [{ label: "Grande", price: 60 }],
    };
    const result = withApprovedCatalogImages([product])![0];
    expect(result).toEqual({
      ...product,
      imageUrl: "/catalog/pizzas/calabresa-v1.jpg",
    });
    expect(result.options).toBe(product.options);
    expect(product).not.toHaveProperty("imageUrl");
  });

  it("preserves configured photos, unrelated products and the loading state", () => {
    const custom = {
      documentKey: "CATALOG-ALVORADA:PRODUCT:PIZ-S-004",
      imageUrl: "https://example.com/foto-do-gerente.jpg",
    };
    const unrelated = {
      documentKey: "CATALOG-ALVORADA:PRODUCT:UNKNOWN-001",
      name: "Calabresa",
    };
    const legacy = { documentKey: undefined, name: "Calabresa" };
    const result = withApprovedCatalogImages([custom, unrelated, legacy]);
    expect(result![0]).toBe(custom);
    expect(result![1]).toBe(unrelated);
    expect(result![2]).toBe(legacy);
    expect(withApprovedCatalogImages(undefined)).toBeUndefined();
  });
});
