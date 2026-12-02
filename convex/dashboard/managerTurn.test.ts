import { convexTest } from "convex-test";
import {
  makeFunctionReference,
  type FunctionArgs,
  type FunctionReturnType,
} from "convex/server";
import { expect, it, vi } from "vitest";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import type * as ManagerTurn from "./managerTurn";

const modules = {
  "../_generated/server.js": () => import("../_generated/server.js"),
  "../dashboard/managerTurn.ts": () => import("./managerTurn"),
};
const overview = makeFunctionReference<
  "query",
  FunctionArgs<typeof ManagerTurn.overview>,
  FunctionReturnType<typeof ManagerTurn.overview>
>("dashboard/managerTurn:overview");
const sectors = makeFunctionReference<
  "query",
  FunctionArgs<typeof ManagerTurn.sectors>,
  FunctionReturnType<typeof ManagerTurn.sectors>
>("dashboard/managerTurn:sectors");
const save = makeFunctionReference<
  "mutation",
  FunctionArgs<typeof ManagerTurn.saveSector>
>("dashboard/managerTurn:saveSector");

async function fixture() {
  const t = convexTest(schema, modules);
  const credential = "a".repeat(64);
  const cashier = "b".repeat(64);
  const operatorId = await t.run(async (ctx) => {
    let owner;
    for (const [key, role, units] of [
      [credential, "proprietaria", ["matriz", "filial-1"]],
      [cashier, "caixa", ["matriz"]],
    ] as const) {
      const operatorRef = await ctx.db.insert("operators", {
        operatorId: key[0],
        name: role,
        role,
        units: [...units],
        active: true,
        pinHash: "test",
      });
      await ctx.db.insert("operatorSessions", {
        credentialHash: await sessionDigest(key),
        operatorRef,
        baseRole: role,
        units: [...units],
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 60_000,
      });
      if (key === credential) owner = operatorRef;
    }
    return owner!;
  });
  return { t, scope: { credential, unit: "matriz" }, cashier, operatorId };
}

it("DEC-ERP-723 salva o nome e a ordem por unidade, com versão e sem alterar a chave do setor", async () => {
  const { t, scope, cashier } = await fixture();
  expect((await t.query(sectors, scope)).map((row) => row.key)).toEqual([
    "padaria",
    "lanchonete",
    "pizzaria",
    "conveniencia",
  ]);
  const change = {
    ...scope,
    key: "padaria",
    label: "Panificação",
    position: 4,
    active: false,
    expectedVersion: 0,
  };
  await expect(
    t.mutation(save, { ...change, credential: cashier }),
  ).rejects.toThrow(/client_forbidden/);
  await t.mutation(save, change);
  expect((await t.query(sectors, scope)).at(-1)).toMatchObject({
    key: "padaria",
    label: "Panificação",
    version: 1,
    active: false,
  });
  expect(
    (await t.query(sectors, { ...scope, unit: "filial-1" }))[0],
  ).toMatchObject({ key: "padaria", label: "Padaria", active: true });
  await expect(t.mutation(save, change)).rejects.toThrow(/sector_cell_changed/);
});

it("DEC-ERP-723 limita o acumulado ao caixa aberto e consolida fatos reais da unidade", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-02T17:00:00Z"));
  try {
    const { t, scope, cashier, operatorId } = await fixture();
    const start = Date.parse("2026-12-02T16:00:00Z");
    await t.run(async (ctx) => {
      const fact = {
        at: start,
        actor: { operatorId, name: "Proprietária", role: "proprietaria" },
      };
      await ctx.db.insert("cashShifts", {
        unit: scope.unit,
        status: "closing",
        owner: fact.actor,
        opened: fact,
        openingCents: 0,
        transfers: [],
        differenceReview: {
          id: "shortage",
          expectedCents: 1_000,
          countedCents: 900,
          reason: "Conferir",
          lines: [{ cents: 100, name: "Quebra de caixa", preset: "shortage" }],
          submitted: fact,
        },
      });
      for (const [n, unit, time] of [
        [1, scope.unit, start + 10],
        [2, scope.unit, start - 10],
        [3, "filial-1", start + 30],
      ] as const) {
        const date = new Date(time).toISOString();
        const pedidoId = await ctx.db.insert("pedidos", {
          unit,
          numero: String(n),
          canalOrigem: "pdv",
          modalidadeAtendimento: "balcao",
          status: "pago",
          statusEntidade: "ativo",
          operadorAberturaId: operatorId,
          operadorAberturaNomeSnapshot: "Proprietária",
          dataAbertura: date,
          totalBruto: 27,
          totalLiquido: 27,
        });
        await ctx.db.insert("vendas", {
          pedidoId,
          unit,
          numero: String(n),
          status: "paga",
          statusEntidade: "ativo",
          totalBruto: 27,
          totalLiquido: 27,
          desconto: 0,
          formaPagamento: "dinheiro",
          operadorCaixaId: operatorId,
          operadorCaixaNomeSnapshot: "Proprietária",
          dataVenda: date,
        });
      }
    });
    await expect(
      t.query(overview, { ...scope, credential: cashier, refreshMinute: 0 }),
    ).rejects.toThrow(/client_forbidden/);
    expect(
      await t.query(overview, { ...scope, refreshMinute: 0 }),
    ).toMatchObject({
      start,
      hasOpenShift: true,
      sales: { cents: 2700, count: 1 },
      cash: { count: 1 },
      cancellations: { count: 0 },
      refunds: { count: 0 },
      schedule: { count: 0 },
    });
  } finally {
    vi.useRealTimers();
  }
});
