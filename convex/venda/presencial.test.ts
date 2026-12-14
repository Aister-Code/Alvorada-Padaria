import { afterEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import type { FunctionReturnType } from "convex/server";
import type { Doc, TableNames } from "../_generated/dataModel";
import { api } from "../_generated/api";
import schema from "../schema";

const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./auth/sessions.ts": () => import("../auth/sessions"),
  "./venda/presencial.ts": () => import("./presencial"),
};
const credential = "a".repeat(64);
const scope = { credential, unit: "matriz" };
const paginationOpts = { numItems: 50, cursor: null };
type OrderInput = Partial<Omit<Doc<"pedidos">, "_id" | "_creationTime">>;
async function fixture(role = "gerente", units = ["matriz"]) {
  const t = convexTest(schema, modules);
  const operatorId = await t.run((ctx) =>
    ctx.db.insert("operators", {
      operatorId: "TEST-253",
      name: "Colaborador fictício",
      role,
      units,
      pinHash: "pin_4826",
      active: true,
    }),
  );
  await t.mutation(api.auth.operators.loginOperator, {
    operatorId: "TEST-253",
    pinHash: "pin_4826",
    credential,
  });
  async function order(overrides: OrderInput = {}, withItem = true) {
    return t.run(async (ctx) => {
      const pedidoId = await ctx.db.insert("pedidos", {
        numero: "0002",
        unit: "matriz",
        canalOrigem: "balcao",
        modalidadeAtendimento: "consumo_local",
        status: "aberto",
        statusEntidade: "ativo",
        operadorAberturaId: operatorId,
        operadorAberturaNomeSnapshot: "Colaborador fictício",
        clienteNomeSnapshot: "Cliente fictício",
        clienteCpfSnapshot: "private-cpf",
        clienteTelefoneSnapshot: "private-phone",
        totalBruto: 18,
        totalLiquido: 18,
        dataAbertura: "2026-10-05T12:00:00.000Z",
        ...overrides,
      });
      if (withItem) {
        const categoryId = await ctx.db.insert("categories", {
          name: "Lanches",
          slug: `fixture-${pedidoId}`,
          icon: "food",
          active: true,
          order: 1,
        });
        const produtoId = await ctx.db.insert("products", {
          categoryId,
          name: "Misto",
          description: "Lanche de teste",
          active: true,
          featured: false,
        });
        await ctx.db.insert("itensPedido", {
          pedidoId,
          unit: overrides.unit ?? "matriz",
          produtoId,
          nomeProdutoSnapshot: "Misto",
          precoProdutoSnapshot: 18,
          categoriaProdutoSnapshot: "Lanches",
          quantidade: 1,
          subtotal: 18,
          statusEntidade: "ativo",
          statusProducao: "aguardando",
          dataAdicionado: "2026-10-05T12:00:00.000Z",
        });
      }
      return pedidoId;
    });
  }
  return { t, operatorId, order };
}
async function rows(t: ReturnType<typeof convexTest>) {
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

it("DEC510 retorna os eventos recentes primeiro e pagina os antigos sem escrever", async () => {
  const f = await fixture(),
    pedidoId = await f.order();
  const now = Date.now();
  vi.useFakeTimers();
  for (let index = 1; index <= 25; index++) {
    vi.setSystemTime(now + index * 1000);
    await f.t.run((ctx) =>
      ctx.db.insert("eventosPedido", {
        pedidoId,
        unit: "matriz",
        tipo: "item_adicionado",
        categoria: "operacional",
        operadorId: f.operatorId,
        operadorNomeSnapshot: "Ruth",
        timestamp: new Date().toISOString(),
      }),
    );
  }
  const before = await rows(f.t);
  const first = await f.t.query(api.venda.presencial.events, {
    ...scope,
    pedidoId,
    paginationOpts: { numItems: 20, cursor: null },
  });
  const older = await f.t.query(api.venda.presencial.events, {
    ...scope,
    pedidoId,
    paginationOpts: { numItems: 20, cursor: first.continueCursor },
  });
  const all = [...first.page, ...older.page];
  expect(all).toHaveLength(25);
  expect(new Set(all.map((row) => row.id)).size).toBe(25);
  expect(all.map((row) => row.horario)).toEqual(
    all
      .map((row) => row.horario)
      .sort()
      .reverse(),
  );
  expect(first.page[0].horario).toBe(new Date(now + 25000).toISOString());
  expect(await rows(f.t)).toEqual(before);
});

it("DEC480 mantém resumo atual fora da fila, sem gravar ou alterar contadores", async () => {
  const f = await fixture();
  const pedidoId = await f.order();
  expect(
    (
      await f.t.query(api.venda.presencial.selectedSummary, {
        ...scope,
        pedidoId,
      })
    ).total,
  ).toBe(18);
  await f.t.run(async (ctx) => {
    await ctx.db.patch(pedidoId, {
      status: "em_producao",
      totalBruto: 36,
      totalLiquido: 36,
    });
    const item = (
      await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", pedidoId))
        .collect()
    )[0];
    await ctx.db.patch(item._id, {
      quantidade: 2,
      subtotal: 36,
      statusProducao: "em_producao",
      presencialSentAt: Date.now(),
    });
  });
  const before = await rows(f.t);
  const current = await f.t.query(api.venda.presencial.selectedSummary, {
    ...scope,
    pedidoId,
  });
  expect(current).toMatchObject({
    id: pedidoId,
    total: 36,
    status: "em_producao",
    cardSummary: { totalCents: 3600, itemCount: 2 },
  });
  const open = await f.t.query(api.venda.presencial.list, {
    ...scope,
    view: "open",
    paginationOpts,
  });
  expect(open.page.some((row) => row.id === pedidoId)).toBe(false);
  expect(await rows(f.t)).toEqual(before);
});

it("DEC480 leitura retida conserva autenticação, unidade e papel do Balcão", async () => {
  const f = await fixture("producao");
  const pedidoId = await f.order();
  await expect(
    f.t.query(api.venda.presencial.selectedSummary, { ...scope, pedidoId }),
  ).rejects.toThrow("client_forbidden");
  const manager = await fixture();
  const foreign = await manager.order({ unit: "filial" });
  await expect(
    manager.t.query(api.venda.presencial.selectedSummary, {
      ...scope,
      pedidoId: foreign,
    }),
  ).rejects.toThrow("client_unavailable");
  await expect(
    manager.t.query(api.venda.presencial.selectedSummary, {
      ...scope,
      credential: "0".repeat(64),
      pedidoId: foreign,
    }),
  ).rejects.toThrow("client_unauthenticated");
});

it("DEC444 resume preparo e alterações sem expor itens de outra conta ou unidade", async () => {
  const f = await fixture();
  const pedidoId = await f.order(),
    otherOrder = await f.order();
  const itemIds = await f.t.run(async (ctx) => {
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches-444",
      icon: "food",
      active: true,
      order: 1,
    });
    const produtoId = await ctx.db.insert("products", {
      categoryId,
      name: "X-salada",
      description: "Lanche",
      active: true,
      featured: false,
    });
    const base = {
      pedidoId,
      unit: "matriz",
      produtoId,
      nomeProdutoSnapshot: "X-salada",
      precoProdutoSnapshot: 15,
      categoriaProdutoSnapshot: "Lanches",
      quantidade: 1,
      subtotal: 15,
      statusProducao: "em_producao",
      statusEntidade: "ativo",
      dataAdicionado: "2026-10-23T12:00:00.000Z",
    };
    return [
      await ctx.db.insert("itensPedido", base),
      await ctx.db.insert("itensPedido", {
        ...base,
        pedidoId: otherOrder,
        nomeProdutoSnapshot: "Outra conta",
      }),
      await ctx.db.insert("itensPedido", {
        ...base,
        unit: "filial-1",
        nomeProdutoSnapshot: "Outra unidade",
      }),
    ];
  });
  await f.t.run(async (ctx) => {
    const base = {
      pedidoId,
      unit: "matriz",
      tipo: "item_preparo_iniciado",
      categoria: "operacional",
      operadorId: f.operatorId,
      operadorNomeSnapshot: "Bruno",
      timestamp: "2026-10-23T12:05:00.000Z",
    };
    for (const itemId of itemIds)
      await ctx.db.insert("eventosPedido", {
        ...base,
        payload: JSON.stringify({ itemId }),
      });
    await ctx.db.insert("eventosPedido", {
      ...base,
      tipo: "pedido_alterado",
      payload: JSON.stringify({
        summary: "Coca → Fanta · Leite: 1 → 2",
        screen: "Mesas · Pedido",
        previousTotalCents: 2800,
        totalCents: 3100,
      }),
    });
    await ctx.db.insert("eventosPedido", {
      ...base,
      payload: "invalid legacy payload",
    });
  });
  const before = await rows(f.t);
  const result = await f.t.query(api.venda.presencial.events, {
    ...scope,
    pedidoId,
    paginationOpts,
  });
  expect(result.page[4]).toMatchObject({
    resumo: "Iniciou preparo · 01 un. X-salada",
    tela: "Preparo",
    colaborador: "Bruno",
    horario: "2026-10-23T12:05:00.000Z",
  });
  expect(result.page[3].resumo).toBeNull();
  expect(result.page[2].resumo).toBeNull();
  expect(result.page[1]).toMatchObject({
    resumo: "Coca → Fanta · Leite: 1 → 2",
    tela: "Mesas · Pedido",
    valorAntes: 2800,
    valorDepois: 3100,
  });
  expect(result.page[0].resumo).toBeNull();
  expect(JSON.stringify(result.page)).not.toMatch(
    /Outra conta|Outra unidade|payload|operadorId/,
  );
  expect(await rows(f.t)).toEqual(before);
});

