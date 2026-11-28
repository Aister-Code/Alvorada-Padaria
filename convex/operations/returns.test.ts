import { confirmFixtureOrder } from "./testConferenceFlow";
import { beforeAll, describe, expect, it } from "vitest";
import { convexTest, type TestConvex } from "convex-test";
import { anyApi, type ApiFromModules } from "convex/server";
import { api } from "../_generated/api";
import schema from "../schema";
import type * as returnsModule from "./returns";
import type { BasketOrder } from "./basketContracts";
import { ensureRegistry } from "../clients/registry";
import { conferenceSource } from "./fulfillment";
import { paperOrderSignature, paperSignature } from "./paperPreparationModel";

const returnApi = (
  anyApi as unknown as ApiFromModules<{
    "operations/returns": typeof returnsModule;
  }>
).operations.returns;
const modules = {
  "./operations/returns.ts": () => import("./returns"),
  "./operations/fulfillment.ts": () => import("./fulfillment"),
  "./operations/dispatch.ts": () => import("./dispatch"),
  "./operations/finance.ts": () => import("./finance"),
  "./operations/baskets.ts": () => import("./baskets"),
  "./venda/mesas.ts": () => import("../venda/mesas"),
  "./venda/presencialPreparation.ts": () =>
    import("../venda/presencialPreparation"),
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./auth/sessions.ts": () => import("../auth/sessions"),
  "./catalog/customerContexts.ts": () => import("../catalog/customerContexts"),
  "./catalog/bag.ts": () => import("../catalog/bag"),
  "./catalog/delivery.ts": () => import("../catalog/delivery"),
  "./catalog/requests.ts": () => import("../catalog/requests"),
  "./catalog/attendanceOrders.ts": () => import("../catalog/attendanceOrders"),
  "./catalog/preparation.ts": () => import("../catalog/preparation"),
  "./catalog/tracking.ts": () => import("../catalog/tracking"),
};
beforeAll(async () => {
  await Promise.all(Object.values(modules).map((load) => load()));
});
const nonce = (n: number) => n.toString(16).padStart(64, "0");
const page = { cursor: null, numItems: 20 };
const basic = (scope: { credential: string; unit: string }) => ({
  credential: scope.credential,
  unit: scope.unit,
});
type Db = TestConvex<typeof schema>;
async function fixture() {
  const t = convexTest(schema, modules);
  let sequence = 100;
  async function person(code: string, role: string, units = ["matriz"]) {
    const id = await t.run((ctx) =>
      ctx.db.insert("operators", {
        operatorId: code,
        name: code,
        role,
        units,
        active: true,
        pinHash: "pin_4826",
      }),
    );
    const credential = nonce(++sequence);
    await t.mutation(api.auth.operators.loginOperator, {
      operatorId: code,
      pinHash: "pin_4826",
      credential,
    });
    return {
      id,
      scope: { credential, unit: "matriz", mode: "atendimento" as const },
    };
  }
  const manager = await person("Gerente fictício", "gerente");
  const attendant = await person("Atendente fictício", "atendente");
  const producer = await person("Produção fictícia", "producao");
  const otherUnit = await person("Outra unidade", "gerente", ["filial"]);
  const products = await t.run(async (ctx) => {
    const { generalId } = await ensureRegistry(ctx);
    const kitchen = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "food",
      active: true,
      order: 1,
    });
    const bread = await ctx.db.insert("categories", {
      name: "Padaria",
      slug: "padaria",
      icon: "food",
      active: true,
      order: 2,
    });
    const kitchenId = await ctx.db.insert("products", {
      name: "Misto quente",
      description: "Pão e queijo",
      subcategory: "Tradicionais",
      documentKey: "misto",
      categoryId: kitchen,
      basePrice: 9,
      price: 9,
      priceStatus: "confirmado",
      active: true,
      featured: false,
    });
    const breadId = await ctx.db.insert("products", {
      name: "Pão fictício",
      description: "Pão",
      documentKey: "pao",
      categoryId: bread,
      basePrice: 5,
      price: 5,
      priceStatus: "confirmado",
      active: true,
      featured: false,
    });
    return { kitchenId, breadId, clientId: generalId };
  });
  async function catalog(ready = true, keys?: string[]) {
    const customer = nonce(++sequence);
    const context = await t.mutation(api.catalog.customerContexts.open, {
      credential: customer,
      initialData: {
        contact: { name: "Cliente confidencial", phone: "69999990000" },
        addresses: [],
        selectedAddressId: null,
      },
    });
    const inputs = [
      { key: "misto", cents: 900 },
      { key: "pao", cents: 500 },
    ]
      .filter(({ key }) => !keys || keys.includes(key))
      .map(({ key, cents }) => ({
        itemKey: key,
        productKey: key,
        quantity: 1,
        optionKey: null,
        legacySizeIndex: null,
        complements: [],
        upgradeKey: null,
        note: "Escolhas preservadas",
        expectedUnitCents: cents,
        pizza: null,
      }));
    const preview = (await t.query(api.catalog.bag.preview, {
      credential: customer,
      items: inputs,
    }))!;
    const bag = await t.mutation(api.catalog.bag.quote, {
      credential: customer,
      requestId: nonce(++sequence),
      expectedContextVersion: context.version,
      items: inputs,
      confirm: true,
      expectedConditionsHash: preview.conditionsHash,
    });
    expect(bag.issues).toEqual([]);
    const deliveryPreview = (await t.query(api.catalog.delivery.preview, {
      credential: customer,
      fulfillment: "pickup",
      addressId: null,
    }))!;
    const delivery = await t.mutation(api.catalog.delivery.quote, {
      credential: customer,
      fulfillment: "pickup",
      addressId: null,
      requestId: nonce(++sequence),
      expectedContextVersion: context.version,
      confirm: true,
      expectedRatesVersion: deliveryPreview.ratesVersion,
      expectedAmountCents: deliveryPreview.amountCents,
    });
    const sent = await t.mutation(api.catalog.requests.submit, {
      credential: customer,
      operationId: nonce(++sequence),
      expectedContextVersion: context.version,
      bagQuoteId: bag.quoteId,
      deliveryQuoteId: delivery.quoteId,
      expectedTotalCents: bag.subtotalCents! + delivery.amountCents,
      payment: { method: "credit", cashChange: null, cashTenderCents: null },
    });
    const order = { kind: "catalog" as const, requestId: sent.requestId };
    const accepted = await t.mutation(api.catalog.attendanceOrders.accept, {
      ...manager.scope,
      unit: "matriz",
      requestId: sent.requestId,
      expectedVersion: 1,
    });
    if (ready) await release(order);
    return { order, orderId: accepted.orderId };
  }
  async function command(
    order: BasketOrder,
    action: "claim" | "number" | "prepare" | "check" | "release",
    extra: { key?: string; checked?: boolean; numbers?: string[] } = {},
  ) {
    const fixtureScope = { ...basic(manager.scope), order };
    const detail =
      action === "release"
        ? await confirmFixtureOrder(t, fixtureScope)
        : (await t.query(api.operations.fulfillment.detail, fixtureScope))!;
    await t.mutation(api.operations.fulfillment.change, {
      ...basic(manager.scope),
      order,
      action,
      expectedVersion: detail.version,
      operationId: nonce(++sequence),
      ...extra,
    });
  }
  async function release(order: BasketOrder) {
    await command(order, "claim");

    const detail = (await t.query(api.operations.fulfillment.detail, {
      ...basic(manager.scope),
      order,
    }))!;
    for (const item of detail.items) {
      if (!item.prepared) await command(order, "prepare", { key: item.key });
      await command(order, "check", { key: item.key, checked: true });
    }
    const correctionScope = { ...basic(manager.scope), order };
    let corrected = (await t.query(
      api.operations.fulfillment.detail,
      correctionScope,
    ))!;
    for (const issue of corrected.corrections.filter((i) => i.canCorrect)) {
      await t.mutation(api.operations.fulfillment.correctionChange, {
        ...correctionScope,
        action: "correct",
        correctionId: issue.id,
        expectedVersion: corrected.version,
        expectedFingerprint: corrected.reviewFingerprint,
        operationId: nonce(++sequence),
      });
      corrected = (await t.query(
        api.operations.fulfillment.detail,
        correctionScope,
      ))!;
    }
    await command(order, "release");
  }
  async function available(order: BasketOrder, scope = manager.scope) {
    return t.query(returnApi.availability, { ...scope, order });
  }
  async function payload(
    order: BasketOrder,
    target: "cozinha" | "atendimento" | "separacao",
    reason = "Refazer preparo solicitado",
  ) {
    return {
      ...manager.scope,
      order,
      target,
      reason,
      expectedFingerprint: (await available(order)).fingerprint,
      operationId: nonce(++sequence),
    };
  }
  async function table() {
    await t.mutation(api.venda.mesas.saveSettings, {
      ...basic(manager.scope),
      expectedVersion: 0,
      requestId: nonce(++sequence),
      activeKeys: ["salao:01"],
      groups: [],
    });
    const opened = await t.mutation(api.venda.mesas.openComanda, {
      ...basic(manager.scope),
      expectedVersion: 1,
      requestId: nonce(++sequence),
      tableKey: "salao:01",
      clientId: products.clientId,
    });
    const detail = () =>
      t.query(api.venda.mesas.detail, {
        ...basic(manager.scope),
        comandaId: opened.comandaId!,
      });
    await t.mutation(api.venda.mesas.addItem, {
      ...basic(manager.scope),
      comandaId: opened.comandaId!,
      expectedVersion: (await detail()).version,
      requestId: nonce(++sequence),
      productId: products.kitchenId,
    });
    await t.mutation(api.venda.mesas.registerRound, {
      ...basic(manager.scope),
      comandaId: opened.comandaId!,
      expectedVersion: (await detail()).version,
      requestId: nonce(++sequence),
    });
    const order = {
      kind: "presencial" as const,
      pedidoId: (await detail()).pedidoId,
    };
    await release(order);
    return { order, comandaId: opened.comandaId! };
  }
  return {
    t,
    manager,
    attendant,
    producer,
    otherUnit,
    products,
    catalog,
    table,
    available,
    payload,
    release,
    command,
  };
}

