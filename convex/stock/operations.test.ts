import { convexTest } from "convex-test";
import { anyApi } from "convex/server";
import { expect, it } from "vitest";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import { recordCatalogSaleConfirmation, recordSaleConfirmation } from "../operations/saleConfirmation";
import { packagingReview } from "./orderUsage";
import type { Id } from "../_generated/dataModel";

const modules = {
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./stock/operations.ts": () => import("./operations"),
  "./catalog/unitProductCosts.ts": () => import("../catalog/unitProductCosts"),
  "./catalog/customerContexts.ts": () => import("../catalog/customerContexts"),
  "./catalog/bag.ts": () => import("../catalog/bag"),
  "./catalog/delivery.ts": () => import("../catalog/delivery"),
  "./catalog/requests.ts": () => import("../catalog/requests"),
};
const stock = anyApi.stock.operations;
const cost = anyApi.catalog.unitProductCosts;
const scope = { credential: "a".repeat(64), unit: "matriz" };
const clerk = { credential: "b".repeat(64), unit: "matriz" };
const other = { credential: "c".repeat(64), unit: "filial-1" };
const nonce = (n: number) => n.toString(16).padStart(64, "0");

async function fixture() {
  const t = convexTest(schema, modules);
  const ids = await t.run(async ctx => {
    async function operator(credential: string, unit: string, role: string, code: string) {
      const id = await ctx.db.insert("operators", {
        active: true, operatorId: code, name: code, role, units: [unit], pinHash: "test",
      });
      await ctx.db.insert("operatorSessions", { credentialHash: await sessionDigest(credential), operatorRef: id,
        baseRole: role, units: [unit], authVersion: 0, createdAt: Date.now(), expiresAt: Date.now() + 60_000 });
      return id;
    }
    const actorId = await operator(scope.credential, scope.unit, "gerente", "100");
    await operator(clerk.credential, clerk.unit, "estoque", "101");
    await operator(other.credential, other.unit, "gerente", "102");
    const categoryId = await ctx.db.insert("categories", { name: "Lanches", slug: "lanches", active: true, order: 1, icon: "" });
    const product = { categoryId, active: true, featured: false, basePrice: 12, priceStatus: "confirmado" as const };
    const sandwich = await ctx.db.insert("products", { ...product, name: "Sanduíche", productClass: "own", origin: "produzido" });
    const lettuce = await ctx.db.insert("products", { ...product, name: "Alface", productClass: "supply", saleUnit: "kg" });
    const sachet = await ctx.db.insert("products", { ...product, name: "Sachê de ketchup", productClass: "supply" });
    const drink = await ctx.db.insert("products", { ...product, name: "Bebida", productClass: "resale" });
    return { actorId, sandwich, lettuce, sachet, drink };
  });
  const ingredients = [
    { productId: ids.lettuce, measure: "kg", quantityMilli: 500, usableMilli: 400 },
    { productId: ids.sachet, measure: "unidade", quantityMilli: 4_000, packaging: true },
  ];
  await t.mutation(cost.saveOrigin, { ...scope, productId: ids.sandwich, measure: "unidade", expectedRevision: "0",
    origin: { kind: "recipe", yieldMilli: 2_000, components: ingredients } });
  const quantity = (productId: Id<"products">, measure = "unidade", unitScope = scope) =>
    t.query(stock.balance, { ...unitScope, productId, measure });
  const opening = async (lines: { productId: Id<"products">; measure: string; countedMilli: number; revision: number }[]) => {
    const inventoryId = await t.mutation(stock.submitInventory, { ...clerk, requestId: nonce(80), opening: true, lines });
    await expect(t.mutation(stock.reviewInventory, { ...clerk, inventoryId, approve: true, note: "" })).rejects.toThrow();
    await t.mutation(stock.reviewInventory, { ...scope, inventoryId, approve: true, note: "" });
  };
  async function nativeSale(at = Date.now()) {
    return t.run(async ctx => {
      const time = new Date(at).toISOString();
      const pedidoId = await ctx.db.insert("pedidos", {
        unit: scope.unit, numero: "20", canalOrigem: "balcao", modalidadeAtendimento: "retirada",
        status: "pago", statusEntidade: "ativo", operadorAberturaId: ids.actorId,
        operadorAberturaNomeSnapshot: "Gerência", totalBruto: 36, totalLiquido: 36, dataAbertura: time,
      });
      for (const [productId, qtd] of [[ids.sandwich, 2], [ids.drink, 1]] as const)
        await ctx.db.insert("itensPedido", {
          unit: scope.unit, pedidoId, produtoId: productId, nomeProdutoSnapshot: "Item", precoProdutoSnapshot: 12,
          categoriaProdutoSnapshot: "Lanches", quantidade: qtd, subtotal: 12 * qtd, statusProducao: "pronto",
          statusEntidade: "ativo", dataAdicionado: time,
        });
      const vendaId = await ctx.db.insert("vendas", {
        unit: scope.unit, pedidoId, numero: "20", status: "paga", statusEntidade: "ativo", totalBruto: 36, desconto: 0,
        totalLiquido: 36, formaPagamento: "cash", operadorCaixaId: ids.actorId, operadorCaixaNomeSnapshot: "Gerência", dataVenda: time,
      });
      const sale = { unit: scope.unit, pedidoId, vendaId, at };
      const id = await recordSaleConfirmation(ctx, sale);
      expect(await recordSaleConfirmation(ctx, sale)).toBe(id);
      return id;
    });
  }
  return { t, ...ids, quantity, nativeSale, opening };
}

