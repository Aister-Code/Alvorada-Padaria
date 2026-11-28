import { afterEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import type { FunctionArgs } from "convex/server";
import type { TableNames } from "../_generated/dataModel";
import schema from "../schema";
import { api } from "../_generated/api";
import type { BagInput } from "./bagContracts";

const modules = {
  "./operations/fulfillment.ts": () => import("../operations/fulfillment"),
  "./operations/changes.ts": () => import("../operations/changes"),
  "./operations/finance.ts": () => import("../operations/finance"),
  "./operations/baskets.ts": () => import("../operations/baskets"),
  "./production/stations.ts": () => import("../production/stations"),
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./auth/sessions.ts": () => import("../auth/sessions"),
  "./catalog/customerContexts.ts": () => import("./customerContexts"),
  "./catalog/bag.ts": () => import("./bag"),
  "./catalog/delivery.ts": () => import("./delivery"),
  "./catalog/requests.ts": () => import("./requests"),
  "./catalog/tracking.ts": () => import("./tracking"),
  "./catalog/preparation.ts": () => import("./preparation"),
  "./catalog/attendanceOrders.ts": () => import("./attendanceOrders"),
  "./catalog/alvoradaMigration.ts": () => import("./alvoradaMigration"),
};
const customer = "a".repeat(64),
  credential = "b".repeat(64),
  secondCredential = "c".repeat(64);
const access = {
  credential,
  unit: "matriz" as const,
  mode: "atendimento" as const,
};
const data = {
  contact: { name: "Cliente fictício", phone: "69999990000" },
  addresses: [
    {
      id: "home",
      logradouro: "Rua Um",
      numero: "10",
      bairro: "Centro",
      complemento: "",
      referencia: "",
    },
  ],
  selectedAddressId: "home",
};
const page = { numItems: 20, cursor: null };
const nonce = (n: number) => n.toString(16).padStart(64, "0");
type Db = ReturnType<typeof convexTest>;
async function fixture(role = "atendente", units = ["matriz"]) {
  const t = convexTest(schema, modules);
  const seeded = await t.run(async (ctx) => {
    const operatorId = await ctx.db.insert("operators", {
      operatorId: "TEST-248",
      name: "Atendente fictício",
      role,
      units,
      pinHash: "pin_4826",
      active: true,
    });
    await ctx.db.insert("productionAssignments", {
      unit: "matriz",
      operatorRef: operatorId,
      stations: ["separacao"],
      version: 1,
      updatedBy: operatorId,
      updatedAt: Date.now(),
    });
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "food",
      active: true,
      order: 1,
    });
    const productId = await ctx.db.insert("products", {
      subcategory: "Tradicionais",
      name: "Misto Quente",
      description: "Pão, presunto e queijo.",
      documentKey: "misto",
      categoryId,
      basePrice: 9,
      priceStatus: "confirmado",
      active: true,
      featured: false,
    });
    return { operatorId, categoryId, productId };
  });
  await t.mutation(api.auth.operators.loginOperator, {
    operatorId: "TEST-248",
    pinHash: "pin_4826",
    credential,
  });
  const context = await t.mutation(api.catalog.customerContexts.open, {
    credential: customer,
    initialData: data,
  });
  return { t, context, ...seeded };
}
const simpleInput = (key = "misto", cents = 900): BagInput => ({
  itemKey: key,
  productKey: key,
  quantity: 2,
  optionKey: null,
  legacySizeIndex: null,
  complements: [],
  upgradeKey: null,
  note: "Bem tostado",
  expectedUnitCents: cents,
  pizza: null,
});
async function submit(t: Db, inputs = [simpleInput()], n = 1, pickup = false) {
  const context = (await t.query(api.catalog.customerContexts.read, {
    credential: customer,
  }))!;
  const preview = (await t.query(api.catalog.bag.preview, {
    credential: customer,
    items: inputs,
  }))!;
  const bag = await t.mutation(api.catalog.bag.quote, {
    credential: customer,
    requestId: nonce(n * 10),
    expectedContextVersion: context.version,
    items: inputs,
    confirm: true,
    expectedConditionsHash: preview.conditionsHash,
  });
  expect(bag.issues).toEqual([]);
  const fulfillment = pickup ? ("pickup" as const) : ("delivery" as const);
  const destination = {
    credential: customer,
    fulfillment,
    addressId: pickup ? null : context.selectedAddressId,
  };
  const deliveryPreview = (await t.query(
    api.catalog.delivery.preview,
    destination,
  ))!;
  const delivery = await t.mutation(api.catalog.delivery.quote, {
    ...destination,
    requestId: nonce(n * 10 + 1),
    expectedContextVersion: context.version,
    confirm: true,
    expectedRatesVersion: deliveryPreview.ratesVersion,
    expectedAmountCents: deliveryPreview.amountCents,
  });
  return t.mutation(api.catalog.requests.submit, {
    credential: customer,
    operationId: nonce(n * 10 + 2),
    expectedContextVersion: context.version,
    bagQuoteId: bag.quoteId,
    deliveryQuoteId: delivery.quoteId,
    expectedTotalCents: bag.subtotalCents! + delivery.amountCents,
    payment: { method: "credit", cashChange: null, cashTenderCents: null },
  });
}
const argsFor = (
  requestId: FunctionArgs<
    typeof api.catalog.attendanceOrders.accept
  >["requestId"],
) => ({ ...access, requestId, expectedVersion: 1 });
async function allRows(t: Db) {
  return t.run(async (ctx) =>
    Object.fromEntries(
      await Promise.all(
        (Object.keys(schema.tables) as TableNames[]).map(async (table) => [
          table,
          await ctx.db.query(table).collect(),
        ]),
      ),
    ),
  );
}
afterEach(() => vi.useRealTimers());

