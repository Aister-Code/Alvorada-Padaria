import { convexTest } from "convex-test";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { anyApi, type ApiFromModules } from "convex/server";
import { api } from "../_generated/api";
import schema from "../schema";
import { sessionDigest } from "./sessionUtils";

const modules = import.meta.glob("/convex/**/*.{ts,js}");
const delegation = (
  anyApi as unknown as ApiFromModules<{
    "auth/delegation": typeof import("./delegation");
  }>
).auth.delegation;
const cashShift = (
  anyApi as unknown as ApiFromModules<{
    "operations/cashShift": typeof import("../operations/cashShift");
  }>
).operations.cashShift;
const owner = "a".repeat(64);
const manager = "b".repeat(64);
const first = "c".repeat(64);
const second = "d".repeat(64);
const unit = "matriz";
const ownerScope = { credential: owner, unit };
const managerScope = { credential: manager, unit };

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

async function fixture(cashier = { code: "027", name: "Paula" }) {
  const t = convexTest(schema, modules);
  const ids = await t.run(async ({ db }) => {
    const insert = (
      operatorId: string,
      name: string,
      role: string,
      units: string[],
    ) =>
      db.insert("operators", {
        operatorId,
        name,
        role,
        units,
        active: true,
        pinHash: "pin_4826",
      });
    const boss = await insert("001", "Teresa", "proprietaria", [
      unit,
      "filial-1",
    ]);
    const lead = await insert("005", "Marina", "gerente", [unit, "filial-1"]);
    const target = await insert(cashier.code, cashier.name, "caixa", [unit, "filial-1"]);
    const other = await insert("038", "Ana", "atendente", ["filial-1"]);
    return { boss, lead, target, other };
  });
  const [ownerHash, managerHash] = await Promise.all([
    sessionDigest(owner),
    sessionDigest(manager),
  ]);
  await t.run(async ({ db }) => {
    const ownSession = {
      units: [unit, "filial-1"],
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 60_000,
    };
    await db.insert("operatorSessions", {
      ...ownSession,
      credentialHash: ownerHash,
      operatorRef: ids.boss,
      baseRole: "proprietaria",
    });
    await db.insert("operatorSessions", {
      ...ownSession,
      credentialHash: managerHash,
      operatorRef: ids.lead,
      baseRole: "gerente",
    });
  });
  return { t, ...ids };
}

it("DEC-CATALOGO-606 aplica escopo por unidade e bloqueia mutações em Consultar", async () => {
  const { t, lead, target, other } = await fixture();
  const start = { ...managerScope, target, delegatedCredential: first };
  const grant = {
    ...ownerScope,
    manager: lead,
    enabled: true,
    access: "Consultar" as const,
    targets: [target],
    expectedVersion: 0,
  };
  await expect(t.mutation(delegation.start, start)).rejects.toThrow(
    "client_forbidden",
  );
  await expect(
    t.mutation(delegation.save, { ...grant, credential: manager }),
  ).rejects.toThrow("client_forbidden");
  await expect(
    t.mutation(delegation.save, { ...grant, targets: [other] }),
  ).rejects.toThrow("client_forbidden");
  await t.mutation(delegation.save, grant);
  expect(await t.query(delegation.candidates, managerScope)).toMatchObject([
    { id: target, access: "Consultar" },
  ]);
  expect(
    await t.query(delegation.candidates, { ...managerScope, unit: "filial-1" }),
  ).toEqual([]);
  await t.mutation(delegation.start, start);
  expect(
    await t.query(api.auth.sessions.read, { credential: first }),
  ).toMatchObject({
    operator: { name: "Paula", role: "caixa", units: [unit] },
    delegation: { actorName: "Marina", unit, access: "Consultar" },
  });
  expect(await t.query(api.auth.sessions.read, { credential: first, parentCredential: manager })).not.toBeNull();
  expect(await t.query(api.auth.sessions.read, { credential: first, parentCredential: owner })).toBeNull();
  await expect(
    t.mutation(api.agenda.operational.create, {
      credential: first,
      unit,
      responsavelId: target,
      titulo: "Conferir caixa",
      dataReferencia: "2026-11-15",
      horario: "",
      prioridade: "info",
      operationId: "delegation-test-1",
    }),
  ).rejects.toThrow("client_forbidden");
  expect(
    await t.run(({ db }) => db.query("operatorDelegationEvents").collect()),
  ).toEqual([]);
  await t.mutation(delegation.save, {
    ...grant,
    enabled: false,
    expectedVersion: 1,
  });
  expect(
    await t.query(api.auth.sessions.read, { credential: first }),
  ).toBeNull();
  await t.mutation(delegation.save, { ...grant, expectedVersion: 2 });
  expect(
    await t.query(api.auth.sessions.read, { credential: first }),
  ).toBeNull();
});

