import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import { makeFunctionReference } from "convex/server";
import schema from "../schema";
import { api } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
import { dispatchKey } from "./dispatchContracts";
import { expectedCash, netReceived } from "./financeContracts";
import type * as RefundApi from "./deliveryRefunds";
import type {
  ApiFromModules,
  FunctionArgs,
  FunctionReturnType,
} from "convex/server";
type Detail = ApiFromModules<{
  refunds: typeof RefundApi;
}>["refunds"]["detail"];
const detailRef = makeFunctionReference<
  "query",
  FunctionArgs<Detail>,
  FunctionReturnType<Detail>
>("operations/deliveryRefunds:detail");
const modules = {
  "./operations/deliveryRefunds.ts": () => import("./deliveryRefunds"),
  "./operations/finance.ts": () => import("./finance"),
  "./_generated/server.js": () => import("../_generated/server.js"),
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");
async function fixture(
  received = 12300,
  total = 12000,
  method: "credit" | "cash" = "credit",
) {
  const t = convexTest(schema, modules),
    credential = nonce(541),
    scope = { credential, unit: "matriz", mode: "caixa" as const };
  const result = await t.run(async (ctx) => {
    const actor = await ctx.db.insert("operators", {
      operatorId: "541",
      name: "Teste",
      role: "gerente",
      units: ["matriz"],
      active: true,
      pinHash: "fixture",
    });
    await ctx.db.insert("operatorSessions", {
      operatorRef: actor,
      credentialHash: await sessionDigest(credential),
      baseRole: "gerente",
      units: ["matriz"],
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 600000,
    });
    const pedidoId = await ctx.db.insert("pedidos", {
      numero: "541",
      unit: "matriz",
      canalOrigem: "balcao",
      modalidadeAtendimento: "retirada",
      status: "pronto",
      statusEntidade: "ativo",
      operadorAberturaId: actor,
      operadorAberturaNomeSnapshot: "Teste",
      totalBruto: total / 100,
      totalLiquido: total / 100,
      dataAbertura: "2026-11-03",
    });
    const order = { kind: "presencial" as const, pedidoId },
      fact = {
        at: 541,
        actor: { operatorId: actor, name: "Teste", role: "gerente" },
      };
    const recordId = await ctx.db.insert("orderFinancialRecords", {
      unit: "matriz",
      order,
      orderKey: dispatchKey(order),
      version: 1,
      state: "pending",
      adjustmentVersion: 1,
      updatedAt: 541,
      receipt: {
        method,
        amountCents: received,
        tenderCents: null,
        changeCents: null,
        terminal: null,
        reference: "Original",
        fact,
      },
    });
    await ctx.db.insert("financialAccounts", {
      code: "004",
      reservedCodes: ["004"],
      name: "Taxas de recebimento",
      kind: "expense",
      defaultKey: "fees",
      active: true,
      version: 1,
      created: fact,
      updated: fact,
    });
    return { order, recordId };
  });
  const change = (
    extra: Partial<FunctionArgs<typeof api.operations.finance.change>> = {},
  ) =>
    t.mutation(api.operations.finance.change, {
      ...scope,
      order: result.order,
      expectedVersion: 1,
      operationId: nonce(542),
      action: "refund",
      note: "Taxa de entrega devolvida",
      payment: {
        method: "cash",
        amountCents: 300,
        reference: "Saída 541",
        confirmedExternalRefund: true,
        deliveryRefund: true,
      },
      ...extra,
    });
  return { t, scope, ...result, change };
}
describe("DEC541 devolução e custo real", () => {
  it("pagamento parcial apenas reduz o saldo, sem gerar devolução", async () => {
    const f = await fixture(5000);
    expect(
      (await f.t.query(detailRef, { ...f.scope, order: f.order }))?.amountCents,
    ).toBe(0);
    await expect(f.change()).rejects.toThrow("finance_invalid_state");
  });
  it("exige confirmação real e impede duplicidade, com taxa real contabilizada uma vez", async () => {
    const f = await fixture();
    await expect(
      f.change({
        payment: { method: "cash", reference: "Saída", deliveryRefund: true },
      }),
    ).rejects.toThrow("finance_refund_confirmation_required");
    const fee = {
      sourceKey: "receipt:541",
      retainedCents: 125,
      reference: "Extrato 541",
    };
    const first = await f.change({ fee });
    expect(await f.change({ fee })).toEqual(first);
    const record = await f.t.run((ctx) => ctx.db.get(f.recordId));
    expect(netReceived(record)).toBe(12000);
    expect(record?.refunds).toHaveLength(1);
    const entries = await f.t.run((ctx) =>
      ctx.db.query("accountingEntries").collect(),
    );
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      deltaCents: -125,
      lines: [{ accountKey: "fees", cents: -125 }],
    });
    expect(entries[0].saleId).toBeUndefined();
    await expect(
      f.change({ expectedVersion: first.version, operationId: nonce(543) }),
    ).rejects.toThrow("finance_invalid_state");
    await f.change({
      action: "reconcile_fee",
      payment: undefined,
      expectedVersion: first.version,
      operationId: nonce(544),
      fee: { ...fee, retainedCents: 0, reference: "Estorno da operadora" },
    });
    expect(
      (
        await f.t.run((ctx) => ctx.db.query("accountingEntries").collect())
      ).reduce((n, row) => n + row.deltaCents, 0),
    ).toBe(0);
  });
  it("não supõe taxa nem permite fonte falsa, percentual ou outra unidade", async () => {
    const f = await fixture();
    await expect(
      f.change({
        fee: { sourceKey: "forjado", retainedCents: 100, reference: "teste" },
      }),
    ).rejects.toThrow("finance_invalid_fee");
    await expect(
      f.change({
        fee: {
          sourceKey: "receipt:541",
          retainedCents: 1.5,
          reference: "teste",
        },
      }),
    ).rejects.toThrow("finance_invalid_fee");
    await expect(f.change({ mode: "atendimento" })).rejects.toThrow(
      "client_forbidden",
    );
    await expect(
      f.t.query(detailRef, { ...f.scope, unit: "filial-1", order: f.order }),
    ).rejects.toThrow("client_forbidden");
    await f.change();
    expect(
      await f.t.run((ctx) => ctx.db.query("accountingEntries").collect()),
    ).toHaveLength(0);
  });
  it("saída em dinheiro reduz conferência não contabilizada e preserva prestação do entregador", () => {
    const receipt = { method: "cash", amountCents: 12300 };
    expect(
      expectedCash({
        fund: { amountCents: 1000 },
        receipt: { ...receipt, courierId: "courier" },
        refunds: [{ method: "cash", amountCents: 300 }],
      }),
    ).toBe(13300);
    expect(
      expectedCash({
        receipt,
        refunds: [{ method: "cash", amountCents: 300 }],
      }),
    ).toBe(12000);
    expect(
      expectedCash({ receipt, refunds: [{ method: "pix", amountCents: 300 }] }),
    ).toBe(12300);
    expect(
      expectedCash({
        receipt: { method: "credit", amountCents: 12300 },
        refunds: [{ method: "cash", amountCents: 300 }],
      }),
    ).toBe(0);
    expect(
      expectedCash({
        receipt,
        refunds: [{ method: "cash", amountCents: 300 }],
        cashAccountedCents: 12300,
        cashRefundAccountedCents: 300,
      }),
    ).toBe(0);
  });
});
