import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import { api } from "../_generated/api";
import schema from "../schema";
import type { BagInput } from "../catalog/bagContracts";
import { dispatchKey } from "../operations/dispatchContracts";

const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./auth/sessions.ts": () => import("../auth/sessions"),
  "./catalog/customerContexts.ts": () => import("../catalog/customerContexts"),
  "./catalog/bag.ts": () => import("../catalog/bag"),
  "./catalog/delivery.ts": () => import("../catalog/delivery"),
  "./catalog/requests.ts": () => import("../catalog/requests"),
  "./dashboard/summary.ts": () => import("./summary"),
  "./catalog/tracking.ts": () => import("../catalog/tracking"),
  "./catalog/attendanceOrders.ts": () => import("../catalog/attendanceOrders"),
  "./catalog/preparation.ts": () => import("../catalog/preparation"),
};
const customer = "a".repeat(64),
  other = "b".repeat(64);
const operatorCredential = "c".repeat(64),
  pinHash = "pin_4826";
const access = {
  credential: operatorCredential,
  unit: "matriz" as const,
  mode: "atendimento" as const,
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");
const initialData = {
  contact: { name: "Cliente fictício", phone: "69999990000" },
  addresses: [
    {
      id: "address",
      logradouro: "Rua Um",
      numero: "10",
      bairro: "Centro",
      complemento: "",
      referencia: "",
    },
  ],
  selectedAddressId: "address",
};
type Db = ReturnType<typeof convexTest>;
async function fixture(role = "gerente", units = ["matriz"]) {
  const t = convexTest(schema, modules);
  const { operatorId, productId } = await t.run(async (ctx) => {
    const operatorId = await ctx.db.insert("operators", {
      operatorId: "test-operator",
      name: "Colaborador fictício",
      role,
      units,
      pinHash,
      active: true,
    });
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "food",
      active: true,
      order: 1,
    });
    const productId = await ctx.db.insert("products", {
      categoryId,
      name: "Misto Quente",
      description: "Pão, presunto e queijo.",
      documentKey: "tracking-misto",
      price: 9,
      basePrice: 9,
      priceStatus: "confirmado",
      active: true,
      featured: false,
    });
    return { operatorId, productId };
  });
  await t.mutation(api.auth.operators.loginOperator, {
    operatorId: "test-operator",
    pinHash,
    credential: operatorCredential,
  });
  await t.mutation(api.catalog.customerContexts.open, {
    credential: customer,
    initialData,
  });
  await t.mutation(api.catalog.customerContexts.open, {
    credential: other,
    initialData: {
      ...initialData,
      contact: { ...initialData.contact, name: "Outra pessoa" },
    },
  });
  return { t, operatorId, productId };
}
async function submit(t: Db, n = 1, token = customer, pickup = false) {
  const context = (await t.query(api.catalog.customerContexts.read, {
    credential: token,
  }))!;
  const item: BagInput = {
    itemKey: "misto",
    productKey: "tracking-misto",
    quantity: 2,
    optionKey: null,
    legacySizeIndex: null,
    complements: [],
    upgradeKey: null,
    note: "Bem tostado",
    expectedUnitCents: 900,
    pizza: null,
  };
  const projected = (await t.query(api.catalog.bag.preview, {
    credential: token,
    items: [item],
  }))!;
  const bag = await t.mutation(api.catalog.bag.quote, {
    credential: token,
    requestId: nonce(n * 10),
    expectedContextVersion: context.version,
    items: [item],
    confirm: true,
    expectedConditionsHash: projected.conditionsHash,
  });
  const fulfillment = pickup ? ("pickup" as const) : ("delivery" as const);
  const addressId = pickup ? null : context.selectedAddressId;
  const destination = (await t.query(api.catalog.delivery.preview, {
    credential: token,
    fulfillment,
    addressId,
  }))!;
  const delivery = await t.mutation(api.catalog.delivery.quote, {
    credential: token,
    requestId: nonce(n * 10 + 1),
    expectedContextVersion: context.version,
    fulfillment,
    addressId,
    confirm: true,
    expectedRatesVersion: destination.ratesVersion,
    expectedAmountCents: destination.amountCents,
  });
  return t.mutation(api.catalog.requests.submit, {
    credential: token,
    operationId: nonce(n * 10 + 2),
    expectedContextVersion: context.version,
    bagQuoteId: bag.quoteId,
    deliveryQuoteId: delivery.quoteId,
    expectedTotalCents: bag.subtotalCents! + delivery.amountCents,
    payment: { method: "credit", cashChange: null, cashTenderCents: null },
  });
}
describe("DEC-CATALOGO-257 — resumos por origem", () => {
  it("conta pedido online uma vez e acompanha aceite e preparo sem misturar presencial", async () => {
    const { t } = await fixture();
    const request = await submit(t);
    const query = () =>
      t.query(api.dashboard.summary.orders, {
        credential: operatorCredential,
        unit: "matriz",
      });
    expect((await query()).catalog).toMatchObject({
      recebido: 1,
      aceito: 0,
      emPreparo: 0,
      pronto: 0,
    });
    const accepted = await t.mutation(api.catalog.attendanceOrders.accept, {
      ...access,
      requestId: request.requestId,
      expectedVersion: 1,
    });
    const afterAcceptance = (await query()).catalog;
    expect(afterAcceptance).toMatchObject({
      recebido: 0,
      pronto: 0,
    });
    expect(afterAcceptance.aceito + afterAcceptance.emPreparo).toBe(1);
    await t.run((ctx) =>
      ctx.db.patch(accepted.orderId, { preparationStartedAt: Date.now() }),
    );
    expect((await query()).catalog).toMatchObject({
      recebido: 0,
      aceito: 0,
      emPreparo: 1,
    });
    await t.run((ctx) =>
      ctx.db.patch(accepted.orderId, { preparationReadyAt: Date.now() }),
    );
    const result = await query();
    expect(result.catalog).toMatchObject({
      emPreparo: 0,
      pronto: 1,
      limited: false,
    });
    expect(result.presencial).toEqual({
      aberto: 0,
      emPreparo: 0,
      pronto: 0,
      entregue: 0,
      concluido: 0,
      limited: false,
    });
    expect(JSON.stringify(result)).not.toContain("phone");
    expect(JSON.stringify(result)).not.toContain("69999990000");
  });
  it("DEC589 conta Catálogo e PDV uma vez em Entrega, Volta à loja e Acerto", async () => {
    const { t, operatorId } = await fixture();
    const request = await submit(t);
    const accepted = await t.mutation(api.catalog.attendanceOrders.accept, {
      ...access,
      requestId: request.requestId,
      expectedVersion: 1,
    });
    const departure = {
      at: Date.now(),
      actor: { operatorId, name: "Entregador fictício", role: "delivery" },
    };
    const routes = await t.run(async (ctx) => {
      await ctx.db.patch(accepted.orderId, {
        preparationReadyAt: departure.at,
        conferenceRequired: false,
      });
      const pedidoId = await ctx.db.insert("pedidos", {
        unit: "matriz",
        numero: "PDV-589",
        canalOrigem: "balcao",
        modalidadeAtendimento: "delivery",
        status: "pronto",
        statusEntidade: "ativo",
        operadorAberturaId: operatorId,
        operadorAberturaNomeSnapshot: "Fictício",
        totalBruto: 10,
        totalLiquido: 10,
        dataAbertura: new Date(departure.at).toISOString(),
      });
      return Promise.all([
        { kind: "catalog", requestId: request.requestId } as const,
        { kind: "presencial", pedidoId } as const,
      ].map((order) => ctx.db.insert("orderDispatches", {
        unit: "matriz",
        order,
        orderKey: dispatchKey(order),
        state: "en_route",
        version: 2,
        assignedTo: operatorId,
        assignedName: departure.actor.name,
        assigned: departure,
        departed: departure,
        returnOpen: true,
      })));
    });
    const counts = async () => (await t.query(api.dashboard.summary.orders, {
      credential: operatorCredential,
      unit: "matriz",
    })).catalog;

    expect(await counts()).toMatchObject({ entrega: 2, voltaLoja: 0, acerto: 0 });
    const delivered = { ...departure, at: departure.at + 1 };
    await t.run(async (ctx) => {
      for (const id of routes) await ctx.db.patch(id, { state: "delivered", delivered });
    });
    expect(await counts()).toMatchObject({ entrega: 0, voltaLoja: 2, acerto: 0 });
    await t.run(async (ctx) => {
      for (const id of routes) {
        await ctx.db.patch(id, {
          storeReturn: { ...delivered, at: delivered.at + 1 },
          returnOpen: false,
        });
      }
    });
    expect(await counts()).toMatchObject({ entrega: 0, voltaLoja: 0, acerto: 2 });
  });
  it("classifica balcão e mesas e preserva separação de outras origens e unidades", async () => {
    const { t, operatorId, productId } = await fixture("gerente", [
      "matriz",
      "filial-1",
    ]);
    await t.run(async (ctx) => {
      const base = {
        unit: "matriz",
        canalOrigem: "balcao",
        modalidadeAtendimento: "consumo_local",
        statusEntidade: "ativo",
        operadorAberturaId: operatorId,
        operadorAberturaNomeSnapshot: "Fictício",
        totalBruto: 10,
        totalLiquido: 10,
        dataAbertura: "2026-10-06T12:00:00Z",
      };
      for (const [index, row] of [
        { status: "aberto" },
        { status: "enviado_producao" },
        {
          status: "em_producao",
          canalOrigem: "garcom",
          modalidadeAtendimento: "mesa",
        },
        { status: "pronto" },
        { status: "cancelado" },
        { status: "pronto", modalidadeAtendimento: "delivery" },
        { status: "pronto", canalOrigem: "whatsapp" },
        { status: "pronto", unit: "filial-1" },
      ].entries()) {
        const pedidoId = await ctx.db.insert("pedidos", {
          ...base,
          numero: "TEST-" + index,
          ...row,
        });
        await ctx.db.insert("itensPedido", {
          pedidoId,
          unit: row.unit ?? "matriz",
          produtoId: productId,
          nomeProdutoSnapshot: "Misto Quente",
          categoriaProdutoSnapshot: "Lanches",
          precoProdutoSnapshot: 10,
          quantidade: 1,
          subtotal: 10,
          statusEntidade: "ativo",
          statusProducao: "aguardando",
          dataAdicionado: base.dataAbertura,
        });
      }
    });
    const result = await t.query(api.dashboard.summary.orders, {
      credential: operatorCredential,
      unit: "matriz",
    });
    expect(result.presencial).toEqual({
      aberto: 1,
      emPreparo: 2,
      pronto: 1,
      entregue: 0,
      concluido: 0,
      limited: false,
    });
    expect(result.balcao).toEqual({
      aberto: 1,
      emPreparo: 1,
      pronto: 1,
      entregue: 0,
      concluido: 0,
      limited: false,
    });
    expect(result.mesas).toEqual({
      aberto: 0,
      emPreparo: 1,
      pronto: 0,
      entregue: 0,
      concluido: 0,
      limited: false,
    });
    const filial = await t.query(api.dashboard.summary.orders, {
      credential: operatorCredential,
      unit: "filial-1",
    });
    expect(filial.presencial.pronto).toBe(1);
    expect(filial.balcao.pronto).toBe(1);
    expect(filial.mesas.pronto).toBe(0);
    expect(filial.catalog).toMatchObject({
      available: false,
      recebido: 0,
      pronto: 0,
    });
  });
  it("nega consultas a outro perfil e unidade e não inventa contagens para banco vazio", async () => {
    const manager = await fixture();
    const empty = await manager.t.query(api.dashboard.summary.orders, {
      credential: operatorCredential,
      unit: "matriz",
    });
    expect(empty.catalog).toMatchObject({
      recebido: 0,
      aceito: 0,
      emPreparo: 0,
      pronto: 0,
    });
    expect(empty.balcao).toEqual({
      aberto: 0,
      emPreparo: 0,
      pronto: 0,
      entregue: 0,
      concluido: 0,
      limited: false,
    });
    expect(empty.mesas).toEqual(empty.balcao);
    await expect(
      manager.t.query(api.dashboard.summary.orders, {
        credential: operatorCredential,
        unit: "filial-1",
      }),
    ).rejects.toThrow("Acesso negado");
    await expect(
      manager.t.query(api.dashboard.summary.orders, {
        credential: "0".repeat(64),
        unit: "matriz",
      }),
    ).rejects.toThrow("Não autenticado");
    const staff = await fixture("atendente");
    await expect(
      staff.t.query(api.dashboard.summary.orders, {
        credential: operatorCredential,
        unit: "matriz",
      }),
    ).rejects.toThrow("Acesso negado");
  });
  it("declara contagem mínima quando o orçamento da consulta é ultrapassado", async () => {
    const { t, operatorId, productId } = await fixture();
    await t.run(async (ctx) => {
      for (let index = 0; index < 501; index++) {
        const pedidoId = await ctx.db.insert("pedidos", {
          unit: "matriz",
          numero: "LIMIT-" + index,
          canalOrigem: "balcao",
          modalidadeAtendimento: "consumo_local",
          status: "aberto",
          statusEntidade: "ativo",
          operadorAberturaId: operatorId,
          operadorAberturaNomeSnapshot: "Fictício",
          totalBruto: 10,
          totalLiquido: 10,
          dataAbertura: "2026-10-06T12:00:00Z",
        });
        await ctx.db.insert("itensPedido", {
          pedidoId,
          unit: "matriz",
          produtoId: productId,
          nomeProdutoSnapshot: "Misto Quente",
          categoriaProdutoSnapshot: "Lanches",
          precoProdutoSnapshot: 10,
          quantidade: 1,
          subtotal: 10,
          statusEntidade: "ativo",
          statusProducao: "aguardando",
          dataAdicionado: "2026-10-06T12:00:00Z",
        });
      }
    });
    const result = await t.query(api.dashboard.summary.orders, {
      credential: operatorCredential,
      unit: "matriz",
    });
    expect(result.presencial).toMatchObject({ aberto: 500, limited: true });
    expect(result.balcao).toMatchObject({ aberto: 500, limited: true });
    expect(result.mesas).toMatchObject({ aberto: 0, limited: true });
  });
});

