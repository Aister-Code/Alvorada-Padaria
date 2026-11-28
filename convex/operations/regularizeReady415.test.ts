import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import { anyApi, type ApiFromModules } from "convex/server";
import type * as regularizationModule from "./regularizeReady415";
import schema from "../schema";
import { api } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
import { currentReceipt } from "../catalog/requests";
import { conferenceSource } from "./fulfillment";
import { readServiceJourney } from "./serviceJourney";
import { readOrderHistoryPrelude } from "./orderHistoryPrelude";

const regularization = (
  anyApi as unknown as ApiFromModules<{
    "operations/regularizeReady415": typeof regularizationModule;
  }>
).operations.regularizeReady415;
const modules = {
  "./operations/regularizeReady415.ts": () => import("./regularizeReady415"),
  "./operations/fulfillment.ts": () => import("./fulfillment"),
  "./operations/dispatch.ts": () => import("./dispatch"),
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
};
const decisionId = "DEC-CATALOGO-415" as const;
const nonce = (n: number) => n.toString(16).padStart(64, "0");

async function fixture() {
  const t = convexTest(schema, modules);
  const scope = { credential: nonce(415), unit: "matriz" };
  const seeded = await t.run(async (ctx) => {
    const manager = await ctx.db.insert("operators", {
      operatorId: "QA415",
      name: "Gerente de teste",
      role: "gerente",
      units: ["matriz"],
      active: true,
      pinHash: "fixture",
    });
    await ctx.db.insert("operatorSessions", {
      operatorRef: manager,
      credentialHash: await sessionDigest(scope.credential),
      baseRole: "gerente",
      units: ["matriz"],
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 3600000,
    });
    const courier = await ctx.db.insert("operators", {
      operatorId: "QA415D",
      name: "Entregador de teste",
      role: "delivery",
      units: ["matriz"],
      active: true,
      pinHash: "fixture",
    });
    const categoryId = await ctx.db.insert("categories", {
      name: "Pães",
      slug: "paes",
      icon: "food",
      active: true,
      order: 1,
    });
    const productId = await ctx.db.insert("products", {
      name: "Pão",
      description: "Pão",
      documentKey: "pao",
      categoryId,
      basePrice: 5,
      priceStatus: "confirmado",
      active: true,
      featured: false,
    });
    const item = {
      itemKey: "pao",
      productId,
      productKey: "pao",
      name: "Pão",
      description: "Pão",
      categoryId,
      categoryName: "Pães",
      productVersion: "1",
      categoryVersion: "1",
      origin: null,
      productionSector: null,
      documentVersion: null,
      availabilityVersion: null,
      quantity: 1,
      note: "",
      option: null,
      legacySizeLabel: null,
      baseCents: 500,
      unitCents: 500,
      totalCents: 500,
      upgrade: null,
      complements: [],
      pizza: null,
    };
    const contact = { name: "Cliente de teste", phone: "69999990000" };
    const address = {
      id: "home",
      logradouro: "Rua de teste",
      numero: "1",
      bairro: "Centro",
      complemento: "",
      referencia: "",
    };
    const contextId = await ctx.db.insert("catalogCustomerContexts", {
      credentialHash: "fixture",
      unit: "matriz",
      version: 1,
      contact,
      addresses: [address],
      selectedAddressId: "home",
      ruralCustomer: false,
      createdAt: 1,
      updatedAt: 1,
    });
    const bag = {
      contractVersion: "catalog-checkout-bag-v2" as const,
      unit: "matriz" as const,
      contextVersion: 1,
      items: [item],
      issues: [],
      subtotalCents: 500,
      conditionsHash: "fixture",
      priceChanged: false,
    };
    const delivery = {
      unit: "matriz" as const,
      contextVersion: 1,
      ratesVersion: 1,
      fulfillment: "delivery" as const,
      destination: address,
      rule: "urban" as const,
      ruleSource: "manager" as const,
      amountCents: 300,
    };
    const bagQuoteId = await ctx.db.insert("catalogBagQuotes", {
      ...bag,
      contextId,
      inputs: [],
      requestId: "fixture",
      fingerprint: "fixture",
      issuedAt: 1,
    });
    const deliveryQuoteId = await ctx.db.insert("catalogDeliveryQuotes", {
      ...delivery,
      contextId,
      requestId: "fixture",
      fingerprint: "fixture",
      issuedAt: 1,
    });
    const fact = {
      actor: { operatorId: manager, name: "Gerente original", role: "gerente" },
      at: 1000,
    };
    const orders = [];
    for (const protocolNumber of [2, 3, 4, 5, 6, 7]) {
      const requestId = await ctx.db.insert("catalogOrderRequests", {
        contractVersion: "catalog-order-request-v1",
        version: 1,
        unit: "matriz",
        status: "aguardando_atendente",
        contextVersion: 1,
        contact,
        bag: { ...bag, quoteId: bagQuoteId, issuedAt: 1, confirmedAt: 1 },
        delivery: {
          ...delivery,
          quoteId: deliveryQuoteId,
          issuedAt: 1,
          confirmedAt: 1,
        },
        subtotalCents: 500,
        deliveryCents: 300,
        totalCents: 800,
        payment: {
          method: "credit",
          cashChange: null,
          cashTenderCents: null,
          collectionAt: "delivery",
          changeCents: null,
        },
        origin: "catalog",
        submittedAt: 1,
        contextId,
        bagQuoteId,
        deliveryQuoteId,
        fingerprint: "fixture",
        protocolNumber,
        attendanceState: "aceito",
      });
      const request = (await ctx.db.get(requestId))!;
      const acceptedOrderId = await ctx.db.insert("catalogOperationalOrders", {
        requestId,
        unit: "matriz",
        mode: "atendimento",
        version: 1,
        sourceVersion: 1,
        state: "aceito",
        receipt: currentReceipt(request),
        routes: [
          { itemKey: "pao", name: "Pão", quantity: 1, sector: "atendimento" },
        ],
        acceptedAt: 1,
        acceptedBy: fact.actor,
        workItems: [{ itemKey: "pao", state: "complete", version: 1 }],
        preparationReadyAt: 500,
        conferenceRequired: true,
      });
      await ctx.db.patch(requestId, { acceptedOrderId });
      const order = { kind: "catalog" as const, requestId };
      const source = await conferenceSource(ctx, "matriz", order);
      const conferenceId = await ctx.db.insert("orderConferences", {
        unit: "matriz",
        order,
        orderKey: `catalog:${requestId}`,
        state: "released",
        version: 6,
        fingerprint: source.fingerprint,
        checkedKeys: ["pao"],
        sender: fact,
        owner: fact,
        released: fact,
        updatedAt: fact.at,
      });
      await ctx.db.insert("orderConferenceEvents", {
        unit: "matriz",
        orderKey: `catalog:${requestId}`,
        conferenceId,
        version: 6,
        action: "release",
        fact,
        note: "Liberação original",
        fingerprint: source.fingerprint,
      });
      orders.push({ order, conferenceId, acceptedOrderId });
    }
    return { manager, courier, orders };
  });
  const preview = () => t.query(regularization.preview, { decisionId });
  const apply = async (expected?: Awaited<ReturnType<typeof preview>>) => {
    const tickets = expected ?? (await preview());
    return t.mutation(regularization.apply, {
      decisionId,
      expected: tickets.map(({ requestId, version, fingerprint }) => ({
        requestId,
        version,
        fingerprint,
      })),
    });
  };
  const snapshot = () =>
    t.run(async (ctx) => ({
      conferences: await ctx.db.query("orderConferences").collect(),
      events: await ctx.db.query("orderConferenceEvents").collect(),
      requests: await ctx.db.query("catalogOrderRequests").collect(),
      work: await ctx.db.query("catalogOperationalOrders").collect(),
      dispatches: await ctx.db.query("orderDispatches").collect(),
      financial: await ctx.db.query("orderFinancialRecords").collect(),
      operators: await ctx.db.query("operators").collect(),
    }));
  return { t, scope, ...seeded, preview, apply, snapshot };
}

