import { expect, it } from "vitest";
import { convexTest } from "convex-test";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";

const modules = {
  "./_generated/api.js": () => import("../_generated/api"),
  "./_generated/server.js": () => import("../_generated/server"),
  "./operations/operationalGuide.ts": () => import("./operationalGuide"),
};
type Guide = ApiFromModules<{ guide: typeof import("./operationalGuide") }>["guide"];
const mine = makeFunctionReference<"query", Guide["mine"]["_args"], Guide["mine"]["_returnType"]>("operations/operationalGuide:mine");
const settings = makeFunctionReference<"query", Guide["settings"]["_args"], Guide["settings"]["_returnType"]>("operations/operationalGuide:settings");
const setEnabled = makeFunctionReference<"mutation", Guide["setEnabled"]["_args"], Guide["setEnabled"]["_returnType"]>("operations/operationalGuide:setEnabled");

it("DEC695 aplica a chave à pessoa e unidade, somente por gerência autorizada", async () => {
  const t = convexTest(schema, modules);
  async function createOperator(code: string, role: string, units: string[]) {
    const credential = code.repeat(64);
    const id = await t.run(async (ctx) => {
      const operatorRef = await ctx.db.insert("operators", {
        operatorId: code, name: code, role, units, active: true, pinHash: "fixture",
      });
      await ctx.db.insert("operatorSessions", {
        operatorRef, credentialHash: await sessionDigest(credential), baseRole: role,
        units, authVersion: 0, createdAt: Date.now(), expiresAt: Date.now() + 60_000,
      });
      return operatorRef;
    });
    return { id, credential };
  }
  const boss = await createOperator("a", "gerente", ["matriz"]);
  const member = await createOperator("b", "atendente", ["matriz", "filial"]);
  const other = await createOperator("c", "atendente", ["filial"]);
  const owner = await createOperator("d", "proprietaria", ["matriz"]);
  const scope = { credential: boss.credential, unit: "matriz" };
  expect((await t.query(settings, scope))?.map((row) => row.id)).toEqual([boss.id, member.id]);
  expect(await t.query(mine, { credential: member.credential })).toEqual([]);
  expect(await t.query(settings, { ...scope, credential: member.credential })).toBeNull();
  await expect(t.mutation(setEnabled, { ...scope, unit: "filial", target: member.id, enabled: true })).rejects.toThrow("client_forbidden");
  await expect(t.mutation(setEnabled, { ...scope, target: other.id, enabled: true })).rejects.toThrow("client_forbidden");
  await expect(t.mutation(setEnabled, { ...scope, target: owner.id, enabled: true })).rejects.toThrow("client_forbidden");
  await expect(t.mutation(setEnabled, { ...scope, credential: member.credential, target: member.id, enabled: true })).rejects.toThrow("client_forbidden");
  await t.mutation(setEnabled, { ...scope, target: member.id, enabled: true });
  await t.mutation(setEnabled, { ...scope, target: member.id, enabled: true });
  await t.mutation(setEnabled, { ...scope, target: boss.id, enabled: true });
  expect(await t.query(mine, { credential: member.credential })).toEqual(["matriz"]);
  expect(await t.query(mine, { credential: boss.credential })).toEqual(["matriz"]);
  expect(await t.query(mine, { credential: other.credential })).toEqual([]);
  await t.mutation(setEnabled, { ...scope, target: member.id, enabled: false });
  expect(await t.query(mine, { credential: member.credential })).toEqual([]);
  expect(await t.query(mine, { credential: boss.credential })).toEqual(["matriz"]);
  const events = await t.run((ctx) => ctx.db.query("operatorAccessEvents").collect());
  expect(events.map((row) => row.action)).toEqual([
    "operational_guide_enabled", "operational_guide_enabled", "operational_guide_disabled",
  ]);
});
