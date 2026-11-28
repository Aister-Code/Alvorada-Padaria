import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "@/convex/schema";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  toCheckoutBag,
  applyBagSnapshot,
  withCheckoutIdentity,
  replaceCheckoutItem,
  receiptBagProduct,
} from "./checkoutBag";
import { getBagReviewSections } from "./bagReviewUtils";
import type { Product } from "./ProductSheet";

const product: Product = {
  _id: "test" as Id<"products">,
  documentKey: "product",
  name: "Lanche",
  price: 24,
  cartKey: "custom",
  cartProductSelection: {
    quantity: 1,
    sizeIdx: 0,
    selectedOptionKey: "300ml",
    selectedComplements: { bacon: 2, queijo: 0 },
    selectedUpgradeKey: "batata",
    selectedSecondFlavorKey: null,
    observation: "Detalhe",
    originalPrice: 24,
  },
};
describe("DEC-CATALOGO-242: mapeamento integral da montagem", () => {
  it("separa quantidades diferentes de adicionais e une apenas montagens iguais ao editar", () => {
    const one = withCheckoutIdentity({
      ...product,
      cartProductSelection: {
        ...product.cartProductSelection!,
        selectedComplements: { bacon: 1 },
      },
    });
    const two = withCheckoutIdentity(product);
    expect(one.cartKey).not.toBe(two.cartKey);
    const items = [
      { product: one, quantity: 1 },
      { product: two, quantity: 2 },
    ];
    const merged = replaceCheckoutItem(items, one.cartKey!, two, 3);
    expect(merged).toHaveLength(1);
    expect(merged[0].quantity).toBe(5);
    expect(items[0].quantity).toBe(1);
    expect(items[1].quantity).toBe(2);
  });
  it("usa a quantidade atual da sacola e preserva variante, adicional, upgrade e observação", () => {
    expect(toCheckoutBag([{ product, quantity: 3 }])[0]).toMatchObject({
      itemKey: "custom",
      quantity: 3,
      optionKey: "300ml",
      complements: [{ key: "bacon", quantity: 2 }],
      upgradeKey: "batata",
      note: "Detalhe",
      expectedUnitCents: 2400,
      legacySizeIndex: null,
    });
    expect(product.cartProductSelection?.quantity).toBe(1);
  });
  it("preserva seleções de demonstração para o servidor recusá-las, sem apagá-las do rascunho", () => {
    const pizza: Product = {
      ...product,
      cartPizzaSelection: {
        mode: "double",
        selectedFlavorKind: "savory",
        selectedSize: "G",
        flavor1Key: "product",
        flavor2Key: "second",
        borderKey: "border",
        quantity: 1,
        observation: "Pouco sal",
        removedIngredients: { flavor1: ["Cebola"], flavor2: ["Tomate"] },
        selectedComplements: { "flavor1:bacon": 1, "flavor2:bacon": 2 },
        selectedPreviewComplements: { "dev-preview": 1 },
        availableFlavors: [],
      },
    };
    expect(toCheckoutBag([{ product: pizza, quantity: 2 }])[0]).toMatchObject({
      quantity: 2,
      optionKey: null,
      upgradeKey: null,
      pizza: {
        flavorKeys: ["product", "second"],
        removed: { flavor1: ["Cebola"], flavor2: ["Tomate"] },
        previewComplements: [{ key: "dev-preview", quantity: 1 }],
        borderKey: "border",
      },
    });
  });
  it("não converte sabores sem tamanho verificável em produto simples", () => {
    expect(() =>
      toCheckoutBag([
        {
          product: {
            ...product,
            cartProductSelection: {
              ...product.cartProductSelection!,
              selectedSecondFlavorKey: "second",
            },
          },
          quantity: 1,
        },
      ]),
    ).toThrow("bag_unmapped_flavors");
  });
  it("mantém retiradas em cada metade na leitura canônica depois do cálculo real", async () => {
    const modules = {
      "./_generated/api.js": () => import("@/convex/_generated/api.js"),
      "./_generated/server.js": () => import("@/convex/_generated/server.js"),
      "./catalog/bag.ts": () => import("@/convex/catalog/bag"),
      "./catalog/alvoradaMigration.ts": () =>
        import("@/convex/catalog/alvoradaMigration"),
      "./catalog/customerContexts.ts": () =>
        import("@/convex/catalog/customerContexts"),
    };
    const t = convexTest(schema, modules),
      credential = "a".repeat(64);
    await t.mutation(api.catalog.alvoradaMigration.applyToDev, {
      target: "DEV",
      confirm: "APPLY_CATALOG_INSTANCE_ALVORADA_001_TO_DEV",
    });
    await t.mutation(api.catalog.customerContexts.open, {
      credential,
      initialData: {
        contact: { name: "Teste", phone: "69999990000" },
        addresses: [],
        selectedAddressId: null,
      },
    });
    const flavors = await t.run(async (ctx) => {
      const products = (await ctx.db.query("products").collect())
        .filter((product) => product.documentalId?.startsWith("PIZ-"))
        .slice(0, 2);
      return Promise.all(
        products.map(async (product) => {
          const link = (
            await ctx.db
              .query("productComplementGroups")
              .withIndex("by_product", (q) => q.eq("productId", product._id))
              .collect()
          )[0];
          const removal = (
            await ctx.db
              .query("complementItems")
              .withIndex("by_group_active_order", (q) =>
                q.eq("groupId", link.groupId).eq("active", true),
              )
              .collect()
          )[0];
          return { ...product, removal: removal.name };
        }),
      );
    });
    const pizza: Product = {
      ...flavors[0],
      price: 1,
      cartKey: "pizza",
      cartPizzaSelection: {
        mode: "double",
        selectedFlavorKind: "savory",
        selectedSize: "G",
        flavor1Key: flavors[0].documentKey!,
        flavor2Key: flavors[1].documentKey!,
        borderKey: "none",
        quantity: 1,
        observation: "Separar",
        removedIngredients: {
          flavor1: [flavors[0].removal],
          flavor2: [flavors[1].removal],
        },
        selectedComplements: {},
        selectedPreviewComplements: {},
        availableFlavors: flavors,
      },
    };
    const quoted = (await t.query(api.catalog.bag.preview, {
      credential,
      items: toCheckoutBag([{ product: pizza, quantity: 1 }]),
    }))!;
    expect(quoted.issues).toEqual([]);
    const display = applyBagSnapshot(pizza, quoted.items[0]),
      sections = getBagReviewSections(display);
    expect(sections).toHaveLength(2);
    expect(sections[0].label).toContain("1ª metade");
    expect(sections[1].label).toContain("2ª metade");
    expect(
      sections.every(
        (section) => section.removals.length === 1 && section.description,
      ),
    ).toBe(true);
    expect(display.cartPizzaSelection?.removedIngredients).toEqual(
      pizza.cartPizzaSelection?.removedIngredients,
    );
    expect(pizza.price).toBe(1);
    expect(display.price).toBe(quoted.items[0].unitCents / 100);
    const frozen = JSON.stringify(quoted.items[0]);
    const reloaded = receiptBagProduct(quoted.items[0]);
    expect(getBagReviewSections(reloaded)).toEqual(sections);
    expect(reloaded.cartObservation).toBe("Separar");
    expect(reloaded.price).toBe(display.price);
    expect(JSON.stringify(quoted.items[0])).toBe(frozen);
  });
});