async function facts(t: Db, order: BasketOrder) {
  return t.run(async (ctx) => {
    const request =
      order.kind === "catalog" ? await ctx.db.get(order.requestId) : null;
    return {
      request,
      accepted: request?.acceptedOrderId
        ? await ctx.db.get(request.acceptedOrderId)
        : null,
      pedido:
        order.kind === "presencial" ? await ctx.db.get(order.pedidoId) : null,
      items:
        order.kind === "presencial"
          ? await ctx.db
              .query("itensPedido")
              .withIndex("by_pedido", (q) => q.eq("pedidoId", order.pedidoId))
              .collect()
          : [],
      conference: await ctx.db
        .query("orderConferences")
        .filter((q) =>
          q.eq(
            q.field("orderKey"),
            order.kind === "catalog"
              ? `catalog:${order.requestId}`
              : `presencial:${order.pedidoId}`,
          ),
        )
        .unique(),
      baskets: await ctx.db.query("orderBasketControls").collect(),
      dispatches: await ctx.db.query("orderDispatches").collect(),
      finance: await ctx.db.query("orderFinancialRecords").collect(),
      returns: await ctx.db.query("orderSectorReturnEvents").collect(),
    };
  });
}

describe("DEC397: responsável independente da etapa", () => {
  type Fixture = Awaited<ReturnType<typeof fixture>>;
  async function assign(
    f: Fixture,
    operatorRef: Fixture["producer"]["id"],
    stations: ("tradicionais" | "pizzas" | "separacao")[],
  ) {
    await f.t.run((ctx) =>
      ctx.db.insert("productionAssignments", {
        unit: "matriz",
        operatorRef,
        stations,
        version: 1,
        updatedBy: f.manager.id,
        updatedAt: Date.now(),
      }),
    );
  }
  it("ícone do pedido reinicia somente o item em andamento e conserva replay e os demais itens", async () => {
    const f = await fixture(),
      { order, orderId } = await f.catalog(false);
    await f.t.mutation(api.catalog.preparation.advance, {
      ...basic(f.manager.scope),
      unit: "matriz",
      mode: "producao",
      sector: "cozinha",
      orderId,
      itemKey: "misto",
      action: "start",
      expectedVersion: 0,
    });
    expect(
      (await f.available(order)).items.find((item) => item.key === "misto")
        ?.canReturn,
    ).toBe(true);
    const before = await facts(f.t, order),
      payload = {
        ...(await f.payload(order, "atendimento")),
        itemKey: "misto",
        requiresReturn: true,
      };
    const result = await f.t.mutation(returnApi.apply, payload);
    expect(await f.t.mutation(returnApi.apply, payload)).toEqual(result);
    const after = await facts(f.t, order);
    expect(
      after.accepted!.workItems?.find((item) => item.itemKey === "misto"),
    ).toMatchObject({ state: "pending", version: 2 });
    expect(
      after.accepted!.workItems?.find((item) => item.itemKey === "pao"),
    ).toEqual(
      before.accepted!.workItems?.find((item) => item.itemKey === "pao"),
    );
    expect(after.request).toEqual(before.request);
    expect(after.conference?.corrections?.[0]).toMatchObject({
      target: "atendimento",
      requiresReturn: true,
      authorized: { returnId: result.id },
    });
    await expect(
      f.t.mutation(returnApi.apply, {
        ...(await f.payload(order, "atendimento")),
        itemKey: "misto",
        requiresReturn: true,
      }),
    ).rejects.toThrow("sector_return_unavailable");
    expect((await facts(f.t, order)).accepted).toEqual(after.accepted);
  });
  it.each(["atendimento", "separacao"] as const)(
    "cozinha sem passagem por %s: pendência no destino, sem refazer trabalho, e nova conferência",
    async (target) => {
      const f = await fixture(),
        { order } = await f.catalog(true, ["misto"]);
      await assign(f, f.attendant.id, ["separacao"]);
      await assign(f, f.producer.id, ["tradicionais"]);
      const before = await facts(f.t, order),
        payload = {
          ...(await f.payload(order, target)),
          itemKey: "misto",
          requiresReturn: false,
        };
      expect(
        (await f.available(order)).targets.map((option) => option.value),
      ).toEqual(["separacao", "cozinha", "atendimento"]);
      const result = await f.t.mutation(returnApi.apply, payload);
      expect(await f.t.mutation(returnApi.apply, payload)).toEqual(result);
      const after = await facts(f.t, order);
      expect(after.accepted).toEqual(before.accepted);
      expect(after.request).toEqual(before.request);
      expect(after.finance).toEqual(before.finance);
      expect(after.returns).toHaveLength(1);
      const scope = { ...basic(f.manager.scope), order };
      let row = (await f.t.query(api.operations.fulfillment.detail, scope))!;
      expect(row.corrections).toHaveLength(1);
      expect(row.corrections[0]).toMatchObject({
        itemKey: "misto",
        target,
        requiresReturn: false,
        canCorrect: true,
      });
      expect(
        await f.t.query(api.operations.fulfillment.corrections, {
          ...basic(f.attendant.scope),
          station: "separacao",
        }),
      ).toHaveLength(1);
      expect(
        await f.t.query(api.operations.fulfillment.corrections, {
          ...basic(f.producer.scope),
          station: "tradicionais",
        }),
      ).toHaveLength(0);
      const correction = {
        order,
        action: "correct" as const,
        correctionId: row.corrections[0].id,
        expectedVersion: row.version,
        expectedFingerprint: row.reviewFingerprint,
        operationId: nonce(397001),
      };
      await expect(
        f.t.mutation(api.operations.fulfillment.correctionChange, {
          ...basic(f.producer.scope),
          ...correction,
        }),
      ).rejects.toThrow("client_forbidden");
      await expect(
        f.t.mutation(api.operations.fulfillment.change, {
          ...scope,
          action: "confirm",
          expectedVersion: row.version,
          expectedFingerprint: row.reviewFingerprint,
          operationId: nonce(397002),
        }),
      ).rejects.toThrow("conference_correction_required");
      await f.t.mutation(api.operations.fulfillment.correctionChange, {
        ...basic(f.attendant.scope),
        ...correction,
      });
      row = (await f.t.query(api.operations.fulfillment.detail, scope))!;
      expect(row).toMatchObject({
        state: "pending",
        confirmed: null,
        needsReconference: true,
        correctionsPending: false,
      });
      await f.t.mutation(api.operations.fulfillment.change, {
        ...scope,
        action: "confirm",
        expectedVersion: row.version,
        expectedFingerprint: row.reviewFingerprint,
        operationId: nonce(397003),
      });
      row = (await f.t.query(api.operations.fulfillment.detail, scope))!;
      expect(row.confirmed).toBeTruthy();
      expect(row.state).toBe("pending");
    },
  );
  it("separação → Cozinha exige posto válido e permite Corrigido só no posto do destino", async () => {
    const f = await fixture(),
      { order } = await f.catalog(true, ["pao"]);
    await assign(f, f.producer.id, ["pizzas"]);
    await assign(f, f.attendant.id, ["separacao"]);
    const available = await f.available(order);
    expect(
      available.items[0].targets.find((option) => option.value === "cozinha")
        ?.requiresStation,
    ).toBe(true);
    const payload = {
      ...(await f.payload(order, "cozinha")),
      itemKey: "pao",
      requiresReturn: false,
    };
    const before = await facts(f.t, order);
    await expect(f.t.mutation(returnApi.apply, payload)).rejects.toThrow(
      "conference_invalid",
    );
    await expect(
      f.t.mutation(returnApi.apply, { ...payload, station: "separacao" }),
    ).rejects.toThrow("conference_invalid");
    expect(await facts(f.t, order)).toEqual(before);
    await f.t.mutation(returnApi.apply, { ...payload, station: "pizzas" });
    expect((await facts(f.t, order)).accepted).toEqual(before.accepted);
    const queue = await f.t.query(api.operations.fulfillment.corrections, {
      ...basic(f.producer.scope),
      station: "pizzas",
    });
    expect(queue).toHaveLength(1);
    expect(queue[0].corrections[0]).toMatchObject({
      target: "cozinha",
      station: "pizzas",
      canCorrect: true,
      requiresReturn: false,
    });
    expect(
      await f.t.query(api.operations.fulfillment.corrections, {
        ...basic(f.attendant.scope),
        station: "separacao",
      }),
    ).toHaveLength(0);
    expect(
      await f.t.query(api.operations.fulfillment.corrections, {
        ...basic(f.producer.scope),
        station: "tradicionais",
      }),
    ).toHaveLength(0);
    const scope = { ...basic(f.manager.scope), order },
      row = (await f.t.query(api.operations.fulfillment.detail, scope))!;
    await f.t.mutation(api.operations.fulfillment.correctionChange, {
      ...basic(f.producer.scope),
      order,
      action: "correct",
      correctionId: row.corrections[0].id,
      expectedVersion: row.version,
      expectedFingerprint: row.reviewFingerprint,
      operationId: nonce(397004),
    });
    expect(
      (await f.t.query(api.operations.fulfillment.detail, scope))!,
    ).toMatchObject({
      needsReconference: true,
      correctionsPending: false,
      confirmed: null,
    });
  });
  it("problema em outro setor reabre somente a etapa original após autorização gerencial", async () => {
    const f = await fixture(),
      { order, orderId } = await f.catalog(false, ["pao"]);
    await assign(f, f.producer.id, ["pizzas"]);
    await f.command(order, "claim");
    await f.command(order, "prepare", { key: "pao" });
    const scope = { ...basic(f.manager.scope), order };
    let row = (await f.t.query(api.operations.fulfillment.detail, scope))!;
    await f.t.mutation(api.operations.fulfillment.correctionChange, {
      ...scope,
      action: "report",
      itemKey: "pao",
      target: "cozinha",
      station: "pizzas",
      requiresReturn: true,
      note: "Conferir item no posto responsável",
      expectedVersion: row.version,
      expectedFingerprint: row.reviewFingerprint,
      operationId: nonce(397005),
    });
    row = (await f.t.query(api.operations.fulfillment.detail, scope))!;
    const issue = row.corrections[0];
    expect(issue).toMatchObject({
      target: "cozinha",
      station: "pizzas",
      canAuthorize: true,
      returnLabel: "Separação dos itens",
      canCorrect: false,
    });
    const authorize = {
      order,
      action: "authorize" as const,
      correctionId: issue.id,
      returnFingerprint: issue.returnFingerprint,
      expectedVersion: row.version,
      expectedFingerprint: row.reviewFingerprint,
      operationId: nonce(397006),
    };
    await expect(
      f.t.mutation(api.operations.fulfillment.correctionChange, {
        ...basic(f.attendant.scope),
        ...authorize,
      }),
    ).rejects.toThrow("client_forbidden");
    await f.t.mutation(api.operations.fulfillment.correctionChange, {
      ...basic(f.manager.scope),
      ...authorize,
    });
    const returned = await facts(f.t, order);
    expect(returned.returns).toHaveLength(1);
    expect(returned.returns[0].target).toBe("atendimento");
    expect(returned.conference?.corrections).toHaveLength(1);
    expect(returned.conference?.corrections?.[0]).toMatchObject({
      target: "cozinha",
      station: "pizzas",
      authorized: { returnId: returned.returns[0]._id },
    });
    const work = returned.accepted!.workItems!.find(
      (item) => item.itemKey === "pao",
    )!;
    expect(work.state).toBe("pending");
    row = (await f.t.query(api.operations.fulfillment.detail, scope))!;
    await expect(
      f.t.mutation(api.operations.fulfillment.correctionChange, {
        ...basic(f.producer.scope),
        order,
        action: "correct",
        correctionId: issue.id,
        expectedVersion: row.version,
        expectedFingerprint: row.reviewFingerprint,
        operationId: nonce(397007),
      }),
    ).rejects.toThrow("correction_not_ready");
    for (const [action, expectedVersion] of [
      ["start", work.version],
      ["complete", work.version + 1],
    ] as const)
      await f.t.mutation(api.catalog.preparation.advance, {
        ...basic(f.manager.scope),
        unit: "matriz",
        mode: "atendimento",
        sector: "atendimento",
        orderId,
        itemKey: "pao",
        action,
        expectedVersion,
      });
    row = (await f.t.query(api.operations.fulfillment.detail, scope))!;
    await f.t.mutation(api.operations.fulfillment.correctionChange, {
      ...basic(f.producer.scope),
      order,
      action: "correct",
      correctionId: issue.id,
      expectedVersion: row.version,
      expectedFingerprint: row.reviewFingerprint,
      operationId: nonce(397008),
    });
    expect(
      (await f.t.query(api.operations.fulfillment.detail, scope))!,
    ).toMatchObject({
      state: "pending",
      confirmed: null,
      correctionsPending: false,
      needsReconference: true,
    });
  });
  it("embalo também aguarda autorização para reabrir preparo original e novo preparo antes de Corrigido", async () => {
    const f = await fixture(),
      { order, orderId } = await f.catalog(false, ["misto"]);
    await assign(f, f.attendant.id, ["separacao"]);
    await f.command(order, "claim");
    await f.command(order, "prepare", { key: "misto" });
    const scope = { ...basic(f.manager.scope), order };
    let row = (await f.t.query(api.operations.fulfillment.detail, scope))!;
    await f.t.mutation(api.operations.fulfillment.correctionChange, {
      ...scope,
      action: "report",
      itemKey: "misto",
      target: "separacao",
      requiresReturn: true,
      note: "Revisar preparo e corrigir o embalo",
      expectedVersion: row.version,
      expectedFingerprint: row.reviewFingerprint,
      operationId: nonce(397020),
    });
    row = (await f.t.query(api.operations.fulfillment.detail, scope))!;
    expect(row.corrections[0]).toMatchObject({
      target: "separacao",
      requiresReturn: true,
      canAuthorize: true,
      canCorrect: false,
      returnLabel: "Preparo na cozinha",
    });
    const authorize = {
      order,
      action: "authorize" as const,
      correctionId: row.corrections[0].id,
      returnFingerprint: row.corrections[0].returnFingerprint,
      expectedVersion: row.version,
      expectedFingerprint: row.reviewFingerprint,
      operationId: nonce(397021),
    };
    await expect(
      f.t.mutation(api.operations.fulfillment.correctionChange, {
        ...basic(f.attendant.scope),
        ...authorize,
      }),
    ).rejects.toThrow("client_forbidden");
    await f.t.mutation(api.operations.fulfillment.correctionChange, {
      ...basic(f.manager.scope),
      ...authorize,
    });
    const work = (await facts(f.t, order)).accepted!.workItems![0];
    expect(work.state).toBe("pending");
    row = (await f.t.query(api.operations.fulfillment.detail, scope))!;
    await expect(
      f.t.mutation(api.operations.fulfillment.correctionChange, {
        ...basic(f.attendant.scope),
        order,
        action: "correct",
        correctionId: row.corrections[0].id,
        expectedVersion: row.version,
        expectedFingerprint: row.reviewFingerprint,
        operationId: nonce(397022),
      }),
    ).rejects.toThrow("correction_not_ready");
    for (const [action, expectedVersion] of [
      ["start", work.version],
      ["complete", work.version + 1],
    ] as const)
      await f.t.mutation(api.catalog.preparation.advance, {
        ...basic(f.manager.scope),
        unit: "matriz",
        mode: "producao",
        sector: "cozinha",
        orderId,
        itemKey: "misto",
        action,
        expectedVersion,
      });
    row = (await f.t.query(api.operations.fulfillment.detail, scope))!;
    await f.t.mutation(api.operations.fulfillment.correctionChange, {
      ...basic(f.attendant.scope),
      order,
      action: "correct",
      correctionId: row.corrections[0].id,
      expectedVersion: row.version,
      expectedFingerprint: row.reviewFingerprint,
      operationId: nonce(397023),
    });
    expect(
      (await f.t.query(api.operations.fulfillment.detail, scope))!,
    ).toMatchObject({
      confirmed: null,
      needsReconference: true,
      correctionsPending: false,
      state: "pending",
    });
  });
  it("ícone gerencial pode reabrir o item original e encaminhar sua correção a outro setor", async () => {
    const f = await fixture(),
      { order } = await f.catalog();
    const before = await facts(f.t, order),
      payload = {
        ...(await f.payload(order, "atendimento")),
        itemKey: "misto",
        requiresReturn: true,
      };
    await expect(
      f.t.mutation(returnApi.apply, { ...payload, ...f.attendant.scope }),
    ).rejects.toThrow("client_forbidden");
    await f.t.mutation(returnApi.apply, payload);
    const after = await facts(f.t, order);
    expect(
      after.accepted!.workItems?.find((item) => item.itemKey === "misto")
        ?.state,
    ).toBe("pending");
    expect(
      after.accepted!.workItems?.find((item) => item.itemKey === "pao"),
    ).toEqual(
      before.accepted!.workItems?.find((item) => item.itemKey === "pao"),
    );
    expect(after.conference?.corrections).toHaveLength(1);
    expect(after.conference?.corrections?.[0]).toMatchObject({
      itemKey: "misto",
      target: "atendimento",
      station: "separacao",
      requiresReturn: true,
      authorized: { returnId: after.returns[0]._id },
    });
    expect(after.request).toEqual(before.request);
    expect(after.finance).toEqual(before.finance);
    await expect(
      f.t.mutation(returnApi.apply, { ...payload, itemKey: "pao" }),
    ).rejects.toThrow("sector_return_conflict");
  });
  it("mesa encaminha correção a setor não visitado conservando comanda e itens prontos", async () => {
    const f = await fixture(),
      { order } = await f.table();
    const before = await facts(f.t, order);
    await f.t.mutation(returnApi.apply, {
      ...(await f.payload(order, "atendimento")),
      itemKey: before.items[0]._id,
      requiresReturn: false,
    });
    const after = await facts(f.t, order);
    expect(after.pedido).toEqual(before.pedido);
    expect(after.items).toEqual(before.items);
    expect(after.finance).toEqual(before.finance);
    expect(after.conference?.corrections?.[0]).toMatchObject({
      target: "atendimento",
      station: "separacao",
      requiresReturn: false,
    });
  });
});

