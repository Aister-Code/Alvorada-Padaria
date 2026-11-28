import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import type { Doc } from "../_generated/dataModel";
import { api } from "../_generated/api";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import { cartItemRevision } from "./cartContracts";
import { readServiceJourney } from "../operations/serviceJourney";
import { manualContactQueueContext } from "../operations/orderCardHelpers";

const modules = {
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./catalog/alvoradaMigration.ts": () =>
    import("../catalog/alvoradaMigration"),
  "./venda/presencial.ts": () => import("./presencial"),
  "./venda/pedidos.ts": () => import("./pedidos"),
  "./venda/cart.ts": () => import("./cart"),
  "./venda/configuredItems.ts": () => import("./configuredItems"),
  "./operations/queueNotices.ts": () => import("../operations/queueNotices"),
  "./operations/dispatch.ts": () => import("../operations/dispatch"),
  "./dashboard/summary.ts": () => import("../dashboard/summary"),
  "./catalog/tracking.ts": () => import("../catalog/tracking"),
};
const credential = "4".repeat(64);
const scope = { credential, unit: "matriz" };
const paginationOpts = { numItems: 50, cursor: null };
type Overrides = Partial<Omit<Doc<"pedidos">, "_id" | "_creationTime">>;

async function fixture() {
  const t = convexTest(schema, modules);
  await t.mutation(api.catalog.alvoradaMigration.applyToDev, {
    target: "DEV",
    confirm: "APPLY_CATALOG_INSTANCE_ALVORADA_001_TO_DEV",
  });
  const actor = await t.run(async (ctx) => {
    const id = await ctx.db.insert("operators", {
      operatorId: "QA468",
      name: "Equipe de teste",
      role: "gerente",
      units: ["matriz", "filial-1"],
      active: true,
      pinHash: "fixture",
    });
    await ctx.db.insert("operatorSessions", {
      operatorRef: id,
      credentialHash: await sessionDigest(credential),
      baseRole: "gerente",
      units: ["matriz", "filial-1"],
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 86400000,
    });
    return id;
  });
  const product = await t.run(async (ctx) =>
    (await ctx.db.query("products").collect()).find(
      (p) => p.name === "Misto Quente",
    )!,
  );
  async function order(
    overrides: Overrides = {},
    quantity = 0,
    itemUnit?: string,
  ) {
    return t.run(async (ctx) => {
      const pedidoId = await ctx.db.insert("pedidos", {
        numero: "000025",
        unit: "matriz",
        canalOrigem: "balcao",
        modalidadeAtendimento: "consumo_local",
        status: "aberto",
        statusEntidade: "ativo",
        operadorAberturaId: actor,
        operadorAberturaNomeSnapshot: "Equipe de teste",
        clienteNomeSnapshot: "Aister",
        totalBruto: quantity * 9,
        totalLiquido: quantity * 9,
        dataAbertura: "2026-10-27T14:51:00.000Z",
        ...overrides,
      });
      if (quantity > 0)
        await ctx.db.insert("itensPedido", {
          pedidoId,
          unit: itemUnit ?? overrides.unit ?? "matriz",
          produtoId: product._id,
          nomeProdutoSnapshot: product.name,
          precoProdutoSnapshot: 9,
          categoriaProdutoSnapshot: "Lanches",
          quantidade: quantity,
          subtotal: quantity * 9,
          statusProducao: "aguardando",
          statusEntidade: "ativo",
          dataAdicionado: "2026-10-27T14:51:00.000Z",
        });
      await ctx.db.insert("eventosPedido", {
        pedidoId,
        unit: overrides.unit ?? "matriz",
        tipo: "pedido_criado",
        categoria: "operacional",
        operadorId: actor,
        operadorNomeSnapshot: "Equipe de teste",
        timestamp: "2026-10-27T14:51:00.000Z",
      });
      return pedidoId;
    });
  }
  const list = (
    view: "balcao" | "mesa" | "open" | "history",
    unit = "matriz",
  ) =>
    t.query(api.venda.presencial.list, {
      credential,
      unit,
      view,
      paginationOpts,
    });
  const summary = () => t.query(api.dashboard.summary.orders, scope);
  const notices = () =>
    t.query(api.operations.queueNotices.snapshot, {
      ...scope,
      context: "presencial",
      section: "balcao",
    });
  return { t, actor, product, order, list, summary, notices };
}

