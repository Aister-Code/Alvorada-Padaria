import { describe, it, expect } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import {
  cashHandoffDetail,
  cashHandoffChange,
} from "../../src/pages/operations/cashHandoffApi";
import { enqueueConference } from "./fulfillment";
import { dispatchKey } from "./dispatchContracts";
import { sessionDigest } from "../auth/sessionUtils";
const modules = {
  "./_generated/api.js": () => import("../_generated/api"),
  "./_generated/server.js": () => import("../_generated/server"),
  "./operations/cashHandoff.ts": () => import("./cashHandoff"),
  "./operations/dispatch.ts": () => import("./dispatch"),
  "./operations/fulfillment.ts": () => import("./fulfillment"),
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");
async function fixture(encomenda = false) {
  const t = convexTest(schema, modules);
  let sequence = 528100;
  async function person(
    code: string,
    role: string,
    n: number,
    units = ["matriz"],
  ) {
    const id = await t.run(async (ctx) => {
      const id = await ctx.db.insert("operators", {
        operatorId: code,
        name: code,
        role,
        units,
        active: true,
        pinHash: "fixture",
      });
      await ctx.db.insert("operatorSessions", {
        operatorRef: id,
        credentialHash: await sessionDigest(nonce(n)),
        baseRole: role,
        units,
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 600000,
      });
      return id;
    });
    return { id, credential: nonce(n) };
  }
  const manager = await person("002", "gerente", 1),
    cashier = await person("003", "caixa", 2),
    courier = await person("004", "delivery", 3),
    other = await person("005", "delivery", 4),
    foreign = await person("006", "caixa", 5, ["filial"]);
  const rows = await t.run(async (ctx) => {
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "food",
      active: true,
      order: 1,
    });
    const productId = await ctx.db.insert("products", {
      categoryId,
      name: "Misto",
      price: 120,
      basePrice: 120,
      priceStatus: "confirmado",
      active: true,
      featured: false,
    });
    const pedidoId = await ctx.db.insert("pedidos", {
      unit: "matriz",
      numero: "000024",
      canalOrigem: "balcao",
      modalidadeAtendimento: "delivery",
      status: "pronto",
      statusEntidade: "ativo",
      operadorAberturaId: manager.id,
      operadorAberturaNomeSnapshot: "002",
      clienteNomeSnapshot: "Ana fictícia",
      totalBruto: 120,
      totalLiquido: 120,
      dataAbertura: new Date().toISOString(),
      conferenceRequired: true,
      ...(encomenda
        ? {
            encomenda: {
              dueAt: Date.now(),
              version: 1,
              confirmedAt: Date.now(),
              startedAt: Date.now(),
              details: { flavors: "", measure: "", decoration: "", note: "" },
            },
          }
        : {}),
    });
    await ctx.db.insert("itensPedido", {
      pedidoId,
      unit: "matriz",
      produtoId: productId,
      nomeProdutoSnapshot: "Misto",
      precoProdutoSnapshot: 120,
      categoriaProdutoSnapshot: "Lanches",
      quantidade: 1,
      subtotal: 120,
      statusProducao: "pronto",
      statusEntidade: "ativo",
      dataAdicionado: new Date().toISOString(),
      presencialSentAt: Date.now(),
      presencialSentBy: manager.id,
    });
    const order = { kind: "presencial" as const, pedidoId };
    const fact = {
      actor: { operatorId: cashier.id, name: "003", role: "caixa" },
      at: Date.now(),
    };
    const financeId = await ctx.db.insert("orderFinancialRecords", {
      unit: "matriz",
      order,
      orderKey: dispatchKey(order),
      version: 1,
      state: "pending",
      paymentPreference: {
        method: "pix",
        portions: [
          { method: "pix", amountCents: 5000 },
          { method: "cash", amountCents: 7000 },
        ],
        cashChange: "change",
        cashTenderCents: 10000,
      },
      receipt: {
        method: "pix",
        amountCents: 5000,
        tenderCents: null,
        changeCents: null,
        terminal: null,
        reference: null,
        fact,
      },
      updatedAt: Date.now(),
    });
    const actor = (await ctx.db.get(manager.id))!;
    await enqueueConference(ctx, "matriz", order, actor);
    return { order, financeId, pedidoId };
  });
  const base = { unit: "matriz", order: rows.order };
  const review = (await t.query(api.operations.fulfillment.detail, {
    ...base,
    credential: manager.credential,
  }))!;
  await t.mutation(api.operations.fulfillment.change, {
    ...base,
    credential: manager.credential,
    action: "confirm",
    expectedVersion: review.version,
    expectedFingerprint: review.reviewFingerprint,
    operationId: nonce(++sequence),
  });
  await t.mutation(api.operations.dispatch.change, {
    ...base,
    credential: manager.credential,
    mode: "atendimento",
    action: "assign",
    courierId: courier.id,
    expectedVersion: 0,
    operationId: nonce(++sequence),
  });
  const detail = (credential = cashier.credential) =>
    t.query(cashHandoffDetail, { ...base, credential });
  const change = async (
    action: "deliver" | "receive",
    credential = action === "deliver" ? cashier.credential : courier.credential,
  ) => {
    const data = (await detail(credential))!;
    return t.mutation(cashHandoffChange, {
      ...base,
      credential,
      action,
      expectedVersion: data.version,
      fingerprint: data.fingerprint,
      operationId: nonce(++sequence),
    });
  };
  async function confer(action: "confirm" | "release") {
    const data = (await t.query(api.operations.fulfillment.detail, {
      ...base,
      credential: manager.credential,
    }))!;
    return t.mutation(api.operations.fulfillment.change, {
      ...base,
      credential: manager.credential,
      action,
      expectedVersion: data.version,
      expectedFingerprint: data.reviewFingerprint,
      expectedCourierVersion: 1,
      operationId: nonce(++sequence),
    });
  }
  return {
    t,
    ...rows,
    base,
    manager,
    cashier,
    courier,
    other,
    foreign,
    detail,
    change,
    confer,
  };
}
describe("DEC528 custódia entre caixa e entregador", () => {
  it.each([false, true])(
    "conferência independente, dinheiro parcial, bloqueio e liberação; encomenda=%s",
    async (encomenda) => {
      const f = await fixture(encomenda);
      await expect(f.confer("release")).rejects.toThrow(
        "cash_handoff_required",
      );
      expect(await f.detail()).toMatchObject({
        receivedCents: 5000,
        balanceCents: 7000,
        changeCents: 3000,
        canDeliver: true,
        blocked: true,
      });
      await f.change("deliver");
      await expect(f.confer("release")).rejects.toThrow(
        "cash_handoff_required",
      );
      expect(await f.detail(f.courier.credential)).toMatchObject({
        canReceive: true,
        fundCents: 3000,
      });
      await f.change("receive");
      expect(await f.detail()).toMatchObject({
        receivedCents: 5000,
        balanceCents: 7000,
        acknowledged: true,
        blocked: false,
      });
      await f.confer("release");
      const conference = await f.t.query(api.operations.fulfillment.detail, {
        ...f.base,
        credential: f.manager.credential,
      });
      expect(conference).toMatchObject({
        state: "released",
        reviewer: { id: "002", name: "002" },
      });
      const events = await f.t.run((ctx) =>
        ctx.db.query("orderFinancialEvents").collect(),
      );
      expect(events.map((e) => e.action)).toEqual([
        "fund_delivered",
        "fund_received",
      ]);
      expect(
        await f.t.run((ctx) => ctx.db.query("orderFinancialSales").collect()),
      ).toHaveLength(0);
    },
  );
  it("somente caixa entrega e somente entregador designado recebe, com unidade válida", async () => {
    const f = await fixture();
    await expect(f.change("deliver", f.courier.credential)).rejects.toThrow(
      "client_forbidden",
    );
    await expect(f.detail(f.foreign.credential)).rejects.toThrow(
      "client_forbidden",
    );
    await f.change("deliver");
    await expect(f.change("receive", f.other.credential)).rejects.toThrow(
      "client_forbidden",
    );
    await expect(f.change("receive", f.manager.credential)).rejects.toThrow(
      "client_forbidden",
    );
  });
  it("repetição de entrega não duplica dinheiro; payload antigo não é aceito para novo comando", async () => {
    const f = await fixture(),
      data = (await f.detail())!;
    const args = {
      ...f.base,
      credential: f.cashier.credential,
      action: "deliver" as const,
      expectedVersion: data.version,
      fingerprint: data.fingerprint,
      operationId: nonce(528999),
    };
    expect(await f.t.mutation(cashHandoffChange, args)).toEqual(
      await f.t.mutation(cashHandoffChange, args),
    );
    expect((await f.detail())?.fundCents).toBe(3000);
    await expect(
      f.t.mutation(cashHandoffChange, { ...args, operationId: nonce(528998) }),
    ).rejects.toThrow("finance_conflict");
    await f.change("receive");
    await f.t.run((ctx) =>
      ctx.db.patch(f.financeId, {
        paymentPreference: {
          method: "cash",
          cashChange: "change",
          cashTenderCents: 13000,
        },
      }),
    );
    expect(await f.detail()).toMatchObject({
      acknowledged: false,
      blocked: true,
    });
  });
  it("saída também rejeita confirmação antiga mesmo depois da liberação", async () => {
    const f = await fixture();
    await f.change("deliver");
    await f.change("receive");
    await f.confer("release");
    const old = await f.t.query(api.operations.dispatch.detail, {
      ...f.base,
      credential: f.courier.credential,
      mode: "delivery",
    });
    await f.t.run(async (ctx) => {
      await ctx.db.patch(f.financeId, { fundReceived: undefined });
      const conference = (await ctx.db.query("orderConferences").collect())[0];
      await ctx.db.insert("paymentTerminals", {
        unit: "matriz",
        name: "Sipag teste",
        brand: "Sipag",
        terminalNumber: "TESTE-611",
        active: true,
        version: 2,
        holderId: f.courier.id,
        holderName: "Entregador de teste",
        issued: conference.sender,
        custody: {
          accepted: {
            at: conference.sender.at,
            actor: { operatorId: f.courier.id, name: "Entregador de teste", role: "delivery" },
          },
        },
        updated: conference.sender,
      });
      await ctx.db.insert("orderDispatchConfirmations", {
        unit: "matriz",
        order: f.order,
        dispatchId: old.dispatch!.id,
        fingerprint: old.handoff.fingerprint,
        checked: conference.sender,
        fact: conference.sender,
        outcome: "received",
      });
    });
    await expect(
      f.t.mutation(api.operations.dispatch.change, {
        ...f.base,
        credential: f.courier.credential,
        mode: "delivery",
        action: "depart",
        expectedVersion: old.dispatch!.version,
        operationId: nonce(528997),
      }),
    ).rejects.toThrow("cash_handoff_required");
  });
});