it("DEC-CATALOGO-606 grava autoria dupla e encerra sessões ao retornar ou revogar a sessão original", async () => {
  const { t, lead, target } = await fixture();
  await t.mutation(delegation.save, {
    ...ownerScope,
    manager: lead,
    enabled: true,
    access: "Operar",
    targets: [target],
    expectedVersion: 0,
  });
  await t.mutation(delegation.start, {
    ...managerScope,
    target,
    delegatedCredential: first,
  });
  const agenda = {
    credential: first,
    unit,
    responsavelId: target,
    titulo: "Conferir caixa",
    dataReferencia: "2026-11-15",
    horario: "",
    prioridade: "info" as const,
    operationId: "delegation-test-2",
  };
  await expect(
    t.mutation(api.agenda.operational.create, { ...agenda, unit: "filial-1" }),
  ).rejects.toThrow();
  await expect(
    t.mutation(api.operators.collaboratorArea.requestProfile, {
      credential: first,
      unit,
      field: "name",
      note: "Alterar nome",
    }),
  ).rejects.toThrow("client_forbidden");
  await t.mutation(api.agenda.operational.create, agenda);
  const history = await t.query(delegation.history, {
    ...ownerScope,
    paginationOpts: { numItems: 10, cursor: null },
  });
  expect(history.page).toHaveLength(1);
  expect(history.page[0]).toMatchObject({
    actorName: "Marina",
    targetName: "Paula",
    unit,
    action: "agenda/operational:create",
  });
  await t.mutation(api.auth.sessions.revoke, { credential: first });
  expect(
    await t.query(api.auth.sessions.read, { credential: first }),
  ).toBeNull();
  expect(
    await t.query(api.auth.sessions.read, { credential: manager }),
  ).not.toBeNull();
  await t.mutation(delegation.start, {
    ...managerScope,
    target,
    delegatedCredential: second,
  });
  await t.mutation(api.auth.sessions.revoke, { credential: manager });
  expect(
    await t.query(api.auth.sessions.read, { credential: second }),
  ).toBeNull();
});

it("DEC-CATALOGO-684 permite o código 999 e preserva os limites de perfil e código", async () => {
  const { t } = await fixture();
  const [last, aboveLimit, administrative] = await t.run(({ db }) => Promise.all(
    [["999", "caixa"], ["1000", "caixa"], ["700", "superadmin"]].map(([operatorId, role]) =>
      db.insert("operators", {
        operatorId, name: operatorId, role, units: [unit], active: true, pinHash: "pin_4826",
      }),
    ),
  ));

  const candidates = await t.query(delegation.candidates, ownerScope);
  expect(candidates).toContainEqual(expect.objectContaining({ id: last, code: "999", access: "Operar" }));
  for (const target of [aboveLimit, administrative]) {
    expect(candidates.some(candidate => candidate.id === target)).toBe(false);
    await expect(t.mutation(delegation.start, { ...ownerScope, target, delegatedCredential: first }))
      .rejects.toThrow("client_forbidden");
  }
  await t.mutation(delegation.start, { ...ownerScope, target: last, delegatedCredential: first });
  expect(await t.query(api.auth.sessions.read, { credential: first })).toMatchObject({
    operator: { operatorId: "999" },
  });
});

