import { confirmFixtureOrder } from "./testConferenceFlow";
import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import type { FunctionArgs } from "convex/server";
import type { Id } from "../_generated/dataModel";
import { api } from "../_generated/api";
import schema from "../schema";
import { ensureRegistry } from "../clients/registry";

const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./venda/mesas.ts": () => import("../venda/mesas"),
  "./venda/presencial.ts": () => import("../venda/presencial"),
  "./venda/presencialPreparation.ts": () =>
    import("../venda/presencialPreparation"),
  "./caixa/vendas.ts": () => import("../caixa/vendas"),
  "./operations/finance.ts": () => import("./finance"),
  "./operations/fulfillment.ts": () => import("./fulfillment"),
  "./operations/baskets.ts": () => import("./baskets"),
};
type Change = FunctionArgs<typeof api.operations.finance.change>;
const nonce = (n: number) => n.toString(16).padStart(64, "0");
async function fixture() {
  const t = convexTest(schema, modules);
  let sequence = 10;
  async function person(code: string, role: string, units = ["matriz"]) {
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
    const credential = nonce(++sequence);
    await t.mutation(api.auth.operators.loginOperator, {
      operatorId: code,
      pinHash: "pin_4826",
      credential,
    });
    return { id, scope: { credential, unit: "matriz" } };
  }
  const owner = await person("Owner", "proprietario"),
    cashier = await person("Cashier", "caixa"),
    attendant = await person("Attendant", "atendente"),
    otherUnit = await person("Other unit", "caixa", ["filial"]),
    producer = await person("Producer", "producao");
  const { clientId, productId } = await t.run(async (ctx) => {
    const { generalId } = await ensureRegistry(ctx);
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
    return { clientId: generalId, productId };
  });
  await t.mutation(api.venda.mesas.saveSettings, {
    ...owner.scope,
    expectedVersion: 0,
    requestId: nonce(++sequence),
    activeKeys: ["salao:01", "salao:02", "calcada:01"],
    groups: [["salao:01", "salao:02"]],
  });
  const detail = (id: Id<"presencialComandas">) =>
    t.query(api.venda.mesas.detail, { ...owner.scope, comandaId: id });
  async function open(tableKey = "salao:01") {
    const response = await t.mutation(api.venda.mesas.openComanda, {
      ...owner.scope,
      expectedVersion: 1,
      requestId: nonce(++sequence),
      tableKey,
      clientId,
    });
    return response.comandaId!;
  }
  async function state(
    id: Id<"presencialComandas">,
    value: "aberta" | "fechamento",
  ) {
    return t.mutation(api.venda.mesas.changeState, {
      ...attendant.scope,
      comandaId: id,
      expectedVersion: (await detail(id)).version,
      requestId: nonce(++sequence),
      state: value,
    });
  }
  async function round(
    id: Id<"presencialComandas">,
    ready = true,
    conferenceRequired = false,
  ) {
    await t.mutation(api.venda.mesas.addItem, {
      ...owner.scope,
      comandaId: id,
      expectedVersion: (await detail(id)).version,
      requestId: nonce(++sequence),
      productId,
    });
    await t.mutation(api.venda.mesas.registerRound, {
      ...owner.scope,
      comandaId: id,
      expectedVersion: (await detail(id)).version,
      requestId: nonce(++sequence),
    });
    // DEC-279 financial contract retains the legacy no-conference path. The
    // required conference journey is covered separately in fulfillment.test.
    const legacyPedido = (await detail(id)).pedidoId;
    if (!conferenceRequired)
      await t.run((ctx) =>
        ctx.db.patch(legacyPedido, { conferenceRequired: false }),
      );
    if (ready) {
      // Obtain the actual linked order rather than fabricate a production status.
      const current = await detail(id);
      const items = await t.run((ctx) =>
        ctx.db
          .query("itensPedido")
          .withIndex("by_pedido", (q) => q.eq("pedidoId", current.pedidoId))
          .collect(),
      );
      for (const item of items.filter(
        (item) => item.statusProducao === "em_producao",
      ))
        await t.mutation(api.venda.presencialPreparation.complete, {
          ...owner.scope,
          sector: item.presencialWorkSector!,
          itemId: item._id,
          expectedVersion: item.presencialWorkVersion!,
          requestId: nonce(++sequence),
        });
    }
  }
  async function ref(id: Id<"presencialComandas">) {
    return {
      kind: "presencial" as const,
      pedidoId: (await detail(id)).pedidoId,
    };
  }
  async function financial(id: Id<"presencialComandas">) {
    return t.query(api.operations.finance.detail, {
      ...cashier.scope,
      mode: "caixa",
      order: await ref(id),
    });
  }
  async function payload(
    id: Id<"presencialComandas">,
    action: Change["action"],
    extra: Partial<Change> = {},
  ): Promise<Change> {
    const data = await financial(id);
    return {
      ...cashier.scope,
      mode: "caixa",
      order: data.order,
      action,
      expectedVersion: data.record?.version ?? 0,
      operationId: nonce(++sequence),
      ...(action === "release_table"
        ? { expectedComandaVersion: data.comanda!.version }
        : {}),
      ...extra,
    };
  }
  const act = async (
    id: Id<"presencialComandas">,
    action: Change["action"],
    extra: Partial<Change> = {},
  ) =>
    t.mutation(api.operations.finance.change, await payload(id, action, extra));
  async function close(id: Id<"presencialComandas">) {
    await round(id);
    await state(id, "fechamento");
  }
  async function pay(id: Id<"presencialComandas">) {
    await act(id, "receive", {
      payment: { method: "cash", tenderCents: 2000, changeCents: 800 },
    });
    await act(id, "check", { cashCents: 1200 });
  }
  async function basket(
    id: Id<"presencialComandas">,
    action: "issue" | "return" | "receive",
  ) {
    const order = await ref(id);
    const data = await t.query(api.operations.baskets.status, {
      ...owner.scope,
      order,
    });
    return t.mutation(api.operations.baskets.change, {
      ...owner.scope,
      order,
      action,
      expectedVersion: data.basket?.version ?? 0,
      operationId: nonce(++sequence),
    });
  }
  const queue = (
    view: "comandas" | "completion" | "finalized",
    cursor: string | null = null,
    numItems = 20,
  ) =>
    t.query(api.operations.finance.queue, {
      ...cashier.scope,
      mode: "caixa",
      view,
      paginationOpts: { cursor, numItems },
    });
  return {
    t,
    owner,
    cashier,
    attendant,
    otherUnit,
    producer,
    productId,
    detail,
    open,
    state,
    round,
    ref,
    financial,
    payload,
    act,
    close,
    pay,
    basket,
    queue,
  };
}

