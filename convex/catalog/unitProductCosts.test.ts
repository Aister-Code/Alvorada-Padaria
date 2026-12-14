import { convexTest } from "convex-test";
import { anyApi } from "convex/server";
import { expect, it } from "vitest";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import { suggestCommercialSector } from "./productReviewContracts";

const costs = anyApi.catalog.unitProductCosts;
const owner = "1".repeat(64);
const branch = "2".repeat(64);

async function fixture() {
  const t = convexTest(schema, {
    "./_generated/server.js": () => import("../_generated/server.js"),
    "./catalog/unitProductCosts.ts": () => import("./unitProductCosts"),
  });
  const ids = await t.run(async ctx => {
    for (const actor of [
      { operatorId: "100", credential: owner, role: "proprietaria", units: ["matriz", "filial-1"] },
      { operatorId: "101", credential: branch, role: "gerente", units: ["filial-1"] },
    ]) {
      const operatorRef = await ctx.db.insert("operators", {
        active: true, operatorId: actor.operatorId, name: actor.role, role: actor.role, units: actor.units, pinHash: "test",
      });
      await ctx.db.insert("operatorSessions", {
        credentialHash: await sessionDigest(actor.credential), operatorRef, baseRole: actor.role, units: actor.units,
        authVersion: 0, createdAt: Date.now(), expiresAt: Date.now() + 60_000,
      });
    }
    const categoryId = await ctx.db.insert("categories", { name: "Padaria", slug: "padaria", active: true, order: 1, icon: "cake" });
    const productId = await ctx.db.insert("products", { name: "Bolo churros", active: true, categoryId, featured: false, saleUnit: "unidade" });
    const ingredientId = await ctx.db.insert("products", { name: "Farinha", active: false, categoryId, featured: false, saleUnit: "kg" });
    return { productId, ingredientId };
  });
  return { t, ...ids };
}

it("DEC-ERP-718 consulta a última entrada da unidade e rejeita uma correção concorrente", async () => {
  const { t, productId } = await fixture();
  const main = { productId, unit: "matriz", measure: "unidade", credential: owner };
  const local = { ...main, unit: "filial-1", credential: branch };
  const purchase = { kind: "purchase" as const, quantityMilli: 10_000, totalCents: 3_500, newEntry: true };
  await t.mutation(costs.saveOrigin, { ...main, origin: purchase, expectedRevision: "0" });
  await t.mutation(costs.saveOrigin, { ...local, origin: { ...purchase, totalCents: 7_000 }, expectedRevision: "0" });
  const matrixSources = (await t.query(costs.read, main)).sources;
  expect(matrixSources.purchase.cents).toBe(350);
  expect(matrixSources.recipe.cents).toBeUndefined();
  expect((await t.query(costs.read, local)).sources.purchase.cents).toBe(700);
  await expect(t.query(costs.read, { ...main, credential: branch })).rejects.toThrow();
  await t.mutation(costs.saveOrigin, { ...main, origin: { ...purchase, newEntry: false, totalCents: 3_600 }, expectedRevision: matrixSources.purchase.revision });
  expect((await t.query(costs.read, main)).sources.purchase.cents).toBe(360);
  await expect(t.mutation(costs.saveOrigin, { ...main, origin: purchase, expectedRevision: matrixSources.purchase.revision })).rejects.toThrow(/mudou/);
  expect(await t.run(ctx => ctx.db.query("productUnitPurchaseEntries").collect())).toHaveLength(2);
  expect(await t.run(ctx => ctx.db.query("productUnitCostHistory").collect())).toHaveLength(3);
});

it("DEC-ERP-718 a ficha usa rendimento e compra local de cada componente", async () => {
  const { t, productId, ingredientId } = await fixture();
  const scope = { credential: owner, unit: "matriz", productId, measure: "unidade" };
  await t.mutation(costs.saveOrigin, {
    ...scope, expectedRevision: "0", origin: { kind: "recipe", yieldMilli: 2_000,
      components: [{ productId: ingredientId, measure: "kg", quantityMilli: 500 }] },
  });
  expect((await t.query(costs.read, scope)).sources.recipe.cents).toBeUndefined();
  await t.mutation(costs.saveOrigin, { ...scope, productId: ingredientId, measure: "kg", expectedRevision: "0",
    origin: { kind: "purchase", quantityMilli: 1_000, totalCents: 800, newEntry: true } });
  await t.mutation(costs.chooseSource, { ...scope, source: "recipe" });
  expect(await t.query(costs.read, scope)).toMatchObject({ source: "recipe", sources: { recipe: { cents: 200 } } });
  expect((await t.query(costs.read, { ...scope, unit: "filial-1" })).sources.recipe.cents).toBeUndefined();
});

it("DEC-ERP-718 sugere setor só com categoria ou nome reconhecido", () => {
  expect(suggestCommercialSector("Outros", "Bolo churros")).toBe("padaria");
  expect(suggestCommercialSector("Pizza", "Calabresa")).toBe("pizzaria");
  expect(suggestCommercialSector("Outros", "Item testado")).toBeUndefined();
});
