import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import { anyApi } from "convex/server";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import { creditPlanSignature } from "./creditModel";
import { itemPaymentContext } from "../operations/itemPaymentModel";
import { financialPosition } from "../operations/accountingHelpers";
const credit = anyApi.clients.credit,
  ledger = anyApi.clients.receivables,
  publicCredit = anyApi.clients.publicCredit;
const modules = {
  "./clients/credit.ts": () => import("./credit"),
  "./clients/receivables.ts": () => import("./receivables"),
  "./clients/receivablePrints.ts": () => import("./receivablePrints"),
  "./clients/publicCredit.ts": () => import("./publicCredit"),
  "./operations/finance.ts": () => import("../operations/finance"),
  "./operations/itemPayments.ts": () => import("../operations/itemPayments"),
  "./operations/fulfillment.ts": () => import("../operations/fulfillment"),
  "./agenda/operational.ts": () => import("../agenda/operational"),
  "./_generated/api.js": () => import("../_generated/api"),
  "./_generated/server.js": () => import("../_generated/server"),
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");
async function fixture() {
  const t = convexTest(schema, modules);
  const actors = await t.run(async (ctx) => {
    const ids = [];
    for (const [i, role, unit] of [
      [1, "gerente", "matriz"],
      [2, "atendente", "matriz"],
      [3, "caixa", "matriz"],
      [4, "atendente", "filial-1"],
      [5, "producao", "matriz"],
    ] as const) {
      const id = await ctx.db.insert("operators", {
        operatorId: String(i),
        name: `Operador ${i}`,
        role,
        units: [unit],
        active: true,
        pinHash: "unused",
      });
      await ctx.db.insert("operatorSessions", {
        credentialHash: await sessionDigest(nonce(i)),
        operatorRef: id,
        baseRole: role,
        units: [unit],
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 3600000,
      });
      ids.push(id);
    }
    const clientId = await ctx.db.insert("clientRegistrations", {
      code: 12,
      unit: "matriz",
      kind: "presencial",
      name: "Cliente de teste",
      phone: "69999990000",
      addresses: [],
      cpfAuthorized: true,
      ruralCustomer: false,
      version: 1,
      searchText: "cliente de teste",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "food",
      active: true,
      order: 1,
    });
    const productId = await ctx.db.insert("products", {
      categoryId,
      name: "Misto de teste",
      price: 10,
      active: true,
      featured: false,
    });
    return { ids, clientId, productId };
  });
  const manager = {
      credential: nonce(1),
      unit: "matriz",
      mode: "atendimento" as const,
    },
    attendant = {
      credential: nonce(2),
      unit: "matriz",
      mode: "atendimento" as const,
    },
    cashier = { credential: nonce(3), unit: "matriz", mode: "caixa" as const };
  async function order(amountCents = 10000, servedAt?: number, quantity = 1) {
    return t.run(async (ctx) => {
      const pedidoId = await ctx.db.insert("pedidos", {
        unit: "matriz",
        numero: nonce(amountCents).slice(-6),
        clientRegistrationId: actors.clientId,
        canalOrigem: "balcao",
        modalidadeAtendimento: "balcao",
        status: "aberto",
        statusEntidade: "ativo",
        operadorAberturaId: actors.ids[0],
        operadorAberturaNomeSnapshot: "Operador 1",
        clienteNomeSnapshot: "Cliente de teste",
        totalBruto: amountCents / 100,
        totalLiquido: amountCents / 100,
        dataAbertura: new Date((servedAt ?? Date.now()) - 10000).toISOString(),
      });
      await ctx.db.insert("itensPedido", {
        unit: "matriz",
        pedidoId,
        produtoId: actors.productId,
        nomeProdutoSnapshot: "Misto de teste",
        precoProdutoSnapshot: amountCents / 100 / quantity,
        categoriaProdutoSnapshot: "Lanches",
        quantidade: quantity,
        subtotal: amountCents / 100,
        statusProducao: "pendente",
        statusEntidade: "ativo",
        dataAdicionado: new Date().toISOString(),
      });
      const ref = { kind: "presencial" as const, pedidoId };
      if (servedAt)
        await ctx.db.insert("orderFinancialRecords", {
          unit: "matriz",
          order: ref,
          orderKey: `pdv:${pedidoId}`,
          version: 0,
          state: "pending",
          updatedAt: servedAt,
          served: {
            actor: {
              operatorId: actors.ids[0],
              name: "Operador 1",
              role: "gerente",
            },
            at: servedAt,
          },
        });
      return ref;
    });
  }
  async function grant(
    ref: Awaited<ReturnType<typeof order>>,
    key = "15",
    contract?: { id: string; version: number },
  ) {
    const data = await t.query(credit.order, { ...manager, order: ref });
    const plan = data.plans.find((p: { key: string }) => p.key === key);
    return t.mutation(credit.grant, {
      ...manager,
      order: ref,
      key,
      expectedVersion: data.version,
      expectedCreditVersion: data.credit?.version ?? 0,
      fingerprint: data.fingerprint,
      planFingerprint: creditPlanSignature(plan),
      ...(contract
        ? { contractId: contract.id, expectedContractVersion: contract.version }
        : {}),
    });
  }
  const accounts = () =>
    t.query(ledger.list, { ...manager, clientId: actors.clientId });
  return { t, ...actors, manager, attendant, cashier, order, grant, accounts };
}
describe("DEC544 customer receivables", () => {
  it("requires manager review after changed goods and preserves original dates and installment allocation", async () => {
    const f = await fixture(),
      at = Date.now() - 20 * 86400000,
      ref = await f.order(10000, at);
    await f.grant(ref, "2x");
    const first = (await f.accounts()).accounts[0];
    await f.t.mutation(ledger.receive, {
      ...f.manager,
      clientId: f.clientId,
      operationId: nonce(903),
      payments: [{ method: "pix", amountCents: 1000 }],
      reason: "Acordo de teste",
      allocations: [
        {
          key: first.key,
          order: ref,
          amountCents: 1000,
          expectedVersion: first.version,
          fingerprint: first.fingerprint,
          items: [],
        },
      ],
    });
    await f.t.run(async (ctx) => {
      const item = (
        await ctx.db
          .query("itensPedido")
          .withIndex("by_pedido", (q) => q.eq("pedidoId", ref.pedidoId))
          .collect()
      )[0];
      await ctx.db.patch(item._id, {
        subtotal: 120,
        precoProdutoSnapshot: 120,
      });
      await ctx.db.patch(ref.pedidoId, { totalLiquido: 120, totalBruto: 120 });
    });
    const data = await f.t.query(credit.order, { ...f.manager, order: ref });
    expect(data.credit.needsReview).toBe(true);
    expect(data.review.balanceCents).toBe(11000);
    const args = {
      order: ref,
      expectedVersion: data.version,
      expectedCreditVersion: data.credit.version,
      fingerprint: data.fingerprint,
    };
    await expect(
      f.t.mutation(credit.review, { ...f.attendant, ...args }),
    ).rejects.toThrow("client_forbidden");
    await f.t.mutation(credit.review, { ...f.manager, ...args });
    const updated = await f.t.query(credit.order, { ...f.manager, order: ref });
    expect(updated.credit.needsReview).toBe(false);
    expect(
      updated.credit.installments.map((p: { dueAt: number }) => p.dueAt),
    ).toEqual([at + 30 * 86400000, at + 60 * 86400000]);
    expect(updated.credit.installments[0].remainingCents).toBe(5000);
    expect(updated.credit.installments[1].remainingCents).toBe(6000);
    expect(
      (await f.t.query(ledger.orderHistory, { ...f.manager, order: ref }))[0]
        .kind,
    ).toBe("credit_reviewed");
  });
  it("keeps open orders undated and starts granted terms from the actual service fact", async () => {
    const f = await fixture(),
      open = await f.order(),
      servedAt = Date.now() - 20 * 86400000,
      served = await f.order(5000, servedAt);
    await f.grant(open);
    await f.grant(served);
    const data = await f.accounts();
    expect(data.overdueCents).toBe(5000);
    expect(
      data.accounts.find(
        (a: { orderKey: string }) => a.orderKey === `pdv:${open.pedidoId}`,
      ).dueAt,
    ).toBeNull();
    expect(
      data.accounts.find(
        (a: { orderKey: string }) => a.orderKey === `pdv:${served.pedidoId}`,
      ).dueAt,
    ).toBe(servedAt + 15 * 86400000);
  });
  it("restricts settings to the manager and leaves already granted terms immutable", async () => {
    const f = await fixture(),
      ref = await f.order();
    const settings = await f.t.query(credit.settings, {
      ...f.manager,
      clientId: f.clientId,
    });
    await f.grant(ref, "2x");
    const plans = settings.plans.map((p: { key: string }) =>
      p.key === "2x" ? { ...p, offsets: [45, 90] } : p,
    );
    await expect(
      f.t.mutation(credit.saveSettings, {
        ...f.attendant,
        clientId: f.clientId,
        expectedVersion: 0,
        plans,
      }),
    ).rejects.toThrow("client_forbidden");
    await f.t.mutation(credit.saveSettings, {
      ...f.manager,
      clientId: f.clientId,
      expectedVersion: 0,
      plans,
    });
    expect(
      (await f.t.query(credit.order, { ...f.manager, order: ref })).credit.plan
        .offsets,
    ).toEqual([30, 60]);
    await expect(
      f.t.mutation(credit.saveSettings, {
        ...f.manager,
        clientId: f.clientId,
        expectedVersion: 0,
        plans,
      }),
    ).rejects.toThrow("credit_conflict");
  });
  it("requires explicit interest revenue classification and posts interest outside product revenue", async () => {
    const f = await fixture(),
      ref = await f.order();
    const settings = await f.t.query(credit.settings, {
      ...f.manager,
      clientId: f.clientId,
    });
    const plans = settings.plans.map((p: { key: string }) =>
      p.key === "2x" ? { ...p, monthlyRateBps: 200, calculation: "simple" } : p,
    );
    await expect(
      f.t.mutation(credit.saveSettings, {
        ...f.manager,
        clientId: f.clientId,
        expectedVersion: 0,
        plans,
      }),
    ).rejects.toThrow("credit_interest_account_required");
    const accountId = await f.t.run((ctx) =>
      ctx.db.insert("financialAccounts", {
        code: "100",
        reservedCodes: [],
        name: "Juros de prazo",
        kind: "revenue",
        active: true,
        version: 1,
        created: {
          actor: { operatorId: f.ids[0], name: "Operador 1", role: "gerente" },
          at: Date.now(),
        },
        updated: {
          actor: { operatorId: f.ids[0], name: "Operador 1", role: "gerente" },
          at: Date.now(),
        },
      }),
    );
    await f.t.mutation(credit.saveSettings, {
      ...f.manager,
      clientId: f.clientId,
      expectedVersion: 0,
      plans: plans.map((p: { key: string }) =>
        p.key === "2x" ? { ...p, interestAccountId: accountId } : p,
      ),
    });
    await f.grant(ref, "2x");
    const data = await f.t.query(credit.order, { ...f.manager, order: ref });
    expect(data.totalCents).toBe(10300);
    const position = await f.t.run((ctx) =>
      financialPosition(ctx, "matriz", ref, 10300),
    );
    expect(position.lines.find((l) => l.key === "credit_interest")?.cents).toBe(
      300,
    );
    expect(position.lines.reduce((n, l) => n + l.cents, 0)).toBe(10300);
    expect(
      position.lines
        .filter((l) => l.key !== "credit_interest")
        .reduce((n, l) => n + l.cents, 0),
    ).toBe(10000);
    await f.t.run(async (ctx) => {
      for (const item of await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", ref.pedidoId))
        .collect())
        await ctx.db.patch(item._id, { statusEntidade: "cancelado" });
      await ctx.db.patch(ref.pedidoId, { totalBruto: 0, totalLiquido: 0 });
    });
    expect(
      (await f.t.query(credit.order, { ...f.manager, order: ref })).totalCents,
    ).toBe(0);
    expect(
      (
        await f.t.run((ctx) => financialPosition(ctx, "matriz", ref, 0))
      ).lines.reduce((n, l) => n + l.cents, 0),
    ).toBe(0);
  });
  it("records manual installment allocations atomically, replays once, updates the balance and keeps the order stage", async () => {
    const f = await fixture(),
      ref = await f.order();
    await f.grant(ref, "2x");
    const before = await f.accounts(),
      second = before.accounts.find(
        (a: { installment: number }) => a.installment === 2,
      );
    const input = {
      ...f.manager,
      clientId: f.clientId,
      operationId: nonce(100),
      reason: "Restante no próximo mês",
      allocations: [
        {
          key: second.key,
          order: ref,
          expectedVersion: second.version,
          fingerprint: second.fingerprint,
          amountCents: 2000,
          items: [],
        },
      ],
      payments: [
        {
          method: "cash",
          amountCents: 2000,
          tenderCents: 3000,
          changeCents: 1000,
        },
      ],
    };
    const first = await f.t.mutation(ledger.receive, input);
    expect((await f.t.mutation(ledger.receive, input)).id).toBe(first.id);
    const after = await f.accounts();
    expect(after.balanceCents).toBe(8000);
    expect(
      after.accounts.map((a: { balanceCents: number }) => a.balanceCents),
    ).toEqual([5000, 3000]);
    const facts = await f.t.run(async (ctx) => ({
      order: await ctx.db.get(ref.pedidoId),
      batches: await ctx.db.query("customerReceiptBatches").collect(),
      record: await ctx.db.query("orderFinancialRecords").first(),
    }));
    expect(facts.order?.status).toBe("aberto");
    expect(facts.batches).toHaveLength(1);
    expect(facts.record?.receipt?.tenderCents).toBe(3000);
    expect(facts.record?.receipt?.changeCents).toBe(1000);
    await expect(
      f.t.mutation(ledger.receive, { ...input, reason: "Payload diferente" }),
    ).rejects.toThrow("receivable_operation_conflict");
  });
  it("cannot forge cash tender, overallocate, omit the partial agreement or accept stale balances", async () => {
    const f = await fixture(),
      ref = await f.order(),
      account = (await f.accounts()).accounts[0];
    const base = {
      ...f.manager,
      clientId: f.clientId,
      operationId: nonce(101),
      allocations: [
        {
          key: account.key,
          order: ref,
          expectedVersion: account.version,
          fingerprint: account.fingerprint,
          amountCents: 1000,
          items: [],
        },
      ],
      reason: "Pagará na próxima semana",
      payments: [
        {
          method: "cash",
          amountCents: 1000,
          tenderCents: 1000,
          changeCents: 0,
        },
      ],
    };
    await expect(
      f.t.mutation(ledger.receive, {
        ...base,
        payments: [
          { method: "cash", amountCents: 1000, tenderCents: 0, changeCents: 0 },
        ],
      }),
    ).rejects.toThrow("receivable_invalid_payment");
    await expect(
      f.t.mutation(ledger.receive, { ...base, reason: "" }),
    ).rejects.toThrow("receivable_partial_reason_required");
    await expect(
      f.t.mutation(ledger.receive, {
        ...base,
        allocations: [{ ...base.allocations[0], amountCents: 20000 }],
      }),
    ).rejects.toThrow();
    await f.t.mutation(ledger.receive, base);
    await expect(
      f.t.mutation(ledger.receive, { ...base, operationId: nonce(102) }),
    ).rejects.toThrow("receivable_conflict");
    expect(
      await f.t.run((ctx) => ctx.db.query("customerReceiptBatches").collect()),
    ).toHaveLength(1);
  });
  it("rolls back all receipts if the collection assignment is unauthorized or invalid", async () => {
    const f = await fixture(),
      ref = await f.order(),
      account = (await f.accounts()).accounts[0];
    const base = {
      ...f.attendant,
      clientId: f.clientId,
      operationId: nonce(103),
      allocations: [
        {
          key: account.key,
          order: ref,
          expectedVersion: account.version,
          fingerprint: account.fingerprint,
          amountCents: 1000,
          items: [],
        },
      ],
      reason: "Empresa cobrará o restante",
      payments: [{ method: "pix", amountCents: 1000 }],
      appointment: {
        kind: "collection",
        date: "2026-12-01",
        time: "14:00",
        responsibleId: f.ids[2],
        address: "Rua de teste, 10",
      },
    };
    await expect(f.t.mutation(ledger.receive, base)).rejects.toThrow();
    expect((await f.accounts()).balanceCents).toBe(10000);
    expect(
      await f.t.run((ctx) => ctx.db.query("customerReceiptBatches").collect()),
    ).toHaveLength(0);
    expect(
      await f.t.run((ctx) => ctx.db.query("tarefasAgenda").collect()),
    ).toHaveLength(0);
    await f.t.mutation(ledger.receive, { ...base, ...f.manager });
    expect((await f.accounts()).balanceCents).toBe(9000);
    const tasks = await f.t.run((ctx) =>
      ctx.db.query("tarefasAgenda").collect(),
    );
    expect(tasks).toHaveLength(1);
    expect(tasks[0].operadorResponsavelId).toBe(f.ids[2]);
    expect(tasks[0].status).toBe("pendente");
    expect(tasks[0].origemTipo).toBe("client_collection");
    const agenda = anyApi.agenda.operational;
    const day = {
      unit: "matriz",
      from: "2026-12-01",
      to: "2026-12-01",
      scope: "own",
      paginationOpts: { cursor: null, numItems: 10 },
    };
    await f.t.mutation(agenda.create, {
      credential: f.cashier.credential,
      unit: "matriz",
      titulo: "Conferir caixa",
      dataReferencia: day.from,
      horario: "15:00",
      prioridade: "info",
      responsavelId: f.ids[2],
      operationId: nonce(555),
    });
    const cashierAgenda = await f.t.query(agenda.list, {
      ...day,
      credential: f.cashier.credential,
    });
    expect(cashierAgenda.page).toMatchObject([
      { _id: tasks[0]._id, clientCollectionId: f.clientId },
      { titulo: "Conferir caixa" },
    ]);
    expect(cashierAgenda.page[1]).not.toHaveProperty("clientCollectionId");
    await f.t.run((ctx) =>
      ctx.db.patch(tasks[0]._id, { operadorResponsavelId: f.ids[4] }),
    );
    const restrictedAgenda = await f.t.query(agenda.list, {
      ...day,
      credential: nonce(5),
    });
    expect(restrictedAgenda.page).toHaveLength(1);
    expect(restrictedAgenda.page[0]).not.toHaveProperty("clientCollectionId");
  });
  it("DEC555 returns only balance facts and requires the existing finance scope", async () => {
    const f = await fixture();
    const args = { ...f.attendant, clientId: f.clientId };
    expect(await f.t.query(ledger.lookupBalance, args)).toEqual({
      balanceCents: 0,
      overdueCents: 0,
    });
    await f.order(7200);
    const { balanceCents, overdueCents } = await f.accounts();
    expect(await f.t.query(ledger.lookupBalance, args)).toEqual({
      balanceCents,
      overdueCents,
    });
    await expect(
      f.t.query(ledger.lookupBalance, { ...args, mode: "caixa" }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(ledger.lookupBalance, { ...args, credential: nonce(5) }),
    ).rejects.toThrow("client_forbidden");
  });
  it("shares a real payment between orders without duplicating the physical cash or change", async () => {
    const f = await fixture();
    await f.order(4000);
    await f.order(5000);
    const before = await f.accounts();
    await f.t.mutation(ledger.receive, {
      ...f.manager,
      clientId: f.clientId,
      operationId: nonce(104),
      reason: "Quitou os dois pedidos",
      allocations: before.accounts.map(
        (a: {
          key: string;
          order: unknown;
          version: number;
          fingerprint: string;
          balanceCents: number;
        }) => ({
          key: a.key,
          order: a.order,
          expectedVersion: a.version,
          fingerprint: a.fingerprint,
          amountCents: a.balanceCents,
          items: [],
        }),
      ),
      payments: [
        {
          method: "cash",
          amountCents: 9000,
          tenderCents: 10000,
          changeCents: 1000,
        },
      ],
    });
    const records = await f.t.run((ctx) =>
      ctx.db.query("orderFinancialRecords").collect(),
    );
    expect(records.reduce((s, r) => s + (r.receipt?.amountCents ?? 0), 0)).toBe(
      9000,
    );
    expect(records.reduce((s, r) => s + (r.receipt?.tenderCents ?? 0), 0)).toBe(
      10000,
    );
    expect(records.reduce((s, r) => s + (r.receipt?.changeCents ?? 0), 0)).toBe(
      1000,
    );
    expect((await f.accounts()).balanceCents).toBe(0);
  });
  it("applies an item money partial and lets the existing item-payment flow finish it without a duplicate charge", async () => {
    const f = await fixture(),
      ref = await f.order(1000, undefined, 2),
      account = (await f.accounts()).accounts[0],
      line = account.lines[0];
    await f.t.mutation(ledger.receive, {
      ...f.manager,
      clientId: f.clientId,
      operationId: nonce(105),
      reason: "Cliente paga o restante depois",
      allocations: [
        {
          key: account.key,
          order: ref,
          expectedVersion: account.version,
          fingerprint: account.fingerprint,
          amountCents: 300,
          items: [{ key: line.key, amountCents: 300 }],
        },
      ],
      payments: [{ method: "pix", amountCents: 300 }],
    });
    const context = await f.t.run((ctx) =>
      itemPaymentContext(ctx, "matriz", ref),
    );
    expect(context.lines[0].paidCents).toBe(300);
    expect(context.lines[0].paidQuantity).toBe(0);
    await f.t.mutation(anyApi.operations.itemPayments.receive, {
      ...f.manager,
      order: ref,
      operationId: nonce(106),
      expectedVersion: context.version,
      expectedFingerprint: context.fingerprint,
      choices: [{ key: line.key, quantity: 1 }],
      creditCents: 0,
      payments: [{ method: "pix", amountCents: 200 }],
    });
    const next = await f.t.run((ctx) => itemPaymentContext(ctx, "matriz", ref));
    expect(next.lines[0].paidCents).toBe(500);
    expect(next.lines[0].paidQuantity).toBe(1);
    expect(next.balanceCents).toBe(500);
  });
  it("does not reveal balances across units or to a revoked session", async () => {
    const f = await fixture();
    await f.order();
    await expect(
      f.t.query(ledger.list, {
        credential: nonce(4),
        unit: "matriz",
        mode: "atendimento",
        clientId: f.clientId,
      }),
    ).rejects.toThrow("client_forbidden");
    await f.t.run((ctx) => ctx.db.patch(f.ids[0], { active: false }));
    await expect(f.accounts()).rejects.toThrow("client_unauthenticated");
  });
});
describe("DEC544 public-contract credit", () => {
  it("records gradual deliveries and monthly billing without fabricating a receipt, and prevents rebilling", async () => {
    const f = await fixture(),
      ref = await f.order(5000, Date.UTC(2026, 9, 15, 14));
    const contractId = await f.t.mutation(publicCredit.save, {
      ...f.manager,
      expectedVersion: 0,
      clientId: f.clientId,
      reference: "Contrato de teste 01",
      organization: "Órgão de teste",
      document: "12345678000199",
      startsOn: "2020-01-01",
      endsOn: "2035-12-31",
      limitCents: 20000,
      dueDays: 45,
      active: true,
    });
    await f.grant(ref, "30", { id: contractId, version: 1 });
    const before = await f.t.query(publicCredit.detail, {
      ...f.manager,
      clientId: f.clientId,
    });
    const contract = before.contracts[0];
    expect(contract.deliveredCents).toBe(5000);
    expect(contract.invoicedCents).toBe(0);
    expect(contract.receivedCents).toBe(0);
    expect((await f.accounts()).accounts[0].dueAt).toBeNull();
    const args = {
      ...f.manager,
      contractId,
      month: "2026-10",
      reference: "Faturamento de teste",
      issuedOn: "2026-11-01",
      dueOn: "2026-12-16",
      expectedVersion: 1,
      operationId: nonce(110),
      deliveries: [
        {
          orderKey: contract.deliveries[0].key,
          fingerprint: contract.deliveries[0].fingerprint,
        },
      ],
    };
    const id = await f.t.mutation(publicCredit.invoice, args);
    expect(await f.t.mutation(publicCredit.invoice, args)).toBe(id);
    await expect(
      f.t.mutation(publicCredit.invoice, { ...args, operationId: nonce(111) }),
    ).rejects.toThrow("credit_invoice_duplicate");
    const after = await f.t.query(publicCredit.detail, {
      ...f.manager,
      clientId: f.clientId,
    });
    expect(after.contracts[0].invoicedCents).toBe(5000);
    expect(after.contracts[0].receivedCents).toBe(0);
    expect((await f.accounts()).accounts[0].dueAt).toBe(
      Date.parse("2026-12-16T23:59:59-04:00"),
    );
    const record = await f.t.run((ctx) =>
      ctx.db.query("orderFinancialRecords").first(),
    );
    expect(record?.receipt).toBeUndefined();
  });
  it("rejects an undelivered or wrong-month invoice, an exceeded limit and unauthorized contract edits", async () => {
    const f = await fixture(),
      ref = await f.order(10000);
    const base = {
      ...f.manager,
      expectedVersion: 0,
      clientId: f.clientId,
      reference: "Contrato de teste",
      organization: "Órgão",
      document: "12345678000199",
      startsOn: "2020-01-01",
      endsOn: "2035-12-31",
      limitCents: 15000,
      dueDays: 30,
      active: true,
    };
    await expect(
      f.t.mutation(publicCredit.save, { ...base, ...f.attendant }),
    ).rejects.toThrow("client_forbidden");
    const id = await f.t.mutation(publicCredit.save, base);
    await f.grant(ref, "30", { id, version: 1 });
    const second = await f.order(10000);
    await expect(f.grant(second, "30", { id, version: 1 })).rejects.toThrow(
      "credit_contract_limit",
    );
    const data = await f.t.query(publicCredit.detail, {
      ...f.manager,
      clientId: f.clientId,
    });
    const delivery = data.contracts[0].deliveries[0];
    await expect(
      f.t.mutation(publicCredit.invoice, {
        ...f.manager,
        contractId: id,
        month: "2026-11",
        reference: "Faturamento",
        issuedOn: "2026-11-03",
        dueOn: "2026-12-03",
        expectedVersion: 1,
        operationId: nonce(112),
        deliveries: [
          { orderKey: delivery.key, fingerprint: delivery.fingerprint },
        ],
      }),
    ).rejects.toThrow("credit_invoice_delivery_conflict");
  });
});

describe("DEC545 consultation and consolidated statement", () => {
  it("groups by real client and period, preserves installment totals and exposes the actual seller and items", async () => {
    const f = await fixture();
    const at = Date.now() - 70 * 86400000;
    const ref = await f.order(10000, at, 2);
    await f.grant(ref, "2x");
    const accounts = (await f.accounts()).accounts;
    expect(accounts.map((a) => a.amountCents)).toEqual([5000, 5000]);
    expect(accounts.reduce((n, a) => n + a.amountCents, 0)).toBe(10000);
    const general = await f.t.query(ledger.general, {
      ...f.cashier,
      basis: "purchase",
      paginationOpts: { numItems: 15, cursor: null },
    });
    expect(general.page).toHaveLength(1);
    expect(general.page[0].balanceCents).toBe(10000);
    expect(general.page[0].accounts).toHaveLength(2);
    expect(general.page[0].amountCents).toBe(10000);
    const detail = await f.t.query(ledger.detail, {
      ...f.manager,
      clientId: f.clientId,
      accountKey: accounts[0].key,
    });
    expect(detail.seller).toEqual({ id: "1", name: "Operador 1" });
    expect(detail.items[0]).toMatchObject({
      name: "Misto de teste",
      quantity: 2,
      subtotalCents: 10000,
    });
    expect(detail.account.purchasedAt).toBe(at - 10000);
    await expect(
      f.t.query(ledger.general, {
        ...f.attendant,
        basis: "due",
        paginationOpts: { numItems: 15, cursor: null },
      }),
    ).rejects.toThrow("client_forbidden");
    const outside = await f.t.query(ledger.general, {
      ...f.cashier,
      basis: "purchase",
      from: "2099-01-01",
      paginationOpts: { numItems: 15, cursor: null },
    });
    expect(outside.page).toEqual([]);
    expect(
      await f.t.query(ledger.detail, {
        ...f.manager,
        clientId: f.clientId,
        accountKey: "foreign-order",
      }),
    ).toBeNull();
  });
  it("queues an immutable selected statement once, never records a payment, rejects stale balances and foreign selections", async () => {
    const f = await fixture();
    const ref = await f.order(10000, Date.now() - 70 * 86400000);
    await f.grant(ref, "2x");
    const accounts = (await f.accounts()).accounts;
    await f.t.run(async (ctx) => {
      await ctx.db.insert("businessProfiles", {
        unit: "matriz",
        version: 1,
        updated: {
          at: Date.now(),
          actor: { operatorId: f.ids[0], name: "Operador 1", role: "gerente" },
        },
        identity: {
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
        },
      });
    });
    const print = anyApi.clients.receivablePrints;
    const args = {
      ...f.manager,
      clientId: f.clientId,
      keys: accounts.map((a) => a.key),
      format: "detailed",
    };
    const preview = await f.t.query(print.preview, args);
    expect(preview.document.totalCents).toBe(10000);
    expect(preview.document.receivables.accounts[0].seller.name).toBe(
      "Operador 1",
    );
    const req = {
      ...args,
      fingerprint: preview.fingerprint,
      requestId: nonce(54501),
    };
    const first = await f.t.mutation(print.enqueue, req);
    expect((await f.t.mutation(print.enqueue, req)).jobId).toEqual(first.jobId);
    expect(first.station.online).toBe(false);
    expect((await f.accounts()).balanceCents).toBe(10000);
    await f.t.run(async (ctx) => {
      expect(await ctx.db.query("cashPrintJobs").collect()).toHaveLength(1);
      const doc = (await ctx.db.query("cashPrintDocuments").collect())[0];
      expect(doc.order).toBeUndefined();
      expect(doc.document.balanceCents).toBe(10000);
    });
    await expect(
      f.t.query(print.preview, { ...args, keys: ["foreign"] }),
    ).rejects.toThrow("receivable_conflict");
    await expect(
      f.t.query(print.preview, {
        ...args,
        keys: [accounts[0].key, accounts[0].key],
      }),
    ).rejects.toThrow("print_invalid");
    await f.t.mutation(ledger.receive, {
      ...f.manager,
      clientId: f.clientId,
      operationId: nonce(54502),
      payments: [{ method: "pix", amountCents: 1000 }],
      reason: "Restante combinado",
      allocations: [
        {
          key: accounts[0].key,
          order: ref,
          amountCents: 1000,
          expectedVersion: accounts[0].version,
          fingerprint: accounts[0].fingerprint,
          items: [],
        },
      ],
    });
    await expect(
      f.t.mutation(print.enqueue, { ...req, requestId: nonce(54503) }),
    ).rejects.toThrow("receivable_conflict");
    const updated = await f.t.query(print.preview, args);
    expect(updated.document.receivedCents).toBe(1000);
    expect(updated.document.balanceCents).toBe(9000);
    await f.t.run(async (ctx) => {
      expect(
        (await ctx.db.query("cashPrintDocuments").collect())[0].document
          .balanceCents,
      ).toBe(10000);
    });
  });
});