describe("DEC-335: pesquisa presencial antes da paginação", () => {
  it("atravessa páginas sem correspondência e não retorna outra unidade", async () => {
    const f = await fixture();
    const target = await f.order({
      numero: "335123",
      clienteNomeSnapshot: "Márcia Souza",
      clienteTelefoneSnapshot: "69999991000",
      dataAbertura: "2026-10-01T12:00:00Z",
    });
    for (let i = 0; i < 25; i++)
      await f.order({
        numero: `33520${i}`,
        clienteNomeSnapshot: "Outro cliente",
        dataAbertura: `2026-10-${String(i + 2).padStart(2, "0")}T12:00:00Z`,
      });
    await f.order({
      numero: "335999",
      unit: "filial-1",
      clienteNomeSnapshot: "Márcia Souza",
      clienteTelefoneSnapshot: "69999991000",
    });
    const before = await rows(f.t);
    const query = (search: string) =>
      f.t.query(api.venda.presencial.list, {
        ...scope,
        view: "balcao",
        search,
        paginationOpts: { numItems: 1, cursor: null },
      });
    expect((await query("marcia")).page.map((row) => row.id)).toEqual([target]);
    expect(
      (await query("+55 (69) 99999-1000")).page.map((row) => row.id),
    ).toEqual([target]);
    expect((await query("#335123")).page.map((row) => row.id)).toEqual([
      target,
    ]);
    expect(await rows(f.t)).toEqual(before);
  });
});

