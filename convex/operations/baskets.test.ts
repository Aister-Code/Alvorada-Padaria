import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import { basketCompletionGate, canFinalizeService } from "./basketContracts";
const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./operations/baskets.ts": () => import("./baskets"),
};
const credential = "a".repeat(64),
  scope = { credential, unit: "matriz" };
async function fixture(role = "gerente", units = ["matriz"]) {
  const t = convexTest(schema, modules);
  const actor = await t.run((ctx) =>
    ctx.db.insert("operators", {
      operatorId: "TEST371",
      name: "Operador fictício",
      role,
      units,
      active: true,
      pinHash: "pin_4826",
    }),
  );
  await t.mutation(api.auth.operators.loginOperator, {
    operatorId: "TEST371",
    pinHash: "pin_4826",
    credential,
  });
  const pedidoId = await t.run((ctx) =>
    ctx.db.insert("pedidos", {
      unit: "matriz",
      numero: "371",
      canalOrigem: "balcao",
      modalidadeAtendimento: "retirada",
      status: "pronto",
      statusEntidade: "ativo",
      operadorAberturaId: actor,
      operadorAberturaNomeSnapshot: "Operador fictício",
      totalBruto: 20,
      totalLiquido: 20,
      dataAbertura: new Date().toISOString(),
    }),
  );
  const order = { kind: "presencial" as const, pedidoId };
  const fact = {
    actor: { operatorId: actor, name: "Operador fictício", role },
    at: 1000,
  };
  return { t, actor, order, fact };
}
async function snapshot(t: Awaited<ReturnType<typeof fixture>>["t"]) {
  return t.run(async (ctx) => ({
    controls: await ctx.db.query("orderBasketControls").collect(),
    events: await ctx.db.query("orderBasketEvents").collect(),
    operations: await ctx.db.query("orderBasketOperations").collect(),
    sales: await ctx.db.query("vendas").collect(),
  }));
}