it("DEC-ERP-725 começa na contagem aprovada e baixa revenda, insumo fracionado e sachê uma única vez", async () => {
  const f = await fixture();
  const before = await f.nativeSale(Date.now() - 1000);
  await f.opening([
    { productId: f.lettuce, measure: "kg", countedMilli: 2_000, revision: 0 },
    { productId: f.sachet, measure: "unidade", countedMilli: 20_000, revision: 0 },
  ]);
  expect(await f.quantity(f.lettuce, "kg")).toBe(2_000);
  const after = await f.nativeSale();
  expect(await f.quantity(f.lettuce, "kg")).toBe(1_500);
  expect(await f.quantity(f.sachet)).toBe(16_000);
  expect(await f.quantity(f.drink)).toBe(-1_000);
  expect(await f.quantity(f.sachet, "unidade", other)).toBe(0);
  const apps = await f.t.run(ctx => ctx.db.query("stockSaleApplications").collect());
  expect(apps).toMatchObject([{ saleId: after, recipes: [{ productId: f.sandwich, version: 1 }] }]);
  expect(apps[0].saleId).not.toBe(before);
  expect((await f.t.query(stock.overview, scope)).negative).toMatchObject([{ productId: f.drink, quantityMilli: -1_000 }]);
});

it("DEC-ERP-725 soma compras e correções da unidade, registra descarte uma vez e exige recontagem concorrente", async () => {
  const f = await fixture();
  const item = { productId: f.lettuce, measure: "kg" };
  const purchase = (quantityMilli: number, newEntry: boolean) => ({ kind: "purchase", quantityMilli, newEntry, totalCents: 5000 });
  await f.t.mutation(cost.saveOrigin, { ...scope, ...item, expectedRevision: "0", origin: purchase(3_000, true) });
  const current = await f.t.query(cost.read, { ...scope, ...item });
  await f.t.mutation(cost.saveOrigin, { ...scope, ...item, expectedRevision: current.sources.purchase.revision, origin: purchase(2_000, false) });
  expect(await f.quantity(f.lettuce, "kg")).toBe(2_000);
  expect((await f.t.query(cost.read, { ...scope, ...item })).sources.purchase.cents).toBe(2500);
  await f.opening([{ ...item, countedMilli: 1800, revision: 2 }]);
  await f.t.mutation(stock.setFrequency, { ...scope, days: 14 });
  expect((await f.t.query(stock.overview, scope)).frequencyDays).toBe(14);
  const inventoryId = await f.t.mutation(stock.submitInventory, { ...clerk, opening: false, requestId: nonce(81),
    lines: [{ ...item, countedMilli: 1_700, revision: 3 }] });
  const bench = { ...clerk, ...item, requestId: nonce(82), usableMilli: 500, discardedMilli: 200,
    destination: "Câmara fria", reason: "Folhas impróprias" };
  const log = await f.t.mutation(stock.recordBench, bench);
  expect(await f.t.mutation(stock.recordBench, bench)).toBe(log);
  expect(await f.quantity(f.lettuce, "kg")).toBe(1600);
  expect(await f.t.mutation(stock.reviewInventory, { ...scope, inventoryId, approve: true, note: "" })).toBe("recount");
  expect(await f.quantity(f.lettuce, "kg")).toBe(1600);
  const recounted = await f.t.mutation(stock.submitInventory, { ...clerk, opening: false, requestId: nonce(83),
    lines: [{ ...item, countedMilli: 1500, revision: 4 }] });
  expect(await f.t.mutation(stock.reviewInventory, { ...scope, inventoryId: recounted, approve: true, note: "" })).toBe("approved");
  expect(await f.quantity(f.lettuce, "kg")).toBe(1500);
  expect((await f.t.query(stock.overview, scope)).recount).toBeNull();
  await expect(f.t.query(stock.overview, { ...other, unit: "matriz" })).rejects.toThrow();
});