describe("DEC-CATALOGO-253: consulta presencial autenticada, sem alterar a operação", () => {
  it("separa balcão, mesas e histórico e não reclassifica retirada remota", async () => {
    const { t, order } = await fixture();
    const counter = await order();
    const pickup = await order({ modalidadeAtendimento: "retirada" });
    const table = await order({
      canalOrigem: "garcom",
      modalidadeAtendimento: "mesa",
      mesaNumeroSnapshot: 4,
    });
    const paid = await order({ status: "pago" });
    const canceled = await order({
      status: "cancelado",
      modalidadeAtendimento: "mesa",
    });
    await order({ canalOrigem: "whatsapp", modalidadeAtendimento: "retirada" });
    await order({ canalOrigem: "balcao", modalidadeAtendimento: "delivery" });
    await order({ unit: "filial-1" });
    const query = (view: "balcao" | "mesa" | "history") =>
      t.query(api.venda.presencial.list, { ...scope, view, paginationOpts });
    expect(
      (await query("balcao")).page.map((value) => value.id).sort(),
    ).toEqual([counter, pickup].sort());
    const mesas = (await query("mesa")).page;
    expect(mesas.map((value) => value.id)).toEqual([table]);
    expect(mesas[0].mesaNumero).toBe(4);
    expect(
      (await query("history")).page.map((value) => value.id).sort(),
    ).toEqual([paid, canceled].sort());
  });
  it.each(["gerente", "atendente", "caixa"])(
    "%s consulta apenas sua unidade",
    async (role) => {
      const { t, order } = await fixture(role, ["filial-1"]);
      await order();
      const local = await order({ unit: "filial-1" });
      const data = await t.query(api.venda.presencial.list, {
        credential,
        unit: "filial-1",
        view: "balcao",
        paginationOpts,
      });
      expect(data.page.map((value) => value.id)).toEqual([local]);
      await expect(
        t.query(api.venda.presencial.list, {
          ...scope,
          view: "balcao",
          paginationOpts,
        }),
      ).rejects.toThrow("client_forbidden");
    },
  );
  it("wildcard permite uma unidade concreta, mas nunca consulta global", async () => {
    const { t, order } = await fixture("gerente", ["*"]);
    await order({ unit: "filial-1" });
    expect(
      (
        await t.query(api.venda.presencial.list, {
          credential,
          unit: "filial-1",
          view: "balcao",
          paginationOpts,
        })
      ).page,
    ).toHaveLength(1);
    for (const unit of ["*", ""])
      await expect(
        t.query(api.venda.presencial.list, {
          credential,
          unit,
          view: "balcao",
          paginationOpts,
        }),
      ).rejects.toThrow("client_forbidden");
  });
  it.each(["producao", "entregador", "administrador"])(
    "nega o perfil %s",
    async (role) => {
      const { t } = await fixture(role);
      await expect(
        t.query(api.venda.presencial.list, {
          ...scope,
          view: "balcao",
          paginationOpts,
        }),
      ).rejects.toThrow("client_forbidden");
    },
  );
  it("nega credencial fabricada e sessão revogada no detalhe e na linha do tempo", async () => {
    const { t, order } = await fixture();
    const pedidoId = await order();
    await expect(
      t.query(api.venda.presencial.list, {
        ...scope,
        credential: "b".repeat(64),
        view: "balcao",
        paginationOpts,
      }),
    ).rejects.toThrow("client_unauthenticated");
    await t.mutation(api.auth.sessions.revoke, { credential });
    await expect(
      t.query(api.venda.presencial.detail, { ...scope, pedidoId }),
    ).rejects.toThrow("client_unauthenticated");
    await expect(
      t.query(api.venda.presencial.events, {
        ...scope,
        pedidoId,
        paginationOpts,
      }),
    ).rejects.toThrow("client_unauthenticated");
  });
  it.each(["expiry", "disabled", "role", "units"])(
    "revalida a sessão quando muda %s",
    async (change) => {
      const { t, operatorId } = await fixture();
      await t.run(async (ctx) => {
        if (change === "expiry") {
          const session = (await ctx.db.query("operatorSessions").collect())[0];
          await ctx.db.patch(session._id, { expiresAt: Date.now() - 1 });
        } else
          await ctx.db.patch(
            operatorId,
            change === "disabled"
              ? { active: false }
              : change === "role"
                ? { role: "producao" }
                : { units: ["filial-1"] },
          );
      });
      await expect(
        t.query(api.venda.presencial.list, {
          ...scope,
          view: "balcao",
          paginationOpts,
        }),
      ).rejects.toThrow("client_unauthenticated");
    },
  );
  it("detail e events recusam pedido remoto ou de outra unidade mesmo com ID conhecido", async () => {
    const { t, order } = await fixture();
    for (const pedidoId of [
      await order({ unit: "filial-1" }),
      await order({ canalOrigem: "whatsapp" }),
    ]) {
      await expect(
        t.query(api.venda.presencial.detail, { ...scope, pedidoId }),
      ).rejects.toThrow("client_unavailable");
      await expect(
        t.query(api.venda.presencial.events, {
          ...scope,
          pedidoId,
          paginationOpts,
        }),
      ).rejects.toThrow("client_unavailable");
    }
  });
  it("preserva valores, snapshots e todas as tabelas, sem expor campos privados", async () => {
    const { t, order, operatorId } = await fixture();
    const pedidoId = await order(
      {
        totalLiquido: 17.5,
        observacoes: "Consumir no local",
        formaPagamento: "dinheiro",
      },
      false,
    );
    await t.run(async (ctx) => {
      const categoryId = await ctx.db.insert("categories", {
        name: "Lanches",
        slug: "lanches",
        icon: "food",
        active: true,
        order: 1,
      });
      const produtoId = await ctx.db.insert("products", {
        categoryId,
        name: "Misto",
        description: "Pão e queijo",
        active: true,
        featured: false,
      });
      const data = {
        pedidoId,
        unit: "matriz",
        produtoId,
        nomeProdutoSnapshot: "Misto original",
        precoProdutoSnapshot: 9,
        categoriaProdutoSnapshot: "Lanches",
        quantidade: 2,
        subtotal: 18,
        statusProducao: "pronto",
        statusEntidade: "ativo",
        dataAdicionado: "2026-10-05T12:01:00.000Z",
        observacaoItem: "Bem tostado",
      };
      await ctx.db.insert("itensPedido", data);
      await ctx.db.insert("itensPedido", {
        ...data,
        nomeProdutoSnapshot: "Item inconsistente de outra unidade",
        unit: "filial-1",
      });
      await ctx.db.insert("eventosPedido", {
        pedidoId,
        unit: "matriz",
        tipo: "pedido_criado",
        categoria: "pedido",
        operadorId: operatorId,
        operadorNomeSnapshot: "Colaborador fictício",
        payload: "private-payload",
        timestamp: "2026-10-05T12:00:00.000Z",
      });
      await ctx.db.insert("eventosPedido", {
        pedidoId,
        unit: "filial-1",
        tipo: "evento_inconsistente",
        categoria: "pedido",
        operadorId: operatorId,
        operadorNomeSnapshot: "Outro colaborador",
        timestamp: "2026-10-05T12:00:00.000Z",
      });
    });
    await expect(
      t.query(api.venda.presencial.list, { ...scope, view: "balcao", paginationOpts }),
    ).rejects.toThrow("client_forbidden");
    await t.run(async (ctx) => {
      const items = await ctx.db.query("itensPedido")
        .withIndex("by_pedido", q => q.eq("pedidoId", pedidoId)).collect();
      const inconsistent = items.find(item => item.unit === "filial-1");
      expect(inconsistent).toBeDefined();
      await ctx.db.delete(inconsistent!._id);
    });
    const before = await rows(t);
    const list = await t.query(api.venda.presencial.list, {
      ...scope,
      view: "balcao",
      paginationOpts,
    });
    const detail = await t.query(api.venda.presencial.detail, {
      ...scope,
      pedidoId,
    });
    const events = await t.query(api.venda.presencial.events, {
      ...scope,
      pedidoId,
      paginationOpts,
    });
    expect(detail.total).toBe(17.5);
    expect(detail.itens).toHaveLength(1);
    expect(detail.itens[0]).toMatchObject({
      nome: "Misto original",
      quantidade: 2,
      subtotal: 18,
      observacao: "Bem tostado",
      status: "pronto",
    });
    expect(events.page).toHaveLength(1);
    expect(events.page[0]).toMatchObject({
      tipo: "pedido_criado",
      colaborador: "Colaborador fictício",
      horario: "2026-10-05T12:00:00.000Z",
    });
    // DEC-337 explicitly authorizes the customer phone on the operational card.
    expect(list.page[0].cardSummary?.phone).toBe("private-phone");
    const listWithoutAuthorizedPhone = {
      ...list,
      page: list.page.map((row) => ({
        ...row,
        cardSummary: row.cardSummary
          ? { ...row.cardSummary, phone: undefined }
          : undefined,
      })),
    };
    expect(
      JSON.stringify({ list: listWithoutAuthorizedPhone, detail, events }),
    ).not.toMatch(
      /private-|pinHash|operadorId|clienteCpf|clienteTelefone|payload|Item inconsistente/,
    );
    expect(await rows(t)).toEqual(before);
  });
  it("mantém o cursor nativo em páginas intermediárias sem resultados elegíveis", async () => {
    const { t, order } = await fixture();
    const counter = await order({ dataAbertura: "2026-10-05T11:00:00.000Z" });
    await order({
      canalOrigem: "whatsapp",
      dataAbertura: "2026-10-05T12:00:00.000Z",
    });
    const first = await t.query(api.venda.presencial.list, {
      ...scope,
      view: "balcao",
      paginationOpts: { numItems: 1, cursor: null },
    });
    expect(first.page).toEqual([]);
    expect(first.isDone).toBe(false);
    const second = await t.query(api.venda.presencial.list, {
      ...scope,
      view: "balcao",
      paginationOpts: { numItems: 1, cursor: first.continueCursor },
    });
    expect(second.page.map((value) => value.id)).toEqual([counter]);
  });
});

