import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import type { FunctionArgs } from "convex/server";
import {
  allocateCents,
  positionDifference,
  unclassifiedPosition,
} from "./accountingContracts";
import { reconciliationAmounts } from "./reconciliationContracts";
import { postAccounting, postLegacySaleAccounting } from "./accountingHelpers";
import { storeDay } from "./deliveryFilterContracts";
const modules = {
  "./operations/accounting.ts": () => import("./accounting"),
  "./operations/finance.ts": () => import("./finance"),
  "./operations/changes.ts": () => import("./changes"),
  "./venda/presencialPreparation.ts": () =>
    import("../venda/presencialPreparation"),
  "./venda/mesas.ts": () => import("../venda/mesas"),
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators"),
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");
async function fixture() {
  const t = convexTest(schema, modules);
  let seq = 10;
  async function person(
    code: string,
    role: string,
    units = ["matriz", "filial-1"],
  ) {
    const id = await t.run((ctx) =>
      ctx.db.insert("operators", {
        operatorId: code,
        name: code,
        role,
        units,
        active: true,
        pinHash: "pin_4826",
      }),
    );
    const credential = nonce(++seq);
    await t.mutation(api.auth.operators.loginOperator, {
      operatorId: code,
      pinHash: "pin_4826",
      credential,
    });
    return { id, scope: { credential, unit: "matriz" } };
  }
  const owner = await person("Owner", "proprietario"),
    cashier = await person("Cashier", "caixa"),
    attendant = await person("Attendant", "atendente");
  const facts = await t.run(async (ctx) => {
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "food",
      active: true,
      order: 1,
    });
    const productId = await ctx.db.insert("products", {
      name: "Misto quente",
      categoryId,
      active: true,
      featured: false,
      price: 12,
    });
    const pedidoId = await ctx.db.insert("pedidos", {
      unit: "matriz",
      numero: "1",
      canalOrigem: "balcao",
      modalidadeAtendimento: "retirada",
      status: "pronto",
      statusEntidade: "ativo",
      operadorAberturaId: owner.id,
      operadorAberturaNomeSnapshot: "Owner",
      clienteNomeSnapshot: "PRIVATE-NAME",
      clienteTelefoneSnapshot: "PRIVATE-PHONE",
      totalBruto: 12,
      totalLiquido: 12,
      dataAbertura: new Date().toISOString(),
    });
    const itemId = await ctx.db.insert("itensPedido", {
      pedidoId,
      unit: "matriz",
      produtoId: productId,
      nomeProdutoSnapshot: "Misto quente",
      precoProdutoSnapshot: 12,
      categoriaProdutoSnapshot: "Lanches",
      quantidade: 1,
      subtotal: 12,
      statusProducao: "pronto",
      statusEntidade: "ativo",
      dataAdicionado: new Date().toISOString(),
    });
    return { categoryId, productId, pedidoId, itemId };
  });
  const order = { kind: "presencial" as const, pedidoId: facts.pedidoId };
  const initialize = () =>
    t.mutation(api.operations.accounting.saveAccount, {
      ...owner.scope,
      action: "initialize",
      operationId: nonce(++seq),
    });
  const accounts = () =>
    t.query(api.operations.accounting.accounts, owner.scope);
  async function finance(
    action: FunctionArgs<typeof api.operations.finance.change>["action"],
    extra: Partial<FunctionArgs<typeof api.operations.finance.change>> = {},
  ) {
    const data = await t.query(api.operations.finance.detail, {
      ...cashier.scope,
      order,
      mode: "caixa",
    });
    return t.mutation(api.operations.finance.change, {
      ...cashier.scope,
      order,
      mode: "caixa",
      action,
      expectedVersion: data.record?.version ?? 0,
      operationId: nonce(++seq),
      ...extra,
    });
  }
  async function pay() {
    await finance("receive", {
      payment: { method: "cash", tenderCents: 1200, changeCents: 0 },
    });
    await finance("check", { cashCents: 1200 });
  }
  async function edit(price: number) {
    const scope = { ...owner.scope, order, mode: "atendimento" as const };
    const data = await t.query(api.operations.changes.detail, scope);
    const result = await t.mutation(api.operations.changes.request, {
      ...scope,
      expectedFingerprint: data.fingerprint,
      input: {
        lines: data.items.map((i) => ({
          key: i.key,
          quantity: i.quantity,
          unitCents: price,
          note: i.note,
        })),
        additions: [],
        additionPrices: [],
      },
      reason: "Preço autorizado",
      operationId: nonce(++seq),
    });
    await t.mutation(api.operations.changes.decide, {
      ...owner.scope,
      mode: "atendimento",
      id: result.id,
      expectedVersion: result.version,
      approve: true,
      note: "Conferido pelo proprietário",
      operationId: nonce(++seq),
    });
  }
  async function report(
    stream: FunctionArgs<typeof api.operations.accounting.reportPage>["stream"],
    unit = "matriz",
    cursor: string | null = null,
    numItems = 20,
  ) {
    const day = storeDay(Date.now());
    return t.query(api.operations.accounting.reportPage, {
      ...owner.scope,
      unit,
      from: day,
      through: day,
      asOf: Date.now(),
      stream,
      paginationOpts: { numItems, cursor },
    });
  }
  return {
    t,
    owner,
    cashier,
    attendant,
    person,
    order,
    ...facts,
    initialize,
    accounts,
    finance,
    pay,
    edit,
    report,
    next: () => nonce(++seq),
  };
}
describe("DEC-281 — plano gerencial auditável", () => {
  it("consultas não inicializam e criação explícita é atômica/idempotente", async () => {
    const f = await fixture();
    expect((await f.accounts()).rows).toHaveLength(0);
    const args = {
      ...f.owner.scope,
      action: "initialize" as const,
      operationId: f.next(),
    };
    await f.t.mutation(api.operations.accounting.saveAccount, args);
    await f.t.mutation(api.operations.accounting.saveAccount, args);
    expect((await f.accounts()).rows).toHaveLength(8);
    const events = await f.t.run((ctx) =>
      ctx.db.query("financialAccountEvents").collect(),
    );
    expect(events).toHaveLength(8);
    expect(events.every((e) => e.fact.actor.operatorId === f.owner.id)).toBe(
      true,
    );
    await expect(
      f.t.mutation(api.operations.accounting.saveAccount, {
        ...args,
        action: "save",
        code: "100",
        name: "Outra conta",
        kind: "expense",
        active: true,
        reason: "Motivo",
      }),
    ).rejects.toThrow("account_conflict");
    await expect(f.initialize()).rejects.toThrow("account_conflict");
  });
  it("reserva códigos anteriores e exige versão, motivo e natureza preservada", async () => {
    const f = await fixture();
    await f.initialize();
    const row = (await f.accounts()).rows[0];
    const args = {
      ...f.owner.scope,
      action: "save" as const,
      id: row._id,
      expectedVersion: row.version,
      code: "VEN",
      name: "Vendas aprovadas",
      kind: row.kind,
      active: false,
      reason: "Organização do plano",
      operationId: f.next(),
    };
    await f.t.mutation(api.operations.accounting.saveAccount, args);
    await expect(
      f.t.mutation(api.operations.accounting.saveAccount, {
        ...args,
        operationId: f.next(),
      }),
    ).rejects.toThrow("account_conflict");
    await expect(
      f.t.mutation(api.operations.accounting.saveAccount, {
        ...f.owner.scope,
        action: "save",
        code: row.code,
        name: "Reutilização",
        kind: "expense",
        active: true,
        reason: "Teste isolado",
        operationId: f.next(),
      }),
    ).rejects.toThrow("account_code_used");
    await expect(
      f.t.mutation(api.operations.accounting.saveAccount, {
        ...args,
        expectedVersion: 2,
        kind: "expense",
        operationId: f.next(),
      }),
    ).rejects.toThrow("account_invalid");
    const history = await f.t.query(api.operations.accounting.accountHistory, {
      ...f.owner.scope,
      id: row._id,
      paginationOpts: { cursor: null, numItems: 1 },
    });
    expect(history.page[0].version).toBe(2);
    expect(history.isDone).toBe(false);
    expect(JSON.parse(history.page[0].after).reservedCodes).toEqual([
      "001",
      "VEN",
    ]);
  });
  it("Caixa consulta mas não edita; Atendente, unidade indevida e sessão expirada são bloqueados", async () => {
    const f = await fixture();
    expect(
      (await f.t.query(api.operations.accounting.accounts, f.cashier.scope))
        .canEdit,
    ).toBe(false);
    await expect(
      f.t.mutation(api.operations.accounting.saveAccount, {
        ...f.cashier.scope,
        action: "initialize",
        operationId: f.next(),
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(api.operations.accounting.accounts, f.attendant.scope),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(api.operations.accounting.accounts, {
        ...f.owner.scope,
        unit: "unknown",
      }),
    ).rejects.toThrow("client_forbidden");
    const restricted = await f.person("Restricted", "caixa", ["matriz"]);
    await expect(
      f.t.query(api.operations.accounting.accounts, {
        ...restricted.scope,
        unit: "filial-1",
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(api.operations.accounting.accounts, {
        ...f.owner.scope,
        credential: nonce(999),
      }),
    ).rejects.toThrow("client_unauthenticated");
  });
});
describe("DEC-281 — lançamentos imutáveis e relatório", () => {
  it("conferência real cria uma classificação e não duplica a venda legada", async () => {
    const f = await fixture();
    await f.initialize();
    await f.pay();
    const data = await f.report("entries");
    expect(data.page).toHaveLength(1);
    expect(data.page[0]).toMatchObject({
      cents: 1200,
      origin: "counter",
      classified: true,
    });
    expect(data.page[0].lines[0].category).toBe("Lanches");
    expect(data.page[0].lines[0].account?.code).toBe("001");
    expect((await f.report("sales")).page).toHaveLength(0);
    expect((await f.report("legacy")).page).toHaveLength(0);
    expect(JSON.stringify(data)).not.toMatch(/PRIVATE-NAME|PRIVATE-PHONE/);
    const original = await f.t.run((ctx) =>
      ctx.db.query("accountingEntries").first(),
    );
    const account = (await f.accounts()).rows[0];
    await f.t.mutation(api.operations.accounting.saveAccount, {
      ...f.owner.scope,
      action: "save",
      id: account._id,
      expectedVersion: 1,
      code: "V01",
      name: "Novo nome",
      kind: account.kind,
      active: true,
      reason: "Renomear conta",
      operationId: f.next(),
    });
    await f.t.run((ctx) =>
      ctx.db.patch(f.categoryId, { name: "Nova categoria" }),
    );
    expect(
      await f.t.run((ctx) => ctx.db.query("accountingEntries").first()),
    ).toEqual(original);
    expect((await f.report("entries")).page[0].lines[0].account?.name).toBe(
      "Receitas de vendas",
    );
  });
  it("complementos e devoluções são ajustes, mantendo a venda original", async () => {
    const f = await fixture();
    await f.initialize();
    await f.pay();
    const original = await f.t.run((ctx) =>
      ctx.db.query("orderFinancialSales").first(),
    );
    await f.edit(1500);
    await f.finance("receive_supplement", { payment: { method: "pix" } });
    await f.finance("check", { cashCents: 0 });
    await f.edit(900);
    await f.finance("refund", {
      payment: { method: "pix", reference: "TEST-ONLY" },
      note: "Devolução registrada",
    });
    await f.finance("check", { cashCents: 0 });
    const report = await f.report("entries");
    expect(report.page.map((r) => r.cents)).toEqual([1200, 300, -600]);
    expect(report.page.reduce((n, r) => n + r.cents, 0)).toBe(900);
    expect(
      report.page
        .at(-1)
        ?.lines.filter((l) => l.accountKey === "returns")
        .reduce((n, l) => n + l.cents, 0),
    ).toBe(-600);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderFinancialSales").first()),
    ).toEqual(original);
    expect((await f.report("adjustments")).page).toHaveLength(0);
  });
  it("reclassificação com valor igual não registra devolução nem segunda venda", async () => {
    const f = await fixture();
    await f.initialize();
    await f.pay();
    const sale = (await f.t.run((ctx) =>
      ctx.db.query("orderFinancialSales").first(),
    ))!;
    await f.t.run(async (ctx) => {
      const categoryId = await ctx.db.insert("categories", {
        name: "Bebidas",
        slug: "bebidas",
        icon: "drink",
        active: true,
        order: 2,
      });
      await ctx.db.patch(f.productId, { categoryId });
      await postAccounting(ctx, {
        unit: "matriz",
        order: f.order,
        saleId: sale._id,
        sourceKey: "isolated-reclassification",
        kind: "reclassification",
        total: 1200,
        previous: 1200,
        fact: sale.fact,
      });
      await postAccounting(ctx, {
        unit: "matriz",
        order: f.order,
        saleId: sale._id,
        sourceKey: "isolated-reclassification",
        kind: "reclassification",
        total: 1200,
        previous: 1200,
        fact: sale.fact,
      });
    });
    const rows = (await f.report("entries")).page;
    expect(rows).toHaveLength(2);
    expect(rows[1].cents).toBe(0);
    expect(rows[1].lines.every((l) => l.accountKey !== "returns")).toBe(true);
    expect(rows[1].lines.reduce((n, l) => n + l.cents, 0)).toBe(0);
  });
  it("contas ausentes/inativas não interrompem o pagamento e permanecem pendentes", async () => {
    const f = await fixture();
    await f.pay();
    expect(
      (await f.report("entries")).page[0].lines[0].account,
    ).toBeUndefined();
    expect((await f.report("entries")).page[0].classified).toBe(false);
    expect(
      await f.t.run((ctx) => ctx.db.query("financialAccounts").collect()),
    ).toEqual([]);
    expect(
      await f.t.run((ctx) => ctx.db.query("bankReconciliations").collect()),
    ).toEqual([]);
  });
  it("legado da Filial permanece sem reclassificação, paginado e isolado", async () => {
    const f = await fixture();
    await f.t.run(async (ctx) => {
      for (let i = 0; i < 3; i++)
        await ctx.db.insert("vendas", {
          pedidoId: f.pedidoId,
          unit: "filial-1",
          numero: String(i),
          status: "paga",
          statusEntidade: "ativo",
          totalBruto: 10,
          desconto: 0,
          totalLiquido: 10,
          formaPagamento: "pix",
          operadorCaixaId: f.cashier.id,
          operadorCaixaNomeSnapshot: "Cashier",
          dataVenda: new Date().toISOString(),
        });
    });
    const before = await f.t.run((ctx) => ctx.db.query("vendas").collect());
    const first = await f.report("legacy", "filial-1", null, 1);
    const second = await f.report(
      "legacy",
      "filial-1",
      first.continueCursor,
      2,
    );
    expect(first.page).toHaveLength(1);
    expect(first.isDone).toBe(false);
    expect(second.page).toHaveLength(2);
    expect(second.isDone).toBe(true);
    expect([...first.page, ...second.page].every((r) => !r.classified)).toBe(
      true,
    );
    expect((await f.report("legacy")).page).toHaveLength(0);
    expect(await f.t.run((ctx) => ctx.db.query("vendas").collect())).toEqual(
      before,
    );
    expect(
      await f.t.run((ctx) => ctx.db.query("accountingEntries").collect()),
    ).toEqual([]);
  });
  it("desconto distribui centavos sem alterar o total financeiro", async () => {
    const f = await fixture();
    await f.initialize();
    await f.t.run((ctx) =>
      ctx.db.patch(f.pedidoId, { totalLiquido: 11.99, desconto: 0.01 }),
    );
    await f.finance("receive", { payment: { method: "pix" } });
    await f.finance("check", { cashCents: 0 });
    expect(
      (await f.report("entries")).page[0].lines.reduce(
        (n, l) => n + l.cents,
        0,
      ),
    ).toBe(1199);
  });
});

describe("DEC-628 — novos vínculos sem reescrita do legado", () => {
  it("novo fechamento da Filial conserva venda, classifica o movimento uma vez e não duplica o relatório legado", async () => {
    const f = await fixture();
    await f.initialize();
    const saleId = await f.t.run(async ctx => {
      await ctx.db.patch(f.pedidoId, { unit: "filial-1" });
      await ctx.db.patch(f.itemId, { unit: "filial-1" });
      return ctx.db.insert("vendas", { pedidoId: f.pedidoId, unit: "filial-1", numero: "628", status: "paga", statusEntidade: "ativo", totalBruto: 12, desconto: 0, totalLiquido: 12, formaPagamento: "pix", operadorCaixaId: f.cashier.id, operadorCaixaNomeSnapshot: "Cashier", dataVenda: new Date().toISOString() });
    });
    const before = await f.t.run(ctx => ctx.db.get(saleId));
    await f.t.run(async ctx => { await postLegacySaleAccounting(ctx, saleId); await postLegacySaleAccounting(ctx, saleId); });
    expect(await f.t.run(ctx => ctx.db.get(saleId))).toEqual(before);
    const report = await f.report("entries", "filial-1");
    expect(report.page).toHaveLength(1);
    expect(report.page[0]).toMatchObject({ cents: 1200, classified: true, origin: "counter" });
    expect(report.page[0].lines[0].account?.code).toBe("001");
    expect((await f.report("legacy", "filial-1")).page).toHaveLength(0);
  });
  it("o recebimento Pix preserva a conta escolhida no mesmo histórico financeiro", async () => {
    const f = await fixture();
    await f.initialize();
    const bank = (await f.accounts()).rows.find(a => a.defaultKey === "sicoob")!;
    await f.finance("receive", { payment: { method: "pix", accountId: bank._id, accountVersion: bank.version } });
    const receipt = await f.t.run(ctx => ctx.db.query("orderFinancialRecords").first());
    expect(receipt?.receipt?.account).toMatchObject({ id: bank._id, code: "006", version: 1 });
    await f.finance("check", { cashCents: 0 });
    const entry = (await f.report("entries")).page[0];
    expect(entry.destinations?.[0]).toMatchObject({ direction: "in", method: "pix", amountCents: 1200, account: { id: bank._id, version: 1 } });
    await f.t.mutation(api.operations.accounting.saveAccount, { ...f.owner.scope, action: "save", operationId: f.next(), id: bank._id, expectedVersion: bank.version, code: bank.code, name: "Novo apelido da conta", kind: bank.kind, active: true, reason: "Renomeação autorizada" });
    expect((await f.report("entries")).page[0].destinations).toEqual(entry.destinations);
    expect(await f.t.run(ctx => ctx.db.query("bankReconciliations").collect())).toEqual([]);
  });
  it("conta desatualizada ou de receita não altera o pagamento", async () => {
    const f = await fixture();
    await f.initialize();
    const bank = (await f.accounts()).rows.find(a => a.defaultKey === "sicoob")!;
    const sales = (await f.accounts()).rows.find(a => a.defaultKey === "sales")!;
    await expect(f.finance("receive", { payment: { method: "pix", accountId: bank._id, accountVersion: bank.version + 1 } })).rejects.toThrow("finance_account_unavailable");
    await expect(f.finance("receive", { payment: { method: "pix", accountId: sales._id, accountVersion: sales.version } })).rejects.toThrow("finance_account_unavailable");
    expect(await f.t.run(ctx => ctx.db.query("orderFinancialRecords").collect())).toEqual([]);
  });
  it("repetir o mesmo lote com outra conta Pix não reaproveita a autorização anterior", async () => {
    const f = await fixture();
    await f.initialize();
    await f.t.mutation(api.operations.accounting.saveAccount, { ...f.owner.scope, action: "save", operationId: f.next(), code: "009", name: "Banco do Brasil — Conta Pix", kind: "movement", active: true, reason: "Conta Pix aprovada na DEC-628" });
    const accounts = (await f.accounts()).rows;
    const sicoob = accounts.find(a => a.defaultKey === "sicoob")!;
    const bb = accounts.find(a => a.code === "009")!;
    const args = { ...f.cashier.scope, mode: "caixa" as const, order: f.order, expectedVersion: 0, operationId: f.next(), firstAction: "receive" as const, payments: [{ method: "pix" as const, amountCents: 1200, accountId: sicoob._id, accountVersion: 1 }] };
    const result = await f.t.mutation(api.operations.finance.receivePayments, args);
    expect(await f.t.mutation(api.operations.finance.receivePayments, args)).toEqual(result);
    await expect(f.t.mutation(api.operations.finance.receivePayments, { ...args, payments: [{ ...args.payments[0], accountId: bb._id }] })).rejects.toThrow("finance_operation_conflict");
  });
});
describe("DEC-281 — centavos e conciliação futura", () => {
  it("rateio conserva centavos, desempate e valores grandes sem ponto flutuante", () => {
    expect(allocateCents(10, [1, 1, 1])).toEqual([4, 3, 3]);
    expect(allocateCents(999, [1200, 1800])).toEqual([400, 599]);
    expect(allocateCents(0, [0, 0])).toEqual([0, 0]);
    expect(
      allocateCents(Number.MAX_SAFE_INTEGER, [
        Number.MAX_SAFE_INTEGER,
        Number.MAX_SAFE_INTEGER,
      ]).reduce((n, c) => n + c, 0),
    ).toBe(Number.MAX_SAFE_INTEGER);
    expect(() => allocateCents(1.1, [2])).toThrow();
    expect(() => allocateCents(1, [-2])).toThrow();
  });
  it("mudança de setor mantém duas classificações com saldo zero", () => {
    const before = unclassifiedPosition(100);
    const after = {
      ...before,
      lines: before.lines.map((l) => ({ ...l, sector: "cozinha" as const })),
    };
    const difference = positionDifference(before, after);
    expect(difference).toHaveLength(2);
    expect(difference.reduce((n, l) => n + l.cents, 0)).toBe(0);
  });
  it("taxa desconhecida não vira zero nem confirma crédito bancário", () => {
    expect(reconciliationAmounts(10000)).toEqual({
      grossCents: 10000,
      feeCents: null,
      netCents: null,
    });
    expect(reconciliationAmounts(10000, 0)).toEqual({
      grossCents: 10000,
      feeCents: 0,
      netCents: 10000,
    });
    expect(reconciliationAmounts(10000, 350).netCents).toBe(9650);
    expect(() => reconciliationAmounts(100, 101)).toThrow();
    expect(() => reconciliationAmounts(100, 0.5)).toThrow();
  });
});

describe("DEC541 receita de entrega separada", () => {
  it("reduz a própria receita de entrega sem duplicar dedução de mercadoria", async () => {
    const f = await fixture();
    await f.initialize();
    await f.pay();
    await f.t.run(async (ctx) => {
      const record = (await ctx.db.query("orderFinancialRecords").collect())[0],
        fact = record.checked!.fact;
      await ctx.db.patch(f.pedidoId, {
        modalidadeAtendimento: "delivery",
        totalBruto: 15,
        totalLiquido: 15,
        fulfillmentAdjustment: {
          unit: "matriz",
          contextVersion: 1,
          ratesVersion: 1,
          fulfillment: "delivery",
          rule: "urban",
          ruleSource: "customer_condition",
          amountCents: 300,
          destination: {
            id: "home",
            logradouro: "Rua Teste",
            numero: "10",
            bairro: "Centro",
            complemento: "",
            referencia: "",
          },
        },
      });
      await postAccounting(ctx, {
        unit: "matriz",
        order: f.order,
        saleId: record.saleId!,
        sourceKey: "delivery-541-added",
        kind: "adjustment",
        total: 1500,
        previous: 1200,
        fact,
      });
      await ctx.db.patch(f.pedidoId, {
        modalidadeAtendimento: "consumo_local",
        fulfillmentAdjustment: undefined,
        totalBruto: 12,
        totalLiquido: 12,
      });
      await postAccounting(ctx, {
        unit: "matriz",
        order: f.order,
        saleId: record.saleId!,
        sourceKey: "delivery-541-removed",
        kind: "adjustment",
        total: 1200,
        previous: 1500,
        fact,
      });
      const removed = await ctx.db
        .query("accountingEntries")
        .withIndex("by_source", (q) =>
          q.eq("sourceKey", "delivery-541-removed"),
        )
        .unique();
      expect(removed).toMatchObject({
        deltaCents: -300,
        lines: [{ accountKey: "delivery", cents: -300, category: "Entrega" }],
      });
      expect(removed!.lines.some((line) => line.accountKey === "returns")).toBe(
        false,
      );
    });
  });
});
