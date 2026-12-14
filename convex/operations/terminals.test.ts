import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import { isStoredPin, verifyPin } from "../auth/pins";
const modules = {
  "./operations/terminals.ts": () => import("./terminals"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./_generated/server.js": () => import("../_generated/server.js"),
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");
async function fixture() {
  const t = convexTest(schema, modules);
  let count = 0;
  async function person(role: string, units = ["matriz"]) {
    const code = String(++count);
    const id = await t.run((ctx) =>
      ctx.db.insert("operators", {
        operatorId: code,
        name: `Pessoa ${code}`,
        role,
        units,
        active: true,
        pinHash: "pin_4826",
      }),
    );
    const credential = nonce(count);
    await t.mutation(api.auth.operators.loginOperator, {
      operatorId: code,
      pinHash: "pin_4826",
      credential,
    });
    return { id, scope: { credential, unit: "matriz" } };
  }
  const owner = await person("proprietaria"),
    cashier = await person("caixa"),
    courier = await person("delivery"),
    other = await person("delivery"),
    attendant = await person("atendente"),
    branch = await person("delivery", ["filial-1"]);
  let request = 100;
  const identity = {
    name: "Máquina A",
    brand: "Cielo" as const,
    terminalNumber: "TEST-A",
    active: true,
  };
  async function create() {
    return t.mutation(api.operations.terminals.change, {
      ...owner.scope,
      action: "save",
      identity,
      expectedVersion: 0,
      operationId: nonce(++request),
    });
  }
  return {
    t,
    owner,
    cashier,
    courier,
    other,
    attendant,
    branch,
    identity,
    create,
    next: () => nonce(++request),
    person,
  };
}
describe("DEC-CATALOGO-276: responsabilidade física independente do pedido", () => {
  it("DEC-ERP-713 transfere imediatamente por gestão, envia aviso e preserva a custódia na solicitação do Caixa", async () => {
    const f = await fixture();
    const { id: terminalId } = await f.create();
    const row = async () => (await f.t.query(api.operations.terminals.list, f.owner.scope)).rows[0];
    await f.t.mutation(api.operations.terminals.change, {
      ...f.cashier.scope, terminalId, action: "issue", courierId: f.courier.id, expectedVersion: 1, operationId: f.next(),
    });
    await f.t.mutation(api.operations.terminals.change, {
      ...f.courier.scope, terminalId, action: "accept", expectedVersion: 2, operationId: f.next(),
    });
    const direct = {
      ...f.owner.scope, terminalId, action: "request" as const, expectedVersion: 3, operationId: f.next(),
      destination: { sector: "mesas" as const, operatorId: f.attendant.id },
    };
    expect(await f.t.mutation(api.operations.terminals.changeCustody, direct)).toEqual({ version: 4 });
    expect(await f.t.mutation(api.operations.terminals.changeCustody, direct)).toEqual({ version: 4 });
    expect(await row()).toMatchObject({ holderId: f.attendant.id, sector: "mesas", version: 4 });
    const notices = await f.t.run(ctx => ctx.db.query("administrativeMessages").collect());
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({ recipientIds: [f.courier.id], kind: "notice" });
    const request = {
      ...f.cashier.scope, terminalId, action: "request" as const, expectedVersion: 4, operationId: f.next(),
      destination: { sector: "balcao" as const },
    };
    expect(await f.t.mutation(api.operations.terminals.changeCustody, request)).toEqual({ version: 5 });
    expect(await row()).toMatchObject({ holderId: f.attendant.id, sector: "mesas", handoff: { destination: { sector: "balcao" } } });
    expect(await f.t.query(api.operations.terminals.custodyRequests, f.other.scope)).toEqual([]);
    expect(await f.t.query(api.operations.terminals.custodyRequests, f.attendant.scope)).toHaveLength(1);
    const approve = {
      ...f.attendant.scope, terminalId, action: "approve" as const, expectedVersion: 5, operationId: f.next(),
    };
    await expect(f.t.mutation(api.operations.terminals.changeCustody, { ...approve, ...f.cashier.scope })).rejects.toThrow("client_forbidden");
    await expect(f.t.mutation(api.operations.terminals.changeCustody, { ...approve, ...f.branch.scope })).rejects.toThrow("client_forbidden");
    expect(await f.t.mutation(api.operations.terminals.changeCustody, approve)).toEqual({ version: 6 });
    expect(await f.t.mutation(api.operations.terminals.changeCustody, approve)).toEqual({ version: 6 });
    expect(await row()).toMatchObject({ sector: "balcao", version: 6 });
    expect((await row()).handoff).toBeUndefined();
    expect((await row()).holderId).toBeUndefined();
    const history = await f.t.query(api.operations.terminals.history, {
      ...f.owner.scope, terminalId, custodyOnly: true, paginationOpts: { cursor: null, numItems: 20 },
    });
    expect(history.page.map(event => event.action)).toEqual([
      "custody_transferred", "custody_requested", "custody_transferred", "accept", "issue",
    ]);
  });

  it("DEC-ERP-713 fecha recolhimento solicitado só após autorização e confirmação física", async () => {
    const f = await fixture();
    const { id: terminalId } = await f.create();
    await f.t.mutation(api.operations.terminals.changeCustody, {
      ...f.owner.scope, terminalId, action: "request", expectedVersion: 1, operationId: f.next(),
      destination: { sector: "mesas", operatorId: f.attendant.id },
    });
    await f.t.mutation(api.operations.terminals.changeCustody, {
      ...f.cashier.scope, terminalId, action: "request", expectedVersion: 2, operationId: f.next(),
      destination: { sector: "caixa" },
    });
    const collect = {
      ...f.cashier.scope, terminalId, action: "collect" as const, expectedVersion: 3,
      operationId: f.next(), received: true,
    };
    await expect(f.t.mutation(api.operations.terminals.changeCustody, collect)).rejects.toThrow("terminal_physical_confirmation_required");
    expect(await f.t.mutation(api.operations.terminals.changeCustody, {
      ...f.owner.scope, terminalId, action: "approve", expectedVersion: 3, operationId: f.next(),
    })).toEqual({ version: 4 });
    const read = async () => (await f.t.query(api.operations.terminals.list, f.cashier.scope)).rows[0];
    expect(await read()).toMatchObject({ holderId: f.attendant.id, handoff: { approved: { actor: { operatorId: f.owner.id } } } });
    await expect(f.t.mutation(api.operations.terminals.changeCustody, {
      ...collect, expectedVersion: 4, received: false,
    })).rejects.toThrow("terminal_physical_confirmation_required");
    await f.t.mutation(api.operations.terminals.changeCustody, { ...collect, expectedVersion: 4 });
    expect(await read()).toMatchObject({ sector: "caixa", version: 5, returned: { actor: { operatorId: f.cashier.id } } });
    expect((await read()).holderId).toBeUndefined();
  });

  it("DEC-ERP-713 mantém com o entregador a última maquineta necessária em rota", async () => {
    const f = await fixture();
    const { id: terminalId } = await f.create();
    await f.t.mutation(api.operations.terminals.changeCustody, {
      ...f.owner.scope, terminalId, action: "request", expectedVersion: 1, operationId: f.next(),
      destination: { sector: "delivery", operatorId: f.courier.id },
    });
    await f.t.run(async ctx => {
      const fact = { at: Date.now(), actor: { operatorId: f.courier.id, name: "Entregador", role: "delivery" } };
      const pedidoId = await ctx.db.insert("pedidos", {
        unit: "matriz", numero: "000008", canalOrigem: "balcao", modalidadeAtendimento: "delivery",
        formaPagamento: "credit", status: "pronto", statusEntidade: "ativo",
        operadorAberturaId: f.owner.id, operadorAberturaNomeSnapshot: "Gerência",
        totalBruto: 27, totalLiquido: 27, dataAbertura: new Date(fact.at).toISOString(),
      });
      await ctx.db.insert("orderDispatches", {
        unit: "matriz", order: { kind: "presencial", pedidoId }, orderKey: "pdv:" + pedidoId,
        state: "en_route", assignedTo: f.courier.id, assignedName: "Entregador",
        assigned: fact, departed: fact, version: 2, returnOpen: true,
      });
    });
    await expect(f.t.mutation(api.operations.terminals.changeCustody, {
      ...f.owner.scope, terminalId, action: "request", expectedVersion: 2, operationId: f.next(),
      destination: { sector: "caixa" }, received: true,
    })).rejects.toThrow("terminal_needed_on_route");
    expect((await f.t.query(api.operations.terminals.list, f.owner.scope)).rows[0]).toMatchObject({ holderId: f.courier.id, version: 2 });
    expect(await f.t.run(ctx => ctx.db.query("administrativeMessages").collect())).toEqual([]);
  });

  it("DEC-CATALOGO-711 acompanha a custódia e o pedido da saída até a próxima retirada", async () => {
    const f = await fixture();
    const { id: terminalId } = await f.create();
    const read = async (person = f.cashier) => (await f.t.query(api.operations.terminals.list, person.scope)).rows;
    const readUsage = async (person = f.cashier) => (await read(person)).filter((row) => row.holderId).length;
    const readRow = async () => (await read())[0];
    const change = (person: typeof f.cashier, action: "issue" | "accept" | "request_return" | "return", expectedVersion: number, courierId?: typeof f.courier.id) =>
      f.t.mutation(api.operations.terminals.change, {
        ...person.scope, terminalId, action, expectedVersion, operationId: f.next(), ...(courierId ? { courierId } : {}),
      });
    expect(await readUsage()).toBe(0);
    await expect(readUsage(f.attendant)).rejects.toThrow("client_forbidden");
    await change(f.cashier, "issue", 1, f.courier.id);
    await change(f.courier, "accept", 2);
    expect(await readUsage()).toBe(1);
    expect(await readUsage(f.courier)).toBe(1);
    expect(await readUsage(f.other)).toBe(0);
    const { dispatchId, fact } = await f.t.run(async (ctx) => {
      const pedidoId = await ctx.db.insert("pedidos", {
        unit: "matriz", numero: "000008", canalOrigem: "balcao", modalidadeAtendimento: "delivery",
        status: "entregue", statusEntidade: "ativo", operadorAberturaId: f.owner.id,
        operadorAberturaNomeSnapshot: "Gerência", totalBruto: 27, totalLiquido: 27, dataAbertura: new Date().toISOString(),
      });
      const fact = { at: Date.now(), actor: { operatorId: f.courier.id, name: "Entregador", role: "delivery" } };
      const dispatchId = await ctx.db.insert("orderDispatches", {
        unit: "matriz", order: { kind: "presencial", pedidoId }, orderKey: "pdv:" + pedidoId,
        state: "delivered", version: 3, assignedTo: f.courier.id, assignedName: "Entregador",
        assigned: fact, departed: fact, delivered: fact, returnOpen: true,
        equipment: [{
          id: terminalId, name: f.identity.name, brand: f.identity.brand,
          terminalNumber: f.identity.terminalNumber, version: 3, holderId: f.courier.id,
        }],
      });
      return { dispatchId, fact };
    });
    expect(await readRow()).toMatchObject({
      holderId: f.courier.id,
      deliveries: [{ number: "#000008", returnedToStore: false }],
    });
    await f.t.run((ctx) => ctx.db.patch(dispatchId, { storeReturn: fact, returnOpen: false }));
    expect(await readUsage()).toBe(1);
    expect(await readRow()).toMatchObject({
      holderId: f.courier.id,
      deliveries: [{ number: "#000008", returnedToStore: true }],
    });
    await expect(change(f.cashier, "return", 3)).rejects.toThrow("terminal_invalid_state");
    await change(f.courier, "request_return", 3);
    await change(f.cashier, "return", 4);
    expect(await readUsage()).toBe(0);
    expect(await readRow()).toMatchObject({ deliveries: [], lastOutingOrders: ["000008"] });
    await change(f.cashier, "issue", 5, f.other.id);
    expect(await readRow()).toMatchObject({
      holderId: f.other.id,
      deliveries: [],
      lastOutingOrders: [],
    });
  });
  it("DEC601 mantém, devolve e corrige uma maquineta pelos pedidos que realmente a usaram", async () => {
    const f = await fixture();
    const a = (await f.create()).id;
    const b = (await f.t.mutation(api.operations.terminals.change, {
      ...f.owner.scope, action: "save", identity: { ...f.identity, name: "Máquina B", terminalNumber: "TEST-B" },
      expectedVersion: 0, operationId: f.next(),
    })).id;
    for (const terminalId of [a, b]) {
      await f.t.mutation(api.operations.terminals.change, {
        ...f.cashier.scope, terminalId, action: "issue", courierId: f.courier.id,
        expectedVersion: 1, operationId: f.next(),
      });
      await f.t.mutation(api.operations.terminals.change, {
        ...f.courier.scope, terminalId, action: "accept", expectedVersion: 2, operationId: f.next(),
      });
    }
    const orders = await f.t.run(async ctx => {
      const fact = { at: Date.now(), actor: { operatorId: f.courier.id, name: "Entregador", role: "delivery" } };
      const equipment = [a, b].map((id, index) => ({
        id, name: index ? "Máquina B" : "Máquina A", brand: "Cielo" as const,
        terminalNumber: index ? "TEST-B" : "TEST-A", version: 3, holderId: f.courier.id,
      }));
      return await Promise.all(["000004", "000005", "000006", "000007"].map(async (numero, index) => {
        const pedidoId = await ctx.db.insert("pedidos", {
          unit: "matriz", numero, canalOrigem: "balcao", modalidadeAtendimento: "delivery",
          status: "entregue", statusEntidade: "ativo", operadorAberturaId: f.owner.id,
          operadorAberturaNomeSnapshot: "Gerência", totalBruto: 27, totalLiquido: 27, dataAbertura: new Date().toISOString(),
        });
        const order = { kind: "presencial" as const, pedidoId };
        const orderKey = "pdv:" + pedidoId;
        await ctx.db.insert("orderDispatches", {
          unit: "matriz", order, orderKey, outingKey: "outing-601", state: "delivered",
          version: 4, assignedTo: f.courier.id, assignedName: "Entregador", assigned: fact,
          departed: { ...fact, at: fact.at - 1000 }, delivered: fact, storeReturn: fact, equipment,
        });
        await ctx.db.insert("orderFinancialRecords", {
          unit: "matriz", order, orderKey, version: 1, state: "pending", updatedAt: fact.at,
          receipt: {
            amountCents: 2700, method: "credit", tenderCents: null, changeCents: null,
            terminal: "Cielo", equipment: equipment[index === 2 ? 1 : 0], reference: null,
            ...(index === 1 || index === 3 ? {
              fact: { at: index === 3 ? fact.at - 2000 : fact.at,
                actor: { operatorId: f.cashier.id, name: "Caixa", role: "caixa" } },
            } : { fact, courierId: f.courier.id }),
          },
        });
        return order;
      }));
    });
    const change = (
      terminalId: typeof a, action: "keep_for_outing" | "request_return" | "undo_return_request" | "return" | "correct_return",
      expectedVersion: number, person = f.courier, note?: string,
    ) => f.t.mutation(api.operations.terminals.change, {
      ...person.scope, terminalId, action, settlementOrder: orders[0],
      expectedVersion, operationId: f.next(), ...(note ? { note } : {}),
    });
    const read = (order = orders[1]) => f.t.query(api.operations.terminals.settlement, {
      ...f.cashier.scope, order, includeHistory: true,
    });
    const initial = await read();
    expect(initial?.equipment.find(row => row.id === a)?.orders.map(row => row.number).sort())
      .toEqual(["000004", "000005"]);
    expect(initial?.equipment.find(row => row.id === b)?.orders).toHaveLength(1);
    await expect(f.t.query(api.operations.terminals.settlement, { ...f.other.scope, order: orders[0] }))
      .rejects.toThrow("client_forbidden");
    await change(b, "keep_for_outing", 3);
    await change(a, "request_return", 3);
    expect((await read())?.equipment).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: a, status: "pending" }), expect.objectContaining({ id: b, status: "kept" }),
    ]));
    await change(a, "undo_return_request", 4);
    await change(a, "request_return", 5);
    await expect(change(a, "return", 6)).rejects.toThrow("client_forbidden");
    await change(a, "return", 6, f.cashier);
    expect((await read())?.equipment.find(row => row.id === a)).toMatchObject({ status: "returned", canCorrect: true });
    await expect(change(a, "correct_return", 7, f.cashier)).rejects.toThrow("terminal_note_required");
    await change(a, "correct_return", 7, f.cashier, "A maquineta permaneceu na saída");
    const restored = (await read())?.equipment.find(row => row.id === a);
    expect(restored).toMatchObject({ status: "ready", canCorrect: false });
    expect(restored?.history[0]).toMatchObject({
      action: "correct_return", note: "A maquineta permaneceu na saída",
      orderNumbers: expect.arrayContaining(["000004", "000005"]),
    });
    await change(a, "request_return", 8);
    await change(a, "return", 9, f.cashier);
    await f.t.mutation(api.operations.terminals.change, {
      ...f.cashier.scope, terminalId: a, action: "issue", courierId: f.other.id,
      expectedVersion: 10, operationId: f.next(),
    });
    await expect(change(a, "correct_return", 11, f.cashier, "Retorno incorreto")).rejects.toThrow("terminal_invalid_state");
    expect((await f.t.run(ctx => ctx.db.get(b)))?.holderId).toBe(f.courier.id);
  });
  it("DEC591 exige aceite do entregador e só libera após pedido e confirmação física", async () => {
    const f = await fixture();
    const { id: terminalId } = await f.create();
    const change = (scope: typeof f.cashier.scope, action: "accept" | "request_return" | "return", expectedVersion: number) =>
      ({ ...scope, terminalId, action, expectedVersion, operationId: f.next() });
    await f.t.mutation(api.operations.terminals.change, {
      ...f.cashier.scope, terminalId, courierId: f.courier.id,
      action: "issue", expectedVersion: 1, operationId: f.next(),
    });
    const rows = () => f.t.query(api.operations.terminals.list, f.cashier.scope);
    expect((await rows()).rows[0]).toMatchObject({ holderId: f.courier.id, custody: {} });
    await expect(f.t.mutation(api.operations.terminals.change, change(f.other.scope, "accept", 2)))
      .rejects.toThrow("client_forbidden");
    const accept = change(f.courier.scope, "accept", 2);
    const accepted = await f.t.mutation(api.operations.terminals.change, accept);
    expect(await f.t.mutation(api.operations.terminals.change, accept)).toEqual(accepted);
    await expect(f.t.mutation(api.operations.terminals.change, change(f.cashier.scope, "return", 3)))
      .rejects.toThrow("terminal_invalid_state");
    await f.t.mutation(api.operations.terminals.change, change(f.courier.scope, "request_return", 3));
    expect((await rows()).rows[0]).toMatchObject({
      holderId: f.courier.id,
      custody: { returnRequested: { actor: { operatorId: f.courier.id } } },
    });
    await expect(f.t.mutation(api.operations.terminals.change, change(f.courier.scope, "return", 4)))
      .rejects.toThrow("client_forbidden");
    await f.t.mutation(api.operations.terminals.change, change(f.cashier.scope, "return", 4));
    expect((await rows()).rows[0].holderId).toBeUndefined();
  });
  it("DEC581 permite ao entregador do pedido avisar o Caixa uma vez por operação, sem alterar pagamento ou custódia", async () => {
    const f = await fixture();
    const { id: terminalId } = await f.create();
    const order = await f.t.run(async ctx => {
      const pedidoId = await ctx.db.insert("pedidos", {
        unit: "matriz", numero: "004", canalOrigem: "balcao",
        modalidadeAtendimento: "delivery", status: "pronto", statusEntidade: "ativo",
        operadorAberturaId: f.owner.id, operadorAberturaNomeSnapshot: "Gerência",
        totalBruto: 27, totalLiquido: 27, dataAbertura: new Date().toISOString(),
      });
      const order = { kind: "presencial" as const, pedidoId };
      await ctx.db.insert("orderDispatches", {
        unit: "matriz", order, orderKey: "pdv:" + pedidoId,
        state: "assigned", version: 1, assignedTo: f.courier.id, assignedName: "Entregador",
        assigned: { at: Date.now(), actor: { operatorId: f.owner.id, name: "Gerência", role: "proprietaria" } },
      });
      return order;
    });
    const scope = { ...f.courier.scope, order, paymentMode: "delivery" as const };
    expect(await f.t.query(api.operations.terminals.contextual, scope))
      .toMatchObject({ canRequest: true, canLink: false, terminals: [] });
    const request = { ...scope, operationId: f.next() };
    await expect(f.t.mutation(api.operations.terminals.requestFromCashier, {
      ...request, ...f.other.scope,
    })).rejects.toThrow("terminal_payment_unavailable");
    await f.t.mutation(api.operations.terminals.requestFromCashier, request);
    await f.t.mutation(api.operations.terminals.requestFromCashier, request);
    await f.t.run(async ctx => {
      const notices = await ctx.db.query("administrativeMessages").collect();
      expect(notices).toHaveLength(1);
      expect(notices[0]).toMatchObject({
        senderId: f.courier.id, area: "financeiro", kind: "notice",
        recipientIds: expect.arrayContaining([f.cashier.id]),
        note: expect.stringContaining("#004"),
      });
      expect(notices[0].recipientIds).not.toContain(f.other.id);
      expect((await ctx.db.get(terminalId))?.holderId).toBeUndefined();
      expect(await ctx.db.query("orderFinancialRecords").collect()).toEqual([]);
    });
  });

  it("DEC587 permite à gerência devolver, no pagamento, só a maquineta do entregador que já retornou", async () => {
    const f = await fixture();
    const manager = await f.person("gerente");
    const { id: terminalId } = await f.create();
    const { id: otherTerminal } = await f.t.mutation(api.operations.terminals.change, {
      ...f.owner.scope, action: "save", expectedVersion: 0, operationId: f.next(),
      identity: { ...f.identity, name: "Máquina B", terminalNumber: "TEST-B" },
    });
    for (const [id, courierId] of [[terminalId, f.courier.id], [otherTerminal, f.other.id]] as const) {
      await f.t.mutation(api.operations.terminals.change, {
        ...f.cashier.scope, terminalId: id, courierId, action: "issue",
        expectedVersion: 1, operationId: f.next(),
      });
    }
    const { order, dispatchId, fact } = await f.t.run(async ctx => {
      const pedidoId = await ctx.db.insert("pedidos", {
        unit: "matriz", numero: "004", canalOrigem: "balcao",
        modalidadeAtendimento: "delivery", status: "pronto", statusEntidade: "ativo",
        operadorAberturaId: f.owner.id, operadorAberturaNomeSnapshot: "Gerência",
        totalBruto: 27, totalLiquido: 27, dataAbertura: new Date().toISOString(),
      });
      const order = { kind: "presencial" as const, pedidoId };
      const fact = { at: Date.now(), actor: { operatorId: f.owner.id, name: "Gerência", role: "proprietaria" } };
      const dispatchId = await ctx.db.insert("orderDispatches", {
        unit: "matriz", order, orderKey: "pdv:" + pedidoId,
        state: "delivered", version: 3, assignedTo: f.courier.id, assignedName: "Entregador",
        assigned: fact, departed: fact, delivered: fact,
      });
      return { order, dispatchId, fact };
    });
    const context = { ...manager.scope, order, paymentMode: "caixa" as const };
    const change = { ...manager.scope, order, terminalId, action: "return" as const, expectedVersion: 2, operationId: f.next() };
    expect((await f.t.query(api.operations.terminals.contextual, context))?.returnable ?? []).toEqual([]);
    await expect(f.t.mutation(api.operations.terminals.change, change)).rejects.toThrow("client_forbidden");
    await f.t.run(ctx => ctx.db.patch(dispatchId, { storeReturn: fact, returnOpen: false }));
    expect(await f.t.query(api.operations.terminals.contextual, context)).toMatchObject({
      canLink: false,
      returnable: [{ id: terminalId, name: "Máquina A", version: 2, holder: "Entregador" }],
    });
    expect((await f.t.query(api.operations.terminals.contextual, { ...context, ...f.cashier.scope }))?.returnable ?? []).toEqual([]);
    await expect(f.t.mutation(api.operations.terminals.change, { ...change, ...f.cashier.scope })).rejects.toThrow("client_forbidden");
    await expect(f.t.mutation(api.operations.terminals.change, { ...change, terminalId: otherTerminal })).rejects.toThrow("client_forbidden");

    const result = await f.t.mutation(api.operations.terminals.change, change);
    expect(result).toEqual({ id: terminalId, version: 3 });
    expect(await f.t.mutation(api.operations.terminals.change, change)).toEqual(result);
    await f.t.run(async ctx => {
      expect((await ctx.db.get(terminalId))?.holderId).toBeUndefined();
      expect((await ctx.db.get(otherTerminal))?.holderId).toBe(f.other.id);
      const events = (await ctx.db.query("paymentTerminalEvents").collect()).filter(event => event.action === "return");
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({ terminalId, actor: { operatorId: manager.id }, note: expect.stringContaining("#004") });
      expect(await ctx.db.query("orderFinancialRecords").collect()).toEqual([]);
    });
  });

  it("DEC581 restringe a liberação ao pedido, maquineta, entregador e colaborador", async () => {
    const f = await fixture();
    const { id: terminalId } = await f.create();
    const order = await f.t.run(async ctx => {
      const pedidoId = await ctx.db.insert("pedidos", {
        unit: "matriz", numero: "581", canalOrigem: "balcao",
        modalidadeAtendimento: "delivery", status: "pronto", statusEntidade: "ativo",
        operadorAberturaId: f.owner.id, operadorAberturaNomeSnapshot: "Gerência",
        totalBruto: 27, totalLiquido: 27, dataAbertura: new Date().toISOString(),
      });
      const order = { kind: "presencial" as const, pedidoId };
      await ctx.db.insert("orderDispatches", {
        unit: "matriz", order, orderKey: "pdv:" + pedidoId,
        state: "assigned", version: 1, assignedTo: f.courier.id, assignedName: "Entregador",
        assigned: { at: Date.now(), actor: { operatorId: f.owner.id, name: "Gerência", role: "proprietaria" } },
      });
      return order;
    });
    const issue = { ...f.attendant.scope, order, terminalId, action: "issue" as const,
      expectedVersion: 1, operationId: f.next() };
    await expect(f.t.mutation(api.operations.terminals.change, issue)).rejects.toThrow("client_forbidden");
    await f.t.mutation(api.operations.terminals.grantContextualLink, {
      ...f.owner.scope, order, operatorId: f.attendant.id, terminalId, reason: "Atender este pedido",
    });
    await expect(f.t.mutation(api.operations.terminals.change, {
      ...issue, courierId: f.other.id,
    })).rejects.toThrow("client_forbidden");
    await expect(f.t.mutation(api.operations.terminals.change, {
      ...issue, ...f.other.scope,
    })).rejects.toThrow("client_forbidden");
    const result = await f.t.mutation(api.operations.terminals.change, issue);
    expect(await f.t.mutation(api.operations.terminals.change, issue)).toEqual(result);
    const stored = await f.t.run(ctx => ctx.db.get(terminalId));
    expect(stored?.holderId).toBe(f.courier.id);
    const returned = await f.t.mutation(api.operations.terminals.change, {
      ...f.cashier.scope, terminalId, action: "return", expectedVersion: result.version, operationId: f.next(),
    });
    const newIssue = { ...issue, expectedVersion: returned.version, operationId: f.next() };
    await expect(f.t.mutation(api.operations.terminals.change, newIssue)).rejects.toThrow("client_forbidden");
    await f.t.mutation(api.operations.terminals.setExtraAccess, {
      ...f.owner.scope, operatorId: f.attendant.id, enabled: true,
    });
    await expect(f.t.mutation(api.operations.terminals.change, {
      ...newIssue, order: undefined, courierId: f.courier.id,
    })).rejects.toThrow("client_forbidden");
    await expect(f.t.mutation(api.operations.terminals.change, newIssue)).resolves.toHaveProperty("id", terminalId);
  });

  it("DEC562 vincula turnos vigentes, preserva a custódia no cancelamento e audita a transferência", async () => {
    const f = await fixture();
    const { id: terminalId } = await f.create();
    const startAt = Date.now() - 60000;
    const endAt = startAt + 3600000;
    const [first, second] = await f.t.run(async (ctx) => {
      const created = { at: startAt, actor: { operatorId: f.owner.id, name: "Gerência", role: "proprietaria" } };
      return Promise.all([f.courier.id, f.other.id].map((courierId) =>
        ctx.db.insert("deliveryCourierPeriods", { unit: "matriz", courierId, startAt, endAt, created }),
      ));
    });
    const issue = {
      ...f.cashier.scope, terminalId, action: "issue" as const,
      courierId: f.courier.id, expectedVersion: 1, operationId: f.next(),
      shiftId: first,
    };
    expect(await f.t.query(api.operations.terminals.activeShifts, {
      ...f.cashier.scope, courierId: f.courier.id,
    })).toEqual([{ periodId: first, startAt, endAt }]);
    await expect(f.t.query(api.operations.terminals.activeShifts, {
      ...f.courier.scope, courierId: f.courier.id,
    })).rejects.toThrow("client_forbidden");
    await expect(f.t.mutation(api.operations.terminals.change, {
      ...issue, shiftId: second,
    })).rejects.toThrow("terminal_shift_unavailable");
    const issued = await f.t.mutation(api.operations.terminals.change, issue);
    await f.t.run(async (ctx) => {
      const shift = (await ctx.db.get(first))!;
      await ctx.db.patch(first, { cancelled: shift.created });
      await ctx.db.patch(terminalId, { custody: undefined });
    });
    expect(await f.t.mutation(api.operations.terminals.change, issue)).toEqual(issued);
    expect((await f.t.query(api.operations.terminals.list, f.cashier.scope)).rows[0]).toMatchObject({
      holderId: f.courier.id, holderShift: { periodId: first, startAt, endAt }, shiftCancelled: true,
    });
    await f.t.mutation(api.operations.terminals.change, {
      ...f.owner.scope, terminalId, action: "transfer", courierId: f.other.id,
      shiftId: second, note: "Troca de turno", expectedVersion: 2, operationId: f.next(),
    });
    const report = {
      ...f.cashier.scope, terminalId, custodyOnly: true,
      paginationOpts: { cursor: null, numItems: 10 },
    };
    const history = await f.t.query(api.operations.terminals.history, report);
    expect(history.page.map((event) => event.action)).toEqual(["transfer", "issue"]);
    expect(JSON.parse(history.page[0].before)).toMatchObject({
      holderId: f.courier.id, holderShift: { periodId: first, startAt, endAt },
    });
    expect(JSON.parse(history.page[0].after)).toMatchObject({
      holderId: f.other.id, holderShift: { periodId: second, startAt, endAt },
    });
    await expect(f.t.query(api.operations.terminals.history, {
      ...report, ...f.courier.scope,
    })).rejects.toThrow("client_forbidden");
    await f.t.mutation(api.operations.terminals.change, {
      ...f.cashier.scope, terminalId, action: "return", expectedVersion: 3, operationId: f.next(),
    });
    const current = (await f.t.query(api.operations.terminals.list, f.cashier.scope)).rows[0];
    expect(current.holderId).toBeUndefined();
    expect(current.holderShift).toBeUndefined();
  });
  it("cadastro pertence ao proprietário, é idempotente e não cria aparelho fictício automaticamente", async () => {
    const f = await fixture();
    expect(
      (await f.t.query(api.operations.terminals.list, f.owner.scope)).rows,
    ).toHaveLength(0);
    const payload = {
      ...f.owner.scope,
      action: "save" as const,
      identity: f.identity,
      expectedVersion: 0,
      operationId: f.next(),
    };
    const first = await f.t.mutation(api.operations.terminals.change, payload);
    expect(
      await f.t.mutation(api.operations.terminals.change, payload),
    ).toEqual(first);
    await expect(
      f.t.mutation(api.operations.terminals.change, {
        ...payload,
        ...f.cashier.scope,
        operationId: f.next(),
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(f.create()).rejects.toThrow("terminal_duplicate");
    await expect(
      f.t.mutation(api.operations.terminals.change, {
        ...payload,
        identity: { ...f.identity, name: " ", terminalNumber: " " },
        operationId: f.next(),
      }),
    ).rejects.toThrow("terminal_invalid");
    await f.t.run(async (ctx) => {
      expect(await ctx.db.query("paymentTerminals").collect()).toHaveLength(1);
      expect(
        await ctx.db.query("paymentTerminalEvents").collect(),
      ).toHaveLength(1);
    });
  });
  it("Caixa registra retirada, transferência e recebimento; autor e responsabilidade são preservados", async () => {
    const f = await fixture(),
      device = await f.create();
    const base = { ...f.cashier.scope, terminalId: device.id };
    await f.t.mutation(api.operations.terminals.change, {
      ...base,
      action: "issue",
      courierId: f.courier.id,
      expectedVersion: 1,
      operationId: f.next(),
    });
    await f.t.run((ctx) => ctx.db.patch(device.id, { custody: undefined }));
    await f.t.mutation(api.operations.terminals.change, {
      ...base,
      action: "transfer",
      courierId: f.other.id,
      note: "Troca de turno",
      expectedVersion: 2,
      operationId: f.next(),
    });
    expect(
      (await f.t.query(api.operations.terminals.list, f.courier.scope)).rows,
    ).toHaveLength(0);
    const transferred = (
      await f.t.query(api.operations.terminals.list, f.other.scope)
    ).rows[0];
    expect(transferred.holderId).toBe(f.other.id);
    expect(transferred.issued?.actor.operatorId).toBe(f.cashier.id);
    const payload = {
      ...base,
      action: "return" as const,
      expectedVersion: 3,
      operationId: f.next(),
    };
    await f.t.mutation(api.operations.terminals.change, payload);
    await f.t.mutation(api.operations.terminals.change, payload);
    const row = (
      await f.t.query(api.operations.terminals.list, f.cashier.scope)
    ).rows[0];
    expect(row.holderId).toBeUndefined();
    expect(row.returned?.actor.operatorId).toBe(f.cashier.id);
    expect(row.version).toBe(4);
    const history = await f.t.query(api.operations.terminals.history, {
      ...base,
      paginationOpts: { numItems: 10, cursor: null },
    });
    expect(history.page.map((e) => e.action)).toEqual([
      "return",
      "transfer",
      "issue",
      "save",
    ]);
    expect(JSON.parse(history.page[1].before).holderId).toBe(f.courier.id);
    expect(JSON.parse(history.page[1].after).holderId).toBe(f.other.id);
    await f.t.run(async (ctx) => {
      const owner = await ctx.db.get(f.owner.id);
      expect(isStoredPin(owner!.pinHash)).toBe(true);
      expect(await verifyPin("pin_4826", owner!.pinHash)).toBe(true);
      expect(
        await ctx.db.query("orderFinancialRecords").collect(),
      ).toHaveLength(0);
      expect(await ctx.db.query("pedidos").collect()).toHaveLength(0);
    });
  });
  it("duas abas não sobrescrevem responsabilidade e nonce repetido não aceita outro conteúdo", async () => {
    const f = await fixture(),
      device = await f.create(),
      base = {
        ...f.cashier.scope,
        terminalId: device.id,
        expectedVersion: 1,
        operationId: f.next(),
        action: "issue" as const,
        courierId: f.courier.id,
      };
    await f.t.mutation(api.operations.terminals.change, base);
    await expect(
      f.t.mutation(api.operations.terminals.change, {
        ...base,
        courierId: f.other.id,
        operationId: f.next(),
      }),
    ).rejects.toThrow("terminal_conflict");
    await expect(
      f.t.mutation(api.operations.terminals.change, {
        ...base,
        courierId: f.other.id,
      }),
    ).rejects.toThrow("terminal_operation_conflict");
    expect(
      (await f.t.query(api.operations.terminals.list, f.owner.scope)).rows[0]
        .holderId,
    ).toBe(f.courier.id);
  });
  it("entregador vê somente seus aparelhos e não recebe permissão de gerir devolução ou identidade", async () => {
    const f = await fixture(),
      a = await f.create();
    await f.t.mutation(api.operations.terminals.change, {
      ...f.owner.scope,
      action: "save",
      identity: { ...f.identity, name: "B", terminalNumber: "TEST-B" },
      expectedVersion: 0,
      operationId: f.next(),
    });
    await f.t.mutation(api.operations.terminals.change, {
      ...f.cashier.scope,
      terminalId: a.id,
      action: "issue",
      courierId: f.courier.id,
      expectedVersion: 1,
      operationId: f.next(),
    });
    const data = await f.t.query(
      api.operations.terminals.list,
      f.courier.scope,
    );
    expect(data.rows).toHaveLength(1);
    expect(data.people).toEqual([]);
    expect(data.cashier).toBe(false);
    expect(JSON.stringify(data)).not.toContain("private-test");
    for (const action of [
      "return",
      "transfer",
      "save",
      "resolve_issue",
    ] as const)
      await expect(
        f.t.mutation(api.operations.terminals.change, {
          ...f.courier.scope,
          terminalId: a.id,
          action,
          expectedVersion: 2,
          operationId: f.next(),
        }),
      ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(api.operations.terminals.history, {
        ...f.courier.scope,
        terminalId: a.id,
        paginationOpts: { numItems: 10, cursor: null },
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.mutation(api.operations.terminals.change, {
        ...f.other.scope,
        terminalId: a.id,
        action: "report_issue",
        note: "Sem conexão",
        expectedVersion: 2,
        operationId: f.next(),
      }),
    ).rejects.toThrow("client_forbidden");
  });
  it("problema mantém responsabilidade, bloqueia transferência e continua após a devolução física", async () => {
    const f = await fixture(),
      a = await f.create();
    await f.t.mutation(api.operations.terminals.change, {
      ...f.cashier.scope,
      terminalId: a.id,
      action: "issue",
      courierId: f.courier.id,
      expectedVersion: 1,
      operationId: f.next(),
    });
    await f.t.mutation(api.operations.terminals.change, {
      ...f.courier.scope,
      terminalId: a.id,
      action: "report_issue",
      note: "Bateria não carrega",
      expectedVersion: 2,
      operationId: f.next(),
    });
    await expect(
      f.t.mutation(api.operations.terminals.change, {
        ...f.cashier.scope,
        terminalId: a.id,
        action: "transfer",
        courierId: f.other.id,
        note: "Troca",
        expectedVersion: 3,
        operationId: f.next(),
      }),
    ).rejects.toThrow("terminal_invalid_state");
    await f.t.mutation(api.operations.terminals.change, {
      ...f.cashier.scope,
      terminalId: a.id,
      action: "return",
      expectedVersion: 3,
      operationId: f.next(),
    });
    expect(
      (await f.t.query(api.operations.terminals.list, f.owner.scope)).rows[0]
        .issue,
    ).toBe("Bateria não carrega");
    await f.t.mutation(api.operations.terminals.change, {
      ...f.cashier.scope,
      terminalId: a.id,
      action: "resolve_issue",
      note: "Bateria substituída",
      expectedVersion: 4,
      operationId: f.next(),
    });
    expect(
      (await f.t.query(api.operations.terminals.list, f.owner.scope)).rows[0]
        .issue,
    ).toBeUndefined();
  });
  it("novo responsável precisa estar ativo, ser entregador e pertencer à unidade", async () => {
    const f = await fixture(),
      a = await f.create();
    await f.t.run((ctx) => ctx.db.patch(f.other.id, { active: false }));
    for (const courierId of [f.other.id, f.attendant.id, f.branch.id])
      await expect(
        f.t.mutation(api.operations.terminals.change, {
          ...f.cashier.scope,
          terminalId: a.id,
          action: "issue",
          courierId,
          expectedVersion: 1,
          operationId: f.next(),
        }),
      ).rejects.toThrow("client_forbidden");
    expect(
      (await f.t.query(api.operations.terminals.list, f.owner.scope)).rows[0]
        .version,
    ).toBe(1);
  });
  it("sessão revogada, perfil sem acesso e unidade diferente falham antes de ler ou repetir", async () => {
    const f = await fixture();
    await f.create();
    await expect(
      f.t.query(api.operations.terminals.list, f.attendant.scope),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(api.operations.terminals.list, {
        ...f.owner.scope,
        unit: "filial-1",
      }),
    ).rejects.toThrow("client_forbidden");
    await f.t.run((ctx) => ctx.db.patch(f.owner.id, { authVersion: 1 }));
    await expect(
      f.t.query(api.operations.terminals.list, f.owner.scope),
    ).rejects.toThrow("client_unauthenticated");
    await expect(
      f.t.query(api.operations.terminals.list, {
        ...f.cashier.scope,
        credential: nonce(999),
      }),
    ).rejects.toThrow("client_unauthenticated");
  });
  it("edição justificada não desativa aparelho emprestado; devolução é necessária", async () => {
    const f = await fixture(),
      a = await f.create();
    await f.t.mutation(api.operations.terminals.change, {
      ...f.cashier.scope,
      terminalId: a.id,
      action: "issue",
      courierId: f.courier.id,
      expectedVersion: 1,
      operationId: f.next(),
    });
    const edit = {
      ...f.owner.scope,
      terminalId: a.id,
      action: "save" as const,
      expectedVersion: 2,
      operationId: f.next(),
      identity: { ...f.identity, active: false },
    };
    await expect(
      f.t.mutation(api.operations.terminals.change, edit),
    ).rejects.toThrow("terminal_note_required");
    await expect(
      f.t.mutation(api.operations.terminals.change, {
        ...edit,
        note: "Manutenção",
      }),
    ).rejects.toThrow("terminal_invalid_state");
    await f.t.mutation(api.operations.terminals.change, {
      ...f.cashier.scope,
      terminalId: a.id,
      action: "return",
      expectedVersion: 2,
      operationId: f.next(),
    });
    await f.t.mutation(api.operations.terminals.change, {
      ...edit,
      expectedVersion: 3,
      operationId: f.next(),
      note: "Manutenção",
    });
    await expect(
      f.t.mutation(api.operations.terminals.change, {
        ...f.cashier.scope,
        terminalId: a.id,
        action: "issue",
        courierId: f.courier.id,
        expectedVersion: 4,
        operationId: f.next(),
      }),
    ).rejects.toThrow("terminal_invalid_state");
  });
  it("histórico pagina sem perda, e motivos obrigatórios impedem eventos vazios", async () => {
    const f = await fixture(),
      a = await f.create();
    await expect(
      f.t.mutation(api.operations.terminals.change, {
        ...f.owner.scope,
        terminalId: a.id,
        action: "report_issue",
        expectedVersion: 1,
        operationId: f.next(),
      }),
    ).rejects.toThrow("terminal_note_required");
    await f.t.mutation(api.operations.terminals.change, {
      ...f.owner.scope,
      terminalId: a.id,
      action: "save",
      identity: { ...f.identity, name: "Nova identificação" },
      note: "Etiqueta atualizada",
      expectedVersion: 1,
      operationId: f.next(),
    });
    const first = await f.t.query(api.operations.terminals.history, {
      ...f.cashier.scope,
      terminalId: a.id,
      paginationOpts: { numItems: 1, cursor: null },
    });
    expect(first.isDone).toBe(false);
    const second = await f.t.query(api.operations.terminals.history, {
      ...f.cashier.scope,
      terminalId: a.id,
      paginationOpts: { numItems: 1, cursor: first.continueCursor },
    });
    expect(second.page[0].action).toBe("save");
    expect(second.page[0].version).toBe(1);
  });
});
