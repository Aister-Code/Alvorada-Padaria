import { afterEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import type { FunctionArgs } from "convex/server";
import type { TableNames } from "../_generated/dataModel";
import schema from "../schema";
import { api } from "../_generated/api";
import type { BagInput } from "./bagContracts";

const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./auth/sessions.ts": () => import("../auth/sessions"),
  "./catalog/customerContexts.ts": () => import("./customerContexts"),
  "./catalog/bag.ts": () => import("./bag"),
  "./catalog/delivery.ts": () => import("./delivery"),
  "./catalog/requests.ts": () => import("./requests"),
  "./catalog/tracking.ts": () => import("./tracking"),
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
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "food",
      active: true,
      order: 1,
    });
    const productId = await ctx.db.insert("products", {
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

describe("DEC-CATALOGO-248: conferência e aceite privado Matriz", () => {
  it.each([false, true])(
    "aceite preserva snapshot entrega/retirada %s e inicia preparo sem registrar recebimento",
    async (pickup) => {
      const { t, operatorId } = await fixture(),
        sent = await submit(t, undefined, 1, pickup);
      const before = await allRows(t);
      const accepted = await t.mutation(
        api.catalog.attendanceOrders.accept,
        argsFor(sent.requestId),
      );
      expect(accepted).toMatchObject({
        version: 1,
        sourceVersion: 1,
        state: "aceito",
        acceptedBy: {
          operatorId,
          name: "Atendente fictício",
          role: "atendente",
        },
        routes: [
          {
            itemKey: "misto",
            name: "Misto Quente",
            quantity: 2,
            sector: "cozinha",
          },
        ],
      });
      const after = await allRows(t);
      expect(after.orderConferences).toHaveLength(1);
      expect(after.orderConferences[0]).toMatchObject({
        state: "pending",
        checkedKeys: [],
      });
      expect(after.catalogOperationalOrders).toHaveLength(1);
      expect(after.catalogOperationalOrders[0]).toMatchObject({
        receipt: sent,
        routes: accepted.routes,
        state: "aceito",
        mode: "atendimento",
      });
      expect(after.catalogOperationalOrderEvents).toHaveLength(1);
      expect(after.catalogOperationalOrderEvents[0]).toMatchObject({
        orderId: accepted.orderId,
        requestId: sent.requestId,
        timestamp: accepted.acceptedAt,
        actor: accepted.acceptedBy,
        sourceVersion: 1,
        version: 1,
        previousState: "aguardando_atendente",
        nextState: "aceito",
      });
      for (const table of Object.keys(before))
        if (
          ![
            "catalogOrderRequests",
            "catalogOperationalOrders",
            "catalogOperationalOrderEvents",
            "catalogPreparationEvents",
            "catalogOrderRequestEvents",
            "orderConferences",
            "orderConferenceEvents",
          ].includes(table)
        )
          expect(after[table]).toEqual(before[table]);
      expect(
        await t.query(api.catalog.requests.read, {
          credential: customer,
          requestId: sent.requestId,
        }),
      ).toEqual(sent);
      expect(
        (await t.query(api.catalog.tracking.customerHistory, {
          credential: customer,
          paginationOpts: page,
        }))!.page[0].stage,
      ).toBe("preparing");
      expect(
        (await t.query(api.catalog.tracking.customerEvents, {
          credential: customer,
          requestId: sent.requestId,
          paginationOpts: page,
        }))!.page,
      ).toEqual([
        { kind: "submitted", version: 1, timestamp: sent.submittedAt },
        { kind: "accepted", version: 1, timestamp: accepted.acceptedAt },
        { kind: "preparing", version: 2, timestamp: expect.any(Number) },
      ]);
      expect(
        (
          await t.query(api.catalog.tracking.operatorQueue, {
            ...access,
            paginationOpts: page,
          })
        ).page,
      ).toEqual([]);
      const detail = (await t.query(api.catalog.tracking.operatorDetail, {
        ...access,
        requestId: sent.requestId,
      }))!;
      expect(detail.receipt).toEqual(sent);
      expect(detail.attendance.accepted).toEqual(accepted);
      expect(detail.attendance.canAccept).toBe(false);
      expect(JSON.stringify(detail.attendance)).not.toMatch(
        /credential|pinHash|cpf|contextId|fingerprint/,
      );
    },
  );
  it("resposta perdida e dois atendentes concorrentes mantêm um pedido, um evento e autoria original", async () => {
    const { t, productId } = await fixture(),
      sent = await submit(t),
      args = argsFor(sent.requestId);
    await t.run((ctx) =>
      ctx.db.insert("operators", {
        operatorId: "SECOND-248",
        name: "Outro atendente",
        role: "atendente",
        units: ["matriz"],
        pinHash: "pin_4826",
        active: true,
      }),
    );
    await t.mutation(api.auth.operators.loginOperator, {
      operatorId: "SECOND-248",
      pinHash: "pin_4826",
      credential: secondCredential,
    });
    const results = await Promise.all([
      t.mutation(api.catalog.attendanceOrders.accept, args),
      t.mutation(api.catalog.attendanceOrders.accept, {
        ...args,
        credential: secondCredential,
      }),
      t.mutation(api.catalog.attendanceOrders.accept, args),
    ]);
    expect(
      results.every(
        (result) => JSON.stringify(result) === JSON.stringify(results[0]),
      ),
    ).toBe(true);
    await t.run((ctx) =>
      ctx.db.patch(productId, { basePrice: 99, active: false }),
    );
    const before = await allRows(t);
    expect(await t.mutation(api.catalog.attendanceOrders.accept, args)).toEqual(
      results[0],
    );
    expect(await allRows(t)).toEqual(before);
    expect(before.catalogOperationalOrders).toHaveLength(1);
    expect(before.catalogOperationalOrderEvents).toHaveLength(1);
  });
  it.each([
    "price",
    "product",
    "category",
    "availability",
    "sector",
    "classification",
  ])("mudança %s exige revisão e não grava nenhum aceite", async (change) => {
    const { t, productId, categoryId } = await fixture(),
      sent = await submit(t);
    await t.run(async (ctx) => {
      if (change === "price") await ctx.db.patch(productId, { basePrice: 10 });
      if (change === "product")
        await ctx.db.patch(productId, { active: false });
      if (change === "category")
        await ctx.db.patch(categoryId, { active: false });
      if (change === "availability")
        await ctx.db.insert("productUnitAvailability", {
          productId,
          unit: "matriz",
          available: false,
          temporarilyUnavailable: false,
          active: true,
          createdAt: "test",
          updatedAt: "test",
          createdBy: "test",
          updatedBy: "test",
          version: "blocked",
        });
      if (change === "sector")
        await ctx.db.patch(productId, { productionSector: "atendimento" });
      if (change === "classification")
        await ctx.db.patch(categoryId, { slug: "desconhecido" });
    });
    const before = await allRows(t);
    expect(
      (await t.query(api.catalog.tracking.operatorDetail, {
        ...access,
        requestId: sent.requestId,
      }))!.attendance.canAccept,
    ).toBe(false);
    await expect(
      t.mutation(api.catalog.attendanceOrders.accept, argsFor(sent.requestId)),
    ).rejects.toThrow("attendance_review_required");
    expect(await allRows(t)).toEqual(before);
    expect(
      await t.query(api.catalog.requests.read, {
        credential: customer,
        requestId: sent.requestId,
      }),
    ).toEqual(sent);
  });
  it.each([0, 2, NaN, Infinity, -1, 1.5])(
    "versão inválida/antiga %s não permite gravar",
    async (expectedVersion) => {
      const { t } = await fixture(),
        sent = await submit(t),
        before = await allRows(t);
      await expect(
        t.mutation(api.catalog.attendanceOrders.accept, {
          ...argsFor(sent.requestId),
          expectedVersion,
        }),
      ).rejects.toThrow("attendance_review_required");
      expect(await allRows(t)).toEqual(before);
    },
  );
  it.each(["caixa", "cozinha", "producao", "delivery", "superadmin"])(
    "perfil %s não aceita como Atendimento",
    async (role) => {
      const { t } = await fixture(role),
        sent = await submit(t),
        before = await allRows(t);
      await expect(
        t.mutation(
          api.catalog.attendanceOrders.accept,
          argsFor(sent.requestId),
        ),
      ).rejects.toThrow("client_forbidden");
      expect(await allRows(t)).toEqual(before);
    },
  );
  it.each(["revoked", "expired", "inactive", "version", "role", "units"])(
    "sessão %s impede inclusive recuperação de aceite já salvo",
    async (change) => {
      const { t, operatorId } = await fixture(),
        sent = await submit(t);
      await t.mutation(
        api.catalog.attendanceOrders.accept,
        argsFor(sent.requestId),
      );
      await t.run(async (ctx) => {
        const session = (await ctx.db.query("operatorSessions").first())!;
        if (change === "revoked")
          await ctx.db.patch(session._id, { revokedAt: Date.now() });
        if (change === "expired")
          await ctx.db.patch(session._id, { expiresAt: Date.now() - 1 });
        if (change === "inactive")
          await ctx.db.patch(operatorId, { active: false });
        if (change === "version")
          await ctx.db.patch(operatorId, { authVersion: 1 });
        if (change === "role")
          await ctx.db.patch(operatorId, { role: "caixa" });
        if (change === "units")
          await ctx.db.patch(operatorId, { units: ["filial-1"] });
      });
      const before = await allRows(t);
      await expect(
        t.mutation(
          api.catalog.attendanceOrders.accept,
          argsFor(sent.requestId),
        ),
      ).rejects.toThrow();
      expect(await allRows(t)).toEqual(before);
    },
  );
  it("Filial, outro modo, token de cliente e ID não concedem autorização", async () => {
    const { t, operatorId } = await fixture("atendente", ["filial-1"]),
      sent = await submit(t),
      before = await allRows(t);
    for (const overrides of [
      {},
      { unit: "filial-1" },
      { mode: "caixa" },
      { credential: customer },
      { credential: String(operatorId) },
    ])
      await expect(
        t.mutation(api.catalog.attendanceOrders.accept, {
          ...argsFor(sent.requestId),
          ...overrides,
        } as FunctionArgs<typeof api.catalog.attendanceOrders.accept>),
      ).rejects.toThrow();
    expect(await allRows(t)).toEqual(before);
  });
  it("gerente autorizado * aceita sem CPF ou pagamento antecipado e nunca muda o preço enviado", async () => {
    const { t } = await fixture("gerente", ["*"]),
      sent = await submit(t);
    expect(
      (
        await t.mutation(
          api.catalog.attendanceOrders.accept,
          argsFor(sent.requestId),
        )
      ).acceptedBy.role,
    ).toBe("gerente");
    expect((await allRows(t)).catalogOperationalOrders[0].receipt).toEqual(
      sent,
    );
  });
  it("Sair e alteração de contato/taxa após envio não impedem conferência nem reescrevem o combinado", async () => {
    const { t, context } = await fixture(),
      sent = await submit(t);
    await t.mutation(api.catalog.customerContexts.save, {
      credential: customer,
      expectedVersion: context.version,
      data: {
        ...data,
        contact: { ...data.contact, name: "Nome atualizado" },
        addresses: [{ ...data.addresses[0], logradouro: "Linha 12" }],
      },
    });
    await t.mutation(api.catalog.customerContexts.revoke, {
      credential: customer,
    });
    await t.mutation(
      api.catalog.attendanceOrders.accept,
      argsFor(sent.requestId),
    );
    expect((await allRows(t)).catalogOperationalOrders[0].receipt).toEqual(
      sent,
    );
    expect(sent.deliveryCents).toBe(300);
    expect(
      await t.query(api.catalog.requests.read, {
        credential: customer,
        requestId: sent.requestId,
      }),
    ).toBeNull();
  });
  it("encaminha cada categoria homologada e diferencia sucos de bebidas prontas sem adivinhar pelo nome", async () => {
    const { t } = await fixture();
    const choices = [
      ["pizza", "pizzas", "Pizzas", undefined, "produzido", "cozinha"],
      ["porcao", "porcoes", "Porções", undefined, "produzido", "cozinha"],
      ["caldo", "caldos", "Caldos", undefined, "produzido", "cozinha"],
      ["suco", "bebidas", "Bebidas", "Sucos", "produzido", "cozinha"],
      [
        "refri",
        "bebidas",
        "Bebidas",
        "Refrigerantes",
        "revendido",
        "atendimento",
      ],
      ["pao", "padaria", "Padaria", undefined, "produzido", "atendimento"],
      [
        "conveniencia",
        "conveniencia",
        "Conveniência",
        undefined,
        "revendido",
        "atendimento",
      ],
    ] as const;
    await t.run(async (ctx) => {
      for (const [key, slug, name, subcategory, origin] of choices) {
        const categoryId = await ctx.db.insert("categories", {
          name,
          slug,
          icon: "food",
          active: true,
          order: 1,
        });
        await ctx.db.insert("products", {
          name: "Nome comercial sem indicação do setor",
          documentKey: key,
          categoryId,
          subcategory,
          origin,
          basePrice: 9,
          priceStatus: "confirmado",
          active: true,
          featured: false,
        });
      }
    });
    const sent = await submit(t, [
      simpleInput(),
      ...choices.map(([key]) => simpleInput(key)),
    ]);
    const result = await t.mutation(
      api.catalog.attendanceOrders.accept,
      argsFor(sent.requestId),
    );
    expect(result.routes.map((route) => [route.itemKey, route.sector])).toEqual(
      [
        ["misto", "cozinha"],
        ...choices.map(([key, , , , , sector]) => [key, sector]),
      ],
    );
    expect(result.routes.every((route) => route.quantity === 2)).toBe(true);
  });
  it("paginação da fila não perde os pendentes entre muitos aceitos", async () => {
    const { t } = await fixture();
    for (let n = 1; n <= 5; n++) {
      const sent = await submit(t, undefined, n);
      if (n <= 3)
        await t.mutation(
          api.catalog.attendanceOrders.accept,
          argsFor(sent.requestId),
        );
    }
    const queue = await t.query(api.catalog.tracking.operatorQueue, {
      ...access,
      paginationOpts: { numItems: 1, cursor: null },
    });
    expect(queue.page).toHaveLength(1);
    expect(queue.page[0].protocol).toBe("#000004");
    const more = await t.query(api.catalog.tracking.operatorQueue, {
      ...access,
      paginationOpts: { numItems: 1, cursor: queue.continueCursor },
    });
    expect(more.page[0].protocol).toBe("#000005");
  });
  it("aceite guarda pizza real com metades retiradas adicionais borda e observação sem conversão com perdas", async () => {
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
    const saved = await submit(t, [pizzaInput]);
    expect(saved.bag.items[0].pizza?.flavors[0].removals[0].name).toBe(
      removable[0].name,
    );
    expect(saved.bag.items[0].pizza?.flavors[1].removals).toEqual([]);
    expect(saved.bag.items[0].pizza?.border).toMatchObject({
      name: "Borda Catupiry",
      amountCents: 800,
    });
    expect(saved.bag.items[0].complements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          scope: "flavor1",
          name: "Bacon",
          quantity: 1,
        }),
        expect.objectContaining({
          scope: "flavor2",
          name: "Bacon",
          quantity: 2,
        }),
      ]),
    );
    expect(saved.bag.items[0].note).toBe("Cortar em oito");
    const accepted = await t.mutation(
      api.catalog.attendanceOrders.accept,
      argsFor(saved.requestId),
    );
    const operational = await t.run((ctx) => ctx.db.get(accepted.orderId));
    expect(operational!.receipt).toEqual(saved);
    expect(accepted.routes).toEqual([
      {
        itemKey: "pizza",
        name: saved.bag.items[0].name,
        quantity: 1,
        sector: "cozinha",
        station: "pizzas",
      },
    ]);
  });
});
