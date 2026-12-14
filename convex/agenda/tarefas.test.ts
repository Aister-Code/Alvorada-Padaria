import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
const modules = {
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./agenda/tarefas.ts": () => import("./tarefas"),
  "./agenda/operational.ts": () => import("./operational"),
};
const credential = "a".repeat(64),
  team = "b".repeat(64),
  now = "2026-10-07T12:00:00.000Z";
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(now));
});
afterEach(() => vi.useRealTimers());
async function fixture(role = "gerente") {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const base = { active: true, pinHash: "isolated", units: ["matriz"] };
    const actor = await ctx.db.insert("operators", {
      ...base,
      operatorId: "TEST284",
      name: "Autor real fictício",
      role,
    });
    const another = await ctx.db.insert("operators", {
      ...base,
      operatorId: "TEAM284",
      name: "Equipe fictícia",
      role: "producao",
    });
    const foreign = await ctx.db.insert("operators", {
      ...base,
      operatorId: "FOREIGN284",
      name: "Filial fictícia",
      role: "producao",
      units: ["filial-1"],
    });
    const inactive = await ctx.db.insert("operators", {
      ...base,
      operatorId: "INACTIVE284",
      name: "Inativo fictício",
      role: "producao",
      active: false,
    });
    const session = await ctx.db.insert("operatorSessions", {
      credentialHash: await sessionDigest(credential),
      operatorRef: actor,
      baseRole: role,
      units: base.units,
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 43200000,
    });
    await ctx.db.insert("operatorSessions", {
      credentialHash: await sessionDigest(team),
      operatorRef: another,
      baseRole: "producao",
      units: base.units,
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 43200000,
    });
    const task = await ctx.db.insert("tarefasAgenda", {
      unit: "matriz",
      titulo: "Compromisso fictício",
      descricao: "Descrição preservada",
      dataReferencia: "2026-10-07",
      horario: "10:00",
      modoOperacional: "producao",
      operadorResponsavelId: another,
      operadorResponsavelCodigo: "TEAM284",
      operadorResponsavelNomeSnapshot: "Equipe fictícia",
      criadoPorOperadorId: another,
      criadoPorOperadorCodigo: "TEAM284",
      criadoPorOperadorNomeSnapshot: "Equipe fictícia",
      origemTipo: "manual",
      prioridade: "info",
      status: "pendente",
      alertaAtivo: true,
      alertaQuando: "10:00",
      despertadorAtivo: true,
      criadaEm: now,
      atualizadaEm: now,
    });
    return { actor, another, foreign, inactive, session, task };
  });
  const scope = { credential, unit: "matriz" };
  const create = {
    ...scope,
    titulo: "Outro compromisso",
    modoOperacional: "producao",
    dataReferencia: "2026-10-07",
    operationId: "test-create-legacy-284",
  };
  const update = {
    ...scope,
    tarefaId: ids.task,
    status: "em_andamento" as const,
    expectedVersion: 0,
    operationId: "test-status-legacy-284",
  };
  const list = { ...scope, dataInicio: "2026-10-07", incluirConcluidas: true };
  return { t, ids, scope, create, update, list };
}
describe("DEC-284 — Agenda legada segura", () => {
  it.each(["create", "list", "detail", "status"])(
    "%s exige sessão",
    async (action) => {
      const { t, ids, scope, create, update, list } = await fixture();
      const no = { credential: "" };
      const call =
        action === "create"
          ? t.mutation(api.agenda.tarefas.criarTarefaAgenda, {
              ...create,
              ...no,
            })
          : action === "list"
            ? t.query(api.agenda.tarefas.listarTarefasAgenda, {
                ...list,
                ...no,
              })
            : action === "detail"
              ? t.query(api.agenda.tarefas.getTarefaAgenda, {
                  ...scope,
                  ...no,
                  tarefaId: ids.task,
                })
              : t.mutation(api.agenda.tarefas.atualizarStatusTarefaAgenda, {
                  ...update,
                  ...no,
                });
      await expect(call).rejects.toThrow(/UNAUTHENTICATED/);
      expect(
        await t.run((ctx) => ctx.db.query("agendaEvents").collect()),
      ).toEqual([]);
    },
  );
  it.each(["gerente", "proprietaria", "proprietario", "admin", "superadmin"])(
    "%s conserva delegação explícita da DEC-257",
    async (role) => {
      const { t, ids, create, list } = await fixture(role);
      const id = await t.mutation(api.agenda.tarefas.criarTarefaAgenda, {
        ...create,
        responsavelOperatorId: "TEAM284",
        descricao: "Conteúdo",
        alertaAtivo: true,
        despertadorAtivo: true,
      });
      const raw = await t.run((ctx) => ctx.db.get(id));
      expect(raw?.criadoPorOperadorId).toBe(ids.actor);
      expect(raw?.operadorResponsavelId).toBe(ids.another);
      expect(raw?.version).toBe(1);
      expect(raw?.descricao).toBe("Conteúdo");
      expect(raw?.alertaAtivo).toBe(true);
      expect(
        await t.query(api.agenda.tarefas.listarTarefasAgenda, list),
      ).toHaveLength(2);
      expect(
        (await t.run((ctx) => ctx.db.query("agendaEvents").collect()))[0],
      ).toMatchObject({
        actorId: ids.actor,
        actorName: "Autor real fictício",
        actorSessionId: ids.session,
        kind: "created",
      });
    },
  );
  it("equipe acessa seus compromissos, sem adotar outro código ou atribuir", async () => {
    const { t, ids, scope, create, list, update } = await fixture("atendente");
    expect(await t.query(api.agenda.tarefas.listarTarefasAgenda, list)).toEqual(
      [],
    );
    await expect(
      t.query(api.agenda.tarefas.getTarefaAgenda, {
        ...scope,
        tarefaId: ids.task,
      }),
    ).rejects.toThrow(/forbidden/);
    await expect(
      t.query(api.agenda.tarefas.listarTarefasAgenda, {
        ...list,
        operadorId: "TEAM284",
      }),
    ).rejects.toThrow(/forbidden/);
    await expect(
      t.mutation(api.agenda.tarefas.criarTarefaAgenda, {
        ...create,
        responsavelOperatorId: "TEAM284",
      }),
    ).rejects.toThrow(/FORBIDDEN/);
    await expect(
      t.mutation(api.agenda.tarefas.criarTarefaAgenda, {
        ...create,
        criadoPorOperatorId: "TEAM284",
      }),
    ).rejects.toThrow(/forbidden/);
    await expect(
      t.mutation(api.agenda.tarefas.atualizarStatusTarefaAgenda, {
        ...update,
        operadorId: "TEAM284",
      }),
    ).rejects.toThrow(/forbidden/);
    const id = await t.mutation(api.agenda.tarefas.criarTarefaAgenda, create);
    expect(
      (
        await t.query(api.agenda.tarefas.getTarefaAgenda, {
          ...scope,
          tarefaId: id,
        })
      ).criadoPorOperadorId,
    ).toBe(ids.actor);
    expect(
      await t.query(api.agenda.tarefas.listarTarefasAgenda, {
        ...list,
        credential: team,
      }),
    ).toHaveLength(1);
  });
  it("destinatário ativo e unidade concreta são obrigatórios", async () => {
    const { t, ids, scope, create } = await fixture();
    for (const responsavelOperatorId of ["FOREIGN284", "INACTIVE284"])
      await expect(
        t.mutation(api.agenda.tarefas.criarTarefaAgenda, {
          ...create,
          responsavelOperatorId,
        }),
      ).rejects.toThrow();
    for (const unit of ["*", "", "filial-1"])
      await expect(
        t.query(api.agenda.tarefas.getTarefaAgenda, {
          ...scope,
          unit,
          tarefaId: ids.task,
        }),
      ).rejects.toThrow(/forbidden/);
  });
  it.each(["revoked", "expired", "inactive", "role", "version", "units"])(
    "sessão %s é revalidada",
    async (state) => {
      const { t, ids, list } = await fixture();
      await t.run(async (ctx) => {
        if (state === "revoked")
          await ctx.db.patch(ids.session, { revokedAt: Date.now() });
        if (state === "expired")
          await ctx.db.patch(ids.session, { expiresAt: Date.now() });
        if (state === "inactive")
          await ctx.db.patch(ids.actor, { active: false });
        if (state === "role")
          await ctx.db.patch(ids.actor, { role: "atendente" });
        if (state === "version")
          await ctx.db.patch(ids.actor, { authVersion: 1 });
        if (state === "units")
          await ctx.db.patch(ids.actor, { units: ["outra"] });
      });
      await expect(
        t.query(api.agenda.tarefas.listarTarefasAgenda, list),
      ).rejects.toThrow(/unauthenticated/);
    },
  );
  it("legado respeita idempotência, versão e histórico também em tarefa canônica", async () => {
    const { t, ids, scope, create, update } = await fixture();
    const first = await t.mutation(
      api.agenda.tarefas.criarTarefaAgenda,
      create,
    );
    expect(await t.mutation(api.agenda.tarefas.criarTarefaAgenda, create)).toBe(
      first,
    );
    await expect(
      t.mutation(api.agenda.tarefas.criarTarefaAgenda, {
        ...create,
        titulo: "Alterado",
      }),
    ).rejects.toThrow(/OPERATION_CONFLICT/);
    await t.mutation(api.agenda.tarefas.atualizarStatusTarefaAgenda, update);
    await t.mutation(api.agenda.tarefas.atualizarStatusTarefaAgenda, update);
    const task = await t.run((ctx) => ctx.db.get(ids.task));
    expect(task?.version).toBe(1);
    expect(task?.descricao).toBe("Descrição preservada");
    expect(task?.alertaQuando).toBe("10:00");
    await expect(
      t.mutation(api.agenda.tarefas.atualizarStatusTarefaAgenda, {
        ...update,
        operationId: "different-status-284",
      }),
    ).rejects.toThrow(/VERSION_CONFLICT/);
    const canonical = await t.mutation(api.agenda.operational.create, {
      ...scope,
      titulo: "Canônico",
      dataReferencia: "2026-10-07",
      horario: "12:00",
      responsavelId: ids.another,
      prioridade: "info",
      operationId: "canonical-create-284",
    });
    await expect(
      t.mutation(api.agenda.tarefas.atualizarStatusTarefaAgenda, {
        ...update,
        tarefaId: canonical,
        operationId: "canonical-status-284",
      }),
    ).rejects.toThrow(/VERSION_CONFLICT/);
    await t.mutation(api.agenda.tarefas.atualizarStatusTarefaAgenda, {
      ...update,
      tarefaId: canonical,
      expectedVersion: 1,
      status: "concluida",
      operationId: "canonical-status-284",
    });
    expect((await t.run((ctx) => ctx.db.get(canonical)))?.version).toBe(2);
    await expect(
      t.mutation(api.agenda.tarefas.atualizarStatusTarefaAgenda, {
        ...update,
        tarefaId: canonical,
        expectedVersion: 2,
        operationId: "canonical-reopen-284",
      }),
    ).rejects.toThrow(/VERSION_CONFLICT/);
    const events = await t.run((ctx) => ctx.db.query("agendaEvents").collect());
    expect(events).toHaveLength(4);
    expect(events.find((e) => e.kind === "completed")?.before).toContain(
      "Canônico",
    );
  });
});