it.each([
  { profile: "proprietária", actorName: "Teresa", scope: ownerScope },
  { profile: "gerente", actorName: "Marina", scope: managerScope },
])("DEC-CATALOGO-684 registra o aceite delegado do Marcos 965 por $profile", async ({ profile, actorName, scope }) => {
  const { t, boss, lead, target } = await fixture({ code: "965", name: "Marcos" });
  const credential = "e".repeat(64);
  const credentialHash = await sessionDigest(credential);
  await t.run(async ({ db }) => {
    const operatorRef = await db.insert("operators", {
      operatorId: "008", name: "Lúcia", role: "caixa", units: [unit], active: true, pinHash: "pin_4826",
    });
    await db.insert("operatorSessions", {
      operatorRef, credentialHash, units: [unit], baseRole: "caixa", authVersion: 0,
      createdAt: Date.now(), expiresAt: Date.now() + 60_000,
    });
  });
  const cashierScope = { credential, unit };
  const shiftId = await t.mutation(cashShift.change, {
    ...cashierScope, action: "open", cashCents: 10000, operationId: "1".repeat(64),
  });
  const task = { title: "Conferir protocolo", responsibleId: target, dueAt: Date.UTC(2026, 10, 27, 20) };
  await t.mutation(cashShift.change, {
    ...cashierScope, action: "close", shiftId, destination: "handoff",
    cashCents: 10000, openingCents: 8000, recipientId: target, reference: "LC-684",
    handoffTasks: [task], operationId: "2".repeat(64),
  });
  const accept = {
    action: "confirm" as const, shiftId, destination: "handoff" as const,
    cashCents: 8000, operationId: "3".repeat(64),
  };
  await expect(t.mutation(cashShift.change, { ...scope, ...accept })).rejects.toThrow("client_forbidden");

  const start = { ...scope, target, delegatedCredential: first };
  if (profile === "gerente") {
    await expect(t.mutation(delegation.start, start)).rejects.toThrow("client_forbidden");
    await t.mutation(delegation.save, {
      ...ownerScope, manager: lead, enabled: true, access: "Operar", targets: [target], expectedVersion: 0,
    });
  }
  expect(await t.query(delegation.candidates, scope)).toContainEqual(
    expect.objectContaining({ id: target, code: "965", access: "Operar" }),
  );
  await t.mutation(delegation.start, start);
  const represented = { credential: first, unit };
  const safe = { ...accept, destination: "safe" as const, cashCents: 2000, operationId: "4".repeat(64) };
  await expect(t.mutation(cashShift.change, { ...represented, ...safe })).rejects.toThrow("client_forbidden");
  await t.mutation(cashShift.change, { ...scope, ...safe });
  expect(await t.query(cashShift.workspace, represented)).toMatchObject({
    viewerId: target, shift: { status: "closing" },
  });

  await t.mutation(cashShift.change, { ...represented, ...accept });
  await expect(t.mutation(cashShift.change, { ...represented, ...accept })).resolves.toBe(shiftId);
  expect(await t.query(cashShift.workspace, represented)).toMatchObject({
    shift: { status: "open", previousShiftId: shiftId, owner: { operatorId: target } },
    receivedHandoff: { tasks: [{ title: task.title, dueAt: task.dueAt, responsible: { operatorId: target } }] },
  });
  const history = await t.query(delegation.history, {
    ...ownerScope, paginationOpts: { numItems: 10, cursor: null },
  });
  expect(history.page).toHaveLength(1);
  expect(history.page[0]).toMatchObject({
    actor: profile === "gerente" ? lead : boss,
    actorName, target, targetName: "Marcos", unit, action: "Aceitar repasse",
  });
});