describe("DEC-CATALOGO-263: indicador de trabalho da Cozinha", () => {
  it("conta pedidos distintos, mantém origens/unidades e não grava ao consultar", async () => {
    const { t, operatorId, productId } = await fixture("gerente", [
      "matriz",
      "filial-1",
    ]);
    const sent = await submit(t);
    await t.mutation(api.catalog.attendanceOrders.accept, {
      ...access,
      requestId: sent.requestId,
      expectedVersion: 1,
    });
    await t.run(async (ctx) => {
      const base = {
        numero: "PRES",
        unit: "matriz",
        canalOrigem: "garcom",
        modalidadeAtendimento: "mesa",
        status: "em_producao",
        statusEntidade: "ativo",
        operadorAberturaId: operatorId,
        operadorAberturaNomeSnapshot: "Fictício",
        totalBruto: 18,
        totalLiquido: 18,
        dataAbertura: "2026-10-06T12:00:00Z",
      };
      for (const [overrides, sector] of [
        [{}, "cozinha"],
        [{ unit: "filial-1" }, "cozinha"],
        [{ canalOrigem: "whatsapp" }, "cozinha"],
        [{ status: "pago" }, "cozinha"],
        [{}, "atendimento"],
      ] as const) {
        const pedidoId = await ctx.db.insert("pedidos", {
          ...base,
          ...overrides,
        });
        for (let index = 0; index < 2; index++)
          await ctx.db.insert("itensPedido", {
            pedidoId,
            unit: overrides.unit ?? "matriz",
            produtoId: productId,
            nomeProdutoSnapshot: "Misto",
            precoProdutoSnapshot: 9,
            categoriaProdutoSnapshot: "Lanches",
            quantidade: 1,
            subtotal: 9,
            statusProducao: "em_producao",
            statusEntidade: "ativo",
            dataAdicionado: "2026-10-06T12:00:00Z",
            presencialWorkSector: sector,
          });
      }
    });
    const before = await t.run(async (ctx) => ({
      orders: await ctx.db.query("pedidos").collect(),
      items: await ctx.db.query("itensPedido").collect(),
      catalog: await ctx.db.query("catalogOperationalOrders").collect(),
    }));
    const result = await t.query(api.dashboard.summary.productionPending, {
      credential: operatorCredential,
      unit: "matriz",
    });
    expect(result).toEqual({ catalog: 1, presencial: 1 });
    expect(
      await t.query(api.dashboard.summary.productionPending, {
        credential: operatorCredential,
        unit: "filial-1",
      }),
    ).toEqual({ catalog: 0, presencial: 1 });
    expect(
      await t.run(async (ctx) => ({
        orders: await ctx.db.query("pedidos").collect(),
        items: await ctx.db.query("itensPedido").collect(),
        catalog: await ctx.db.query("catalogOperationalOrders").collect(),
      })),
    ).toEqual(before);
    expect(JSON.stringify(result)).not.toMatch(/cpf|phone|credential|Cliente/);
  });
  it.each(["atendente", "caixa", "delivery", "estoque"])(
    "nega indicador de produção a %s",
    async (role) => {
      const { t } = await fixture(role);
      await expect(
        t.query(api.dashboard.summary.productionPending, {
          credential: operatorCredential,
          unit: "matriz",
        }),
      ).rejects.toThrow("client_forbidden");
    },
  );
  it("permite Produção somente na sua unidade e rejeita sessão revogada", async () => {
    const { t } = await fixture("producao", ["filial-1"]);
    expect(
      await t.query(api.dashboard.summary.productionPending, {
        credential: operatorCredential,
        unit: "filial-1",
      }),
    ).toEqual({ catalog: 0, presencial: 0 });
    for (const unit of ["matriz", "*", ""])
      await expect(
        t.query(api.dashboard.summary.productionPending, {
          credential: operatorCredential,
          unit,
        }),
      ).rejects.toThrow("client_forbidden");
    await t.mutation(api.auth.sessions.revoke, {
      credential: operatorCredential,
    });
    await expect(
      t.query(api.dashboard.summary.productionPending, {
        credential: operatorCredential,
        unit: "filial-1",
      }),
    ).rejects.toThrow("client_unauthenticated");
  });
});

