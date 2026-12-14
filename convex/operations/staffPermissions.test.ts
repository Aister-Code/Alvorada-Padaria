import { convexTest } from "convex-test";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import { expect, it } from "vitest";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import type * as Staff from "./staffPermissions";

type StaffApi = ApiFromModules<{ staff: typeof Staff }>["staff"];
const preview = makeFunctionReference<"query", StaffApi["preview"]["_args"], StaffApi["preview"]["_returnType"]>("operations/staffPermissions:preview");
const apply = makeFunctionReference<"mutation", StaffApi["applyBatch"]["_args"], StaffApi["applyBatch"]["_returnType"]>("operations/staffPermissions:applyBatch");
const save = makeFunctionReference<"mutation", StaffApi["saveIndividual"]["_args"], null>("operations/staffPermissions:saveIndividual");
const nonce = (number: number) => number.toString(16).padEnd(64, "0");

async function setup() {
  const t = convexTest(schema, {
    "./operations/staffPermissions.ts": () => import("./staffPermissions"),
    "./operations/contextualAccess.ts": () => import("./contextualAccess"),
    "./operations/terminals.ts": () => import("./terminals"),
    "./production/stations.ts": () => import("../production/stations"),
    "./_generated/server.js": () => import("../_generated/server.js"),
  });
  async function add(number: number, name: string, role: string, unit = "matriz") {
    const credential = nonce(number);
    const credentialHash = await sessionDigest(credential);
    const id = await t.run(async ({ db }) => {
      const id = await db.insert("operators", {
        operatorId: String(number).padStart(3, "0"), name, role, units: [unit], active: true, pinHash: "fixture",
      });
      await db.insert("operatorSessions", {
        operatorRef: id, credentialHash, baseRole: role, units: [unit], authVersion: 0,
        createdAt: Date.now() - 60_000, expiresAt: Date.now() + 86_400_000,
      });
      return id;
    });
    return { id, scope: { credential, unit } };
  }
  const manager = await add(1, "Ruth", "proprietaria");
  const cashier = await add(2, "Caixa", "caixa");
  const production = await add(3, "Produção", "producao");
  const branch = await add(4, "Caixa Filial", "caixa", "filial-1");
  return { t, manager, cashier, production, branch, add };
}

it("DEC-ERP-705 aplica só o lote revisado, audita cada pessoa e preserva outros vínculos", async () => {
  const { t, manager, cashier, production, branch, add } = await setup();
  await t.run(({ db }) => db.insert("productionAssignments", {
    unit: "matriz", operatorRef: cashier.id, functions: ["atendente"], stations: ["separacao"],
    shareCatalog: true, version: 1, updatedAt: Date.now(), updatedBy: manager.id,
  }));
  const args = { ...manager.scope, sector: "caixa" as const, permission: { kind: "function" as const, action: "producao" as const }, enabled: true };
  const draft = await t.query(preview, args);
  expect(draft.changed.map(row => row.id)).toEqual([cashier.id]);
  await expect(t.query(preview, { ...args, ...cashier.scope })).rejects.toThrow("FORBIDDEN");
  const second = await add(5, "Caixa 02", "caixa");
  await expect(t.mutation(apply, { ...args, revision: draft.revision, requestId: nonce(705) })).rejects.toThrow("staff_permissions_changed");
  expect(await t.run(({ db }) => db.query("productionAssignmentEvents").collect())).toEqual([]);
  const revised = await t.query(preview, args);
  await expect(t.mutation(apply, { ...args, revision: revised.revision, requestId: nonce(706) })).resolves.toEqual({ changed: 2 });
  const { rows, events } = await t.run(async ({ db }) => ({
    rows: await db.query("productionAssignments").collect(), events: await db.query("productionAssignmentEvents").collect(),
  }));
  expect(rows).toMatchObject([
    { operatorRef: cashier.id, functions: ["atendente", "producao"], stations: ["separacao"], shareCatalog: true },
    { operatorRef: second.id, functions: ["producao"] },
  ]);
  expect(rows.some(row => [manager.id, production.id, branch.id].includes(row.operatorRef))).toBe(false);
  expect(events.map(event => event.operatorRef)).toEqual([cashier.id, second.id]);
  expect((await t.query(preview, args)).changed).toEqual([]);
});

it("DEC-ERP-705 salva extras e funções na mesma transação e exclui as contas sem acesso ao lote", async () => {
  const { t, manager, cashier, production, branch } = await setup();
  const args = {
    ...manager.scope, operatorId: cashier.id, requestId: nonce(710),
    assignment: { stations: [], functions: ["delivery" as const], expectedVersion: 1,
      shareCatalog: false, whatsappAttendance: false, removeOrderItems: false },
    extras: [{ action: "review_refund" as const, expected: null, enabled: true }],
  };
  await expect(t.mutation(save, args)).rejects.toThrow("production_conflict");
  expect(await t.run(({ db }) => db.query("operationalExtras").collect())).toEqual([]);
  await t.mutation(save, { ...args, assignment: { ...args.assignment, expectedVersion: 0 } });
  await t.mutation(save, { ...args, assignment: { ...args.assignment, expectedVersion: 0 } });
  const batch = { ...manager.scope, permission: { kind: "extra" as const, action: "review_refund" as const }, enabled: true };
  const draft = await t.query(preview, batch);
  expect(draft).toMatchObject({ eligible: 2, changed: [{ id: production.id }] });
  await t.mutation(apply, { ...batch, revision: draft.revision, requestId: nonce(711) });
  const rows = await t.run(({ db }) => db.query("operationalExtras").collect());
  expect(rows.map(row => row.operatorId)).toEqual([cashier.id, production.id]);
  expect(rows.some(row => row.operatorId === branch.id)).toBe(false);
  expect(rows.every(row => row.grantedBy === manager.id)).toBe(true);
});