const kitchenCredential = "d".repeat(64);
const kitchen = {
  credential: kitchenCredential,
  unit: "matriz" as const,
  mode: "producao" as const,
  sector: "cozinha" as const,
};
const separation = { ...access, sector: "atendimento" as const };
async function addOperator(
  t: Db,
  role = "producao",
  token = kitchenCredential,
  units = ["matriz"],
) {
  const operatorId = `TEST-${token[0]}`;
  const id = await t.run((ctx) =>
    ctx.db.insert("operators", {
      operatorId,
      name: `Colaborador ${token[0]}`,
      role,
      units,
      active: true,
      pinHash: "pin_4826",
    }),
  );
  if (role === "producao")
    await t.run((ctx) =>
      ctx.db.insert("productionAssignments", {
        unit: "matriz",
        operatorRef: id,
        stations: ["tradicionais", "artesanais", "pizzas", "montador"],
        version: 1,
        updatedBy: id,
        updatedAt: Date.now(),
      }),
    );
  await t.mutation(api.auth.operators.loginOperator, {
    operatorId,
    pinHash: "pin_4826",
    credential: token,
  });
  return id;
}
async function seedSeparation(t: Db) {
  await t.run(async (ctx) => {
    const categoryId = await ctx.db.insert("categories", {
      slug: "padaria",
      name: "Padaria",
      icon: "food",
      active: true,
      order: 2,
    });
    await ctx.db.insert("products", {
      categoryId,
      documentKey: "pao",
      name: "Pão francês",
      description: "Pão assado.",
      origin: "produzido",
      basePrice: 9,
      priceStatus: "confirmado",
      active: true,
      featured: false,
    });
  });
}
const conferenceManagerCredential = "f".repeat(64);
async function configureConferenceResponsible(
  t: Db,
  operatorId: Awaited<ReturnType<typeof fixture>>["operatorId"],
) {
  await addOperator(t, "gerente", conferenceManagerCredential);
  await t.mutation(api.operations.fulfillment.saveResponsibility, {
    credential: conferenceManagerCredential,
    unit: "matriz",
    operatorId,
    expectedVersion: 0,
    operationId: nonce(790000),
  });
}
async function accepted(
  pickup = false,
  onlySeparation = false,
  designateConference = false,
) {
  const f = await fixture();
  await addOperator(f.t);
  await seedSeparation(f.t);
  if (designateConference)
    await configureConferenceResponsible(f.t, f.operatorId);
  const sent = await submit(
    f.t,
    onlySeparation ? [simpleInput("pao")] : [simpleInput(), simpleInput("pao")],
    1,
    pickup,
  );
  const result = await f.t.mutation(
    api.catalog.attendanceOrders.accept,
    argsFor(sent.requestId),
  );
  if (designateConference) {
    const conference = await f.t.query(api.operations.fulfillment.detail, {
      credential,
      unit: "matriz",
      order: { kind: "catalog", requestId: sent.requestId },
    });
    expect(conference?.designated?.operatorId).toBe(f.operatorId);
    expect(conference?.canAct).toBe(true);
    expect((await f.t.run((ctx) => ctx.db.get(f.operatorId)))?.role).toBe(
      "atendente",
    );
  }
  return { ...f, sent, result };
}
const advance = (
  t: Db,
  orderId: FunctionArgs<typeof api.catalog.preparation.advance>["orderId"],
  scope: Pick<
    FunctionArgs<typeof api.catalog.preparation.advance>,
    "credential" | "unit" | "mode" | "sector"
  > = kitchen,
  itemKey = "misto",
  action: "start" | "complete" = "start",
  expectedVersion = action === "start" ? 0 : 1,
) =>
  t.mutation(api.catalog.preparation.advance, {
    ...scope,
    orderId,
    itemKey,
    action,
    expectedVersion,
  });
const history = (t: Db) =>
  t.query(api.catalog.tracking.customerHistory, {
    credential: customer,
    paginationOpts: page,
  });
const timeline = (
  t: Db,
  requestId: FunctionArgs<
    typeof api.catalog.tracking.customerEvents
  >["requestId"],
) =>
  t.query(api.catalog.tracking.customerEvents, {
    credential: customer,
    requestId,
    paginationOpts: page,
  });