describe("DEC-CATALOGO-651: cartão Produção do gerente", () => {
  it("soma quantidades da cozinha por canal e abre o pedido com seus itens prontos", async () => {
    const { t, productId, operatorId } = await fixture("gerente", ["matriz", "filial-1"]);
    const request = await submit(t);
    const accepted = await t.mutation(api.catalog.attendanceOrders.accept, {
      ...access, requestId: request.requestId, expectedVersion: 1,
    });
    const { table, delivery } = await t.run(async (ctx) => {
      const catalog = (await ctx.db.get(accepted.orderId))!;
      const original = catalog.receipt.bag.items[0];
      const ready = { ...original, itemKey: "ready", quantity: 1, name: "Lanche pronto" };
      const drink = { ...original, itemKey: "drink", quantity: 9, name: "Bebida" };
      await ctx.db.patch(catalog._id, {
        receipt: { ...catalog.receipt, bag: { ...catalog.receipt.bag, items: [original, ready, drink] } },
        routes: [catalog.routes[0],
          { ...catalog.routes[0], itemKey: ready.itemKey, quantity: ready.quantity, name: ready.name },
          { ...catalog.routes[0], itemKey: drink.itemKey, quantity: drink.quantity, name: drink.name, sector: "atendimento" },
        ],
        workItems: [
          { itemKey: original.itemKey, state: "in_progress", version: 1 },
          { itemKey: ready.itemKey, state: "complete", version: 2 },
          { itemKey: drink.itemKey, state: "pending", version: 0 },
        ],
      });
      const base = {
        unit: "matriz", numero: "000052", canalOrigem: "garcom", modalidadeAtendimento: "mesa",
        status: "em_producao", statusEntidade: "ativo", operadorAberturaId: operatorId,
        operadorAberturaNomeSnapshot: "Fictício", totalBruto: 10, totalLiquido: 10,
        dataAbertura: "2026-10-06T12:00:00Z",
      };
      const table = await ctx.db.insert("pedidos", { ...base, mesaNumeroSnapshot: 4 });
      const delivery = await ctx.db.insert("pedidos", { ...base, numero: "000053", canalOrigem: "balcao", modalidadeAtendimento: "delivery" });
      const cancelled = await ctx.db.insert("pedidos", { ...base, status: "cancelado" });
      const otherUnit = await ctx.db.insert("pedidos", { ...base, numero: "000061", unit: "filial-1" });
      for (const [pedidoId, quantidade, statusProducao, presencialWorkSector, unit] of [
        [table, 2, "em_producao", "cozinha", "matriz"],
        [table, 1, "em_producao", "cozinha", "matriz"],
        [table, 3, "pronto", "cozinha", "matriz"],
        [table, 8, "em_producao", "atendimento", "matriz"],
        [delivery, 4, "em_producao", "cozinha", "matriz"],
        [cancelled, 8, "em_producao", "cozinha", "matriz"],
        [otherUnit, 7, "em_producao", "cozinha", "filial-1"],
      ] as const) {
        await ctx.db.insert("itensPedido", {
          pedidoId, unit, produtoId: productId, nomeProdutoSnapshot: "Misto quente",
          precoProdutoSnapshot: 9, categoriaProdutoSnapshot: "Lanches", quantidade,
          subtotal: quantidade * 9, statusProducao, presencialWorkSector,
          statusEntidade: "ativo", dataAdicionado: base.dataAbertura,
          observacaoItem: "Cortar ao meio",
        });
      }
      return { table, delivery };
    });
    const scope = { credential: operatorCredential, unit: "matriz" };
    const data = await t.query(api.dashboard.summary.managerProduction, scope);
    expect(data.delivery).toMatchObject({ items: 6, limited: false });
    expect(data.delivery.orders).toHaveLength(2);
    expect(data.delivery.orders).toContainEqual(expect.objectContaining({ order: { kind: "pdv", id: delivery }, items: 4 }));
    expect(data.presencial).toMatchObject({ items: 3, orders: [{ order: { kind: "pdv", id: table }, place: "Mesa 04", items: 3 }] });
    const online = await t.query(api.dashboard.summary.managerProductionOrder, { ...scope, order: { kind: "catalog", id: accepted.orderId } });
    expect(online).toMatchObject([
      { quantity: 2, ready: false, recipe: { note: "Bem tostado" } },
      { quantity: 1, ready: true, name: "Lanche pronto" },
    ]);
    const physical = await t.query(api.dashboard.summary.managerProductionOrder, { ...scope, order: { kind: "pdv", id: table } });
    expect(physical).toHaveLength(3);
    expect(physical?.[0].recipe.note).toBe("Cortar ao meio");
    const branch = { ...scope, unit: "filial-1" };
    expect(await t.query(api.dashboard.summary.managerProduction, branch)).toMatchObject({ delivery: { items: 0 }, presencial: { items: 7 } });
    expect(await t.query(api.dashboard.summary.managerProductionOrder, { ...branch, order: { kind: "pdv", id: table } })).toBeNull();
    expect(JSON.stringify({ data, online, physical })).not.toMatch(/cpf|phone|credential|Cliente fictício/);
  });
  it("reserva as duas consultas ao gerente ou dono da unidade", async () => {
    const { t } = await fixture("producao");
    const scope = { credential: operatorCredential, unit: "matriz" };
    await expect(t.query(api.dashboard.summary.managerProduction, scope)).rejects.toThrow("Acesso negado");
    const owner = await fixture("proprietario");
    await expect(owner.t.query(api.dashboard.summary.managerProduction, scope)).resolves.toMatchObject({ delivery: { items: 0 }, presencial: { items: 0 } });
    await expect(owner.t.query(api.dashboard.summary.managerProduction, { ...scope, unit: "filial-1" })).rejects.toThrow("Você não pertence");
  });
});

