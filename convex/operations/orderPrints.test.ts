import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionArgs,
  type FunctionReturnType,
} from "convex/server";
import schema from "../schema";
import { api } from "../_generated/api";
import type * as OrderPrintApi from "./orderPrints";
import type { BasketOrder } from "./basketContracts";
import { configuredItemFields } from "../venda/configuredItems";
import { currentReceipt } from "../catalog/requests";
import { sessionDigest, resolveOperatorSession } from "../auth/sessionUtils";
import { resolveOperationalItem } from "../catalog/bagResolver";
type Prints = ApiFromModules<{ prints: typeof OrderPrintApi }>["prints"];
const contextRef = makeFunctionReference<
  "query",
  FunctionArgs<Prints["context"]>,
  FunctionReturnType<Prints["context"]>
>("operations/orderPrints:context");
const emitRef = makeFunctionReference<
  "mutation",
  FunctionArgs<Prints["emit"]>,
  FunctionReturnType<Prints["emit"]>
>("operations/orderPrints:emit");
const historyRef = makeFunctionReference<
  "query",
  FunctionArgs<Prints["history"]>,
  FunctionReturnType<Prints["history"]>
>("operations/orderPrints:history");
const modules = {
  "./operations/orderPrints.ts": () => import("./orderPrints"),
  "./operations/fulfillment.ts": () => import("./fulfillment"),
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./auth/sessions.ts": () => import("../auth/sessions"),
  "./catalog/customerContexts.ts": () => import("../catalog/customerContexts"),
  "./catalog/bag.ts": () => import("../catalog/bag"),
  "./catalog/delivery.ts": () => import("../catalog/delivery"),
  "./catalog/requests.ts": () => import("../catalog/requests"),
  "./catalog/attendanceOrders.ts": () => import("../catalog/attendanceOrders"),
  "./catalog/alvoradaMigration.ts": () =>
    import("../catalog/alvoradaMigration"),
  "./catalog/list.ts": () => import("../catalog/list"),
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");
async function fixture(pickup = false, pizza = false) {
  const t = convexTest(schema, modules);
  let sequence = 344000;
  const credential = nonce(++sequence),
    customer = nonce(++sequence);
  const ids = await t.run(async (ctx) => {
    const operatorId = await ctx.db.insert("operators", {
      operatorId: "PRINT344",
      name: "Operadora fictícia",
      role: "gerente",
      units: ["matriz"],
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
      name: "Misto quente",
      description: "Pão, presunto e queijo.",
      documentKey: "misto344",
      categoryId,
      basePrice: 9,
      priceStatus: "confirmado",
      active: true,
      featured: false,
    });
    return { operatorId, categoryId, productId };
  });
  const login = await t.mutation(api.auth.operators.loginOperator, {
    operatorId: "PRINT344",
    pinHash: "pin_4826",
    credential,
  });
  expect(login).toMatchObject({
    success: true,
    session: { operator: { operatorId: "PRINT344", role: "gerente" } },
  });
  expect(
    await t.run((ctx) => resolveOperatorSession(ctx, credential)),
  ).toMatchObject({
    operator: { _id: ids.operatorId, role: "gerente" },
    units: ["matriz"],
  });
  const opened = await t.mutation(api.catalog.customerContexts.open, {
    credential: customer,
    initialData: {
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
    },
  });
  let input = {
    itemKey: "misto344",
    productKey: "misto344",
    quantity: 2,
    optionKey: null,
    legacySizeIndex: null,
    complements: [],
    upgradeKey: null,
    note: "Bem tostado",
    expectedUnitCents: 900,
    pizza: null as import("../catalog/bagContracts").BagInput["pizza"],
  };
  if (pizza) {
    await t.mutation(api.catalog.alvoradaMigration.applyToDev, {
      target: "DEV",
      confirm: "APPLY_CATALOG_INSTANCE_ALVORADA_001_TO_DEV",
    });
    const products = await t.query(api.catalog.list.listProducts, {});
    const flavors = products
      .filter((product) => product.documentalId?.startsWith("PIZ-S-"))
      .slice(0, 2);
    input = {
      ...input,
      productKey: flavors[0].documentKey!,
      quantity: 1,
      note: "Cortar bem os pedaços",
      pizza: {
        mode: "double",
        size: "G",
        flavorKeys: flavors.map((flavor) => flavor.documentKey!),
        borderKey: "none",
        removed: { flavor1: [], flavor2: [] },
        previewComplements: [],
      },
    };
    const priced = await t.run((ctx) => resolveOperationalItem(ctx, input));
    input.expectedUnitCents = priced.unitCents;
  }
  const preview = (await t.query(api.catalog.bag.preview, {
    credential: customer,
    items: [input],
  }))!;
  const bag = await t.mutation(api.catalog.bag.quote, {
    credential: customer,
    requestId: nonce(++sequence),
    expectedContextVersion: opened.version,
    items: [input],
    confirm: true,
    expectedConditionsHash: preview.conditionsHash,
  });
  const destination = {
    credential: customer,
    fulfillment: pickup ? ("pickup" as const) : ("delivery" as const),
    addressId: pickup ? null : "home",
  };
  const shipping = (await t.query(api.catalog.delivery.preview, destination))!;
  const delivery = await t.mutation(api.catalog.delivery.quote, {
    ...destination,
    requestId: nonce(++sequence),
    expectedContextVersion: opened.version,
    confirm: true,
    expectedRatesVersion: shipping.ratesVersion,
    expectedAmountCents: shipping.amountCents,
  });
  const receipt = await t.mutation(api.catalog.requests.submit, {
    credential: customer,
    operationId: nonce(++sequence),
    expectedContextVersion: opened.version,
    bagQuoteId: bag.quoteId,
    deliveryQuoteId: delivery.quoteId,
    expectedTotalCents: bag.subtotalCents! + delivery.amountCents,
    payment: { method: "credit", cashChange: null, cashTenderCents: null },
  });
  const order = { kind: "catalog" as const, requestId: receipt.requestId };
  const scope = { credential, unit: "matriz", order };
  async function printArgs(ref: BasketOrder = order) {
    const context = (await t.query(contextRef, { ...scope, order: ref }))!;
    return {
      ...scope,
      order: ref,
      expectedVersion: context.version,
      printFingerprint: context.printFingerprint,
      operationId: nonce(++sequence),
    };
  }
  async function presencial(kind: "balcao" | "mesa" | "delivery" = "balcao") {
    const ref = await t.run(async (ctx) => {
      const pedidoId = await ctx.db.insert("pedidos", {
        unit: "matriz",
        numero: "344001",
        canalOrigem: kind,
        modalidadeAtendimento: kind === "balcao" ? "retirada" : kind,
        status: "aberto",
        statusEntidade: "ativo",
        operadorAberturaId: ids.operatorId,
        operadorAberturaNomeSnapshot: "Operadora fictícia",
        totalBruto: 18,
        totalLiquido: 18,
        dataAbertura: new Date().toISOString(),
        ...(kind === "mesa" ? { mesaNumeroSnapshot: 12 } : {}),
      });
      await ctx.db.insert(
        "itensPedido",
        configuredItemFields(
          (await ctx.db.get(pedidoId))!,
          receipt.bag.items[0],
        ),
      );
      return { kind: "presencial" as const, pedidoId };
    });
    return ref;
  }
  async function person(role: string, units = ["matriz"], separation = false) {
    const code = `PRINT344-${++sequence}`,
      token = nonce(++sequence);
    const id = await t.run(async (ctx) => {
      const id = await ctx.db.insert("operators", {
        operatorId: code,
        name: code,
        role,
        units,
        pinHash: "pin_4826",
        active: true,
      });
      if (separation)
        await ctx.db.insert("productionAssignments", {
          unit: "matriz",
          operatorRef: id,
          stations: ["separacao"],
          version: 1,
          updatedBy: ids.operatorId,
          updatedAt: Date.now(),
        });
      return id;
    });
    const login = await t.mutation(api.auth.operators.loginOperator, {
      operatorId: code,
      pinHash: "pin_4826",
      credential: token,
    });
    expect(login).toMatchObject({
      success: true,
      session: { operator: { operatorId: code, role, units } },
    });
    expect(
      await t.run((ctx) => resolveOperatorSession(ctx, token)),
    ).toMatchObject({ operator: { _id: id, role }, units });
    return { id, credential: token };
  }
  return { t, scope, receipt, order, printArgs, presencial, person, ...ids };
}
const unchangedTables = [
  "catalogOrderRequests",
  "catalogOperationalOrders",
  "catalogOperationalOrderEvents",
  "orderConferences",
  "orderConferenceEvents",
  "orderConferenceOperations",
  "orderBasketControls",
  "orderFinancialRecords",
  "pedidos",
  "itensPedido",
] as const;
async function workflow(f: Awaited<ReturnType<typeof fixture>>) {
  return f.t.run(async (ctx) =>
    Object.fromEntries(
      await Promise.all(
        unchangedTables.map(async (name) => [
          name,
          await ctx.db.query(name).collect(),
        ]),
      ),
    ),
  );
}
describe("DEC344 — emissão preliminar imutável, sem aceite ou envio", () => {
  it.each([false, true])(
    "catálogo retirada %s imprime revisão registrada, histórico e replay sem progressão",
    async (pickup) => {
      const f = await fixture(pickup),
        before = await workflow(f),
        args = await f.printArgs();
      const emitted = await f.t.mutation(emitRef, args);
      expect(emitted.printDocument).toMatchObject({
        number: f.receipt.protocol,
        preliminary: "awaiting_acceptance",
        version: 1,
        printedBy: "Operadora fictícia",
        numbers: [],
        items: [
          {
            name: "Misto quente",
            quantity: 2,
            sector: "cozinha",
            details: expect.arrayContaining(["Bem tostado"]),
          },
        ],
      });
      expect(await workflow(f)).toEqual(before);
      expect(await f.t.mutation(emitRef, args)).toEqual(emitted);
      expect(
        await f.t.run((ctx) => ctx.db.query("orderPrintEmissions").collect()),
      ).toHaveLength(1);
      const history = await f.t.query(historyRef, f.scope);
      expect(history).toHaveLength(1);
      expect(history[0]).toMatchObject({
        action: "print",
        preliminary: "awaiting_acceptance",
        fact: {
          actor: {
            operatorId: f.operatorId,
            name: "Operadora fictícia",
            role: "gerente",
          },
          at: emitted.printDocument.printedAt,
        },
      });
      expect(await workflow(f)).toEqual(before);
    },
  );
  it.each(["balcao", "mesa", "delivery"] as const)(
    "presencial %s já registrado imprime sem encaminhar ou numerar",
    async (kind) => {
      const f = await fixture(),
        order = await f.presencial(kind),
        before = await workflow(f);
      const emitted = await f.t.mutation(emitRef, await f.printArgs(order));
      expect(emitted.printDocument).toMatchObject({
        number: "#344001",
        label:
          kind === "mesa"
            ? "Mesa 12"
            : kind === "delivery"
              ? "Entrega"
              : "Balcão",
        preliminary: "awaiting_forwarding",
        numbers: [],
        items: [
          {
            quantity: 2,
            sector: "cozinha",
            details: expect.arrayContaining(["Bem tostado"]),
          },
        ],
      });
      expect(await workflow(f)).toEqual(before);
    },
  );
  it("reimpressão preserva revisão; alteração atual exige novo snapshot e conserva documento anterior", async () => {
    const f = await fixture(),
      args = await f.printArgs(),
      a = await f.t.mutation(emitRef, args);
    const b = await f.t.mutation(emitRef, await f.printArgs());
    expect(b.version).toBe(a.version);
    await f.t.run(async (ctx) => {
      const row = (await ctx.db.get(f.order.requestId))!,
        r = currentReceipt(row);
      await ctx.db.patch(row._id, {
        attendanceVersion: 2,
        adjusted: {
          items: r.bag.items.map((item) => ({ ...item, note: "Sem manteiga" })),
          subtotalCents: r.subtotalCents,
          deliveryCents: r.deliveryCents,
          totalCents: r.totalCents,
        },
      });
    });
    const changed = await f.printArgs();
    expect(changed.expectedVersion).toBe(2);
    expect(changed.printFingerprint).not.toBe(args.printFingerprint);
    await expect(
      f.t.mutation(emitRef, { ...args, operationId: nonce(346003) }),
    ).rejects.toThrow("order_print_conflict");
    const c = await f.t.mutation(emitRef, changed);
    expect(c.printDocument.items[0].details).toContain("Sem manteiga");
    expect((await f.t.mutation(emitRef, args)).printDocument).toEqual(
      a.printDocument,
    );
    expect(a.printDocument.items[0].details).toContain("Bem tostado");
    expect(await f.t.query(historyRef, f.scope)).toHaveLength(3);
  });
  it("pizza dois sabores e suas especificações usam o mesmo snapshot canônico antes do aceite", async () => {
    const f = await fixture(false, true);
    const printed = await f.t.mutation(emitRef, await f.printArgs());
    expect(printed.printDocument.items[0]).toMatchObject({
      name: f.receipt.bag.items[0].name,
      quantity: 1,
      sector: "cozinha",
      details: expect.arrayContaining(["Cortar bem os pedaços"]),
    });
    expect(printed.printDocument.items[0].details.join(" ")).toContain(
      f.receipt.bag.items[0].pizza!.flavors[0].name.replace(/^Pizza\s+/i, ""),
    );
    expect(printed.printDocument.items[0].details.join(" ")).toContain(
      f.receipt.bag.items[0].pizza!.flavors[1].name.replace(/^Pizza\s+/i, ""),
    );
    expect(printed.printDocument.items[0].details).toContain("Tamanho: Grande");
    expect(
      await f.t.run((ctx) =>
        ctx.db.query("catalogOperationalOrders").collect(),
      ),
    ).toHaveLength(0);
  });
  it("quantidade por kg é factual na prévia de item legado sem inventar configuração", async () => {
    const f = await fixture(),
      order = await f.presencial();
    await f.t.run(async (ctx) => {
      await ctx.db.patch(f.productId, { saleUnit: "kg" });
      const items = await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", order.pedidoId))
        .collect();
      await ctx.db.patch(items[0]._id, {
        quantidade: 0.125,
        configurationSnapshot: undefined,
        observacaoItem: "Fatiado",
      });
    });
    const printed = await f.t.mutation(emitRef, await f.printArgs(order));
    expect(printed.printDocument.items[0]).toMatchObject({
      quantity: 0.125,
      saleUnit: "kg",
      details: expect.arrayContaining(["Fatiado"]),
    });
    expect(
      await f.t.run((ctx) => ctx.db.query("orderConferences").collect()),
    ).toHaveLength(0);
  });
  it("nonce ou fingerprint malformado não registra emissão", async () => {
    const f = await fixture(),
      args = await f.printArgs();
    for (const malformed of [
      { ...args, operationId: "invalid" },
      { ...args, printFingerprint: "invalid" },
    ])
      await expect(f.t.mutation(emitRef, malformed)).rejects.toThrow(
        "order_print_invalid",
      );
    expect(await f.t.query(historyRef, f.scope)).toEqual([]);
  });
  it("conteúdo/revisão concorrentes e nonce reutilizado com payload diferente são bloqueados", async () => {
    const f = await fixture(),
      args = await f.printArgs();
    await expect(
      f.t.mutation(emitRef, { ...args, printFingerprint: "f".repeat(64) }),
    ).rejects.toThrow("order_print_conflict");
    await expect(
      f.t.mutation(emitRef, { ...args, expectedVersion: 2 }),
    ).rejects.toThrow("order_print_conflict");
    expect(await f.t.query(historyRef, f.scope)).toHaveLength(0);
    await f.t.mutation(emitRef, args);
    await expect(
      f.t.mutation(emitRef, { ...args, expectedVersion: 2 }),
    ).rejects.toThrow("order_print_conflict");
    expect(await f.t.query(historyRef, f.scope)).toHaveLength(1);
  });
  it("após aceite, contexto preliminar fecha; ficha antiga e eventos operacionais unem-se uma vez", async () => {
    const f = await fixture(),
      args = await f.printArgs(),
      emitted = await f.t.mutation(emitRef, args);
    const accepted = await f.t.mutation(api.catalog.attendanceOrders.accept, {
      credential: f.scope.credential,
      unit: "matriz",
      mode: "atendimento",
      requestId: f.order.requestId,
      expectedVersion: 1,
    });
    expect(await f.t.query(contextRef, f.scope)).toBeNull();
    const oldReplay = await f.t.mutation(emitRef, args);
    expect(oldReplay).toEqual(emitted);
    await expect(
      f.t.mutation(emitRef, { ...args, operationId: nonce(344999) }),
    ).rejects.toThrow("order_print_unavailable");
    const workBeforePrint = (await f.t.run((ctx) => ctx.db.get(accepted.orderId)))?.workItems;
    expect(workBeforePrint?.length).toBeGreaterThan(0);
    expect(workBeforePrint?.every((item) => item.state === "in_progress")).toBe(true);
    const legacy = (await f.t.query(
      api.operations.fulfillment.productionPrintContext,
      f.scope,
    ))!;
    await f.t.mutation(api.operations.fulfillment.change, {
      ...f.scope,
      ...{
        expectedVersion: legacy.version,
        printFingerprint: legacy.printFingerprint,
      },
      action: "print",
      operationId: nonce(345000),
    });
    const history = await f.t.query(historyRef, f.scope);
    expect(history).toHaveLength(2);
    expect(history.filter((event) => event.preliminary)).toHaveLength(1);
    expect(history.filter((event) => !event.preliminary)).toHaveLength(1);
    expect(
      (await f.t.run((ctx) => ctx.db.get(accepted.orderId)))?.workItems,
    ).toEqual(workBeforePrint);
  });
  it("cancelamento bloqueia emissão/replay mas mantém histórico factual", async () => {
    const f = await fixture(),
      args = await f.printArgs();
    await f.t.mutation(emitRef, args);
    await f.t.run((ctx) =>
      ctx.db.patch(f.order.requestId, {
        cancelled: {
          actor: {
            operatorId: f.operatorId,
            name: "Operadora fictícia",
            role: "gerente",
          },
          at: Date.now(),
        },
      }),
    );
    expect(await f.t.query(contextRef, f.scope)).toBeNull();
    await expect(f.t.mutation(emitRef, args)).rejects.toThrow(
      "order_print_unavailable",
    );
    expect(await f.t.query(historyRef, f.scope)).toHaveLength(1);
  });
  it("pedido presencial vazio, enviado ou misto não ganha prévia nem registra conferência falsa", async () => {
    const f = await fixture(),
      order = await f.presencial();
    await f.t.run(async (ctx) => {
      const rows = await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", order.pedidoId))
        .collect();
      await ctx.db.patch(rows[0]._id, { presencialSentAt: Date.now() });
    });
    expect(await f.t.query(contextRef, { ...f.scope, order })).toBeNull();
    await f.t.run(async (ctx) => {
      const rows = await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", order.pedidoId))
        .collect();
      await ctx.db.insert("itensPedido", {
        ...configuredItemFields(
          (await ctx.db.get(order.pedidoId))!,
          f.receipt.bag.items[0],
        ),
      });
      await ctx.db.patch(rows[0]._id, { statusProducao: "em_producao" });
    });
    expect(await f.t.query(contextRef, { ...f.scope, order })).toBeNull();
    expect(
      await f.t.run((ctx) => ctx.db.query("orderPrintEmissions").collect()),
    ).toHaveLength(0);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderConferences").collect()),
    ).toHaveLength(0);
  });
  it("permissões canônicas se mantêm: gestores/atendimento/separação atribuída, sem privilégio novo ao caixa ou entregador", async () => {
    const f = await fixture(),
      args = await f.printArgs();
    for (const role of ["proprietaria", "proprietario", "atendente"]) {
      const actor = await f.person(role);
      expect(
        await f.t.query(contextRef, {
          ...f.scope,
          credential: actor.credential,
        }),
      ).not.toBeNull();
    }
    const separator = await f.person("separacao", ["matriz"], true);
    expect(
      await f.t.query(contextRef, {
        ...f.scope,
        credential: separator.credential,
      }),
    ).not.toBeNull();
    for (const role of ["caixa", "delivery", "producao"]) {
      const actor = await f.person(role);
      expect(
        await f.t.query(contextRef, {
          ...f.scope,
          credential: actor.credential,
        }),
      ).toBeNull();
      await expect(
        f.t.mutation(emitRef, { ...args, credential: actor.credential }),
      ).rejects.toThrow("client_forbidden");
    }
    expect(
      await f.t.run((ctx) => ctx.db.query("orderPrintEmissions").collect()),
    ).toHaveLength(0);
  });
  it("sessão/unidade reais são verificadas antes da leitura, emissão e replay", async () => {
    const f = await fixture(),
      args = await f.printArgs();
    const foreign = await f.person("gerente", ["filial"]);
    await expect(
      f.t.query(contextRef, { ...f.scope, credential: foreign.credential }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(historyRef, { ...f.scope, unit: "filial" }),
    ).rejects.toThrow("client_forbidden");
    await f.t.mutation(emitRef, args);
    await f.t.run(async (ctx) => {
      const hash = await sessionDigest(f.scope.credential);
      const session = (await ctx.db
        .query("operatorSessions")
        .withIndex("by_credential", (q) => q.eq("credentialHash", hash))
        .first())!;
      await ctx.db.patch(session._id, { revokedAt: Date.now() });
    });
    await expect(f.t.mutation(emitRef, args)).rejects.toThrow(
      "client_unauthenticated",
    );
    await expect(f.t.query(historyRef, f.scope)).rejects.toThrow(
      "client_unauthenticated",
    );
  });
  it("consultar contexto/histórico não grava ou imprime e pedido inexistente não produz documento", async () => {
    const f = await fixture(),
      before = await workflow(f);
    expect(await f.t.query(contextRef, f.scope)).not.toBeNull();
    expect(await f.t.query(historyRef, f.scope)).toEqual([]);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderPrintEmissions").collect()),
    ).toEqual([]);
    expect(await workflow(f)).toEqual(before);
    await f.t.run((ctx) => ctx.db.delete(f.order.requestId));
    expect(await f.t.query(contextRef, f.scope)).toBeNull();
    await expect(f.t.query(historyRef, f.scope)).rejects.toThrow(
      "order_print_unavailable",
    );
  });
});
