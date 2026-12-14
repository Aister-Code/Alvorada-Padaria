import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import { api } from "../_generated/api";
import schema from "../schema";
import { ensureRegistry } from "../clients/registry";
const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./auth/sessions.ts": () => import("../auth/sessions"),
  "./venda/pedidos.ts": () => import("./pedidos"),
  "./venda/mesas.ts": () => import("./mesas"),
  "./venda/presencialPreparation.ts": () => import("./presencialPreparation"),
};
const credential = "a".repeat(64),
  kitchenCredential = "b".repeat(64),
  scope = { credential, unit: "matriz" };
const kitchen = {
    credential: kitchenCredential,
    unit: "matriz",
    sector: "cozinha" as const,
  },
  separation = { ...scope, sector: "atendimento" as const };
let counter = 1000;
const requestId = () => (++counter).toString(16).padStart(64, "0");
const paginationOpts = { numItems: 20, cursor: null };
async function fixture() {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const actor = await ctx.db.insert("operators", {
      operatorId: "TEST-P254",
      name: "Atendente fictício",
      role: "gerente",
      units: ["matriz"],
      pinHash: "pin_4826",
      active: true,
    });
    const cook = await ctx.db.insert("operators", {
      operatorId: "TEST-K254",
      name: "Cozinheiro fictício",
      role: "producao",
      units: ["matriz"],
      pinHash: "pin_4826",
      active: true,
    });
    await ctx.db.insert("productionAssignments", {
      unit: "matriz",
      operatorRef: cook,
      stations: ["tradicionais", "artesanais", "pizzas", "montador"],
      version: 1,
      updatedBy: actor,
      updatedAt: Date.now(),
    });
    const registry = await ensureRegistry(ctx);
    const kitchenCategory = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "food",
      active: true,
      order: 1,
    });
    const separationCategory = await ctx.db.insert("categories", {
      name: "Padaria",
      slug: "padaria",
      icon: "food",
      active: true,
      order: 2,
    });
    const productId = await ctx.db.insert("products", {
      subcategory: "Tradicionais",
      name: "Lanche fictício",
      categoryId: kitchenCategory,
      active: true,
      featured: false,
      price: 12,
    });
    const breadId = await ctx.db.insert("products", {
      name: "Pão fictício",
      categoryId: separationCategory,
      active: true,
      featured: false,
      price: 3,
    });
    return {
      actor,
      cook,
      generalId: registry.generalId,
      kitchenCategory,
      separationCategory,
      productId,
      breadId,
    };
  });
  await t.mutation(api.auth.operators.loginOperator, {
    operatorId: "TEST-P254",
    pinHash: "pin_4826",
    credential,
  });
  await t.mutation(api.auth.operators.loginOperator, {
    operatorId: "TEST-K254",
    pinHash: "pin_4826",
    credential: kitchenCredential,
  });
  const order = await t.mutation(api.venda.pedidos.criarPedido, {
    credential: credential,
    unit: "matriz",
    canalOrigem: "balcao",
    modalidadeAtendimento: "consumo_local",
    operadorAberturaId: ids.actor,
    clienteNomeSnapshot: "private-customer",
    clienteCpfSnapshot: "private-cpf",
    clienteTelefoneSnapshot: "private-phone",
  });
  const add = (productId = ids.productId) =>
    t.mutation(api.venda.pedidos.adicionarItem, {
      credential: credential,
      unit: "matriz",
      pedidoId: order.pedidoId,
      operadorId: ids.actor,
      produtoId: productId,
      quantidade: 1,
    });
  const send = () =>
    t.mutation(api.venda.pedidos.confirmarPedido, {
      credential: credential,
      unit: "matriz",
      pedidoId: order.pedidoId,
      operadorId: ids.actor,
      credential,
    });
  return { t, ...ids, order, add, send };
}
describe("DEC-CATALOGO-254 — envio direto do presencial ao preparo", () => {
  it("DEC480 detalhe renova o resumo após o item deixar a fila do setor", async () => {
    const f = await fixture();
    await f.add();
    await f.send();
    const original = await f.t.query(api.venda.presencialPreparation.detail, {
      ...kitchen,
      pedidoId: f.order.pedidoId,
    });
    expect(original.summary?.cardSummary?.totalCents).toBe(1200);
    await f.t.run(async (ctx) => {
      const item = (
        await ctx.db
          .query("itensPedido")
          .withIndex("by_pedido", (q) => q.eq("pedidoId", f.order.pedidoId))
          .collect()
      )[0];
      await ctx.db.patch(item._id, {
        quantidade: 2,
        subtotal: 24,
        statusProducao: "pronto",
      });
      await ctx.db.patch(f.order.pedidoId, {
        totalBruto: 24,
        totalLiquido: 24,
        status: "pronto",
      });
    });
    expect(
      (
        await f.t.query(api.venda.presencialPreparation.queue, {
          ...kitchen,
          paginationOpts,
        })
      ).page,
    ).toEqual([]);
    const current = await f.t.query(api.venda.presencialPreparation.detail, {
      ...kitchen,
      pedidoId: f.order.pedidoId,
    });
    expect(current.summary).toMatchObject({
      pedidoId: f.order.pedidoId,
      quantity: 2,
      cardSummary: { totalCents: 2400, itemCount: 2 },
    });
    expect(current.items[0].state).toBe("pronto");
  });
  it("Balcão entra diretamente no preparo/separação sem aprovação e repetição não duplica envio", async () => {
    const f = await fixture();
    await f.add();
    await f.add(f.breadId);
    await f.send();
    const first = await f.t.run((ctx) =>
      ctx.db.query("eventosPedido").collect(),
    );
    await expect(f.send()).rejects.toThrow("change_authorization_required");
    expect(
      await f.t.run((ctx) => ctx.db.query("eventosPedido").collect()),
    ).toEqual(first);
    expect(
      (
        await f.t.query(api.venda.presencialPreparation.queue, {
          ...kitchen,
          paginationOpts,
        })
      ).page.map((row) => row.name),
    ).toEqual(["Lanche fictício"]);
    expect(
      (
        await f.t.query(api.venda.presencialPreparation.queue, {
          ...separation,
          paginationOpts,
        })
      ).page.map((row) => row.name),
    ).toEqual(["Pão fictício"]);
    expect((await f.t.run((ctx) => ctx.db.get(f.order.pedidoId)))?.status).toBe(
      "em_producao",
    );
    expect(
      await f.t.run((ctx) => ctx.db.query("catalogOrderRequests").collect()),
    ).toEqual([]);
    expect(
      await f.t.run((ctx) =>
        ctx.db.query("catalogOperationalOrders").collect(),
      ),
    ).toEqual([]);
  });
  it("rota ausente bloqueia todo envio, sem encaminhamento parcial", async () => {
    const f = await fixture();
    await f.add();
    const unknown = await f.t.run(async (ctx) => {
      const categoryId = await ctx.db.insert("categories", {
        name: "Pendente",
        slug: "pendente",
        icon: "food",
        active: true,
        order: 3,
      });
      return ctx.db.insert("products", {
        name: "Item pendente",
        categoryId,
        active: true,
        featured: false,
        price: 4,
      });
    });
    await f.add(unknown);
    await expect(f.send()).rejects.toThrow("mesas_route");
    expect(
      (
        await f.t.query(api.venda.presencialPreparation.queue, {
          ...kitchen,
          paginationOpts,
        })
      ).page,
    ).toEqual([]);
    expect((await f.t.run((ctx) => ctx.db.get(f.order.pedidoId)))?.status).toBe(
      "aberto",
    );
  });
  it("conclusão por setor exige versão, não repete e só deixa Pronto após todos os itens", async () => {
    const f = await fixture(),
      item = await f.add(),
      bread = await f.add(f.breadId);
    await f.send();
    const args = {
      ...kitchen,
      requestId: requestId(),
      itemId: item,
      expectedVersion: 1,
    };
    await f.t.mutation(api.venda.presencialPreparation.complete, args);
    await f.t.mutation(api.venda.presencialPreparation.complete, args);
    expect((await f.t.run((ctx) => ctx.db.get(f.order.pedidoId)))?.status).toBe(
      "em_producao",
    );
    await expect(
      f.t.mutation(api.venda.presencialPreparation.complete, {
        ...args,
        requestId: requestId(),
      }),
    ).rejects.toThrow("mesas_conflict");
    await expect(
      f.t.mutation(api.venda.presencialPreparation.complete, {
        ...kitchen,
        requestId: requestId(),
        itemId: bread,
        expectedVersion: 1,
      }),
    ).rejects.toThrow("client_unavailable");
    await f.t.mutation(api.venda.presencialPreparation.complete, {
      ...separation,
      requestId: requestId(),
      itemId: bread,
      expectedVersion: 1,
    });
    expect((await f.t.run((ctx) => ctx.db.get(f.order.pedidoId)))?.status).toBe(
      "pronto",
    );
    const events = await f.t.run((ctx) =>
      ctx.db.query("eventosPedido").collect(),
    );
    expect(
      events.filter((row) => row.tipo === "item_preparo_concluido"),
    ).toHaveLength(1);
    expect(
      events.find((row) => row.tipo === "item_preparo_concluido")
        ?.operadorNomeSnapshot,
    ).toBe("Cozinheiro fictício");
    expect(await f.t.run((ctx) => ctx.db.query("vendas").collect())).toEqual(
      [],
    );
  });
  it("rodada nova não recoloca itens prontos na fila nem sobrescreve autoria", async () => {
    const f = await fixture();
    await f.t.mutation(api.venda.mesas.saveSettings, {
      ...scope,
      requestId: requestId(),
      expectedVersion: 0,
      activeKeys: ["salao:01"],
      groups: [],
    });
    const opened = await f.t.mutation(api.venda.mesas.openComanda, {
      ...scope,
      requestId: requestId(),
      expectedVersion: 1,
      tableKey: "salao:01",
      clientId: f.generalId,
    });
    const id = opened.comandaId!,
      detail = () =>
        f.t.query(api.venda.mesas.detail, { ...scope, comandaId: id });
    async function round() {
      await f.t.mutation(api.venda.mesas.addItem, {
        ...scope,
        requestId: requestId(),
        comandaId: id,
        expectedVersion: (await detail()).version,
        productId: f.productId,
      });
      await f.t.mutation(api.venda.mesas.registerRound, {
        ...scope,
        requestId: requestId(),
        comandaId: id,
        expectedVersion: (await detail()).version,
      });
    }
    await round();
    const first = (await detail()).items[0];
    const owned = await detail();
    await expect(
      f.t.mutation(api.venda.pedidos.cancelarPedido, {
        credential: credential,
        unit: "matriz",
        pedidoId: owned.pedidoId,
        operadorId: f.actor,
        motivoCancelamento: "unsafe legacy",
      }),
    ).rejects.toThrow("mesas_registered");
    await expect(
      f.t.mutation(api.venda.pedidos.atualizarQuantidadeItem, {
        credential: credential,
        unit: "matriz",
        itemId: first.id,
        operadorId: f.actor,
        novaQuantidade: 9,
      }),
    ).rejects.toThrow("mesas_registered");
    await expect(
      f.t.mutation(api.venda.pedidos.avancarStatus, {
        credential: credential,
        unit: "matriz",
        pedidoId: owned.pedidoId,
        operadorId: f.actor,
      }),
    ).rejects.toThrow("mesas_registered");
    await f.t.mutation(api.venda.presencialPreparation.complete, {
      ...kitchen,
      requestId: requestId(),
      itemId: first.id,
      expectedVersion: 1,
    });
    const snapshot = await f.t.run((ctx) => ctx.db.get(first.id));
    await round();
    expect(await f.t.run((ctx) => ctx.db.get(first.id))).toEqual(snapshot);
    const queue = (
      await f.t.query(api.venda.presencialPreparation.queue, {
        ...kitchen,
        paginationOpts,
      })
    ).page;
    expect(queue).toHaveLength(1);
    expect(queue[0].id).not.toBe(first.id);
  });
  it("rascunho não aparece na produção e impede concluir todo consumo antes do seu envio", async () => {
    const f = await fixture();
    await f.t.mutation(api.venda.mesas.saveSettings, {
      ...scope,
      requestId: requestId(),
      expectedVersion: 0,
      activeKeys: ["salao:01"],
      groups: [],
    });
    const id = (
      await f.t.mutation(api.venda.mesas.openComanda, {
        ...scope,
        requestId: requestId(),
        expectedVersion: 1,
        tableKey: "salao:01",
        clientId: f.generalId,
      })
    ).comandaId!;
    const args = { ...scope, comandaId: id, productId: f.productId };
    await f.t.mutation(api.venda.mesas.addItem, {
      ...args,
      requestId: requestId(),
      expectedVersion: 1,
    });
    const detail = await f.t.query(api.venda.mesas.detail, {
      ...scope,
      comandaId: id,
    });
    expect(
      (
        await f.t.query(api.venda.presencialPreparation.queue, {
          ...kitchen,
          paginationOpts,
        })
      ).page,
    ).toEqual([]);
    await f.t.mutation(api.venda.mesas.registerRound, {
      ...scope,
      requestId: requestId(),
      comandaId: id,
      expectedVersion: 2,
    });
    await f.t.mutation(api.venda.mesas.addItem, {
      ...args,
      requestId: requestId(),
      expectedVersion: 3,
    });
    await f.t.mutation(api.venda.presencialPreparation.complete, {
      ...kitchen,
      requestId: requestId(),
      itemId: detail.items[0].id,
      expectedVersion: 1,
    });
    expect((await f.t.run((ctx) => ctx.db.get(detail.pedidoId)))?.status).toBe(
      "em_producao",
    );
  });
  it("Produção recebe apenas receita/escolhas, sem cliente ou valores", async () => {
    const f = await fixture();
    await f.add();
    await f.send();
    const dto = await f.t.query(api.venda.presencialPreparation.detail, {
        ...kitchen,
        pedidoId: f.order.pedidoId,
      }),
      text = JSON.stringify({ ...dto, summary: undefined });
    for (const privateField of [
      "private-customer",
      "private-cpf",
      "private-phone",
      "preco",
      "price",
      "total",
      "credential",
    ])
      expect(text).not.toContain(privateField);
  });
  it.each(["atendente", "caixa", "entregador"])(
    "%s não conclui cozinha",
    async (role) => {
      const f = await fixture();
      await f.add();
      await f.send();
      await f.t.run((ctx) => ctx.db.patch(f.cook, { role }));
      await expect(
        f.t.query(api.venda.presencialPreparation.queue, {
          ...kitchen,
          paginationOpts,
        }),
      ).rejects.toThrow("client_unauthenticated");
    },
  );
  it("outra unidade/credencial/setor não pode consultar e cozinheiro não separa", async () => {
    const f = await fixture();
    await f.add();
    await f.send();
    await expect(
      f.t.query(api.venda.presencialPreparation.queue, {
        ...kitchen,
        unit: "filial-1",
        paginationOpts,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(api.venda.presencialPreparation.queue, {
        ...kitchen,
        credential: "f".repeat(64),
        paginationOpts,
      }),
    ).rejects.toThrow("client_unauthenticated");
    await expect(
      f.t.query(api.venda.presencialPreparation.queue, {
        ...kitchen,
        sector: "atendimento",
        paginationOpts,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.mutation(api.venda.pedidos.confirmarPedido, {
        credential: credential,
        unit: "matriz",
        pedidoId: f.order.pedidoId,
        operadorId: f.cook,
        credential,
      }),
    ).rejects.toThrow("client_forbidden");
  });
});
