import { makeFunctionReference } from "convex/server";
import { sessionDigest } from "../auth/sessionUtils";
import type { BasketOrder } from "./basketContracts";
import type { JourneyKey, OrderJourneyData, TurnChecklistsData } from "./orderJourneyContracts";
import { confirmFixtureOrder } from "./testConferenceFlow";
import { describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import type { FinanceAction } from "./financeContracts";
import type { DispatchAction } from "./dispatchContracts";
import type { BasketAction } from "./basketContracts";
import {
  cashHandoffDetail,
  cashHandoffChange,
} from "../../src/pages/operations/cashHandoffApi";

const modules = {
  "./operations/cashHandoff.ts": () => import("./cashHandoff"),
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./catalog/customerContexts.ts": () => import("../catalog/customerContexts"),
  "./catalog/bag.ts": () => import("../catalog/bag"),
  "./catalog/delivery.ts": () => import("../catalog/delivery"),
  "./catalog/requests.ts": () => import("../catalog/requests"),
  "./catalog/attendanceOrders.ts": () => import("../catalog/attendanceOrders"),
  "./catalog/preparation.ts": () => import("../catalog/preparation"),
  "./catalog/tracking.ts": () => import("../catalog/tracking"),
  "./operations/finance.ts": () => import("./finance"),
  "./operations/fulfillment.ts": () => import("./fulfillment"),
  "./operations/dispatch.ts": () => import("./dispatch"),
  "./operations/baskets.ts": () => import("./baskets"),
  "./operations/terminals.ts": () => import("./terminals"),
};
const page = { numItems: 20, cursor: null };
const nonce = (n: number) => n.toString(16).padStart(64, "0");

async function journey(
  method: "cash" | "credit" | "debit" | "pix",
  fulfillment: "delivery" | "pickup" = "delivery",
) {
  const t = convexTest(schema, modules);
  let operation = 100;
  async function person(code: string, role: string, n: number) {
    const id = await t.run((ctx) =>
      ctx.db.insert("operators", {
        operatorId: code,
        name: code,
        role,
        active: true,
        units: ["matriz"],
        pinHash: "pin_4826",
      }),
    );
    const credential = nonce(n);
    await t.mutation(api.auth.operators.loginOperator, {
      operatorId: code,
      pinHash: "pin_4826",
      credential,
    });
    return { id, credential };
  }
  const owner = await person("Proprietária fictícia", "proprietaria", 1);
  const attendant = await person("Atendente fictício", "atendente", 2);
  const cashier = await person("Caixa fictício", "caixa", 3);
  const courier = await person("Entregador fictício", "delivery", 4);
  const scope = {
    credential: attendant.credential,
    unit: "matriz" as const,
    mode: "atendimento" as const,
  };
  const cashierScope = {
    ...scope,
    credential: cashier.credential,
    mode: "caixa" as const,
  };
  const courierScope = {
    ...scope,
    credential: courier.credential,
    mode: "delivery" as const,
  };
  const ownerScope = { ...scope, credential: owner.credential };
  await t.run(async (ctx) => {
    for (const [name, slug, key, price, description] of [
      ["Lanches", "lanches", "misto", 9, "Pão, presunto e queijo."],
      ["Bebidas", "bebidas", "guarana", 6, "Refrigerante pronto."],
    ] as const) {
      const categoryId = await ctx.db.insert("categories", {
        name,
        slug,
        icon: "food",
        active: true,
        order: 1,
      });
      await ctx.db.insert("products", {
        categoryId,
        documentKey: key,
        name: key === "misto" ? "Misto Quente" : "Guaraná",
        description,
        basePrice: price,
        priceStatus: "confirmado",
        active: true,
        featured: false,
        ...(key === "guarana" ? { origin: "revendido" } : {}),
      });
    }
  });
  const customer = nonce(10);
  const context = await t.mutation(api.catalog.customerContexts.open, {
    credential: customer,
    initialData: {
      contact: { name: "Cliente fictício", phone: "69999990000" },
      addresses: [
        {
          id: "home",
          logradouro: "Rua fictícia",
          numero: "10",
          bairro: "Centro",
          complemento: "",
          referencia: "",
        },
      ],
      selectedAddressId: "home",
    },
  });
  const items = ["misto", "guarana"].map((key) => ({
    itemKey: key,
    productKey: key,
    quantity: 1,
    optionKey: null,
    legacySizeIndex: null,
    complements: [],
    upgradeKey: null,
    note: key === "misto" ? "Bem tostado" : "",
    expectedUnitCents: key === "misto" ? 900 : 600,
    pizza: null,
  }));
  const preview = (await t.query(api.catalog.bag.preview, {
    credential: customer,
    items,
  }))!;
  const bag = await t.mutation(api.catalog.bag.quote, {
    credential: customer,
    requestId: nonce(++operation),
    expectedContextVersion: context.version,
    items,
    confirm: true,
    expectedConditionsHash: preview.conditionsHash,
  });
  const destination = {
    credential: customer,
    fulfillment,
    addressId: fulfillment === "delivery" ? "home" : null,
  };
  const deliveryPreview = (await t.query(
    api.catalog.delivery.preview,
    destination,
  ))!;
  const delivery = await t.mutation(api.catalog.delivery.quote, {
    ...destination,
    requestId: nonce(++operation),
    expectedContextVersion: context.version,
    confirm: true,
    expectedRatesVersion: deliveryPreview.ratesVersion,
    expectedAmountCents: deliveryPreview.amountCents,
  });
  const submit = {
    credential: customer,
    operationId: nonce(++operation),
    expectedContextVersion: context.version,
    bagQuoteId: bag.quoteId,
    deliveryQuoteId: delivery.quoteId,
    expectedTotalCents: bag.subtotalCents! + delivery.amountCents,
    payment: {
      method,
      cashChange: method === "cash" ? ("change" as const) : null,
      cashTenderCents: method === "cash" ? 2000 : null,
    },
  };
  // This fixture also exercises historical pay-on-receipt Pix orders.
  const submission = method === "pix" ? { ...submit, payment: { ...submit.payment, method: "debit" as const } } : submit;
  const sent = await t.mutation(api.catalog.requests.submit, submission);
  expect(await t.mutation(api.catalog.requests.submit, submission)).toEqual(sent);
  if (method === "pix") await t.run(async ctx => {
    const request = (await ctx.db.get(sent.requestId))!;
    await ctx.db.patch(request._id, { payment: { ...request.payment, method: "pix" } });
  });
  const order = { kind: "catalog" as const, requestId: sent.requestId };
  const history = () =>
    t.query(api.catalog.tracking.customerHistory, {
      credential: customer,
      paginationOpts: page,
    });
  expect((await history())!.page[0].stage).toBe("submitted");
  const acceptance = {
    ...scope,
    requestId: sent.requestId,
    expectedVersion: 1,
  };
  const accepted = await t.mutation(
    api.catalog.attendanceOrders.accept,
    acceptance,
  );
  expect(
    await t.mutation(api.catalog.attendanceOrders.accept, acceptance),
  ).toEqual(accepted);
  const requestSnapshot = await t.run((ctx) => ctx.db.get(sent.requestId));
  const operational = await t.run((ctx) => ctx.db.get(accepted.orderId));
  expect(operational!.routes.map((row) => [row.itemKey, row.sector])).toEqual([
    ["misto", "cozinha"],
    ["guarana", "atendimento"],
  ]);
  expect((await history())!.page[0].stage).toBe("preparing");
  expect(operational?.workItems).toEqual([
    expect.objectContaining({ itemKey: "misto", state: "in_progress", version: 1 }),
    expect.objectContaining({ itemKey: "guarana", state: "in_progress", version: 1 }),
  ]);
  async function preparation(
    itemKey: string,
    sector: "cozinha" | "atendimento",
    action: "start" | "complete",
    expectedVersion: number,
  ) {
    const args = {
      credential: owner.credential,
      unit: "matriz" as const,
      mode:
        sector === "cozinha" ? ("producao" as const) : ("atendimento" as const),
      sector,
      orderId: accepted.orderId,
      itemKey,
      action,
      expectedVersion,
    };
    const result = await t.mutation(api.catalog.preparation.advance, args);
    expect(await t.mutation(api.catalog.preparation.advance, args)).toEqual(
      result,
    );
  }
  await preparation("guarana", "atendimento", "complete", 1);
  expect((await history())!.page[0].stage).toBe("preparing");
  await preparation("misto", "cozinha", "complete", 1);
  expect((await history())!.page[0].stage).toBe("separating");
  const conference = async (
    action: "claim" | "number" | "check" | "release",
    extras: { numbers?: string[]; key?: string; checked?: boolean } = {},
  ) => {
    const fixtureScope = {
      credential: owner.credential,
      unit: "matriz",
      order,
    };
    const data =
      action === "release"
        ? await confirmFixtureOrder(t, fixtureScope)
        : (await t.query(api.operations.fulfillment.detail, fixtureScope))!;
    return t.mutation(api.operations.fulfillment.change, {
      credential: owner.credential,
      unit: "matriz",
      order,
      action,
      expectedVersion: data.version,
      operationId: nonce(++operation),
      ...extras,
    });
  };
  await conference("claim");

  for (const item of (await t.query(api.operations.fulfillment.detail, {
    credential: owner.credential,
    unit: "matriz",
    order,
  }))!.items)
    await conference("check", { key: item.key, checked: true });
  if (method !== "cash" || fulfillment !== "delivery")
    await conference("release");
  else
    await confirmFixtureOrder(t, {
      credential: owner.credential,
      unit: "matriz",
      order,
    });
  if (method !== "cash" || fulfillment !== "delivery")
    expect((await history())!.page[0].stage).toBe(
      fulfillment === "pickup" ? "pickup_ready" : "ready",
    );
  const detail = () =>
    t.query(api.operations.finance.detail, { ...cashierScope, order });
  type FinanceExtra = Partial<
    Parameters<typeof t.mutation<typeof api.operations.finance.change>>[1]
  >;
  async function finance(
    action: FinanceAction,
    extra: FinanceExtra = {},
    personScope = cashierScope as {
      credential: string;
      unit: string;
      mode: "caixa" | "delivery" | "atendimento";
    },
  ) {
    if (action === "fund" && method === "cash" && fulfillment === "delivery") {
      const cash = (await t.query(cashHandoffDetail, {
        credential: cashierScope.credential,
        unit: "matriz",
        order,
      }))!;
      expect(extra.cashCents).toBe(cash.changeCents);
      const args = {
        credential: cashierScope.credential,
        unit: "matriz",
        order,
        action: "deliver" as const,
        expectedVersion: cash.version,
        fingerprint: cash.fingerprint,
        operationId: nonce(++operation),
      };
      const delivered = await t.mutation(cashHandoffChange, args);
      expect(await t.mutation(cashHandoffChange, args)).toEqual(delivered);
      const received = (await t.query(cashHandoffDetail, {
        credential: courierScope.credential,
        unit: "matriz",
        order,
      }))!;
      await t.mutation(cashHandoffChange, {
        credential: courierScope.credential,
        unit: "matriz",
        order,
        action: "receive",
        expectedVersion: received.version,
        fingerprint: received.fingerprint,
        operationId: nonce(++operation),
      });
      await conference("release");
      return delivered;
    }
    const current = await detail();
    const args = {
      ...personScope,
      order,
      action,
      expectedVersion: current.record?.version ?? 0,
      operationId: nonce(++operation),
      ...extra,
    };
    const result = await t.mutation(api.operations.finance.change, args);
    expect(await t.mutation(api.operations.finance.change, args)).toEqual(
      result,
    );
    return result;
  }
  async function dispatch(action: DispatchAction, expectedVersion: number) {
    if (action === "depart") {
      const detail = await t.query(api.operations.dispatch.detail, {
        ...courierScope,
        order,
      });
      await t.mutation(api.operations.dispatch.checkReceipt, {
          ...courierScope,
          order,
          expectedVersion: detail.dispatch!.version,
          expectedFingerprint: detail.handoff.fingerprint,
        });
      await t.mutation(api.operations.dispatch.confirmReceipt, {
        ...courierScope,
        order,
        expectedVersion: detail.dispatch!.version,
        expectedFingerprint: detail.handoff.fingerprint,
      });
    }
    const args = {
      ...(action === "assign" ? scope : courierScope),
      order,
      action,
      expectedVersion,
      operationId: nonce(++operation),
      ...(action === "assign" ? { courierId: courier.id } : {}),
    };
    const result = await t.mutation(api.operations.dispatch.change, args);
    expect(await t.mutation(api.operations.dispatch.change, args)).toEqual(
      result,
    );
  }
  async function basket(action: BasketAction, expectedVersion: number) {
    if (action === "issue") {
      const current = await t.query(api.operations.baskets.status, {
        credential: attendant.credential,
        unit: "matriz",
        order,
      });
      if (current.basket?.state === "in_use") return;
    }
    const args = {
      credential: attendant.credential,
      unit: "matriz",
      order,
      action,
      expectedVersion,
      operationId: nonce(++operation),
    };
    const result = await t.mutation(api.operations.baskets.change, args);
    expect(await t.mutation(api.operations.baskets.change, args)).toEqual(
      result,
    );
  }
  return {
    t,
    owner,
    scope,
    ownerScope,
    cashierScope,
    courierScope,
    courier,
    sent,
    order,
    history,
    requestSnapshot,
    detail,
    finance,
    dispatch,
    basket,
    async checkoutTerminal(brand: "Cielo" | "Sipag") {
      const placement = { credential: owner.credential, unit: "matriz" };
      const device = await t.mutation(api.operations.terminals.change, {
        ...placement,
        action: "save",
        expectedVersion: 0,
        operationId: nonce(++operation),
        identity: { name: "Maquineta fictícia", brand, terminalNumber: "TEST-ONLY", active: true },
      });
      const issued = await t.mutation(api.operations.terminals.change, {
        ...placement,
        terminalId: device.id,
        action: "issue",
        courierId: courier.id,
        expectedVersion: device.version,
        operationId: nonce(++operation),
      });
      return t.mutation(api.operations.terminals.change, {
        ...placement,
        credential: courier.credential,
        terminalId: device.id,
        action: "accept",
        expectedVersion: issued.version,
        operationId: nonce(++operation),
      });
    },
    next: () => nonce(++operation),
  };
}

describe("DEC-CATALOGO-287: jornada transversal com ações reais e banco isolado", () => {
  it("dinheiro: troco por pedido, diferença impede venda, recontagem e volta à loja encerram uma única vez", async () => {
    const f = await journey("cash");
    expect(f.sent.totalCents).toBe(1800);

    await f.dispatch("assign", 0);
    await f.finance("fund", { cashCents: 200 });
    await f.checkoutTerminal("Sipag");
    await f.dispatch("depart", 1);
    expect((await f.history())!.page[0].stage).toBe("en_route");
    await f.finance(
      "receive",
      { payment: { method: "cash", tenderCents: 2000, changeCents: 200 } },
      f.courierScope,
    );
    await f.dispatch("deliver", 2);
    expect((await f.detail()).completion.completed).toBe(false);
    await f.dispatch("return_store", 3);
    await f.finance("present", { cashCents: 2000 }, f.courierScope);
    await expect(
      f.finance("check", { cashCents: 2000 }, f.courierScope),
    ).rejects.toThrow("client_forbidden");
    await f.finance("check", {
      cashCents: 1900,
      note: "Diferença fictícia na contagem",
    });
    expect((await f.detail()).record!.checked!.differenceCents).toBe(-100);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderFinancialSales").collect()),
    ).toHaveLength(0);
    await f.finance("check", {
      cashCents: 2000,
      note: "Recontagem fictícia confirmada",
    });
    expect((await f.detail()).record!.state).toBe("finalized");

    expect((await f.detail()).record!.state).toBe("finalized");
    expect(
      await f.t.run((ctx) => ctx.db.query("orderFinancialSales").collect()),
    ).toHaveLength(1);
    expect(await f.t.run((ctx) => ctx.db.get(f.sent.requestId))).toEqual(
      f.requestSnapshot,
    );
    const finalized = await f.t.query(api.operations.finance.queue, {
      ...f.cashierScope,
      view: "finalized",
      paginationOpts: page,
    });
    expect(finalized.page.map((row) => row.order)).toEqual([f.order]);
  });

  it.each(["credit", "debit"] as const)(
    "%s: maquineta atribuída, confirmação manual, acerto e volta à loja sem captura bancária",
    async (method) => {
      const f = await journey(method);
      const device = await f.checkoutTerminal(method === "credit" ? "Cielo" : "Sipag");

      await f.dispatch("assign", 0);
      await f.dispatch("depart", 1);
      await f.finance(
        "receive",
        {
          payment: {
            method,
            equipmentId: device.id,
            equipmentVersion: device.version,
            reference: "CONFIRMACAO-FICTICIA",
          },
        },
        f.courierScope,
      );
      await f.dispatch("deliver", 2);
      expect((await f.detail()).completion.completed).toBe(false);
      await f.dispatch("return_store", 3);
      await f.t.mutation(api.operations.terminals.change, {
        credential: f.courierScope.credential,
        unit: "matriz",
        terminalId: device.id,
        action: "keep_for_outing",
        settlementOrder: f.order,
        expectedVersion: device.version,
        operationId: f.next(),
      });
      await f.finance("present", { cashCents: 0 }, f.courierScope);
      await f.finance("check", { cashCents: 0 });
      expect((await f.detail()).record!.receipt!.equipment).toMatchObject({
        holderId: f.courier.id,
        version: device.version,
        terminalNumber: "TEST-ONLY",
      });
      expect((await f.detail()).record!.state).toBe("finalized");

      expect((await f.detail()).record!.state).toBe("finalized");
      expect(
        await f.t.run((ctx) => ctx.db.query("orderFinancialSales").collect()),
      ).toHaveLength(1);
    },
  );

  it("Pix confirmado antes da saída: venda não implica entrega e nem volta à loja", async () => {
    const f = await journey("pix");

    await f.finance("receive", {
      payment: { method: "pix", reference: "CONFIRMACAO-MANUAL-FICTICIA" },
    });
    await f.finance("check", { cashCents: 0 });
    expect((await f.detail()).record!.state).toBe("settled");
    expect((await f.history())!.page[0].stage).toBe("ready");
    await f.dispatch("assign", 0);
    await f.dispatch("depart", 1);
    await f.dispatch("deliver", 2);
    expect((await f.detail()).completion.completed).toBe(false);
    const queue = {
      ...f.scope,
      origin: "catalog" as const,
      stage: "settlement" as const,
      paginationOpts: page,
    };
    expect((await f.t.query(api.operations.dispatch.journey, queue)).page).toEqual([]);
    expect((await f.t.query(api.operations.dispatch.journey, { ...queue, includeReturns: true }))
      .page.map(row => row.order)).toEqual([f.order]);
    await f.dispatch("return_store", 3);
    expect((await f.detail()).record!.state).toBe("finalized");

    expect((await f.detail()).record!.state).toBe("finalized");
    const events = await f.t.query(api.catalog.tracking.customerEvents, {
      credential: nonce(10),
      requestId: f.sent.requestId,
      paginationOpts: page,
    });
    expect(events!.page.map((row) => row.kind)).toEqual([
      "submitted",
      "accepted",
      "preparing",
      "separating",
      "ready",
      "en_route",
      "delivered",
    ]);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderFinancialSales").collect()),
    ).toHaveLength(1);
  });

  it("retirada: sem entrega cobrada, confirmação do recebimento e saída do produto encerram o atendimento", async () => {
    const f = await journey("pix", "pickup");
    expect(f.sent.totalCents).toBe(1500);
    await f.finance("receive", {
      payment: { method: "pix", reference: "CONFIRMACAO-FICTICIA" },
    });
    await f.finance("check", { cashCents: 0 });
    expect((await f.detail()).record!.state).toBe("settled");
    await f.finance("serve");
    expect((await f.detail()).record!.state).toBe("finalized");

    expect((await f.detail()).record!.state).toBe("finalized");
    expect(
      await f.t.run((ctx) => ctx.db.query("orderDispatches").collect()),
    ).toHaveLength(0);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderFinancialSales").collect()),
    ).toHaveLength(1);
  });
});

