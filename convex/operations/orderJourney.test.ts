import { confirmFixtureOrder } from "./testConferenceFlow";
import { describe, expect, it } from "vitest";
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
  const sent = await t.mutation(api.catalog.requests.submit, submit);
  expect(await t.mutation(api.catalog.requests.submit, submit)).toEqual(sent);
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
