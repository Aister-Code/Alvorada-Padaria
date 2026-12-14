import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
import { hasOperationalRole, isManagerRole } from "../auth/rolePermissions";
const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./production/stations.ts": () => import("./stations"),
  "./auth/sessions.ts": () => import("../auth/sessions"),
};
const token = "b".repeat(64),
  managerToken = "a".repeat(64),
  nonce = (n: number) => n.toString(16).padStart(64, "0");
describe("DEC-CATALOGO-311 funções acumuladas", () => {
  it("uma autorização de caixa em uma unidade não concede gerência nem caixa em outra", () => {
    const actor = {
      role: "estoque",
      functionsByUnit: [{ unit: "matriz", functions: ["caixa", "producao"] }],
    };
    expect(hasOperationalRole(actor, ["caixa"], "matriz")).toBe(true);
    expect(hasOperationalRole(actor, ["caixa"], "filial")).toBe(false);
    expect(hasOperationalRole(actor, ["gerente"], "matriz")).toBe(false);
    expect(isManagerRole(actor.role)).toBe(false);
  });
  it("gera funções na mesma sessão e revoga sem mudar PIN, role ou sessão", async () => {
    const t = convexTest(schema, modules);
    const person = await t.run(async (ctx) => {
      const manager = await ctx.db.insert("operators", {
        operatorId: "GM311",
        name: "Gerente",
        role: "gerente",
        units: ["matriz"],
        pinHash: "unchanged",
        active: true,
      });
      const person = await ctx.db.insert("operators", {
        operatorId: "PF311",
        name: "Funcionário",
        role: "producao",
        units: ["matriz"],
        pinHash: "unchanged",
        active: true,
      });
      for (const [operatorRef, credential, role] of [
        [manager, managerToken, "gerente"],
        [person, token, "producao"],
      ] as const)
        await ctx.db.insert("operatorSessions", {
          operatorRef,
          credentialHash: await sessionDigest(credential),
          baseRole: role,
          units: ["matriz"],
          authVersion: 0,
          createdAt: Date.now(),
          expiresAt: Date.now() + 60000,
        });
      return person;
    });
    const before = await t.run((ctx) => ctx.db.get(person));
    const args = {
      credential: managerToken,
      unit: "matriz",
      operatorRef: person,
      stations: ["tradicionais", "separacao"] as ("tradicionais" | "separacao")[],
      functions: ["caixa", "separacao"] as ("caixa" | "separacao")[],
      expectedVersion: 0,
      requestId: nonce(1),
    };
    await t.mutation(api.production.stations.save, args);
    const access = await t.query(api.auth.sessions.read, { credential: token });
    expect(access?.operator.functionsByUnit[0].functions).toEqual([
      "caixa",
      "separacao",
    ]);
    expect(
      (
        await t.query(api.production.stations.access, {
          credential: token,
          unit: "matriz",
        })
      ).stations,
    ).toEqual(["tradicionais", "separacao"]);
    await t.mutation(api.production.stations.save, {
      ...args,
      functions: [],
      stations: [],
      expectedVersion: 1,
      requestId: nonce(2),
    });
    expect(
      (await t.query(api.auth.sessions.read, { credential: token }))?.operator
        .functionsByUnit[0].functions,
    ).toEqual([]);
    expect(await t.run((ctx) => ctx.db.get(person))).toEqual(before);
  });
});

it("DEC673 só a proprietária libera funções da gerência, com escopo por unidade", async () => {
  const t = convexTest(schema, modules);
  const ownerToken = "c".repeat(64);
  const [owner, manager] = await t.run(async (ctx) => {
    async function add(code: string, role: "proprietaria" | "gerente", credential: string) {
      const operatorRef = await ctx.db.insert("operators", {
        operatorId: code, name: code, role, units: ["matriz"], pinHash: "unchanged", active: true,
      });
      await ctx.db.insert("operatorSessions", {
        operatorRef, credentialHash: await sessionDigest(credential), baseRole: role, units: ["matriz"],
        authVersion: 0, createdAt: Date.now(), expiresAt: Date.now() + 60000,
      });
      return operatorRef;
    }
    return [await add("Ruth", "proprietaria", ownerToken), await add("Clara", "gerente", managerToken)];
  });
  const scope = { credential: ownerToken, unit: "matriz", functionSwitch: true };
  const args = {
    ...scope, operatorRef: manager, stations: ["separacao" as const], functions: ["caixa" as const],
    expectedVersion: 0, requestId: nonce(21), shareCatalog: true,
  };
  expect((await t.query(api.production.stations.list, scope)).map(({ id }) => id)).toEqual([manager]);
  expect(await t.query(api.production.stations.list, { credential: ownerToken, unit: "matriz" })).toEqual([]);
  await expect(t.mutation(api.production.stations.save, { ...args, functionSwitch: undefined })).rejects.toThrow();
  await expect(t.mutation(api.production.stations.save, { ...args, credential: managerToken })).rejects.toThrow();
  await expect(t.mutation(api.production.stations.save, { ...args, operatorRef: owner })).rejects.toThrow();
  await expect(t.mutation(api.production.stations.save, { ...args, unit: "filial" })).rejects.toThrow();
  await expect(t.mutation(api.production.stations.save, args)).resolves.toEqual({ version: 1 });
  await expect(t.mutation(api.production.stations.save, args)).resolves.toEqual({ version: 1 });
  const current = await t.query(api.auth.sessions.read, { credential: managerToken });
  expect(current?.operator).toMatchObject({ name: "Clara", role: "gerente", functionsByUnit: [
    { unit: "matriz", functions: ["caixa"], shareCatalog: false },
  ] });
  const [managerPermissions] = await t.query(api.production.stations.list, scope);
  expect(managerPermissions.stations).toEqual([]);
  expect(managerPermissions.shareCatalog).toBe(false);
});
