import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import type { FunctionArgs } from "convex/server";
import type { Doc } from "../_generated/dataModel";
import { api } from "../_generated/api";
import schema from "../schema";

const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./auth/sessions.ts": () => import("../auth/sessions"),
  "./caixa/vendas.ts": () => import("./vendas"),
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");
const now = "2026-10-07T10:15:00.000Z";
type Scope = FunctionArgs<typeof api.caixa.vendas.listarPedidosParaPagamento>;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(now));
});
afterEach(() => vi.useRealTimers());

async function fixture(role = "caixa", units = ["matriz", "filial-1"]) {
  const t = convexTest(schema, modules);
  let sequence = 0;
  async function person(role: string, units: string[]) {
    const operatorId = `Teste ${++sequence}`;
    const id = await t.run((ctx) =>
      ctx.db.insert("operators", {
        operatorId,
        name: `Colaborador fictício ${sequence}`,
        role,
        units,
        active: true,
        pinHash: "pin_4826",
      }),
    );
    const credential = nonce(sequence);
    await t.mutation(api.auth.operators.loginOperator, {
      operatorId,
      pinHash: "pin_4826",
      credential,
    });
    return { id, scope: { credential, unit: units[0] } };
  }
  const actor = await person(role, units);
  const another = await person("caixa", ["matriz"]);
  let orderSequence = 0;
  const order = (
    unit = "matriz",
    extra: Partial<Omit<Doc<"pedidos">, "_id" | "_creationTime">> = {},
  ) =>
    t.run((ctx) =>
      ctx.db.insert("pedidos", {
        unit,
        numero: String(++orderSequence).padStart(6, "0"),
        canalOrigem: "balcao",
        modalidadeAtendimento: "retirada",
        status: "entregue",
        statusEntidade: "ativo",
        operadorAberturaId: another.id,
        operadorAberturaNomeSnapshot: "Abertura fictícia",
        totalBruto: 50,
        totalLiquido: 50,
        dataAbertura: now,
        clienteNomeSnapshot: "Cliente fictício",
        clienteTelefoneSnapshot: "PRIVATE-PHONE",
        clienteCpfSnapshot: "PRIVATE-CPF",
        observacoes: "PRIVATE-NOTE",
        ...extra,
      }),
    );
  const matriz = await order(),
    filial = await order("filial-1");
  const write = (scope = actor.scope, pedidoId = matriz) =>
    t.mutation(api.caixa.vendas.fecharVenda, {
      ...scope,
      pedidoId,
      formaPagamento: "pix",
    });
  const pending = (scope = actor.scope) =>
    t.query(api.caixa.vendas.listarPedidosParaPagamento, scope);
  const sales = (scope = actor.scope) =>
    t.query(api.caixa.vendas.listarVendasDoDia, scope);
  const snapshot = () =>
    t.run(async (ctx) => ({
      orders: await ctx.db.query("pedidos").collect(),
      sales: await ctx.db.query("vendas").collect(),
      events: await ctx.db.query("eventosPedido").collect(),
      sessions: await ctx.db.query("operatorSessions").collect(),
      access: await ctx.db.query("operatorAccessEvents").collect(),
    }));
  return {
    t,
    actor,
    another,
    matriz,
    filial,
    order,
    write,
    pending,
    sales,
    snapshot,
  };
}
type Fixture = Awaited<ReturnType<typeof fixture>>;
async function blocked(f: Fixture, scope: Scope, code: string) {
  const before = await f.snapshot();
  await expect(f.pending(scope)).rejects.toThrow(code);
  await expect(f.sales(scope)).rejects.toThrow(code);
  await expect(f.write(scope)).rejects.toThrow(code);
  expect(await f.snapshot()).toEqual(before);
}

