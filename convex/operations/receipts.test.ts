import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import { api } from "../_generated/api";
import schema from "../schema";
import { dispatchKey } from "./dispatchContracts";
const modules = {
  "./_generated/api.js": () => import("../_generated/api"),
  "./_generated/server.js": () => import("../_generated/server"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./business/profile.ts": () => import("../business/profile"),
  "./operations/receipts.ts": () => import("./receipts"),
};
const identity = {
  legalName: "Empresa fictícia Ltda",
  tradeName: "Padaria fictícia",
  cnpj: "11222333000181",
  stateRegistration: "",
  address: {
    street: "Rua fictícia",
    number: "10",
    complement: "",
    neighborhood: "Centro",
    city: "Cidade fictícia",
    state: "RO",
    postalCode: "76900000",
  },
};
async function fixture() {
  const t = convexTest(schema, modules),
    credential = "a".repeat(64);
  const ids = await t.run(async (ctx) => {
    const operatorId = await ctx.db.insert("operators", {
      operatorId: "TEST",
      name: "Gestor fictício",
      role: "gerente",
      units: ["matriz"],
      active: true,
      pinHash: "pin_4826",
    });
    const categoryId = await ctx.db.insert("categories", {
      name: "Padaria",
      slug: "padaria",
      icon: "food",
      active: true,
      order: 1,
    });
    const productId = await ctx.db.insert("products", {
      categoryId,
      name: "Produto fictício",
      price: 10,
      active: true,
      featured: false,
    });
    const pedidoId = await ctx.db.insert("pedidos", {
      unit: "matriz",
      numero: "0042",
      canalOrigem: "balcao",
      modalidadeAtendimento: "balcao",
      status: "pago",
      statusEntidade: "ativo",
      operadorAberturaId: operatorId,
      operadorAberturaNomeSnapshot: "Gestor fictício",
      clienteNomeSnapshot: "PRIVATE-NAME",
      clienteTelefoneSnapshot: "PRIVATE-PHONE",
      totalBruto: 10.01,
      totalLiquido: 9.01,
      desconto: 1,
      dataAbertura: new Date().toISOString(),
    });
    await ctx.db.insert("itensPedido", {
      pedidoId,
      unit: "matriz",
      produtoId: productId,
      nomeProdutoSnapshot: "Produto fictício",
      precoProdutoSnapshot: 3.34,
      categoriaProdutoSnapshot: "Padaria",
      quantidade: 3,
      subtotal: 10.01,
      statusProducao: "pronto",
      statusEntidade: "ativo",
      dataAdicionado: new Date().toISOString(),
      observacaoItem: "Sem manteiga",
    });
    const order = { kind: "presencial" as const, pedidoId },
      fact = {
        at: Date.now(),
        actor: { operatorId, name: "Gestor fictício", role: "gerente" },
      };
    const financeId = await ctx.db.insert("orderFinancialRecords", {
      unit: "matriz",
      order,
      orderKey: dispatchKey(order),
      version: 1,
      state: "pending",
      receipt: {
        method: "cash",
        amountCents: 901,
        tenderCents: 2000,
        changeCents: 1099,
        terminal: null,
        reference: "PRIVATE-REFERENCE",
        fact,
      },
      updatedAt: Date.now(),
    });
    return { order, financeId };
  });
  await t.mutation(api.auth.operators.loginOperator, {
    operatorId: "TEST",
    pinHash: "pin_4826",
    credential,
  });
  const scope = { credential, unit: "matriz" };
  return {
    t,
    ...ids,
    scope,
    args: { ...scope, order: ids.order },
    save: () =>
      t.mutation(api.business.profile.save, {
        ...scope,
        identity,
        expectedVersion: 0,
        requestId: "business-test",
      }),
  };
}
describe("DEC-322 — comprovante de compra", () => {
  it("exige identificação da empresa e pagamento real", async () => {
    const f = await fixture();
    await expect(
      f.t.mutation(api.operations.receipts.issue, f.args),
    ).rejects.toThrow("business_profile_missing");
    await f.save();
    await f.t.run((ctx) => ctx.db.patch(f.financeId, { receipt: undefined }));
    await expect(
      f.t.mutation(api.operations.receipts.issue, f.args),
    ).rejects.toThrow("receipt_payment_pending");
    expect(
      await f.t.run((ctx) => ctx.db.query("purchaseReceipts").collect()),
    ).toEqual([]);
  });
  it("usa subtotal armazenado sem erro de arredondamento, preserva pagamento e não encerra o pedido", async () => {
    const f = await fixture();
    await f.save();
    const before = await f.t.run((ctx) => ctx.db.get(f.financeId));
    const document = await f.t.mutation(api.operations.receipts.issue, f.args);
    expect(document.items[0].subtotalCents).toBe(1001);
    expect(document.totalCents).toBe(901);
    expect(document.items[0].details).toContain("Sem manteiga");
    expect(document.payments[0].changeCents).toBe(1099);
    expect(JSON.stringify(document)).not.toContain("PRIVATE-");
    expect(await f.t.run((ctx) => ctx.db.get(f.financeId))).toEqual(before);
  });
  it("reimpressão idempotente mantém a empresa original mesmo após edição do cadastro", async () => {
    const f = await fixture();
    await f.save();
    const first = await f.t.mutation(api.operations.receipts.issue, f.args);
    await f.t.mutation(api.business.profile.save, {
      ...f.scope,
      identity: { ...identity, tradeName: "Novo nome fictício" },
      expectedVersion: 1,
      requestId: "business-next",
    });
    expect(await f.t.mutation(api.operations.receipts.issue, f.args)).toEqual(
      first,
    );
    expect(
      await f.t.run((ctx) => ctx.db.query("purchaseReceipts").collect()),
    ).toHaveLength(1);
  });
  it("bloqueia cancelamento, saldo aberto e discrepância entre itens e total", async () => {
    const f = await fixture();
    await f.save();
    await f.t.run((ctx) =>
      ctx.db.patch(f.order.pedidoId, { totalLiquido: 10 }),
    );
    await expect(
      f.t.mutation(api.operations.receipts.issue, f.args),
    ).rejects.toThrow("receipt_payment_pending");
    await f.t.run(async (ctx) => {
      await ctx.db.patch(f.order.pedidoId, { totalLiquido: 9.01 });
      const row = (await ctx.db.query("itensPedido").first())!;
      await ctx.db.patch(row._id, { subtotal: 12 });
    });
    await expect(
      f.t.mutation(api.operations.receipts.issue, f.args),
    ).rejects.toThrow("receipt_total_conflict");
    await f.t.run(async (ctx) =>
      ctx.db.patch(f.order.pedidoId, {
        adjustmentCancelled: (await ctx.db.get(f.financeId))!.receipt!.fact,
      }),
    );
    await expect(
      f.t.mutation(api.operations.receipts.issue, f.args),
    ).rejects.toThrow("receipt_payment_pending");
  });
  it("não permite impressão por outro setor ou unidade", async () => {
    const f = await fixture();
    await f.save();
    await f.t.run(async (ctx) => {
      const actor = (await ctx.db.query("operators").first())!;
      await ctx.db.patch(actor._id, { role: "atendente" });
    });
    await expect(
      f.t.mutation(api.operations.receipts.issue, f.args),
    ).rejects.toThrow("client_unauthenticated");
  });
});

it("DEC356: comprovante conserva cada forma recebida sem duplicar total", async () => {
  const f = await fixture();
  await f.save();
  await f.t.run(async (ctx) => {
    const record = (await ctx.db.get(f.financeId))!;
    await ctx.db.patch(record._id, {
      receipt: {
        ...record.receipt!,
        method: "pix",
        amountCents: 400,
        tenderCents: null,
        changeCents: null,
      },
      supplements: [
        {
          ...record.receipt!,
          method: "credit",
          amountCents: 501,
          tenderCents: null,
          changeCents: null,
        },
      ],
    });
  });
  const document = await f.t.mutation(api.operations.receipts.issue, f.args);
  expect(document.payments.map((p) => [p.method, p.amountCents])).toEqual([
    ["pix", 400],
    ["credit", 501],
  ]);
  expect(document.payments.reduce((sum, p) => sum + p.amountCents, 0)).toBe(
    document.totalCents,
  );
});
