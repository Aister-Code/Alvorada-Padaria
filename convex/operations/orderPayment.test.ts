import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionArgs,
  type FunctionReturnType,
} from "convex/server";
import type * as PaymentApi from "./orderPayment";
type Endpoints = ApiFromModules<{
  orderPayment: typeof PaymentApi;
}>["orderPayment"];
import schema from "../schema";
import { api } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
const read = makeFunctionReference<
  "query",
  FunctionArgs<Endpoints["detail"]>,
  FunctionReturnType<Endpoints["detail"]>
>("operations/orderPayment:detail");
const write = makeFunctionReference<
  "mutation",
  FunctionArgs<Endpoints["save"]>,
  FunctionReturnType<Endpoints["save"]>
>("operations/orderPayment:save");
const modules = {
  "./caixa/vendas.ts": () => import("../caixa/vendas"),
  "./operations/orderPayment.ts": () => import("./orderPayment"),
  "./operations/finance.ts": () => import("./finance"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./_generated/api.js": () => import("../_generated/api.js"),
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");
const choice = {
  method: "pix" as const,
  cashChange: null,
  cashTenderCents: null,
  portions: [
    { method: "pix" as const, amountCents: 2000 },
    { method: "credit" as const, amountCents: 3300 },
  ],
};
async function fixture(unit = "matriz", role = "gerente") {
  const t = convexTest(schema, modules),
    credential = nonce(900356);
  const actor = await t.run(async (ctx) => {
    const id = await ctx.db.insert("operators", {
      operatorId: "GER-356",
      name: "Gerente fictício",
      role,
      units: [unit],
      active: true,
      pinHash: "fixture",
    });
    await ctx.db.insert("operatorSessions", {
      credentialHash: await sessionDigest(credential),
      operatorRef: id,
      baseRole: role,
      units: [unit],
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 600000,
    });
    return id;
  });
  const pedidoId = await t.run((ctx) =>
    ctx.db.insert("pedidos", {
      unit,
      numero: "356",
      canalOrigem: "balcao",
      modalidadeAtendimento: "balcao",
      status: "entregue",
      statusEntidade: "ativo",
      operadorAberturaId: actor,
      operadorAberturaNomeSnapshot: "Gerente fictício",
      totalBruto: 53,
      totalLiquido: 53,
      dataAbertura: new Date().toISOString(),
    }),
  );
  const scope = { credential, unit, mode: "caixa" as const },
    order = { kind: "presencial" as const, pedidoId };
  let sequence = 910000;
  const data = () => t.query(read, { ...scope, order });
  const act = async (
    action: FunctionArgs<typeof api.operations.finance.change>["action"],
    payment?: FunctionArgs<typeof api.operations.finance.change>["payment"],
    cashCents?: number,
  ) =>
    t.mutation(api.operations.finance.change, {
      ...scope,
      order,
      expectedVersion: (await data()).record?.version ?? 0,
      operationId: nonce(++sequence),
      action,
      ...(payment ? { payment } : {}),
      ...(cashCents !== undefined ? { cashCents } : {}),
      ...(action === "refund" ? { note: "Devolução autorizada" } : {}),
    });
  return { t, scope, order, data, act, actor };
}
describe("DEC507 autorização de recebimento independente da etapa", () => {
  it.each(["aberto", "em_producao", "pronto", "entregue"] as const)(
    "recebe parcial em %s sem avançar a operação",
    async (status) => {
      const f = await fixture();
      await f.t.run((ctx) => ctx.db.patch(f.order.pedidoId, { status }));
      expect((await f.data()).canReceive).toBe(true);
      await f.act("receive", { method: "pix", amountCents: 2000 });
      expect((await f.data()).receivedCents).toBe(2000);
      expect(
        (await f.t.run((ctx) => ctx.db.get(f.order.pedidoId)))?.status,
      ).toBe(status);
      expect((await f.data()).record?.served).toBeUndefined();
      expect(
        await f.t.run((ctx) => ctx.db.query("vendas").collect()),
      ).toHaveLength(0);
    },
  );
  it("consulta não autoriza cancelado nem cria recebimento para venda já encerrada", async () => {
    const f = await fixture();
    await f.t.run((ctx) =>
      ctx.db.patch(f.order.pedidoId, { status: "cancelado" }),
    );
    expect((await f.data()).canReceive).toBe(false);
    await f.t.run((ctx) => ctx.db.patch(f.order.pedidoId, { status: "pago" }));
    expect((await f.data()).canReceive).toBe(false);
    expect((await f.data()).receivedCents).toBe(0);
  });
  it("mantém papel, funções delegadas e unidade como fonte de autorização", async () => {
    const f = await fixture("matriz", "producao");
    await expect(f.data()).rejects.toThrow("client_forbidden");
    await expect(
      f.act("receive", { method: "pix", amountCents: 1000 }),
    ).rejects.toThrow("client_forbidden");
    await f.t.run((ctx) =>
      ctx.db.insert("productionAssignments", {
        operatorRef: f.actor,
        unit: "matriz",
        functions: ["caixa"],
        stations: [],
        version: 1,
        updatedBy: f.actor,
        updatedAt: Date.now(),
      }),
    );
    expect((await f.data()).canReceive).toBe(true);
    await f.act("receive", { method: "pix", amountCents: 1000 });
    expect((await f.data()).receivedCents).toBe(1000);
    await expect(
      f.t.query(read, { ...f.scope, unit: "filial-1", order: f.order }),
    ).rejects.toThrow("client_forbidden");
  });
});
describe("DEC356 escolha e recebimentos em parcelas", () => {
  it("escolha não recebe dinheiro; replay preserva o evento e conflito não substitui plano", async () => {
    const f = await fixture(),
      before = await f.data();
    const args = {
      ...f.scope,
      order: f.order,
      preference: choice,
      expectedFingerprint: before.fingerprint,
      operationId: nonce(1),
    };
    await f.t.mutation(write, args);
    await f.t.mutation(write, args);
    expect((await f.data()).receivedCents).toBe(0);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderFinancialEvents").collect()),
    ).toHaveLength(1);
    await expect(
      f.t.mutation(write, {
        ...args,
        preference: { ...choice, method: "cash" },
      }),
    ).rejects.toThrow("finance_operation_conflict");
  });
  it.each(["matriz", "filial-1"])(
    "%s: primeira parcela permanece, excesso e conferência prematura são recusados, venda é única",
    async (unit) => {
      const f = await fixture(unit),
        before = await f.data();
      await f.t.mutation(write, {
        ...f.scope,
        order: f.order,
        preference: choice,
        expectedFingerprint: before.fingerprint,
        operationId: nonce(2),
      });
      await f.act("receive", {
        method: "pix",
        amountCents: 2000,
        reference: "PIX-356",
      });
      const first = (await f.data()).record!;
      expect(first.receipt?.amountCents).toBe(2000);
      await expect(f.act("check", undefined, 0)).rejects.toThrow(
        "finance_conflict",
      );
      await expect(
        f.act("receive_supplement", {
          method: "credit",
          amountCents: 3301,
          terminal: "Sipag",
        }),
      ).rejects.toThrow();
      expect((await f.data()).record?.receipt).toEqual(first.receipt);
      await f.act("receive_supplement", {
        method: "credit",
        amountCents: 3300,
        terminal: "Sipag",
        reference: "CARD-356",
      });
      await f.act("check", undefined, 0);
      const sales = await f.t.run((ctx) =>
        ctx.db.query("orderFinancialSales").collect(),
      );
      expect(sales).toHaveLength(1);
      expect(sales[0].method).toBe("mixed");
      expect(sales[0].payments).toEqual(choice.portions);
      const legacy = await f.t.run((ctx) => ctx.db.query("vendas").collect());
      expect(legacy).toHaveLength(1);
      expect(legacy[0].payments).toEqual(choice.portions);
      await expect(f.act("check", undefined, 0)).rejects.toThrow();
    },
  );
  it("escolha e desconto não podem sobrescrever um recebimento confirmado", async () => {
    const f = await fixture("filial-1");
    await f.act("receive", { method: "pix", amountCents: 2000 });
    const before = await f.data();
    await expect(
      f.t.mutation(write, {
        ...f.scope,
        order: f.order,
        preference: choice,
        discountCents: 1000,
        expectedFingerprint: before.fingerprint,
        operationId: nonce(3),
      }),
    ).rejects.toThrow("finance_invalid_state");
    expect((await f.data()).record?.receipt).toEqual(before.record?.receipt);
    await expect(
      f.t.mutation(api.caixa.vendas.fecharVenda, {
        credential: f.scope.credential,
        unit: f.scope.unit,
        pedidoId: f.order.pedidoId,
        formaPagamento: "pix",
      }),
    ).rejects.toThrow("finance_managed_payment");
  });
  it("Filial conserva desconto anterior ao pagamento e dinheiro/troco apenas da parte recebida", async () => {
    const f = await fixture("filial-1"),
      before = await f.data();
    const preference = {
      ...choice,
      portions: [
        { method: "pix" as const, amountCents: 2000 },
        { method: "cash" as const, amountCents: 2300 },
      ],
      cashChange: "change" as const,
      cashTenderCents: 5000,
    };
    await f.t.mutation(write, {
      ...f.scope,
      order: f.order,
      preference,
      discountCents: 1000,
      expectedFingerprint: before.fingerprint,
      operationId: nonce(4),
    });
    expect((await f.data()).totalCents).toBe(4300);
    await f.act("receive", { method: "pix", amountCents: 2000 });
    await f.act("receive_supplement", {
      method: "cash",
      amountCents: 2300,
      tenderCents: 5000,
      changeCents: 2700,
    });
    await f.act("check", undefined, 2300);
    expect(
      await f.t.run(
        async (ctx) => (await ctx.db.get(f.order.pedidoId))?.status,
      ),
    ).toBe("pago");
  });
  it("a unidade continua isolada e valores fracionários/zero não são recebidos", async () => {
    const f = await fixture();
    await expect(
      f.t.query(read, { ...f.scope, unit: "filial-1", order: f.order }),
    ).rejects.toThrow("client_forbidden");
    for (const amountCents of [0, -1, 1.5, 5301])
      await expect(
        f.act("receive", { method: "pix", amountCents }),
      ).rejects.toThrow();
    expect((await f.data()).receivedCents).toBe(0);
  });
});

it("DEC356: devoluções por partes mantêm pendência e encerram pelo saldo total", async () => {
  const f = await fixture();
  await f.act("receive", { method: "pix", amountCents: 2000 });
  await f.act("receive_supplement", {
    method: "credit",
    amountCents: 3300,
    terminal: "Sipag",
  });
  await f.act("check", undefined, 0);
  await f.t.run(async (ctx) => {
    await ctx.db.patch(f.order.pedidoId, { totalLiquido: 30 });
    const record = (await ctx.db.query("orderFinancialRecords").first())!;
    await ctx.db.patch(record._id, { adjustmentVersion: 1, state: "pending" });
  });
  await f.act("refund", {
    method: "credit",
    amountCents: 1000,
    reference: "REF-1",
  });
  expect((await f.data()).receivedCents).toBe(4300);
  await expect(f.act("check", undefined, 0)).rejects.toThrow(
    "finance_conflict",
  );
  await f.act("refund", {
    method: "credit",
    amountCents: 1300,
    reference: "REF-2",
  });
  await f.act("check", undefined, 0);
  expect((await f.data()).receivedCents).toBe(3000);
  expect((await f.data()).record?.refunds).toHaveLength(2);
});

const reportRead = makeFunctionReference<
  "query",
  FunctionArgs<Endpoints["report"]>,
  FunctionReturnType<Endpoints["report"]>
>("operations/orderPayment:report");
it("DEC356: relatório mostra só transações factuais por forma e preserva unidade", async () => {
  const f = await fixture(),
    before = await f.data();
  await f.t.mutation(write, {
    ...f.scope,
    order: f.order,
    preference: choice,
    expectedFingerprint: before.fingerprint,
    operationId: nonce(99),
  });
  const args = {
    credential: f.scope.credential,
    unit: f.scope.unit,
    paginationOpts: { numItems: 20, cursor: null },
  };
  expect((await f.t.query(reportRead, args)).page).toEqual([]);
  await f.act("receive", {
    method: "pix",
    amountCents: 2000,
    reference: "PIX-FICTICIO",
  });
  await f.act("receive_supplement", {
    method: "credit",
    amountCents: 3300,
    terminal: "Sipag",
    reference: "CARD-FICTICIO",
  });
  const parts = (await f.t.query(reportRead, args)).page;
  expect(parts.map((p) => [p.method, p.amountCents]).sort()).toEqual([
    ["credit", 3300],
    ["pix", 2000],
  ]);
  expect(
    parts.every((p) => p.kind === "received" && p.actor === "Gerente fictício"),
  ).toBe(true);
  await expect(
    f.t.query(reportRead, { ...args, unit: "filial-1" }),
  ).rejects.toThrow("client_forbidden");
  await f.t.run(async (ctx) => {
    const op = (await ctx.db.query("operators").first())!;
    await ctx.db.patch(op._id, { role: "atendente" });
    const session = (await ctx.db.query("operatorSessions").first())!;
    await ctx.db.patch(session._id, { baseRole: "atendente" });
  });
  await expect(f.t.query(reportRead, args)).rejects.toThrow("client_forbidden");
});
