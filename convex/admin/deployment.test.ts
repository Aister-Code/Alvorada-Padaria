import { convexTest } from "convex-test";
import { anyApi, type ApiFromModules } from "convex/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import type * as Deployment from "./deployment";

const api = (anyApi as unknown as ApiFromModules<{ "admin/deployment": typeof Deployment }>).admin.deployment;
const fixture = () => convexTest(schema, {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./admin/deployment.ts": () => import("./deployment"),
});
const issuer = "https://accounts.rondonia.example";
const subject = "technical-01";
const provider = { mode: "provider" } as const;
const request = { access: provider, unit: "matriz" } as const;
const check = { itemId: "receipt", revision: 1, confirmed: true } as const;
const strongSession = () => ({ issuer, subject, amr: ["webauthn"], auth_time: Math.floor(Date.now() / 1000), name: "Técnico de teste" });

beforeEach(() => {
  vi.stubEnv("RONDONIA_TECHNICAL_ISSUER", issuer);
  vi.stubEnv("RONDONIA_TECHNICAL_SUBJECTS", subject);
  vi.stubEnv("RONDONIA_TECHNICAL_ENVIRONMENT", "production");
  vi.stubEnv("RONDONIA_TECHNICAL_MFA_ACR", "");
  vi.stubEnv("CONVEX_CLOUD_URL", "https://test.convex.cloud");
});
afterEach(() => vi.unstubAllEnvs());

async function operationalSession(t: ReturnType<typeof fixture>, role: string, expiresAt: number, delegated = false) {
  const credential = crypto.randomUUID().replaceAll("-", "").repeat(2);
  const credentialHash = await sessionDigest(credential);
  await t.run(async ctx => {
    const operatorRef = await ctx.db.insert("operators", {
      operatorId: role, name: role, role, units: ["matriz"], active: true, pinHash: "unused",
    });
    const session = { operatorRef, baseRole: role, units: ["matriz"], createdAt: Date.now(), authVersion: 0, expiresAt };
    const parent = delegated ? await ctx.db.insert("operatorSessions", { ...session, credentialHash: "parent" }) : null;
    await ctx.db.insert("operatorSessions", { ...session, credentialHash,
      ...(parent && { delegation: { parent, unit: "matriz", access: "Consultar" } }),
    });
  });
  return credential;
}

it.each(["proprietaria", "gerente", "delivery"])("bloqueia %s no acesso direto ao checklist e nas alterações", async role => {
  const t = fixture();
  const operatorCredential = await operationalSession(t, role, Date.now() + 60_000);
  const ordinary = t.withIdentity({ ...strongSession(), subject: role, role });
  expect(await ordinary.query(api.capability, { operatorCredential })).toBeNull();
  const scope = { ...request, access: { ...provider, operatorCredential } };
  await expect(ordinary.query(api.read, scope)).rejects.toThrow("technical_access_required");
  await expect(ordinary.mutation(api.setCheck, { ...scope, ...check })).rejects.toThrow("technical_access_required");
});

it("recusa autenticação fraca, identidade de outro emissor, expiração e sessão operacional delegada", async () => {
  const t = fixture();
  const t0 = strongSession();
  for (const identity of [
    { ...t0, amr: ["pwd"] },
    { ...t0, issuer: "https://outro.example" },
    { ...t0, auth_time: t0.auth_time - 2 * 60 * 60 },
    { ...t0, auth_time: t0.auth_time + 600 },
  ]) {
    const caller = t.withIdentity(identity);
    expect(await caller.query(api.capability, {})).toBeNull();
    await expect(caller.query(api.read, request)).rejects.toThrow("technical_access_required");
    await expect(caller.mutation(api.setCheck, { ...request, ...check })).rejects.toThrow("technical_access_required");
  }
  const operatorCredential = await operationalSession(t, "atendente", Date.now() + 60_000, true);
  const delegated = { ...request, access: { ...provider, operatorCredential } };
  const signed = t.withIdentity(t0);
  expect(await signed.query(api.capability, { operatorCredential })).toBeNull();
  await expect(signed.query(api.read, delegated)).rejects.toThrow("technical_access_required");
  await expect(signed.mutation(api.setCheck, { ...delegated, ...check })).rejects.toThrow("technical_access_required");
  const expired = await operationalSession(t, "caixa", Date.now() - 1);
  expect(await t.query(api.capability, { operatorCredential: expired })).toBeNull();
});

