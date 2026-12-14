import { describe, it, expect } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";

import { ensureRegistry } from "../clients/registry";

const modules = {
    "./operations/cardPreparation.ts": () => import("./cardPreparation"),
    "./_generated/api.js": () => import("../_generated/api.js"),
    "./_generated/server.js": () => import("../_generated/server.js"),
    "./auth/operators.ts": () => import("../auth/operators.ts"),
    "./auth/sessions.ts": () => import("../auth/sessions.ts"),
    "./production/stations.ts": () => import("../production/stations.ts"),
    "./production/board.ts": () => import("../production/board.ts"),
    "./venda/pedidos.ts": () => import("../venda/pedidos.ts"),
    "./venda/presencialPreparation.ts": () =>
      import("../venda/presencialPreparation.ts"),
    "./catalog/customerContexts.ts": () =>
      import("../catalog/customerContexts.ts"),
    "./catalog/bag.ts": () => import("../catalog/bag.ts"),
    "./catalog/delivery.ts": () => import("../catalog/delivery.ts"),
    "./catalog/requests.ts": () => import("../catalog/requests.ts"),
    "./catalog/attendanceOrders.ts": () =>
      import("../catalog/attendanceOrders.ts"),
    "./catalog/preparation.ts": () => import("../catalog/preparation.ts"),
  },
  owner = "a".repeat(64),
  cook = "b".repeat(64),
  customer = "c".repeat(64);