describe("DEC434 — Delivery desde o vínculo ao setor", () => {
  it("conta PDV aberto/reaberto e preparo nas mesmas etapas do Atendimento sem misturar setores", async () => {
    const { t, operatorId, productId } = await fixture();
    const pedidoId = await t.run(async (ctx) => {
      const base = {
        unit: "matriz",
        canalOrigem: "balcao",
        modalidadeAtendimento: "delivery",
        conferenceRequired: true,
        status: "aberto",
        statusEntidade: "ativo",
        operadorAberturaId: operatorId,
        operadorAberturaNomeSnapshot: "Fictício",
        totalBruto: 10,
        totalLiquido: 10,
        dataAbertura: "2026-10-22T12:00:00Z",
      };
      const id = await ctx.db.insert("pedidos", { ...base, numero: "PDV-434" });
      await ctx.db.insert("itensPedido", {
        pedidoId: id,
        unit: "matriz",
        produtoId: productId,
        nomeProdutoSnapshot: "Misto Quente",
        categoriaProdutoSnapshot: "Lanches",
        precoProdutoSnapshot: 10,
        quantidade: 1,
        subtotal: 10,
        statusEntidade: "ativo",
        statusProducao: "aguardando",
        dataAdicionado: base.dataAbertura,
      });
      await ctx.db.insert("pedidos", {
        ...base,
        numero: "SEM-SETOR",
        modalidadeAtendimento: "",
      });
      await ctx.db.insert("pedidos", {
        ...base,
        numero: "ENCOMENDA",
        encomenda: {
          dueAt: 1,
          version: 1,
          details: { flavors: "", measure: "", decoration: "", note: "" },
        },
      });
      return id;
    });
    for (const [status, received, preparing, ready] of [
      ["aberto", 1, 0, 0],
      ["reaberto", 1, 0, 0],
      ["enviado_producao", 0, 1, 0],
      ["em_producao", 0, 1, 0],
      ["pronto", 0, 0, 1],
      ["cancelado", 0, 0, 0],
    ] as const) {
      await t.run((ctx) => ctx.db.patch(pedidoId, { status }));
      const before = await t.run((ctx) => ctx.db.get(pedidoId));
      const result = await t.query(api.dashboard.summary.orders, {
        credential: operatorCredential,
        unit: "matriz",
      });
      const internal = await t.query(
        api.catalog.tracking.operatorDashboard,
        access,
      );
      expect(result.catalog).toMatchObject({
        recebido: received,
        aceito: 0,
        emPreparo: preparing,
        pronto: ready,
        entrega: 0,
        concluido: 0,
      });
      expect(internal).toMatchObject({
        received,
        preparing,
        ready,
        delivery: 0,
        completed: 0,
      });
      expect(result.balcao.aberto + result.mesas.aberto).toBe(0);
      expect(await t.run((ctx) => ctx.db.get(pedidoId))).toEqual(before);
    }
  });
});
