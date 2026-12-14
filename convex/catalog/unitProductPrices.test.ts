import { convexTest } from "convex-test";
import { anyApi } from "convex/server";
import { expect, it } from "vitest";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import { resolveBag, resolveOperationalItem } from "./bagResolver";
import type { BagInput } from "./bagContracts";

const catalog = anyApi.catalog;
const owner = "1".repeat(64);
const manager = "2".repeat(64);
const branchOnly = "3".repeat(64);
const scope = { credential: owner, unit: "filial-1" };

async function fixture() {
  const t = convexTest(schema, {
    "./_generated/server.js": () => import("../_generated/server.js"),
    "./catalog/products.ts": () => import("./products"),
    "./catalog/list.ts": () => import("./list"),
    "./catalog/unitProductPrices.ts": () => import("./unitProductPrices"),
    "./catalog/unitProductCosts.ts": () => import("./unitProductCosts"),
  });
  const ids = await t.run(async (ctx) => {
    let number = 0;
    for (const actor of [
      {
        credential: owner,
        role: "proprietaria",
        units: ["matriz", "filial-1"],
      },
      { credential: manager, role: "gerente", units: ["matriz", "filial-1"] },
      { credential: branchOnly, role: "gerente", units: ["filial-1"] },
    ]) {
      const operatorRef = await ctx.db.insert("operators", {
        active: true,
        operatorId: String(++number),
        name: actor.role,
        role: actor.role,
        units: actor.units,
        pinHash: "test",
      });
      await ctx.db.insert("operatorSessions", {
        credentialHash: await sessionDigest(actor.credential),
        operatorRef,
        baseRole: actor.role,
        units: actor.units,
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 60_000,
      });
    }
    const categoryId = await ctx.db.insert("categories", {
      name: "Padaria",
      slug: "padaria",
      active: true,
      order: 1,
      icon: "cake",
    });
    const base = {
      categoryId,
      featured: false,
      active: true,
      priceStatus: "confirmado" as const,
    };
    const bread = await ctx.db.insert("products", {
      ...base,
      name: "Pão",
      origin: "produzido",
      basePrice: 10,
    });
    const juice = await ctx.db.insert("products", {
      ...base,
      name: "Suco",
      origin: "revendido",
      documentKey: "suco",
      hasSizes: true,
      priceStatus: "pendente",
    });
    const option = await ctx.db.insert("productOptions", {
      productId: juice,
      documentKey: "suco-500",
      code: "500",
      label: "500 ml",
      optionType: "volume",
      price: 8.5,
      priceStatus: "confirmado",
      active: true,
      sellable: true,
      required: true,
      displayOrder: 1,
      createdAt: "test",
      updatedAt: "test",
      version: "1",
    });
    const sachet = await ctx.db.insert("products", {
      ...base,
      name: "Sachê",
      productClass: "supply",
      internalSale: true,
      basePrice: 1,
    });
    const flour = await ctx.db.insert("products", {
      ...base,
      name: "Farinha",
      productClass: "supply",
      basePrice: 4,
    });
    return { categoryId, bread, juice, option, sachet, flour };
  });
  return { t, ...ids };
}

function bag(
  productKey: string,
  expectedUnitCents: number,
  optionKey: string | null = null,
): BagInput {
  return {
    itemKey: productKey,
    productKey,
    expectedUnitCents,
    optionKey,
    quantity: 1,
    legacySizeIndex: null,
    complements: [],
    upgradeKey: null,
    note: "",
    pizza: null,
  };
}

