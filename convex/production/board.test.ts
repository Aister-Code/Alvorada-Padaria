import { describe, it, expect } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import { groupBoardItems, type BoardItem } from "./board";
import { ensureRegistry } from "../clients/registry";

const modules = {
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
const scope = {
  credential: cook,
  unit: "matriz" as const,
  station: "tradicionais" as const,
};
describe("DEC-CATALOGO-275 fila e ações", () => {
  it("DEC-335 pesquisa nome/celular e devolve referência canônica só do posto autorizado", async () => {
    const f = await fixture();
    await f.presencial();
    const online = await f.online();
    const actual = await f.t.run((ctx) => ctx.db.get(online.orderId));
    const named = await f.t.query(api.production.board.list, {
      ...scope,
      limit: 20,
      search: "joao",
    });
    expect(named.items).toHaveLength(1);
    expect(named.items[0].order).toEqual({
      kind: "catalog",
      requestId: actual!.requestId,
    });
    const phone = await f.t.query(api.production.board.list, {
      ...scope,
      limit: 20,
      search: "+55 (69) 99999-0000",
    });
    expect(phone.items.map((row) => row.id)).toEqual(
      named.items.map((row) => row.id),
    );
    expect(
      (
        await f.t.query(api.production.board.list, {
          ...scope,
          limit: 20,
          search: "cliente ausente",
        })
      ).items,
    ).toEqual([]);
    await expect(
      f.t.query(api.production.board.list, {
        ...scope,
        station: "pizzas",
        limit: 20,
        search: "joao",
      }),
    ).rejects.toThrow("client_forbidden");
  });
  it("quantidade agrupada conclui atomicamente; conflito em um item não conclui os demais", async () => {
    const f = await fixture();
    await f.presencial();
    const first = (
      await f.t.query(api.production.board.list, { ...scope, limit: 100 })
    ).items[0];
    const member = first.members[0];
    if (member.kind !== "presencial") throw Error("fixture");
    await f.t.run(async (ctx) => {
      const original = (await ctx.db.get(member.itemId))!;
      const { _id, _creationTime, ...copy } = original;
      void _id;
      void _creationTime;
      await ctx.db.insert("itensPedido", {
        ...copy,
        quantidade: 3,
        subtotal: 36,
      });
    });
    const group = (
      await f.t.query(api.production.board.list, { ...scope, limit: 100 })
    ).items[0];
    expect(group.product.quantity).toBe(5);
    expect(group.members).toHaveLength(2);
    await expect(
      f.t.mutation(api.production.board.advance, {
        ...scope,
        members: group.members.map((m, index) =>
          index ? { ...m, version: 999 } : m,
        ),
        action: "complete",
        requestIds: [nonce(50), nonce(51)],
      }),
    ).rejects.toThrow();
    expect(
      (await f.t.query(api.production.board.list, { ...scope, limit: 100 }))
        .items[0].product.quantity,
    ).toBe(5);
    expect(
      (await f.t.run((ctx) => ctx.db.query("eventosPedido").collect())).filter(
        (e) => e.tipo === "item_preparo_concluido",
      ),
    ).toHaveLength(0);
    const args = {
      ...scope,
      members: group.members,
      action: "complete" as const,
      requestIds: [nonce(52), nonce(53)],
    };
    await f.t.mutation(api.production.board.advance, args);
    await f.t.mutation(api.production.board.advance, args);
    expect(
      (await f.t.run((ctx) => ctx.db.query("eventosPedido").collect())).filter(
        (e) => e.tipo === "item_preparo_concluido",
      ),
    ).toHaveLength(2);
  });
  it("Caixa separa produtos somente após vínculo explícito, sem alterar seu perfil", async () => {
    const f = await fixture();
    await f.presencial();
    await expect(
      f.t.query(api.production.board.list, {
        ...scope,
        station: "separacao",
        limit: 100,
      }),
    ).rejects.toThrow("client_forbidden");
    await f.t.mutation(api.production.stations.save, {
      credential: owner,
      unit: "matriz",
      operatorRef: f.worker,
      stations: ["tradicionais", "separacao"],
      expectedVersion: 1,
      requestId: nonce(60),
    });
    const rows = await f.t.query(api.production.board.list, {
      ...scope,
      station: "separacao",
      limit: 100,
    });
    expect(rows.items.map((i) => i.product.name)).toEqual(["Pão"]);
    await f.t.mutation(api.production.board.advance, {
      ...scope,
      station: "separacao",
      members: rows.items[0].members,
      action: "complete",
      requestIds: [nonce(61)],
    });
    expect((await f.t.run((ctx) => ctx.db.get(f.worker)))?.role).toBe("caixa");
  });
  it("unifica presencial e Cardápio, preserva contato operacional autorizado e receitas/destino congelados", async () => {
    const f = await fixture();
    await f.presencial();
    const accepted = await f.online();
    const queue = await f.t.query(api.production.board.list, {
      ...scope,
      limit: 100,
    });
    expect(queue.items.map((i) => i.customer)).toEqual(["Maria", "João"]);
    expect(queue.items.map((i) => i.state)).toEqual([
      "in_progress",
      "in_progress",
    ]);
    expect(queue.items[0].product.quantity).toBe(2);
    expect(queue.items[1].cardSummary?.phone).toBe("69999990000");
    expect(JSON.stringify(queue)).not.toMatch(
      /private-cpf|registrationId|contextId|credential/i,
    );
    for (const { cardSummary, ...productionRow } of queue.items) {
      expect(JSON.stringify(productionRow)).not.toMatch(
        /subtotal|address|price/i,
      );
      expect(cardSummary).not.toHaveProperty("cpf");
    }
    expect(accepted.routes[0].station).toBe("tradicionais");
    await f.t.run((ctx) =>
      ctx.db.patch(f.product, { description: "Receita alterada." }),
    );
    expect(
      (await f.t.query(api.production.board.list, { ...scope, limit: 100 }))
        .items[1].product.description,
    ).toBe("Carne desfiada.");
  });
  it("ações reaproveitam auditoria, presencial começa automaticamente e pronto aguarda todos os setores", async () => {
    const f = await fixture(),
      order = await f.presencial(),
      accepted = await f.online();
    let queue = await f.t.query(api.production.board.list, {
      ...scope,
      limit: 100,
    });
    const presencial = queue.items[0];
    const complete = {
      ...scope,
      members: presencial.members,
      action: "complete" as const,
      requestIds: presencial.members.map(() => nonce(20)),
    };
    await f.t.mutation(api.production.board.advance, complete);
    await f.t.mutation(api.production.board.advance, complete);
    expect((await f.t.run((ctx) => ctx.db.get(order.pedidoId)))?.status).toBe(
      "em_producao",
    );
    const events = await f.t.run((ctx) =>
      ctx.db.query("eventosPedido").collect(),
    );
    expect(
      events.filter((e) => e.tipo === "item_preparo_concluido"),
    ).toHaveLength(1);
    queue = await f.t.query(api.production.board.list, {
      ...scope,
      limit: 100,
    });
    expect(queue.items[0].state).toBe("in_progress");
    await f.t.mutation(api.production.board.advance, {
      ...scope,
      members: queue.items[0].members,
      action: "complete",
      requestIds: [nonce(22)],
    });
    expect(
      (await f.t.run((ctx) => ctx.db.get(accepted.orderId)))
        ?.preparationReadyAt,
    ).toBeTypeOf("number");
    expect(
      (await f.t.query(api.production.board.list, { ...scope, limit: 100 }))
        .items,
    ).toEqual([]);
  });
  it("revogação e troca de posto são verificadas também nos endpoints antigos", async () => {
    const f = await fixture();
    await f.presencial();
    const accepted = await f.online();
    const row = (
      await f.t.query(api.production.board.list, { ...scope, limit: 100 })
    ).items[1];
    await expect(
      f.t.query(api.production.board.list, {
        ...scope,
        station: "pizzas",
        limit: 100,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.mutation(api.production.board.advance, {
        ...scope,
        station: "separacao",
        members: row.members,
        action: "start",
        requestIds: [nonce(20)],
      }),
    ).rejects.toThrow("client_forbidden");
    await f.t.mutation(api.production.stations.save, {
      credential: owner,
      unit: "matriz",
      operatorRef: f.worker,
      stations: [],
      expectedVersion: 1,
      requestId: nonce(2),
    });
    await expect(
      f.t.query(api.catalog.preparation.detail, {
        credential: cook,
        unit: "matriz",
        mode: "producao",
        sector: "cozinha",
        orderId: accepted.orderId,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.mutation(api.catalog.preparation.advance, {
        credential: cook,
        unit: "matriz",
        mode: "producao",
        sector: "cozinha",
        orderId: accepted.orderId,
        itemKey: "caldo",
        expectedVersion: 0,
        action: "start",
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(api.venda.presencialPreparation.queue, {
        credential: cook,
        unit: "matriz",
        sector: "cozinha",
        paginationOpts: { numItems: 20, cursor: null },
      }),
    ).rejects.toThrow("client_forbidden");
  });
  it("agrupa mesma receita no mesmo pedido sem misturar clientes metades retiradas ou observações", () => {
    const product = {
      itemKey: "1",
      productKey: "p",
      name: "Pizza",
      description: "",
      quantity: 1,
      note: "",
      size: "Grande",
      sizeLabel: "Tamanho",
      border: null,
      compositions: [],
      sections: [
        {
          label: "1ª metade",
          description: "Calabresa",
          additions: [],
          removals: ["Sem cebola"],
        },
      ],
    };
    const base: BoardItem = {
      id: "a",
      orderKey: "order-1",
      orderNumber: "1",
      customer: "Maria",
      origin: "Delivery",
      station: "pizzas",
      enteredAt: 1,
      state: "pending",
      product,
      members: [],
      progress: { complete: 0, total: 2 },
    };
    const grouped = groupBoardItems([
      base,
      { ...base, id: "b", product: { ...product, itemKey: "2", quantity: 2 } },
      { ...base, id: "c", product: { ...product, note: "Bem passada" } },
      { ...base, id: "d", orderKey: "order-2", customer: "João" },
      { ...base, id: "e", product: { ...product, sections: [] } },
    ]);
    expect(grouped).toHaveLength(4);
    expect(grouped[0].product.quantity).toBe(3);
    expect(base.product.quantity).toBe(1);
  });
});

describe("DEC-CATALOGO-363 — central de produção autorizada", () => {
  it("Todos reúne postos autorizados, exclui separação e mantém ação restrita ao posto real", async () => {
    const f = await fixture();
    const pdv = await f.presencial(),
      catalog = await f.online();
    await f.t.run(async (ctx) => {
      const order = await ctx.db.get(catalog.orderId);
      await ctx.db.patch(catalog.orderId, {
        routes: order!.routes.map((r) => ({
          ...r,
          station: "pizzas" as const,
        })),
      });
    });
    const all = await f.t.query(api.production.board.list, {
      ...scope,
      credential: owner,
      station: "all",
      limit: 100,
    });
    expect(all.items.map((i) => i.station).sort()).toEqual([
      "pizzas",
      "tradicionais",
    ]);
    expect(all.items.every((i) => i.station !== "separacao")).toBe(true);
    expect(all.items.map((i) => i.enteredAt)).toEqual(
      [...all.items.map((i) => i.enteredAt)].sort((a, b) => a - b),
    );
    const assigned = await f.t.query(api.production.board.list, {
      ...scope,
      station: "all",
      limit: 100,
    });
    expect(assigned.items.map((i) => i.station)).toEqual(["tradicionais"]);
    expect(assigned.items[0].order).toEqual({
      kind: "presencial",
      pedidoId: pdv.pedidoId,
    });
    const pizza = all.items.find((i) => i.station === "pizzas")!;
    await expect(
      f.t.mutation(api.production.board.advance, {
        ...scope,
        station: "pizzas",
        members: pizza.members,
        action: "start",
        requestIds: [nonce(100)],
      }),
    ).rejects.toThrow("client_forbidden");
    await f.t.mutation(api.production.stations.save, {
      credential: owner,
      unit: "matriz",
      operatorRef: f.worker,
      stations: [],
      expectedVersion: 1,
      requestId: nonce(101),
    });
    await expect(
      f.t.query(api.production.board.list, {
        ...scope,
        station: "all",
        limit: 100,
      }),
    ).rejects.toThrow("client_forbidden");
  });
  it("combina origem e situação, separa mesas/Delivery/retirada e não cria fatos de preparo", async () => {
    const f = await fixture(),
      counter = await f.presencial(),
      table = await f.presencial(),
      delivery = await f.presencial();
    await f.online();
    const eventsBefore = await f.t.run((ctx) =>
      ctx.db.query("catalogPreparationEvents").collect(),
    );
    await f.t.run(async (ctx) => {
      await ctx.db.patch(table.pedidoId, {
        modalidadeAtendimento: "mesa",
        mesaNumeroSnapshot: 8,
      });
      await ctx.db.patch(delivery.pedidoId, {
        modalidadeAtendimento: "delivery",
      });
    });
    const base = { ...scope, station: "all" as const, limit: 100 };
    const tables = await f.t.query(api.production.board.list, {
      ...base,
      origin: "table",
      state: "in_progress",
    });
    expect(tables.items.map((i) => i.order)).toEqual([
      { kind: "presencial", pedidoId: table.pedidoId },
    ]);
    const delivered = await f.t.query(api.production.board.list, {
      ...base,
      origin: "delivery",
    });
    expect(delivered.items.map((i) => i.order)).toEqual([
      { kind: "presencial", pedidoId: delivery.pedidoId },
    ]);
    const counters = await f.t.query(api.production.board.list, {
      ...base,
      origin: "counter",
    });
    expect(counters.items.map((i) => i.origin)).toEqual([
      "Balcão",
      "Cardápio · Retirada",
    ]);
    expect(counters.items[0].order).toEqual({
      kind: "presencial",
      pedidoId: counter.pedidoId,
    });
    const waiting = await f.t.query(api.production.board.list, {
      ...base,
      origin: "counter",
      state: "pending",
    });
    expect(waiting.items).toEqual([]);
    const preparing = await f.t.query(api.production.board.list, {
      ...base,
      origin: "counter",
      state: "in_progress",
    });
    expect(preparing.items.map((row) => row.customer)).toEqual([
      "Maria",
      "João",
    ]);
    expect(
      (
        await f.t.query(api.production.board.list, {
          ...base,
          origin: "table",
          state: "pending",
        })
      ).items,
    ).toEqual([]);
    expect(
      await f.t.run((ctx) =>
        ctx.db.query("catalogPreparationEvents").collect(),
      ),
    ).toEqual(eventsBefore);
  });
  it("busca produto sem acentos, mantém consulta de cliente/protocolo/celular e filtra antes do limite", async () => {
    const f = await fixture();
    const presencial = await f.presencial();
    const catalog = await f.online();
    const base = { ...scope, station: "all" as const, limit: 20 };
    expect(
      (
        await f.t.query(api.production.board.list, {
          ...base,
          search: "CALDO DE CARNE",
        })
      ).items,
    ).toHaveLength(2);
    expect(
      (
        await f.t.query(api.production.board.list, { ...base, search: "joao" })
      ).items.map((i) => i.customer),
    ).toEqual(["João"]);
    expect(
      (
        await f.t.query(api.production.board.list, {
          ...base,
          search: "+55 (69) 99999-0000",
        })
      ).items.map((i) => i.customer),
    ).toEqual(["João"]);
    const order = await f.t.run((ctx) => ctx.db.get(catalog.orderId));
    const code = order!.receipt.protocol;
    expect(
      (
        await f.t.query(api.production.board.list, { ...base, search: code })
      ).items.some((i) => i.orderKey === `catalog:${catalog.orderId}`),
    ).toBe(true);
    await f.t.run(async (ctx) => {
      const pdv = await ctx.db.get(presencial.pedidoId);
      const items = await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", presencial.pedidoId))
        .collect();
      for (let n = 0; n < 25; n++) {
        const { _id, _creationTime, ...copy } = pdv!;
        void _id;
        void _creationTime;
        const id = await ctx.db.insert("pedidos", {
          ...copy,
          numero: String(900 + n),
        });
        for (const item of items) {
          const { _id, _creationTime, ...copyItem } = item;
          void _id;
          void _creationTime;
          await ctx.db.insert("itensPedido", {
            ...copyItem,
            pedidoId: id,
            presencialSentAt: order!.acceptedAt - n - 100,
          });
        }
      }
      await ctx.db.patch(order!._id, {
        receipt: {
          ...order!.receipt,
          bag: {
            ...order!.receipt.bag,
            items: order!.receipt.bag.items.map((i) => ({
              ...i,
              name: "Caldão especial",
            })),
          },
        },
      });
    });
    // A matching product after more than one source page must still be found.
    const matches = await f.t.query(api.production.board.list, {
      ...base,
      search: "caldao especial",
    });
    expect(matches.items.map((i) => i.orderKey)).toEqual([
      `catalog:${catalog.orderId}`,
    ]);
    expect(matches.hasMore).toBe(false);
  });
  it("DEC-654 busca por produto restringe o item e busca por pedido reúne as fichas", async () => {
    const f = await fixture();
    const presencial = await f.presencial();
    const catalog = await f.online();
    const protocol = await f.t.run(async (ctx) => {
      const order = (await ctx.db.get(catalog.orderId))!;
      const [product] = order.receipt.bag.items;
      const [route] = order.routes;
      const itemKey = "produto-do-mesmo-pedido";
      await ctx.db.patch(order._id, {
        routes: [...order.routes, { ...route, itemKey }],
        receipt: {
          ...order.receipt,
          bag: {
            ...order.receipt.bag,
            items: [
              ...order.receipt.bag.items,
              { ...product, itemKey, name: "Sanduíche de queijo" },
            ],
          },
        },
      });
      const saved = await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", presencial.pedidoId))
        .collect();
      const current = saved.find((item) => item.produtoId === f.product)!;
      const { _id, _creationTime, ...copy } = current;
      void _id;
      void _creationTime;
      await ctx.db.insert("itensPedido", {
        ...copy,
        nomeProdutoSnapshot: "Sanduíche de queijo",
      });
      return order.receipt.protocol;
    });
    const base = { ...scope, station: "all" as const, limit: 20 };
    const products = await f.t.query(api.production.board.list, {
      ...base,
      search: "caldo de carne",
    });
    expect(products.items.map((item) => item.product.name)).toEqual([
      "Caldo de carne",
      "Caldo de carne",
    ]);
    const catalogOrder = await f.t.query(api.production.board.list, {
      ...base,
      search: protocol,
    });
    expect(
      catalogOrder.items
        .filter((item) => item.orderKey === `catalog:${catalog.orderId}`)
        .map((item) => item.product.name),
    ).toEqual(["Caldo de carne", "Sanduíche de queijo"]);
    const walkIn = await f.t.query(api.production.board.list, {
      ...base,
      search: "Maria",
    });
    expect(walkIn.items.map((item) => item.product.name).sort()).toEqual([
      "Caldo de carne",
      "Sanduíche de queijo",
    ]);
  });
});