import { makeFunctionReference, type ApiFromModules } from "convex/server";
type CardApi = ApiFromModules<{
  card: typeof import("./cardPreparation");
}>["card"];
const prep = {
  action: makeFunctionReference<
    "query",
    CardApi["action"]["_args"],
    CardApi["action"]["_returnType"]
  >("operations/cardPreparation:action"),
  advance: makeFunctionReference<
    "mutation",
    CardApi["advance"]["_args"],
    CardApi["advance"]["_returnType"]
  >("operations/cardPreparation:advance"),
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");
async function fixture() {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const manager = await ctx.db.insert("operators", {
      operatorId: "OWNER-275",
      name: "Proprietária",
      role: "proprietaria",
      units: ["matriz"],
      active: true,
      pinHash: "pin_4826",
    });
    const worker = await ctx.db.insert("operators", {
      operatorId: "COOK-275",
      name: "Montador",
      role: "caixa",
      units: ["matriz"],
      active: true,
      pinHash: "pin_4826",
    });
    await ensureRegistry(ctx);
    const category = await ctx.db.insert("categories", {
      name: "Caldos",
      slug: "caldos",
      icon: "food",
      active: true,
      order: 1,
    });
    const bakery = await ctx.db.insert("categories", {
      name: "Padaria",
      slug: "padaria",
      icon: "food",
      active: true,
      order: 2,
    });
    const product = await ctx.db.insert("products", {
      name: "Caldo de carne",
      description: "Carne desfiada.",
      documentKey: "caldo-275",
      categoryId: category,
      active: true,
      featured: false,
      price: 12,
      basePrice: 12,
      priceStatus: "confirmado",
    });
    const bread = await ctx.db.insert("products", {
      name: "Pão",
      categoryId: bakery,
      active: true,
      featured: false,
      price: 3,
    });
    return { manager, worker, product, bread };
  });
  await t.mutation(api.auth.operators.loginOperator, {
    operatorId: "OWNER-275",
    pinHash: "pin_4826",
    credential: owner,
  });
  await t.mutation(api.auth.operators.loginOperator, {
    operatorId: "COOK-275",
    pinHash: "pin_4826",
    credential: cook,
  });
  await t.mutation(api.production.stations.save, {
    credential: owner,
    unit: "matriz",
    operatorRef: ids.worker,
    stations: ["tradicionais"],
    expectedVersion: 0,
    requestId: nonce(1),
  });
  async function presencial() {
    const order = await t.mutation(api.venda.pedidos.criarPedido, {
      credential: owner,
      unit: "matriz",
      canalOrigem: "balcao",
      modalidadeAtendimento: "consumo_local",
      operadorAberturaId: ids.manager,
      clienteNomeSnapshot: "Maria",
      clienteTelefoneSnapshot: "private-phone",
      clienteCpfSnapshot: "private-cpf",
    });
    await t.mutation(api.venda.pedidos.adicionarItem, {
      credential: owner,
      unit: "matriz",
      pedidoId: order.pedidoId,
      operadorId: ids.manager,
      produtoId: ids.product,
      quantidade: 2,
    });
    await t.mutation(api.venda.pedidos.adicionarItem, {
      credential: owner,
      unit: "matriz",
      pedidoId: order.pedidoId,
      operadorId: ids.manager,
      produtoId: ids.bread,
      quantidade: 1,
    });
    await t.mutation(api.venda.pedidos.confirmarPedido, {
      unit: "matriz",
      pedidoId: order.pedidoId,
      operadorId: ids.manager,
      credential: owner,
    });
    return order;
  }
  async function online() {
    const context = await t.mutation(api.catalog.customerContexts.open, {
      credential: customer,
      initialData: {
        contact: { name: "João", phone: "69999990000" },
        addresses: [],
        selectedAddressId: null,
      },
    });
    const items = [
      {
        itemKey: "caldo",
        productKey: "caldo-275",
        quantity: 1,
        optionKey: null,
        legacySizeIndex: null,
        complements: [],
        upgradeKey: null,
        note: "Bem quente",
        expectedUnitCents: 1200,
        pizza: null,
      },
    ];
    const preview = (await t.query(api.catalog.bag.preview, {
      credential: customer,
      items,
    }))!;
    const bag = await t.mutation(api.catalog.bag.quote, {
      credential: customer,
      requestId: nonce(10),
      expectedContextVersion: context.version,
      items,
      confirm: true,
      expectedConditionsHash: preview.conditionsHash,
    });
    const destination = {
      credential: customer,
      fulfillment: "pickup" as const,
      addressId: null,
    };
    const deliveryPreview = (await t.query(
      api.catalog.delivery.preview,
      destination,
    ))!;
    const delivery = await t.mutation(api.catalog.delivery.quote, {
      ...destination,
      requestId: nonce(11),
      expectedContextVersion: context.version,
      confirm: true,
      expectedRatesVersion: deliveryPreview.ratesVersion,
      expectedAmountCents: deliveryPreview.amountCents,
    });
    const sent = await t.mutation(api.catalog.requests.submit, {
      credential: customer,
      operationId: nonce(12),
      expectedContextVersion: context.version,
      bagQuoteId: bag.quoteId,
      deliveryQuoteId: delivery.quoteId,
      expectedTotalCents: 1200,
      payment: { method: "credit", cashChange: null, cashTenderCents: null },
    });
    const accepted = await t.mutation(api.catalog.attendanceOrders.accept, {
      credential: owner,
      unit: "matriz",
      mode: "atendimento",
      requestId: sent.requestId,
      expectedVersion: 1,
    });
    return accepted;
  }
  return { t, ...ids, presencial, online };
}
describe("DEC366: preparo autorizado no card", () => {
  it("preserva autorização de atendimento da Filial sem exigir atribuição exclusiva da Matriz", async () => {
    const f = await fixture(),
      o = await f.presencial(),
      token = "f".repeat(64);
    await f.t.run(async (ctx) => {
      await ctx.db.insert("operators", {
        operatorId: "FILIAL366",
        name: "Atendente Filial fictício",
        role: "atendente",
        units: ["filial-1"],
        active: true,
        pinHash: "pin_4826",
      });
      await ctx.db.patch(o.pedidoId, { unit: "filial-1" });
      const items = await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", o.pedidoId))
        .collect();
      for (const item of items)
        await ctx.db.patch(item._id, {
          unit: "filial-1",
          ...(item.produtoId === f.product
            ? { statusEntidade: "inativo" as const }
            : {}),
        });
    });
    await f.t.mutation(api.auth.operators.loginOperator, {
      operatorId: "FILIAL366",
      pinHash: "pin_4826",
      credential: token,
    });
    const scope = {
        credential: token,
        unit: "filial-1",
        order: { kind: "presencial" as const, pedidoId: o.pedidoId },
      },
      p = (await f.t.query(prep.action, scope))!;
    expect(p).toMatchObject({ action: "complete", partial: false, count: 1 });
    await f.t.mutation(prep.advance, {
      ...scope,
      fingerprint: p.fingerprint,
      requestId: nonce(99),
    });
    expect((await f.t.run((ctx) => ctx.db.get(o.pedidoId)))?.status).toBe(
      "pronto",
    );
  });
  it("conclui apenas o posto atribuído, registra histórico e só passa a Prontos após todos os itens", async () => {
    const f = await fixture(),
      o = await f.presencial(),
      order = { kind: "presencial" as const, pedidoId: o.pedidoId };
    const scope = { credential: cook, unit: "matriz", order };
    const p = (await f.t.query(prep.action, scope))!;
    expect(p).toMatchObject({ action: "complete", partial: true, count: 1 });
    expect(Object.keys(p).sort()).toEqual([
      "action",
      "count",
      "fingerprint",
      "partial",
    ]);
    const partialResult = await f.t.mutation(prep.advance, {
      ...scope,
      fingerprint: p.fingerprint,
      requestId: nonce(90),
    });
    expect(partialResult.completion).toMatchObject({
      orderKey: `presencial:${o.pedidoId}`,
      ready: false,
      protocol: expect.any(String),
    });
    expect((await f.t.run((ctx) => ctx.db.get(o.pedidoId)))?.status).toBe(
      "em_producao",
    );
    const events = await f.t.run((ctx) =>
      ctx.db.query("eventosPedido").collect(),
    );
    expect(
      events.filter((e) => e.tipo === "item_preparo_concluido"),
    ).toHaveLength(1);
    expect(await f.t.query(prep.action, scope)).toBeNull();
    const mgr = { ...scope, credential: owner },
      rest = (await f.t.query(prep.action, mgr))!;
    const readyResult = await f.t.mutation(prep.advance, {
      ...mgr,
      fingerprint: rest.fingerprint,
      requestId: nonce(91),
    });
    expect(readyResult.completion).toEqual({
      ...partialResult.completion,
      ready: true,
    });
    expect((await f.t.run((ctx) => ctx.db.get(o.pedidoId)))?.status).toBe(
      "pronto",
    );
    await expect(
      f.t.mutation(prep.advance, {
        ...mgr,
        fingerprint: rest.fingerprint,
        requestId: nonce(91),
      }),
    ).rejects.toThrow("preparation_review_required");
    expect(await f.t.query(prep.action, mgr)).toBeNull();
  });
  it("inicia automaticamente no envio, conclui uma vez e registra autoria de cada fato", async () => {
    const f = await fixture(),
      o = await f.online(),
      row = await f.t.run((ctx) => ctx.db.get(o.orderId));
    const scope = {
        credential: cook,
        unit: "matriz",
        order: { kind: "catalog" as const, requestId: row!.requestId },
      },
      p = (await f.t.query(prep.action, scope))!;
    expect(row?.workItems?.[0].state).toBe("in_progress");
    expect(p.action).toBe("complete");
    const args = { ...scope, fingerprint: p.fingerprint, requestId: nonce(92) };
    const completed = await f.t.mutation(prep.advance, args);
    expect(completed.completion).toMatchObject({
      orderKey: `catalog:${row!.requestId}`,
      protocol: row!.receipt.protocol.replace(/^#+/, ""),
      ready: true,
    });
    await expect(f.t.mutation(prep.advance, args)).rejects.toThrow(
      "preparation_review_required",
    );
    const events = await f.t.run((ctx) =>
      ctx.db.query("catalogPreparationEvents").collect(),
    );
    expect(events.map((e) => e.action)).toEqual(["start", "complete"]);
    expect(events[0].actor.operatorId).toBe(row?.acceptedBy.operatorId);
    expect(events[1].actor.operatorId).toBe(f.worker);
    expect(events.every((event) => event.timestamp > 0)).toBe(true);
    expect(
      (await f.t.run((ctx) => ctx.db.get(o.orderId)))?.preparationReadyAt,
    ).toBeTypeOf("number");
  });
  it("revogação de posto, sessão, unidade e edição concorrente impedem a escrita", async () => {
    const f = await fixture(),
      o = await f.presencial(),
      scope = {
        credential: cook,
        unit: "matriz",
        order: { kind: "presencial" as const, pedidoId: o.pedidoId },
      };
    const p = (await f.t.query(prep.action, scope))!;
    await f.t.run(async (ctx) => {
      const a = await ctx.db
        .query("productionAssignments")
        .withIndex("by_unit_operator", (q) =>
          q.eq("unit", "matriz").eq("operatorRef", f.worker),
        )
        .unique();
      await ctx.db.patch(a!._id, { stations: [] });
    });
    expect(await f.t.query(prep.action, scope)).toBeNull();
    await expect(
      f.t.mutation(prep.advance, {
        ...scope,
        fingerprint: p.fingerprint,
        requestId: nonce(94),
      }),
    ).rejects.toThrow();
    await expect(
      f.t.query(prep.action, { ...scope, credential: customer }),
    ).rejects.toThrow("client_unauthenticated");
    await expect(
      f.t.query(prep.action, { ...scope, unit: "filial-1" }),
    ).rejects.toThrow("client_forbidden");
    const mgr = { ...scope, credential: owner },
      before = (await f.t.query(prep.action, mgr))!;
    await f.t.run(async (ctx) => {
      const item = await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", o.pedidoId))
        .first();
      await ctx.db.patch(item!._id, {
        observacaoItem: "Alterado por outro operador",
      });
    });
    await expect(
      f.t.mutation(prep.advance, {
        ...mgr,
        fingerprint: before.fingerprint,
        requestId: nonce(95),
      }),
    ).rejects.toThrow("preparation_review_required");
    expect(
      (await f.t.run((ctx) => ctx.db.query("eventosPedido").collect())).filter(
        (e) => e.tipo === "item_preparo_concluido",
      ),
    ).toHaveLength(0);
  });
  it.each(["delivery", "mesa", "retirada"] as const)(
    "preserva modalidade %s, conferência e financeiro",
    async (modalidade) => {
      const f = await fixture(),
        o = await f.presencial();
      await f.t.run((ctx) =>
        ctx.db.patch(o.pedidoId, {
          modalidadeAtendimento: modalidade,
          canalOrigem: modalidade === "mesa" ? "garcom" : "balcao",
        }),
      );
      const scope = {
          credential: owner,
          unit: "matriz",
          order: { kind: "presencial" as const, pedidoId: o.pedidoId },
        },
        p = (await f.t.query(prep.action, scope))!;
      expect(p.partial).toBe(false);
      expect(p.count).toBe(2);
      const before = await f.t.run((ctx) =>
        ctx.db.query("orderConferences").collect(),
      );
      await f.t.mutation(prep.advance, {
        ...scope,
        fingerprint: p.fingerprint,
        requestId: nonce(97),
      });
      expect((await f.t.run((ctx) => ctx.db.get(o.pedidoId)))?.status).toBe(
        "pronto",
      );
      expect(
        await f.t.run((ctx) => ctx.db.query("orderFinancialRecords").collect()),
      ).toEqual([]);
      expect(
        await f.t.run((ctx) => ctx.db.query("orderConferences").collect()),
      ).toEqual(before);
    },
  );
});