describe("DEC395: retorno integrado à correção", () => {
  it("cria aviso no posto certo, exige preparo/Corrigido/reconferência e conserva replay", async () => {
    const f = await fixture(),
      { order, orderId } = await f.catalog();
    await f.t.run((ctx) =>
      ctx.db.insert("productionAssignments", {
        unit: "matriz",
        operatorRef: f.producer.id,
        stations: ["tradicionais"],
        version: 1,
        updatedBy: f.manager.id,
        updatedAt: Date.now(),
      }),
    );
    const payload = await f.payload(order, "cozinha", "Refazer temperatura");
    const returned = await f.t.mutation(returnApi.apply, payload);
    const managerScope = { ...basic(f.manager.scope), order };
    let row = (await f.t.query(
      api.operations.fulfillment.detail,
      managerScope,
    ))!;
    expect(row.corrections).toHaveLength(1);
    expect(row.corrections[0]).toMatchObject({
      itemKey: "misto",
      station: "tradicionais",
      reason: "Refazer temperatura",
      canAuthorize: false,
      canCorrect: false,
      authorized: { returnId: returned.id },
    });
    expect(await f.t.mutation(returnApi.apply, payload)).toEqual(returned);
    expect(
      (await f.t.query(api.operations.fulfillment.detail, managerScope))!
        .corrections,
    ).toHaveLength(1);
    expect(
      await f.t.query(api.operations.fulfillment.corrections, {
        ...basic(f.producer.scope),
        station: "tradicionais",
      }),
    ).toHaveLength(1);
    expect(
      await f.t.query(api.operations.fulfillment.corrections, {
        ...basic(f.producer.scope),
        station: "pizzas",
      }),
    ).toHaveLength(0);
    await expect(
      f.t.mutation(api.operations.fulfillment.change, {
        ...managerScope,
        action: "confirm",
        expectedVersion: row.version,
        expectedFingerprint: row.reviewFingerprint,
        operationId: nonce(850),
      }),
    ).rejects.toThrow("conference_correction_required");
    const work = {
      ...basic(f.manager.scope),
      unit: "matriz" as const,
      mode: "producao" as const,
      sector: "cozinha" as const,
      orderId,
      itemKey: "misto",
    };
    await f.t.mutation(api.catalog.preparation.advance, {
      ...work,
      action: "start",
      expectedVersion: 3,
    });
    await f.t.mutation(api.catalog.preparation.advance, {
      ...work,
      action: "complete",
      expectedVersion: 4,
    });
    row = (await f.t.query(api.operations.fulfillment.detail, managerScope))!;
    const issue = row.corrections[0];
    await expect(
      f.t.mutation(api.operations.fulfillment.correctionChange, {
        ...basic(f.attendant.scope),
        order,
        action: "correct",
        correctionId: issue.id,
        expectedVersion: row.version,
        expectedFingerprint: row.reviewFingerprint,
        operationId: nonce(851),
      }),
    ).rejects.toThrow("client_forbidden");
    await f.t.mutation(api.operations.fulfillment.correctionChange, {
      ...basic(f.producer.scope),
      order,
      action: "correct",
      correctionId: issue.id,
      expectedVersion: row.version,
      expectedFingerprint: row.reviewFingerprint,
      operationId: nonce(852),
    });
    row = (await f.t.query(api.operations.fulfillment.detail, managerScope))!;
    expect(row).toMatchObject({
      correctionsPending: false,
      needsReconference: true,
      state: "pending",
      confirmed: null,
    });
    await f.t.mutation(api.operations.fulfillment.change, {
      ...managerScope,
      action: "confirm",
      expectedVersion: row.version,
      expectedFingerprint: row.reviewFingerprint,
      operationId: nonce(853),
    });
    row = (await f.t.query(api.operations.fulfillment.detail, managerScope))!;
    expect(row.confirmed).toBeTruthy();
    expect(row.state).toBe("pending");
    expect(row.corrections).toHaveLength(0);
    await f.command(order, "release");
    expect(
      (await f.t.query(api.operations.fulfillment.detail, managerScope))!.state,
    ).toBe("released");
  });
  it("novo retorno reutiliza pendência ativa e invalida Corrigido sem apagar histórico", async () => {
    const f = await fixture(),
      { order, orderId } = await f.catalog();
    await f.t.mutation(returnApi.apply, await f.payload(order, "cozinha"));
    const scope = { ...basic(f.manager.scope), order };
    const initial = (await f.t.query(api.operations.fulfillment.detail, scope))!
      .corrections[0];
    const work = {
      ...basic(f.manager.scope),
      unit: "matriz" as const,
      mode: "producao" as const,
      sector: "cozinha" as const,
      orderId,
      itemKey: "misto",
    };
    await f.t.mutation(api.catalog.preparation.advance, {
      ...work,
      action: "start",
      expectedVersion: 3,
    });
    await f.t.mutation(api.catalog.preparation.advance, {
      ...work,
      action: "complete",
      expectedVersion: 4,
    });
    let row = (await f.t.query(api.operations.fulfillment.detail, scope))!;
    await f.t.mutation(api.operations.fulfillment.correctionChange, {
      ...scope,
      action: "correct",
      correctionId: initial.id,
      expectedVersion: row.version,
      expectedFingerprint: row.reviewFingerprint,
      operationId: nonce(880),
    });
    const result = await f.t.mutation(
      returnApi.apply,
      await f.payload(order, "cozinha", "Nova revisão de preparo"),
    );
    row = (await f.t.query(api.operations.fulfillment.detail, scope))!;
    expect(row.corrections).toHaveLength(1);
    expect(row.corrections[0]).toMatchObject({
      id: initial.id,
      reason: "Nova revisão de preparo",
      ready: false,
      canCorrect: false,
      authorized: { returnId: result.id },
    });
    expect(row.corrections[0].corrected).toBeUndefined();
    expect((await facts(f.t, order)).returns).toHaveLength(2);
    expect(row.events.some((event) => event.action === "corrected")).toBe(true);
  });
  it("retorno à conferência cria pendências de embalo sem refazer preparo", async () => {
    const f = await fixture(),
      { order } = await f.catalog();
    const before = await facts(f.t, order);
    await f.t.mutation(returnApi.apply, await f.payload(order, "separacao"));
    const after = await facts(f.t, order);
    expect(after.accepted!.workItems).toEqual(before.accepted!.workItems);
    const row = (await f.t.query(api.operations.fulfillment.detail, {
      ...basic(f.manager.scope),
      order,
    }))!;
    expect(row.corrections).toHaveLength(row.items.length);
    expect(
      row.corrections.every(
        (i) => i.target === "separacao" && !i.requiresReturn && i.canCorrect,
      ),
    ).toBe(true);
    expect(row.correctionsPending).toBe(true);
  });
});