describe("DEC415 — lote administrativo restrito", () => {
  it("prévia não escreve; preserva histórico, fatos e todos os outros registros", async () => {
    const f = await fixture();
    await f.t.run(async (ctx) => {
      const row = (await ctx.db.get(f.orders[4].conferenceId))!;
      await ctx.db.patch(row._id, {
        confirmation: {
          fact: row.released!,
          fingerprint: row.fingerprint,
          version: row.version,
        },
      });
    });
    const before = await f.snapshot();
    const preview = await f.preview();
    expect(await f.snapshot()).toEqual(before);
    expect(preview.every((r) => r.stage === "delivery")).toBe(true);
    expect(preview.map((r) => r.number)).toEqual([
      "#000002",
      "#000003",
      "#000004",
      "#000005",
      "#000006",
    ]);
    await f.apply(preview);
    const after = await f.snapshot();
    expect({ ...after, conferences: [] }).toEqual({
      ...before,
      conferences: [],
    });
    expect(after.conferences[5]).toEqual(before.conferences[5]);
    for (const [index, old] of before.conferences.slice(0, 5).entries()) {
      const row = after.conferences[index];
      expect(row.readyRegularization).toMatchObject({
        decisionId,
        previousVersion: old.version,
        previousRelease: old.released,
        previousUpdatedAt: old.updatedAt,
      });
      expect(row.readyRegularization?.previousConfirmation).toEqual(
        old.confirmation,
      );
      expect(row.confirmation).toEqual({
        fact: old.released,
        fingerprint: old.fingerprint,
        version: old.version + 1,
      });
      expect(row.released).toBeUndefined();
      expect(row.state).toBe("pending");
      const journey = await f.t.run((ctx) =>
        readServiceJourney(ctx, "matriz", row.order),
      );
      expect(journey).toMatchObject({ stage: "ready", released: false });
    }
    const history = await f.t.run((ctx) =>
      readOrderHistoryPrelude(ctx, "matriz", f.orders[0].order),
    );
    expect(history!.conference).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          label: "Pedido conferido e liberado",
          at: 1000,
        }),
        expect.objectContaining({
          label: "Regularizado em Prontos",
          actor: null,
        }),
      ]),
    );
    await f.apply(preview);
    expect(await f.snapshot()).toEqual(after);
    const regularized = await f.preview();
    expect(
      regularized.every((r) => r.stage === "ready" && r.readyForCourierChoice),
    ).toBe(true);
  });

  it("conflito no último pedido impede todas as alterações", async () => {
    const f = await fixture();
    const preview = await f.preview();
    preview[4].version--;
    const before = await f.snapshot();
    await expect(f.apply(preview)).rejects.toThrow("regularization_conflict");
    expect(await f.snapshot()).toEqual(before);
  });

  it("nega lote incompleto, repetido e pedido fora do alcance", async () => {
    const f = await fixture();
    const expected = await f.preview();
    for (const payload of [
      expected.slice(1),
      expected.map((r, i) => (i === 4 ? expected[0] : r)),
      expected.map((r, i) =>
        i === 4 ? { ...r, requestId: f.orders[5].order.requestId } : r,
      ),
    ])
      await expect(f.apply(payload)).rejects.toThrow(
        "regularization_scope_mismatch",
      );
  });

  it.each(["cancelled", "preparation", "changed", "service", "assigned"])(
    "nega mudança de elegibilidade %s sem alterar os demais pedidos",
    async (condition) => {
      const f = await fixture();
      const preview = await f.preview();
      await f.t.run(async (ctx) => {
        const { order, conferenceId, acceptedOrderId } = f.orders[4];
        const row = (await ctx.db.get(conferenceId))!;
        if (condition === "cancelled")
          await ctx.db.patch(order.requestId, { cancelled: row.released });
        if (condition === "preparation")
          await ctx.db.patch(acceptedOrderId, {
            workItems: [{ itemKey: "pao", state: "pending", version: 2 }],
          });
        if (condition === "changed")
          await ctx.db.patch(acceptedOrderId, { version: 2 });
        if (condition === "service")
          await ctx.db.patch(conferenceId, { service: row.released });
        if (condition === "assigned")
          await ctx.db.insert("orderDispatches", {
            unit: "matriz",
            order,
            orderKey: row.orderKey,
            state: "assigned",
            version: 1,
            assignedTo: f.courier,
            assignedName: "Entregador",
            assigned: row.released!,
          });
      });
      const before = await f.snapshot();
      await expect(f.apply(preview)).rejects.toThrow(
        "regularization_ineligible",
      );
      expect(await f.snapshot()).toEqual(before);
    },
  );

  it.each(["received", "refused"] as const)(
    "escolha em Prontos, encaminhamento e decisão %s sem reabrir no reintento",
    async (outcome) => {
      const f = await fixture();
      const preview = await f.preview();
      await f.apply(preview);
      const order = f.orders[0].order;
      const basic = { ...f.scope, order };
      const c = (await f.t.query(api.operations.fulfillment.detail, basic))!;
      expect(c).toMatchObject({
        courierRequired: true,
        canAssignCourier: true,
        courier: null,
        released: null,
      });
      expect(c.confirmed?.at).toBe(1000);
      await f.t.mutation(api.operations.dispatch.change, {
        ...basic,
        mode: "atendimento",
        action: "assign",
        courierId: f.courier,
        expectedVersion: 0,
        operationId: nonce(4151),
      });
      expect(
        await f.t.run((ctx) => readServiceJourney(ctx, "matriz", order)),
      ).toMatchObject({ stage: "ready", released: false });
      const deliveryScope = { ...basic, mode: "delivery" as const };
      let d = await f.t.query(api.operations.dispatch.detail, deliveryScope);
      const receipt = () => ({
        ...deliveryScope,
        expectedVersion: d.dispatch!.version,
        expectedFingerprint: d.handoff.fingerprint,
      });
      await expect(
        f.t.mutation(api.operations.dispatch.checkReceipt, receipt()),
      ).rejects.toThrow();
      await f.t.mutation(api.operations.fulfillment.change, {
        ...basic,
        action: "release",
        expectedVersion: c.version,
        expectedFingerprint: c.reviewFingerprint,
        expectedCourierVersion: d.dispatch!.version,
        operationId: nonce(4152),
      });
      d = await f.t.query(api.operations.dispatch.detail, deliveryScope);
      await f.t.mutation(api.operations.dispatch.checkReceipt, receipt());
      d = await f.t.query(api.operations.dispatch.detail, deliveryScope);
      expect(d.handoff.checked).toBeTruthy();
      expect(d.handoff.confirmed).toBeNull();
      if (outcome === "received") {
        await f.t.mutation(api.operations.dispatch.confirmReceipt, receipt());
        expect(
          (await f.t.query(api.operations.dispatch.detail, deliveryScope))
            .handoff.confirmed,
        ).toBeTruthy();
      } else {
        await f.t.mutation(api.operations.dispatch.refuseReceipt, {
          ...receipt(),
          operationId: nonce(4153),
          conferenceVersion: d.refusalReview!.version,
          reviewFingerprint: d.refusalReview!.fingerprint,
          itemKey: "pao",
          target: "separacao",
          requiresReturn: false,
          note: "Embalagem precisa ser corrigida",
        });
        expect(
          (await f.t.query(api.operations.dispatch.detail, deliveryScope))
            .handoff.refused,
        ).toBeTruthy();
      }
      const after = await f.snapshot();
      await f.apply(preview);
      expect(await f.snapshot()).toEqual(after);
    },
  );
});
