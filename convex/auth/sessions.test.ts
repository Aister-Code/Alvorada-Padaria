import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import { api, internal } from "../_generated/api";
import schema from "../schema";
import { operatorSessionDurationMs } from "./sessionUtils";

const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("./operators"),
  "./auth/sessions.ts": () => import("./sessions"),
  "./auth/pinReset.ts": () => import("./pinReset"),
  "./operators/manage.ts": () => import("../operators/manage"),
  "./admin/index.ts": () => import("../admin/index"),
};
const credential = "a".repeat(64);
const otherCredential = "b".repeat(64);
const pinHash = "pin_4826"; // Isolated fixture, never a live account.

async function fixture() {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const manager = await ctx.db.insert("operators", {
      operatorId: "010",
      name: "Gerente teste",
      role: "gerente",
      pinHash,
      units: ["matriz"],
      active: true,
    });
    const cashier = await ctx.db.insert("operators", {
      operatorId: "011",
      name: "Caixa teste",
      role: "caixa",
      pinHash,
      units: ["matriz"],
      active: true,
    });
    const branch = await ctx.db.insert("operators", {
      operatorId: "012",
      name: "Filial teste",
      role: "atendente",
      pinHash,
      units: ["filial-1"],
      active: true,
    });
    return { manager, cashier, branch };
  });
  return { t, ids };
}
async function login(
  t: Awaited<ReturnType<typeof fixture>>["t"],
  operatorId = "010",
  token = credential,
) {
  return t.mutation(api.auth.operators.loginOperator, {
    operatorId,
    pinHash,
    credential: token,
  });
}
const managerArgs = { credential, unit: "matriz" };
beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