describe("DEC-CATALOGO-627 retorno pago antes da saída", () => {
  async function paidDelivery() {
    const f = await fixture();
    const { order, orderId } = await f.catalog();
    const financialId = await f.t.run(async ctx => {
      const request = (await ctx.db.get(order.requestId))!;
      await ctx.db.patch(request._id, { delivery: { ...request.delivery, fulfillment: "delivery" } });
      const fact = { actor: { operatorId: f.manager.id, name: "Gerente fictício", role: "gerente" }, at: Date.now() };
      const source = await conferenceSource(ctx, "matriz", order);
      const checked = source.items.map(item => ({ key: item.key, signature: paperSignature(item), fact }));
      await ctx.db.insert("orderPaperPreparations", {
        unit: "matriz", orderKey: `catalog:${order.requestId}`, order: { kind: "catalog", id: order.requestId }, version: 1,
        checked, handoffChecked: checked, delegated: false, producers: [],
        submitted: { signature: paperOrderSignature(source.items), fact }, receiver: fact, updated: fact,
      });
      return ctx.db.insert("orderFinancialRecords", {
        unit: "matriz", order, orderKey: `catalog:${order.requestId}`, version: 1,
        state: "pending", updatedAt: fact.at,
        receipt: { method: "pix", amountCents: 1400, tenderCents: null, changeCents: null, terminal: null, reference: "Pix preservado", fact },
      });
    });
    return { ...f, order, orderId, financialId };
  }
  it.each([false, true])("retorna só o item escolhido, conserva o Pix e registra histórico e replay, entregador=%s", async assigned => {
    const f = await paidDelivery();
    if (assigned) await f.t.run(ctx => {
      const fact = { actor: { operatorId: f.manager.id, name: "Gerente fictício", role: "gerente" }, at: Date.now() };
      return ctx.db.insert("orderDispatches", { unit: "matriz", order: f.order, orderKey: `catalog:${f.order.requestId}`, state: "assigned", version: 1,
        assignedTo: f.manager.id, assignedName: "Gerente fictício", assigned: fact });
    });
    const options = await f.available(f.order);
    expect(options).toMatchObject({ canApply: true, preparationOnly: true });
    expect(options.returnStages.map(t => t.value)).toEqual(["ready", "preparing"]);
    expect(options.returnStages[0].suggested).toBe(true);
    expect(options.items.map(i => i.key).sort()).toEqual(["misto", "pao"]);
    expect(options.items.every(i => i.targets.every(t => t.value === i.sector || t.value === "separacao"))).toBe(true);
    const before = await facts(f.t, f.order);
    const payload = { ...(await f.payload(f.order, "cozinha")), itemKey: "misto", requiresReturn: true };
    const result = await f.t.mutation(returnApi.apply, payload);
    const after = await facts(f.t, f.order);
    expect(after.finance).toEqual(before.finance);
    expect(after.dispatches).toEqual(before.dispatches);
    expect(after.request).toEqual(before.request);
    expect(after.accepted!.receipt).toEqual(before.accepted!.receipt);
    expect(after.accepted!.workItems!.find(i => i.itemKey === "misto")?.state).toBe("pending");
    expect(after.accepted!.workItems!.find(i => i.itemKey === "pao")).toEqual(before.accepted!.workItems!.find(i => i.itemKey === "pao"));
    expect(after.accepted!.preparationReadyAt).toBeUndefined();
    expect(after.conference).toMatchObject({ state: "pending", checkedKeys: [] });
    expect(after.conference!.released).toBeUndefined();
    const paper = await f.t.run(ctx => ctx.db.query("orderPaperPreparations").unique());
    expect(paper!.checked.map(i => i.key)).toEqual(["pao"]);
    expect(paper!.handoffChecked).toEqual([]);
    expect(paper!.submitted).toBeUndefined();
    expect(paper!.receiver).toBeUndefined();
    expect(after.returns).toHaveLength(1);
    expect(after.returns[0]).toMatchObject({ reason: payload.reason, fact: { actor: { operatorId: f.manager.id } } });
    expect(JSON.parse(after.returns[0].before).finance).toEqual(JSON.parse(after.returns[0].after).finance);
    expect((await f.available(f.order)).stage).toBe("Em preparo");
    expect(await f.t.mutation(returnApi.apply, payload)).toEqual(result);
    expect(await facts(f.t, f.order)).toEqual(after);
  });
  it.each(["no-item", "correction-only", "other-sector", "conference"] as const)("recusa ampliar a exceção financeira: %s", async invalid => {
    const f = await paidDelivery();
    const before = await facts(f.t, f.order);
    const base = await f.payload(f.order, "cozinha");
    const payload = { ...base, ...(invalid === "no-item" ? {} : { itemKey: "misto" }), requiresReturn: invalid !== "correction-only",
      ...(invalid === "other-sector" ? { target: "atendimento" as const } : {}),
      ...(invalid === "conference" ? { returnTarget: "separacao" as const } : {}) };
    await expect(f.t.mutation(returnApi.apply, payload)).rejects.toThrow("sector_return_unavailable");
    expect(await facts(f.t, f.order)).toEqual(before);
  });
  it("em Prontos sugere Em preparo como primeira etapa e não oferece desfazer o aceite", async () => {
    const f = await paidDelivery();
    await f.t.run(async ctx => {
      const row = (await ctx.db.query("orderConferences").unique())!;
      await ctx.db.patch(row._id, { state: "pending", released: undefined });
    });
    const available = await f.available(f.order);
    expect(available).toMatchObject({ stage: "Prontos", isDelivery: true, canManageReturns: true });
    expect(available.returnStages).toEqual([{ value: "preparing", label: "Em preparo", suggested: true }]);
    const before = await facts(f.t, f.order);
    await expect(f.t.mutation(returnApi.apply, { ...(await f.payload(f.order, "separacao")), itemKey: "misto", requiresReturn: true, returnTarget: "separacao", returnStage: "ready" })).rejects.toThrow("sector_return_unavailable");
    expect(await facts(f.t, f.order)).toEqual(before);
  });
  it("retorna da liberação para Prontos sem refazer preparo nem tocar no Pix", async () => {
    const f = await paidDelivery();
    const before = await facts(f.t, f.order);
    const paperBefore = await f.t.run(ctx => ctx.db.query("orderPaperPreparations").unique());
    const payload = { ...(await f.payload(f.order, "separacao")), itemKey: "misto", requiresReturn: true, returnTarget: "separacao" as const, returnStage: "ready" as const };
    await f.t.mutation(returnApi.apply, payload);
    const after = await facts(f.t, f.order);
    const paper = await f.t.run(ctx => ctx.db.query("orderPaperPreparations").unique());
    expect(after.finance).toEqual(before.finance);
    expect(after.accepted!.workItems).toEqual(before.accepted!.workItems);
    expect(after.accepted!.preparationReadyAt).toEqual(before.accepted!.preparationReadyAt);
    expect(paper!.checked).toEqual(paperBefore!.checked);
    expect(paper!.submitted).toEqual(paperBefore!.submitted);
    expect(paper!.handoffChecked).toEqual([]);
    expect(paper!.receiver).toBeUndefined();
    expect(after.conference!.released).toBeUndefined();
    expect((await f.available(f.order)).stage).toBe("Prontos");
    expect(after.returns).toHaveLength(1);
    expect(after.returns[0].target).toBe("separacao");
    await expect(f.t.mutation(returnApi.apply, { ...payload, returnStage: "preparing" })).rejects.toThrow("sector_return_conflict");
  });
  it("mantém a autorização de gerente e o motivo obrigatório", async () => {
    const f = await paidDelivery();
    expect((await f.available(f.order, f.attendant.scope)).canApply).toBe(false);
    const payload = { ...(await f.payload(f.order, "cozinha")), itemKey: "misto", requiresReturn: true };
    const before = await facts(f.t, f.order);
    await expect(f.t.mutation(returnApi.apply, { ...payload, ...f.attendant.scope })).rejects.toThrow("client_forbidden");
    await expect(f.t.mutation(returnApi.apply, { ...payload, reason: "" })).rejects.toThrow("sector_return_reason_required");
    expect(await facts(f.t, f.order)).toEqual(before);
  });
  it("não reabre um pedido com finalização financeira", async () => {
    const f = await paidDelivery();
    await f.t.run(async ctx => {
      const row = (await ctx.db.get(f.financialId))!;
      await ctx.db.patch(row._id, { finalized: row.receipt!.fact });
    });
    const before = await facts(f.t, f.order);
    const available = await f.available(f.order);
    expect(available).toMatchObject({ canApply: false, preparationOnly: false, blockedCode: "financial_recorded" });
    await expect(f.t.mutation(returnApi.apply, { ...(await f.payload(f.order, "cozinha")), itemKey: "misto", requiresReturn: true })).rejects.toThrow("sector_return_unavailable");
    expect(await facts(f.t, f.order)).toEqual(before);
  });
  it.each(["en_route", "delivered"] as const)("recusa retorno após %s, inclusive com confirmação desatualizada", async state => {
    const f = await paidDelivery();
    const payload = { ...(await f.payload(f.order, "cozinha")), itemKey: "misto", requiresReturn: true };
    await f.t.run(ctx => {
      const fact = { actor: { operatorId: f.manager.id, name: "Gerente fictício", role: "gerente" }, at: Date.now() };
      return ctx.db.insert("orderDispatches", { unit: "matriz", order: f.order, orderKey: `catalog:${f.order.requestId}`, state, version: 1,
        assignedTo: f.manager.id, assignedName: "Gerente fictício", assigned: fact, departed: fact,
        ...(state === "delivered" ? { delivered: fact } : {}) });
    });
    const before = await facts(f.t, f.order);
    await expect(f.t.mutation(returnApi.apply, payload)).rejects.toThrow("sector_return_conflict");
    const available = await f.available(f.order);
    expect(available).toMatchObject({ canApply: false, preparationOnly: false, blockedCode: "delivery_recorded" });
    await expect(f.t.mutation(returnApi.apply, { ...payload, expectedFingerprint: available.fingerprint })).rejects.toThrow("sector_return_unavailable");
    expect(await facts(f.t, f.order)).toEqual(before);
  });
});