describe("DEC-ERP-722 — visão gerencial", () => {
  type Scope = { credential: string; unit: string; order: BasketOrder; view?: "pdv" };
  const detail = makeFunctionReference<"query", Scope, OrderJourneyData>("operations/orderJourney:detail");
  const turnPending = makeFunctionReference<"query", { credential: string; unit: string; refreshMinute: number }, TurnChecklistsData>("operations/orderJourney:turnPending");
  const review = makeFunctionReference<"mutation", Scope & {
    step: JourneyKey; cycle: number; expectedVersion: number; checked: boolean;
  }, null>("operations/orderJourney:review");
  const owner = "a".repeat(64);
  const counter = "b".repeat(64);
  const branch = "c".repeat(64);
  const opened = "2026-12-02T09:00:00Z";
  const sent = "2026-12-02T09:06:00Z";

  async function fixture() {
    const t = convexTest(schema, {
      "./_generated/server.js": () => import("../_generated/server.js"),
      "./operations/orderJourney.ts": () => import("./orderJourney"),
    });
    const operatorId = await t.run(async ctx => {
      let manager;
      for (const [credential, role, unit] of [
        [owner, "proprietaria", "matriz"], [counter, "atendente", "matriz"], [branch, "gerente", "filial-1"],
      ]) {
        const operatorRef = await ctx.db.insert("operators", {
          operatorId: credential[0], name: role === "proprietaria" ? "Ruth" : role,
          role, units: [unit], active: true, pinHash: "test",
        });
        await ctx.db.insert("operatorSessions", {
          credentialHash: await sessionDigest(credential), operatorRef, baseRole: role, units: [unit],
          authVersion: 0, createdAt: Date.now(), expiresAt: Date.now() + 60_000,
        });
        if (credential === owner) manager = operatorRef;
      }
      return manager!;
    });
    const order = (modalidadeAtendimento: string, status: string, unit = "matriz") => t.run(async ctx => {
      const pedidoId = await ctx.db.insert("pedidos", {
        numero: "000008", unit, canalOrigem: "balcao", modalidadeAtendimento, status, statusEntidade: "ativo",
        operadorAberturaId: operatorId, operadorAberturaNomeSnapshot: "Ruth", dataAbertura: opened,
        totalBruto: 27, totalLiquido: 27, ...(modalidadeAtendimento === "mesa" ? { mesaNumeroSnapshot: 4 } : {}),
      });
      if (status === "em_producao") await ctx.db.insert("eventosPedido", {
        pedidoId, unit, tipo: "pedido_enviado_producao", categoria: "operacional", operadorId: operatorId,
        operadorNomeSnapshot: "Ruth", timestamp: sent,
      });
      return { kind: "presencial" as const, pedidoId };
    });
    return { t, order };
  }

  it("DEC-ERP-722 adapta as etapas nos quatro canais e preserva datas reais", async () => {
    const f = await fixture();
    const scope = { credential: owner, unit: "matriz" };
    const delivery = await f.t.query(detail, { ...scope, order: await f.order("delivery", "em_producao") });
    expect(delivery).toMatchObject({ channel: "delivery", number: "000008", financial: "A receber", entryAt: Date.parse(opened) });
    expect(delivery.steps.map(step => [step.title, step.state])).toEqual([
      ["Entrada", "done"], ["Preparo", "current"], ["Conferência", "future"], ["Antes de sair", "future"],
      ["Entrega", "future"], ["Acerto", "future"],
    ]);
    expect(delivery.steps[0]).toMatchObject({ startAt: Date.parse(opened), endAt: Date.parse(sent), actor: "Ruth" });
    const table = await f.t.query(detail, { ...scope, order: await f.order("mesa", "pronto") });
    expect(table).toMatchObject({ channel: "tables", table: 4 });
    expect(table.steps.map(step => step.title)).toEqual(["Rodada", "Preparo", "Servido", "Fechamento"]);
    expect(table.steps[1].endAt).toBeNull();
    const sale = await f.order("consumo_local", "aberto", "filial-1");
    const local = { credential: branch, unit: "filial-1", order: sale };
    expect(await f.t.query(detail, local)).toMatchObject({
      channel: "counter", steps: [{ key: "sale", state: "current" }, { title: "Preparo e retirada" }, { key: "payment" }],
    });
    expect(await f.t.query(detail, { ...local, view: "pdv" })).toMatchObject({ channel: "pdv" });
    await expect(f.t.query(detail, { ...scope, order: sale })).rejects.toThrow(/client_forbidden/);
  });

  it("DEC-ERP-723 reúne somente pedidos em aberto e autorizados do turno", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-02T16:00:00Z"));
    try {
      const f = await fixture();
      const delivery = await f.order("delivery", "em_producao");
      const mesa = await f.order("mesa", "pronto");
      await f.order("consumo_local", "pago");
      await f.order("consumo_local", "aberto", "filial-1");
      const stale = await f.order("balcao", "aberto");
      await f.t.run(ctx => ctx.db.patch(stale.pedidoId, { dataAbertura: "2026-12-01T18:00:00Z" }));
      const scope = { credential: owner, unit: "matriz", refreshMinute: 0 };
      const { rows } = await f.t.query(turnPending, scope);
      expect(rows.map(row => row.order)).toEqual([mesa, delivery]);
      expect(rows.find(row => row.channel === "delivery")).toMatchObject({ canReview: true, step: { key: "preparation", pending: ["Conclusão do preparo"] } });
      expect((await f.t.query(turnPending, { ...scope, credential: counter })).rows.every(row => !row.canReview)).toBe(true);
      await expect(f.t.query(turnPending, { ...scope, credential: branch })).rejects.toThrow(/client_forbidden/);
    } finally { vi.useRealTimers(); }
  });

  it("DEC-ERP-722 audita revisão gerencial e rejeita revisão concorrente, fase antiga e operador sem permissão", async () => {
    const f = await fixture();
    const order = await f.order("delivery", "em_producao");
    const scope = { credential: owner, unit: "matriz", order };
    const request = { ...scope, step: "preparation" as const, cycle: Date.parse(sent), expectedVersion: 0, checked: true };
    expect(await f.t.query(detail, { ...scope, credential: counter })).toMatchObject({ canReview: false });
    await expect(f.t.mutation(review, { ...request, credential: counter })).rejects.toThrow(/client_forbidden/);
    await expect(f.t.mutation(review, { ...request, step: "entry" })).rejects.toThrow(/etapa/);
    await f.t.mutation(review, request);
    expect((await f.t.query(detail, scope)).steps[1].review).toMatchObject({ checked: true, version: 1, actor: "Ruth" });
    await expect(f.t.mutation(review, request)).rejects.toThrow(/conferência mudou/);
    await f.t.mutation(review, { ...request, expectedVersion: 1, checked: false });
    expect((await f.t.query(detail, scope)).steps[1].review).toMatchObject({ checked: false, version: 2 });
    expect(await f.t.run(ctx => ctx.db.query("dineInEvents").collect())).toMatchObject([
      { action: "journey_review", fact: { actor: { name: "Ruth" } } }, { action: "journey_review", fact: { actor: { name: "Ruth" } } },
    ]);
    await f.t.run(ctx => ctx.db.patch(order.pedidoId, { status: "pronto" }));
    await expect(f.t.mutation(review, { ...request, expectedVersion: 2 })).rejects.toThrow(/etapa/);
  });

  it("apresenta a nova rodada da mesa quando existem itens ainda não enviados", async () => {
    const f = await fixture();
    const order = await f.order("mesa", "pronto");
    const scope = { credential: owner, unit: "matriz", order };
    await f.t.run(async ctx => {
      const comandaId = await ctx.db.insert("presencialComandas", {
        unit: "matriz", pedidoId: order.pedidoId, tableKey: "4", state: "aberta", currentRound: 2, version: 4,
      });
      const first = await ctx.db.get(order.pedidoId);
      await ctx.db.insert("presencialRounds", {
        unit: "matriz", comandaId, number: 1, registeredAt: Date.parse(sent), registeredBy: first!.operadorAberturaId,
      });
      const roundId = await ctx.db.insert("presencialRounds", { unit: "matriz", comandaId, number: 2 });
      const categoryId = await ctx.db.insert("categories", { name: "Padaria", slug: "padaria", active: true, order: 1, icon: "cake" });
      const produtoId = await ctx.db.insert("products", { name: "Pão", active: true, categoryId, featured: false, saleUnit: "unidade" });
      await ctx.db.insert("itensPedido", {
        pedidoId: order.pedidoId, unit: "matriz", produtoId, presencialRoundId: roundId,
        nomeProdutoSnapshot: "Pão", precoProdutoSnapshot: 5, categoriaProdutoSnapshot: "Padaria",
        quantidade: 1, subtotal: 5, statusProducao: "pendente", statusEntidade: "ativo",
        dataAdicionado: "2026-12-02T09:20:00Z",
      });
    });
    const [round, preparation] = (await f.t.query(detail, scope)).steps;
    expect(round).toMatchObject({ state: "current", startAt: Date.parse("2026-12-02T09:20:00Z"), pending: ["Registro da rodada"] });
    expect(round.facts).toContainEqual({ label: "Rodada 1 registrada", at: Date.parse(sent), actor: "Ruth" });
    expect(preparation.state).toBe("future");
  });

  it("registra ocorrência na etapa presencial uma única vez e conserva data e autoria", async () => {
    const { t, order } = await fixture();
    const command = makeFunctionReference<"mutation", Scope & {
      step: JourneyKey; cycle: number; reason: string; operationId: string;
    }, null>("operations/orderJourney:report");
    const scope = { credential: owner, unit: "matriz", order: await order("mesa", "aberto") };
    const args = { ...scope, step: "round" as const, cycle: Date.parse(opened), operationId: "f".repeat(64), reason: "Conferir observação da mesa" };
    await expect(t.mutation(command, { ...args, credential: counter })).rejects.toThrow(/client_forbidden/);
    await t.mutation(command, args);
    await t.mutation(command, args);
    expect((await t.query(detail, scope)).steps[0].occurrences).toMatchObject([
      { label: args.reason, at: expect.any(Number), actor: "Ruth" },
    ]);
  });
});
