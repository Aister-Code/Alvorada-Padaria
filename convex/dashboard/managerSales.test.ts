import { expect, it } from "vitest";
import { convexTest } from "convex-test";
import { api } from "../_generated/api";
import schema from "../schema";
import { dispatchKey } from "../operations/dispatchContracts";
import { allocateCashSectors } from "./managerSales";
import {
  salesWindows,
  summarizeSales,
  type SaleFact,
} from "./managerSalesModel";

it("DEC-ERP-714 rateia o valor confirmado do pedido misto sem perder centavos", () => {
  const rows = allocateCashSectors([
    { category: "Padaria", totalCents: 1300 },
    { category: "Lanches", totalCents: 900 },
    { category: "Pizzas", totalCents: 1500 },
    { category: "Conveniência", totalCents: 750 },
    { category: "Bebidas", totalCents: 500 },
  ], 4799);
  expect(rows.map(({ sector }) => sector)).toEqual(["padaria", "lanchonete", "pizzaria", "conveniencia", "sem_setor"]);
  expect(rows.reduce((total, row) => total + row.cents, 0)).toBe(4799);
  expect(allocateCashSectors([], 321)).toEqual([{ sector: "sem_setor", cents: 321 }]);
});

it("conta vendas por turno de origem, deduplica registros e separa custo parcial", () => {
  const sale: SaleFact = {
    key: "pedido-1",
    at: Date.parse("2026-11-07T01:20:00-04:00"),
    sector: "delivery",
    totalCents: 5000,
    receivedCents: 3000,
    knownCostCents: 55,
    variableCostCents: null,
  };
  const filters = {
    from: "2026-11-06",
    through: "2026-11-06",
    sector: "delivery",
    shift: "night",
  } as const;
  expect(
    summarizeSales(
      [sale, { ...sale }, { ...sale, key: "pedido-2", sector: "counter" }],
      filters,
      salesWindows([]),
    ),
  ).toEqual({
    sales: [sale],
    count: 1,
    soldCents: 5000,
    receivedCents: 3000,
    receivableCents: 2000,
    costCents: 55,
    marginCents: null,
    missingCosts: 1,
    ticketCents: 5000,
  });
  expect(
    summarizeSales(
      [sale],
      { ...filters, from: "2026-11-07", through: "2026-11-07" },
      salesWindows([]),
    ).count,
  ).toBe(0);
});