describe("DEC-CATALOGO-362 — conta compartilhada sem duplicar venda", () => {
  it("acompanha só os itens da nova rodada sem criar cestinhas", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.round(id, true, true);
    const order = await f.ref(id);
    let sequence = 4000;
    const detail = () =>
      f.t.query(api.operations.fulfillment.detail, { ...f.owner.scope, order });
    async function act(
      action: "claim" | "refresh" | "check" | "number" | "release" | "service",
      extra: { key?: string; checked?: boolean; numbers?: string[] } = {},
    ) {
      const current =
        action === "release"
          ? await confirmFixtureOrder(f.t, { ...f.owner.scope, order })
          : (await detail())!;
      return f.t.mutation(api.operations.fulfillment.change, {
        ...f.owner.scope,
        order,
        action,
        expectedVersion: current.version,
        operationId: nonce(++sequence),
        ...extra,
      });
    }
    await act("claim");
    await act("check", { key: (await detail())!.items[0].key, checked: true });

    await act("release");
    await act("service");
    const first = (await detail())!;
    expect(first.roundNumber).toBe(1);
    expect(first.state).toBe("served");

    await f.round(id, true, true);
    const next = (await detail())!;
    expect(next.roundNumber).toBe(2);
    expect(next.items).toHaveLength(1);
    expect(next.items[0].key).not.toBe(first.items[0].key);
    expect(next.changed).toBe(true);
    await act("refresh");
    await act("check", { key: (await detail())!.items[0].key, checked: true });

    const issued = await f.t.query(api.operations.baskets.status, {
      ...f.owner.scope,
      order,
    });
    expect(issued.basket).toBeNull();
    expect(issued.retired).toBe(true);
    await act("release");
    await act("service");
    const history = (await detail())!;
    expect(history.changed).toBe(false);
    expect(
      history.events.filter((e) => e.action === "service").map((e) => e.note),
    ).toEqual(["Rodada 1 servida na mesa", "Rodada 2 servida na mesa"]);
    expect((await f.financial(id)).record?.receipt).toBeUndefined();
  });
  it("distribui por pessoas e recebe formas distintas com saldo individual", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.close(id);
    const plan = await f.payload(id, "split_account", {
      participants: [
        { id: "person-1", name: "Ana", amountCents: 600 },
        { id: "person-2", name: "Bruno", amountCents: 600 },
      ],
    });
    const saved = await f.t.mutation(api.operations.finance.change, plan);
    expect(await f.t.mutation(api.operations.finance.change, plan)).toEqual(
      saved,
    );
    expect((await f.financial(id)).balanceCents).toBe(1200);
    expect((await f.financial(id)).record?.receipt).toBeUndefined();
    await f.act(id, "receive", {
      payment: {
        method: "cash",
        participantId: "person-1",
        amountCents: 300,
        tenderCents: 300,
        changeCents: 0,
      },
    });
    let data = await f.financial(id);
    expect(
      data.splitProgress?.participants.map((p) => p.remainingCents),
    ).toEqual([300, 600]);
    await expect(
      f.act(id, "receive_supplement", {
        payment: { method: "pix", participantId: "person-1", amountCents: 400 },
      }),
    ).rejects.toThrow("finance_invalid_split");
    await expect(
      f.act(id, "receive_supplement", {
        payment: { method: "pix", amountCents: 300 },
      }),
    ).rejects.toThrow("finance_invalid_split");
    await f.act(id, "receive_supplement", {
      payment: { method: "pix", participantId: "person-1", amountCents: 300 },
    });
    await f.act(id, "receive_supplement", {
      payment: {
        method: "credit",
        terminal: "Sipag",
        participantId: "person-2",
        amountCents: 600,
      },
    });
    data = await f.financial(id);
    expect(data.balanceCents).toBe(0);
    expect(
      data.splitProgress?.participants.map((p) => p.remainingCents),
    ).toEqual([0, 0]);
    expect(data.record?.saleId).toBeUndefined();
    await f.act(id, "check", { cashCents: 300 });
    await f.t.run(async (ctx) => {
      expect(await ctx.db.query("orderFinancialSales").collect()).toHaveLength(
        1,
      );
      expect(await ctx.db.query("vendas").collect()).toHaveLength(1);
    });
    expect((await f.financial(id)).record?.state).not.toBe("finalized");
  });
  it("recusa soma inválida, pessoa duplicada e remoção de participante pago", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.close(id);
    const rows = [
      { id: "person-1", name: "Ana", amountCents: 600 },
      { id: "person-2", name: "Bruno", amountCents: 600 },
    ];
    await expect(
      f.act(id, "split_account", { participants: [rows[0], rows[0]] }),
    ).rejects.toThrow("finance_invalid_split");
    await expect(
      f.act(id, "split_account", {
        participants: rows.map((p) => ({ ...p, amountCents: 500 })),
      }),
    ).rejects.toThrow("finance_invalid_split");
    await f.act(id, "split_account", { participants: rows });
    await f.act(id, "receive", {
      payment: { method: "pix", participantId: "person-1", amountCents: 600 },
    });
    await expect(
      f.act(id, "split_account", {
        participants: [
          { id: "person-2", name: "Bruno", amountCents: 600 },
          { id: "person-3", name: "Carla", amountCents: 600 },
        ],
      }),
    ).rejects.toThrow("finance_invalid_split");
    const outside = await f.payload(id, "split_account", {
      ...f.otherUnit.scope,
      participants: rows,
    });
    await expect(
      f.t.mutation(api.operations.finance.change, outside),
    ).rejects.toThrow("client_forbidden");
  });
});

