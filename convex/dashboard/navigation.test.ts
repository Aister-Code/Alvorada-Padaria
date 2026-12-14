import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import {
  agendaModuleSnapshot,
  orderModuleSnapshot,
} from "../../src/pages/dashboard/_lib/navigationApi";
const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./auth/sessions.ts": () => import("../auth/sessions"),
  "./agenda/operational.ts": () => import("../agenda/operational"),
  "./dashboard/navigation.ts": () => import("./navigation"),
};
const credential = "a".repeat(64);
async function fixture(role = "gerente") {
  const t = convexTest(schema, modules);
  const actor = await t.run((ctx) =>
    ctx.db.insert("operators", {
      operatorId: "TEST-NAV432",
      name: "Operador fictício",
      role,
      units: ["matriz"],
      pinHash: "pin_4826",
      active: true,
    }),
  );
  await t.mutation(api.auth.operators.loginOperator, {
    operatorId: "TEST-NAV432",
    pinHash: "pin_4826",
    credential,
  });
  return { t, actor };
}
const scope = { credential, unit: "matriz" };
const agendaScope = {
  ...scope,
  from: "2026-10-22",
  to: "2026-10-22",
  scope: "unit" as const,
};
describe("DEC432: totais privados e revisões por registro", () => {
  it("percorre todas as páginas da Agenda, exclui encerrados e não publica títulos", async () => {
    const { t, actor } = await fixture();
    await t.run(async (ctx) => {
      for (let i = 0; i < 62; i++)
        await ctx.db.insert("tarefasAgenda", {
          unit: "matriz",
          titulo: `Compromisso privado ${i}`,
          dataReferencia: "2026-10-22",
          horario: "10:00",
          modoOperacional: "administrativo",
          operadorResponsavelId: actor,
          operadorResponsavelCodigo: "TEST-NAV432",
          operadorResponsavelNomeSnapshot: "Operador fictício",
          criadoPorOperadorId: actor,
          criadoPorOperadorCodigo: "TEST-NAV432",
          criadoPorOperadorNomeSnapshot: "Operador fictício",
          origemTipo: "manual",
          prioridade: "info",
          status: i === 60 ? "concluida" : i === 61 ? "cancelada" : "pendente",
          alertaAtivo: false,
          despertadorAtivo: false,
          criadaEm: "2026-10-22T12:00:00Z",
          atualizadaEm: "2026-10-22T12:00:00Z",
          version: 1,
        });
    });
    const result = await t.query(agendaModuleSnapshot, agendaScope);
    expect(result.total).toBe(60);
    expect(result.limited).toBe(false);
    expect(new Set(result.tokens.map((x) => x.key)).size).toBe(60);
    expect(JSON.stringify(result)).not.toContain("Compromisso privado");
    const taskId = await t.run(
      async (ctx) => (await ctx.db.query("tarefasAgenda").first())!._id,
    );
    await t.run((ctx) =>
      ctx.db.patch(taskId, {
        titulo: "Título corrigido",
        version: 2,
        atualizadaEm: "2026-10-22T12:01:00Z",
      }),
    );
    const changed = await t.query(agendaModuleSnapshot, agendaScope);
    expect(changed.total).toBe(result.total);
    expect(
      changed.tokens.filter(
        (x) =>
          result.tokens.find((y) => y.key === x.key)?.revision !== x.revision,
      ),
    ).toHaveLength(1);
  }, 15000);
  it("conta pedidos distintos, inclui concluídos, exclui cancelados e isola unidade", async () => {
    const { t, actor } = await fixture();
    const ids = await t.run(async (ctx) => {
      const base = {
        unit: "matriz",
        canalOrigem: "balcao",
        modalidadeAtendimento: "consumo_local",
        status: "aberto",
        statusEntidade: "ativo",
        operadorAberturaId: actor,
        operadorAberturaNomeSnapshot: "Operador fictício",
        totalBruto: 10,
        totalLiquido: 10,
        dataAbertura: "2026-10-22T12:00:00Z",
      };
      const open = await ctx.db.insert("pedidos", {
        ...base,
        numero: "000001",
      });
      await ctx.db.insert("pedidos", {
        ...base,
        numero: "000002",
        status: "pago",
      });
      await ctx.db.insert("pedidos", {
        ...base,
        numero: "000003",
        status: "cancelado",
      });
      await ctx.db.insert("pedidos", {
        ...base,
        numero: "000004",
        unit: "filial-1",
      });
      const unassigned = await ctx.db.insert("pedidos", {
        ...base,
        numero: "SEM-SETOR",
        modalidadeAtendimento: "",
      });
      return { open, unassigned };
    });
    const result = await t.query(orderModuleSnapshot, scope);
    expect(result.total).toBe(2);
    expect(result.tokens).toHaveLength(2);
    await t.run((ctx) =>
      ctx.db.patch(ids.open, { observacoes: "Corrigir embalagem" }),
    );
    const changed = await t.query(orderModuleSnapshot, scope);
    expect(changed.total).toBe(2);
    expect(
      changed.tokens.filter(
        (x) =>
          result.tokens.find((y) => y.key === x.key)?.revision !== x.revision,
      ),
    ).toHaveLength(1);
    expect(JSON.stringify(changed)).not.toContain("Corrigir embalagem");
    await t.run((ctx) =>
      ctx.db.patch(ids.unassigned, { modalidadeAtendimento: "delivery" }),
    );
    expect((await t.query(orderModuleSnapshot, scope)).total).toBe(3);
  });
  it("recusa credencial e unidade indevidas, sem ampliar o escopo próprio da Agenda", async () => {
    const { t } = await fixture("atendente");
    await expect(
      t.query(orderModuleSnapshot, { ...scope, credential: "b".repeat(64) }),
    ).rejects.toThrow();
    await expect(
      t.query(orderModuleSnapshot, { ...scope, unit: "filial-1" }),
    ).rejects.toThrow();
    await expect(
      t.query(orderModuleSnapshot, { ...scope, unit: "*" }),
    ).rejects.toThrow();
    await expect(t.query(agendaModuleSnapshot, agendaScope)).rejects.toThrow();
    expect(
      (await t.query(agendaModuleSnapshot, { ...agendaScope, scope: "own" }))
        .total,
    ).toBe(0);
  });
});
