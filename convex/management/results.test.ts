import { convexTest } from "convex-test";
import { anyApi } from "convex/server";
import { afterEach, expect, it, vi } from "vitest";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import { recordSaleConfirmation } from "../operations/saleConfirmation";

const results = anyApi.management.results;
const stock = anyApi.stock.operations;
const scope = { credential: "a".repeat(64), unit: "matriz" };
const owner = { credential: "b".repeat(64), unit: "all" };
const month = { from: "2026-12-01", to: "2026-12-31" };
const comparison = { from: "2026-11-01", to: "2026-11-30" };
afterEach(() => vi.useRealTimers());

it("DEC-ERP-726 concilia venda mista, devolução, perda, rateio e comissão com meta", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-01T12:00:00Z"));
  const t = convexTest(schema, {
    "./_generated/server.js": () => import("../_generated/server.js"),
    "./stock/operations.ts": () => import("../stock/operations"),
    "./management/results.ts": () => import("./results"),
  });
  const f = await t.run(async (ctx) => {
    async function addOperator(
      credential: string,
      role: string,
      units: string[],
      code: string,
    ) {
      const id = await ctx.db.insert("operators", {
        active: true,
        operatorId: code,
        name: code,
        role,
        units,
        pinHash: "test",
      });
      await ctx.db.insert("operatorSessions", {
        credentialHash: await sessionDigest(credential),
        operatorRef: id,
        baseRole: role,
        units,
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 90 * 86_400_000,
      });
      return id;
    }
    const seller = await addOperator(
      scope.credential,
      "gerente",
      ["matriz"],
      "100",
    );
    await addOperator(
      owner.credential,
      "proprietaria",
      ["matriz", "filial-1"],
      "101",
    );
    const product = async (
      sector: "padaria" | "pizzaria",
      name: string,
      price: number,
      purchaseCents: number,
    ) => {
      const categoryId = await ctx.db.insert("categories", {
        name,
        slug: sector,
        active: true,
        order: 1,
        icon: "",
      });
      const productId = await ctx.db.insert("products", {
        categoryId,
        name,
        active: true,
        featured: false,
        basePrice: price,
        productClass: "resale",
        commercialSector: sector,
      });
      await ctx.db.insert("productUnitPurchaseEntries", {
        unit: "matriz",
        productId,
        measure: "unidade",
        quantityMilli: 1000,
        totalCents: purchaseCents,
        actorId: seller,
        at: Date.now(),
        version: 1,
      });
      return { categoryId, productId, price };
    };
    return {
      seller,
      padaria: await product("padaria", "Pão", 100, 3000),
      pizzaria: await product("pizzaria", "Pizza", 50, 2000),
    };
  });
  await t.mutation(results.saveFixed, {
    ...scope,
    month: "2026-12",
    key: "aluguel",
    label: "Aluguel",
    category: "Imóvel",
    monthlyCents: 3000,
    active: true,
    expectedVersion: 0,
  });
  await t.mutation(results.saveFixed, {
    ...owner,
    unit: "filial-1",
    month: "2026-12",
    key: "energia",
    label: "Energia",
    category: "Consumo",
    monthlyCents: 400,
    active: true,
    expectedVersion: 0,
  });
  await t.mutation(results.setMargin, { ...scope, minimumBps: 2000 });
  await t.mutation(results.saveRule, {
    ...scope,
    target: { kind: "operator", operatorId: f.seller },
    starts: "2026-12-01",
    bps: 500,
    goalCents: 10000,
    expectedVersion: 0,
  });
  await t.mutation(results.saveRule, {
    ...scope,
    target: { kind: "sector", sector: "padaria" },
    starts: "2026-12-01",
    bps: 1000,
    goalCents: 0,
    expectedVersion: 0,
  });
  vi.setSystemTime(new Date("2026-12-10T12:00:00Z"));
  await t.run(async (ctx) => {
    const time = new Date().toISOString();
    const pedidoId = await ctx.db.insert("pedidos", {
      unit: scope.unit,
      numero: "1",
      canalOrigem: "balcao",
      modalidadeAtendimento: "retirada",
      status: "pago",
      statusEntidade: "ativo",
      operadorAberturaId: f.seller,
      operadorAberturaNomeSnapshot: "Vendedor",
      totalBruto: 150,
      totalLiquido: 135,
      dataAbertura: time,
    });
    for (const product of [f.padaria, f.pizzaria])
      await ctx.db.insert("itensPedido", {
        unit: scope.unit,
        pedidoId,
        produtoId: product.productId,
        nomeProdutoSnapshot: "Item",
        precoProdutoSnapshot: product.price,
        categoriaProdutoSnapshot: "Alimentos",
        quantidade: 1,
        subtotal: product.price,
        statusProducao: "pronto",
        statusEntidade: "ativo",
        dataAdicionado: time,
      });
    const vendaId = await ctx.db.insert("vendas", {
      unit: scope.unit,
      pedidoId,
      numero: "1",
      status: "paga",
      statusEntidade: "ativo",
      totalBruto: 150,
      desconto: 15,
      totalLiquido: 135,
      formaPagamento: "cash",
      operadorCaixaId: f.seller,
      operadorCaixaNomeSnapshot: "Vendedor",
      dataVenda: time,
    });
    const sale = { unit: scope.unit, pedidoId, vendaId, at: Date.now() };
    const id = await recordSaleConfirmation(ctx, sale);
    expect(await recordSaleConfirmation(ctx, sale)).toBe(id);
    expect(
      (await ctx.db.get(id))?.results?.items.map((item) => item.costCents),
    ).toEqual([3000, 2000]);
    const line = {
      key: `category:${f.padaria.categoryId}`,
      category: "Padaria",
      sector: null,
      accountKey: "returns",
      cents: -1500,
    };
    await ctx.db.insert("accountingEntries", {
      unit: scope.unit,
      order: { kind: "presencial", pedidoId },
      kind: "adjustment",
      sourceKey: "test-return",
      deltaCents: -1500,
      lines: [line],
      position: { origin: "counter", lines: [] },
      fact: {
        at: Date.now() + 1,
        actor: { operatorId: f.seller, name: "Gestor", role: "gerente" },
      },
    });
  });
  await t.run((ctx) =>
    ctx.db.insert("stockMovements", {
      unit: "matriz",
      productId: f.padaria.productId,
      measure: "unidade",
      key: "bench:1",
      kind: "discard",
      deltaMilli: -1000,
      costCents: 1000,
      commercialSector: "padaria",
      at: Date.now(),
    }),
  );
  vi.setSystemTime(new Date("2027-01-02T12:00:00Z"));
  const report = await t.query(results.report, {
    ...scope,
    current: month,
    previous: comparison,
  });
  expect(report.current.total).toMatchObject({
    confirmed: 15000,
    discounts: 1500,
    returns: 1500,
    net: 12000,
    variable: 5000,
    losses: 1000,
    fixed: 3000,
    commissions: 600,
    profit: 2400,
  });
  expect(
    report.current.rows.find(
      (row: { sector: string }) => row.sector === "padaria",
    ),
  ).toMatchObject({ fixed: 1875, commissions: 375 });
  expect(
    report.current.rows.reduce(
      (n: number, row: { margin: number }) => n + row.margin,
      0,
    ),
  ).toBe(2400);
  expect(report.previous.total.net).toBe(0);
  const statement = await t.query(results.statement, {
    ...scope,
    month: "2026-12",
  });
  expect(statement.rows).toMatchObject([
    { sellerId: f.seller, baseCents: 12000, cents: 600 },
  ]);
  const margins = await t.query(results.margins, {
    ...scope,
    month: "2026-12",
  });
  expect(margins).toMatchObject({
    minimumBps: 2000,
    items: expect.arrayContaining([
      { productId: f.padaria.productId, unitCents: 6250 },
    ]),
  });
  await expect(
    t.query(results.report, { ...scope, unit: "all", current: month }),
  ).rejects.toThrow("exclusivo do Dono");
  const consolidated = await t.query(results.report, {
    ...owner,
    current: month,
    previous: comparison,
  });
  expect(consolidated.current.total).toMatchObject({
    net: 12000,
    fixed: 3400,
    profit: 2000,
  });
});
