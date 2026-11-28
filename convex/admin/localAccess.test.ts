import { convexTest } from "convex-test";
import { anyApi } from "convex/server";
import type { ApiFromModules, FunctionReference } from "convex/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import type * as Access from "./localAccess";

const local = (anyApi as unknown as ApiFromModules<{ "admin/localAccess": typeof Access }>).admin.localAccess;
const configure = local.configureOwner as unknown as FunctionReference<
  "mutation", "internal", { email: string; setupHash: string }, { status: "pending" | "activated" }
>;
const fixture = () => convexTest(schema, {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./admin/localAccess.ts": () => import("./localAccess"),
});
const email = "titular@rondonia.example";
const setupCode = "a".repeat(64);
const credential = "b".repeat(64);
const other = "c".repeat(64);
const pin = "7836";

beforeEach(() => vi.stubEnv("CONVEX_CLOUD_URL", "http://127.0.0.1:3210"));
afterEach(() => vi.unstubAllEnvs());

async function configureAndActivate(t: ReturnType<typeof fixture>) {
  await t.mutation(configure, { email, setupHash: await sessionDigest(setupCode) });
  expect(await t.mutation(local.activate, { email, setupCode, credential, pin })).toBe(true);
}

it("exige a ativação individual uma vez e guarda somente verificadores", async () => {
  const t = fixture();
  const setupHash = await sessionDigest(setupCode);
  expect(await t.mutation(configure, { email, setupHash })).toEqual({ status: "pending" });
  const submitted = { email, setupCode, credential, pin };
  expect(await t.mutation(local.activate, { ...submitted, setupCode: other })).toBe(false);
  expect(await t.mutation(local.activate, { ...submitted, email: "outro@rondonia.example" })).toBe(false);
  expect(await t.mutation(local.activate, submitted)).toBe(true);
  expect(await t.mutation(local.activate, { ...submitted, credential: other })).toBe(false);
  expect(await t.mutation(configure, { email, setupHash })).toEqual({ status: "activated" });
  const saved = await t.run(ctx => ctx.db.query("rondoniaAdmins").first());
  expect(saved?.setupHash).toBeUndefined();
  expect(saved?.pinHash).toMatch(/^pbkdf2_sha256\$/);
  expect((await t.query(local.sessionInfo, { credential }))?.email).toBe(email);
  await t.mutation(local.logout, { credential });
  expect(await t.query(local.workspace, { credential })).toBeNull();
});

it("limita as tentativas e bloqueia o login após cinco PINs incorretos", async () => {
  const t = fixture();
  await configureAndActivate(t);
  for (let attempt = 0; attempt < 5; attempt++)
    expect((await t.mutation(local.login, { email, pin: "0000", credential: other })).success).toBe(false);
  expect(await t.mutation(local.login, { email, pin, credential: other })).toMatchObject({
    success: false,
    retryAt: expect.any(Number),
  });
  expect(await t.query(local.sessionInfo, { credential: other })).toBeNull();
});

it("altera o e-mail com o PIN atual e encerra outras sessões", async () => {
  const t = fixture();
  await configureAndActivate(t);
  expect(await t.mutation(local.login, { email: email.toUpperCase(), pin, credential: other })).toEqual({ success: true });
  const update = { email: "admin@rondonia.example", credential };
  expect((await t.mutation(local.changeEmail, { ...update, pin: "0000" })).success).toBe(false);
  expect(await t.mutation(local.changeEmail, { ...update, pin })).toEqual({ success: true });
  expect(await t.query(local.sessionInfo, { credential: other })).toBeNull();
  expect((await t.query(local.sessionInfo, { credential }))?.email).toBe(update.email);
  expect((await t.query(local.workspace, { credential }))?.events[0]?.actorEmail).toBe(email);
});

it("aplica acesso por unidade e registra a redefinição de um operador reservado de teste", async () => {
  const t = fixture();
  await configureAndActivate(t);
  const [branch, reserved] = await t.run(async ctx => [
    await ctx.db.insert("operators", {
      operatorId: "020", name: "Operador teste", role: "caixa", units: ["filial-1"], active: true, pinHash: "pin_5741",
    }),
    await ctx.db.insert("operators", {
      operatorId: "965", name: "Caixa teste", role: "caixa", units: ["matriz"], active: true, pinHash: "pin_5742",
    }),
  ] as const);
  const args = { credential, operatorId: branch, unit: "matriz", granted: true };
  await expect(t.mutation(local.setUnitAccess, { ...args, credential: other })).rejects.toThrow("local_admin_unauthorized");
  await t.mutation(local.setUnitAccess, args);
  await t.mutation(local.setUnitAccess, { ...args, granted: false });
  await expect(t.mutation(local.setUnitAccess, { ...args, operatorId: reserved, granted: false })).rejects.toThrow("local_admin_operator");
  await t.mutation(local.resetOperatorPin, { credential, operatorId: reserved, pin: "4732" });
  expect(await t.run(ctx => ctx.db.get(branch))).toMatchObject({ units: ["filial-1"], authVersion: 2 });
  expect(await t.run(ctx => ctx.db.get(reserved))).toMatchObject({ pinHash: expect.stringMatching(/^pbkdf2_sha256\$/), authVersion: 1 });
  expect((await t.query(local.workspace, { credential }))?.events.map(event => event.action)).toEqual([
    "operator_pin_reset", "unit_revoked", "unit_granted", "owner_activated",
  ]);
});

it("recusa o fluxo de PIN em implantação não local", async () => {
  vi.stubEnv("CONVEX_CLOUD_URL", "https://admin-test.convex.cloud");
  const t = fixture();
  await expect(t.mutation(local.login, { email, pin, credential })).rejects.toThrow("local_admin_unavailable");
});
