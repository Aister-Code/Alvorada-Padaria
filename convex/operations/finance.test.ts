import { confirmFixtureOrder } from "./testConferenceFlow";
import type { TestConvex } from "convex-test";
import type { FunctionArgs as DispatchFunctionArgs } from "convex/server";
import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import type { Doc } from "../_generated/dataModel";
import type { BasketOrder } from "./basketContracts";
import {
  cashHandoffDetail,
  cashHandoffChange,
} from "../../src/pages/operations/cashHandoffApi";
const modules = {
  "./operations/cashHandoff.ts": () => import("./cashHandoff"),
  "./operations/fulfillment.ts": () => import("./fulfillment"),
  "./venda/presencialPreparation.ts": () =>
    import("../venda/presencialPreparation"),
  "./operations/changes.ts": () => import("./changes"),
  "./operations/terminals.ts": () => import("./terminals"),
  "./operations/finance.ts": () => import("./finance"),
  "./operations/baskets.ts": () => import("./baskets"),
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./operators/manage.ts": () => import("../operators/manage"),
  "./operations/dispatch.ts": () => import("./dispatch"),
  "./catalog/customerContexts.ts": () => import("../catalog/customerContexts"),
  "./catalog/bag.ts": () => import("../catalog/bag"),
  "./catalog/delivery.ts": () => import("../catalog/delivery"),
  "./catalog/requests.ts": () => import("../catalog/requests"),
  "./catalog/attendanceOrders.ts": () => import("../catalog/attendanceOrders"),
  "./catalog/tracking.ts": () => import("../catalog/tracking"),
  "./dashboard/summary.ts": () => import("../dashboard/summary"),
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");
async function fixture() {
  const t = convexTest(schema, modules);
  async function operator(
    code: string,
    role: string,
    n: number,
    units = ["matriz"],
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
    const credential = nonce(n);
    await t.mutation(api.auth.operators.loginOperator, {
      operatorId: code,
      pinHash: "pin_4826",
      credential,
    });
    return {
      id,
      scope: {
        credential,
        unit: "matriz",
        mode:
          role === "delivery"
            ? ("delivery" as const)
            : ("atendimento" as const),
      },
    };
  }
  const manager = await operator("Manager", "gerente", 1),
    attendant = await operator("Attendant", "atendente", 2),
    courier = await operator("Courier A", "delivery", 3),
    other = await operator("Courier B", "delivery", 4);
  async function order(
    extra: Partial<Omit<Doc<"pedidos">, "_id" | "_creationTime">> = {},
  ) {
    const pedidoId = await t.run((ctx) =>
      ctx.db.insert("pedidos", {
        unit: "matriz",
        numero: "1234",
        canalOrigem: "balcao",
        modalidadeAtendimento: "delivery",
        status: "pronto",
        statusEntidade: "ativo",
        operadorAberturaId: manager.id,
        operadorAberturaNomeSnapshot: "Manager",
        clienteNomeSnapshot: "Cliente fictício",
        clienteCpfSnapshot: "CPF-PRIVATE",
        clienteTelefoneSnapshot: "69999990000",
        totalBruto: 30,
        totalLiquido: 30,
        dataAbertura: new Date().toISOString(),
        enderecoEntrega: {
          logradouro: "Rua fictícia",
          numero: "12",
          bairro: "Centro",
          cidade: "PRIVATE-CITY",
          uf: "RO",
          cep: "PRIVATE-ZIP",
        },
        formaPagamento: "pix",
        ...extra,
      }),
    );
    return { kind: "presencial" as const, pedidoId };
  }
  const ref = await order();
  const assign = (
    operationId = nonce(100),
    expectedVersion = 0,
    target = courier.id,
  ) =>
    dispatchChange(t, {
      ...attendant.scope,
      order: ref,
      action: "assign",
      courierId: target,
      operationId,
      expectedVersion,
    });
  return {
    t,
    manager,
    attendant,
    courier,
    other,
    operator,
    order,
    ref,
    assign,
  };
}
type Fixture = Awaited<ReturnType<typeof fixture>>;
describe("DEC506 recebimentos explícitos e atômicos", () => {
  it("registra parcial, repete com segurança e quita sem alterar etapa ou liberar serviço", async () => {
    const f = await fixture();
    const order = await f.order({ modalidadeAtendimento: "consumo_local" });
    const args = {
      ...f.manager.scope,
      order,
      firstAction: "receive" as const,
      expectedVersion: 0,
      operationId: nonce(50601),
      payments: [
        {
          method: "cash" as const,
          amountCents: 1000,
          tenderCents: 2000,
          changeCents: 1000,
        },
        { method: "pix" as const, amountCents: 500 },
      ],
    };
    const first = await f.t.mutation(
      api.operations.finance.receivePayments,
      args,
    );
    const recovery = { ...f.manager.scope, order, operationId: args.operationId };
    expect(await f.t.query(api.operations.finance.paymentAttemptStatus, recovery)).toEqual(first);
    expect(await f.t.query(api.operations.finance.paymentAttemptStatus, { ...recovery, operationId: nonce(50620) })).toBeNull();
    const anotherOrder = await f.order({ modalidadeAtendimento: "consumo_local" });
    await expect(f.t.query(api.operations.finance.paymentAttemptStatus, { ...recovery, order: anotherOrder })).rejects.toThrow("finance_operation_conflict");
    expect(
      await f.t.mutation(api.operations.finance.receivePayments, args),
    ).toEqual(first);
    expect(
      await f.t.mutation(api.operations.finance.receivePayments, {
        ...args,
        payments: [
          {
            changeCents: 1000,
            tenderCents: 2000,
            amountCents: 1000,
            method: "cash",
          },
          { amountCents: 500, method: "pix" },
        ],
      }),
    ).toEqual(first);
    const partial = await f.t.query(api.operations.finance.detail, {
      ...f.manager.scope,
      order,
    });
    expect(partial.balanceCents).toBe(1500);
    expect(partial.record?.supplements).toHaveLength(1);
    expect(partial.record?.served).toBeUndefined();
    expect(partial.record?.checked).toBeUndefined();
    expect(
      await f.t.run(async (ctx) => (await ctx.db.get(order.pedidoId))?.status),
    ).toBe("pronto");
    await f.t.mutation(api.operations.finance.change, {
      ...f.manager.scope,
      order,
      action: "receive_supplement",
      expectedVersion: first.version,
      operationId: nonce(50602),
      payment: { method: "pix", amountCents: 1500 },
    });
    const paid = await f.t.query(api.operations.finance.detail, {
      ...f.manager.scope,
      order,
    });
    expect(paid.balanceCents).toBe(0);
    expect(paid.record?.supplements).toHaveLength(2);
    expect(paid.physicalConfirmed).toBe(false);
    expect(paid.record?.saleId).toBeUndefined();
    expect(
      await f.t.run(async (ctx) => (await ctx.db.get(order.pedidoId))?.status),
    ).toBe("pronto");
    await expect(
      f.t.mutation(api.operations.finance.receivePayments, {
        ...args,
        payments: [{ method: "pix", amountCents: 1000 }],
      }),
    ).rejects.toThrow("finance_operation_conflict");
  });
  it("rejeita o lote inteiro se a segunda forma falhar, sem crédito ou histórico parcial", async () => {
    const f = await fixture();
    const order = await f.order({ modalidadeAtendimento: "consumo_local" });
    const args = {
      ...f.manager.scope,
      order,
      firstAction: "receive" as const,
      expectedVersion: 0,
      operationId: nonce(50603),
      payments: [
        { method: "pix" as const, amountCents: 1000 },
        {
          method: "cash" as const,
          amountCents: 1000,
          tenderCents: 500,
          changeCents: 0,
        },
      ],
    };
    await expect(
      f.t.mutation(api.operations.finance.receivePayments, args),
    ).rejects.toThrow("finance_invalid_payment");
    const unchanged = await f.t.query(api.operations.finance.detail, {
      ...f.manager.scope,
      order,
    });
    expect(unchanged.record).toBeNull();
    expect(unchanged.balanceCents).toBe(3000);
    expect(
      await f.t.run((ctx) =>
        ctx.db.query("orderFinancialOperations").collect(),
      ),
    ).toHaveLength(0);
    await expect(
      f.t.mutation(api.operations.finance.receivePayments, {
        ...args,
        payments: [
          { method: "pix", amountCents: 2000 },
          { method: "pix", amountCents: 2000 },
        ],
      }),
    ).rejects.toThrow("finance_invalid");
    expect(
      (
        await f.t.query(api.operations.finance.detail, {
          ...f.manager.scope,
          order,
        })
      ).record,
    ).toBeNull();
  });
});
let operation = 1000;
async function finance(
  f: Fixture,
  action:
    | "receive"
    | "fund"
    | "present"
    | "check"
    | "serve"
    | "correct_receipt"
    | "report_issue"
    | "resolve_issue",
  extra: Partial<
    Parameters<typeof f.t.mutation<typeof api.operations.finance.change>>[1]
  > = {},
  person = f.courier,
) {
  const version = await f.t.run(
    async (ctx) =>
      (await ctx.db.query("orderFinancialRecords").first())?.version ?? 0,
  );
  return f.t.mutation(api.operations.finance.change, {
    ...person.scope,
    order: f.ref,
    action,
    expectedVersion: version,
    operationId: nonce(++operation),
    ...extra,
  });
}
async function issueAndAcceptTerminal(f: Fixture) {
  const managerScope = {
    credential: f.manager.scope.credential,
    unit: f.manager.scope.unit,
  };
  const terminal = await f.t.mutation(api.operations.terminals.change, {
    ...managerScope,
    action: "save",
    identity: {
      name: "Maquineta da saída de teste",
      brand: "Sipag",
      terminalNumber: "FINANCE-ROUTE-TEST",
      active: true,
    },
    expectedVersion: 0,
    operationId: nonce(++operation),
  });
  const issued = await f.t.mutation(api.operations.terminals.change, {
    ...managerScope,
    terminalId: terminal.id,
    courierId: f.courier.id,
    action: "issue",
    expectedVersion: terminal.version,
    operationId: nonce(++operation),
  });
  return f.t.mutation(api.operations.terminals.change, {
    credential: f.courier.scope.credential,
    unit: f.courier.scope.unit,
    terminalId: terminal.id,
    action: "accept",
    expectedVersion: issued.version,
    operationId: nonce(++operation),
  });
}

async function delivered(f: Fixture) {
  await f.assign();
  const terminal = await issueAndAcceptTerminal(f);
  await dispatchChange(f.t, {
    ...f.courier.scope,
    order: f.ref,
    action: "depart",
    expectedVersion: 1,
    operationId: nonce(++operation),
  });
  await dispatchChange(f.t, {
    ...f.courier.scope,
    order: f.ref,
    action: "deliver",
    expectedVersion: 2,
    operationId: nonce(++operation),
  });
  return terminal;
}
const page = { numItems: 20, cursor: null };

it("DEC591 grava quitação e entrega juntas, preserva a parcial e rejeita conflito sem gravar", async () => {
  const f = await fixture();
  await f.t.run((ctx) => {
    const fact = { at: Date.now(), actor: { operatorId: f.courier.id, name: "Courier A", role: "delivery" } };
    return ctx.db.insert("orderDispatches", {
      order: f.ref, orderKey: `pdv:${f.ref.pedidoId}`, unit: "matriz",
      state: "en_route", version: 2, assignedTo: f.courier.id, assignedName: "Courier A",
      assigned: fact, departed: fact, outingKey: "fixture", returnOpen: true,
    });
  });
  const read = () => f.t.query(api.operations.finance.detail, { ...f.courier.scope, order: f.ref });
  const partial = {
    ...f.courier.scope, order: f.ref, deliveryVersion: 2,
    operationId: nonce(++operation), expectedVersion: 0, firstAction: "receive" as const,
    payments: [{ method: "pix" as const, amountCents: 1000 }],
  };
  const first = await f.t.mutation(api.operations.finance.receivePayments, partial);
  expect(await read()).toMatchObject({ balanceCents: 2000, dispatchState: "en_route" });
  const full = {
    ...partial, operationId: nonce(++operation), expectedVersion: first.version,
    firstAction: "receive_supplement" as const, payments: [{ method: "pix" as const, amountCents: 2000 }],
  };
  await expect(f.t.mutation(api.operations.finance.receivePayments, { ...full, deliveryVersion: 1 }))
    .rejects.toThrow("dispatch_invalid_state");
  expect(await read()).toMatchObject({ balanceCents: 2000, dispatchState: "en_route" });
  const result = await f.t.mutation(api.operations.finance.receivePayments, full);
  expect(await f.t.mutation(api.operations.finance.receivePayments, full)).toEqual(result);
  expect(await read()).toMatchObject({ balanceCents: 0, dispatchState: "delivered", deliveryFollowUp: "returning" });
  const events = await f.t.run((ctx) => ctx.db.query("orderDispatchEvents").collect());
  expect(events.map(({ action }) => action)).toEqual(["deliver"]);
});

it.each([false, true])("DEC591 conclui o pré-pago no retorno mantendo a maquineta com o entregador, maquineta=%s", async (withTerminal) => {
  const f = await fixture();
  await finance(f, "receive", { mode: "caixa", payment: { method: "pix" } }, f.manager);
  const terminalId = withTerminal ? await f.t.run((ctx) => {
    const fact = { at: Date.now(), actor: { operatorId: f.manager.id, name: "Manager", role: "gerente" } };
    return ctx.db.insert("paymentTerminals", {
      unit: "matriz", name: "Sipag", terminalNumber: "1", brand: "Sipag", active: true, version: 1,
      holderId: f.courier.id, holderName: "Courier A", issued: fact, updated: fact,
    });
  }) : null;
  await f.assign();
  await dispatchChange(f.t, {
    ...f.courier.scope, order: f.ref, action: "depart", expectedVersion: 1, operationId: nonce(++operation),
  });
  await f.t.mutation(api.operations.dispatch.change, {
    ...f.courier.scope, order: f.ref, action: "deliver", expectedVersion: 2, operationId: nonce(++operation),
  });
  const read = () => f.t.query(api.operations.finance.detail, { ...f.manager.scope, order: f.ref });
  const journey = (stage: "delivery" | "returning" | "settlement" | "completed") =>
    f.t.query(api.operations.dispatch.journey, {
      ...f.manager.scope, origin: "pdv", stage, paginationOpts: page,
    });
  expect(await read()).toMatchObject({ completion: { completed: false }, deliveryFollowUp: "returning" });
  expect((await journey("delivery")).page).toHaveLength(0);
  expect((await journey("returning")).page.map((row) => row.order)).toContainEqual(f.ref);
  const arrival = {
    ...f.courier.scope, order: f.ref, action: "return_store" as const, expectedVersion: 3, operationId: nonce(++operation),
  };
  const returned = await f.t.mutation(api.operations.dispatch.change, arrival);
  expect(await f.t.mutation(api.operations.dispatch.change, arrival)).toEqual(returned);
  if (terminalId) {
    expect(await f.t.run((ctx) => ctx.db.get(terminalId))).toMatchObject({ holderId: f.courier.id });
  }
  const complete = await read();
  expect(complete.completion.completed).toBe(true);
  expect(complete.record?.checked).toBeUndefined();
  expect(complete.record?.prepaidClosed?.actor.operatorId).toBe(f.courier.id);
  expect(complete.record?.receipt?.fact.actor.operatorId).toBe(f.manager.id);
  expect((await journey("returning")).page).toHaveLength(0);
  expect((await journey("completed")).page.map((row) => row.order)).toContainEqual(f.ref);
  const queue = await f.t.query(api.operations.finance.queue, { ...f.manager.scope, view: "finalized", paginationOpts: page });
  expect(queue.page.map((row) => row.order)).toContainEqual(f.ref);
  await f.t.run(async (ctx) => {
    expect(await ctx.db.query("vendas").collect()).toHaveLength(1);
    expect(await ctx.db.query("orderFinancialSales").collect()).toHaveLength(1);
    expect(await ctx.db.query("accountingEntries").collect()).toHaveLength(1);
    const actions = (await ctx.db.query("orderFinancialEvents").collect()).map((event) => event.action);
    expect(actions).toEqual(["receive", "prepaid_closed", "finalized"]);
  });
});

it("DEC371 projeta conclusão de legado sem cestinha, sem inventar fato ou horário, e mantém ocorrências reais", async () => {
  const f = await fixture();
  await delivered(f);
  await finance(f, "receive", { payment: { method: "pix" } });
  await finance(f, "present", { cashCents: 0 });
  await finance(f, "check", { mode: "caixa", cashCents: 0 }, f.manager);
  await f.t.run(async (ctx) => {
    const record = (await ctx.db.query("orderFinancialRecords").first())!;
    await ctx.db.patch(record._id, { state: "settled", finalized: undefined });
    await ctx.db.insert("orderBasketControls", {
      unit: "matriz",
      order: f.ref,
      orderKey: `pdv:${f.ref.pedidoId}`,
      state: "in_use",
      version: 1,
      issued: {
        actor: { operatorId: f.manager.id, name: "Manager", role: "gerente" },
        at: 1000,
      },
      issue: "Arquivo anterior",
      updatedAt: 1000,
    });
  });
  const snapshot = () =>
    f.t.run(async (ctx) => ({
      records: await ctx.db.query("orderFinancialRecords").collect(),
      events: await ctx.db.query("orderFinancialEvents").collect(),
      baskets: await ctx.db.query("orderBasketControls").collect(),
      sales: await ctx.db.query("vendas").collect(),
    }));
  const before = await snapshot();
  const detail = await f.t.query(api.operations.finance.detail, {
    ...f.manager.scope,
    order: f.ref,
  });
  expect(detail.completion).toEqual({ completed: true, at: null });
  expect(detail.record?.state).toBe("settled");
  expect(detail.record?.finalized).toBeUndefined();
  expect(detail.basketPending).toBe(false);
  const queue = await f.t.query(api.operations.finance.queue, {
    ...f.manager.scope,
    view: "finalized",
    paginationOpts: page,
  });
  expect(queue.page.map((r) => r.order)).toEqual([f.ref]);
  expect(
    (await f.t.query(api.operations.finance.counts, f.manager.scope)).finalized,
  ).toBe(1);
  expect(await snapshot()).toEqual(before);
  await f.t.run(async (ctx) => {
    const record = (await ctx.db.query("orderFinancialRecords").first())!;
    await ctx.db.patch(record._id, { issue: "Acerto pendente" });
  });
  expect(
    (
      await f.t.query(api.operations.finance.detail, {
        ...f.manager.scope,
        order: f.ref,
      })
    ).completion.completed,
  ).toBe(false);
});
let conferenceOperation = 800000;
async function releaseConference(
  f: Awaited<ReturnType<typeof fixture>>,
  order: BasketOrder,
) {
  const scope = {
    credential: f.manager.scope.credential,
    unit: "matriz",
    order,
  };
  async function change(
    action: "claim" | "number" | "check" | "release",
    extras: { key?: string; checked?: boolean; numbers?: string[] } = {},
  ) {
    const detail =
      action === "release"
        ? await confirmFixtureOrder(f.t, scope)
        : (await f.t.query(api.operations.fulfillment.detail, scope))!;
    return f.t.mutation(api.operations.fulfillment.change, {
      ...scope,
      action,
      expectedVersion: detail.version,
      operationId: nonce(++conferenceOperation),
      ...extras,
    });
  }
  await change("claim");

  const detail = (await f.t.query(api.operations.fulfillment.detail, scope))!;
  for (const item of detail.items)
    await change("check", { key: item.key, checked: true });
  await change("release");
}

describe("DEC-CATALOGO-274: recebimento, Caixa e atendimento independentes", () => {
  it.each([false, true])("DEC602 confere por saída e libera após a última pendência, divergência=%s", async (difference) => {
    const f = await fixture();
    const cashier = await f.operator("Caixa 602", "caixa", 602);
    const cash = { credential: cashier.scope.credential, unit: "matriz" };
    const pixOrder = await f.order({ numero: "000002", totalLiquido: 35, totalBruto: 35 });
    const cashOrder = await f.order({ numero: "000003", totalLiquido: 40, totalBruto: 40, formaPagamento: "cash" });
    const nextOrder = await f.order({ numero: "000004" });
    await f.assign();
    const terminal = await issueAndAcceptTerminal(f);
    await dispatchChange(f.t, {
      ...f.courier.scope, order: f.ref, action: "depart", expectedVersion: 1, operationId: nonce(++operation),
    });
    await finance(f, "receive", {
      mode: "caixa", payment: { method: "credit", equipmentId: terminal.id, equipmentVersion: terminal.version },
    }, cashier);
    await f.t.run(async (ctx) => {
      const dispatch = (await ctx.db.query("orderDispatches").first())!;
      const fact = { ...dispatch.departed!, at: dispatch.departed!.at + 1 };
      const { _id, _creationTime, ...shared } = dispatch;
      for (const [order, method, amountCents] of [[pixOrder, "pix", 3500], [cashOrder, "cash", 4000]] as const) {
        const orderKey = "pdv:" + order.pedidoId;
        await ctx.db.insert("orderDispatches", { ...shared, order, orderKey, state: "delivered", delivered: fact });
        await ctx.db.insert("orderFinancialRecords", {
          unit: "matriz", order, orderKey, version: 1, state: "pending", updatedAt: fact.at,
          receipt: { method, amountCents, fact, tenderCents: null, changeCents: null, terminal: null, reference: null, courierId: f.courier.id },
          presented: { cashCents: method === "cash" ? 5000 : 0, fact },
          ...(method === "cash" ? { fund: { amountCents: 1000, courierId: f.courier.id, fact } } : {}),
        });
      }
    });
    await dispatchChange(f.t, {
      ...f.courier.scope, order: f.ref, action: "deliver", expectedVersion: 2, operationId: nonce(++operation),
    });
    await dispatchChange(f.t, {
      ...f.attendant.scope, order: nextOrder, action: "assign", courierId: f.courier.id,
      expectedVersion: 0, operationId: nonce(++operation),
    });
    const read = async () => (await f.t.query(api.operations.finance.settlementOutingReview, { ...cash, order: f.ref }))!;
    const depart = {
      ...f.courier.scope, order: nextOrder, action: "depart" as const, expectedVersion: 1,
      operationId: nonce(++operation),
    };
    await expect(f.t.mutation(api.operations.dispatch.change, depart)).rejects.toThrow("dispatch_settlement_pending");
    const beforeKeep = await read();
    expect(beforeKeep.equipmentPending).toBe(true);
    expect(beforeKeep.orders.find((row) => row.number === "#1234")?.problem).toMatch(/maquineta/);
    const kept = await f.t.mutation(api.operations.terminals.change, {
      credential: f.courier.scope.credential, unit: "matriz", action: "keep_for_outing",
      settlementOrder: f.ref, terminalId: terminal.id, expectedVersion: terminal.version,
      operationId: nonce(++operation),
    });
    const review = await read();
    const check = {
      ...cash, order: f.ref, snapshot: review.snapshot, cashCounted: difference ? 4500 : 5000,
      operationId: nonce(++operation),
    };
    await expect(f.t.mutation(api.operations.finance.checkSettlementOuting, {
      ...check, credential: f.courier.scope.credential,
    })).rejects.toThrow("client_forbidden");
    await expect(f.t.mutation(api.operations.finance.checkSettlementOuting, {
      ...check, snapshot: beforeKeep.snapshot,
    })).rejects.toThrow("finance_conflict");
    const result = await f.t.mutation(api.operations.finance.checkSettlementOuting, check);
    expect(result.confirmed).toBe(difference ? 2 : 3);
    expect(await f.t.mutation(api.operations.finance.checkSettlementOuting, check)).toEqual(result);
    if (difference) {
      const partial = await read();
      expect(partial.released).toBe(false);
      expect(partial.orders.find((row) => row.number === "#000003")).toMatchObject({
        completed: false, differenceCents: -500, cashCents: 5000,
      });
      await expect(f.t.mutation(api.operations.dispatch.change, depart)).rejects.toThrow("dispatch_settlement_pending");
      const correction = {
        ...check, snapshot: partial.snapshot, reviewOrder: cashOrder, cashCounted: 5000,
        operationId: nonce(++operation), note: "Entregador trouxe os R$ 5 restantes",
      };
      await expect(f.t.mutation(api.operations.finance.checkSettlementOuting, {
        ...correction, cashCounted: 4500,
      })).rejects.toThrow("finance_invalid_state");
      await expect(f.t.mutation(api.operations.finance.checkSettlementOuting, correction)).resolves.toEqual({ confirmed: 1 });
    }
    expect((await read()).released).toBe(true);
    expect((await f.t.query(api.operations.finance.queue, {
      ...f.courier.scope, view: "finalized", paginationOpts: page,
    })).page.map((row) => row.order)).toEqual(expect.arrayContaining([f.ref, pixOrder, cashOrder]));
    expect(await f.t.run((ctx) => ctx.db.get(terminal.id))).toMatchObject({ holderId: f.courier.id, version: kept.version });
    expect(await f.t.run((ctx) => ctx.db.query("orderFinancialSales").collect())).toHaveLength(3);
    await expect(dispatchChange(f.t, depart)).resolves.toMatchObject({ state: "en_route" });
  });

  it("DEC601 conclui no Caixa o pedido pago no crédito e mantém a Sipag com o entregador", async () => {
    const f = await fixture();
    const cashier = await f.operator("Caixa 601", "caixa", 601);
    const cashScope = { ...cashier.scope, mode: "caixa" as const };
    await f.assign();
    const terminal = await issueAndAcceptTerminal(f);
    await dispatchChange(f.t, {
      ...f.courier.scope, order: f.ref, action: "depart", expectedVersion: 1,
      operationId: nonce(++operation),
    });
    await finance(f, "receive", {
      mode: "caixa",
      payment: { method: "credit", equipmentId: terminal.id, equipmentVersion: terminal.version },
    }, cashier);
    const settlementDetail = () =>
      f.t.query(api.operations.finance.detail, { ...cashScope, order: f.ref });
    const check = () => finance(f, "check", { mode: "caixa", cashCents: 0 }, cashier);
    const deliveredSale = await f.t.mutation(api.operations.dispatch.change, {
      ...f.courier.scope, order: f.ref, action: "deliver", expectedVersion: 2,
      operationId: nonce(++operation),
    });
    expect((await settlementDetail()).settlementBlocker).toBe("finance_settlement_return_pending");
    await expect(check()).rejects.toThrow("finance_settlement_return_pending");
    await f.t.mutation(api.operations.dispatch.change, {
      ...f.courier.scope, order: f.ref, action: "return_store", expectedVersion: deliveredSale.version,
      operationId: nonce(++operation),
    });
    expect((await settlementDetail()).settlementBlocker).toBe("finance_settlement_equipment_decision");
    await expect(check()).rejects.toThrow("finance_settlement_equipment_decision");

    await f.t.run(ctx => ctx.db.patch(terminal.id, { holderId: undefined }));
    expect((await settlementDetail()).settlementBlocker).toBe("finance_settlement_equipment_unavailable");
    await expect(check()).rejects.toThrow("finance_settlement_equipment_unavailable");
    await f.t.run(ctx => ctx.db.patch(terminal.id, { holderId: f.courier.id }));

    const changeEquipment = (action: "request_return" | "undo_return_request" | "keep_for_outing", expectedVersion: number) =>
      f.t.mutation(api.operations.terminals.change, {
        credential: f.courier.scope.credential, unit: "matriz", action,
        settlementOrder: f.ref, terminalId: terminal.id, expectedVersion,
        operationId: nonce(++operation),
      });
    const requested = await changeEquipment("request_return", terminal.version);
    expect((await settlementDetail()).settlementBlocker).toBe("finance_settlement_equipment_pending");
    await expect(check()).rejects.toThrow("finance_settlement_equipment_pending");
    const undone = await changeEquipment("undo_return_request", requested.version);
    const kept = await changeEquipment("keep_for_outing", undone.version);
    const list = async (view: "settlement" | "finalized") =>
      (await f.t.query(api.operations.finance.queue, {
        ...f.courier.scope, view, paginationOpts: page,
      })).page.map((row) => row.order);
    const outingOrders = async () =>
      (await f.t.query(api.operations.finance.settlementOutings, {
        credential: cashScope.credential, unit: cashScope.unit, paginationOpts: page,
      })).page.flatMap((group) => group.orders);

    expect(await list("settlement")).toContainEqual(f.ref);
    expect(await list("finalized")).not.toContainEqual(f.ref);
    expect(await outingOrders()).toContainEqual(expect.objectContaining({
      order: f.ref, completed: false, cashToCheck: 0,
    }));

    expect((await settlementDetail()).settlementBlocker).toBeNull();
    await check();

    expect(await list("settlement")).not.toContainEqual(f.ref);
    expect(await list("finalized")).toContainEqual(f.ref);
    expect(await outingOrders()).toContainEqual(expect.objectContaining({ order: f.ref, completed: true }));
    const detail = await f.t.query(api.operations.finance.detail, { ...cashScope, order: f.ref });
    expect(detail).toMatchObject({
      completion: { completed: true },
      record: { checked: { differenceCents: 0, fact: { actor: { operatorId: cashier.id } } } },
    });
    expect(detail.record?.presented).toBeUndefined();
    const equipment = await f.t.run(ctx => ctx.db.get(terminal.id));
    expect(equipment).toMatchObject({ holderId: f.courier.id, version: kept.version });
    expect(equipment?.custody?.returnRequested).toBeUndefined();
  });

  it("DEC601 corrige um recebimento fechado e registra estorno efetivado com autoria, motivo e versão", async () => {
    const f = await fixture();
    const cashier = await f.operator("Caixa 601", "caixa", 601);
    const scope = { ...cashier.scope, mode: "caixa" as const };
    await finance(f, "receive", { mode: "caixa", payment: { method: "credit", terminal: "Sipag" } }, f.manager);
    await f.assign();
    await dispatchChange(f.t, {
      ...f.courier.scope, order: f.ref, action: "depart", expectedVersion: 1, operationId: nonce(++operation),
    });
    await f.t.mutation(api.operations.dispatch.change, {
      ...f.courier.scope, order: f.ref, action: "deliver", expectedVersion: 2, operationId: nonce(++operation),
    });
    await f.t.mutation(api.operations.dispatch.change, {
      ...f.courier.scope, order: f.ref, action: "return_store", expectedVersion: 3, operationId: nonce(++operation),
    });
    const details = () => f.t.query(api.operations.finance.detail, { ...scope, order: f.ref });
    const original = await details();
    expect(original.completion.completed).toBe(true);
    const args = {
      ...scope, order: f.ref, action: "correct_delivery_receipt" as const, receiptIndex: 0,
      expectedVersion: original.record!.version, operationId: nonce(++operation),
      payment: { method: "debit" as const, amountCents: 3000 }, note: "Comprovante emitido no débito",
    };
    await expect(f.t.mutation(api.operations.finance.change, {
      ...args, ...f.courier.scope,
    })).rejects.toThrow("client_forbidden");
    const corrected = await f.t.mutation(api.operations.finance.change, args);
    expect(await f.t.mutation(api.operations.finance.change, args)).toEqual(corrected);
    expect(await details()).toMatchObject({
      balanceCents: 0, completion: { completed: false },
      record: { saleId: original.record!.saleId, receipt: { method: "debit" }, paymentReview: { kind: "receipt" } },
    });
    await f.t.mutation(api.operations.finance.change, {
      ...scope, order: f.ref, action: "check", cashCents: 0,
      expectedVersion: corrected.version, operationId: nonce(++operation),
    });
    const checked = await details();
    expect(checked.completion.completed).toBe(true);
    expect(checked.record?.paymentReview).toBeUndefined();
    const refund = {
      ...scope, order: f.ref, action: "record_delivery_refund" as const, receiptIndex: 0,
      expectedVersion: checked.record!.version, operationId: nonce(++operation),
      payment: { method: "debit" as const, amountCents: 900, reference: "NSU-601" },
      note: "Estorno confirmado pelo comprovante",
    };
    await expect(f.t.mutation(api.operations.finance.change, refund))
      .rejects.toThrow("finance_refund_confirmation_required");
    const result = await f.t.mutation(api.operations.finance.change, {
      ...refund, payment: { ...refund.payment, confirmedExternalRefund: true },
    });
    expect(await details()).toMatchObject({
      balanceCents: 900, completion: { completed: false },
      record: { saleId: original.record!.saleId, paymentReview: { kind: "refund" },
        refunds: [{ amountCents: 900, reference: "NSU-601" }] },
    });
    await expect(f.t.mutation(api.operations.finance.change, {
      ...refund, operationId: nonce(++operation), expectedVersion: result.version,
      payment: { ...refund.payment, confirmedExternalRefund: true },
    })).rejects.toThrow("finance_invalid_state");
    const events = await f.t.query(api.operations.finance.events, { ...scope, order: f.ref, paginationOpts: page });
    expect(events.page).toEqual(expect.arrayContaining([
      expect.objectContaining({ action: "correct_delivery_receipt", note: args.note,
        actor: expect.objectContaining({ operatorId: cashier.id }) }),
      expect.objectContaining({ action: "record_delivery_refund", note: refund.note,
        actor: expect.objectContaining({ operatorId: cashier.id }) }),
    ]));
    expect(await f.t.run(ctx => ctx.db.query("orderFinancialSales").collect())).toHaveLength(1);
  });
  it("DEC-276: aparelho físico é exigido após cadastro, com vínculo e versão validados", async () => {
    const f = await fixture();
    await f.assign();
    const device = await f.t.mutation(api.operations.terminals.change, {
      credential: f.manager.scope.credential,
      unit: f.manager.scope.unit,
      action: "save",
      identity: {
        name: "Cielo A",
        brand: "Cielo",
        terminalNumber: "TEST-ONLY",
        active: true,
      },
      expectedVersion: 0,
      operationId: nonce(++operation),
    });
    await expect(
      finance(f, "receive", {
        payment: { method: "credit", terminal: "Cielo" },
      }),
    ).rejects.toThrow("terminal_payment_required");
    await expect(
      finance(f, "receive", {
        payment: {
          method: "credit",
          equipmentId: device.id,
          equipmentVersion: 1,
        },
      }),
    ).rejects.toThrow("terminal_payment_unavailable");
    await f.t.mutation(api.operations.terminals.change, {
      credential: f.manager.scope.credential,
      unit: f.manager.scope.unit,
      terminalId: device.id,
      action: "issue",
      courierId: f.courier.id,
      expectedVersion: 1,
      operationId: nonce(++operation),
    });
    await expect(
      finance(f, "receive", {
        payment: {
          method: "credit",
          equipmentId: device.id,
          equipmentVersion: 1,
        },
      }),
    ).rejects.toThrow("terminal_payment_unavailable");
    const accepted = await f.t.mutation(api.operations.terminals.change, {
      credential: f.courier.scope.credential, unit: "matriz", terminalId: device.id,
      action: "accept", expectedVersion: 2, operationId: nonce(++operation),
    });
    await finance(f, "receive", {
      payment: {
        method: "credit",
        equipmentId: device.id,
        equipmentVersion: accepted.version,
        reference: "AUTH-TEST",
      },
    });
    const receipt = (
      await f.t.query(api.operations.finance.detail, {
        ...f.courier.scope,
        order: f.ref,
      })
    ).record!.receipt!;
    expect(receipt.equipment).toMatchObject({
      name: "Cielo A",
      brand: "Cielo",
      terminalNumber: "TEST-ONLY",
      holderId: f.courier.id,
      version: accepted.version,
    });
    const requested = await f.t.mutation(api.operations.terminals.change, {
      credential: f.courier.scope.credential, unit: "matriz", terminalId: device.id,
      action: "request_return", expectedVersion: accepted.version, operationId: nonce(++operation),
    });
    const returned = await f.t.mutation(api.operations.terminals.change, {
      credential: f.manager.scope.credential, unit: "matriz", terminalId: device.id,
      action: "return", expectedVersion: requested.version, operationId: nonce(++operation),
    });
    await f.t.mutation(api.operations.terminals.change, {
      credential: f.manager.scope.credential,
      unit: f.manager.scope.unit,
      terminalId: device.id,
      action: "save",
      identity: {
        name: "Cielo B",
        brand: "Cielo",
        terminalNumber: "NEW-TEST",
        active: true,
      },
      note: "Identificação alterada",
      expectedVersion: returned.version,
      operationId: nonce(++operation),
    });
    expect(
      (
        await f.t.query(api.operations.finance.detail, {
          ...f.courier.scope,
          order: f.ref,
        })
      ).record!.receipt,
    ).toEqual(receipt);
    await f.t.run(async (ctx) => {
      expect(await ctx.db.query("orderFinancialSales").collect()).toHaveLength(
        0,
      );
      expect(await ctx.db.query("vendas").collect()).toHaveLength(0);
    });
  });
  it("DEC-276: Caixa usa aparelho disponível; Pix na conta e dinheiro preservam fluxo sem equipamento", async () => {
    const f = await fixture();
    const device = await f.t.mutation(api.operations.terminals.change, {
      credential: f.manager.scope.credential,
      unit: f.manager.scope.unit,
      action: "save",
      identity: {
        name: "Sipag A",
        brand: "Sipag",
        terminalNumber: "CASH-TEST",
        active: true,
      },
      expectedVersion: 0,
      operationId: nonce(++operation),
    });
    const cardOrder = await f.order({ modalidadeAtendimento: "balcao" });
    await f.t.mutation(api.operations.finance.change, {
      ...f.manager.scope,
      mode: "caixa",
      order: cardOrder,
      action: "receive",
      payment: { method: "debit", equipmentId: device.id, equipmentVersion: 1 },
      expectedVersion: 0,
      operationId: nonce(++operation),
    });
    expect(
      (
        await f.t.query(api.operations.finance.detail, {
          ...f.manager.scope,
          mode: "caixa",
          order: cardOrder,
        })
      ).record!.receipt!.equipment!.holderId,
    ).toBeUndefined();
    const pix = await f.order({ modalidadeAtendimento: "balcao" });
    await f.t.mutation(api.operations.finance.change, {
      ...f.manager.scope,
      mode: "caixa",
      order: pix,
      action: "receive",
      payment: { method: "pix" },
      expectedVersion: 0,
      operationId: nonce(++operation),
    });
    expect(
      (
        await f.t.query(api.operations.finance.detail, {
          ...f.manager.scope,
          mode: "caixa",
          order: pix,
        })
      ).record!.receipt!.equipment,
    ).toBeUndefined();
    await f.t.mutation(api.operations.terminals.change, {
      credential: f.manager.scope.credential,
      unit: f.manager.scope.unit,
      terminalId: device.id,
      action: "report_issue",
      note: "Falha de conexão",
      expectedVersion: 1,
      operationId: nonce(++operation),
    });
    await expect(
      finance(
        f,
        "receive",
        {
          payment: {
            method: "credit",
            equipmentId: device.id,
            equipmentVersion: 2,
          },
          expectedVersion: 0,
        },
        f.manager,
      ),
    ).rejects.toThrow("terminal_payment_unavailable");
    await expect(
      finance(
        f,
        "receive",
        {
          payment: {
            method: "cash",
            tenderCents: 3000,
            changeCents: 0,
            equipmentId: device.id,
            equipmentVersion: 2,
          },
          expectedVersion: 0,
        },
        f.manager,
      ),
    ).rejects.toThrow("finance_invalid");
  });
  it("dinheiro e troco por pedido; Caixa registra apenas o valor da venda e cestinha posterior finaliza", async () => {
    const f = await fixture();
    await f.assign();
    await finance(f, "fund", { mode: "caixa", cashCents: 2000 }, f.manager);
    await finance(f, "receive", {
      payment: { method: "cash", tenderCents: 5000, changeCents: 2000 },
    });
    const received = await f.t.query(api.operations.finance.detail, {
      ...f.courier.scope,
      order: f.ref,
    });
    expect(received.expectedCashCents).toBe(5000);
    expect(received.record?.receipt?.amountCents).toBe(3000);
    expect(received.record?.saleId).toBeUndefined();

    await dispatchChange(f.t, {
      ...f.courier.scope,
      order: f.ref,
      action: "depart",
      expectedVersion: 1,
      operationId: nonce(++operation),
    });
    await dispatchChange(f.t, {
      ...f.courier.scope,
      order: f.ref,
      action: "deliver",
      expectedVersion: 2,
      operationId: nonce(++operation),
    });
    await finance(f, "present", { cashCents: 5000 });
    await finance(f, "check", { mode: "caixa", cashCents: 5000 }, f.manager);
    const paid = await f.t.query(api.operations.finance.detail, {
      ...f.manager.scope,
      order: f.ref,
    });
    expect(paid.record?.state).toBe("finalized");
    expect(paid.record?.saleId).toBeTruthy();
    expect(paid.basketPending).toBe(false);
    await f.t.run(async (ctx) => {
      const sales = await ctx.db.query("vendas").collect();
      expect(sales).toHaveLength(1);
      expect(sales[0].totalLiquido).toBe(30);
    });

    const finished = await f.t.query(api.operations.finance.detail, {
      ...f.courier.scope,
      order: f.ref,
    });
    expect(finished.record?.state).toBe("finalized");
    expect(finished.record?.finalized?.actor.name).toBe("Manager");
    await f.t.run(async (ctx) => {
      expect(await ctx.db.query("vendas").collect()).toHaveLength(1);
      expect(await ctx.db.query("orderFinancialSales").collect()).toHaveLength(
        1,
      );
    });
  });
  it("divergência permanece auditável e não volta o cliente a pagar; revisão correta fecha uma única venda", async () => {
    const f = await fixture();
    await delivered(f);
    await finance(f, "receive", {
      payment: { method: "cash", tenderCents: 3000, changeCents: 0 },
    });
    await finance(f, "present", { cashCents: 2500 });
    await expect(
      finance(f, "check", { mode: "caixa", cashCents: 2500 }, f.manager),
    ).rejects.toThrow("finance_note_required");
    await finance(
      f,
      "check",
      { mode: "caixa", cashCents: 2500, note: "Dinheiro em apuração" },
      f.manager,
    );
    let row = await f.t.query(api.operations.finance.detail, {
      ...f.manager.scope,
      order: f.ref,
    });
    expect(row.record?.checked?.differenceCents).toBe(-500);
    expect(row.record?.receipt?.amountCents).toBe(3000);
    expect(row.record?.saleId).toBeUndefined();
    await expect(
      finance(f, "check", { mode: "caixa", cashCents: 3000 }, f.manager),
    ).rejects.toThrow("finance_note_required");
    await finance(
      f,
      "check",
      {
        mode: "caixa",
        cashCents: 3000,
        note: "Recontagem localizou a diferença",
      },
      f.manager,
    );
    row = await f.t.query(api.operations.finance.detail, {
      ...f.manager.scope,
      order: f.ref,
    });
    expect(row.record?.state).toBe("finalized");
    const history = await f.t.query(api.operations.finance.events, {
      ...f.manager.scope,
      order: f.ref,
      paginationOpts: page,
    });
    expect(history.page.filter((e) => e.action === "check")).toHaveLength(2);
  });
  it.each(["pix", "credit", "debit"] as const)(
    "%s é recebimento manual e precisa de conferência sem representar dinheiro físico",
    async (method) => {
      const f = await fixture();
      const terminal = await delivered(f);
      await finance(f, "receive", {
        payment: {
          method,
          ...(method !== "pix"
            ? { equipmentId: terminal.id, equipmentVersion: terminal.version }
            : {}),
          reference: "REF-274",
        },
      });
      await expect(
        finance(f, "check", { mode: "caixa", cashCents: 0 }, f.manager),
      ).rejects.toThrow("finance_settlement_presentation_pending");
      await finance(f, "present", { cashCents: 0 });
      await finance(f, "check", { mode: "caixa", cashCents: 0 }, f.manager);
      const data = await f.t.query(api.operations.finance.detail, {
        ...f.manager.scope,
        order: f.ref,
      });
      expect(data.expectedCashCents).toBe(0);
      expect(data.record?.receipt?.method).toBe(method);
      expect(data.record?.state).toBe("finalized");
    },
  );
  it("reenvio durável retorna o resultado original; chave alterada e revisão concorrente são recusadas", async () => {
    const f = await fixture();
    await f.assign();
    const args = {
      ...f.courier.scope,
      order: f.ref,
      action: "receive" as const,
      expectedVersion: 0,
      operationId: nonce(++operation),
      payment: { method: "pix" as const },
    };
    const one = await f.t.mutation(api.operations.finance.change, args);
    expect(await f.t.mutation(api.operations.finance.change, args)).toEqual(
      one,
    );
    await expect(
      f.t.mutation(api.operations.finance.change, {
        ...args,
        payment: { method: "credit", terminal: "Cielo" },
      }),
    ).rejects.toThrow("finance_operation_conflict");
    await expect(
      f.t.mutation(api.operations.finance.change, {
        ...args,
        operationId: nonce(++operation),
      }),
    ).rejects.toThrow("finance_conflict");
    await f.t.run(async (ctx) => {
      expect(await ctx.db.query("orderFinancialEvents").collect()).toHaveLength(
        1,
      );
    });
  });
  it("outro entregador, unidade, sessão expirada e autoaprovação são bloqueados", async () => {
    const f = await fixture();
    await delivered(f);
    await finance(f, "receive", { payment: { method: "pix" } });
    await expect(
      f.t.query(api.operations.finance.detail, {
        ...f.other.scope,
        order: f.ref,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      finance(f, "check", { mode: "caixa", cashCents: 0 }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      finance(f, "check", { cashCents: 0 }, f.attendant),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(api.operations.finance.detail, {
        ...f.manager.scope,
        unit: "filial-1",
        order: f.ref,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(api.operations.finance.detail, {
        ...f.manager.scope,
        credential: nonce(9999),
        order: f.ref,
      }),
    ).rejects.toThrow("client_unauthenticated");
  });
  it("parcial, troco sem origem e cartão sem maquineta não viram recebimentos", async () => {
    const f = await fixture();
    await f.assign();
    await expect(
      finance(f, "receive", {
        payment: { method: "cash", tenderCents: 2000, changeCents: 0 },
      }),
    ).rejects.toThrow("finance_invalid_payment");
    await expect(
      finance(f, "receive", {
        payment: { method: "cash", tenderCents: 5000, changeCents: 2000 },
      }),
    ).rejects.toThrow("finance_fund_required");
    await expect(
      finance(f, "receive", { payment: { method: "credit" } }),
    ).rejects.toThrow("finance_terminal_required");
    await f.t.run(async (ctx) => {
      expect(
        await ctx.db.query("orderFinancialRecords").collect(),
      ).toHaveLength(0);
    });
  });
  it("troco não pode mudar de responsável silenciosamente e recebimento corrigido preserva eventos", async () => {
    const f = await fixture();
    await f.assign();
    await finance(f, "fund", { mode: "caixa", cashCents: 1000 }, f.manager);
    await expect(f.assign(nonce(++operation), 1, f.other.id)).rejects.toThrow(
      "finance_fund_pending",
    );
    await finance(f, "receive", { payment: { method: "pix" } });
    await expect(
      finance(
        f,
        "correct_receipt",
        {
          payment: { method: "debit", terminal: "Sipag" },
          note: "Forma usada no local",
        },
        f.attendant,
      ),
    ).rejects.toThrow("client_forbidden");
    await finance(
      f,
      "correct_receipt",
      {
        mode: "caixa",
        payment: { method: "debit", terminal: "Sipag" },
        note: "Forma usada no local",
      },
      f.manager,
    );
    const corrected = await f.t.query(api.operations.finance.detail, {
      ...f.manager.scope,
      order: f.ref,
    });
    expect(corrected.record?.receipt?.courierId).toBe(f.courier.id);
    expect(corrected.settlementRequired).toBe(true);
    expect(corrected.expectedCashCents).toBe(1000);
    const rows = await f.t.query(api.operations.finance.events, {
      ...f.manager.scope,
      order: f.ref,
      paginationOpts: page,
    });
    expect(rows.page.map((e) => e.action)).toEqual([
      "correct_receipt",
      "receive",
      "fund",
    ]);
  });
  it("pagamento no Caixa pode preceder o serviço e ocorrência reabre atendimento sem apagar venda", async () => {
    const f = await fixture();
    const confirmations = () => f.t.run((ctx) => ctx.db.query("saleConfirmations").collect());
    await f.t.run((ctx) =>
      ctx.db.patch(f.ref.pedidoId, { modalidadeAtendimento: "balcao" }),
    );
    await finance(
      f,
      "receive",
      { mode: "caixa", payment: { method: "pix" } },
      f.manager,
    );
    expect(await confirmations()).toHaveLength(0);
    await finance(f, "check", { mode: "caixa", cashCents: 0 }, f.manager);
    let record = await f.t.query(api.operations.finance.detail, {
      ...f.manager.scope,
      order: f.ref,
    });
    expect(record.record?.state).toBe("settled");
    const confirmed = await confirmations();
    expect(confirmed).toHaveLength(1);
    expect(confirmed[0]).toMatchObject({ unit: f.manager.scope.unit, pedidoId: f.ref.pedidoId });
    await expect(f.t.mutation(api.caixa.vendas.fecharVenda, {
      ...f.manager.scope, pedidoId: f.ref.pedidoId, formaPagamento: "pix",
    })).rejects.toThrow();
    expect(await confirmations()).toEqual(confirmed);
    await finance(f, "serve", {}, f.attendant);
    record = await f.t.query(api.operations.finance.detail, {
      ...f.manager.scope,
      order: f.ref,
    });
    expect(record.record?.state).toBe("finalized");
    await finance(
      f,
      "report_issue",
      { note: "Cliente solicitou verificar cobrança" },
      f.attendant,
    );
    record = await f.t.query(api.operations.finance.detail, {
      ...f.manager.scope,
      order: f.ref,
    });
    expect(record.record?.state).toBe("settled");
    expect(record.record?.saleId).toBeTruthy();
    await finance(
      f,
      "resolve_issue",
      { note: "Conferência realizada com cliente" },
      f.manager,
    );
    record = await f.t.query(api.operations.finance.detail, {
      ...f.manager.scope,
      order: f.ref,
    });
    expect(record.record?.state).toBe("finalized");
  });
  it("dinheiro recebido diretamente exige conferir o valor líquido no Caixa sem acerto de entregador", async () => {
    const f = await fixture();
    await f.t.run((ctx) =>
      ctx.db.patch(f.ref.pedidoId, { modalidadeAtendimento: "balcao" }),
    );
    await finance(
      f,
      "receive",
      {
        mode: "caixa",
        payment: { method: "cash", tenderCents: 5000, changeCents: 2000 },
      },
      f.manager,
    );
    const detail = await f.t.query(api.operations.finance.detail, {
      ...f.manager.scope,
      order: f.ref,
    });
    expect(detail.expectedCashCents).toBe(3000);
    expect(detail.settlementRequired).toBe(false);
    await finance(
      f,
      "check",
      { mode: "caixa", cashCents: 0, note: "Dinheiro ainda não está no Caixa" },
      f.manager,
    );
    expect(
      await f.t.run((ctx) => ctx.db.query("orderFinancialSales").collect()),
    ).toHaveLength(0);
    await finance(
      f,
      "check",
      { mode: "caixa", cashCents: 3000, note: "Dinheiro recebido e conferido" },
      f.manager,
    );
    expect(
      await f.t.run((ctx) => ctx.db.query("orderFinancialSales").collect()),
    ).toHaveLength(1);
  });
  it("consultas não criam fatos e a fila própria não revela o trabalho de outro entregador", async () => {
    const f = await fixture();
    await delivered(f);
    const before = await f.t.run((ctx) =>
      ctx.db.query("orderFinancialRecords").collect(),
    );
    const own = await f.t.query(api.operations.finance.queue, {
      ...f.courier.scope,
      view: "settlement",
      paginationOpts: page,
    });
    const other = await f.t.query(api.operations.finance.queue, {
      ...f.other.scope,
      view: "settlement",
      paginationOpts: page,
    });
    expect(own.page).toHaveLength(1);
    expect(other.page).toHaveLength(0);
    // DEC529: o entregador designado tem acesso à cidade da rota.
    expect(own.page[0].cardSummary?.deliveryAddress).toMatchObject({
      cidade: "PRIVATE-CITY",
    });
    expect(JSON.stringify(own)).not.toMatch(
      /CPF-PRIVATE|credential|pinHash|PRIVATE-ZIP/,
    );
    expect(
      await f.t.run((ctx) => ctx.db.query("orderFinancialRecords").collect()),
    ).toEqual(before);
  });
});

describe("DEC-274: venda vinculada à solicitação real do Cardápio", () => {
  it("pagamento pode preceder saída; venda não cria pedido legado e conclusão exige entrega", async () => {
    const f = await fixture(),
      credential = nonce(40);
    await f.t.run(async (ctx) => {
      const categoryId = await ctx.db.insert("categories", {
        name: "Lanches",
        slug: "lanches",
        icon: "food",
        active: true,
        order: 1,
      });
      await ctx.db.insert("products", {
        categoryId,
        name: "Misto Quente",
        documentKey: "dispatch-misto",
        price: 9,
        basePrice: 9,
        priceStatus: "confirmado",
        active: true,
        featured: false,
      });
    });
    await f.t.mutation(api.catalog.customerContexts.open, {
      credential,
      initialData: {
        contact: { name: "Cliente fictício", phone: "69999990000" },
        addresses: [
          {
            id: "home",
            logradouro: "Rua fictícia",
            numero: "12",
            bairro: "Centro",
            complemento: "",
            referencia: "",
          },
        ],
        selectedAddressId: "home",
      },
    });
    const context = (await f.t.query(api.catalog.customerContexts.read, {
      credential,
    }))!;
    const items = [
      {
        itemKey: "misto",
        productKey: "dispatch-misto",
        quantity: 1,
        optionKey: null,
        legacySizeIndex: null,
        complements: [],
        upgradeKey: null,
        note: "",
        expectedUnitCents: 900,
        pizza: null,
      },
    ];
    const preview = (await f.t.query(api.catalog.bag.preview, {
      credential,
      items,
    }))!;
    const bag = await f.t.mutation(api.catalog.bag.quote, {
      credential,
      requestId: nonce(41),
      expectedContextVersion: context.version,
      items,
      confirm: true,
      expectedConditionsHash: preview.conditionsHash,
    });
    const destination = (await f.t.query(api.catalog.delivery.preview, {
      credential,
      fulfillment: "delivery",
      addressId: "home",
    }))!;
    const delivery = await f.t.mutation(api.catalog.delivery.quote, {
      credential,
      requestId: nonce(42),
      expectedContextVersion: context.version,
      fulfillment: "delivery",
      addressId: "home",
      confirm: true,
      expectedRatesVersion: destination.ratesVersion,
      expectedAmountCents: destination.amountCents,
    });
    const submitted = await f.t.mutation(api.catalog.requests.submit, {
      credential,
      operationId: nonce(43),
      expectedContextVersion: context.version,
      bagQuoteId: bag.quoteId,
      deliveryQuoteId: delivery.quoteId,
      expectedTotalCents: bag.subtotalCents! + delivery.amountCents,
      payment: { method: "cash", cashChange: "exact", cashTenderCents: null },
    });
    const order = { kind: "catalog" as const, requestId: submitted.requestId };
    const accepted = await f.t.mutation(api.catalog.attendanceOrders.accept, {
      ...f.attendant.scope,
      mode: "atendimento",
      unit: "matriz",
      requestId: submitted.requestId,
      expectedVersion: 1,
    });
    await f.t.run((ctx) =>
      ctx.db.patch(accepted.orderId, {
        preparationReadyAt: Date.now(),
        workItems: [{ itemKey: "misto", state: "complete", version: 1 }],
      }),
    );
    const original = await f.t.run((ctx) => ctx.db.get(submitted.requestId));

    const change = async (
      action: "receive" | "check",
      mode: "atendimento" | "caixa",
    ) => {
      const current = await f.t.query(api.operations.finance.detail, {
        ...f.manager.scope,
        order,
      });
      return f.t.mutation(api.operations.finance.change, {
        ...f.manager.scope,
        order,
        mode,
        action,
        expectedVersion: current.record?.version ?? 0,
        operationId: nonce(++operation),
        ...(action === "receive"
          ? {
              payment: {
                method: "pix" as const,
                reference: "CONFIRMACAO-MANUAL",
              },
            }
          : { cashCents: 0 }),
      });
    };
    await change("receive", "atendimento");
    await change("check", "caixa");
    let financial = await f.t.query(api.operations.finance.detail, {
      ...f.manager.scope,
      order,
    });
    expect(financial.record?.state).toBe("settled");
    expect(financial.record?.receipt?.amountCents).toBe(submitted.totalCents);
    expect(await f.t.run((ctx) => ctx.db.get(submitted.requestId))).toEqual(
      original,
    );
    await f.t.run(async (ctx) => {
      expect(await ctx.db.query("vendas").collect()).toHaveLength(0);
      expect(await ctx.db.query("orderFinancialSales").collect()).toHaveLength(
        1,
      );
    });
    await releaseConference(f, order);
    await dispatchChange(f.t, {
      ...f.manager.scope,
      order,
      action: "assign",
      courierId: f.courier.id,
      expectedVersion: 0,
      operationId: nonce(++operation),
    });
    await dispatchChange(f.t, {
      ...f.courier.scope,
      order,
      action: "depart",
      expectedVersion: 1,
      operationId: nonce(++operation),
    });
    await dispatchChange(f.t, {
      ...f.courier.scope,
      order,
      action: "deliver",
      expectedVersion: 2,
      operationId: nonce(++operation),
    });
    financial = await f.t.query(api.operations.finance.detail, {
      ...f.manager.scope,
      order,
    });
    expect(financial.record?.state).toBe("finalized");
    let dashboard = await f.t.query(api.catalog.tracking.operatorDashboard, {
      credential: f.manager.scope.credential,
      unit: "matriz",
      mode: "atendimento",
    });
    expect(dashboard).toMatchObject({ ready: 0, delivery: 1, completed: 1 });
    const pendingDelivery = await f.t.query(
      api.catalog.tracking.operatorOverview,
      {
        credential: f.manager.scope.credential,
        unit: "matriz",
        mode: "atendimento",
        view: "delivery",
        paginationOpts: page,
      },
    );
    expect(pendingDelivery.page.map((row) => row.requestId)).not.toContain(
      submitted.requestId,
    );

    financial = await f.t.query(api.operations.finance.detail, {
      ...f.manager.scope,
      order,
    });
    expect(financial.record?.state).toBe("finalized");
    dashboard = await f.t.query(api.catalog.tracking.operatorDashboard, {
      credential: f.manager.scope.credential,
      unit: "matriz",
      mode: "atendimento",
    });
    expect(dashboard).toMatchObject({ ready: 0, delivery: 1, completed: 1 });
    const counts = await f.t.query(
      api.operations.finance.counts,
      f.manager.scope,
    );
    expect(counts).toMatchObject({ finalized: 1, delivered: 0, settlement: 0 });
    const history = await f.t.query(api.operations.finance.queue, {
      ...f.manager.scope,
      view: "finalized",
      paginationOpts: page,
    });
    expect(history.page.map((row) => row.order)).toEqual([order]);
  });
});

describe("DEC-278 filtros das filas financeiras do Delivery", () => {
  it("lista e conta Finalizados por data original/entregador, preservando a consulta geral do Caixa", async () => {
    const f = await fixture();
    await f.t.run((ctx) =>
      ctx.db.patch(f.ref.pedidoId, { dataAbertura: "2026-10-06T23:00:00Z" }),
    );
    await delivered(f);
    await finance(f, "receive", { payment: { method: "pix" } });
    await finance(f, "present", { cashCents: 0 });
    await finance(f, "check", { mode: "caixa", cashCents: 0 }, f.manager);
    const counterOrder = await f.order({
      numero: "counter",
      modalidadeAtendimento: "retirada",
      dataAbertura: "2026-10-06T23:00:00Z",
    });
    await f.t.run(async (ctx) => {
      const original = await ctx.db.query("orderFinancialRecords").first();
      const fields = Object.fromEntries(
        Object.entries(original!).filter(
          ([key]) => !["_id", "_creationTime"].includes(key),
        ),
      ) as Omit<Doc<"orderFinancialRecords">, "_id" | "_creationTime">;
      await ctx.db.insert("orderFinancialRecords", {
        ...fields,
        order: counterOrder,
        served: fields.checked!.fact,
        orderKey: `pdv:${counterOrder.pedidoId}`,
      });
    });
    const filters = {
      from: "2026-10-06",
      through: "2026-10-06",
      courierId: f.courier.id,
    };
    const read = {
      ...f.manager.scope,
      mode: "caixa" as const,
      view: "finalized" as const,
      paginationOpts: page,
    };
    expect(
      (await f.t.query(api.operations.finance.queue, read)).page,
    ).toHaveLength(2);
    const selected = await f.t.query(api.operations.finance.queue, {
      ...read,
      filters,
    });
    expect(selected.page.map((row) => row.order)).toEqual([f.ref]);
    expect(
      (
        await f.t.query(api.operations.finance.counts, {
          ...f.manager.scope,
          filters,
        })
      ).finalized,
    ).toBe(1);
    expect(
      (
        await f.t.query(api.operations.finance.queue, { ...read, filters: {} })
      ).page.map((row) => row.order),
    ).toEqual([f.ref]);
    expect(
      (
        await f.t.query(api.operations.finance.queue, {
          ...read,
          filters: { ...filters, from: "2026-10-07", through: "2026-10-07" },
        })
      ).page,
    ).toEqual([]);
    await expect(
      f.t.query(api.operations.finance.queue, {
        ...f.other.scope,
        view: "finalized",
        filters,
        paginationOpts: page,
      }),
    ).rejects.toThrow("client_forbidden");
    expect(
      await f.t.run((ctx) => ctx.db.query("orderFinancialSales").collect()),
    ).toHaveLength(1);
  });
  it("Prestar contas e seus contadores usam os mesmos filtros sem reconhecer recebimento automaticamente", async () => {
    const f = await fixture();
    await f.t.run((ctx) =>
      ctx.db.patch(f.ref.pedidoId, { dataAbertura: "2026-10-06T04:00:00Z" }),
    );
    await delivered(f);
    const read = {
      ...f.manager.scope,
      view: "settlement" as const,
      paginationOpts: page,
    };
    const filters = {
      from: "2026-10-06",
      through: "2026-10-06",
      courierId: f.courier.id,
    };
    expect(
      (
        await f.t.query(api.operations.finance.queue, { ...read, filters })
      ).page.map((row) => row.order),
    ).toEqual([f.ref]);
    expect(
      (
        await f.t.query(api.operations.finance.counts, {
          ...f.manager.scope,
          filters,
        })
      ).settlement,
    ).toBe(1);
    expect(
      (
        await f.t.query(api.operations.finance.queue, {
          ...read,
          filters: { courierId: f.other.id },
        })
      ).page,
    ).toEqual([]);
    expect(
      (
        await f.t.query(api.operations.finance.counts, {
          ...f.manager.scope,
          filters: { courierId: f.other.id },
        })
      ).settlement,
    ).toBe(0);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderFinancialRecords").collect()),
    ).toEqual([]);
  });
});

describe("DEC-280: cancelamento em rota e custódia do dinheiro", () => {
  it("devolução do Caixa não apaga dinheiro do entregador e exige retorno real", async () => {
    const f = await fixture();
    await f.t.run(async (ctx) => {
      const categoryId = await ctx.db.insert("categories", {
        name: "Lanches",
        slug: "lanches",
        icon: "food",
        active: true,
        order: 1,
      });
      const produtoId = await ctx.db.insert("products", {
        name: "Lanche fictício",
        categoryId,
        price: 30,
        active: true,
        featured: false,
      });
      await ctx.db.insert("itensPedido", {
        unit: "matriz",
        pedidoId: f.ref.pedidoId,
        produtoId,
        nomeProdutoSnapshot: "Lanche fictício",
        categoriaProdutoSnapshot: "Lanches",
        precoProdutoSnapshot: 30,
        quantidade: 1,
        subtotal: 30,
        statusProducao: "pronto",
        statusEntidade: "ativo",
        dataAdicionado: new Date().toISOString(),
      });
    });
    await f.assign();
    await finance(f, "fund", { mode: "caixa", cashCents: 2000 }, f.manager);
    await issueAndAcceptTerminal(f);
    await dispatchChange(f.t, {
      ...f.courier.scope,
      order: f.ref,
      action: "depart",
      expectedVersion: 1,
      operationId: nonce(++operation),
    });
    await finance(f, "receive", {
      payment: { method: "cash", tenderCents: 5000, changeCents: 2000 },
    });
    const scope = { ...f.courier.scope, unit: "matriz" as const };
    const before = await f.t.query(api.operations.changes.detail, {
      ...scope,
      order: f.ref,
    });
    await expect(
      f.t.query(api.operations.changes.detail, {
        ...f.other.scope,
        unit: "matriz",
        order: f.ref,
      }),
    ).rejects.toThrow("client_forbidden");
    const request = await f.t.mutation(api.operations.changes.request, {
      ...scope,
      order: f.ref,
      expectedFingerprint: before.fingerprint,
      input: {
        lines: before.items.map((i) => ({
          key: i.key,
          quantity: 0,
          unitCents: i.unitCents,
          note: i.note,
        })),
        additions: [],
        additionPrices: [],
      },
      reason: "Cliente cancelou na entrega",
      operationId: nonce(++operation),
    });
    await f.t.mutation(api.operations.changes.decide, {
      ...f.manager.scope,
      unit: "matriz",
      id: request.id,
      expectedVersion: 1,
      approve: true,
      note: "Cancelamento autorizado",
      operationId: nonce(++operation),
    });
    const act = async (
      action: "refund" | "check",
      extra: Record<string, unknown>,
    ) => {
      const data = await f.t.query(api.operations.finance.detail, {
        ...f.manager.scope,
        mode: "caixa",
        order: f.ref,
      });
      return f.t.mutation(api.operations.finance.change, {
        ...f.manager.scope,
        mode: "caixa",
        order: f.ref,
        action,
        expectedVersion: data.record!.version,
        operationId: nonce(++operation),
        ...extra,
      });
    };
    await act("refund", {
      payment: { method: "pix", reference: "DEVOLUCAO-FICTICIA" },
      note: "Pix devolvido ao cliente",
    });
    const refund = await f.t.query(api.operations.finance.detail, {
      ...f.courier.scope,
      order: f.ref,
    });
    expect(refund.balanceCents).toBe(0);
    expect(refund.expectedCashCents).toBe(5000);
    await finance(f, "present", { cashCents: 5000 });
    await act("check", { cashCents: 5000 });
    let current = await f.t.query(api.operations.finance.detail, {
      ...f.manager.scope,
      mode: "caixa",
      order: f.ref,
    });
    expect(current.record?.state).toBe("settled");
    expect(current.record?.finalized).toBeUndefined();
    expect(
      await f.t.run((ctx) => ctx.db.query("vendas").collect()),
    ).toHaveLength(0);
    await dispatchChange(f.t, {
      ...f.courier.scope,
      order: f.ref,
      action: "return_cancelled",
      expectedVersion: 2,
      operationId: nonce(++operation),
    });
    current = await f.t.query(api.operations.finance.detail, {
      ...f.manager.scope,
      mode: "caixa",
      order: f.ref,
    });
    expect(current.record?.state).toBe("finalized");
    const dispatch = await f.t.query(api.operations.dispatch.detail, {
      ...f.courier.scope,
      order: f.ref,
    });
    expect(dispatch.dispatch?.delivered).toBeNull();
    expect(dispatch.dispatch?.cancelledReturn).toBeDefined();
  });
});

describe("DEC-280: novo troco no complemento do mesmo pedido", () => {
  it("preserva a primeira saída e confere somente a nova custódia", async () => {
    const f = await fixture();
    await f.t.run(async (ctx) => {
      const categoryId = await ctx.db.insert("categories", {
        name: "Lanches",
        slug: "lanches",
        icon: "food",
        active: true,
        order: 1,
      });
      const produtoId = await ctx.db.insert("products", {
        name: "Misto",
        categoryId,
        price: 30,
        active: true,
        featured: false,
      });
      await ctx.db.insert("itensPedido", {
        unit: "matriz",
        pedidoId: f.ref.pedidoId,
        produtoId,
        nomeProdutoSnapshot: "Misto",
        categoriaProdutoSnapshot: "Lanches",
        precoProdutoSnapshot: 30,
        quantidade: 1,
        subtotal: 30,
        statusProducao: "pronto",
        statusEntidade: "ativo",
        presencialSentAt: Date.now(),
        presencialSentBy: f.manager.id,
        dataAdicionado: new Date().toISOString(),
      });
    });
    await delivered(f);
    await finance(f, "receive", { payment: { method: "pix" } });
    await finance(f, "present", { cashCents: 0 });
    await finance(f, "check", { mode: "caixa", cashCents: 0 }, f.manager);
    const scope = { ...f.manager.scope, unit: "matriz" as const };
    const current = await f.t.query(api.operations.changes.detail, {
      ...scope,
      order: f.ref,
    });
    const request = await f.t.mutation(api.operations.changes.request, {
      ...scope,
      order: f.ref,
      expectedFingerprint: current.fingerprint,
      input: {
        lines: current.items.map((i) => ({
          key: i.key,
          quantity: 2,
          unitCents: i.unitCents,
          note: i.note,
        })),
        additions: [],
        additionPrices: [],
      },
      reason: "Cliente pediu mais um lanche",
      operationId: nonce(++operation),
    });
    await f.t.mutation(api.operations.changes.decide, {
      ...scope,
      id: request.id,
      expectedVersion: 1,
      approve: true,
      note: "Complemento autorizado",
      operationId: nonce(++operation),
    });
    const act = async (
      action: "fund" | "receive_supplement",
      person = f.manager,
      extra: Record<string, unknown> = {},
    ) => {
      const data = await f.t.query(api.operations.finance.detail, {
        ...person.scope,
        mode: action === "fund" ? "caixa" : person.scope.mode,
        order: f.ref,
      });
      return f.t.mutation(api.operations.finance.change, {
        ...person.scope,
        mode: action === "fund" ? "caixa" : person.scope.mode,
        order: f.ref,
        action,
        expectedVersion: data.record!.version,
        operationId: nonce(++operation),
        ...extra,
      });
    };
    const resetDispatch = await f.t.query(api.operations.dispatch.detail, {
      ...f.manager.scope,
      order: f.ref,
    });
    expect(resetDispatch.dispatch?.state).toBe("assigned");
    expect(resetDispatch.dispatch?.outingKey).toBeUndefined();
    expect(resetDispatch.dispatch?.storeReturn).toBeUndefined();
    const items = await f.t.run((ctx) =>
      ctx.db.query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", f.ref.pedidoId))
        .collect(),
    );
    for (const item of items.filter(
      (row) => row.statusEntidade === "ativo" && row.statusProducao === "em_producao",
    )) {
      await f.t.mutation(api.venda.presencialPreparation.complete, {
        credential: scope.credential,
        unit: scope.unit,
        sector: item.presencialWorkSector!,
        itemId: item._id,
        expectedVersion: item.presencialWorkVersion!,
        requestId: nonce(++operation),
      });
    }
    await releaseConference(f, f.ref);
    expect(await f.t.query(api.operations.finance.detail, { ...scope, order: f.ref }))
      .toMatchObject({
        ready: true,
        dispatchState: "assigned",
        balanceCents: 3000,
        record: { adjustmentVersion: 1 },
      });
    await act("fund", f.manager, {
      cashCents: 1000,
      note: "Novo troco do complemento",
    });
    await act("receive_supplement", f.courier, {
      payment: { method: "cash", tenderCents: 4000, changeCents: 1000 },
    });
    const result = await f.t.query(api.operations.finance.detail, {
      ...f.courier.scope,
      order: f.ref,
    });
    expect(result.record?.receipt?.method).toBe("pix");
    expect(result.record?.additionalFunds?.[0].amountCents).toBe(1000);
    expect(result.expectedCashCents).toBe(4000);
    expect(result.balanceCents).toBe(0);
    expect(result.settlementRequired).toBe(true);
    expect(
      await f.t.run((ctx) => ctx.db.query("vendas").collect()),
    ).toHaveLength(1);
  });
});

// Finance scenarios complete the physical journey separately from each financial action.
async function dispatchChange(
  t: TestConvex<typeof schema>,
  args: DispatchFunctionArgs<typeof api.operations.dispatch.change>,
) {
  if (args.action === "deliver" && args.mode === "delivery" && !args.paidConfirmation && !args.paymentFailureNote) {
    const { credential, unit, mode, order } = args;
    const current = await t.query(api.operations.dispatch.detail, { credential, unit, mode, order });
    if (current.paymentProgress.balanceCents > 0)
      args = { ...args, paymentFailureNote: "Cobrança não concluída no cenário de teste." };
  }
  if (args.action === "depart" && args.mode === "delivery") {
    try {
      const { credential, unit, mode, order } = args;
      const current = await t.query(api.operations.dispatch.detail, {
        credential,
        unit,
        mode,
        order,
      });
      if (
        current.ready &&
        !current.cancelled &&
        current.dispatch?.state === "assigned" &&
        !current.dispatch.issue &&
        current.dispatch.version === args.expectedVersion
      ) {
        const cash = await t.query(cashHandoffDetail, {
          credential,
          unit,
          order,
        });
        if (cash?.canReceive)
          await t.mutation(cashHandoffChange, {
            credential,
            unit,
            order,
            action: "receive",
            expectedVersion: cash.version,
            fingerprint: cash.fingerprint,
            operationId: nonce(++operation),
          });
        await t.mutation(api.operations.dispatch.checkReceipt, {
          credential,
          unit,
          mode,
          order,
          expectedVersion: args.expectedVersion,
          expectedFingerprint: current.handoff.fingerprint,
        });
        await t.mutation(api.operations.dispatch.confirmReceipt, {
          credential,
          unit,
          mode,
          order,
          expectedVersion: args.expectedVersion,
          expectedFingerprint: current.handoff.fingerprint,
        });
      }
    } catch {
      /* Preserve the original state/authorization assertion in the change call. */
    }
  }
  const saved = await t.mutation(api.operations.dispatch.change, args);
  if (args.action === "deliver")
    await t.mutation(api.operations.dispatch.change, {
      credential: args.credential,
      unit: args.unit,
      mode: "delivery",
      order: args.order,
      action: "return_store",
      expectedVersion: saved.version,
      operationId: nonce(++operation),
    });
  return saved;
}