it("DEC-ERP-724 copia preços base e de opções, preserva o valor local e audita uma única vez", async () => {
  const { t, bread, juice, option } = await fixture();
  const base = { ...scope, productId: bread, options: [] };
  await t.mutation(catalog.unitProductPrices.save, {
    ...base,
    expectedVersion: 0,
    basePrice: 12,
  });
  const copy = { ...scope, paginationOpts: { cursor: null, numItems: 24 } };
  await expect(
    t.mutation(catalog.unitProductPrices.copyFromMatriz, {
      ...copy,
      credential: branchOnly,
    }),
  ).rejects.toThrow();
  expect(
    await t.mutation(catalog.unitProductPrices.copyFromMatriz, copy),
  ).toMatchObject({ copied: 2, done: true });
  expect(
    await t.mutation(catalog.unitProductPrices.copyFromMatriz, copy),
  ).toMatchObject({ copied: 0, done: true });
  expect(
    await t.run((ctx) => ctx.db.query("productUnitSalePriceHistory").collect()),
  ).toHaveLength(3);
  await t.run(async (ctx) => {
    await ctx.db.patch(bread, { basePrice: 11 });
    await ctx.db.patch(option, { price: 9 });
    expect(
      (await resolveOperationalItem(ctx, bag(bread, 1200), scope.unit))
        .unitCents,
    ).toBe(1200);
    expect(
      (await resolveOperationalItem(ctx, bag(juice, 850, option), scope.unit))
        .unitCents,
    ).toBe(850);
    expect(
      (await resolveOperationalItem(ctx, bag(juice, 900, option))).unitCents,
    ).toBe(900);
  });
  await expect(
    t.mutation(catalog.unitProductPrices.save, {
      ...base,
      expectedVersion: 0,
      basePrice: 13,
    }),
  ).rejects.toThrow(/mudou/);
  await t.mutation(catalog.unitProductPrices.save, {
    ...scope,
    productId: juice,
    expectedVersion: 1,
    options: [{ optionId: option, price: 15 }],
  });
  await expect(
    t.query(catalog.products.compareUnitPrices, {
      ...scope,
      credential: manager,
    }),
  ).rejects.toThrow();
  const comparison = await t.query(catalog.products.compareUnitPrices, scope);
  expect(
    comparison.matriz.find((row: { _id: string }) => row._id === juice)
      ?.options[0].price,
  ).toBe(9);
  expect(
    comparison.filial.find((row: { _id: string }) => row._id === juice)
      ?.options[0].price,
  ).toBe(15);
});

it("DEC-ERP-724 mantém insumos fora do Catálogo e de Mesas, inclusive na validação dos pedidos", async () => {
  const { t, sachet, flour } = await fixture();
  const publicProducts = await t.query(catalog.list.listProducts, {});
  expect(publicProducts.map((row: { _id: string }) => row._id)).not.toContain(
    sachet,
  );
  expect(
    await t.query(catalog.products.getById, { productId: sachet }),
  ).toBeNull();
  const internal = { ...scope, allowSupplies: true };
  const sold = await t.query(catalog.list.listProducts, {
    operational: internal,
  });
  expect(sold.map((row: { _id: string }) => row._id)).toContain(sachet);
  expect(sold.map((row: { _id: string }) => row._id)).not.toContain(flour);
  const table = await t.query(catalog.list.listProducts, {
    operational: { ...internal, allowSupplies: false },
  });
  expect(table.map((row: { _id: string }) => row._id)).not.toContain(sachet);
  await expect(
    t.query(catalog.list.listProducts, {
      operational: { ...internal, credential: branchOnly, unit: "matriz" },
    }),
  ).rejects.toThrow();
  await t.run(async (ctx) => {
    expect(
      (await resolveOperationalItem(ctx, bag(sachet, 100), scope.unit, true))
        .unitCents,
    ).toBe(100);
    await expect(
      resolveOperationalItem(ctx, bag(flour, 400), scope.unit, true),
    ).rejects.toThrow(/unavailable/);
    expect((await resolveBag(ctx, [bag(sachet, 100)], 1)).issues).toHaveLength(
      1,
    );
  });
});

it("DEC-ERP-724 classifica o mestre e mantém os custos de cada unidade", async () => {
  const { t, bread, categoryId } = await fixture();
  const bakery = {
    credential: owner,
    unit: "matriz",
    name: "Brioche",
    categoryId,
    saleUnit: "unidade",
    productClass: "own",
    internalSale: false,
  };
  const productId = await t.mutation(catalog.products.saveProductClass, bakery);
  expect(await t.run((ctx) => ctx.db.get(productId))).toMatchObject({
    active: false,
    productClass: "own",
    origin: "produzido",
  });
  await expect(
    t.mutation(catalog.products.saveProductClass, { ...bakery, ...scope }),
  ).rejects.toThrow();
  const local = { ...scope, productId: bread, measure: "unidade" };
  const purchase = {
    kind: "purchase",
    quantityMilli: 1_000,
    totalCents: 550,
    newEntry: true,
  };
  await t.mutation(catalog.unitProductCosts.saveOrigin, {
    ...local,
    origin: purchase,
    expectedRevision: "0",
  });
  await t.mutation(catalog.unitProductCosts.chooseSource, {
    ...local,
    source: "purchase",
  });
  await t.mutation(catalog.unitProductPrices.copyFromMatriz, {
    ...scope,
    paginationOpts: { cursor: null, numItems: 24 },
  });
  expect(
    await t.query(catalog.unitProductCosts.compareForOwner, local),
  ).toMatchObject({
    filial: { source: "purchase", sources: { purchase: { cents: 550 } } },
  });
  await expect(
    t.query(catalog.unitProductCosts.compareForOwner, {
      ...local,
      credential: manager,
    }),
  ).rejects.toThrow();
});