describe("DEC-CATALOGO-263: listas presenciais dos resumos", () => {
  it.each(["open", "preparing", "ready"] as const)(
    "DEC-CATALOGO-267: %s separa balcão/mesa, inclui comandas e preserva páginas e dados",
    async (view) => {
      const { t, order } = await fixture();
      const status =
        view === "open"
          ? "aberto"
          : view === "ready"
            ? "pronto"
            : "em_producao";
      const counter = await order({
        status,
        modalidadeAtendimento: "retirada",
      });
      const table = await order({
        status,
        modalidadeAtendimento: "mesa",
        canalOrigem: "garcom",
      });
      await t.run(async (ctx) => {
        const comandaId = await ctx.db.insert("presencialComandas", {
          unit: "matriz",
          tableKey: "salao:01",
          pedidoId: table,
          state: "aberta",
          currentRound: 1,
          version: 1,
        });
        await ctx.db.patch(table, { presencialComandaId: comandaId });
      });
      await order({
        status,
        canalOrigem: "whatsapp",
        modalidadeAtendimento: "retirada",
      });
      await order({ status, unit: "filial-1" });
      await order({ status, statusEntidade: "cancelado" });
      await order({ status: "pago", modalidadeAtendimento: "mesa" });
      const before = await rows(t);
      for (const [section, expected] of [
        ["balcao", counter],
        ["mesa", table],
      ] as const) {
        let cursor: string | null = null;
        const found: string[] = [];
        for (let pageNumber = 0; pageNumber < 20; pageNumber++) {
          const page: FunctionReturnType<typeof api.venda.presencial.list> =
            await t.query(api.venda.presencial.list, {
              ...scope,
              view,
              section,
              paginationOpts: { numItems: 1, cursor },
            });
          found.push(...page.page.map((row) => row.id));
          if (page.isDone) break;
          cursor = page.continueCursor;
        }
        expect(found).toEqual([expected]);
      }
      const combined = await t.query(api.venda.presencial.list, {
        ...scope,
        view,
        paginationOpts,
      });
      expect(combined.page.map((row) => row.id).sort()).toEqual(
        [counter, table].sort(),
      );
      expect(await rows(t)).toEqual(before);
    },
  );
  it("inclui balcão e mesas na situação exata, sem misturar origens ou gravar", async () => {
    const { t, order } = await fixture();
    const open1 = await order(),
      open2 = await order({
        canalOrigem: "garcom",
        modalidadeAtendimento: "mesa",
        mesaNumeroSnapshot: 5,
      });
    const preparing = await order({ status: "em_producao" }),
      ready = await order({
        status: "pronto",
        canalOrigem: "garcom",
        modalidadeAtendimento: "mesa",
      });
    await order({ status: "pronto", canalOrigem: "whatsapp" });
    await order({ status: "pronto", unit: "filial-1" });
    await order({ status: "aberto", statusEntidade: "cancelado" });
    const before = await rows(t);
    for (const [view, expected] of [
      ["open", [open1, open2]],
      ["preparing", [preparing]],
      ["ready", [ready]],
    ] as const) {
      let cursor: string | null = null;
      const found: string[] = [];
      for (let pageNumber = 0; pageNumber < 20; pageNumber++) {
        const page: FunctionReturnType<typeof api.venda.presencial.list> =
          await t.query(api.venda.presencial.list, {
            ...scope,
            view,
            paginationOpts: { numItems: 1, cursor },
          });
        found.push(...page.page.map((value) => value.id));
        if (page.isDone) break;
        cursor = page.continueCursor;
      }
      expect(found.sort()).toEqual([...expected].sort());
    }
    expect(await rows(t)).toEqual(before);
  });
});
