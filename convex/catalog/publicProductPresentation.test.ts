import { expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";

it("DEC462 consultas públicas e PDV compartilham preço confirmado, personalização e tipo cadastrado", async () => {
  const t = convexTest(schema, {
    "./_generated/server.js": () => import("../_generated/server.js"),
    "./catalog/list.ts": () => import("./list"),
    "./catalog/products.ts": () => import("./products"),
    "./catalog/alvoradaMigration.ts": () => import("./alvoradaMigration"),
  });
  await t.mutation(api.catalog.alvoradaMigration.applyToDev, {
    target: "DEV",
    confirm: "APPLY_CATALOG_INSTANCE_ALVORADA_001_TO_DEV",
  });
  const raw = await t.run((ctx) => ctx.db.query("products").collect());
  const bacon = raw.find((product) => product.documentalId === "LAN-011")!;
  await t.run((ctx) =>
    ctx.db.patch(bacon._id, {
      price: 26,
      basePrice: 18,
      priceStatus: "confirmado",
    }),
  );
  const pdv = await t.query(api.catalog.list.listProducts, {});
  const catalog = (
    await t.query(api.catalog.list.getPublicCatalog, {})
  ).categories.flatMap((category) => category.products);
  const category = await t.query(api.catalog.products.listByCategory, {
    categoryId: bacon.categoryId,
  });
  for (const rows of [pdv, catalog, category]) {
    expect(rows.find((product) => product._id === bacon._id)).toMatchObject({
      price: 18,
      basePrice: 18,
      hasCustomizations: true,
    });
  }
  expect(
    pdv.find((product) => product.documentalId === "PIZ-D-002"),
  ).toMatchObject({ catalogPizzaKind: "doce", hasCustomizations: true });
  expect(
    catalog.find((product) => product.documentalId === "PIZ-D-002"),
  ).toMatchObject({ catalogPizzaKind: "doce", hasCustomizations: true });
  expect(
    pdv.find((product) => product.documentalId === "LAN-001")
      ?.hasCustomizations,
  ).toBe(true);
  expect(
    pdv.find((product) => product.documentalId === "BEB-001")
      ?.hasCustomizations,
  ).toBe(false);
  expect(await t.run((ctx) => ctx.db.get(bacon._id))).toMatchObject({
    price: 26,
    basePrice: 18,
  });
  await t.run((ctx) =>
    ctx.db.patch(bacon._id, { priceStatus: "pendente", basePrice: undefined }),
  );
  const unavailable = (await t.query(api.catalog.list.listProducts, {})).find(
    (product) => product._id === bacon._id,
  );
  expect(unavailable?.sellable).toBe(false);
  expect(unavailable?.price).toBeUndefined();
});
