import { convexTest } from "convex-test";
import { makeFunctionReference } from "convex/server";
import { expect, it } from "vitest";
import schema from "../schema";
import { api } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { FunctionArgs, FunctionReturnType } from "convex/server";
import type { summary } from "./equipmentWorkspace";

const summaryRef = makeFunctionReference<"query", FunctionArgs<typeof summary>, FunctionReturnType<typeof summary>>(
  "operations/equipmentWorkspace:summary",
);
const modules = {
  "./operations/equipmentWorkspace.ts": () => import("./equipmentWorkspace"),
  "./operations/attendancePrints.ts": () => import("./attendancePrints"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./_generated/server.js": () => import("../_generated/server.js"),
};

async function fixture() {
  const t = convexTest(schema, modules);
  async function person(code: string, role: string) {
    const name = "Pessoa " + code;
    const id = await t.run(ctx => ctx.db.insert("operators", {
      operatorId: code, name, role, units: ["matriz"], active: true, pinHash: "pin_4826",
    }));
    const credential = code.padStart(64, "0");
    await t.mutation(api.auth.operators.loginOperator, { operatorId: code, pinHash: "pin_4826", credential });
    return { id, name, scope: { credential, unit: "matriz" }, actor: { operatorId: id, name, role } };
  }
  const owner = await person("1", "proprietaria");
  const cashier = await person("2", "caixa");
  const otherCashier = await person("3", "caixa");
  const courier = await person("4", "delivery");
  return { t, owner, cashier, otherCashier, courier };
}

it("DEC-ERP-713 conta a fila ativa incluindo trabalhos além do histórico recente", async () => {
  const { t, owner, cashier, courier } = await fixture();
  const { jobId } = await t.mutation(api.operations.attendancePrints.test, {
    ...owner.scope, requestId: "a".repeat(64),
  });
  await t.run(async ctx => {
    const job = (await ctx.db.get(jobId))!;
    const { _id, _creationTime, ...row } = job;
    const now = Date.now();
    await ctx.db.insert("cashPrintStations", {
      unit: "matriz", label: "Caixa", model: "Elgin i9", printerName: "Elgin i9", paperWidthMm: 80,
      copies: 1, enabled: true, version: 1, secretHash: "hash-test",
      updatedAt: now, updatedBy: owner.actor, lastSeenAt: now - 35_000, ready: true,
    });
    for (let number = 0; number < 25; number++) await ctx.db.insert("cashPrintJobs", row);
    await ctx.db.insert("cashPrintJobs", { ...row, state: "processing", leaseUntil: now + 60_000 });
    await ctx.db.insert("cashPrintJobs", { ...row, state: "processing", leaseUntil: now - 60_000 });
    await ctx.db.insert("cashPrintJobs", { ...row, unit: "filial-1" });
    await ctx.db.insert("cashPrintJobs", { ...row, state: "sent" });
  });
  const result = await t.query(summaryRef, { ...cashier.scope, section: "print" });
  expect(result).toMatchObject({ section: "print", pendingJobs: 27, atLeast: false, station: { online: false, ready: true } });
  expect(result).not.toHaveProperty("station.secretHash");
  await expect(t.query(summaryRef, { ...courier.scope, section: "print" })).rejects.toThrow("client_forbidden");
});

it("DEC-ERP-713 separa o saldo da gaveta do fundo em circulação e respeita o titular do turno", async () => {
  const { t, owner, cashier, otherCashier, courier } = await fixture();
  await t.run(async ctx => {
    const now = Date.now();
    const fact = { at: now, actor: cashier.actor };
    await ctx.db.insert("cashShifts", { unit: "matriz", owner: cashier.actor, status: "open",
      opened: fact, openingCents: 10000, transfers: [] });
    const pedidoId = await ctx.db.insert("pedidos", {
      unit: "matriz", numero: "000028", canalOrigem: "balcao", modalidadeAtendimento: "delivery", status: "entregue",
      statusEntidade: "ativo", totalBruto: 55, totalLiquido: 55, operadorAberturaId: cashier.id,
      operadorAberturaNomeSnapshot: cashier.name, dataAbertura: new Date(now).toISOString(),
    });
    const initial = { order: { kind: "presencial" as const, pedidoId }, orderKey: "pdv:" + pedidoId,
      unit: "matriz", state: "pending" as const, version: 0, updatedAt: now };
    const fund = { amountCents: 1000, courierId: courier.id, fact };
    const current = { ...initial, version: 1, fund, settlementPending: true };
    const id: Id<"orderFinancialRecords"> = await ctx.db.insert("orderFinancialRecords", current);
    await ctx.db.insert("orderFinancialEvents", { unit: "matriz", orderKey: current.orderKey, action: "fund_delivered",
      actor: cashier.actor, at: now, version: 1, before: JSON.stringify(initial), after: JSON.stringify(current) });
    return id;
  });
  const result = await t.query(summaryRef, { ...cashier.scope, section: "cash" });
  expect(result).toMatchObject({ section: "cash", cash: { state: "open", drawerCents: 9000, circulatingCents: 1000,
    couriers: [{ id: courier.id, pendingCents: 1000, receivedCents: 0 }] } });
  expect(await t.query(summaryRef, { ...owner.scope, section: "cash" })).toEqual(result);
  expect(await t.query(summaryRef, { ...otherCashier.scope, section: "cash" })).toEqual({ section: "cash", cash: { state: "restricted" } });
});
