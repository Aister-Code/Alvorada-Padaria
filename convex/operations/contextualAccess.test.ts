import { convexTest } from "convex-test";
import { makeFunctionReference } from "convex/server";
import { expect, it } from "vitest";
import schema from "../schema";
import { api } from "../_generated/api";
import { contextualPermission, consumeContextualPermission } from "./contextualAccess";

const modules = {
  "./operations/contextualAccess.ts": () => import("./contextualAccess"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./_generated/server.js": () => import("../_generated/server.js"),
};
const grant = makeFunctionReference<"mutation">("operations/contextualAccess:grant");
const setExtra = makeFunctionReference<"mutation">("operations/contextualAccess:setExtra");
const review = makeFunctionReference<"mutation">("operations/contextualAccess:reviewRefund");

async function fixture() {
  const t = convexTest(schema, modules);
  let count = 0;
  async function person(role: string) {
    const operatorId = String(++count);
    const name = "Pessoa " + operatorId;
    const id = await t.run(ctx => ctx.db.insert("operators", {
      operatorId, name, role, units: ["matriz"], active: true, pinHash: "pin_4826",
    }));
    const credential = operatorId.padStart(64, "0");
    await t.mutation(api.auth.operators.loginOperator, { operatorId, pinHash: "pin_4826", credential });
    return { id, name, scope: { credential, unit: "matriz" } };
  }
  const manager = await person("proprietaria");
  const worker = await person("delivery");
  const other = await person("delivery");
  const actor = { operatorId: manager.id, name: manager.name, role: "proprietaria" };
  async function createOrder(numero: string) {
    const pedidoId = await t.run(ctx => ctx.db.insert("pedidos", {
      unit: "matriz", numero, canalOrigem: "balcao", modalidadeAtendimento: "delivery",
      status: "pronto", statusEntidade: "ativo", operadorAberturaId: manager.id,
      operadorAberturaNomeSnapshot: manager.name, totalBruto: 27, totalLiquido: 27,
      dataAbertura: new Date().toISOString(),
    }));
    return { kind: "presencial" as const, pedidoId };
  }
  const order = await createOrder("581");
  const orderKey = "pdv:" + order.pedidoId;
  return { t, manager, worker, other, actor, order, orderKey, createOrder };
}

it("restringe uso único a ação, pedido, colaborador e versão; mantém extras revogáveis por unidade", async () => {
  const f = await fixture();
  const key = { unit: "matriz", order: f.order, action: "resolve_delivery_issue" as const, subject: "" };
  await f.t.run(ctx => ctx.db.insert("orderDispatches", {
    ...{ unit: key.unit, order: key.order }, orderKey: f.orderKey, version: 1, state: "assigned",
    issue: "Endereço divergente", assignedTo: f.worker.id, assignedName: f.worker.name,
    assigned: { at: Date.now(), actor: f.actor },
  }));
  const args = { ...key, ...f.manager.scope, operatorId: f.worker.id, version: 1, reason: "Conferir endereço" };
  await expect(f.t.mutation(grant, { ...args, ...f.other.scope })).rejects.toThrow();
  await f.t.mutation(grant, args);
  const otherOrder = await f.createOrder("582");
  await f.t.run(async ctx => {
    expect(await contextualPermission(ctx, key, f.other.id, 1)).toBeNull();
    expect(await contextualPermission(ctx, { ...key, order: otherOrder }, f.worker.id, 1)).toBeNull();
    expect(await contextualPermission(ctx, key, f.worker.id, 2)).toBeNull();
    const permission = await contextualPermission(ctx, key, f.worker.id, 1);
    expect(permission?.grant).toBeTruthy();
    await consumeContextualPermission(ctx, permission);
    expect(await contextualPermission(ctx, key, f.worker.id, 1)).toBeNull();
  });
  const extra = { ...f.manager.scope, operatorId: f.worker.id, action: key.action };
  await f.t.mutation(setExtra, { ...extra, enabled: true });
  await f.t.run(async ctx => {
    expect(await contextualPermission(ctx, { ...key, order: otherOrder }, f.worker.id, 2)).toEqual({ grant: null });
    expect(await contextualPermission(ctx, { ...key, unit: "filial" }, f.worker.id, 1)).toBeNull();
    expect(await contextualPermission(ctx, { ...key, action: "review_refund" }, f.worker.id, 1)).toBeNull();
  });
  await f.t.mutation(setExtra, { ...extra, enabled: false });
  expect(await f.t.run(ctx => contextualPermission(ctx, key, f.worker.id, 1))).toBeNull();
});

it("registra só a conferência da devolução e consome a autorização sem tocar no financeiro", async () => {
  const f = await fixture();
  const id = await f.t.run(ctx => ctx.db.insert("orderFinancialRecords", {
    unit: "matriz", order: f.order, orderKey: f.orderKey, version: 3, state: "settled",
    adjustmentVersion: 1, updatedAt: Date.now(),
    receipt: { method: "pix", amountCents: 3000, tenderCents: null, changeCents: null,
      terminal: null, reference: null, fact: { at: Date.now(), actor: f.actor } },
  }));
  const before = await f.t.run(ctx => ctx.db.get(id));
  const input = { ...f.worker.scope, order: f.order, version: 3, note: "Valor conferido" };
  await expect(f.t.mutation(review, input)).rejects.toThrow("client_forbidden");
  await f.t.mutation(grant, {
    ...f.manager.scope, order: f.order, action: "review_refund", subject: "",
    version: 3, operatorId: f.worker.id, reason: "Conferir valor",
  });
  await f.t.mutation(review, input);
  await f.t.mutation(review, input);
  await expect(f.t.mutation(review, { ...input, note: "Nova conferência" })).rejects.toThrow();
  await f.t.run(async ctx => {
    expect(await ctx.db.get(id)).toEqual(before);
    const rows = await ctx.db.query("refundReviews").collect();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ operatorId: f.worker.id, amountCents: 300, note: input.note });
    const permissions = await ctx.db.query("contextualOrderGrants").collect();
    expect(permissions[0].usedAt).toEqual(expect.any(Number));
  });
});