it("lista o mesmo recorte do painel e abre a ficha legada sem duplicar a venda vinculada", async () => {
  const t = convexTest(schema, {
    "./_generated/api.js": () => import("../_generated/api"),
    "./_generated/server.js": () => import("../_generated/server"),
    "./auth/operators.ts": () => import("../auth/operators"),
    "./dashboard/managerSales.ts": () => import("./managerSales"),
  });
  const credential = "a".repeat(64);
  const at = Date.parse("2026-11-07T01:20:00-04:00");
  const ids = await t.run(async (ctx) => {
    const operatorId = await ctx.db.insert("operators", {
      operatorId: "TEST",
      name: "Gerente fictício",
      role: "gerente",
      units: ["matriz"],
      active: true,
      pinHash: "pin_4826",
    });
    const cashierId = await ctx.db.insert("operators", {
      operatorId: "024",
      name: "Caixa fictício",
      role: "caixa",
      units: ["matriz"],
      active: true,
      pinHash: "pin_4826",
    });
    const clienteId = await ctx.db.insert("clientes", {
      unit: "matriz",
      nome: "Joana antiga",
      telefone: "69999990428",
      statusEntidade: "ativo",
    });
    const customerId = await ctx.db.insert("clientRegistrations", {
      unit: "matriz",
      code: 24,
      kind: "legacy",
      legacyClientId: clienteId,
      name: "Joana Nova",
      phone: "69999990428",
      addresses: [],
      cpfAuthorized: false,
      ruralCustomer: false,
      version: 1,
      searchText: "joana nova 69999990428",
      createdAt: at,
      updatedAt: at,
    });
    const categoryId = await ctx.db.insert("categories", {
      name: "Padaria",
      slug: "padaria",
      icon: "food",
      active: true,
      order: 1,
    });
    const produtoId = await ctx.db.insert("products", {
      categoryId,
      name: "Combo",
      price: 10,
      active: true,
      featured: false,
    });
    const pedidoId = await ctx.db.insert("pedidos", {
      unit: "matriz",
      numero: "0042",
      canalOrigem: "balcao",
      modalidadeAtendimento: "balcao",
      clienteId,
      status: "pago",
      statusEntidade: "ativo",
      operadorAberturaId: operatorId,
      operadorAberturaNomeSnapshot: "Gerente fictício",
      totalBruto: 20,
      totalLiquido: 19,
      desconto: 1,
      dataAbertura: new Date(at).toISOString(),
    });
    await ctx.db.insert("itensPedido", {
      pedidoId,
      unit: "matriz",
      produtoId,
      nomeProdutoSnapshot: "Combo",
      precoProdutoSnapshot: 10,
      categoriaProdutoSnapshot: "Padaria",
      quantidade: 2,
      subtotal: 20,
      statusProducao: "pronto",
      statusEntidade: "ativo",
      dataAdicionado: new Date(at).toISOString(),
    });
    const legacySaleId = await ctx.db.insert("vendas", {
      pedidoId,
      unit: "matriz",
      numero: "0123",
      status: "paga",
      statusEntidade: "ativo",
      totalBruto: 20,
      desconto: 1,
      totalLiquido: 19,
      formaPagamento: "pix",
      operadorCaixaId: cashierId,
      operadorCaixaNomeSnapshot: "Caixa fictício",
      dataVenda: new Date(at).toISOString(),
    });
    return { operatorId, cashierId, customerId, pedidoId, legacySaleId };
  });
  await t.mutation(api.auth.operators.loginOperator, {
    operatorId: "TEST",
    pinHash: "pin_4826",
    credential,
  });
  const scope = { credential, unit: "matriz" };
  const filters = {
    ...scope,
    sector: "counter",
    shift: "night",
    from: "2026-11-06",
    through: "2026-11-06",
    includeSales: true,
  } as const;
  const legacy = await t.query(api.dashboard.managerSales.read, filters);
  expect(legacy).toMatchObject({
    count: 1,
    soldCents: 1900,
    sales: [
      {
        id: ids.legacySaleId,
        number: "#0123",
        sector: "counter",
        at,
        totalCents: 1900,
      },
    ],
  });
  const forPerson = { ...filters, customer: ids.customerId };
  expect(
    await t.query(api.dashboard.managerSales.read, {
      ...forPerson,
      worker: { id: ids.operatorId, role: "attended" },
    }),
  ).toMatchObject({
    count: 1,
    soldCents: 1900,
    sales: [{ id: ids.legacySaleId }],
  });
  expect(
    await t.query(api.dashboard.managerSales.read, {
      ...forPerson,
      worker: { id: ids.operatorId, role: "closed" },
    }),
  ).toMatchObject({ count: 0, soldCents: 0, sales: [] });
  expect(
    await t.query(api.dashboard.managerSales.read, {
      ...forPerson,
      worker: { id: ids.cashierId, role: "closed" },
    }),
  ).toMatchObject({
    count: 1,
    soldCents: 1900,
    sales: [{ id: ids.legacySaleId }],
  });
  expect(
    await t.query(api.dashboard.managerSales.read, {
      ...filters,
      customer: "none",
    }),
  ).toMatchObject({ count: 0, sales: [] });
  expect(
    await t.query(api.dashboard.managerSales.people, {
      ...scope,
      kind: "customer",
      search: "Joana",
    }),
  ).toEqual([{ id: ids.customerId, name: "Joana Nova", detail: "Final 0428" }]);
  expect(
    await t.query(api.dashboard.managerSales.people, {
      ...scope,
      kind: "worker",
      search: "024",
    }),
  ).toEqual([{ id: ids.cashierId, name: "Caixa fictício", detail: "024" }]);
  expect(
    await t.query(api.dashboard.managerSales.detail, {
      ...scope,
      id: ids.legacySaleId,
    }),
  ).toMatchObject({
    number: "#0123",
    orderNumber: "#0042",
    method: "pix",
    costCents: null,
    totalCents: 1900,
    discountCents: 100,
    receivedCents: 1900,
    balanceCents: 0,
    items: [{ name: "Combo", quantity: 2, totalCents: 2000 }],
  });
  const id = await t.run((ctx) => {
    const order = { kind: "presencial" as const, pedidoId: ids.pedidoId };
    return ctx.db.insert("orderFinancialSales", {
      unit: "matriz",
      order,
      orderKey: dispatchKey(order),
      totalCents: 1900,
      method: "pix",
      payments: [{ method: "pix", amountCents: 1900 }],
      fact: {
        at,
        actor: {
          operatorId: ids.cashierId,
          name: "Caixa fictício",
          role: "caixa",
        },
      },
      legacySaleId: ids.legacySaleId,
    });
  });
  expect(await t.query(api.dashboard.managerSales.read, filters)).toMatchObject(
    {
      count: 1,
      soldCents: 1900,
      sales: [{ id, number: "#0123" }],
    },
  );
  const cashCredential = "c".repeat(64);
  await t.mutation(api.auth.operators.loginOperator, {
    operatorId: "024", pinHash: "pin_4826", credential: cashCredential,
  });
  const cashFilter = { ...scope, credential: cashCredential, from: "2026-11-07", through: "2026-11-07" };
  const cash = await t.query(api.dashboard.managerSales.cashSectors, cashFilter);
  expect(cash).toMatchObject({ count: 1, soldCents: 1900, limited: false });
  expect(cash.totals).toContainEqual({ sector: "padaria", cents: 1900, count: 1 });
  await expect(t.query(api.dashboard.managerSales.cashSectors, { ...cashFilter, unit: "filial-1" }))
    .rejects.toThrow(/client_forbidden/);
  expect(
    await t.query(api.dashboard.managerSales.read, {
      ...filters,
      sector: "delivery",
    }),
  ).toMatchObject({
    count: 0,
    soldCents: 0,
    sales: [],
  });
  expect(
    await t.query(api.dashboard.managerSales.detail, { ...scope, id }),
  ).toMatchObject({
    orderNumber: "#0042",
    payments: [{ method: "pix", amountCents: 1900 }],
  });
  const cashierCredential = "b".repeat(64);
  await t.mutation(api.auth.operators.loginOperator, {
    operatorId: "024",
    pinHash: "pin_4826",
    credential: cashierCredential,
  });
  await expect(
    t.query(api.dashboard.managerSales.people, {
      ...scope,
      credential: cashierCredential,
      kind: "customer",
      search: "Joana",
    }),
  ).rejects.toThrow();
  await expect(
    t.query(api.dashboard.managerSales.detail, {
      ...scope,
      credential: cashierCredential,
      id,
    }),
  ).rejects.toThrow();
  await expect(
    t.query(api.dashboard.managerSales.detail, {
      ...scope,
      unit: "filial",
      id,
    }),
  ).rejects.toThrow();
});