it("aceita classe forte explícita e revoga a conta removida da lista técnica", async () => {
  const t = fixture();
  const caller = t.withIdentity({ ...strongSession(), amr: ["pwd"], acr: "strong-login" });
  expect(await caller.query(api.capability, {})).toBeNull();
  vi.stubEnv("RONDONIA_TECHNICAL_MFA_ACR", "strong-login");
  expect(await caller.query(api.capability, {})).toEqual({ expiresAt: expect.any(Number) });
  vi.stubEnv("RONDONIA_TECHNICAL_SUBJECTS", "technical-02");
  await expect(caller.mutation(api.setCheck, { ...request, ...check })).rejects.toThrow("technical_access_required");
});

it("grava a conferência por unidade, ambiente e revisão e mantém o histórico sem duplicar o aceite", async () => {
  const t = fixture();
  const actor = t.withIdentity(strongSession());
  expect(await actor.query(api.capability, {})).toEqual({ expiresAt: expect.any(Number) });
  expect((await actor.query(api.read, request)).indicators).toMatchObject({
    convex: "Respondendo",
    pix: "A configurar ou ativar",
    whatsapp: "A configurar ou ativar",
    printer: { enabled: false, ready: false, lastSeenAt: null },
  });
  const lastSeenAt = Date.now();
  await t.run(async ctx => {
    const operatorId = await ctx.db.insert("operators", {
      operatorId: "524", name: "Gestor teste", role: "gerente", units: ["matriz"], active: true, pinHash: "unused",
    });
    await ctx.db.insert("cashPrintStations", {
      unit: "matriz", label: "Caixa", model: "Elgin i9", printerName: "Elgin i9", paperWidthMm: 80,
      version: 1, copies: 1, enabled: true, ready: true, lastSeenAt, updatedAt: lastSeenAt,
      secretHash: "teste", updatedBy: { operatorId, role: "gerente", name: "Gestor teste" },
    });
  });
  expect((await actor.query(api.read, request)).indicators.printer).toEqual({
    enabled: true, ready: true, lastSeenAt,
  });
  expect((await actor.query(api.read, { ...request, unit: "filial-1" })).indicators.printer.enabled).toBe(false);
  await Promise.all([actor.mutation(api.setCheck, { ...request, ...check }), actor.mutation(api.setCheck, { ...request, ...check })]);
  expect((await actor.query(api.read, request)).checks.receipt).toMatchObject({ confirmed: true, actor: "Técnico de teste" });
  expect((await actor.query(api.read, { ...request, unit: "filial-1" })).checks.receipt).toBeUndefined();
  await expect(actor.mutation(api.setCheck, { ...request, ...check, revision: 2 })).rejects.toThrow("deployment_requirement_invalid");
  await expect(actor.mutation(api.setCheck, { ...request, ...check, itemId: "pix" })).rejects.toThrow("deployment_requirement_invalid");
  await actor.mutation(api.setCheck, { ...request, ...check, confirmed: false });
  expect((await actor.query(api.read, request)).checks.receipt.confirmed).toBe(false);
  expect(await t.run(ctx => ctx.db.query("rondoniaDeploymentChecks").collect())).toHaveLength(2);
  vi.stubEnv("RONDONIA_TECHNICAL_ENVIRONMENT", "staging");
  expect((await actor.query(api.read, request)).checks.receipt).toBeUndefined();
});

it("aceita a sessão de PIN técnico local e recusa a mesma credencial no Cloud", async () => {
  const t = fixture();
  const credential = "a".repeat(64);
  const credentialHash = await sessionDigest(credential);
  await t.run(async ctx => {
    const adminId = await ctx.db.insert("rondoniaAdmins", {
      key: "owner", email: "teste@rondonia.example", pinHash: "verificador", failures: 0, version: 1,
    });
    await ctx.db.insert("rondoniaAdminSessions", { adminId, credentialHash, version: 1, expiresAt: Date.now() + 60_000 });
  });
  const local = { ...request, access: { mode: "local", credential } as const };
  await expect(t.query(api.read, local)).rejects.toThrow("local_admin_unavailable");
  vi.stubEnv("CONVEX_CLOUD_URL", "http://127.0.0.1:3210");
  expect((await t.query(api.read, local)).environment).toBe("local");
  await t.mutation(api.setCheck, { ...local, ...check });
  expect((await t.query(api.read, local)).checks.receipt.actor).toBe("teste@rondonia.example");
});
