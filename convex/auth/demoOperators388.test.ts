import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import { makeFunctionReference } from "convex/server";
import schema from "../schema";
import { api } from "../_generated/api";
import { isStoredPin, storePin, verifyPin } from "./pins";

const modules = Object.fromEntries(
  Object.entries(import.meta.glob("/convex/**/*.{ts,js}")).map(
    ([path, load]) => [path.replace("/convex/", "./"), load],
  ),
);
const configure = makeFunctionReference<
  "mutation",
  { pinHashes: string[] },
  {
    created: number;
    people: { code: string; name: string; role: string; units: string[] }[];
  }
>("auth/operators:configureDemoOperators388");
const credential = "a".repeat(64);

describe("DEC388: exemplos administrativos locais sem sobrescrever usuários", () => {
  it("preserva usuários antigos, cria dez perfis, mantém postos, autentica oito dígitos e não duplica após renomear", async () => {
    const t = convexTest(schema, modules);
    const originalId = await t.run((ctx) =>
      ctx.db.insert("operators", {
        operatorId: "003",
        name: "Pessoa existente",
        role: "atendente",
        units: ["matriz"],
        active: true,
        pinHash: "pin_4826",
      }),
    );
    const original = await t.run((ctx) => ctx.db.get(originalId));
    const pinHashes = await Promise.all(
      Array.from({ length: 10 }, () => storePin("pin_12345678")),
    );
    const result = await t.mutation(configure, { pinHashes });
    expect(result.created).toBe(10);
    expect(result.people.filter((p) => p.role === "delivery")).toHaveLength(2);
    expect(
      result.people.every(
        (p) => Number(p.code) < 700 && p.units.join() === "matriz",
      ),
    ).toBe(true);
    expect(await t.run((ctx) => ctx.db.get(originalId))).toEqual(original);
    const rows = await t.run((ctx) => ctx.db.query("operators").collect());
    const demos = rows.filter((r) => r.createdBy === "DEC-CATALOGO-388");
    expect(new Set(demos.map((r) => r.pinHash)).size).toBe(10);
    for (const row of demos) {
      expect(isStoredPin(row.pinHash)).toBe(true);
      expect(await verifyPin("pin_12345678", row.pinHash)).toBe(true);
    }
    const assignments = await t.run((ctx) =>
      ctx.db.query("productionAssignments").collect(),
    );
    expect(assignments).toHaveLength(2);
    const production = assignments.find((r) =>
      r.functions?.includes("producao"),
    )!;
    expect(production.stations).toEqual([
      "tradicionais",
      "artesanais",
      "pizzas",
      "padaria",
    ]);
    expect(
      assignments.find((r) => r.functions?.includes("separacao"))?.stations,
    ).toEqual(["separacao"]);
    expect(
      assignments.every(
        (r) => !r.shareCatalog && !r.whatsappAttendance && !r.removeOrderItems,
      ),
    ).toBe(true);
    const worker = demos.find((r) => r.role === "producao")!;
    const logged = await t.mutation(api.auth.operators.loginOperator, {
      operatorId: worker.operatorId,
      pinHash: "pin_12345678",
      credential,
    });
    expect(logged.success).toBe(true);
    expect(
      await t.query(api.production.stations.access, {
        credential,
        unit: "matriz",
      }),
    ).toMatchObject({ stations: production.stations, manager: false });
    await expect(
      t.query(api.production.stations.access, { credential, unit: "filial-1" }),
    ).rejects.toThrow();
    await expect(
      t.mutation(api.operators.manage.createOperator, {
        credential,
        unit: "matriz",
        name: "Não autorizado",
        role: "gerente",
        pinHash: "pin_12345678",
      }),
    ).rejects.toThrow();
    const manager = demos.find((r) => r.role === "gerente")!;
    const managerCredential = "b".repeat(64);
    await t.mutation(api.auth.operators.loginOperator, {
      operatorId: manager.operatorId,
      pinHash: "pin_12345678",
      credential: managerCredential,
    });
    const created = await t.mutation(api.operators.manage.createOperator, {
      credential: managerCredential,
      unit: "matriz",
      name: "Novo exemplo",
      role: "caixa",
      pinHash: "pin_87654321",
    });
    expect(created.success).toBe(true);
    await t.mutation(api.operators.manage.resetOperatorPin, {
      credential: managerCredential,
      unit: "matriz",
      operatorId: created.operatorId,
      newPinHash: "pin_12345678",
    });
    await t.mutation(api.auth.pinReset.requestReset, {
      operatorId: worker.operatorId,
      newPinHash: "pin_87654321",
    });
    const pending = await t.run(async (ctx) =>
      (await ctx.db.query("pinResets").collect()).find(
        (reset) =>
          reset.operatorId === worker.operatorId && reset.status === "pending",
      ),
    );
    expect(isStoredPin(pending!.newPinHash)).toBe(true);
    expect(
      (
        await t.mutation(api.auth.pinReset.approveReset, {
          credential: managerCredential,
          unit: "matriz",
          resetId: pending!._id,
        })
      ).success,
    ).toBe(true);
    expect(
      (
        await t.mutation(api.auth.operators.loginOperator, {
          operatorId: worker.operatorId,
          pinHash: "pin_87654321",
          credential: "d".repeat(64),
        })
      ).success,
    ).toBe(true);
    await t.run((ctx) =>
      ctx.db.patch(worker._id, { name: "Nome posteriormente alterado" }),
    );
    const beforeRepeat = await t.run((ctx) =>
      ctx.db.query("operators").collect(),
    );
    expect((await t.mutation(configure, { pinHashes })).created).toBe(0);
    expect(await t.run((ctx) => ctx.db.query("operators").collect())).toEqual(
      beforeRepeat,
    );
    expect(
      (
        await t.mutation(api.auth.operators.loginOperator, {
          operatorId: "003",
          pinHash: "pin_4826",
          credential: "c".repeat(64),
        })
      ).success,
    ).toBe(true);
  }, 30_000);

  it("entrada inválida ou configuração parcial falha sem criar perfis", async () => {
    const t = convexTest(schema, modules);
    await expect(
      t.mutation(configure, { pinHashes: ["pin_1234"] }),
    ).rejects.toThrow("demo_configuration_invalid");
    expect(
      await t.run((ctx) => ctx.db.query("operators").collect()),
    ).toHaveLength(0);
    await t.run((ctx) =>
      ctx.db.insert("operators", {
        operatorId: "004",
        name: "Parcial",
        role: "caixa",
        units: ["matriz"],
        active: true,
        pinHash: "pin_4826",
        createdBy: "DEC-CATALOGO-388",
      }),
    );
    const pinHashes = Array.from(
      { length: 10 },
      (_, i) =>
        `pbkdf2_sha256$600000$${i.toString(16).padStart(32, "0")}$${"0".repeat(64)}`,
    );
    await expect(
      t.mutation(configure, { pinHashes: Array(10).fill(pinHashes[0]) }),
    ).rejects.toThrow("demo_configuration_invalid");
    await expect(t.mutation(configure, { pinHashes })).rejects.toThrow(
      "demo_configuration_conflict",
    );
    expect(
      await t.run((ctx) => ctx.db.query("operators").collect()),
    ).toHaveLength(1);
  });
});