describe("DEC-279 — fechamento real das comandas em banco isolado", () => {
  it("libera por pessoa após pagar e sair; cestinha posterior não ocupa a mesa nem afeta nova comanda", async () => {
    const f = await fixture(),
      a = await f.open(),
      b = await f.open("salao:02");
    await f.close(a);
    await f.close(b);

    expect((await f.queue("comandas")).page).toHaveLength(2);
    await f.pay(a);
    await f.act(a, "serve");
    expect((await f.financial(a)).record?.state).toBe("settled");
    expect(
      (await f.t.query(api.venda.mesas.tables, f.owner.scope)).comandas,
    ).toHaveLength(2);
    const release = await f.payload(a, "release_table", {
      ...f.attendant.scope,
      mode: "atendimento",
    });
    const result = await f.t.mutation(api.operations.finance.change, release);
    expect(await f.t.mutation(api.operations.finance.change, release)).toEqual(
      result,
    );
    const paid = await f.financial(a);
    expect(paid.comanda?.released?.actor.operatorId).toBe(f.attendant.id);
    expect(paid.record?.state).toBe("finalized");
    expect((await f.queue("completion")).page).toEqual([]);
    expect(
      (await f.t.query(api.venda.mesas.tables, f.owner.scope)).comandas.map(
        (row) => row.id,
      ),
    ).toEqual([b]);
    const next = await f.open();
    expect((await f.detail(next)).items).toEqual([]);
    expect((await f.financial(next)).record).toBeNull();

    expect((await f.financial(a)).record?.state).toBe("finalized");

    expect((await f.financial(a)).record?.state).toBe("finalized");
    expect((await f.detail(a)).orderStatus).toBe("pago");
    expect((await f.queue("completion")).page).toEqual([]);
    expect((await f.queue("finalized")).page.map((row) => row.order)).toEqual([
      await f.ref(a),
    ]);
    expect(
      (await f.t.query(api.venda.mesas.tables, f.owner.scope)).comandas
        .map((row) => row.id)
        .sort(),
    ).toEqual([b, next].sort());
    const original = await f.ref(a);
    await f.t.run(async (ctx) => {
      expect(await ctx.db.query("vendas").collect()).toHaveLength(1);
      expect(await ctx.db.query("orderFinancialSales").collect()).toHaveLength(
        1,
      );
      const events = await ctx.db
        .query("eventosPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", original.pedidoId))
        .collect();
      expect(
        events.filter((row) => row.tipo === "comanda_mesa_liberada"),
      ).toHaveLength(1);
      expect(
        events.filter((row) => row.tipo === "comanda_encerrada"),
      ).toHaveLength(1);
    });
  });
  it.each(["cash", "pix", "credit", "debit"] as const)(
    "recebe %s sem criar venda antes da conferência ou exigir cestinha",
    async (method) => {
      const f = await fixture(),
        id = await f.open("calcada:01");
      await f.close(id);

      await f.act(id, "receive", {
        payment: {
          method,
          ...(method === "cash" ? { tenderCents: 2000, changeCents: 800 } : {}),
          ...(["credit", "debit"].includes(method)
            ? { terminal: "Cielo" as const }
            : {}),
        },
      });
      expect((await f.financial(id)).record?.saleId).toBeUndefined();
      await f.act(id, "check", { cashCents: method === "cash" ? 1200 : 0 });
      const data = await f.financial(id);
      expect(data.record?.receipt?.method).toBe(method);
      expect(data.record?.saleId).toBeTruthy();
      expect(data.record?.state).toBe("settled");
      expect(data.basketPending).toBe(false);
    },
  );
  it("retomada anterior ao recebimento preserva consumo e exige nova confirmação de atendimento", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.close(id);
    await f.act(id, "serve");
    await f.state(id, "aberta");
    expect((await f.financial(id)).record?.served).toBeUndefined();
    await f.round(id);
    await f.state(id, "fechamento");
    expect((await f.detail(id)).items).toHaveLength(2);
    expect((await f.financial(id)).totalCents).toBe(2400);
    await f.act(id, "receive", { payment: { method: "pix" } });
    await expect(f.state(id, "aberta")).rejects.toThrow("mesas_closed");
    await expect(
      f.t.mutation(api.venda.mesas.addItem, {
        ...f.owner.scope,
        comandaId: id,
        expectedVersion: (await f.detail(id)).version,
        requestId: nonce(999),
        productId: f.productId,
      }),
    ).rejects.toThrow("mesas_closed");
  });
  it("bloqueia saída antes do preparo, atendimento, conferência ou resolução de diferença e problema", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.round(id, false);
    await f.state(id, "fechamento");
    await expect(f.act(id, "serve")).rejects.toThrow("finance_invalid_state");
    await f.act(id, "receive", { payment: { method: "pix" } });
    await expect(f.act(id, "release_table")).rejects.toThrow(
      "finance_invalid_state",
    );
    await f.act(id, "check", { cashCents: 100, note: "Diferença fictícia" });
    expect((await f.financial(id)).record?.saleId).toBeUndefined();
    await expect(f.act(id, "release_table")).rejects.toThrow(
      "finance_invalid_state",
    );
    const current = await f.detail(id);
    await f.t.mutation(api.venda.presencialPreparation.complete, {
      ...f.owner.scope,
      sector: "cozinha",
      itemId: current.items[0].id,
      expectedVersion: 1,
      requestId: nonce(998),
    });
    await f.act(id, "serve");
    await f.act(id, "check", { cashCents: 0, note: "Recontagem conferida" });
    await f.act(id, "report_issue", { note: "Problema fictício" });
    await expect(f.act(id, "release_table")).rejects.toThrow(
      "finance_invalid_state",
    );
    await f.act(id, "resolve_issue", { note: "Solução conferida" });
    await f.act(id, "release_table");
    expect((await f.financial(id)).record?.state).toBe("finalized");
  });
  it("preserva conferência exclusiva, sessão, unidade, versões e bloqueia fechamento legado", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.close(id);
    await f.act(id, "receive", {
      ...f.attendant.scope,
      mode: "atendimento",
      payment: { method: "pix" },
    });
    await expect(
      f.act(id, "check", {
        ...f.attendant.scope,
        mode: "atendimento",
        cashCents: 0,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.act(id, "check", { ...f.otherUnit.scope, cashCents: 0 }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.act(id, "check", { ...f.producer.scope, cashCents: 0 }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.act(id, "check", { credential: nonce(123456), cashCents: 0 }),
    ).rejects.toThrow("client_unauthenticated");
    await f.act(id, "check", { cashCents: 0 });
    await f.act(id, "serve");
    await expect(
      f.act(id, "release_table", { expectedComandaVersion: 0 }),
    ).rejects.toThrow("finance_conflict");
    await expect(
      f.act(id, "release_table", { expectedVersion: 0 }),
    ).rejects.toThrow("finance_conflict");
    const ref = await f.ref(id);
    await expect(
      f.t.mutation(api.caixa.vendas.fecharVenda, {
        ...f.cashier.scope,
        pedidoId: ref.pedidoId,
        formaPagamento: "pix",
      }),
    ).rejects.toThrow("finance_managed_payment");
    await f.act(id, "release_table");
    expect(
      await f.t.query(api.caixa.vendas.listarPedidosParaPagamento, {
        ...f.cashier.scope,
      }),
    ).toEqual([]);
  });
  it("paginação da fila preserva cursor em página intermediária vazia; leituras não escrevem", async () => {
    const f = await fixture();
    await f.open();
    const id = await f.open();
    await f.close(id);
    const before = await f.t.run((ctx) =>
      ctx.db.query("orderFinancialRecords").collect(),
    );
    const first = await f.queue("comandas", null, 1);
    expect(first.page).toEqual([]);
    expect(first.isDone).toBe(false);
    const next = await f.queue("comandas", first.continueCursor, 1);
    expect(next.page.map((row) => row.order)).toEqual([await f.ref(id)]);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderFinancialRecords").collect()),
    ).toEqual(before);
    await expect(
      f.t.query(api.operations.finance.queue, {
        ...f.attendant.scope,
        mode: "atendimento",
        view: "comandas",
        paginationOpts: { cursor: null, numItems: 20 },
      }),
    ).rejects.toThrow("client_forbidden");
  });
  it("DEC507 conserva vínculo e total na recepção e exige rodada registrada para encerrar", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.round(id);
    await f.state(id, "fechamento");
    const ref = await f.ref(id);
    await f.t.run((ctx) => ctx.db.patch(ref.pedidoId, { totalLiquido: 999 }));
    await expect(
      f.act(id, "receive", { payment: { method: "pix" } }),
    ).rejects.toThrow("finance_conflict");
    await f.t.run(async (ctx) => {
      await ctx.db.patch(ref.pedidoId, { totalLiquido: 12 });
      const row = await ctx.db
        .query("presencialRounds")
        .withIndex("by_comanda", (q) => q.eq("comandaId", id))
        .first();
      await ctx.db.patch(row!._id, { registeredAt: undefined });
    });
    await f.act(id, "receive", { payment: { method: "pix" } });
    await expect(f.act(id, "check", { cashCents: 0 })).rejects.toThrow(
      "finance_invalid_state",
    );
    expect((await f.financial(id)).record?.receipt?.amountCents).toBe(1200);
    await f.t.run((ctx) => ctx.db.patch(id, { unit: "filial" }));
    await expect(
      f.t.query(api.operations.finance.detail, {
        ...f.cashier.scope,
        mode: "caixa",
        order: ref,
      }),
    ).rejects.toThrow("finance_unavailable");
  });
  it("DEC507 recebe em comanda aberta sem registrar rodada, preparar, encerrar ou liberar a mesa", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.t.mutation(api.venda.mesas.addItem, {
      ...f.owner.scope,
      comandaId: id,
      expectedVersion: (await f.detail(id)).version,
      requestId: nonce(507001),
      productId: f.productId,
    });
    const before = await f.detail(id),
      order = await f.ref(id);
    const roundsBefore = await f.t.run((ctx) =>
      ctx.db
        .query("presencialRounds")
        .withIndex("by_comanda", (q) => q.eq("comandaId", id))
        .collect(),
    );
    await f.act(id, "receive", {
      payment: { method: "pix", amountCents: 500 },
    });
    expect((await f.financial(id)).balanceCents).toBe(700);
    expect((await f.detail(id)).state).toBe("aberta");
    const roundsAfter = await f.t.run((ctx) =>
      ctx.db
        .query("presencialRounds")
        .withIndex("by_comanda", (q) => q.eq("comandaId", id))
        .collect(),
    );
    expect(roundsAfter).toEqual(roundsBefore);
    expect((await f.t.run((ctx) => ctx.db.get(order.pedidoId)))?.status).toBe(
      before.orderStatus,
    );
    await f.act(id, "receive_supplement", {
      payment: { method: "pix", amountCents: 700 },
    });
    const paid = await f.financial(id);
    expect(paid.balanceCents).toBe(0);
    expect(paid.comanda?.state).toBe("aberta");
    expect(paid.comanda?.released).toBeNull();
    expect(paid.record?.saleId).toBeUndefined();
    await expect(f.act(id, "check", { cashCents: 0 })).rejects.toThrow(
      "finance_invalid_state",
    );
    await expect(f.act(id, "release_table")).rejects.toThrow(
      "finance_invalid_state",
    );
    await f.t.mutation(api.venda.mesas.addItem, {
      ...f.owner.scope,
      comandaId: id,
      expectedVersion: (await f.detail(id)).version,
      requestId: nonce(507002),
      productId: f.productId,
    });
    expect((await f.financial(id)).balanceCents).toBe(1200);
    await f.act(id, "receive_supplement", {
      payment: { method: "pix", amountCents: 1200 },
    });
    await f.t.mutation(api.venda.mesas.registerRound, {
      ...f.owner.scope,
      comandaId: id,
      expectedVersion: (await f.detail(id)).version,
      requestId: nonce(507003),
    });
    await f.state(id, "fechamento");
    expect((await f.detail(id)).state).toBe("fechamento");
    expect((await f.financial(id)).balanceCents).toBe(0);
    const wrong = await f.payload(id, "receive_supplement", {
      payment: { method: "pix", amountCents: 1 },
      ...f.producer.scope,
    });
    await expect(
      f.t.mutation(api.operations.finance.change, wrong),
    ).rejects.toThrow("client_forbidden");
  });
  it("duas tentativas de conferência não geram vendas duplicadas", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.close(id);
    await f.act(id, "receive", { payment: { method: "pix" } });
    const first = await f.payload(id, "check", { cashCents: 0 });
    await f.t.mutation(api.operations.finance.change, first);
    await expect(
      f.t.mutation(api.operations.finance.change, {
        ...first,
        operationId: nonce(100001),
      }),
    ).rejects.toThrow("finance_conflict");
    expect(
      await f.t.mutation(api.operations.finance.change, first),
    ).toMatchObject({ version: 2 });
    await f.t.run(async (ctx) => {
      expect(await ctx.db.query("vendas").collect()).toHaveLength(1);
      expect(await ctx.db.query("orderFinancialSales").collect()).toHaveLength(
        1,
      );
    });
  });
  it("mantém fechamento legado da Filial sem atribuir liberação aos registros anteriores", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.close(id);
    const ref = await f.ref(id);
    await f.t.run(async (ctx) => {
      expect((await ctx.db.get(id))?.released).toBeUndefined();
      await ctx.db.patch(id, { unit: "filial" });
      await ctx.db.patch(ref.pedidoId, { unit: "filial", status: "entregue" });
      const items = await ctx.db.query("itensPedido")
        .withIndex("by_pedido", q => q.eq("pedidoId", ref.pedidoId)).collect();
      for (const item of items) await ctx.db.patch(item._id, { unit: "filial" });
    });
    expect(
      await f.t.query(api.caixa.vendas.listarPedidosParaPagamento, {
        ...f.otherUnit.scope,
        unit: "filial",
      }),
    ).toHaveLength(1);
    await f.t.mutation(api.caixa.vendas.fecharVenda, {
      ...f.otherUnit.scope,
      unit: "filial",
      pedidoId: ref.pedidoId,
      formaPagamento: "pix",
    });
    await f.t.run(async (ctx) => {
      expect((await ctx.db.get(ref.pedidoId))?.status).toBe("pago");
      expect((await ctx.db.get(id))?.released).toBeUndefined();
      expect(await ctx.db.query("orderFinancialRecords").collect()).toEqual([]);
    });
  });
});
