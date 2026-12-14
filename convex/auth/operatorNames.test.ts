import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { internal } from "../_generated/api";

const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("./operators"),
};
async function fixture() {
  const t = convexTest(schema, modules);
  await t.run(async (ctx) => {
    for (const [code, name, role, units] of [
      ["001", "Gerente", "gerente", ["matriz", "filial-1"]],
      ["002", "Caixa", "caixa", ["matriz"]],
      ["700", "RondônIA Dev", "superadmin", ["*"]],
      ["003", "Atendente", "atendente", ["matriz"]],
    ] as const)
      await ctx.db.insert("operators", {
        operatorId: code,
        name,
        role,
        units: [...units],
        active: true,
        pinHash: "pin_4826",
        authVersion: 3,
      });
  });
  return t;
}
describe("DEC-CATALOGO-264: configuração dos nomes aprovados", () => {
  it("renomeia só os três cadastros e preserva identidade, acesso e histórico", async () => {
    const t = await fixture();
    const before = await t.run((ctx) => ctx.db.query("operators").collect());
    expect(
      await t.mutation(internal.auth.operators.renameApprovedOperators, {}),
    ).toEqual({ changed: 3 });
    const after = await t.run((ctx) => ctx.db.query("operators").collect());
    for (const previous of before) {
      const current = after.find((row) => row._id === previous._id)!;
      const {
        name: beforeName,
        updatedAt: beforeDate,
        ...beforeRest
      } = previous;
      const { name, updatedAt, ...afterRest } = current;
      expect(afterRest).toEqual(beforeRest);
      expect(name).toBe(
        (
          { "001": "Ruth", "002": "Jailson", "700": "Admin" } as Record<
            string,
            string
          >
        )[previous.operatorId] ?? beforeName,
      );
      if (previous.operatorId === "003") expect(updatedAt).toBe(beforeDate);
    }
    const events = await t.run((ctx) =>
      ctx.db.query("operatorAccessEvents").collect(),
    );
    expect(events).toHaveLength(3);
    expect(events.map((event) => event.targetOperatorId).sort()).toEqual([
      "001",
      "002",
      "700",
    ]);
    expect(
      events.every(
        (event) =>
          event.actor.kind === "system" &&
          event.actor.id === "DEC-CATALOGO-264" &&
          event.before &&
          event.after,
      ),
    ).toBe(true);
    expect(
      events.every((event) => !JSON.stringify(event).includes("pin_4826")),
    ).toBe(true);
    expect(
      await t.mutation(internal.auth.operators.renameApprovedOperators, {}),
    ).toEqual({ changed: 0 });
    expect(
      await t.run((ctx) => ctx.db.query("operatorAccessEvents").collect()),
    ).toEqual(events);
    expect(await t.run((ctx) => ctx.db.query("operators").collect())).toEqual(
      after,
    );
  });
  it.each(["missing", "name", "role"])(
    "recusa conflito %s sem alterar nenhum cadastro",
    async (conflict) => {
      const t = await fixture();
      await t.run(async (ctx) => {
        const operator = await ctx.db
          .query("operators")
          .withIndex("by_operatorId", (q) => q.eq("operatorId", "700"))
          .unique();
        if (!operator) throw Error("fixture_missing");
        if (conflict === "missing") await ctx.db.delete(operator._id);
        else
          await ctx.db.patch(
            operator._id,
            conflict === "name"
              ? { name: "Outro cadastro" }
              : { role: "caixa" },
          );
      });
      const before = await t.run((ctx) => ctx.db.query("operators").collect());
      await expect(
        t.mutation(internal.auth.operators.renameApprovedOperators, {}),
      ).rejects.toThrow("operator_configuration_conflict");
      expect(await t.run((ctx) => ctx.db.query("operators").collect())).toEqual(
        before,
      );
      expect(
        await t.run((ctx) => ctx.db.query("operatorAccessEvents").collect()),
      ).toEqual([]);
    },
  );
  it("bootstraps futuros também usam os nomes aprovados", async () => {
    const t = convexTest(schema, modules);
    await t.mutation(internal.auth.operators.seedOperators, {});
    await t.mutation(internal.auth.operators.ensureSystemOperators, {});
    expect(
      (await t.run((ctx) => ctx.db.query("operators").collect()))
        .map((row) => [row.operatorId, row.name])
        .sort(),
    ).toEqual([
      ["001", "Ruth"],
      ["002", "Jailson"],
      ["003", "Atendente"],
      ["700", "Admin"],
    ]);
  });
});
