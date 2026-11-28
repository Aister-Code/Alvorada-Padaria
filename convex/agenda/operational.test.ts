import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./auth/sessions.ts": () => import("../auth/sessions"),
  "./agenda/operational.ts": () => import("./operational"),
};
const credential = "a".repeat(64),
  staff = "b".repeat(64),
  stranger = "c".repeat(64);
const access = { credential, unit: "matriz" };
const page = { numItems: 20, cursor: null };
const listing = {
  ...access,
  from: "2026-10-06",
  to: "2026-10-06",
  scope: "unit" as const,
  paginationOpts: page,
};
async function fixture(role = "gerente") {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const base = { pinHash: "pin_4826", active: true, units: ["matriz"] };
    const manager = await ctx.db.insert("operators", {
      ...base,
      operatorId: "TEST-M257",
      name: "Gerente fictício",
      role,
    });
    const cook = await ctx.db.insert("operators", {
      ...base,
      operatorId: "TEST-K257",
      name: "Cozinheiro fictício",
      role: "producao",
    });
    const other = await ctx.db.insert("operators", {
      ...base,
      operatorId: "TEST-O257",
      name: "Outro fictício",
      role: "atendente",
    });
    const foreign = await ctx.db.insert("operators", {
      ...base,
      units: ["filial-1"],
      operatorId: "TEST-F257",
      name: "Filial fictícia",
      role: "atendente",
    });
    const inactive = await ctx.db.insert("operators", {
      ...base,
      active: false,
      operatorId: "TEST-I257",
      name: "Inativo fictício",
      role: "atendente",
    });
    return { manager, cook, other, foreign, inactive };
  });
  for (const [operatorId, token] of [
    ["TEST-M257", credential],
    ["TEST-K257", staff],
    ["TEST-O257", stranger],
  ])
    await t.mutation(api.auth.operators.loginOperator, {
      operatorId,
      pinHash: "pin_4826",
      credential: token,
    });
  const input = {
    ...access,
    titulo: "Conferir estoque",
    dataReferencia: "2026-10-06",
    horario: "10:00",
    responsavelId: ids.cook,
    prioridade: "attention" as const,
    operationId: "test-operation-257",
  };
  return { t, ids, input };
}
describe("DEC-CATALOGO-257 — Agenda privada e atribuída", () => {
  it.each(["admin", "superadmin"])(
    "preserva atribuição do perfil %s já permitida na Agenda legada",
    async (role) => {
      const { t, input } = await fixture(role);
      const taskId = await t.mutation(api.agenda.operational.create, input);
      expect(
        (await t.query(api.agenda.operational.list, listing)).page[0]._id,
      ).toBe(taskId);
    },
  );

  it("atribui ao colaborador real, aparece para seu perfil e mantém histórico privado", async () => {
    const { t, ids, input } = await fixture();
    const id = await t.mutation(api.agenda.operational.create, input);
    const own = await t.query(api.agenda.operational.list, {
      ...listing,
      credential: staff,
      scope: "own",
    });
    expect(own.page).toMatchObject([
      {
        _id: id,
        responsavelId: ids.cook,
        responsavelNome: "Cozinheiro fictício",
        criadoPorNome: "Gerente fictício",
        version: 1,
      },
    ]);
    expect(
      (
        await t.query(api.agenda.operational.list, {
          ...listing,
          credential: stranger,
          scope: "own",
        })
      ).page,
    ).toEqual([]);
    const history = await t.query(api.agenda.operational.history, {
      ...access,
      taskId: id,
      paginationOpts: page,
    });
    expect(history.page).toMatchObject([
      { kind: "created", actorName: "Gerente fictício", version: 1 },
    ]);
    const event = await t.run((ctx) => ctx.db.query("agendaEvents").first());
    expect(event).toMatchObject({
      actorId: ids.manager,
      actorRole: "gerente",
      unit: "matriz",
    });
    expect(
      await t.run((ctx) => ctx.db.get(event!.actorSessionId)),
    ).toMatchObject({ operatorRef: ids.manager, baseRole: "gerente" });
    expect(JSON.stringify(history)).not.toContain("pinHash");
    expect(JSON.stringify(own)).not.toContain("credential");
    await expect(
      t.query(api.agenda.operational.history, {
        ...access,
        credential: stranger,
        taskId: id,
        paginationOpts: page,
      }),
    ).rejects.toThrow("Acesso negado");
  });
  it("nega sessão inválida, revogada, vencida e unidade não autorizada", async () => {
    const { t, input } = await fixture();
    await expect(
      t.mutation(api.agenda.operational.create, {
        ...input,
        credential: "0".repeat(64),
      }),
    ).rejects.toThrow("Não autenticado");
    await expect(
      t.query(api.agenda.operational.list, { ...listing, unit: "filial-1" }),
    ).rejects.toThrow("Acesso negado");
    await t.run(async (ctx) => {
      const session = (await ctx.db.query("operatorSessions").collect()).find(
        (row) => row.baseRole === "gerente",
      )!;
      await ctx.db.patch(session._id, { revokedAt: Date.now() });
    });
    await expect(t.query(api.agenda.operational.list, listing)).rejects.toThrow(
      "Não autenticado",
    );
    const expired = await fixture();
    await expired.t.run(async (ctx) => {
      const session = (await ctx.db.query("operatorSessions").collect()).find(
        (row) => row.baseRole === "gerente",
      )!;
      await ctx.db.patch(session._id, { expiresAt: Date.now() - 1 });
    });
    await expect(
      expired.t.mutation(api.agenda.operational.create, expired.input),
    ).rejects.toThrow("Não autenticado");
  });
  it("gerente só atribui a pessoas ativas da unidade; equipe não pode delegar", async () => {
    const { t, ids, input } = await fixture();
    await expect(
      t.mutation(api.agenda.operational.create, {
        ...input,
        responsavelId: ids.foreign,
      }),
    ).rejects.toThrow("Acesso negado");
    await expect(
      t.mutation(api.agenda.operational.create, {
        ...input,
        responsavelId: ids.inactive,
      }),
    ).rejects.toThrow("Acesso negado");
    await expect(
      t.mutation(api.agenda.operational.create, {
        ...input,
        credential: staff,
        responsavelId: ids.manager,
      }),
    ).rejects.toThrow("Acesso negado");
    await expect(
      t.query(api.agenda.operational.list, { ...listing, credential: staff }),
    ).rejects.toThrow("Acesso negado");
    expect(
      (
        await t.query(api.agenda.operational.collaborators, {
          ...access,
          credential: staff,
        })
      ).map((person) => person._id),
    ).toEqual([ids.cook]);
    const people = await t.query(api.agenda.operational.collaborators, access);
    expect(people.map((person) => person._id)).not.toContain(ids.foreign);
    expect(people.map((person) => person._id)).not.toContain(ids.inactive);
    expect(JSON.stringify(people)).not.toContain("isolated");
  });
  it("repetir operação não duplica tarefa nem histórico e payload diferente é rejeitado", async () => {
    const { t, input } = await fixture();
    const id = await t.mutation(api.agenda.operational.create, input);
    expect(await t.mutation(api.agenda.operational.create, input)).toBe(id);
    await expect(
      t.mutation(api.agenda.operational.create, {
        ...input,
        titulo: "Outra tarefa",
      }),
    ).rejects.toThrow("Operação alterada");
    const counts = await t.run(async (ctx) => [
      (await ctx.db.query("tarefasAgenda").collect()).length,
      (await ctx.db.query("agendaEvents").collect()).length,
    ]);
    expect(counts).toEqual([1, 1]);
  });
  it("ajuste auditado impede sobrescrita, reassinala sem apagar histórico e conclusão é idempotente", async () => {
    const { t, ids, input } = await fixture();
    const taskId = await t.mutation(api.agenda.operational.create, input);
    const update = {
      ...input,
      taskId,
      expectedVersion: 1,
      titulo: "Revisar estoque",
      responsavelId: ids.other,
      operationId: "test-update-257",
    };
    await t.mutation(api.agenda.operational.update, update);
    expect(await t.mutation(api.agenda.operational.update, update)).toBe(
      taskId,
    );
    await expect(
      t.mutation(api.agenda.operational.update, {
        ...update,
        operationId: "test-stale-update",
      }),
    ).rejects.toThrow("Compromisso alterado");
    expect(
      (
        await t.query(api.agenda.operational.list, {
          ...listing,
          credential: staff,
          scope: "own",
        })
      ).page,
    ).toEqual([]);
    await expect(
      t.mutation(api.agenda.operational.complete, {
        ...access,
        credential: staff,
        taskId,
        expectedVersion: 2,
        operationId: "test-unauthorized",
      }),
    ).rejects.toThrow("Acesso negado");
    const complete = {
      ...access,
      credential: stranger,
      taskId,
      expectedVersion: 2,
      operationId: "test-complete-257",
    };
    await t.mutation(api.agenda.operational.complete, complete);
    await t.mutation(api.agenda.operational.complete, complete);
    const history = await t.query(api.agenda.operational.history, {
      ...access,
      taskId,
      paginationOpts: page,
    });
    expect(history.page.map((event) => event.kind)).toEqual([
      "completed",
      "updated",
      "created",
    ]);
    expect(JSON.parse(history.page[1].before!)).toMatchObject({
      titulo: "Conferir estoque",
      responsavelNome: "Cozinheiro fictício",
    });
    expect(JSON.parse(history.page[1].after)).toMatchObject({
      titulo: "Revisar estoque",
      responsavelNome: "Outro fictício",
    });
  });
  it("valida data e horário antes da gravação e preserva tarefa legada sem versão", async () => {
    const { t, input } = await fixture();
    await expect(
      t.mutation(api.agenda.operational.create, {
        ...input,
        dataReferencia: "2026-02-30",
      }),
    ).rejects.toThrow("Data inválida");
    await expect(
      t.mutation(api.agenda.operational.create, { ...input, horario: "25:01" }),
    ).rejects.toThrow("Horário inválido");
    const taskId = await t.mutation(api.agenda.operational.create, input);
    await t.run(async (ctx) => {
      await ctx.db.patch(taskId, {
        version: undefined,
        alertaAtivo: true,
        despertadorAtivo: true,
        descricao: "Legado preservado",
      });
    });
    expect(
      (await t.query(api.agenda.operational.list, listing)).page[0].version,
    ).toBe(0);
    await t.mutation(api.agenda.operational.update, {
      ...input,
      taskId,
      expectedVersion: 0,
      operationId: "test-legacy-update",
    });
    expect(await t.run((ctx) => ctx.db.get(taskId))).toMatchObject({
      version: 1,
      alertaAtivo: true,
      despertadorAtivo: true,
      descricao: "Legado preservado",
    });
  });
});