describe("DEC-CATALOGO-282 — Caixa legado autenticado", () => {
  it("exige credencial em todas as funções; apenas unidade ou ID de colaborador não autentica", async () => {
    const f = await fixture();
    const before = await f.snapshot();
    await expect(f.pending({ unit: "matriz" } as Scope)).rejects.toThrow();
    await expect(f.sales({ unit: "matriz" } as Scope)).rejects.toThrow();
    await expect(
      f.t.mutation(api.caixa.vendas.fecharVenda, {
        pedidoId: f.matriz,
        operadorId: f.actor.id,
        formaPagamento: "pix",
      } as unknown as FunctionArgs<typeof api.caixa.vendas.fecharVenda>),
    ).rejects.toThrow();
    expect(await f.snapshot()).toEqual(before);
  });
  it.each(["", "pin_1234", "wrong-format", nonce(9999)])(
    "recusa credencial ausente, malformada ou fabricada %s sem escrita",
    async (credential) => {
      const f = await fixture();
      await blocked(
        f,
        { credential, unit: "matriz" },
        "client_unauthenticated",
      );
    },
  );
  it("recusa sessão revogada", async () => {
    const f = await fixture();
    await f.t.mutation(api.auth.sessions.revoke, {
      credential: f.actor.scope.credential,
    });
    await blocked(f, f.actor.scope, "client_unauthenticated");
  });
  it("recusa sessão no vencimento de 12h sem renovar por consulta", async () => {
    const f = await fixture();
    const before = await f.snapshot();
    vi.setSystemTime(new Date(now).getTime() + 12 * 60 * 60 * 1000 - 1);
    expect(await f.pending()).toHaveLength(1);
    expect(await f.snapshot()).toEqual(before);
    vi.setSystemTime(new Date(now).getTime() + 12 * 60 * 60 * 1000);
    await blocked(f, f.actor.scope, "client_unauthenticated");
  });
  it.each([
    { active: false },
    { role: "atendente" },
    { authVersion: 1 },
    { units: [] },
  ])("revalida alterações atuais do colaborador: %j", async (patch) => {
    const f = await fixture();
    await f.t.run((ctx) => ctx.db.patch(f.actor.id, patch));
    await blocked(f, f.actor.scope, "client_unauthenticated");
  });
  it("perda da unidade revoga o alcance da sessão sem remover outra unidade autorizada", async () => {
    const f = await fixture();
    await f.t.run((ctx) => ctx.db.patch(f.actor.id, { units: ["filial-1"] }));
    await blocked(f, f.actor.scope, "client_forbidden");
    expect(
      await f.pending({ ...f.actor.scope, unit: "filial-1" }),
    ).toHaveLength(1);
  });
  it.each([
    "atendente",
    "producao",
    "delivery",
    "estoque",
    "financeiro",
    "admin",
    "superadmin",
  ])("perfil %s não opera o Caixa legado", async (role) => {
    const f = await fixture(role);
    await blocked(f, f.actor.scope, "client_forbidden");
  });
  it.each(["caixa", "gerente", "proprietaria", "proprietario"])(
    "perfil autorizado %s conserva fechamento e autoria real da sessão",
    async (role) => {
      const f = await fixture(role);
      const result = await f.t.mutation(api.caixa.vendas.fecharVenda, {
        ...f.actor.scope,
        pedidoId: f.matriz,
        formaPagamento: "dinheiro",
        desconto: 2,
        troco: 12,
      });
      await f.t.run(async (ctx) => {
        const sale = await ctx.db.get(result.vendaId),
          order = await ctx.db.get(f.matriz),
          event = await ctx.db.query("eventosPedido").first();
        expect(sale).toMatchObject({
          unit: "matriz",
          numero: result.numero,
          status: "paga",
          totalBruto: 50,
          desconto: 2,
          totalLiquido: 48,
          troco: 12,
          formaPagamento: "dinheiro",
          operadorCaixaId: f.actor.id,
          operadorCaixaNomeSnapshot: "Colaborador fictício 1",
          dataVenda: now,
        });
        expect(order).toMatchObject({
          status: "pago",
          totalLiquido: 48,
          operadorFechamentoId: f.actor.id,
          operadorFechamentoNomeSnapshot: "Colaborador fictício 1",
        });
        expect(event).toMatchObject({
          tipo: "venda_fechada",
          categoria: "financeiro",
          operadorId: f.actor.id,
          operadorNomeSnapshot: "Colaborador fictício 1",
          timestamp: now,
        });
        expect(JSON.stringify(event)).not.toContain(f.actor.scope.credential);
        expect(await ctx.db.get(f.filial)).toMatchObject({
          status: "entregue",
        });
      });
      expect(await f.sales()).toEqual([{ totalLiquido: 48 }]);
    },
  );
  it.each(["", "*", "other-unit"])(
    "recusa unidade não autorizada/concreta %s",
    async (unit) => {
      const f = await fixture("caixa", ["matriz"]);
      await blocked(f, { ...f.actor.scope, unit }, "client_forbidden");
    },
  );
  it("credencial sem a unidade não altera nem consulta outra loja", async () => {
    const f = await fixture("caixa", ["matriz"]);
    await blocked(
      f,
      { ...f.actor.scope, unit: "filial-1" },
      "client_forbidden",
    );
  });
  it("mesmo com duas unidades permitidas, o pedido precisa pertencer à unidade do contexto", async () => {
    const f = await fixture();
    const before = await f.snapshot();
    await expect(f.write(f.actor.scope, f.filial)).rejects.toThrow(
      "client_forbidden",
    );
    expect(await f.snapshot()).toEqual(before);
    await f.write({ ...f.actor.scope, unit: "filial-1" }, f.filial);
    expect(await f.pending()).toHaveLength(1);
    expect(await f.sales()).toEqual([]);
    expect(await f.sales({ ...f.actor.scope, unit: "filial-1" })).toEqual([
      { totalLiquido: 50 },
    ]);
  });
  it("não aceita autoria escolhida pelo navegador", async () => {
    const f = await fixture();
    const before = await f.snapshot();
    await expect(
      f.t.mutation(api.caixa.vendas.fecharVenda, {
        ...f.actor.scope,
        pedidoId: f.matriz,
        formaPagamento: "pix",
        operadorId: f.another.id,
      } as FunctionArgs<typeof api.caixa.vendas.fecharVenda>),
    ).rejects.toThrow();
    expect(await f.snapshot()).toEqual(before);
  });
  it("retorna somente os campos usados pela tela; consultas não gravam dados", async () => {
    const f = await fixture();
    const before = await f.snapshot();
    expect(await f.pending()).toEqual([
      {
        _id: f.matriz,
        numero: "000001",
        modalidadeAtendimento: "retirada",
        canalOrigem: "balcao",
        dataAbertura: now,
        totalBruto: 50,
        cardSummary: {
          attendant: { id: "Teste 2", name: "Abertura fictícia" },
          charges: {
            consistent: false,
            delivery: false,
            deliveryCents: 0,
            deliveryKnown: true,
            discountCents: 0,
            subtotalCents: 0,
            totalCents: 5000,
          },
          conference: { kind: "pending" },
          journeyStage: "ready",
          itemSummary: "Nenhum item",
          itemCount: 0,
          phone: "PRIVATE-PHONE",
          productionForwarded: false,
          basketNumbers: [],
          customerName: "Cliente fictício",
          submittedAt: Date.parse(now),
          totalCents: 5000,
        },
      },
    ]);
    expect(await f.sales()).toEqual([]);
    expect(await f.snapshot()).toEqual(before);
  });
  it("DEC-335 encontra nome e celular além dos primeiros 100 sem registrar venda", async () => {
    const f = await fixture();
    await f.t.run(async (ctx) => {
      const original = (await ctx.db.get(f.matriz))!;
      const { _id, _creationTime, ...copy } = original;
      void _id;
      void _creationTime;
      for (let i = 0; i < 101; i++)
        await ctx.db.insert("pedidos", {
          ...copy,
          numero: `335${i}`,
          clienteNomeSnapshot: "Outro cliente",
          clienteTelefoneSnapshot: "69888880000",
        });
    });
    vi.advanceTimersByTime(1);
    const target = await f.order("matriz", {
      numero: "335999",
      clienteNomeSnapshot: "Márcia Souza",
      clienteTelefoneSnapshot: "69999991000",
    });
    await f.order("filial-1", {
      clienteNomeSnapshot: "Márcia Souza",
      clienteTelefoneSnapshot: "69999991000",
    });
    expect((await f.pending()).map((row) => row._id)).not.toContain(target);
    const before = await f.snapshot();
    const query = (search: string) =>
      f.t.query(api.caixa.vendas.listarPedidosParaPagamento, {
        ...f.actor.scope,
        search,
      });
    expect((await query("marcia")).map((row) => row._id)).toEqual([target]);
    expect((await query("+55 (69) 99999-1000")).map((row) => row._id)).toEqual([
      target,
    ]);
    expect(await f.snapshot()).toEqual(before);
  });
  it("conserva as formas de pagamento e a sequência histórica sem vender duas vezes", async () => {
    const f = await fixture();
    for (const formaPagamento of [
      "pix",
      "dinheiro",
      "cartao_debito",
      "cartao_credito",
    ]) {
      const pedidoId = await f.order();
      await f.t.mutation(api.caixa.vendas.fecharVenda, {
        ...f.actor.scope,
        pedidoId,
        formaPagamento,
      });
      await expect(f.write(f.actor.scope, pedidoId)).rejects.toThrow();
    }
    const result = await f.snapshot();
    expect(result.sales.map((s) => s.numero)).toEqual([
      "000001",
      "000002",
      "000003",
      "000004",
    ]);
    expect(result.events).toHaveLength(4);
    expect(result.sales.map((s) => s.formaPagamento)).toEqual([
      "pix",
      "dinheiro",
      "cartao_debito",
      "cartao_credito",
    ]);
  });
  it("DEC-ERP-707 publica um único evento com os itens ativos mesmo no fechamento concorrente", async () => {
    const f = await fixture();
    const item = await f.t.run(async (ctx) => {
      const categoryId = await ctx.db.insert("categories", {
        name: "Padaria", slug: "padaria", icon: "food", active: true, order: 1,
      });
      const productId = await ctx.db.insert("products", { name: "Pão", categoryId, price: 20, active: true, featured: false });
      const row = {
        pedidoId: f.matriz, unit: "matriz", produtoId: productId, nomeProdutoSnapshot: "Pão",
        categoriaProdutoSnapshot: "Padaria", precoProdutoSnapshot: 20, quantidade: 2.5,
        subtotal: 50, statusProducao: "pronto", statusEntidade: "ativo", dataAdicionado: now,
      };
      const itemId = await ctx.db.insert("itensPedido", row);
      await ctx.db.insert("itensPedido", { ...row, statusEntidade: "inativo" });
      return { itemId, productId, quantity: 2.5 };
    });
    const results = await Promise.allSettled([f.write(), f.write()]);
    expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    const snapshot = await f.snapshot();
    expect(snapshot.sales).toHaveLength(1);
    const events = await f.t.run((ctx) => ctx.db.query("saleConfirmations").collect());
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ unit: "matriz", pedidoId: f.matriz, vendaId: snapshot.sales[0]._id, items: [item] });
  });
  it("não modifica as restrições antigas de estado nem retorna vendas de outro dia", async () => {
    const f = await fixture();
    const pedidoId = await f.order("matriz", { status: "em_preparo" });
    const before = await f.snapshot();
    await expect(f.write(f.actor.scope, pedidoId)).rejects.toThrow(
      "não pode ser fechado",
    );
    expect(await f.snapshot()).toEqual(before);
    await f.write();
    vi.setSystemTime(new Date("2026-10-07T15:00:00.000Z"));
    await f.t.run(async (ctx) => {
      const sale = await ctx.db.query("vendas").first();
      await ctx.db.patch(sale!._id, { dataVenda: "2026-10-06T15:00:00.000Z" });
    });
    expect(await f.sales()).toEqual([]);
  });
});