describe("DEC-CATALOGO-239: sessão e autorização operacional", () => {
  it("agenda invalidação durável e registra expiração uma única vez, sem apagar o histórico", async () => {
    const { t } = await fixture();
    await login(t);
    const row = await t.run((ctx) => ctx.db.query("operatorSessions").first());
    if (!row) throw Error("expected_session");
    const jobs = await t.run((ctx) =>
      ctx.db.system.query("_scheduled_functions").collect(),
    );
    expect(jobs).toHaveLength(1);
    expect(jobs[0].scheduledTime).toBe(row.expiresAt);
    await t.mutation(internal.auth.sessions.expire, { sessionId: row._id });
    expect(
      await t.query(api.auth.sessions.read, { credential }),
    ).not.toBeNull();
    vi.setSystemTime(row.expiresAt);
    await t.mutation(internal.auth.sessions.expire, { sessionId: row._id });
    await t.mutation(internal.auth.sessions.expire, { sessionId: row._id });
    expect(await t.query(api.auth.sessions.read, { credential })).toBeNull();
    const events = await t.run((ctx) =>
      ctx.db.query("operatorAccessEvents").collect(),
    );
    expect(events.find((e) => e.action === "session_expired")).toMatchObject({
      actor: { kind: "system", id: "session_expiration" },
      targetOperatorId: "010",
    });
    expect(events.filter((e) => e.action === "session_expired")).toHaveLength(
      1,
    );
    expect(events.filter((e) => e.action === "session_created")).toHaveLength(
      1,
    );
  });
  it("emite 12 horas, guarda digest e não retorna PIN/credencial nos dados ou eventos", async () => {
    const { t } = await fixture();
    const before = Date.now();
    const result = await login(t);
    expect(result.success).toBe(true);
    if (!result.success || !("session" in result))
      throw Error("expected_login");
    expect(result.session.expiresAt - result.session.createdAt).toBe(
      12 * 60 * 60 * 1000,
    );
    expect(result.session.createdAt).toBeGreaterThanOrEqual(before);
    const rows = await t.run((ctx) =>
      ctx.db.query("operatorSessions").collect(),
    );
    expect(rows[0].credentialHash).not.toBe(credential);
    expect(rows[0].credentialHash).toMatch(/^[a-f0-9]{64}$/);
    const events = await t.run((ctx) =>
      ctx.db.query("operatorAccessEvents").collect(),
    );
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      actor: { kind: "operator", id: "010", baseRole: "gerente" },
      action: "session_created",
    });
    for (const secret of [credential, pinHash, "credentialHash", "pinHash"])
      expect(JSON.stringify({ result, events })).not.toContain(secret);
  });

  it.each(["wrong_pin", "inactive", "missing"])(
    "não cria sessão com %s",
    async (condition) => {
      const { t, ids } = await fixture();
      if (condition === "inactive")
        await t.run((ctx) => ctx.db.patch(ids.manager, { active: false }));
      const result = await t.mutation(api.auth.operators.loginOperator, {
        operatorId: condition === "missing" ? "099" : "010",
        pinHash: condition === "wrong_pin" ? "pin_0001" : pinHash,
        credential,
      });
      expect(result.success).toBe(false);
      expect(
        await t.run((ctx) => ctx.db.query("operatorSessions").collect()),
      ).toHaveLength(0);
    },
  );

  it("rejeita credencial inválida sem abrir sessão", async () => {
    const { t } = await fixture();
    await expect(login(t, "010", "short")).rejects.toThrow();
    expect(
      await t.run((ctx) => ctx.db.query("operatorSessions").collect()),
    ).toHaveLength(0);
  });

  it("consulta e ações não prorrogam prazo; vence exatamente no limite do servidor", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-04T12:00:00Z"));
    const { t } = await fixture();
    await login(t);
    const initial = await t.query(api.auth.sessions.read, { credential });
    vi.setSystemTime(Date.now() + operatorSessionDurationMs - 1);
    expect(await t.query(api.auth.sessions.read, { credential })).toEqual(
      initial,
    );
    await t.query(api.operators.manage.listOperatorsByUnit, managerArgs);
    vi.setSystemTime(Date.now() + 1);
    expect(await t.query(api.auth.sessions.read, { credential })).toBeNull();
    await expect(
      t.query(api.operators.manage.listOperatorsByUnit, managerArgs),
    ).rejects.toThrow();
    const row = await t.run((ctx) => ctx.db.query("operatorSessions").first());
    expect(row?.expiresAt).toBe(initial?.expiresAt);
  });

  it("novo login tem credencial/prazo próprios; token anterior nunca pode ser reutilizado", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(1800000000000);
    const { t } = await fixture();
    const first = await login(t);
    vi.setSystemTime(Date.now() + 3600000);
    await t.mutation(api.auth.sessions.revoke, { credential });
    await expect(login(t)).rejects.toThrow();
    const second = await login(t, "010", otherCredential);
    if (!("session" in first) || !("session" in second))
      throw Error("expected_login");
    expect(second.session.expiresAt).toBe(first.session.expiresAt + 3600000);
    expect(await t.query(api.auth.sessions.read, { credential })).toBeNull();
  });

  it("Sair revoga somente a própria sessão, é idempotente e preserva usuários", async () => {
    const { t } = await fixture();
    await login(t);
    await login(t, "011", otherCredential);
    const users = await t.run((ctx) => ctx.db.query("operators").collect());
    await t.mutation(api.auth.sessions.revoke, { credential });
    await t.mutation(api.auth.sessions.revoke, { credential });
    expect(await t.query(api.auth.sessions.read, { credential })).toBeNull();
    expect(
      await t.query(api.auth.sessions.read, { credential: otherCredential }),
    ).not.toBeNull();
    expect(await t.run((ctx) => ctx.db.query("operators").collect())).toEqual(
      users,
    );
    expect(
      (
        await t.run((ctx) => ctx.db.query("operatorAccessEvents").collect())
      ).filter((e) => e.action === "session_revoked"),
    ).toHaveLength(1);
  });

  it("credencial desconhecida não identifica outro operador", async () => {
    const { t } = await fixture();
    await login(t);
    expect(
      await t.query(api.auth.sessions.read, { credential: otherCredential }),
    ).toBeNull();
    await expect(
      t.query(api.operators.manage.listOperatorsByUnit, {
        ...managerArgs,
        credential: otherCredential,
      }),
    ).rejects.toThrow();
    await t.mutation(api.auth.sessions.revoke, { credential: otherCredential });
    expect(
      await t.query(api.auth.sessions.read, { credential }),
    ).not.toBeNull();
  });

  it("IDs/perfis/unidades extras não substituem autenticação", async () => {
    const { t } = await fixture();
    const forged = { sessionOperatorId: "010", unit: "matriz" };
    await expect(
      t.query(api.operators.manage.listOperatorsByUnit, forged as never),
    ).rejects.toThrow();
    await expect(
      t.mutation(api.operators.manage.resetOperatorPin, {
        ...forged,
        operatorId: "011",
        newPinHash: "pin_1000",
      } as never),
    ).rejects.toThrow();
    await login(t);
    await expect(
      t.query(api.auth.sessions.read, { credential, role: "gerente" } as never),
    ).rejects.toThrow();
  });

  it("gerente consulta somente unidade autorizada e recebe DTO sem PIN", async () => {
    const { t } = await fixture();
    await login(t);
    const visible = await t.query(
      api.operators.manage.listOperatorsByUnit,
      managerArgs,
    );
    expect(visible.map((op) => op.operatorId)).toEqual(["010", "011"]);
    expect(JSON.stringify(visible)).not.toContain("pinHash");
    expect(
      await t.query(api.operators.manage.getOperatorById, {
        ...managerArgs,
        operatorId: "012",
      }),
    ).toBeNull();
    await expect(
      t.query(api.operators.manage.listOperatorsByUnit, {
        ...managerArgs,
        unit: "filial-1",
      }),
    ).rejects.toThrow();
    await expect(
      t.query(api.operators.manage.listOperatorsByUnit, {
        ...managerArgs,
        unit: "",
      }),
    ).rejects.toThrow();
  });

  it("caixa e conta de sistema não recebem poderes de gerente", async () => {
    const { t } = await fixture();
    await login(t, "011");
    await expect(
      t.query(api.operators.manage.listOperatorsByUnit, managerArgs),
    ).rejects.toThrow();
    await expect(
      t.mutation(api.operators.manage.createOperator, {
        ...managerArgs,
        name: "Teste",
        role: "caixa",
        pinHash,
      }),
    ).rejects.toThrow();
    await t.run((ctx) =>
      ctx.db.insert("operators", {
        operatorId: "700",
        name: "Sistema",
        role: "superadmin",
        pinHash,
        units: ["*"],
        active: true,
      }),
    );
    await login(t, "700", otherCredential);
    await expect(
      t.query(api.operators.manage.listOperatorsByUnit, {
        ...managerArgs,
        credential: otherCredential,
      }),
    ).rejects.toThrow();
  });

  it("criação/edição têm autor real e antes/depois, sem segredos", async () => {
    const { t } = await fixture();
    await login(t);
    const created = await t.mutation(api.operators.manage.createOperator, {
      ...managerArgs,
      name: "Novo teste",
      role: "caixa",
      pinHash,
    });
    await t.mutation(api.operators.manage.updateOperator, {
      ...managerArgs,
      operatorId: created.operatorId,
      name: "Nome ajustado",
      role: "atendente",
    });
    const events = await t.run((ctx) =>
      ctx.db.query("operatorAccessEvents").collect(),
    );
    expect(events.at(-1)).toMatchObject({
      actor: { id: "010", baseRole: "gerente" },
      mode: "gerencia",
      unit: "matriz",
      action: "operator_updated",
      before: { name: "Novo teste", role: "caixa" },
      after: { name: "Nome ajustado", role: "atendente" },
    });
    expect(JSON.stringify(events)).not.toContain(pinHash);
  });

  it("inativação seguida de reativação não ressuscita sessão anterior", async () => {
    const { t } = await fixture();
    await login(t);
    await login(t, "011", otherCredential);
    await t.mutation(api.operators.manage.setOperatorActive, {
      ...managerArgs,
      operatorId: "011",
      active: false,
    });
    expect(
      await t.query(api.auth.sessions.read, { credential: otherCredential }),
    ).toBeNull();
    await t.mutation(api.operators.manage.setOperatorActive, {
      ...managerArgs,
      operatorId: "011",
      active: true,
    });
    expect(
      await t.query(api.auth.sessions.read, { credential: otherCredential }),
    ).toBeNull();
    await expect(
      t.mutation(api.operators.manage.setOperatorActive, {
        ...managerArgs,
        operatorId: "010",
        active: false,
      }),
    ).rejects.toThrow();
  });

  it("mudança de perfil e perda de unidade bloqueiam sessões/ações", async () => {
    const { t, ids } = await fixture();
    await login(t);
    await login(t, "011", otherCredential);
    await t.mutation(api.operators.manage.updateOperator, {
      ...managerArgs,
      operatorId: "011",
      name: "Caixa teste",
      role: "atendente",
    });
    expect(
      await t.query(api.auth.sessions.read, { credential: otherCredential }),
    ).toBeNull();
    await t.run((ctx) => ctx.db.patch(ids.manager, { units: ["filial-1"] }));
    expect(await t.query(api.auth.sessions.read, { credential })).toBeNull();
    await expect(
      t.query(api.operators.manage.listOperatorsByUnit, managerArgs),
    ).rejects.toThrow();
  });

  it("PIN alterado invalida a sessão antiga e permite novo login somente com o PIN atualizado", async () => {
    const { t } = await fixture();
    await login(t);
    await login(t, "011", otherCredential);
    await t.mutation(api.operators.manage.resetOperatorPin, {
      ...managerArgs,
      operatorId: "011",
      newPinHash: "pin_5371",
    });
    expect(
      await t.query(api.auth.sessions.read, { credential: otherCredential }),
    ).toBeNull();
    expect((await login(t, "011", "c".repeat(64))).success).toBe(false);
    expect(
      (
        await t.mutation(api.auth.operators.loginOperator, {
          operatorId: "011",
          pinHash: "pin_5371",
          credential: "d".repeat(64),
        })
      ).success,
    ).toBe(true);
  });

  it("pedido público de redefinição não muda PIN nem sessão sem aprovação autenticada", async () => {
    const { t } = await fixture();
    await login(t);
    await login(t, "011", otherCredential);
    await t.mutation(api.auth.pinReset.requestReset, {
      operatorId: "011",
      newPinHash: "pin_5371",
    });
    const reset = await t.run((ctx) => ctx.db.query("pinResets").first());
    if (!reset) throw Error("expected_reset");
    await expect(t.query(api.auth.pinReset.listPending, {})).rejects.toThrow();
    await expect(
      t.mutation(api.auth.pinReset.approveReset, { resetId: reset._id }),
    ).rejects.toThrow();
    await expect(
      t.mutation(api.auth.pinReset.rejectReset, { resetId: reset._id }),
    ).rejects.toThrow();
    expect(
      await t.query(api.auth.sessions.read, { credential: otherCredential }),
    ).not.toBeNull();
    const visible = await t.query(api.auth.pinReset.listPending, managerArgs);
    expect(JSON.stringify(visible)).not.toContain("newPinHash");
    await t.mutation(api.auth.pinReset.approveReset, {
      ...managerArgs,
      resetId: reset._id,
    });
    expect(
      await t.query(api.auth.sessions.read, { credential: otherCredential }),
    ).toBeNull();
    expect(
      (
        await t.mutation(api.auth.pinReset.approveReset, {
          ...managerArgs,
          resetId: reset._id,
        })
      ).success,
    ).toBe(false);
  });

  it("redefinição de outra unidade fica oculta e não pode ser aprovada/recusada", async () => {
    const { t } = await fixture();
    await login(t);
    await t.mutation(api.auth.pinReset.requestReset, {
      operatorId: "012",
      newPinHash: "pin_5371",
    });
    const reset = await t.run((ctx) => ctx.db.query("pinResets").first());
    if (!reset) throw Error("expected_reset");
    expect(await t.query(api.auth.pinReset.listPending, managerArgs)).toEqual(
      [],
    );
    for (const ref of [
      api.auth.pinReset.approveReset,
      api.auth.pinReset.rejectReset,
    ])
      await expect(
        t.mutation(ref, { ...managerArgs, resetId: reset._id }),
      ).rejects.toThrow();
  });

  it("recusa autenticada preserva o PIN/sessão e registra o responsável", async () => {
    const { t } = await fixture();
    await login(t);
    await login(t, "011", otherCredential);
    await t.mutation(api.auth.pinReset.requestReset, {
      operatorId: "011",
      newPinHash: "pin_5371",
    });
    const reset = await t.run((ctx) => ctx.db.query("pinResets").first());
    if (!reset) throw Error("expected_reset");
    await t.mutation(api.auth.pinReset.rejectReset, {
      ...managerArgs,
      resetId: reset._id,
    });
    expect(
      await t.query(api.auth.sessions.read, { credential: otherCredential }),
    ).not.toBeNull();
    expect(
      (await t.run((ctx) => ctx.db.query("operatorAccessEvents").collect())).at(
        -1,
      ),
    ).toMatchObject({ action: "pin_reset_rejected", actor: { id: "010" } });
  });

  it("provedor administrativo continua separado: somente superadmin e respostas sem PIN", async () => {
    const { t } = await fixture();
    await login(t, "011", otherCredential);
    const provider = t.withIdentity({
      subject: "support",
      tokenIdentifier: "provider-test",
    });
    const user = await t.run((ctx) =>
      ctx.db.insert("users", {
        tokenIdentifier: "provider-test",
        role: "user",
      }),
    );
    await expect(
      provider.query(api.admin.index.listOperators, {}),
    ).rejects.toThrow();
    await t.run((ctx) => ctx.db.patch(user, { role: "superadmin" }));
    expect(
      JSON.stringify(await provider.query(api.admin.index.listOperators, {})),
    ).not.toContain("pinHash");
    await provider.mutation(api.admin.index.resetOperatorPin, {
      operatorId: "011",
      newPin: "5371",
    });
    expect(
      await t.query(api.auth.sessions.read, { credential: otherCredential }),
    ).toBeNull();
    await expect(
      provider.query(api.operators.manage.listOperatorsByUnit, {
        ...managerArgs,
        credential: "c".repeat(64),
      }),
    ).rejects.toThrow();
  });
});
