import { afterEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import type * as Staff from "./staffSchedules";
import type * as Courier from "./courierPeriods";

type StaffApi = ApiFromModules<{ staff: typeof Staff }>["staff"];
type CourierApi = ApiFromModules<{ courier: typeof Courier }>["courier"];
const list = makeFunctionReference<"query", StaffApi["list"]["_args"], StaffApi["list"]["_returnType"]>("operations/staffSchedules:list");
const directory = makeFunctionReference<"query", StaffApi["directory"]["_args"], StaffApi["directory"]["_returnType"]>("operations/staffSchedules:directory");
const change = makeFunctionReference<"mutation", StaffApi["change"]["_args"], StaffApi["change"]["_returnType"]>("operations/staffSchedules:change");
const available = makeFunctionReference<"query", CourierApi["available"]["_args"], CourierApi["available"]["_returnType"]>("operations/courierPeriods:available");
const savePeriod = makeFunctionReference<"mutation", CourierApi["save"]["_args"], CourierApi["save"]["_returnType"]>("operations/courierPeriods:save");
const nonce = (id: number) => id.toString(16).padStart(64, "0");
const now = Date.parse("2026-11-30T18:30:00-04:00");
const date = "2026-11-30";
const pastDate = "2026-11-27";
const revision = (id = "", version = 0) => JSON.stringify([id, version]);

async function fixture() {
  vi.setSystemTime(now);
  const t = convexTest(schema, {
    "./operations/staffSchedules.ts": () => import("./staffSchedules"),
    "./operations/courierPeriods.ts": () => import("./courierPeriods"),
    "./_generated/server.js": () => import("../_generated/server.js"),
  });
  async function person(index: number, name: string, role: string, unit = "matriz") {
    const credential = nonce(index);
    const credentialHash = await sessionDigest(credential);
    const id = await t.run(async ({ db }) => {
      const id = await db.insert("operators", {
        operatorId: String(index).padStart(3, "0"), name, role, units: [unit], active: true, pinHash: index === 1 ? "pin_8765" : "pin_1234",
      });
      await db.insert("operatorSessions", {
        operatorRef: id, credentialHash, baseRole: role, units: [unit], authVersion: 0,
        createdAt: now - 60000, expiresAt: now + 86400000,
      });
      return id;
    });
    return { id, scope: { credential, unit } };
  }
  const owner = await person(1, "Ruth", "proprietaria");
  const manager = await person(2, "Lúcia", "gerente");
  const cashier = await person(3, "Caixa 01", "caixa");
  const brewer = await person(4, "Operador 01", "producao");
  const courier = await person(5, "Entregador 01", "delivery");
  const alternate = await person(6, "Entregador 02", "delivery");
  const branch = await person(7, "Caixa Filial", "caixa", "filial-1");
  return { t, owner, manager, cashier, brewer, courier, alternate, branch };
}

afterEach(() => vi.useRealTimers());

describe("DEC-ERP-704", () => {
  it("somente gerência ou dono da unidade edita o passado e o histórico mantém as duas versões", async () => {
    const f = await fixture();
    const request = {
      ...f.manager.scope, date: pastDate, source: "staff" as const, shift: "morning" as const,
      addId: f.cashier.id, expectedRevision: revision(), operationId: nonce(704),
    };
    await expect(f.t.mutation(change, { ...request, ...f.cashier.scope })).rejects.toThrow("FORBIDDEN");
    await expect(f.t.mutation(change, { ...request, unit: "filial-1" })).rejects.toThrow("FORBIDDEN");
    await expect(f.t.mutation(change, { ...request, addId: f.branch.id })).rejects.toThrow("staff_schedule_invalid");
    await expect(f.t.mutation(change, request)).resolves.toBeNull();
    await expect(f.t.mutation(change, { ...request, pin: "1111" })).resolves.toBeNull();
    const first = (await f.t.mutation(change, { ...request, pin: "1234" }))!;
    await expect(f.t.mutation(change, request)).resolves.toBe(first);
    await expect(f.t.mutation(change, { ...request, addId: f.brewer.id })).rejects.toThrow("dispatch_conflict");
    const replace = { ...request, ...f.owner.scope, addId: f.brewer.id, removeId: f.cashier.id, operationId: nonce(705) };
    await expect(f.t.mutation(change, replace)).rejects.toThrow("dispatch_conflict");
    const second = await f.t.mutation(change, { ...replace, expectedRevision: revision(first), pin: "8765" });
    const schedule = await f.t.query(list, { ...f.manager.scope, from: "2026-11-01", to: date });
    expect(schedule.entries).toMatchObject([{ date: pastDate, name: "Operador 01", shift: "morning" }]);
    expect(schedule.changes).toMatchObject([
      { id: first, before: [], after: [{ id: f.cashier.id }], actor: "Lúcia", authorizedBy: "Lúcia", at: now },
      { id: second, before: [{ id: f.cashier.id }], after: [{ id: f.brewer.id }], actor: "Ruth", authorizedBy: "Ruth", at: now },
    ]);
    await expect(f.t.query(list, { ...f.manager.scope, from: "2026-10-01", to: date })).rejects.toThrow("staff_schedule_range");
    await expect(f.t.query(directory, f.manager.scope)).resolves.not.toContainEqual(expect.objectContaining({ name: "Caixa Filial" }));
  });

  it("troca pontual em Entregas muda só as janelas correspondentes e respeita o cancelamento original", async () => {
    const f = await fixture();
    const period = {
      ...f.manager.scope, courierId: f.courier.id, shift: "night" as const,
      startAt: Date.parse(date + "T18:00:00-04:00"), endAt: Date.parse("2026-12-01T00:00:00-04:00"),
      expectedVersion: 0, operationId: nonce(706),
    };
    await f.t.mutation(savePeriod, period);
    const stored = await f.t.run(({ db }) => db.query("deliveryCourierPeriods").first());
    expect((await f.t.query(available, f.manager.scope)).people).toMatchObject([{ name: "Entregador 01" }]);
    const edit = {
      ...f.manager.scope, date, source: "delivery" as const, shift: "night" as const, addId: f.alternate.id,
      removeId: f.courier.id, expectedRevision: revision("", 1), operationId: nonce(707),
    };
    await expect(f.t.mutation(change, { ...edit, addId: f.cashier.id })).rejects.toThrow("staff_schedule_invalid");
    await f.t.mutation(change, edit);
    expect((await f.t.query(available, f.manager.scope)).people).toMatchObject([{ name: "Entregador 02" }]);
    const schedule = await f.t.query(list, { ...f.manager.scope, from: date, to: date });
    expect(schedule.entries).toMatchObject([{ id: f.alternate.id, endAt: period.endAt, shift: "night" }]);
    expect(schedule.changes).toMatchObject([{ before: [{ id: f.courier.id }], after: [{ id: f.alternate.id }] }]);
    expect(await f.t.run(({ db }) => db.get(stored!._id))).toMatchObject({ courierId: f.courier.id });
    expect(await f.t.run(({ db }) => db.query("orderDispatches").collect())).toEqual([]);
    await f.t.mutation(savePeriod, { ...period, cancelId: stored!._id, expectedVersion: 2, operationId: nonce(708) });
    expect((await f.t.query(available, f.manager.scope)).people).toEqual([]);
  });

  it("uma adição retroativa em Entregas integra apenas o histórico de um turno já encerrado", async () => {
    const f = await fixture();
    const retroactive = {
      ...f.owner.scope, date: pastDate, source: "delivery" as const, shift: "night" as const,
      addId: f.alternate.id, expectedRevision: revision(), operationId: nonce(709), pin: "8765",
    };
    await f.t.mutation(change, retroactive);
    const schedule = await f.t.query(list, { ...f.owner.scope, from: pastDate, to: pastDate });
    expect(schedule.entries).toMatchObject([{ name: "Entregador 02", date: pastDate, shift: "night" }]);
    expect(schedule.changes).toMatchObject([{ actor: "Ruth", before: [], after: [{ id: f.alternate.id }] }]);
    expect(await f.t.query(available, f.manager.scope)).toMatchObject({ configured: false, version: 0 });
  });
});

describe("DEC-ERP-706", () => {
  it("mantém duas funções no mesmo turno e retira somente a função selecionada sem substituto", async () => {
    const f = await fixture();
    const at = (hour: string) => Date.parse(date + "T" + hour + ":00-04:00");
    const counter = { function: "atendente" as const, startAt: at("08:00"), endAt: at("12:00") };
    const prep = { function: "producao" as const, startAt: at("10:00"), endAt: at("11:00") };
    const base = { ...f.manager.scope, date, shift: "morning" as const, source: "staff" as const };
    const first = (await f.t.mutation(change, {
      ...base, addId: f.cashier.id, assignment: counter, expectedRevision: revision(), operationId: nonce(711),
    }))!;
    const second = (await f.t.mutation(change, {
      ...base, addId: f.cashier.id, assignment: prep, expectedRevision: revision(first), operationId: nonce(712),
    }))!;
    const range = { ...f.manager.scope, from: date, to: date };
    expect((await f.t.query(list, range)).entries).toMatchObject([{ id: f.cashier.id, ...counter }, { id: f.cashier.id, ...prep }]);
    await f.t.mutation(change, {
      ...base, removeId: f.cashier.id, selected: prep, expectedRevision: revision(second), operationId: nonce(713),
    });
    expect((await f.t.query(list, range)).entries).toMatchObject([{ id: f.cashier.id, ...counter }]);
  });

  it("bloqueia meses encerrados até com PIN de Dono e edita mês futuro sem pedir PIN", async () => {
    const f = await fixture();
    const request = {
      ...f.owner.scope, shift: "morning" as const, source: "staff" as const,
      addId: f.cashier.id, expectedRevision: revision(), operationId: nonce(714),
    };
    await expect(f.t.mutation(change, { ...request, date: "2026-10-31", pin: "8765" })).rejects.toThrow("staff_schedule_closed");
    expect((await f.t.query(list, { ...f.owner.scope, from: "2026-10-01", to: "2026-10-31" })).entries).toEqual([]);
    await expect(f.t.mutation(change, { ...request, date: "2026-12-01" })).resolves.toEqual(expect.any(String));
  });
});