let conferenceOperation = 800000;
async function releaseConference(
  t: Db,
  requestId: FunctionArgs<
    typeof api.catalog.tracking.customerEvents
  >["requestId"],
) {
  const order = { kind: "catalog" as const, requestId };
  async function change(
    action: "claim" | "check" | "confirm" | "release",
    extras: { numbers?: string[]; key?: string; checked?: boolean } = {},
  ) {
    const detail = (await t.query(api.operations.fulfillment.detail, {
      credential,
      unit: "matriz",
      order,
    }))!;
    return t.mutation(api.operations.fulfillment.change, {
      credential,
      unit: "matriz",
      order,
      action,
      expectedVersion: detail.version,
      expectedFingerprint: detail.reviewFingerprint,
      operationId: nonce(++conferenceOperation),
      ...extras,
    });
  }
  await change("claim");
  const detail = (await t.query(api.operations.fulfillment.detail, {
    credential,
    unit: "matriz",
    order,
  }))!;
  for (const item of detail.items)
    await change("check", { key: item.key, checked: true });
  await change("confirm");
  await change("release");
}

describe("DEC-CATALOGO-249: preparo real por setor e item", () => {
  it.each([false, true])(
    "pedido misto %s preserva recibo e só fica pronto com todos os setores",
    async (pickup) => {
      const { t, sent, result } = await accepted(pickup, false, true),
        before = await allRows(t);
      expect((await history(t))!.page[0].stage).toBe("preparing");
      await advance(t, result.orderId, separation, "pao");
      const privateDetail = await t.query(api.catalog.tracking.operatorDetail, {
        credential: argsFor(sent.requestId).credential,
        unit: "matriz",
        mode: "atendimento",
        requestId: sent.requestId,
      });
      expect(privateDetail?.progress.workState).toBe("preparing");
      expect(privateDetail?.progress.sectors).toEqual([
        {
          sector: "cozinha",
          state: "in_progress",
          completedItems: 0,
          totalItems: 1,
        },
        {
          sector: "atendimento",
          state: "in_progress",
          completedItems: 0,
          totalItems: 1,
        },
      ]);
      expect((await timeline(t, sent.requestId))!.page).toHaveLength(3);
      const start = await advance(t, result.orderId);
      expect(start).toMatchObject({
        unit: "matriz",
        mode: "producao",
        origin: "catalog",
        sector: "cozinha",
        previousState: "pending",
        nextState: "in_progress",
        sourceVersion: 0,
        version: 1,
        workVersion: expect.any(Number),
        actor: { role: "atendente" },
      });
      expect((await history(t))!.page[0].stage).toBe("preparing");
      await advance(t, result.orderId, kitchen, "misto", "complete");
      expect((await history(t))!.page[0].stage).toBe("preparing");
      const kitchenQueue = await t.query(api.catalog.preparation.queue, {
        ...kitchen,
        paginationOpts: page,
      });
      expect(kitchenQueue.page).toEqual([]);
      expect(
        (
          await t.query(api.catalog.preparation.queue, {
            ...separation,
            paginationOpts: page,
          })
        ).page,
      ).toHaveLength(1);
      await advance(t, result.orderId, separation, "pao", "complete");
      expect((await history(t))!.page[0].stage).toBe("separating");
      await releaseConference(t, sent.requestId);
      const events = (await timeline(t, sent.requestId))!.page;
      expect(events.map((event) => event.kind)).toEqual([
        "submitted",
        "accepted",
        "preparing",
        "separating",
        pickup ? "pickup_ready" : "ready",
      ]);
      expect(
        events.find((event) => event.kind === "preparing")?.timestamp,
      ).toBe(start.timestamp);
      expect((await history(t))!.page[0].stage).toBe(
        pickup ? "pickup_ready" : "ready",
      );
      expect(
        await t.query(api.catalog.requests.read, {
          credential: customer,
          requestId: sent.requestId,
        }),
      ).toEqual(sent);
      expect(
        await t.mutation(
          api.catalog.attendanceOrders.accept,
          argsFor(sent.requestId),
        ),
      ).toEqual(result);
      const after = await allRows(t);
      for (const table of Object.keys(before))
        if (
          ![
            "catalogOperationalOrders",
            "catalogPreparationEvents",
            "catalogOrderRequestEvents",
            "orderConferences",
            "orderConferenceEvents",
            "orderConferenceOperations",
            "orderBasketControls",
            "orderBasketEvents",
          ].includes(table)
        )
          expect(after[table]).toEqual(before[table]);
      expect(after.catalogOrderRequestEvents[0]).toEqual(
        before.catalogOrderRequestEvents[0],
      );
      expect(after.catalogPreparationEvents).toHaveLength(4);
      expect(JSON.stringify(events)).not.toMatch(
        /actor|credential|contextId|operatorId|mode|sector|payment/,
      );
    },
  );
  it.each([false, true])(
    "pedido sem cozinha %s comunica início real da separação",
    async (pickup) => {
      const { t, sent, result } = await accepted(pickup, true, true);
      expect(
        (
          await t.query(api.catalog.preparation.queue, {
            ...kitchen,
            paginationOpts: page,
          })
        ).page,
      ).toEqual([]);
      expect((await history(t))!.page[0].stage).toBe("preparing");
      await advance(t, result.orderId, separation, "pao");
      expect((await history(t))!.page[0].stage).toBe("preparing");
      await advance(t, result.orderId, separation, "pao", "complete");
      expect((await history(t))!.page[0].stage).toBe("separating");
      await releaseConference(t, sent.requestId);
      expect(
        (await timeline(t, sent.requestId))!.page.map((e) => e.kind),
      ).toEqual([
        "submitted",
        "accepted",
        "preparing",
        "separating",
        pickup ? "pickup_ready" : "ready",
      ]);
    },
  );
  it("fila compartilhada permite continuidade por outro colaborador, concorrência e retry com autoria original", async () => {
    const { t, result } = await accepted();
    await addOperator(t, "producao", secondCredential);
    const other = { ...kitchen, credential: secondCredential };
    const first = await Promise.all([
      advance(t, result.orderId),
      advance(t, result.orderId, other),
    ]);
    expect(first[0]).toEqual(first[1]);
    const completed = await advance(
      t,
      result.orderId,
      other,
      "misto",
      "complete",
    );
    expect(completed.actor.name).toBe("Colaborador c");
    expect(await advance(t, result.orderId)).toEqual(first[0]);
    expect(
      await advance(t, result.orderId, kitchen, "misto", "complete"),
    ).toEqual(completed);
    const detail = (await t.query(api.catalog.preparation.detail, {
      ...other,
      orderId: result.orderId,
    }))!;
    expect(detail.items[0].progress).toMatchObject({
      state: "complete",
      version: 2,
      startedBy: first[0].actor,
      completedBy: completed.actor,
    });
    expect(
      await t.run((ctx) => ctx.db.query("catalogPreparationEvents").collect()),
    ).toHaveLength(3);
    expect((await history(t))!.page[0].stage).toBe("preparing");
  });
  it("privacidade: receita conserva somente seu setor e fila recebe apenas o resumo aprovado", async () => {
    const { t, result } = await accepted();
    const detail = (await t.query(api.catalog.preparation.detail, {
      ...kitchen,
      orderId: result.orderId,
    }))!;
    expect(detail.items.map((i) => i.product.name)).toEqual(["Misto Quente"]);
    expect(detail.items[0].product).toMatchObject({
      quantity: 2,
      note: "Bem tostado",
      compositions: [{ description: "Pão, presunto e queijo." }],
    });
    const { summary: currentSummary, ...recipe } = detail;
    const json = JSON.stringify(recipe);
    expect(json).not.toMatch(
      /Cliente fictício|69999990000|Rua Um|Centro|Pão francês|Cents|price|payment|contact|destination|contextId|quoteId|pinHash|fingerprint|registrationId|cpf/,
    );
    const queue = await t.query(api.catalog.preparation.queue, {
      ...kitchen,
      paginationOpts: page,
    });
    expect(queue.page[0]).toMatchObject({ quantity: 2, protocol: "#000001" });
    const { cardSummary, ...operationalRow } = queue.page[0];
    expect(currentSummary).toEqual(queue.page[0]);
    expect(JSON.stringify(operationalRow)).not.toMatch(
      /phone|"total"|totalLiquido|contact|payment|destination|cpf/,
    );
    expect(Object.keys(cardSummary!).sort()).toEqual([
      "attendant",
      "basketNumbers",
      "catalogOrigin",
      "charges",
      "customerName",
      "deliveryPayment",
      "itemCount",
      "itemSummary",
      "journeyStage",
      "payment",
      "phone",
      "productionForwarded",
      "service",
      "submittedAt",
      "totalCents",
    ]);
    expect(cardSummary).toMatchObject({
      customerName: "Cliente fictício",
      phone: "69999990000",
      basketNumbers: [],
      totalCents: 3900,
      itemCount: 2,
      payment: {
        method: "credit",
        collectionAt: "delivery",
        cashChange: null,
        cashTenderCents: null,
        changeCents: null,
      },
    });
    expect(cardSummary!.payment).not.toHaveProperty("receivedCents");
    expect(Object.keys(cardSummary!.charges!).sort()).toEqual([
      "consistent", "delivery", "deliveryCents", "deliveryKnown",
      "discountCents", "subtotalCents", "totalCents",
    ]);
    expect(
      JSON.stringify(
        queue.page.map(({ cardSummary, ...row }) => {
          expect(cardSummary).not.toHaveProperty("cpf");
          return row;
        }),
      ),
    ).not.toMatch(
      /Rua Um|Centro|Pão francês|totalLiquido|contact|destination|contextId|quoteId|pinHash|fingerprint|registrationId|cpf|credential|receipt/i,
    );
    expect(
      await t.query(api.catalog.preparation.detail, {
        ...separation,
        orderId: result.orderId,
      }),
    ).toMatchObject({ items: [{ product: { name: "Pão francês" } }] });
  });
  it("DEC-364: ter acesso à Separação não permite assumir conferência de outro responsável", async () => {
    const { t, sent, operatorId } = await accepted(false, false, true);
    const outsiderCredential = "e".repeat(64);
    const outsider = await addOperator(t, "atendente", outsiderCredential);
    await t.mutation(api.production.stations.save, {
      credential: conferenceManagerCredential,
      unit: "matriz",
      operatorRef: outsider,
      stations: ["separacao"],
      expectedVersion: 0,
      requestId: nonce(790001),
    });
    const order = { kind: "catalog" as const, requestId: sent.requestId };
    const detail = (await t.query(api.operations.fulfillment.detail, {
      credential: outsiderCredential,
      unit: "matriz",
      order,
    }))!;
    expect(detail.designated?.operatorId).toBe(operatorId);
    expect(detail.canAct).toBe(false);
    const before = await allRows(t);
    await expect(
      t.mutation(api.operations.fulfillment.change, {
        credential: outsiderCredential,
        unit: "matriz",
        order,
        action: "claim",
        expectedVersion: detail.version,
        operationId: nonce(790002),
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      t.mutation(api.operations.fulfillment.saveResponsibility, {
        credential: outsiderCredential,
        unit: "matriz",
        operatorId: outsider,
        expectedVersion: 1,
        operationId: nonce(790003),
      }),
    ).rejects.toThrow("client_forbidden");
    expect(await allRows(t)).toEqual(before);
  });
  it("sem versão válida, não conclui nem altera o pedido já iniciado no aceite", async () => {
    const { t, result } = await accepted(),
      before = await allRows(t);
    for (const expectedVersion of [0, 2, -1, 0.5, Number.MAX_SAFE_INTEGER + 1])
      await expect(
        advance(
          t,
          result.orderId,
          kitchen,
          "misto",
          "complete",
          expectedVersion,
        ),
      ).rejects.toThrow("preparation_review_required");
    expect(await allRows(t)).toEqual(before);
    await advance(t, result.orderId);
    const state = await allRows(t);
    await expect(
      advance(t, result.orderId, kitchen, "misto", "start", 1),
    ).rejects.toThrow("preparation_review_required");
    expect(await allRows(t)).toEqual(state);
  });
  it.each([
    "atendente",
    "caixa",
    "delivery",
    "estoque",
    "financeiro",
    "cozinha",
    "superadmin",
  ])("perfil %s não executa cozinha nem recebe dados", async (role) => {
    const { t, result } = await accepted();
    const token = "e".repeat(64);
    await addOperator(t, role, token);
    const scope = { ...kitchen, credential: token },
      before = await allRows(t);
    await expect(
      t.query(api.catalog.preparation.queue, {
        ...scope,
        paginationOpts: page,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      t.query(api.catalog.preparation.detail, {
        ...scope,
        orderId: result.orderId,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(advance(t, result.orderId, scope)).rejects.toThrow(
      "client_forbidden",
    );
    expect(await allRows(t)).toEqual(before);
  });
  it.each([
    "producao",
    "caixa",
    "delivery",
    "estoque",
    "financeiro",
    "superadmin",
  ])("perfil %s não executa separação", async (role) => {
    const { t, result } = await accepted();
    const token = "e".repeat(64);
    await addOperator(t, role, token);
    await expect(
      t.query(api.catalog.preparation.detail, {
        ...separation,
        credential: token,
        orderId: result.orderId,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      advance(t, result.orderId, { ...separation, credential: token }, "pao"),
    ).rejects.toThrow("client_forbidden");
  });
  it("gerente mantém perfil real em ambos os modos e cliente não pode atuar como operador", async () => {
    const { t, result } = await accepted();
    const token = "e".repeat(64);
    await addOperator(t, "gerente", token, ["*"]);
    expect(
      (
        await advance(
          t,
          result.orderId,
          { ...kitchen, credential: token },
          "misto",
          "complete",
        )
      ).actor.role,
    ).toBe("gerente");
    expect(
      (
        await advance(
          t,
          result.orderId,
          { ...separation, credential: token },
          "pao",
        )
      ).mode,
    ).toBe("atendimento");
    await expect(
      advance(t, result.orderId, { ...kitchen, credential: customer }),
    ).rejects.toThrow("client_unauthenticated");
    await expect(
      t.query(api.catalog.preparation.queue, {
        ...kitchen,
        sector: "atendimento",
        paginationOpts: page,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      t.query(api.catalog.preparation.queue, {
        ...separation,
        mode: "producao",
        paginationOpts: page,
      }),
    ).rejects.toThrow("client_forbidden");
  });
  it.each(["revoked", "expired", "inactive", "role", "authVersion", "units"])(
    "sessão %s bloqueia inclusive recuperação idempotente",
    async (change) => {
      const { t, result } = await accepted();
      await advance(t, result.orderId);
      await t.run(async (ctx) => {
        const op = (await ctx.db.query("operators").collect()).find(
          (o) => o.role === "producao",
        )!;
        const session = (await ctx.db.query("operatorSessions").collect()).find(
          (s) => s.operatorRef === op._id,
        )!;
        if (change === "revoked")
          await ctx.db.patch(session._id, { revokedAt: Date.now() });
        if (change === "expired")
          await ctx.db.patch(session._id, { expiresAt: Date.now() - 1 });
        if (change === "inactive")
          await ctx.db.patch(op._id, { active: false });
        if (change === "role") await ctx.db.patch(op._id, { role: "caixa" });
        if (change === "authVersion")
          await ctx.db.patch(op._id, { authVersion: 9 });
        if (change === "units")
          await ctx.db.patch(op._id, { units: ["filial-1"] });
      });
      const before = await allRows(t);
      await expect(advance(t, result.orderId)).rejects.toThrow(
        "client_unauthenticated",
      );
      await expect(
        t.query(api.catalog.preparation.detail, {
          ...kitchen,
          orderId: result.orderId,
        }),
      ).rejects.toThrow("client_unauthenticated");
      expect(await allRows(t)).toEqual(before);
    },
  );
  it("Filial, setor incorreto, item inexistente e vínculo inválido não podem executar trabalho", async () => {
    const { t, result, sent } = await accepted();
    await addOperator(t, "producao", secondCredential, ["filial-1"]);
    await expect(
      advance(t, result.orderId, { ...kitchen, credential: secondCredential }),
    ).rejects.toThrow("client_forbidden");
    for (const item of ["pao", "inexistente"])
      await expect(advance(t, result.orderId, kitchen, item)).rejects.toThrow(
        "client_forbidden",
      );
    await expect(
      t.query(api.catalog.preparation.queue, {
        ...kitchen,
        unit: "filial-1" as "matriz",
        paginationOpts: page,
      }),
    ).rejects.toThrow();
    await t.run((ctx) =>
      ctx.db.patch(sent.requestId, { acceptedOrderId: undefined }),
    );
    await expect(advance(t, result.orderId)).rejects.toThrow(
      "attendance_inconsistent_link",
    );
  });
  it("paginação não trunca pendentes entre concluídos e consultas não escrevem", async () => {
    const { t } = await fixture();
    await addOperator(t);
    for (let n = 1; n <= 6; n++) {
      const sent = await submit(t, undefined, n),
        op = await t.mutation(
          api.catalog.attendanceOrders.accept,
          argsFor(sent.requestId),
        );
      if (n <= 4) {
        await advance(t, op.orderId);
        await advance(t, op.orderId, kitchen, "misto", "complete");
      }
    }
    const before = await allRows(t);
    const first = await t.query(api.catalog.preparation.queue, {
      ...kitchen,
      paginationOpts: { numItems: 1, cursor: null },
    });
    const second = await t.query(api.catalog.preparation.queue, {
      ...kitchen,
      paginationOpts: { numItems: 1, cursor: first.continueCursor },
    });
    expect([first.page[0].protocol, second.page[0].protocol]).toEqual([
      "#000005",
      "#000006",
    ]);
    await t.query(api.catalog.preparation.detail, {
      ...kitchen,
      orderId: first.page[0].orderId,
    });
    for (const numItems of [0, 101, 1.5])
      await expect(
        t.query(api.catalog.preparation.queue, {
          ...kitchen,
          paginationOpts: { numItems, cursor: null },
        }),
      ).rejects.toThrow("tracking_invalid_pagination");
    expect(await allRows(t)).toEqual(before);
  });
  it("pedido aceito anterior à etapa 6.4 pode continuar sem migrar o recibo ou dados antigos", async () => {
    const { t, result, sent } = await accepted();
    await t.run((ctx) =>
      ctx.db.patch(result.orderId, {
        workItems: undefined,
        workVersion: undefined,
        kitchenActive: undefined,
        separationActive: undefined,
      }),
    );
    expect(
      (
        await t.query(api.catalog.preparation.queue, {
          ...kitchen,
          paginationOpts: page,
        })
      ).page[0].orderId,
    ).toBe(result.orderId);
    expect(
      (await t.query(api.catalog.preparation.detail, {
        ...kitchen,
        orderId: result.orderId,
      }))!.items[0].progress.state,
    ).toBe("pending");
    await advance(t, result.orderId);
    expect(
      await t.query(api.catalog.requests.read, {
        credential: customer,
        requestId: sent.requestId,
      }),
    ).toEqual(sent);
    expect(
      await t.mutation(
        api.catalog.attendanceOrders.accept,
        argsFor(sent.requestId),
      ),
    ).toEqual(result);
  });
});

describe("receita operacional completa", () => {
  it("projeção operacional preserva metades retiradas adicionais borda e observação sem preços", async () => {
    const { t } = await fixture();
    await t.mutation(api.catalog.alvoradaMigration.applyToDev, {
      target: "DEV",
      confirm: "APPLY_CATALOG_INSTANCE_ALVORADA_001_TO_DEV",
    });
    const products = await t.run((ctx) => ctx.db.query("products").collect()),
      input = simpleInput();
    const configs = await t.run((ctx) =>
      ctx.db.query("pizzaConfigurations").collect(),
    );
    const flavors = products.filter((p) =>
      configs.some((c) => c.productId === p._id && c.pizzaKind === "salgada"),
    );
    expect(flavors.length).toBeGreaterThan(1);
    const links = await t.run((ctx) =>
      ctx.db
        .query("productComplementGroups")
        .withIndex("by_product_active_order", (q) =>
          q.eq("productId", flavors[0]._id).eq("active", true),
        )
        .collect(),
    );
    const removalLink = links.find(
      (link) => link.rules?.interactionType === "removal",
    )!;
    const removable = await t.run((ctx) =>
      ctx.db
        .query("complementItems")
        .withIndex("by_group_active_order", (q) =>
          q.eq("groupId", removalLink.groupId).eq("active", true),
        )
        .collect(),
    );
    await t.run(async (ctx) => {
      const fields = {
        active: true,
        displayOrder: 0,
        createdAt: "test",
        updatedAt: "test",
        version: "1",
      };
      const border = await ctx.db.insert("commercialUpgrades", {
        ...fields,
        documentKey: "test-border",
        name: "Borda Catupiry",
        price: 8,
        priceStatus: "confirmado",
        operationalStatus: "ativo",
      });
      await ctx.db.insert("productUpgrades", {
        ...fields,
        productId: flavors[0]._id,
        upgradeId: border,
      });
      const group = await ctx.db.insert("complementGroups", {
        ...fields,
        documentKey: "test-pizza-extras",
        name: "Adicionais",
        minSelections: 0,
        maxSelections: 2,
        required: false,
      });
      await ctx.db.insert("productComplementGroups", {
        ...fields,
        productId: flavors[0]._id,
        groupId: group,
        rules: { pizzaAddonScope: "global" },
      });
      await ctx.db.insert("complementItems", {
        ...fields,
        groupId: group,
        documentKey: "test-bacon",
        name: "Bacon",
        price: 6,
        priceStatus: "confirmado",
        sellable: true,
        maxQuantity: 2,
      });
    });
    const pizzaInput: BagInput = {
      ...input,
      productKey: flavors[0].documentKey!,
      itemKey: "pizza",
      quantity: 1,
      expectedUnitCents: -1,
      note: "Cortar em oito",
      complements: [
        { key: "flavor1:test-bacon", quantity: 1 },
        { key: "flavor2:test-bacon", quantity: 2 },
      ],
      pizza: {
        mode: "double",
        size: "G",
        flavorKeys: [flavors[0].documentKey!, flavors[1].documentKey!],
        borderKey: "test-border",
        removed: { flavor1: [removable[0].name], flavor2: [] },
        previewComplements: [],
      },
    };

    await addOperator(t);
    const sent = await submit(t, [pizzaInput]);
    const accepted = await t.mutation(
      api.catalog.attendanceOrders.accept,
      argsFor(sent.requestId),
    );
    const detail = (await t.query(api.catalog.preparation.detail, {
      ...kitchen,
      orderId: accepted.orderId,
    }))!;
    const product = detail.items[0].product;
    expect(product).toMatchObject({
      size: "Grande",
      border: "Borda Catupiry",
      note: "Cortar em oito",
    });
    expect(product.sections).toHaveLength(2);
    expect(product.sections[0]).toMatchObject({
      label: expect.stringContaining("1ª metade"),
      description: sent.bag.items[0].pizza!.flavors[0].description,
      additions: ["Bacon"],
      removals: [expect.stringContaining(removable[0].name.toLowerCase())],
    });
    expect(product.sections[1]).toMatchObject({
      label: expect.stringContaining("2ª metade"),
      additions: ["02 un. Bacon"],
      removals: [],
    });
    expect(JSON.stringify(product)).not.toMatch(
      /Cents|price|version|groupId|linkVersion|amount/,
    );
    await advance(t, accepted.orderId, kitchen, "pizza");
    await advance(t, accepted.orderId, kitchen, "pizza", "complete");
    expect((await history(t))!.page[0].stage).toBe("separating");
    expect(
      await t.query(api.catalog.requests.read, {
        credential: customer,
        requestId: sent.requestId,
      }),
    ).toEqual(sent);
  });
});

describe("DEC-280: composição autorizada e acompanhamento privado", () => {
  let operation280 = 50000;
  async function adjust(
    t: Db,
    requestId: Parameters<typeof argsFor>[0],
    mutate: (
      items: Array<{
        key: string;
        quantity: number;
        unitCents: number;
        note: string;
      }>,
    ) => Array<{
      key: string;
      quantity: number;
      unitCents: number;
      note: string;
    }>,
  ) {
    const order = { kind: "catalog" as const, requestId };
    const before = await t.query(api.operations.changes.detail, {
      ...access,
      order,
    });
    const request = await t.mutation(api.operations.changes.request, {
      ...access,
      order,
      expectedFingerprint: before.fingerprint,
      input: {
        lines: mutate(
          before.items.map((i) => ({
            key: i.key,
            quantity: i.quantity,
            unitCents: i.unitCents,
            note: i.note,
          })),
        ),
        additions: [],
        additionPrices: [],
      },
      reason: "Ajuste solicitado pelo cliente",
      operationId: nonce(++operation280),
    });
    await t.mutation(api.operations.changes.decide, {
      ...access,
      id: request.id,
      expectedVersion: 1,
      approve: true,
      note: "Conferido e autorizado",
      operationId: nonce(++operation280),
    });
    return { order, request };
  }
  it("edita antes do aceite, bloqueia versão antiga e preserva pedido enviado", async () => {
    const f = await fixture("gerente"),
      sent = await submit(f.t);
    await adjust(f.t, sent.requestId, (lines) =>
      lines.map((i) => ({ ...i, unitCents: 1000 })),
    );
    expect(
      (
        await f.t.query(api.catalog.requests.read, {
          credential: customer,
          requestId: sent.requestId,
        })
      )?.totalCents,
    ).toBe(2300);
    expect(
      (await f.t.run((ctx) => ctx.db.get(sent.requestId)))?.totalCents,
    ).toBe(2100);
    await expect(
      f.t.mutation(
        api.catalog.attendanceOrders.accept,
        argsFor(sent.requestId),
      ),
    ).rejects.toThrow("attendance_review_required");
    const accepted = await f.t.mutation(api.catalog.attendanceOrders.accept, {
      ...argsFor(sent.requestId),
      expectedVersion: 2,
    });
    const order = await f.t.run((ctx) => ctx.db.get(accepted.orderId));
    expect(order?.receipt.totalCents).toBe(2300);
    expect(order?.receipt.bag.items[0].unitCents).toBe(1000);
  });
  it("parcial conserva entrega e trabalho concluído, cancelamento total sai da fila", async () => {
    const f = await fixture("gerente");
    await seedSeparation(f.t);
    const sent = await submit(f.t, [simpleInput(), simpleInput("pao")]);
    const accepted = await f.t.mutation(
      api.catalog.attendanceOrders.accept,
      argsFor(sent.requestId),
    );
    await advance(
      f.t,
      accepted.orderId,
      { ...access, mode: "producao", sector: "cozinha" },
      "misto",
      "start",
      0,
    );
    await advance(
      f.t,
      accepted.orderId,
      { ...access, mode: "producao", sector: "cozinha" },
      "misto",
      "complete",
      1,
    );
    await adjust(f.t, sent.requestId, (lines) =>
      lines.map((i) => (i.key === "pao" ? { ...i, quantity: 0 } : i)),
    );
    const order = (await f.t.run((ctx) => ctx.db.get(accepted.orderId)))!;
    expect(order.preparationReadyAt).toBeDefined();
    expect(order.workItems?.[0].state).toBe("complete");
    expect(order.originalReceipt?.bag.items).toHaveLength(2);
    expect(order.receipt.deliveryCents).toBe(300);
    const partialHistory = await history(f.t);
    expect(partialHistory).not.toBeNull();
    expect(partialHistory!.page[0].stage).toBe("separating");
    await adjust(f.t, sent.requestId, (lines) =>
      lines.map((i) => ({ ...i, quantity: 0 })),
    );
    const cancelledHistory = await history(f.t);
    expect(cancelledHistory).not.toBeNull();
    expect(cancelledHistory!.page[0]).toMatchObject({
      stage: "cancelled",
      totalCents: 0,
    });
    expect(
      (
        await f.t.query(api.catalog.tracking.operatorOverview, {
          ...access,
          view: "preparing",
          paginationOpts: page,
        })
      ).page,
    ).toHaveLength(0);
    expect(
      (
        await f.t.query(api.catalog.preparation.queue, {
          ...access,
          mode: "producao",
          sector: "cozinha",
          paginationOpts: page,
        })
      ).page,
    ).toHaveLength(0);
    await expect(
      advance(
        f.t,
        accepted.orderId,
        { ...access, mode: "producao", sector: "cozinha" },
        "misto",
        "complete",
        2,
      ),
    ).rejects.toThrow();
    const timeline = await f.t.query(api.catalog.tracking.customerEvents, {
      credential: customer,
      requestId: sent.requestId,
      paginationOpts: page,
    });
    expect(timeline?.page.map((e) => e.kind)).toContain("cancelled");
    expect(JSON.stringify(timeline)).not.toContain("Atendente fictício");
  });
  it("cancelamento antes do aceite não permanece como recebido e não expõe cadastro a outro aparelho", async () => {
    const f = await fixture("gerente"),
      sent = await submit(f.t);
    await adjust(f.t, sent.requestId, (lines) =>
      lines.map((i) => ({ ...i, quantity: 0 })),
    );
    expect(
      await f.t.query(api.catalog.tracking.operatorPendingCount, access),
    ).toBe(0);
    expect(
      (
        await f.t.query(api.catalog.tracking.operatorQueue, {
          ...access,
          paginationOpts: page,
        })
      ).page,
    ).toHaveLength(0);
    expect(
      (
        await f.t.query(api.catalog.tracking.operatorTimeline, {
          ...access,
          requestId: sent.requestId,
          paginationOpts: page,
        })
      )?.page.map((i) => i.kind),
    ).toEqual(["cancelled", "received"]);
    expect(
      await f.t.query(api.catalog.tracking.customerAdjustment, {
        credential: secondCredential,
        requestId: sent.requestId,
      }),
    ).toBeNull();
    const shown = await f.t.query(api.catalog.tracking.customerAdjustment, {
      credential: customer,
      requestId: sent.requestId,
    });
    expect(shown).toEqual({
      originalTotalCents: 2100,
      totalCents: 0,
      cancelled: true,
      balanceCents: null,
      refundedCents: 0,
    });
  });
});

it("DEC480 detalhe do cardápio mantém projeção atual depois de sair da fila", async () => {
  const { t, result } = await accepted();
  const args = { ...kitchen, orderId: result.orderId };
  const first = await t.query(api.catalog.preparation.detail, args);
  expect(first?.summary?.orderId).toBe(result.orderId);
  await advance(t, result.orderId);
  await advance(t, result.orderId, kitchen, "misto", "complete", 1);
  expect(
    (
      await t.query(api.catalog.preparation.queue, {
        ...kitchen,
        paginationOpts: page,
      })
    ).page,
  ).toEqual([]);
  const current = await t.query(api.catalog.preparation.detail, args);
  expect(current?.summary.progress.completedItems).toBe(
    current?.summary.progress.totalItems,
  );
  expect(current?.summary.cardSummary?.totalCents).toBe(
    first?.summary.cardSummary?.totalCents,
  );
  expect(current?.items[0].progress.state).toBe("complete");
});
