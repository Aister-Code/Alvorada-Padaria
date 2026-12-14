import { afterEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import { assignPeriodCourier } from "./courierPeriods";
import { defaultCourierShiftHours } from "./courierShiftHours";
import type * as Periods from "./courierPeriods";
import { api } from "../_generated/api";
type Api = ApiFromModules<{ periods: typeof Periods }>["periods"];
const save = makeFunctionReference<
  "mutation",
  Api["save"]["_args"],
  Api["save"]["_returnType"]
>("operations/courierPeriods:save");
const available = makeFunctionReference<
  "query",
  Api["available"]["_args"],
  Api["available"]["_returnType"]
>("operations/courierPeriods:available");
const shiftHours = makeFunctionReference<
  "query",
  Api["shiftHours"]["_args"],
  Api["shiftHours"]["_returnType"]
>("operations/courierPeriods:shiftHours");
const activeWindow = makeFunctionReference<
  "query",
  Api["activeWindow"]["_args"],
  Api["activeWindow"]["_returnType"]
>("operations/courierPeriods:activeWindow");
const saveShiftHours = makeFunctionReference<
  "mutation",
  Api["saveShiftHours"]["_args"],
  Api["saveShiftHours"]["_returnType"]
>("operations/courierPeriods:saveShiftHours");
const modules = {
  "./operations/courierPeriods.ts": () => import("./courierPeriods"),
  "./operations/dispatch.ts": () => import("./dispatch"),
  "./_generated/server.js": () => import("../_generated/server.js"),
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");
async function fixture() {
  const t = convexTest(schema, modules);
  async function person(role: string, n: number, units = ["matriz"]) {
    const credential = nonce(n);
    const id = await t.run(async (ctx) => {
      const id = await ctx.db.insert("operators", {
        operatorId: `P${n}`,
        name: `Pessoa ${n}`,
        role,
        units,
        active: true,
        pinHash: "fixture",
      });
      await ctx.db.insert("operatorSessions", {
        operatorRef: id,
        credentialHash: await sessionDigest(credential),
        baseRole: role,
        units,
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 86400000,
      });
      return id;
    });
    return { id, scope: { credential, unit: "matriz" } };
  }
  const manager = await person("gerente", 1),
    courier = await person("delivery", 2),
    other = await person("delivery", 3),
    attendant = await person("atendente", 4),
    outside = await person("delivery", 5, ["filial"]);
  const fact = {
    actor: { operatorId: manager.id, name: "Gerente", role: "gerente" },
    at: Date.now(),
  };
  const pedidoId = await t.run((ctx) =>
    ctx.db.insert("pedidos", {
      unit: "matriz",
      numero: "382",
      canalOrigem: "balcao",
      modalidadeAtendimento: "delivery",
      status: "pronto",
      statusEntidade: "ativo",
      operadorAberturaId: manager.id,
      operadorAberturaNomeSnapshot: "Gerente",
      totalBruto: 20,
      totalLiquido: 20,
      dataAbertura: new Date().toISOString(),
    }),
  );
  const order = { kind: "presencial" as const, pedidoId };
  let n = 100;
  const period = (
    id = courier.id,
    startAt = Date.now() - 60000,
    endAt = Date.now() + 3600000,
    version?: number,
  ) =>
    t.mutation(save, {
      ...manager.scope,
      courierId: id,
      startAt,
      endAt,
      expectedVersion: version ?? n - 100,
      operationId: nonce(n++),
    });
  return {
    t,
    manager,
    courier,
    other,
    attendant,
    outside,
    fact,
    order,
    period,
  };
}
afterEach(() => vi.useRealTimers());

it("DEC702 altera o período futuro no mesmo registro com auditoria, autorização e idempotência", async () => {
  const now = Date.parse("2026-11-30T18:00:00-04:00");
  vi.setSystemTime(now);
  const f = await fixture();
  const startAt = now + 60_000;
  const endAt = now + 3600_000;
  await f.period(f.courier.id, startAt, endAt);
  const period = await f.t.run(ctx => ctx.db.query("deliveryCourierPeriods").first());
  const input = {
    ...f.manager.scope, editId: period!._id, courierId: f.other.id, startAt: startAt + 60_000,
    endAt: endAt + 30 * 60_000, expectedVersion: 1, operationId: nonce(702),
  };
  await expect(f.t.mutation(save, { ...input, ...f.attendant.scope })).rejects.toThrow("client_forbidden");
  await expect(f.t.mutation(save, { ...input, courierId: f.outside.id })).rejects.toThrow("dispatch_invalid");
  await expect(f.t.mutation(save, { ...input, startAt: now - 1 })).rejects.toThrow("dispatch_invalid");
  await expect(f.t.mutation(save, input)).resolves.toEqual({ version: 2 });
  await expect(f.t.mutation(save, input)).resolves.toEqual({ version: 2 });
  await expect(f.t.mutation(save, { ...input, operationId: nonce(703) })).rejects.toThrow("dispatch_conflict");
  await expect(f.t.mutation(save, { ...input, endAt: endAt + 1 })).rejects.toThrow("dispatch_conflict");
  expect(await f.t.run(ctx => ctx.db.query("deliveryCourierPeriods").collect())).toMatchObject([{
    _id: period!._id, created: period!.created, courierId: input.courierId,
    startAt: input.startAt, endAt: input.endAt,
  }]);
  const changes = (await f.t.run(ctx => ctx.db.query("deliveryCourierPeriodOperations").collect()))
    .filter(operation => operation.edit);
  expect(changes).toMatchObject([{
    periodId: period!._id, fact: { actor: { operatorId: f.manager.id }, at: now },
    edit: {
      before: { courierId: f.courier.id, startAt, endAt },
      after: { courierId: input.courierId, startAt: input.startAt, endAt: input.endAt },
    },
  }]);
});

it("DEC702 revalida o início ao salvar e mantém o histórico ao ajustar o fim", async () => {
  const now = Date.parse("2026-11-30T18:00:00-04:00");
  vi.setSystemTime(now);
  const f = await fixture();
  const startAt = now + 60_000;
  const endAt = now + 3600_000;
  await f.period(f.courier.id, startAt, endAt);
  const period = await f.t.run(ctx => ctx.db.query("deliveryCourierPeriods").first());
  vi.setSystemTime(startAt);
  const input = {
    ...f.manager.scope, editId: period!._id, courierId: f.courier.id,
    startAt, endAt: endAt + 60_000, expectedVersion: 1, operationId: nonce(704),
  };
  await expect(f.t.mutation(save, { ...input, courierId: f.other.id })).rejects.toThrow("dispatch_conflict");
  await expect(f.t.mutation(save, { ...input, startAt: startAt + 60_000 })).rejects.toThrow("dispatch_conflict");
  await expect(f.t.mutation(save, { ...input, endAt: startAt })).rejects.toThrow("dispatch_invalid");
  await expect(f.t.mutation(save, input)).resolves.toEqual({ version: 2 });
  vi.setSystemTime(input.endAt);
  await expect(f.t.mutation(save, { ...input, expectedVersion: 2, endAt: input.endAt + 60_000, operationId: nonce(705) }))
    .rejects.toThrow("dispatch_conflict");
  expect(await f.t.run(ctx => ctx.db.get(period!._id))).toMatchObject({
    courierId: f.courier.id, startAt, endAt: input.endAt, created: period!.created,
  });
});

const recurringSave = makeFunctionReference<"mutation", Api["saveSchedule"]["_args"], Api["saveSchedule"]["_returnType"]>(
  "operations/courierPeriods:saveSchedule");
const dateSave = makeFunctionReference<"mutation", Api["saveScheduleDate"]["_args"], Api["saveScheduleDate"]["_returnType"]>(
  "operations/courierPeriods:saveScheduleDate");
const readDate = makeFunctionReference<"query", Api["scheduleDate"]["_args"], Api["scheduleDate"]["_returnType"]>(
  "operations/courierPeriods:scheduleDate");

it("DEC691 aplica exceção à data de início de um turno que cruza a meia-noite e mantém o acerto", async () => {
  vi.setSystemTime(new Date("2026-11-28T05:00:00Z"));
  const f = await fixture();
  const args = {
    ...f.manager.scope,
    frequency: "weekly" as const, days: [5], startsOn: "2026-11-27",
    timing: { kind: "fixed" as const, hours: { start: "18:00", end: "02:00" }, shift: "night" as const },
    courierIds: [f.courier.id], expectedVersion: 0, operationId: nonce(691),
  };
  const id = await f.t.mutation(recurringSave, args);
  expect(await f.t.mutation(recurringSave, args)).toBe(id);
  expect((await f.t.query(available, f.attendant.scope)).people.map(row => row.id)).toEqual([f.courier.id]);
  const date = { ...f.manager.scope, scheduleId: id, date: "2026-11-27" };
  await f.t.mutation(dateSave, { ...date, expectedVersion: 1,
    adjustment: { kind: "team", courierIds: [f.other.id] } });
  expect((await f.t.query(available, f.attendant.scope)).people.map(row => row.id)).toEqual([f.other.id]);
  await f.t.mutation(dateSave, { ...date, expectedVersion: 2, adjustment: { kind: "cancel" } });
  expect((await f.t.query(available, f.attendant.scope)).people).toEqual([]);
  const worked = { ...date, expectedVersion: 3, work: { courierId: f.other.id, agreedCents: 12000, workedMinutes: 180 } };
  await f.t.mutation(dateSave, worked);
  await f.t.mutation(dateSave, worked);
  expect((await f.t.query(readDate, date))?.work).toMatchObject([{ amountCents: 4500, workedMinutes: 180, plannedMinutes: 480 }]);
  await expect(f.t.mutation(dateSave, { ...worked, credential: f.attendant.scope.credential })).rejects.toThrow("client_forbidden");
  await f.t.run(async ({ db }) => {
    const sessions = await db.query("operatorSessions").collect();
    await Promise.all(sessions.map(session => db.patch(session._id, { expiresAt: Date.parse("2026-12-10T00:00:00Z") })));
  });
  vi.setSystemTime(new Date("2026-12-04T23:00:00Z"));
  expect((await f.t.query(available, f.attendant.scope)).people.map(row => row.id)).toEqual([f.courier.id]);
  await f.t.run(ctx => assignPeriodCourier(ctx, "matriz", f.order, f.fact));
  expect(await f.t.run(ctx => ctx.db.query("orderDispatches").first())).toMatchObject({ assignedTo: f.courier.id });
});

it("DEC691 exige o expediente configurado para a escala diária", async () => {
  vi.setSystemTime(new Date("2026-11-27T14:00:00Z"));
  const f = await fixture();
  const input = {
    ...f.manager.scope, frequency: "daily" as const, days: [], startsOn: "2026-11-27",
    timing: { kind: "business" as const }, courierIds: [f.courier.id, f.other.id],
    expectedVersion: 0, operationId: nonce(692),
  };
  await expect(f.t.mutation(recurringSave, input)).rejects.toThrow("dispatch_invalid");
  await f.t.mutation(saveShiftHours, { ...f.manager.scope, expectedVersion: 0,
    hours: { ...defaultCourierShiftHours, business: { start: "06:00", end: "22:00" } } });
  await f.t.mutation(recurringSave, input);
  expect((await f.t.query(available, f.attendant.scope)).people).toHaveLength(2);
  vi.setSystemTime(new Date("2026-11-28T03:00:00Z"));
  expect((await f.t.query(available, f.attendant.scope)).people).toHaveLength(0);
});
it("DEC566 valida a equipe inteira antes de registrar um turno e a grava uma vez", async () => {
  const f = await fixture();
  const startAt = Date.now() - 60_000;
  const endAt = Date.now() + 60_000;
  const args = {
    ...f.manager.scope,
    courierId: f.courier.id,
    additionalCourierIds: [f.other.id, f.outside.id],
    startAt,
    endAt,
    shift: "night" as const,
    expectedVersion: 0,
    operationId: nonce(951),
  };
  await expect(f.t.mutation(save, args)).rejects.toThrow("dispatch_invalid");
  expect(await f.t.run((ctx) => ctx.db.query("deliveryCourierPeriods").collect())).toEqual([]);
  await expect(f.t.mutation(save, { ...args, additionalCourierIds: [f.other.id] }))
    .resolves.toEqual({ version: 1 });
  await expect(f.t.mutation(save, {
    ...args,
    courierId: f.other.id,
    additionalCourierIds: [f.courier.id, f.other.id],
  })).resolves.toEqual({ version: 1 });
  expect(await f.t.run((ctx) => ctx.db.query("deliveryCourierPeriods").collect()))
    .toHaveLength(2);
  const selected = await f.t.query(available, f.manager.scope);
  expect(selected.people.map((person) => person.id)).toEqual([f.courier.id, f.other.id]);
  const window = { ...f.manager.scope, currentCourierId: f.courier.id, refreshMinute: 1 };
  expect(await f.t.query(activeWindow, window)).toEqual({ startAt, endAt, shift: "night" });
  await expect(f.t.query(activeWindow, { ...window, ...f.attendant.scope }))
    .rejects.toThrow("client_forbidden");
});

it("DEC565 só a gerência grava modelos e os horários salvos não mudam a escala", async () => {
  const f = await fixture();
  const before = await f.t.query(shiftHours, f.manager.scope);
  expect(before).toEqual({ hours: defaultCourierShiftHours, version: 0 });
  const hours = {
    ...before.hours,
    night: { start: "19:30", end: "01:00" },
  };
  const saveArgs = { ...f.manager.scope, hours, expectedVersion: 0 };
  await expect(f.t.mutation(saveShiftHours, { ...saveArgs, ...f.attendant.scope }))
    .rejects.toThrow("client_forbidden");
  await expect(f.t.mutation(saveShiftHours, { ...saveArgs, unit: "filial" }))
    .rejects.toThrow("client_forbidden");
  await expect(f.t.mutation(saveShiftHours, {
    ...saveArgs,
    hours: { ...hours, night: { start: "19:30", end: "19:30" } },
  })).rejects.toThrow("dispatch_invalid");
  expect(await f.t.mutation(saveShiftHours, saveArgs)).toEqual({ version: 1 });
  expect(await f.t.mutation(saveShiftHours, saveArgs)).toEqual({ version: 1 });
  expect(await f.t.query(shiftHours, f.manager.scope)).toEqual({ hours, version: 1 });
  expect(await f.t.query(available, f.manager.scope)).toMatchObject({
    configured: false,
    version: 0,
  });

  const startAt = Date.now() - 60000;
  const endAt = startAt + 3600000;
  await f.t.mutation(save, {
    ...f.manager.scope,
    courierId: f.courier.id,
    startAt,
    endAt,
    shift: "night",
    expectedVersion: 0,
    operationId: nonce(950),
  });
  await expect(f.t.mutation(saveShiftHours, { ...saveArgs, hours: before.hours }))
    .rejects.toThrow("dispatch_conflict");
  await f.t.mutation(saveShiftHours, {
    ...saveArgs,
    expectedVersion: 1,
    hours: before.hours,
  });
  expect(await f.t.run((ctx) => ctx.db.query("deliveryCourierPeriods").collect()))
    .toMatchObject([{ startAt, endAt, shift: "night" }]);
  expect(await f.t.query(available, f.manager.scope)).toMatchObject({
    configured: true,
    version: 1,
    people: [{ id: f.courier.id }],
  });
});

describe("DEC382 períodos e designação", () => {
  it("não auto-designa sem configuração; períodos sobrepostos deduplicam e não limitam a pessoa", async () => {
    const f = await fixture();
    await f.t.run((ctx) => assignPeriodCourier(ctx, "matriz", f.order, f.fact));
    expect(
      await f.t.run((ctx) => ctx.db.query("orderDispatches").collect()),
    ).toHaveLength(0);
    for (let n = 0; n < 15; n++) await f.period();
    const state = await f.t.query(available, f.manager.scope);
    expect(state).toMatchObject({
      configured: true,
      version: 15,
      people: [{ id: f.courier.id }],
    });
    await f.t.run((ctx) => assignPeriodCourier(ctx, "matriz", f.order, f.fact));
    await f.t.run((ctx) => assignPeriodCourier(ctx, "matriz", f.order, f.fact));
    expect(
      await f.t.run((ctx) => ctx.db.query("orderDispatches").collect()),
    ).toMatchObject([{ assignedTo: f.courier.id, version: 1 }]);

    expect(
      await f.t.run((ctx) => ctx.db.query("orderDispatchEvents").collect()),
    ).toHaveLength(1);
  });
  it("dois entregadores exigem escolha; agenda alterada impede seleção obsoleta e repetição recupera o resultado", async () => {
    const f = await fixture();
    await f.period();
    await f.period(f.other.id);
    await f.t.run((ctx) => assignPeriodCourier(ctx, "matriz", f.order, f.fact));
    expect(
      await f.t.run((ctx) => ctx.db.query("orderDispatches").collect()),
    ).toHaveLength(0);
    const args = {
      ...f.attendant.scope,
      mode: "atendimento" as const,
      order: f.order,
      action: "assign" as const,
      courierId: f.courier.id,
      expectedScheduleVersion: 2,
      expectedVersion: 0,
      operationId: nonce(201),
    };
    const result = await f.t.mutation(api.operations.dispatch.change, args);
    await f.period();
    expect(await f.t.mutation(api.operations.dispatch.change, args)).toEqual(
      result,
    );
    await expect(
      f.t.mutation(api.operations.dispatch.change, {
        ...args,
        courierId: f.other.id,
        expectedVersion: 1,
        operationId: nonce(202),
      }),
    ).rejects.toThrow("dispatch_schedule_changed");
    expect((await f.t.run((ctx) => ctx.db.get(result.id)))?.assignedTo).toBe(
      f.courier.id,
    );
  });
  it("somente gerência cadastra, respeita unidade e inatividade, não altera pedidos em andamento", async () => {
    const f = await fixture();
    const args = {
      ...f.manager.scope,
      courierId: f.courier.id,
      startAt: Date.now() - 60000,
      endAt: Date.now() + 3600000,
      expectedVersion: 0,
      operationId: nonce(301),
    };
    await expect(
      f.t.mutation(save, { ...args, ...f.attendant.scope }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.mutation(save, { ...args, courierId: f.outside.id }),
    ).rejects.toThrow("dispatch_invalid");
    const result = await f.t.mutation(save, args);
    expect(await f.t.mutation(save, args)).toEqual(result);
    await f.t.run((ctx) => assignPeriodCourier(ctx, "matriz", f.order, f.fact));
    const period = (
      await f.t.run((ctx) => ctx.db.query("deliveryCourierPeriods").collect())
    )[0];
    await f.t.mutation(save, {
      ...args,
      cancelId: period._id,
      expectedVersion: 1,
      operationId: nonce(302),
    });
    expect((await f.t.query(available, f.manager.scope)).people).toHaveLength(
      0,
    );
    expect(
      await f.t.run((ctx) => ctx.db.query("orderDispatches").collect()),
    ).toMatchObject([{ assignedTo: f.courier.id, version: 1 }]);
    const delivery = {
      ...f.courier.scope,
      mode: "delivery" as const,
      order: f.order,
    };
    await expect(f.t.query(available, f.courier.scope)).rejects.toThrow(
      "client_forbidden",
    );
    const proof = await f.t.query(api.operations.dispatch.detail, delivery);
    const receipt = {
      ...delivery,
      expectedVersion: 1,
      expectedFingerprint: proof.handoff.fingerprint,
    };
    await f.t.mutation(api.operations.dispatch.checkReceipt, receipt);
    await f.t.mutation(api.operations.dispatch.confirmReceipt, receipt);
    await f.t.run(async (ctx) => {
      await ctx.db.insert("paymentTerminals", {
        unit: "matriz",
        name: "Sipag teste",
        brand: "Sipag",
        terminalNumber: "TESTE-611",
        active: true,
        version: 2,
        holderId: f.courier.id,
        holderName: "Entregador de teste",
        issued: f.fact,
        custody: {
          accepted: {
            at: f.fact.at,
            actor: { operatorId: f.courier.id, name: "Entregador de teste", role: "delivery" },
          },
        },
        updated: f.fact,
      });
    });
    await f.t.mutation(api.operations.dispatch.change, {
      ...delivery,
      action: "depart",
      expectedVersion: 1,
      operationId: nonce(303),
    });
    expect(
      (await f.t.query(api.operations.dispatch.detail, delivery)).dispatch
        ?.state,
    ).toBe("en_route");
  });
  it("mudança de dia e limites início/fim usam horário do servidor", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-16T03:59:00Z"));
    const f = await fixture();
    const start = Date.now() + 60000,
      end = start + 120000;
    await f.period(f.courier.id, start, end);
    expect((await f.t.query(available, f.manager.scope)).people).toHaveLength(
      0,
    );
    vi.setSystemTime(start);
    expect(
      (await f.t.query(available, { ...f.manager.scope, refreshMinute: 1 }))
        .people,
    ).toHaveLength(1);
    vi.setSystemTime(end);
    expect(
      (await f.t.query(available, { ...f.manager.scope, refreshMinute: 2 }))
        .people,
    ).toHaveLength(0);
  });
});