it("DEC-ERP-725 usa item estável do Catálogo Online e desconta o sachê recusado", async () => {
  const f = await fixture();
  await f.opening([{ productId: f.lettuce, measure: "kg", countedMilli: 2_000, revision: 0 }]);
  const catalog = anyApi.catalog, credential = "d".repeat(64);
  const context = await f.t.mutation(catalog.customerContexts.open, {
    credential, initialData: { contact: { name: "Cliente fictício", phone: "69999990000" }, addresses: [], selectedAddressId: null },
  });
  const items = [{ itemKey: "combo-17", productKey: f.sandwich, quantity: 1, optionKey: null,
    legacySizeIndex: null, complements: [], upgradeKey: null, note: "Sem ketchup", expectedUnitCents: 1200, pizza: null }];
  const preview = await f.t.query(catalog.bag.preview, { credential, items });
  const bag = await f.t.mutation(catalog.bag.quote, { credential, requestId: nonce(11), expectedContextVersion: context.version,
    items, confirm: true, expectedConditionsHash: preview.conditionsHash });
  const delivery = await f.t.query(catalog.delivery.preview, { credential, fulfillment: "pickup", addressId: null });
  const quote = await f.t.mutation(catalog.delivery.quote, { credential, requestId: nonce(12), expectedContextVersion: context.version,
    fulfillment: "pickup", addressId: null, confirm: true, expectedRatesVersion: delivery.ratesVersion, expectedAmountCents: delivery.amountCents });
  const request = await f.t.mutation(catalog.requests.submit, { credential, expectedContextVersion: context.version, operationId: nonce(13),
    bagQuoteId: bag.quoteId, deliveryQuoteId: quote.quoteId, expectedTotalCents: 1200,
    payment: { method: "credit", cashChange: null, cashTenderCents: null } });
  const order = { kind: "catalog" as const, requestId: request.requestId };
  await f.t.run(async ctx => {
    expect((await packagingReview(ctx, scope.unit, order)).rows).toEqual([]);
    const at = Date.now();
    const financialSaleId = await ctx.db.insert("orderFinancialSales", { unit: scope.unit, order, orderKey: `catalog:${order.requestId}`,
      totalCents: 1200, method: "credit", fact: { at, actor: { operatorId: f.actorId, name: "Gerência", role: "gerente" } } });
    const sale = { unit: scope.unit, catalogRequestId: order.requestId, financialSaleId, at };
    const id = await recordCatalogSaleConfirmation(ctx, sale);
    expect(await recordCatalogSaleConfirmation(ctx, sale)).toBe(id);
    expect((await ctx.db.get(id))?.items[0].itemId).toBe("combo-17");
  });
  expect(await f.quantity(f.lettuce, "kg")).toBe(1750);
  expect(await f.quantity(f.sachet)).toBe(0);
});
