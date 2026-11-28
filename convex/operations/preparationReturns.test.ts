import { confirmFixtureOrder } from "./testConferenceFlow";
import { beforeAll, describe, expect, it } from "vitest";
import { convexTest, type TestConvex } from "convex-test";
import { anyApi, type ApiFromModules } from "convex/server";
import { api } from "../_generated/api";
import schema from "../schema";
import type * as returnsModule from "./returns";
import type * as itemModule from "./preparationReturns";
import type { BasketOrder } from "./basketContracts";
import { ensureRegistry } from "../clients/registry";

const returnApi = (
  anyApi as unknown as ApiFromModules<{
    "operations/returns": typeof returnsModule;
  }>
).operations.returns;
const itemApi = (
  anyApi as unknown as ApiFromModules<{
    "operations/preparationReturns": typeof itemModule;
  }>
).operations.preparationReturns;
const modules = {
  "./operations/preparationReturns.ts": () => import("./preparationReturns"),
  "./operations/cardPreparation.ts": () => import("./cardPreparation"),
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
// Module initialization belongs to suite setup; each case still uses a fresh DB/session fixture.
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
  async function catalog(ready = true) {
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
    ].map(({ key, cents }) => ({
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
  async function table(ready = true) {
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
    if (ready) await release(order);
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

async function startedCatalog(f: Awaited<ReturnType<typeof fixture>>) {
  const value = await f.catalog(false);
  await f.t.mutation(api.catalog.preparation.advance, {
    ...basic(f.manager.scope),
    unit: "matriz",
    mode: "producao",
    sector: "cozinha",
    orderId: value.orderId,
    itemKey: "misto",
    action: "start",
    expectedVersion: 0,
  });
  return value;
}
async function itemPayload(
  f: Awaited<ReturnType<typeof fixture>>,
  order: BasketOrder,
  key: string,
  op = 900,
) {
  const state = await f.t.query(itemApi.availability, {
    ...f.manager.scope,
    order,
  });
  return {
    ...f.manager.scope,
    order,
    itemKey: key,
    reason: "Início registrado por engano",
    expectedFingerprint: state.fingerprint,
    operationId: nonce(op),
  };
}
describe("DEC-CATALOGO-378 retorno apenas do preparo", () => {
  it.each(["atendimento", "separacao"] as const)(
    "DEC397 item em andamento encaminha para %s sem alterar preparo e exige nova conferência",
    async (target) => {
      const f = await fixture(),
        { order, orderId } = await startedCatalog(f);
      const before = await facts(f.t, order),
        payload = {
          ...(await itemPayload(f, order, "misto", 397100)),
          target,
          requiresReturn: false,
        };
      const result = await f.t.mutation(itemApi.apply, payload);
      expect(await f.t.mutation(itemApi.apply, payload)).toEqual(result);
      const after = await facts(f.t, order);
      expect(after.accepted).toEqual(before.accepted);
      expect(after.request).toEqual(before.request);
      expect(after.finance).toEqual(before.finance);
      expect(after.returns).toHaveLength(1);
      expect(after.conference?.corrections?.[0]).toMatchObject({
        itemKey: "misto",
        target,
        requiresReturn: false,
      });
      const scope = { ...basic(f.manager.scope), order };
      let row = (await f.t.query(api.operations.fulfillment.detail, scope))!;
      await expect(
        f.t.mutation(api.operations.fulfillment.correctionChange, {
          ...scope,
          action: "correct",
          correctionId: row.corrections[0].id,
          expectedVersion: row.version,
          expectedFingerprint: row.reviewFingerprint,
          operationId: nonce(397101),
        }),
      ).rejects.toThrow("correction_not_ready");
      await f.t.mutation(api.catalog.preparation.advance, {
        ...basic(f.manager.scope),
        unit: "matriz",
        mode: "producao",
        sector: "cozinha",
        orderId,
        itemKey: "misto",
        action: "complete",
        expectedVersion: 1,
      });
      row = (await f.t.query(api.operations.fulfillment.detail, scope))!;
      await f.t.mutation(api.operations.fulfillment.correctionChange, {
        ...scope,
        action: "correct",
        correctionId: row.corrections[0].id,
        expectedVersion: row.version,
        expectedFingerprint: row.reviewFingerprint,
        operationId: nonce(397102),
      });
      expect(
        (await f.t.query(api.operations.fulfillment.detail, scope))!,
      ).toMatchObject({
        state: "pending",
        confirmed: null,
        needsReconference: true,
        correctionsPending: false,
      });
      await expect(
        f.t.mutation(itemApi.apply, { ...payload, requiresReturn: true }),
      ).rejects.toThrow("sector_return_conflict");
    },
  );
  it("DEC397 confirmação gerencial retorna o preparo original mantendo responsável diferente", async () => {
    const f = await fixture(),
      { order } = await startedCatalog(f);
    await f.t.mutation(itemApi.apply, {
      ...(await itemPayload(f, order, "misto", 397103)),
      target: "atendimento",
      requiresReturn: true,
    });
    const after = await facts(f.t, order);
    expect(
      after.accepted!.workItems?.find((item) => item.itemKey === "misto")
        ?.state,
    ).toBe("pending");
    expect(after.conference?.corrections?.[0]).toMatchObject({
      itemKey: "misto",
      target: "atendimento",
      station: "separacao",
      requiresReturn: true,
      authorized: { returnId: after.returns[0]._id },
    });
  });
  it("DEC395: retorno inicial cria conferência obrigatória e pendência única também em legado", async () => {
    const f = await fixture(),
      { order, orderId } = await startedCatalog(f);
    const old = await facts(f.t, order);
    await f.t.run(async (ctx) => {
      if (old.conference) await ctx.db.delete(old.conference._id);
      await ctx.db.patch(orderId, { conferenceRequired: false });
    });
    const payload = await itemPayload(f, order, "misto");
    const saved = await f.t.mutation(itemApi.apply, payload);
    const after = await facts(f.t, order);
    expect(after.accepted!.conferenceRequired).toBe(true);
    expect(after.request).toEqual(old.request);
    expect(after.conference).toMatchObject({
      state: "pending",
      corrections: [
        expect.objectContaining({
          itemKey: "misto",
          authorized: { returnId: saved.id, fact: expect.any(Object) },
        }),
      ],
    });
    expect(after.accepted!.receipt).toEqual(old.accepted!.receipt);
    expect(await f.t.mutation(itemApi.apply, payload)).toEqual(saved);
    expect((await facts(f.t, order)).conference).toEqual(after.conference);
    expect(
      await f.t.query(
        api.operations.fulfillment.corrections,
        basic(f.manager.scope),
      ),
    ).toHaveLength(1);
  });
  it("reabre só o item iniciado, conserva aceite, escolhas, outros itens, pagamento e histórico", async () => {
    const f = await fixture(),
      { order, orderId } = await startedCatalog(f);
    for (const [action, expectedVersion] of [
      ["start", 0],
      ["complete", 1],
    ] as const) {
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
    }
    await f.t.run((ctx) =>
      ctx.db.insert("orderFinancialRecords", {
        unit: "matriz",
        order,
        orderKey: "catalog:" + order.requestId,
        version: 1,
        state: "pending",
        updatedAt: Date.now(),
        receipt: {
          method: "credit",
          amountCents: 1400,
          tenderCents: null,
          changeCents: null,
          terminal: "Sipag",
          reference: "Teste fictício",
          fact: {
            actor: {
              operatorId: f.manager.id,
              name: "Gerente fictício",
              role: "gerente",
            },
            at: Date.now(),
          },
        },
      }),
    );
    const before = await facts(f.t, order),
      payload = await itemPayload(f, order, "misto");
    await f.t.mutation(itemApi.apply, payload);
    const after = await facts(f.t, order),
      item = after.accepted!.workItems!.find((i) => i.itemKey === "misto")!;
    expect(item.state).toBe("pending");
    expect(item.version).toBe(2);
    expect(item.startedAt).toBeUndefined();
    expect(after.accepted!.workItems!.find((i) => i.itemKey === "pao")).toEqual(
      before.accepted!.workItems!.find((i) => i.itemKey === "pao"),
    );
    expect(after.request).toEqual(before.request);
    expect(after.accepted!.receipt).toEqual(before.accepted!.receipt);
    expect(after.accepted!.preparationStartedAt).toEqual(
      before.accepted!.preparationStartedAt,
    );
    expect(after.finance).toEqual(before.finance);
    expect(after.conference).toMatchObject({
      state: "pending",
      corrections: [
        expect.objectContaining({
          itemKey: "misto",
          reason: payload.reason,
          requiresReturn: true,
          authorized: expect.any(Object),
        }),
      ],
    });
    expect(after.dispatches).toEqual(before.dispatches);
    expect(after.returns[0]).toMatchObject({
      preparationItem: { key: "misto", name: "Misto quente" },
      reason: payload.reason,
      sourceStage: "Em preparo",
      fact: { actor: { operatorId: f.manager.id } },
    });
    const history = await f.t.query(returnApi.history, {
      ...f.manager.scope,
      order,
      paginationOpts: page,
    });
    expect(history.page[0].label).toBe("Misto quente · Aguardando preparo");
    await f.t.mutation(api.catalog.preparation.advance, {
      ...basic(f.manager.scope),
      unit: "matriz",
      mode: "producao",
      sector: "cozinha",
      orderId,
      itemKey: "misto",
      action: "start",
      expectedVersion: item.version,
    });
    expect(
      (await facts(f.t, order)).accepted!.workItems!.find(
        (i) => i.itemKey === "misto",
      )!.state,
    ).toBe("in_progress");
    const events = await f.t.run((ctx) =>
      ctx.db.query("catalogPreparationEvents").collect(),
    );
    expect(
      events.filter((e) => e.itemKey === "misto").map((e) => e.action),
    ).toEqual(["start", "start"]);
  });
  it("repetição é idempotente e não aceita reutilizar a operação com outro motivo", async () => {
    const f = await fixture(),
      { order } = await startedCatalog(f),
      payload = await itemPayload(f, order, "misto");
    const result = await f.t.mutation(itemApi.apply, payload);
    expect(await f.t.mutation(itemApi.apply, payload)).toEqual(result);
    await expect(
      f.t.mutation(itemApi.apply, { ...payload, reason: "Outro motivo" }),
    ).rejects.toThrow("sector_return_conflict");
    expect((await facts(f.t, order)).returns).toHaveLength(1);
  });
  it.each(["", "ab", "x".repeat(501)])(
    "motivo inválido não altera o pedido: %s",
    async (reason) => {
      const f = await fixture(),
        { order } = await startedCatalog(f),
        payload = await itemPayload(f, order, "misto"),
        before = await facts(f.t, order);
      await expect(
        f.t.mutation(itemApi.apply, { ...payload, reason }),
      ).rejects.toThrow("sector_return_invalid");
      expect(await facts(f.t, order)).toEqual(before);
    },
  );
  it("só gerente autorizado retorna; outra unidade não lê nem grava", async () => {
    const f = await fixture(),
      { order } = await startedCatalog(f),
      payload = await itemPayload(f, order, "misto"),
      before = await facts(f.t, order);
    expect(
      await f.t.query(itemApi.availability, { ...f.attendant.scope, order }),
    ).toMatchObject({ canApply: false, items: [] });
    await expect(
      f.t.mutation(itemApi.apply, {
        ...payload,
        credential: f.attendant.scope.credential,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(itemApi.availability, { ...f.otherUnit.scope, order }),
    ).rejects.toThrow("client_forbidden");
    expect(await facts(f.t, order)).toEqual(before);
  });
  it("revisão concorrente bloqueia o comando sem alterar outro item", async () => {
    const f = await fixture(),
      { order, orderId } = await startedCatalog(f),
      payload = await itemPayload(f, order, "misto");
    await f.t.run(async (ctx) => {
      const row = (await ctx.db.get(orderId))!;
      await ctx.db.patch(orderId, { version: row.version + 1 });
    });
    const before = await facts(f.t, order);
    await expect(f.t.mutation(itemApi.apply, payload)).rejects.toThrow(
      "sector_return_conflict",
    );
    expect(await facts(f.t, order)).toEqual(before);
  });
  it("não retorna item pendente nem pedido pronto e liberado", async () => {
    const f = await fixture(),
      { order, orderId } = await f.catalog(false);
    // Legacy unsent work remains non-returnable; new acceptances start immediately.
    await f.t.run(async (ctx) => {
      const row = (await ctx.db.get(orderId))!;
      await ctx.db.patch(orderId, {
        workItems: row.workItems?.map((i) => ({
          ...i,
          state: "pending" as const,
          startedAt: undefined,
          startedBy: undefined,
        })),
      });
    });
    const before = await facts(f.t, order);
    await expect(
      f.t.mutation(itemApi.apply, await itemPayload(f, order, "misto")),
    ).rejects.toThrow("sector_return_unavailable");
    expect(await facts(f.t, order)).toEqual(before);
    const ready = await f.catalog(true);
    expect(
      (
        await f.t.query(itemApi.availability, {
          ...f.manager.scope,
          order: ready.order,
        })
      ).items,
    ).toEqual([]);
    await expect(
      f.t.mutation(
        itemApi.apply,
        await itemPayload(f, ready.order, "misto", 901),
      ),
    ).rejects.toThrow("sector_return_unavailable");
  });
  it("saída registrada bloqueia retorno mesmo com item em andamento", async () => {
    const f = await fixture(),
      { order } = await startedCatalog(f);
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
        orderKey: "catalog:" + order.requestId,
        state: "en_route",
        version: 1,
        assignedTo: f.manager.id,
        assignedName: "Gerente fictício",
        assigned: fact,
        departed: fact,
      });
    });
    const before = await facts(f.t, order);
    expect(
      (await f.t.query(itemApi.availability, { ...f.manager.scope, order }))
        .items,
    ).toEqual([]);
    await expect(
      f.t.mutation(itemApi.apply, await itemPayload(f, order, "misto")),
    ).rejects.toThrow("sector_return_unavailable");
    expect(await facts(f.t, order)).toEqual(before);
  });
  it("presencial permanece na fila, exige reinício e conserva mesa, rodada e aceite", async () => {
    const f = await fixture(),
      { order } = await f.table(false),
      before = await facts(f.t, order),
      item = before.items[0],
      payload = await itemPayload(f, order, item._id);
    await f.t.mutation(itemApi.apply, payload);
    const after = await facts(f.t, order);
    expect(after.items[0]).toMatchObject({
      statusProducao: "em_producao",
      presencialPreparationWaiting: true,
      presencialWorkVersion: item.presencialWorkVersion! + 1,
    });
    expect(after.pedido).toEqual(before.pedido);
    expect(after.finance).toEqual(before.finance);
    expect(after.conference).toMatchObject({
      state: "pending",
      corrections: [
        expect.objectContaining({
          itemKey: item._id,
          requiresReturn: true,
          authorized: expect.any(Object),
        }),
      ],
    });
    const work = { ...basic(f.manager.scope), sector: "cozinha" as const };
    const queue = await f.t.query(api.venda.presencialPreparation.queue, {
      ...work,
      paginationOpts: page,
    });
    expect(queue.page.some((row) => row.pedidoId === order.pedidoId)).toBe(
      true,
    );
    const detail = await f.t.query(api.venda.presencialPreparation.detail, {
      ...work,
      pedidoId: order.pedidoId,
    });
    expect(detail.items[0].waitingForPreparation).toBe(true);
    const version = after.items[0].presencialWorkVersion!;
    await expect(
      f.t.mutation(api.venda.presencialPreparation.complete, {
        ...work,
        itemId: item._id,
        expectedVersion: version,
        requestId: nonce(910),
      }),
    ).rejects.toThrow("mesas_conflict");
    await f.t.mutation(api.venda.presencialPreparation.start, {
      ...work,
      itemId: item._id,
      expectedVersion: version,
      requestId: nonce(911),
    });
    await f.t.mutation(api.venda.presencialPreparation.complete, {
      ...work,
      itemId: item._id,
      expectedVersion: version + 1,
      requestId: nonce(912),
    });
    expect((await facts(f.t, order)).items[0].statusProducao).toBe("pronto");
    const events = await f.t.run((ctx) =>
      ctx.db.query("eventosPedido").collect(),
    );
    expect(events.map((e) => e.tipo)).toContain("item_preparo_retornado");
    expect(events.map((e) => e.tipo)).toContain("item_preparo_iniciado");
  });
});