describe("DEC468 — rascunho derivado dos itens, com histórico intacto", () => {
  it.each(["consumo_local", "retirada", "mesa", "delivery"])(
    "exclui o vazio de %s dos contadores e conserva registro/eventos",
    async (modalidadeAtendimento) => {
      const f = await fixture();
      const pedidoId = await f.order({ modalidadeAtendimento });
      const before = await f.t.run(async (ctx) => ({
        order: await ctx.db.get(pedidoId),
        events: await ctx.db.query("eventosPedido").collect(),
      }));
      expect(
        await f.t.run((ctx) =>
          readServiceJourney(ctx, "matriz", { kind: "presencial", pedidoId }),
        ),
      ).toMatchObject({ stage: "draft" });
      expect((await f.list("open")).page).toEqual([]);
      expect((await f.list("balcao")).page).toEqual([]);
      expect((await f.summary()).presencial.aberto).toBe(0);
      expect((await f.summary()).catalog.recebido).toBe(0);
      expect(
        (await f.notices()).queues.find((q) => q.value === "open")?.count,
      ).toBe(0);
      expect(
        await f.t.query(api.venda.pedidos.listarPedidosAbertos, scope),
      ).toEqual([]);
      expect(
        await f.t.run((ctx) =>
          manualContactQueueContext(ctx, "matriz", {
            kind: "presencial",
            pedidoId,
          }),
        ),
      ).not.toHaveProperty("presencialQueue");
      if (modalidadeAtendimento !== "delivery") {
        expect((await f.list("history")).page).toMatchObject([
          { id: pedidoId, draft: true },
        ]);
        expect(
          await f.t.query(api.venda.presencial.detail, { ...scope, pedidoId }),
        ).toMatchObject({ draft: true, status: "aberto" });
      } else {
        const queue = await f.t.query(api.operations.dispatch.journey, {
          ...scope,
          mode: "atendimento",
          stage: "received",
          origin: "pdv",
          paginationOpts,
        });
        expect(queue.page).toEqual([]);
      }
      expect(
        await f.t.run(async (ctx) => ({
          order: await ctx.db.get(pedidoId),
          events: await ctx.db.query("eventosPedido").collect(),
        })),
      ).toEqual(before);
    },
  );

  it("retirar o último item real retira a fila; incluir novamente restaura sem novo pedido", async () => {
    const f = await fixture();
    const pedidoId = await f.order({}, 1);
    const row = (
      await f.t.run((ctx) =>
        ctx.db
          .query("itensPedido")
          .withIndex("by_pedido", (q) => q.eq("pedidoId", pedidoId))
          .collect(),
      )
    )[0];
    expect((await f.list("open")).page.map((p) => p.id)).toEqual([pedidoId]);
    await f.t.mutation(api.venda.cart.remove, {
      ...scope,
      pedidoId,
      itemId: row._id,
      expectedRevision: cartItemRevision(row),
      requestId: "1".repeat(64),
    });
    expect((await f.list("open")).page).toEqual([]);
    expect((await f.summary()).balcao.aberto).toBe(0);
    const history = await f.t.query(api.venda.presencial.events, {
      ...scope,
      pedidoId,
      paginationOpts,
    });
    expect(history.page.map((e) => e.tipo)).toContain("item_removido");
    expect((await f.list("history")).page).toMatchObject([
      { id: pedidoId, draft: true },
    ]);
    await f.t.mutation(api.venda.configuredItems.add, {
      ...scope,
      pedidoId,
      requestId: "2".repeat(64),
      expectedItems: [],
      items: [
        {
          itemKey: "misto",
          productKey: f.product.documentKey!,
          quantity: 1,
          optionKey: null,
          legacySizeIndex: null,
          complements: [],
          upgradeKey: null,
          note: "",
          expectedUnitCents: 900,
          pizza: null,
        },
      ],
    });
    expect((await f.list("open")).page).toMatchObject([
      { id: pedidoId, draft: false },
    ]);
    expect((await f.summary()).balcao.aberto).toBe(1);
    expect(
      await f.t.run((ctx) => ctx.db.query("pedidos").collect()),
    ).toHaveLength(1);
    expect(
      (
        await f.t.query(api.venda.presencial.events, {
          ...scope,
          pedidoId,
          paginationOpts,
        })
      ).page.length,
    ).toBeGreaterThan(history.page.length);
  });

  it("conta item gratuito, separa outra unidade e ignora item cancelado e total legado", async () => {
    const f = await fixture();
    const free = await f.order(
      { numero: "gratis", totalLiquido: 0, totalBruto: 0 },
      1,
    );
    const foreign = await f.order(
      { numero: "outra-unidade", totalLiquido: 99, unit: "filial-1" },
      1,
    );
    const cancelled = await f.order({ numero: "retirado" }, 1);
    await f.t.run(async (ctx) => {
      const items = await ctx.db.query("itensPedido").collect();
      for (const item of items) {
        if (item.pedidoId === free)
          await ctx.db.patch(item._id, {
            precoProdutoSnapshot: 0,
            subtotal: 0,
          });
        if (item.pedidoId === cancelled)
          await ctx.db.patch(item._id, { statusEntidade: "cancelado" });
      }
    });
    expect((await f.list("open")).page.map((p) => p.id)).toEqual([free]);
    expect((await f.list("history")).page.map((p) => p.id)).toEqual([cancelled]);
    expect((await f.list("open", "filial-1")).page.map((p) => p.id)).toEqual([foreign]);
    expect((await f.summary()).balcao.aberto).toBe(1);
  });

  it("não reclassifica pago/cancelado/enviado; pesquisa/páginas e unidade continuam consistentes", async () => {
    const f = await fixture();
    await f.order({ numero: "rascunho", status: "reaberto" });
    const valid = await f.order(
      {
        numero: "000024",
        clienteNomeSnapshot: "Cliente Ativo",
        dataAbertura: "2026-10-26T12:00:00Z",
      },
      1,
    );
    const paid = await f.order({ numero: "pago", status: "pago" });
    const cancelled = await f.order({
      numero: "cancelado",
      status: "cancelado",
    });
    const sent = await f.order({
      numero: "enviado",
      status: "enviado_producao",
    });
    await f.order({ numero: "filial", unit: "filial-1" }, 1);
    for (const pedidoId of [paid, cancelled, sent]) {
      expect(
        (
          await f.t.run((ctx) =>
            readServiceJourney(ctx, "matriz", { kind: "presencial", pedidoId }),
          )
        )?.stage,
      ).not.toBe("draft");
    }
    const page = await f.t.query(api.venda.presencial.list, {
      ...scope,
      view: "open",
      search: "ativo",
      paginationOpts: { numItems: 1, cursor: null },
    });
    expect(page.page.map((p) => p.id)).toEqual([valid]);
    expect(
      (await f.list("history")).page.filter((p) =>
        [paid, cancelled].includes(p.id),
      ),
    ).toHaveLength(2);
    expect((await f.list("open", "filial-1")).page).toHaveLength(1);
  });

  it("exporta dados reais das consultas isoladas para conferir o mobile", async () => {
    const f = await fixture();
    const draft = await f.order();
    const activeIds = [];
    for (const [index, quantity] of [1, 1, 2].entries())
      activeIds.push(
        await f.order(
          {
            numero: String(24 - index).padStart(6, "0"),
            clienteNomeSnapshot: "Consumidor final",
            dataAbertura: `2026-10-27T14:${50 - index}:00.000Z`,
          },
          quantity,
        ),
      );
    const history = await f.list("history");
    const data = {
      source:
        "Consultas reais em convex-test; dados locais; nenhuma operação de atendimento real",
      credential,
      lists: {
        balcao: await f.list("balcao"),
        open: await f.list("open"),
        history,
      },
      summary: await f.summary(),
      notices: await f.notices(),
      draft: await f.t.query(api.venda.presencial.detail, {
        ...scope,
        pedidoId: draft,
      }),
      events: await f.t.query(api.venda.presencial.events, {
        ...scope,
        pedidoId: draft,
        paginationOpts,
      }),
      detailsById: Object.fromEntries(
        await Promise.all(
          [draft, ...activeIds].map(async (pedidoId) => [
            pedidoId,
            await f.t.query(api.venda.presencial.detail, {
              ...scope,
              pedidoId,
            }),
          ]),
        ),
      ),
    };
    expect(data.lists.balcao.page).toHaveLength(3);
    expect(data.summary.balcao.aberto).toBe(3);
    expect(data.notices.queues.find((q) => q.value === "open")?.count).toBe(3);
    expect(history.page).toMatchObject([{ id: draft, draft: true }]);
    if (process.env.QA468_DATA_FILE)
      writeFileSync(
        process.env.QA468_DATA_FILE,
        JSON.stringify(data, null, 2) + "\n",
      );
  });

  it("rascunhos não consomem o limite de 50 pedidos válidos na consulta legada", async () => {
    const f = await fixture();
    const valid = await f.order({ numero: "000024" }, 1);
    for (let i = 0; i < 51; i++) await f.order({ numero: `draft-${i}` });
    const orders = await f.t.query(
      api.venda.pedidos.listarPedidosAbertos,
      scope,
    );
    expect(orders.map((o) => o._id)).toEqual([valid]);
    let cursor: string | null = null;
    const found: string[] = [];
    for (let i = 0; i < 60; i++) {
      const page: Awaited<ReturnType<typeof f.list>> = await f.t.query(
        api.venda.presencial.list,
        {
          ...scope,
          view: "open",
          paginationOpts: { numItems: 1, cursor },
        },
      );
      found.push(...page.page.map((p) => p.id));
      if (page.isDone) break;
      cursor = page.continueCursor;
    }
    expect(found).toEqual([valid]);
  });
});
