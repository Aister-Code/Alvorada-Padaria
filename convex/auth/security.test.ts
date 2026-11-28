import { afterEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import { api, internal } from "../_generated/api";
import schema from "../schema";
import { isStoredPin, verifyPin } from "./pins";
import { sessionDigest } from "./sessionUtils";
import { initialMerchandising } from "../catalog/merchandisingUtils";
const modules = Object.fromEntries(
  Object.entries(import.meta.glob("/convex/**/*.{ts,js}")).map(
    ([path, load]) => [path.replace("/convex/", "./"), load],
  ),
);
const credential = "e".repeat(64);
async function fixture(role = "gerente", unit = "matriz") {
  const t = convexTest(schema, modules);
  const id = await t.run(async (ctx) => {
    const id = await ctx.db.insert("operators", {
      operatorId: "010",
      name: "Teste",
      role,
      units: [unit],
      active: true,
      pinHash: "pin_4826",
      authVersion: 3,
    });
    await ctx.db.insert("operatorSessions", {
      credentialHash: await sessionDigest(credential),
      operatorRef: id,
      baseRole: role,
      units: [unit],
      authVersion: 3,
      createdAt: Date.now(),
      expiresAt: Date.now() + 12 * 60 * 60 * 1000,
    });
    return id;
  });
  return { t, id };
}
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});
describe("DEC-CATALOGO-285: entradas de autenticação", () => {
  it("migração interna prova o PIN e preserva campos, sessão e prazo; é idempotente", async () => {
    const { t, id } = await fixture();
    const original = await t.run((ctx) => ctx.db.get(id));
    const session = await t.query(api.auth.sessions.read, { credential });
    const reset = await t.run((ctx) =>
      ctx.db.insert("pinResets", {
        operatorId: "010",
        newPinHash: "pin_5371",
        status: "pending",
      }),
    );
    expect(
      await t.mutation(internal.auth.operators.migratePinStorage, {
        apply: false,
      }),
    ).toEqual({ apply: false, operatorsChanged: 1, resetsChanged: 1 });
    expect(await t.run((ctx) => ctx.db.get(id))).toEqual(original);
    expect(
      await t.mutation(internal.auth.operators.migratePinStorage, {
        apply: true,
      }),
    ).toEqual({ apply: true, operatorsChanged: 1, resetsChanged: 0 });
    expect(
      await t.mutation(internal.auth.operators.migratePinStorage, {
        apply: true,
      }),
    ).toEqual({ apply: true, operatorsChanged: 0, resetsChanged: 1 });
    const upgraded = await t.run((ctx) => ctx.db.get(id));
    expect(upgraded).toEqual({ ...original, pinHash: expect.any(String) });
    expect(await verifyPin("pin_4826", upgraded!.pinHash)).toBe(true);
    expect(await t.query(api.auth.sessions.read, { credential })).toEqual(
      session,
    );
    const pending = await t.run((ctx) => ctx.db.get(reset));
    expect(pending).toMatchObject({ authVersion: 3, status: "pending" });
    expect(await verifyPin("pin_5371", pending!.newPinHash)).toBe(true);
    expect(
      await t.mutation(internal.auth.operators.migratePinStorage, {
        apply: true,
      }),
    ).toEqual({ apply: true, operatorsChanged: 0, resetsChanged: 0 });
    const events = await t.run((ctx) =>
      ctx.db.query("operatorAccessEvents").collect(),
    );
    expect(events).toHaveLength(1);
    expect(JSON.stringify(events)).not.toMatch(
      /pinHash|newPinHash|pin_4826|pin_5371/,
    );
  });
  it("formato desconhecido interrompe migração sem alterar nenhuma conta", async () => {
    const { t, id } = await fixture();
    await t.run((ctx) => ctx.db.patch(id, { pinHash: "unknown" }));
    await expect(
      t.mutation(internal.auth.operators.migratePinStorage, { apply: true }),
    ).rejects.toThrow();
    expect((await t.run((ctx) => ctx.db.get(id)))!.pinHash).toBe("unknown");
  });
  it("consulta anterior ao login entrega somente nome e oculta inativos/entrada inválida", async () => {
    const { t, id } = await fixture();
    expect(
      await t.query(api.venda.operadores.resolveOperatorConvexId, {
        operatorId: "010",
      }),
    ).toEqual({ name: "Teste" });
    expect(
      await t.query(api.venda.operadores.resolveOperatorConvexId, {
        operatorId: "unknown",
      }),
    ).toBeNull();
    await t.run((ctx) => ctx.db.patch(id, { active: false }));
    expect(
      await t.query(api.venda.operadores.resolveOperatorConvexId, {
        operatorId: "010",
      }),
    ).toBeNull();
  });
  it("recusa é uniforme para ausente, inativo, PIN incorreto, hash reutilizado e malformado", async () => {
    const { t, id } = await fixture();
    const args = {
      operatorId: "010",
      pinHash: "pin_0001",
      credential: "f".repeat(64),
    };
    const refusal = await t.mutation(api.auth.operators.loginOperator, args);
    expect(
      await t.mutation(api.auth.operators.loginOperator, {
        ...args,
        operatorId: "099",
      }),
    ).toEqual(refusal);
    expect(
      await t.mutation(api.auth.operators.loginOperator, {
        ...args,
        pinHash: "arbitrary",
      }),
    ).toEqual(refusal);
    await t.mutation(internal.auth.operators.migratePinStorage, {
      apply: true,
    });
    const hash = (await t.run((ctx) => ctx.db.get(id)))!.pinHash;
    expect(
      await t.mutation(api.auth.operators.loginOperator, {
        ...args,
        pinHash: hash,
      }),
    ).toEqual(refusal);
    await t.run((ctx) => ctx.db.patch(id, { active: false }));
    expect(
      await t.mutation(api.auth.operators.loginOperator, {
        ...args,
        pinHash: "pin_4826",
      }),
    ).toEqual(refusal);
    expect(
      await t.run((ctx) => ctx.db.query("operatorSessions").collect()),
    ).toHaveLength(1);
  });
  it("repetição pública não substitui a redefinição pendente nem muda o PIN", async () => {
    const { t, id } = await fixture();
    await t.mutation(api.auth.pinReset.requestReset, {
      operatorId: "010",
      newPinHash: "pin_5371",
    });
    const reset = await t.run((ctx) => ctx.db.query("pinResets").first());
    expect(isStoredPin(reset!.newPinHash)).toBe(true);
    await t.mutation(api.auth.pinReset.requestReset, {
      operatorId: "010",
      newPinHash: "pin_5371",
    });
    await expect(
      t.mutation(api.auth.pinReset.requestReset, {
        operatorId: "010",
        newPinHash: "pin_2938",
      }),
    ).rejects.toThrow();
    expect(await t.run((ctx) => ctx.db.query("pinResets").collect())).toEqual([
      reset,
    ]);
    expect((await t.run((ctx) => ctx.db.get(id)))!.pinHash).toBe("pin_4826");
  });
  it.each(["changed", "inactive"])(
    "não aprova solicitação sobre colaborador %s",
    async (condition) => {
      const { t, id } = await fixture();
      await t.run((ctx) =>
        ctx.db.insert("operators", {
          operatorId: "011",
          name: "Caixa",
          role: "caixa",
          active: true,
          units: ["matriz"],
          pinHash: "pin_4826",
          authVersion: 3,
        }),
      );
      await t.mutation(api.auth.pinReset.requestReset, {
        operatorId: "011",
        newPinHash: "pin_5371",
      });
      const reset = await t.run((ctx) => ctx.db.query("pinResets").first());
      const target = await t.run((ctx) =>
        ctx.db
          .query("operators")
          .withIndex("by_operatorId", (q) => q.eq("operatorId", "011"))
          .unique(),
      );
      await t.run((ctx) =>
        ctx.db.patch(
          target!._id,
          condition === "changed" ? { authVersion: 4 } : { active: false },
        ),
      );
      expect(
        await t.mutation(api.auth.pinReset.approveReset, {
          credential,
          unit: "matriz",
          resetId: reset!._id,
        }),
      ).toEqual({ success: false });
      expect((await t.run((ctx) => ctx.db.get(target!._id)))!.pinHash).toBe(
        "pin_4826",
      );
      expect(await t.run((ctx) => ctx.db.get(id))).not.toBeNull();
    },
  );
  it("usuário comum do provedor não pode se promover no bootstrap", async () => {
    const { t } = await fixture();
    const user = await t.run((ctx) =>
      ctx.db.insert("users", {
        tokenIdentifier: "provider-test",
        role: "user",
      }),
    );
    await expect(
      t
        .withIdentity({ subject: "test", tokenIdentifier: "provider-test" })
        .mutation(api.admin.index.bootstrapSuperAdmin, {}),
    ).rejects.toThrow();
    expect((await t.run((ctx) => ctx.db.get(user)))!.role).toBe("user");
  });
  const operations = [
    {
      ref: api.catalog.attendance.save,
      values: {
        contacts: [{ name: "Principal", phone: "5569992720689" }],
        activeIndex: 0,
      },
    },
    {
      ref: api.catalog.attendance.saveMerchandising,
      values: {
        merchandising: {
          ...initialMerchandising,
          dayPriorityKeys: [],
          nightPriorityKeys: [],
        },
      },
    },
    {
      ref: api.catalog.highlights.save,
      values: { categoryLimits: [], manualTags: [] },
    },
    {
      ref: api.catalog.highlights.startCounting,
      values: { action: "start" as const },
    },
  ];
  it.each(operations)(
    "configuração $ref exige sessão Matriz e PIN do próprio gerente",
    async ({ ref, values }) => {
      const { t } = await fixture();
      const args = {
        credential,
        unit: "matriz",
        operatorId: "010",
        pinHash: "pin_4826",
        ...values,
      };
      for (const patch of [
        { credential: "a".repeat(64) },
        { unit: "filial-1" },
        { operatorId: "011" },
        { pinHash: "pin_2938" },
      ])
        await expect(
          t.mutation(ref, { ...args, ...patch } as never),
        ).rejects.toThrow();
      await t.mutation(internal.auth.operators.migratePinStorage, {
        apply: true,
      });
      await expect(t.mutation(ref, args as never)).resolves.toBeDefined();
    },
  );
  it.each(["caixa", "superadmin"])(
    "configuração não concede poderes gerenciais ao perfil %s",
    async (role) => {
      const { t } = await fixture(role);
      await expect(
        t.mutation(api.catalog.attendance.save, {
          credential,
          unit: "matriz",
          operatorId: "010",
          pinHash: "pin_4826",
          contacts: [{ name: "Principal", phone: "5569992720689" }],
          activeIndex: 0,
        }),
      ).rejects.toThrow();
    },
  );
});