describe("DEC-CATALOGO-332 retorno conservador por setor", () => {
  it("DEC397 oferece responsáveis mantendo aceite, pagamento e referência privada protegidos", async () => {
    const f = await fixture(),
      { order } = await f.catalog();
    const available = await f.available(order);
    expect(available).toMatchObject({
      canApply: true,
      blockedCode: null,
      nextFlow: null,
    });
    expect(available.targets.map((t) => t.value)).toEqual([
      "separacao",
      "cozinha",
      "atendimento",
    ]);
    expect(available.fingerprint).toMatch(/^[a-f0-9]{64}$/);
    expect(JSON.stringify(available)).not.toContain("Cliente confidencial");
  });
  it("reabre só itens do setor escolhido e mantém preços, aceite, preparo anterior, outros itens e cestinhas", async () => {
    const f = await fixture(),
      { order } = await f.catalog();
    const before = await facts(f.t, order);
    const result = await f.t.mutation(
      returnApi.apply,
      await f.payload(order, "cozinha"),
    );
    const after = await facts(f.t, order);
    expect(after.request).toEqual(before.request);
    expect(after.accepted!.receipt).toEqual(before.accepted!.receipt);
    expect(after.accepted!.acceptedAt).toEqual(before.accepted!.acceptedAt);
    expect(after.accepted!.acceptedBy).toEqual(before.accepted!.acceptedBy);
    expect(after.accepted!.preparationStartedAt).toEqual(
      before.accepted!.preparationStartedAt,
    );
    expect(after.accepted!.preparationReadyAt).toBeUndefined();
    expect(
      after.accepted!.workItems!.find((i) => i.itemKey === "misto"),
    ).toMatchObject({ state: "pending", version: 3 });
    expect(after.accepted!.workItems!.find((i) => i.itemKey === "pao")).toEqual(
      before.accepted!.workItems!.find((i) => i.itemKey === "pao"),
    );
    expect(after.conference).toMatchObject({
      state: "pending",
      checkedKeys: [],
      impediment: "Refazer preparo solicitado",
    });
    expect(after.conference!.released).toBeUndefined();
    expect(after.baskets).toEqual(before.baskets);
    expect(after.finance).toEqual(before.finance);
    expect(after.returns).toHaveLength(1);
    expect(after.returns[0]._id).toEqual(result.id);
    expect(
      JSON.parse(after.returns[0].before).catalogOrder.preparationReadyAt,
    ).toEqual(before.accepted!.preparationReadyAt);
  });
  it("novo ciclo de preparo aceita start/complete e replay, sem colisão com eventos antigos", async () => {
    const f = await fixture(),
      { order, orderId } = await f.catalog();
    await f.t.mutation(returnApi.apply, await f.payload(order, "cozinha"));
    const start = {
      ...f.manager.scope,
      unit: "matriz" as const,
      mode: "producao" as const,
      sector: "cozinha" as const,
      orderId,
      itemKey: "misto",
      action: "start" as const,
      expectedVersion: 3,
    };
    const begun = await f.t.mutation(api.catalog.preparation.advance, start);
    expect(await f.t.mutation(api.catalog.preparation.advance, start)).toEqual(
      begun,
    );
    const complete = {
      ...start,
      action: "complete" as const,
      expectedVersion: 4,
    };
    const finished = await f.t.mutation(
      api.catalog.preparation.advance,
      complete,
    );
    expect(
      await f.t.mutation(api.catalog.preparation.advance, complete),
    ).toEqual(finished);
    expect(
      (await facts(f.t, order)).accepted!.workItems!.find(
        (i) => i.itemKey === "misto",
      ),
    ).toMatchObject({ state: "complete", version: 5 });
    const events = await f.t.run((ctx) =>
      ctx.db
        .query("catalogPreparationEvents")
        .filter((q) => q.eq(q.field("itemKey"), "misto"))
        .collect(),
    );
    expect(events.map((e) => [e.action, e.sourceVersion])).toEqual([
      ["start", 0],
      ["complete", 1],
      ["start", 3],
      ["complete", 4],
    ]);
    await f.release(order);
    expect(
      (await f.t.query(api.operations.fulfillment.detail, {
        ...basic(f.manager.scope),
        order,
      }))!.state,
    ).toBe("released");
  });
  it("retorno à conferência preserva preparo completo e histórico de liberação", async () => {
    const f = await fixture(),
      { order } = await f.catalog();
    const before = await facts(f.t, order);
    await f.t.mutation(returnApi.apply, await f.payload(order, "separacao"));
    const after = await facts(f.t, order);
    expect(after.accepted!.workItems).toEqual(before.accepted!.workItems);
    expect(after.accepted!.preparationReadyAt).toEqual(
      before.accepted!.preparationReadyAt,
    );
    expect(after.conference!.state).toBe("pending");
    const events = await f.t.query(api.operations.fulfillment.detail, {
      ...basic(f.manager.scope),
      order,
    });
    expect(events!.events.map((e) => e.action)).toContain("release");
    expect(events!.events.map((e) => e.action)).toContain("returned");
    expect(events!.events.at(-1)!.action).toBe("correction_reported");
  });
  it("novo retorno é idempotente por colaborador e rejeita operação reutilizada com conteúdo diferente", async () => {
    const f = await fixture(),
      { order } = await f.catalog();
    const payload = await f.payload(order, "separacao");
    const saved = await f.t.mutation(returnApi.apply, payload);
    expect(await f.t.mutation(returnApi.apply, payload)).toEqual(saved);
    await expect(
      f.t.mutation(returnApi.apply, { ...payload, reason: "Outro motivo" }),
    ).rejects.toThrow("sector_return_conflict");
    expect((await facts(f.t, order)).returns).toHaveLength(1);
  });
  it("não aplica snapshot defasado nem motivo inválido", async () => {
    const f = await fixture(),
      { order } = await f.catalog();
    const payload = await f.payload(order, "cozinha");
    await f.t.run(async (ctx) => {
      const request = (await ctx.db.get(order.requestId))!;
      const accepted = (await ctx.db.get(request.acceptedOrderId!))!;
      await ctx.db.patch(accepted._id, { version: accepted.version + 1 });
    });
    await expect(f.t.mutation(returnApi.apply, payload)).rejects.toThrow(
      "sector_return_conflict",
    );
    await expect(
      f.t.mutation(returnApi.apply, {
        ...(await f.payload(order, "cozinha")),
        reason: " ",
      }),
    ).rejects.toThrow("sector_return_reason_required");
    expect((await facts(f.t, order)).returns).toHaveLength(0);
  });
  it("atendente autorizado consulta disponibilidade, mas não executa retorno de gerente", async () => {
    const f = await fixture(),
      { order } = await f.catalog();
    expect((await f.available(order, f.attendant.scope)).canApply).toBe(false);
    expect((await f.available(order, f.attendant.scope)).items).toEqual([]);
    await expect(
      f.t.mutation(returnApi.apply, {
        ...(await f.payload(order, "cozinha")),
        ...f.attendant.scope,
      }),
    ).rejects.toThrow("client_forbidden");
    expect((await facts(f.t, order)).returns).toHaveLength(0);
  });
  it("rejeita outra unidade, sessão inválida e produção sem estação do pedido", async () => {
    const f = await fixture(),
      { order, orderId } = await f.catalog();
    await expect(f.available(order, f.otherUnit.scope)).rejects.toThrow(
      "client_forbidden",
    );
    await expect(
      f.available(order, { ...f.manager.scope, credential: nonce(1) }),
    ).rejects.toThrow("client_unauthenticated");
    await expect(
      f.t.query(returnApi.availability, {
        ...f.producer.scope,
        mode: "producao",
        order: { kind: "catalogWork", orderId },
      }),
    ).rejects.toThrow("client_forbidden");
  });
  it("produção só recebe a referência comercial para o gerente já autorizado", async () => {
    const f = await fixture(),
      { order, orderId } = await f.catalog();
    await f.t.run((ctx) =>
      ctx.db.insert("productionAssignments", {
        unit: "matriz",
        operatorRef: f.producer.id,
        stations: ["tradicionais"],
        version: 1,
        updatedBy: f.manager.id,
        updatedAt: Date.now(),
      }),
    );
    const workOrder = { kind: "catalogWork" as const, orderId };
    const manager = await f.t.query(returnApi.availability, {
      ...f.manager.scope,
      mode: "producao",
      order: workOrder,
    });
    const producer = await f.t.query(returnApi.availability, {
      ...f.producer.scope,
      mode: "producao",
      order: workOrder,
    });
    expect(manager.commercialOrder).toEqual(order);
    expect(producer.commercialOrder).toBeNull();
    expect(JSON.stringify(producer)).not.toContain(order.requestId);
    expect(JSON.stringify(manager)).not.toContain("Cliente confidencial");
    expect(JSON.stringify(producer)).not.toContain("Cliente confidencial");
  });
  it("produção na estação real lê ref de trabalho e histórico sem dados privados; evento usa ref comercial canônica", async () => {
    const f = await fixture(),
      { order, orderId } = await f.catalog();
    await f.t.run((ctx) =>
      ctx.db.insert("productionAssignments", {
        unit: "matriz",
        operatorRef: f.producer.id,
        stations: ["tradicionais"],
        version: 1,
        updatedBy: f.manager.id,
        updatedAt: Date.now(),
      }),
    );
    const workOrder = { kind: "catalogWork" as const, orderId };
    const available = await f.t.query(returnApi.availability, {
      ...f.producer.scope,
      mode: "producao",
      order: workOrder,
    });
    expect(available.canApply).toBe(false);
    await f.t.mutation(returnApi.apply, {
      ...(await f.payload(order, "cozinha")),
      order: workOrder,
      mode: "producao",
    });
    const history = await f.t.query(returnApi.history, {
      ...f.producer.scope,
      mode: "producao",
      order: workOrder,
      paginationOpts: page,
    });
    expect(history.page).toHaveLength(1);
    expect(history.page[0].label).toBe("Preparo na cozinha");
    expect(history.page[0]).not.toHaveProperty("before");
    expect(history.page[0]).not.toHaveProperty("after");
    expect(JSON.stringify(history)).not.toContain("Cliente confidencial");
    expect((await facts(f.t, order)).returns[0].order).toEqual(order);
  });
  it.each(["receipt", "fund", "checked"] as const)(
    "com fato financeiro %s não desfaz operação e encaminha alteração",
    async (field) => {
      const f = await fixture(),
        { order } = await f.catalog();
      const payload = await f.payload(order, "cozinha");
      await f.t.run((ctx) => {
        const fact = {
          actor: {
            operatorId: f.manager.id,
            name: "Gerente fictício",
            role: "gerente",
          },
          at: Date.now(),
        };
        return ctx.db.insert("orderFinancialRecords", {
          unit: "matriz",
          order,
          orderKey: `catalog:${order.requestId}`,
          version: 1,
          state: "pending",
          updatedAt: fact.at,
          ...(field === "receipt"
            ? {
                receipt: {
                  method: "credit" as const,
                  amountCents: 1400,
                  tenderCents: null,
                  changeCents: null,
                  terminal: "Sipag",
                  reference: "Teste fictício",
                  fact,
                },
              }
            : field === "fund"
              ? { fund: { amountCents: 1000, courierId: f.manager.id, fact } }
              : { checked: { cashCents: 0, differenceCents: 0, fact } }),
        });
      });
      const before = await facts(f.t, order);
      expect(await f.available(order)).toMatchObject({
        targets: [],
        canApply: false,
        blockedCode: "financial_recorded",
        nextFlow: "changes",
      });
      await expect(
        f.t.mutation(returnApi.apply, {
          ...payload,
          expectedFingerprint: (await f.available(order)).fingerprint,
        }),
      ).rejects.toThrow("sector_return_unavailable");
      expect(await facts(f.t, order)).toEqual(before);
    },
  );
  it.each(["en_route", "delivered"] as const)(
    "com entrega %s segue ocorrência sem voltar estágio",
    async (state) => {
      const f = await fixture(),
        { order } = await f.catalog();
      await f.t.run((ctx) => {
        const fact = {
          actor: {
            operatorId: f.manager.id,
            name: "Gerente fictício",
            role: "gerente",
          },
          at: Date.now(),
        };
        return ctx.db.insert("orderDispatches", {
          unit: "matriz",
          order,
          orderKey: `catalog:${order.requestId}`,
          state,
          version: 1,
          assignedTo: f.manager.id,
          assignedName: "Gerente fictício",
          assigned: fact,
          departed: fact,
          ...(state === "delivered" ? { delivered: fact } : {}),
        });
      });
      const before = await facts(f.t, order);
      expect(await f.available(order)).toMatchObject({
        targets: [],
        blockedCode: "delivery_recorded",
        nextFlow: "issue",
      });
      await expect(
        f.t.mutation(returnApi.apply, await f.payload(order, "separacao")),
      ).rejects.toThrow("sector_return_unavailable");
      expect(await facts(f.t, order)).toEqual(before);
    },
  );
  it("retorno antes da saída conserva atribuição do entregador", async () => {
    const f = await fixture(),
      { order } = await f.catalog();
    await f.t.run((ctx) => {
      const fact = {
        actor: {
          operatorId: f.manager.id,
          name: "Gerente fictício",
          role: "gerente",
        },
        at: Date.now(),
      };
      return ctx.db.insert("orderDispatches", {
        unit: "matriz",
        order,
        orderKey: `catalog:${order.requestId}`,
        state: "assigned",
        version: 1,
        assignedTo: f.manager.id,
        assignedName: "Gerente fictício",
        assigned: fact,
      });
    });
    const before = await facts(f.t, order);
    await f.t.mutation(returnApi.apply, await f.payload(order, "separacao"));
    expect((await facts(f.t, order)).dispatches).toEqual(before.dispatches);
  });
  it("presencial reabre item da mesa com nova revisão e preserva comanda, rodadas, valores e serviço", async () => {
    const f = await fixture(),
      { order, comandaId } = await f.table();
    const before = await facts(f.t, order);
    const beforeComanda = await f.t.run((ctx) => ctx.db.get(comandaId));
    const rounds = await f.t.run((ctx) =>
      ctx.db.query("presencialRounds").collect(),
    );
    await f.t.mutation(returnApi.apply, await f.payload(order, "cozinha"));
    const after = await facts(f.t, order);
    expect(after.items[0]).toMatchObject({
      statusProducao: "em_producao",
      presencialWorkVersion: before.items[0].presencialWorkVersion! + 1,
    });
    expect(after.items[0].quantidade).toBe(before.items[0].quantidade);
    expect(after.items[0].subtotal).toBe(before.items[0].subtotal);
    expect(after.items[0].presencialSentAt).toBe(
      before.items[0].presencialSentAt,
    );
    expect(after.pedido!.totalLiquido).toBe(before.pedido!.totalLiquido);
    expect(after.pedido!.status).toBe("em_producao");
    expect(await f.t.run((ctx) => ctx.db.get(comandaId))).toEqual(
      beforeComanda,
    );
    expect(
      await f.t.run((ctx) => ctx.db.query("presencialRounds").collect()),
    ).toEqual(rounds);
    expect(after.baskets).toEqual(before.baskets);
    await f.t.mutation(api.venda.presencialPreparation.complete, {
      ...basic(f.manager.scope),
      sector: "cozinha",
      itemId: after.items[0]._id,
      expectedVersion: after.items[0].presencialWorkVersion!,
      requestId: nonce(9000),
    });
    expect((await facts(f.t, order)).items[0].statusProducao).toBe("pronto");
  });
  it("serviço confirmado não é desfeito nem com pedido sem pagamento", async () => {
    const f = await fixture(),
      { order } = await f.catalog();
    await f.t.run(async (ctx) => {
      const before = (await ctx.db.query("orderConferences").collect())[0];
      const service = {
        actor: {
          operatorId: f.manager.id,
          name: "Gerente fictício",
          role: "gerente",
        },
        at: Date.now(),
      };
      await ctx.db.patch(before._id, { state: "picked_up", service });
    });
    const before = await facts(f.t, order);
    expect(await f.available(order)).toMatchObject({
      targets: [],
      blockedCode: "service_recorded",
      nextFlow: "issue",
    });
    await expect(
      f.t.mutation(returnApi.apply, await f.payload(order, "cozinha")),
    ).rejects.toThrow("sector_return_unavailable");
    expect(await facts(f.t, order)).toEqual(before);
  });
  it("DEC397 sem itens concluídos encaminha correção sem inventar retorno ou apagar aceite", async () => {
    const f = await fixture(),
      { order } = await f.catalog(false);
    expect(await f.available(order)).toMatchObject({
      canApply: true,
      blockedCode: null,
      nextFlow: null,
    });
    const before = await facts(f.t, order);
    await f.t.mutation(returnApi.apply, {
      ...(await f.payload(order, "cozinha")),
      itemKey: "misto",
      requiresReturn: false,
    });
    const after = await facts(f.t, order);
    expect(after.accepted).toEqual(before.accepted);
    expect(after.conference?.corrections?.[0].requiresReturn).toBe(false);
    expect((await facts(f.t, order)).accepted!.state).toBe("aceito");
  });
  it("revogar o colaborador após a consulta impede aplicar retorno e consultar histórico", async () => {
    const f = await fixture(),
      { order } = await f.catalog();
    const payload = await f.payload(order, "cozinha");
    const before = await facts(f.t, order);
    await f.t.run((ctx) => ctx.db.patch(f.manager.id, { active: false }));
    await expect(f.t.mutation(returnApi.apply, payload)).rejects.toThrow(
      "client_unauthenticated",
    );
    await expect(
      f.t.query(returnApi.history, {
        ...f.manager.scope,
        order,
        paginationOpts: page,
      }),
    ).rejects.toThrow("client_unauthenticated");
    expect(await facts(f.t, order)).toEqual(before);
  });
  it("cancelamento não é reaberto por retorno de setor", async () => {
    const f = await fixture(),
      { order } = await f.catalog();
    await f.t.run(async (ctx) => {
      const request = (await ctx.db.get(order.requestId))!;
      const cancelled = {
        actor: {
          operatorId: f.manager.id,
          name: "Gerente fictício",
          role: "gerente",
        },
        at: Date.now(),
      };
      await ctx.db.patch(request._id, { cancelled });
    });
    const before = await facts(f.t, order);
    expect(await f.available(order)).toMatchObject({
      targets: [],
      blockedCode: "order_closed",
      nextFlow: "changes",
    });
    await expect(
      f.t.mutation(returnApi.apply, await f.payload(order, "cozinha")),
    ).rejects.toThrow("sector_return_unavailable");
    expect(await facts(f.t, order)).toEqual(before);
  });
});