it("DEC510 pagina registros de cestinhas pela data mais recente preservando os antigos", async () => {
  const f = await fixture();
  await f.t.run(async (ctx) => {
    const basketId = await ctx.db.insert("orderBasketControls", {
      unit: "matriz",
      orderKey: `presencial:${f.order.pedidoId}`,
      order: f.order,
      state: "in_use",
      numbers: ["12"],
      version: 1,
      issued: f.fact,
      updatedAt: 1000,
    });
    for (let index = 1; index <= 25; index++)
      await ctx.db.insert("orderBasketEvents", {
        unit: "matriz",
        orderKey: `presencial:${f.order.pedidoId}`,
        basketId,
        action: "issue",
        actor: f.fact.actor,
        version: index,
        at: index * 1000,
        previousState: null,
        nextState: "in_use",
        before: "null",
        after: "{}",
      });
  });
  const before = await snapshot(f.t);
  const first = await f.t.query(api.operations.baskets.events, {
    ...scope,
    order: f.order,
    paginationOpts: { numItems: 20, cursor: null },
  });
  const next = await f.t.query(api.operations.baskets.events, {
    ...scope,
    order: f.order,
    paginationOpts: { numItems: 20, cursor: first.continueCursor },
  });
  const all = [...first.page, ...next.page];
  expect(all.map((row) => row.at)).toEqual(
    Array.from({ length: 25 }, (_, index) => (25 - index) * 1000),
  );
  expect(new Set(all.map((row) => row.id)).size).toBe(25);
  expect(await snapshot(f.t)).toEqual(before);
});
describe("DEC-CATALOGO-371: cestinhas retiradas do fluxo, arquivos históricos preservados", () => {
  it.each([
    "issue",
    "return",
    "receive",
    "report_issue",
    "resolve_issue",
  ] as const)(
    "recusa nova ação %s sem gravar controles, eventos, operações ou venda",
    async (action) => {
      const f = await fixture(),
        before = await snapshot(f.t);
      await expect(
        f.t.mutation(api.operations.baskets.change, {
          ...scope,
          order: f.order,
          action,
          expectedVersion: 0,
          operationId: "b".repeat(64),
          note: "Tentativa",
        }),
      ).rejects.toThrow("basket_retired");
      expect(await snapshot(f.t)).toEqual(before);
    },
  );
  it("mantém números e eventos antigos para consulta e não gera pendência operacional", async () => {
    const f = await fixture();
    await f.t.run(async (ctx) => {
      const basketId = await ctx.db.insert("orderBasketControls", {
        unit: "matriz",
        orderKey: `presencial:${f.order.pedidoId}`,
        order: f.order,
        state: "in_use",
        numbers: ["12"],
        version: 1,
        issued: f.fact,
        updatedAt: 1000,
      });
      await ctx.db.insert("orderBasketEvents", {
        unit: "matriz",
        orderKey: `presencial:${f.order.pedidoId}`,
        basketId,
        action: "issue",
        actor: f.fact.actor,
        version: 1,
        at: 1000,
        note: "Registro histórico",
        previousState: null,
        nextState: "in_use",
        before: "null",
        after: "{}",
      });
    });
    const before = await snapshot(f.t),
      status = await f.t.query(api.operations.baskets.status, {
        ...scope,
        order: f.order,
      });
    expect(status).toMatchObject({
      retired: true,
      basketComplete: true,
      canManage: false,
      canReceive: false,
      canReturn: false,
      basket: { numbers: ["12"], state: "in_use" },
    });
    expect(
      (
        await f.t.query(api.operations.baskets.list, {
          ...scope,
          view: "pending",
          paginationOpts: { numItems: 20, cursor: null },
        })
      ).page,
    ).toEqual([]);
    const events = await f.t.query(api.operations.baskets.events, {
      ...scope,
      order: f.order,
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(events.page).toHaveLength(1);
    expect(events.page[0]).toMatchObject({
      action: "issue",
      note: "Registro histórico",
      at: 1000,
    });
    expect(await snapshot(f.t)).toEqual(before);
  });
  it.each([
    ["delivery", ["matriz"]],
    ["producao", ["matriz"]],
    ["gerente", ["filial"]],
  ] as const)(
    "preserva negação de acesso para %s fora do escopo",
    async (role, units) => {
      const f = await fixture(role, [...units]);
      await expect(
        f.t.query(api.operations.baskets.status, { ...scope, order: f.order }),
      ).rejects.toThrow("client_forbidden");
      await expect(
        f.t.mutation(api.operations.baskets.change, {
          ...scope,
          order: f.order,
          action: "issue",
          expectedVersion: 0,
          operationId: "c".repeat(64),
        }),
      ).rejects.toThrow("client_forbidden");
      expect((await snapshot(f.t)).controls).toEqual([]);
    },
  );
  it("sessão inválida não consulta arquivos", async () => {
    const f = await fixture();
    await expect(
      f.t.query(api.operations.baskets.status, {
        ...scope,
        credential: "f".repeat(64),
        order: f.order,
      }),
    ).rejects.toThrow("client_unauthenticated");
  });
  it("remove apenas a exigência de cestinhas; conserva entrega, pagamento, acerto e ocorrências", () => {
    const facts = {
      deliveryOrServiceConfirmed: true,
      paymentConfirmed: true,
      settlementConfirmed: true,
      outstandingIssues: false,
      baskets: [{ state: "in_use" as const, issue: "Antiga pendência" }],
    };
    expect(basketCompletionGate({ state: "in_use" })).toBe(true);
    expect(canFinalizeService(facts)).toBe(true);
    for (const field of [
      "deliveryOrServiceConfirmed",
      "paymentConfirmed",
      "settlementConfirmed",
    ] as const)
      expect(canFinalizeService({ ...facts, [field]: false })).toBe(false);
    expect(canFinalizeService({ ...facts, outstandingIssues: true })).toBe(
      false,
    );
  });
});
