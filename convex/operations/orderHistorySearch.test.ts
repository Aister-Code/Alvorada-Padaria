import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import { activityDateMatches } from "./orderHistorySearch";
import {
  mergeHistoryStreams,
  type HistorySearchRow,
  type HistorySource,
} from "./historySearchContracts";
type Functions = ApiFromModules<{
  history: typeof import("./orderHistorySearch");
}>["history"];
const search = makeFunctionReference<
  "query",
  Functions["search"]["_args"],
  Functions["search"]["_returnType"]
>("operations/orderHistorySearch:search");
const resolve = makeFunctionReference<
  "query",
  Functions["resolve"]["_args"],
  Functions["resolve"]["_returnType"]
>("operations/orderHistorySearch:resolve");
const modules = {
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./operations/orderHistorySearch.ts": () => import("./orderHistorySearch"),
};
const credential = "a".repeat(64),
  scope = { credential, unit: "matriz" },
  at = Date.UTC(2026, 9, 30, 19);
async function fixture(role = "atendente") {
  const t = convexTest(schema, modules);
  const seed = await t.run(async (ctx) => {
    const actor = await ctx.db.insert("operators", {
      operatorId: "QA511",
      name: "Operador",
      role,
      units: ["matriz"],
      active: true,
      pinHash: "fixture",
    });
    await ctx.db.insert("operatorSessions", {
      operatorRef: actor,
      credentialHash: await sessionDigest(credential),
      baseRole: role,
      units: ["matriz"],
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 60000,
    });
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "food",
      active: true,
      order: 1,
    });
    const product = await ctx.db.insert("products", {
      categoryId,
      name: "Misto Quente",
      description: "Pão e queijo",
      active: true,
      featured: false,
    });
    const pedidoId = await ctx.db.insert("pedidos", {
      unit: "matriz",
      numero: "000022",
      canalOrigem: "balcao",
      modalidadeAtendimento: "consumo_local",
      status: "aberto",
      statusEntidade: "ativo",
      operadorAberturaId: actor,
      operadorAberturaNomeSnapshot: "Operador",
      clienteNomeSnapshot: "Aister",
      clienteTelefoneSnapshot: "69999991000",
      totalBruto: 18,
      totalLiquido: 18,
      dataAbertura: "2026-10-20T12:00:00.000Z",
    });
    await ctx.db.insert("itensPedido", {
      pedidoId,
      unit: "matriz",
      produtoId: product,
      nomeProdutoSnapshot: "Misto Quente",
      categoriaProdutoSnapshot: "Lanches",
      precoProdutoSnapshot: 9,
      quantidade: 2,
      subtotal: 18,
      statusProducao: "aguardando",
      statusEntidade: "ativo",
      dataAdicionado: "2026-10-20T12:00:00.000Z",
    });
    for (let i = 0; i < 3; i++)
      await ctx.db.insert("orderFinancialEvents", {
        unit: "matriz",
        orderKey: `pdv:${pedidoId}`,
        actor: { operatorId: actor, name: "Operador", role },
        at: at + i,
        action: i ? "receive_supplement" : "receive",
        version: i + 1,
        before: "{}",
        after: "{}",
      });
    return { actor, pedidoId };
  });
  const find = (
    term: string,
    source: HistorySource = "finance",
    cursor: string | null = null,
  ) =>
    t.query(search, {
      ...scope,
      search: term,
      source,
      from: at - 1000,
      to: at + 1000,
      paginationOpts: { numItems: 1, cursor },
    });
  return { t, ...seed, find };
}
describe("DEC511 pesquisa por atividade", () => {
  it("DEC523 pesquisa produto removido por aproximação, mantendo o evento e a ordem temporal", async () => {
    const f = await fixture();
    await f.t.run(async (ctx) => {
      const items = await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", f.pedidoId))
        .collect();
      await ctx.db.patch(items[0]._id, { statusEntidade: "cancelado" });
    });
    const page = await f.find("msto quente");
    expect(page.page[0].rows).toHaveLength(1);
    expect(page.page[0].rows[0]).toMatchObject({
      at: at + 2,
      actor: "Operador",
      entry: { protocol: "#000022" },
    });
  });
  it.each([
    "Aister",
    "waster",
    "ater",
    "Misto",
    "msto quente",
    "999991000",
    "#22",
    "30/10/2026",
  ])("encontra pedido criado antes do período: %s", async (term) => {
    const { find } = await fixture();
    const page = await find(term);
    expect(page.page.flatMap((p) => p.rows)).toHaveLength(1);
    expect(page.page[0].rows[0]).toMatchObject({
      at: at + 2,
      modality: "Balcão",
      entry: {
        protocol: "#000022",
        target: { kind: "presencial", section: "balcao", stage: "open" },
      },
    });
    expect(page.page[0].rows[0].scope).toEqual({
      ...scope,
      context: "balcao",
      mode: "atendimento",
    });
  });
  it("pagina empates sem perder eventos e resolve o destino atual", async () => {
    const { find, t, pedidoId } = await fixture();
    let cursor: string | null = null;
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) {
      const data = await find("Aister", "finance", cursor);
      ids.push(...data.page.flatMap((p) => p.rows.map((r) => r.id)));
      cursor = data.continueCursor;
    }
    expect(new Set(ids).size).toBe(3);
    await t.run((ctx) =>
      ctx.db.patch(pedidoId, {
        modalidadeAtendimento: "mesa",
        status: "em_producao",
      }),
    );
    const target = await t.query(resolve, {
      ...scope,
      order: { kind: "presencial", pedidoId },
    });
    expect(target?.entry.target).toMatchObject({
      kind: "presencial",
      section: "mesa",
      stage: "preparing",
    });
    expect((await find("20/10/2026")).page[0].rows).toHaveLength(0);
  });
  it("rejeita função/unidade não autorizada e intervalo invertido", async () => {
    const { t, find } = await fixture("cozinha");
    await expect(find("Aister")).rejects.toThrow();
    await expect(
      t.query(search, {
        credential,
        unit: "outro",
        source: "finance",
        search: "",
        paginationOpts: { numItems: 20, cursor: null },
      }),
    ).rejects.toThrow();
    const allowed = await fixture();
    await expect(
      allowed.t.query(search, {
        ...scope,
        source: "finance",
        search: "",
        from: at + 1,
        to: at,
        paginationOpts: { numItems: 20, cursor: null },
      }),
    ).rejects.toThrow();
  });
  it("usa o dia de Manaus e não publica resultados antes da fronteira de todas as fontes", () => {
    expect(activityDateMatches("2026-10-30", Date.UTC(2026, 9, 31, 2))).toBe(
      true,
    );
    expect(activityDateMatches("30/10", Date.UTC(2026, 9, 31, 2))).toBe(true);
    expect(activityDateMatches("31/10", Date.UTC(2026, 9, 31, 2))).toBe(false);
    const row = (key: string, time: number) =>
      ({ id: key, at: time, entry: { key } }) as HistorySearchRow;
    const a = {
      rows: [row("a", 30), row("b", 20)],
      done: false,
      loading: false,
      watermark: 20,
    };
    const b = {
      rows: [row("a", 25), row("c", 10)],
      done: false,
      loading: false,
      watermark: 10,
    };
    expect(mergeHistoryStreams([a, b]).rows.map((r) => r.entry.key)).toEqual([
      "a",
    ]);
    expect(
      mergeHistoryStreams([
        { ...a, done: true },
        { ...b, done: true },
      ]).rows.map((r) => r.entry.key),
    ).toEqual(["a", "b", "c"]);
  });
  it("mantém cancelados legados pesquisáveis e não consulta eventos de outra unidade", async () => {
    const { t, pedidoId, actor, find } = await fixture();
    await t.run(async (ctx) => {
      await ctx.db.patch(pedidoId, { status: "cancelado" });
      await ctx.db.patch(actor, { units: ["matriz", "filial"] });
      const session = await ctx.db.query("operatorSessions").first();
      await ctx.db.patch(session!._id, { units: ["matriz", "filial"] });
    });
    expect((await find("Aister")).page[0].rows[0].entry.stageLabel).toBe(
      "Cancelado",
    );
    const branch = await t.query(search, {
      credential,
      unit: "filial",
      source: "accepted",
      search: "",
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(branch).toEqual({
      page: [{ rows: [], watermark: null }],
      isDone: true,
      continueCursor: "",
    });
  });
});
