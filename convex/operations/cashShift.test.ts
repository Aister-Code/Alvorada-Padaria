import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import schema from "../schema";
import { api } from "../_generated/api";
import { assertDrawerAvailable } from "./cashShiftLedger";
import type * as Shift from "./cashShift";
import { storeDay } from "./deliveryFilterContracts";

type ShiftApi = ApiFromModules<{ cash: typeof Shift }>["cash"];
const change = makeFunctionReference<"mutation", ShiftApi["change"]["_args"], ShiftApi["change"]["_returnType"]>("operations/cashShift:change");
const workspace = makeFunctionReference<"query", ShiftApi["workspace"]["_args"], ShiftApi["workspace"]["_returnType"]>("operations/cashShift:workspace");
const headerShiftOwner = makeFunctionReference<"query", ShiftApi["headerShiftOwner"]["_args"], ShiftApi["headerShiftOwner"]["_returnType"]>("operations/cashShift:headerShiftOwner");
const dayLedger = makeFunctionReference<"query", ShiftApi["dayLedger"]["_args"], ShiftApi["dayLedger"]["_returnType"]>("operations/cashShift:dayLedger");
const recordPayout = makeFunctionReference<"mutation", ShiftApi["recordPayout"]["_args"], ShiftApi["recordPayout"]["_returnType"]>("operations/cashShift:recordPayout");
const manualMovement = makeFunctionReference<"mutation", ShiftApi["recordManualMovement"]["_args"], ShiftApi["recordManualMovement"]["_returnType"]>("operations/cashShift:recordManualMovement");
const manualOptions = makeFunctionReference<"query", ShiftApi["manualMovementOptions"]["_args"], ShiftApi["manualMovementOptions"]["_returnType"]>("operations/cashShift:manualMovementOptions");
const manualReversal = makeFunctionReference<"query", ShiftApi["manualReversal"]["_args"], ShiftApi["manualReversal"]["_returnType"]>("operations/cashShift:manualReversal");
const reverseManual = makeFunctionReference<"mutation", ShiftApi["reverseManualMovement"]["_args"], ShiftApi["reverseManualMovement"]["_returnType"]>("operations/cashShift:reverseManualMovement");
const origin = makeFunctionReference<"query", ShiftApi["origin"]["_args"], ShiftApi["origin"]["_returnType"]>("operations/cashShift:origin");
const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./operations/cashShift.ts": () => import("./cashShift"),
  "./operations/terminals.ts": () => import("./terminals"),
  "./operations/accounting.ts": () => import("./accounting"),
};
const nonce = (number: number) => number.toString(16).padStart(64, "0");

async function fixture() {
  const t = convexTest(schema, modules);
  async function login(operatorId: string, role: string, i: number) {
    const id = await t.run(ctx => ctx.db.insert("operators", {
      operatorId, name: operatorId, role, units: ["matriz"], active: true, pinHash: "pin_4826",
    }));
    const credential = nonce(i);
    await t.mutation(api.auth.operators.loginOperator, { operatorId, pinHash: "pin_4826", credential });
    return { id, scope: { unit: "matriz", credential }, actor: { operatorId: id, name: operatorId, role } };
  }
  const cashier = await login("Lúcia", "caixa", 1);
  const next = await login("Marcos", "caixa", 2);
  const manager = await login("Gerente", "gerente", 3);
  const courier = await login("Entregador", "delivery", 4);
  let operation = 10;
  const write = (user: typeof cashier, payload: Omit<ShiftApi["change"]["_args"], "unit" | "credential" | "operationId">) =>
    t.mutation(change, { ...user.scope, ...payload, operationId: nonce(++operation) });
  const shiftId = await write(cashier, { action: "open", cashCents: 10000 });
  return { t, cashier, next, manager, courier, shiftId, write };
}

it("DEC-ERP-727 impede enviar ao cofre com maquineta ainda fora e libera após a confirmação física", async () => {
  const { t, cashier, courier, shiftId, write } = await fixture();
  const terminalId = await t.run(ctx => {
    const fact = { at: Date.now(), actor: courier.actor };
    return ctx.db.insert("paymentTerminals", {
      unit: "matriz", name: "Sipag", brand: "Sipag", terminalNumber: "727", active: true, version: 1,
      holderId: courier.id, holderName: courier.actor.name, updated: fact, issued: fact,
      custody: { accepted: fact, returnRequested: fact },
    });
  });
  const close = { action: "close" as const, destination: "safe" as const, shiftId, cashCents: 10000, reference: "LC-727" };
  const check = async () => (await t.query(workspace, cashier.scope)).ledger?.closingChecklist;
  expect((await check())?.equipment).toMatchObject([{ id: terminalId, blocker: null }]);
  await expect(write(cashier, close)).rejects.toThrow("cash_shift_pending");
  await t.mutation(api.operations.terminals.change, {
    ...cashier.scope, action: "return", terminalId, expectedVersion: 1, operationId: nonce(727),
  });
  expect((await check())?.equipment).toEqual([]);
  await expect(write(cashier, close)).resolves.toBe(shiftId);
});

it("DEC-ERP-701 conserva a aprovação externa no cofre para o titular sem autorização", async () => {
  const { t, cashier, manager, shiftId, write } = await fixture();
  const close = { action: "close" as const, shiftId, destination: "safe" as const, cashCents: 10000, reference: "LC-701" };
  await expect(write(cashier, { ...close, soloClose: true })).rejects.toThrow("client_forbidden");
  await write(cashier, close);
  await expect(t.query(workspace, cashier.scope)).resolves.toMatchObject({
    canOpen: false, canConfirmSoloSafe: false, shift: { status: "closing" },
  });
  const confirm = { action: "confirm" as const, shiftId, destination: "safe" as const, cashCents: 10000 };
  await expect(write(cashier, confirm)).rejects.toThrow("client_forbidden");
  await write(manager, confirm);
  const { shift } = await t.query(workspace, cashier.scope);
  expect(shift?.status).toBe("closed");
  expect(shift?.transfers[0]).toMatchObject({ confirmed: { actor: manager.actor } });
  expect(shift?.transfers[0].soloShift).toBeUndefined();
});

it("DEC676 retorna só o nome do responsável para quem pode consultar o Caixa da unidade", async () => {
  const { t, cashier, next, manager, courier, shiftId } = await fixture();
  expect(await t.query(headerShiftOwner, next.scope)).toBe("Lúcia");
  expect(await t.query(headerShiftOwner, manager.scope)).toBe("Lúcia");
  expect(await t.query(headerShiftOwner, cashier.scope)).toBeNull();
  expect(await t.query(workspace, manager.scope)).toMatchObject({ shift: { _id: shiftId }, otherShiftOwner: "Lúcia" });
  expect((await t.query(workspace, cashier.scope)).otherShiftOwner).toBeNull();
  await expect(t.query(headerShiftOwner, courier.scope)).rejects.toThrow("client_forbidden");
  await expect(t.query(headerShiftOwner, { ...next.scope, unit: "filial" })).rejects.toThrow("client_forbidden");
  await t.run(ctx => ctx.db.patch(shiftId, { status: "closed" }));
  expect(await t.query(headerShiftOwner, next.scope)).toBeNull();
});

it.each([
  { sequence: "repasse primeiro", firstDestination: "handoff" },
  { sequence: "cofre primeiro", firstDestination: "safe" },
] as const)("DEC683 registra as pendências e só abre o turno após as duas confirmações ($sequence)", async ({ firstDestination }) => {
  const { t, cashier, next, manager, shiftId, write } = await fixture();
  const dueAt = Date.UTC(2026, 10, 25, 20);
  const task = { title: "  Anexar comprovante do Pix  ", responsibleId: next.id, dueAt };
  const close = {
    action: "close" as const, shiftId, destination: "handoff" as const, cashCents: 10000,
    recipientId: next.id, openingCents: 8000, reference: "LC-683",
  };
  await expect(write(cashier, { ...close, handoffTasks: [{ ...task, responsibleId: manager.id }] }))
    .rejects.toThrow("cash_shift_handoff_tasks");
  await expect(write(cashier, { ...close, handoffTasks: [{ ...task, title: "" }] }))
    .rejects.toThrow("cash_shift_handoff_tasks");
  await expect(write(cashier, { ...close, destination: "safe", handoffTasks: [task] }))
    .rejects.toThrow("cash_shift_handoff_tasks");
  const request = { ...cashier.scope, ...close, operationId: nonce(683), handoffTasks: [
    task, { title: "Conferir protocolo", dueAt, responsibleId: cashier.id },
  ] };
  await expect(t.mutation(change, request)).resolves.toBe(shiftId);
  await expect(t.mutation(change, request)).resolves.toBe(shiftId);
  await expect(t.mutation(change, { ...request, handoffTasks: [] })).rejects.toThrow("cash_shift_conflict");

  const tasks = [
    { title: "Anexar comprovante do Pix", responsible: next.actor, dueAt },
    { title: "Conferir protocolo", responsible: cashier.actor, dueAt },
  ];
  const incoming = await t.query(workspace, next.scope);
  expect(incoming.shift).toMatchObject({ status: "closing", transfers: [{ tasks }, { destination: "safe" }] });
  expect(incoming.receivedHandoff).toBeUndefined();
  const accept = { action: "confirm" as const, shiftId, destination: "handoff" as const, cashCents: 8000 };
  await expect(write(manager, accept)).rejects.toThrow("client_forbidden");
  for (const cashCents of [7900, 8100]) {
    await expect(write(next, { ...accept, cashCents })).rejects.toThrow("cash_shift_mismatch");
  }
  const handoff = { operator: next, args: accept };
  const safe = { operator: manager, args: { ...accept, destination: "safe" as const, cashCents: 2000 } };
  const [first, second] = firstDestination === "handoff" ? [handoff, safe] : [safe, handoff];
  await write(first.operator, first.args);

  const waiting = await t.query(workspace, next.scope);
  expect(waiting.shift).toMatchObject({ _id: shiftId, status: "closing", owner: cashier.actor });
  expect(waiting.shift?.transfers.find(item => item.destination === first.args.destination)?.confirmed?.actor)
    .toEqual(first.operator.actor);
  expect(waiting.shift?.transfers.find(item => item.destination === second.args.destination)?.confirmed)
    .toBeUndefined();
  expect(waiting.shift?.transfers.find(item => item.destination === "handoff")?.tasks).toEqual(tasks);
  expect(waiting.receivedHandoff).toBeUndefined();

  await write(second.operator, second.args);
  const after = await t.query(workspace, next.scope);
  expect(after.shift).toMatchObject({ previousShiftId: shiftId, status: "open", owner: next.actor, openingCents: 8000 });
  expect(after.receivedHandoff).toEqual({ from: cashier.actor, tasks });
  const origin = await t.query(workspace, cashier.scope);
  expect(origin.receivedHandoff).toBeUndefined();
  expect(origin.shift).toMatchObject({ _id: shiftId, status: "closed", transfers: [{ tasks }, { destination: "safe" }] });
});

it("DEC660 estorna uma única vez sem editar o original e preserva o saldo da gaveta", async () => {
  const { t, cashier, manager, shiftId, write } = await fixture();
  await t.mutation(api.operations.accounting.saveAccount, { ...manager.scope, action: "initialize", operationId: nonce(71) });
  const options = await t.query(manualOptions, cashier.scope);
  const drawer = options.financial.find(account => account.name === "Dinheiro")!;
  const category = options.classifications.find(account => account.name === "Taxas de recebimento")!;
  const movementId = await t.mutation(manualMovement, { ...cashier.scope, shiftId, operationId: nonce(72), operation: "out", cents: 2000,
    from: { id: drawer.id, version: drawer.version }, classification: { id: category.id, version: category.version }, reference: "Taxa registrada duas vezes" });
  expect((await t.query(workspace, cashier.scope)).ledger?.expectedCents).toBe(8000);
  expect(await t.query(manualReversal, { ...manager.scope, movementId })).toBeNull();
  expect(await t.query(manualReversal, { ...cashier.scope, movementId })).toEqual({ shiftId });
  const data = { ...cashier.scope, movementId, shiftId, reason: "Lançamento duplicado", operationId: nonce(73) };
  const before = await t.run(ctx => ctx.db.get(movementId));
  const reversalId = await t.mutation(reverseManual, data);
  await expect(t.mutation(reverseManual, data)).resolves.toBe(reversalId);
  await expect(t.mutation(reverseManual, { ...data, operationId: nonce(74) })).rejects.toThrow("cash_movement_already_reversed");
  await expect(t.mutation(reverseManual, { ...data, movementId: reversalId, operationId: nonce(75) })).rejects.toThrow("client_forbidden");
  expect(await t.run(ctx => ctx.db.get(movementId))).toEqual(before);
  expect(await t.run(ctx => ctx.db.get(reversalId))).toMatchObject({ reversalOf: movementId, drawerDeltaCents: 2000, to: { id: drawer.id }, classification: { id: category.id } });
  const ledger = (await t.query(workspace, cashier.scope)).ledger;
  expect(ledger?.expectedCents).toBe(10000);
  const row = ledger!.rows.find(item => item.reversalOf === movementId)!;
  expect(row).toMatchObject({ cents: 2000, name: "Estorno de lançamento avulso", method: "cash" });
  expect(await t.query(origin, { ...cashier.scope, shiftId, origin: row.origin })).toMatchObject({
    reversalLink: { direction: "original", title: "Saída avulsa", reference: "Taxa registrada duas vezes" },
  });
  await write(cashier, { action: "close", shiftId, cashCents: 10000, destination: "deposit", reference: "DEP-660" });
});

it("DEC659 separa contas e classifica entradas e saídas sem contar o cofre na gaveta", async () => {
  const { t, cashier, manager, next, shiftId, write } = await fixture();
  const configure = (action: "initialize" | "initialize_cash_plan", operation: number) =>
    t.mutation(api.operations.accounting.saveAccount, { ...manager.scope, action, operationId: nonce(operation) });
  await configure("initialize", 51);
  await expect(t.mutation(api.operations.accounting.saveAccount, { ...cashier.scope, action: "initialize_cash_plan", operationId: nonce(52) }))
    .rejects.toThrow("client_forbidden");
  await configure("initialize_cash_plan", 53);
  await configure("initialize_cash_plan", 54);
  const choices = await t.query(manualOptions, cashier.scope);
  const find = (rows: typeof choices.financial, name: string) => {
    const row = rows.find(item => item.name === name)!;
    return { id: row.id, version: row.version };
  };
  const energy = find(choices.classifications, "Energia elétrica");
  const sales = find(choices.classifications, "Receitas de vendas");
  const safe = find(choices.financial, "Cofre da Matriz");
  const drawer = find(choices.financial, "Dinheiro");
  const bank = find(choices.financial, "Sicoob");
  expect(choices.financial.map(row => row.name)).not.toContain("Diferenças a apurar");
  expect(choices.financial.map(row => row.name)).not.toContain("A receber — Sipag");
  const outgoing = { shiftId, operation: "out" as const, cents: 3200, from: safe, classification: energy, reference: "Conta de energia", operationId: nonce(55) };
  const debit = await t.mutation(manualMovement, { ...cashier.scope, ...outgoing });
  await expect(t.mutation(manualMovement, { ...cashier.scope, ...outgoing })).resolves.toBe(debit);
  await expect(t.mutation(manualMovement, { ...cashier.scope, ...outgoing, operationId: nonce(56), classification: sales }))
    .rejects.toThrow("cash_movement_accounts");
  expect((await t.query(workspace, cashier.scope)).ledger?.expectedCents).toBe(10000);
  const transfer = { shiftId, operation: "transfer" as const, cents: 1850, from: drawer, to: safe, reference: "Reforço de cofre", operationId: nonce(57) };
  await expect(t.mutation(manualMovement, { ...next.scope, ...transfer })).rejects.toThrow("client_forbidden");
  await expect(t.mutation(manualMovement, { ...manager.scope, ...transfer })).rejects.toThrow("client_forbidden");
  await expect(t.mutation(manualMovement, { ...cashier.scope, ...transfer, to: drawer })).rejects.toThrow("cash_movement_accounts");
  await t.mutation(manualMovement, { ...cashier.scope, ...transfer });
  await t.mutation(manualMovement, { ...cashier.scope, shiftId, operation: "in", cents: 8500, to: bank,
    classification: sales, operationId: nonce(61) });
  await expect(t.mutation(manualMovement, { ...cashier.scope, ...transfer, cents: 10000, operationId: nonce(58) })).rejects.toThrow("cash_movement_balance");
  const data = await t.query(workspace, cashier.scope);
  expect(data.ledger?.expectedCents).toBe(8150);
  expect(data.ledger?.rows.filter(row => row.origin.kind === "manual")).toMatchObject([
    { cents: -3200, method: "movement", destination: "Cofre da Matriz · Energia elétrica" },
    { cents: -1850, method: "cash", destination: "Dinheiro → Cofre da Matriz" },
    { cents: 8500, method: "movement", destination: "Sicoob · Receitas de vendas" },
  ]);
  await t.mutation(api.operations.accounting.saveAccount, { ...manager.scope, action: "save", operationId: nonce(59), id: energy.id,
    expectedVersion: energy.version, code: "302", name: "Energia elétrica", kind: "expense", planGroup: "fixed", active: false, reason: "Conta retirada de uso" });
  expect((await t.query(manualOptions, cashier.scope)).classifications.some(row => row.id === energy.id)).toBe(false);
  expect((await t.run(ctx => ctx.db.get(debit)))?.classification?.name).toBe("Energia elétrica");
  await write(cashier, { action: "close", shiftId, cashCents: 8150, destination: "safe", reference: "CF-659" });
  await expect(t.mutation(manualMovement, { ...cashier.scope, ...transfer, operationId: nonce(60) })).rejects.toThrow("cash_shift_conflict");
});

it("DEC655 projeta destinos sem misturar dinheiro, confirma repasse só para gerente e não duplica na repetição", async () => {
  const { t, cashier, manager, next, shiftId } = await fixture();
  const { accountId, at } = await t.run(async ctx => {
    const shift = (await ctx.db.get(shiftId))!;
    const at = shift.opened.at;
    const accountId = await ctx.db.insert("financialAccounts", {
      name: "Banco do Brasil — Conta Pix", code: "009", kind: "movement", active: true, version: 1,
      reservedCodes: [], created: { at, actor: manager.actor }, updated: { at, actor: manager.actor },
    });
    const pedidoId = await ctx.db.insert("pedidos", {
      unit: "matriz", numero: "000031", canalOrigem: "balcao", modalidadeAtendimento: "retirada",
      status: "entregue", statusEntidade: "ativo", totalBruto: 59, totalLiquido: 59,
      operadorAberturaId: cashier.id, operadorAberturaNomeSnapshot: cashier.actor.name,
      dataAbertura: new Date(at).toISOString(),
    });
    const order = { kind: "presencial", pedidoId };
    const orderKey = "pdv:" + pedidoId;
    const fact = { at, actor: cashier.actor };
    const account = { id: accountId, name: "Banco do Brasil — Conta Pix", code: "009", version: 1 };
    const after = { order, orderKey, receipt: { method: "pix", amountCents: 1900, account, fact },
      supplements: [{ method: "debit", amountCents: 4000, terminal: "Cielo", fact }] };
    await ctx.db.insert("orderFinancialEvents", { unit: "matriz", orderKey, action: "receive", actor: cashier.actor,
      at, version: 1, before: "null", after: JSON.stringify(after) });
    return { accountId, at };
  });
  const ledger = await t.query(workspace, manager.scope);
  expect(ledger.ledger?.balanceCents).toBe(10000);
  expect(ledger.ledger?.rows.find(row => row.method === "pix")).toMatchObject({
    destination: "Banco do Brasil — Conta Pix", account: { id: accountId, code: "009" }, paymentMethod: "pix", paymentReceipt: { index: 0, amountCents: 1900, at },
  });
  const card = ledger.ledger?.rows.find(row => row.method === "debit");
  expect(card).toMatchObject({ terminal: "Cielo", cents: 4000, paymentMethod: "debit", paymentReceipt: { index: 1, amountCents: 4000, at } });
  expect(card?.payout).toBeUndefined();
  const args = { shiftId, sourceKey: card!.key, accountId, accountVersion: 1, netCents: 3900, settledDay: storeDay(at), reference: "TRX-031" };
  await expect(t.mutation(recordPayout, { ...cashier.scope, ...args })).rejects.toThrow("client_forbidden");
  const id = await t.mutation(recordPayout, { ...manager.scope, ...args });
  await expect(t.mutation(recordPayout, { ...manager.scope, ...args })).resolves.toBe(id);
  await expect(t.mutation(recordPayout, { ...manager.scope, ...args, netCents: 3800 })).rejects.toThrow("cash_shift_conflict");
  const day = await t.query(dayLedger, { ...manager.scope, day: storeDay(at) });
  expect(day.rows.filter(row => row.method === "bank")).toMatchObject([{ cents: 3900, destination: "Banco do Brasil — Conta Pix" }]);
  expect(day.rows.find(row => row.method === "debit")?.payout?.reference).toBe("TRX-031");
  expect(await t.query(dayLedger, { ...next.scope, day: storeDay(at) })).toEqual({ rows: [], limited: true });
});

describe("DEC656 Rateio no fechamento", () => {
  it("rateia uma falta entre quebra e apuração por colaborador após aprovação", async () => {
    const { t, cashier, next, manager, shiftId, write } = await fixture();
    const request = { action: "request_difference" as const, shiftId, cashCents: 9300, expectedCents: 10000,
      reference: "Falta confirmada na recontagem" };
    const close = { action: "close" as const, shiftId, cashCents: 9300, destination: "deposit" as const, reference: "DEP-656" };
    await expect(write(cashier, { ...request, differenceLines: [{ preset: "shortage", cents: 600 }] }))
      .rejects.toThrow("cash_shift_difference_total");
    await write(cashier, { ...request, differenceLines: [
      { preset: "shortage", cents: 400 }, { preset: "employee", employeeId: next.id, cents: 300 },
    ] });
    const review = (await t.query(workspace, manager.scope)).shift!.differenceReview!;
    const approval = { action: "approve_difference" as const, shiftId, differenceId: review.id };
    await expect(write(cashier, { ...close, differenceId: review.id })).rejects.toThrow("cash_shift_mismatch");
    await expect(write(cashier, approval)).rejects.toThrow("client_forbidden");
    await write(manager, approval);
    const approved = await t.query(workspace, cashier.scope);
    expect(approved.shift?.differenceReview?.approved?.actor).toEqual(manager.actor);
    expect(approved.ledger?.expectedCents).toBe(10000);
    expect(approved.ledger?.rows.filter(row => row.origin.kind === "difference")).toEqual([]);
    await expect(write(cashier, { ...close, cashCents: 9200, differenceId: review.id })).rejects.toThrow("cash_shift_mismatch");
    await write(cashier, { ...close, differenceId: review.id });
    const closed = await t.query(workspace, cashier.scope);
    expect(closed.shift?.status).toBe("closed");
    expect(closed.ledger?.balanceCents).toBe(0);
    expect(closed.shift?.transfers[0].amountCents).toBe(9300);
    expect(closed.ledger?.rows.filter(row => row.origin.kind === "difference")).toMatchObject([
      { cents: -400, destination: "Quebras de caixa" },
      { cents: -300, destination: "Diferenças a apurar", employee: next.actor.name },
    ]);
  });

  it("usa conta de receita existente, invalida revisão substituída e arquiva ao recontar", async () => {
    const { t, cashier, manager, shiftId, write } = await fixture();
    const accountId = await t.run(async ctx => {
      const fact = (await ctx.db.get(shiftId))!.opened;
      return ctx.db.insert("financialAccounts", { name: "Receitas diversas", code: "9.90", kind: "revenue",
        active: true, version: 1, reservedCodes: ["9.90"], created: fact, updated: fact });
    });
    const request = { action: "request_difference" as const, shiftId, cashCents: 10700, expectedCents: 10000,
      reference: "Sobra confirmada", differenceLines: [{ preset: "surplus" as const, cents: 300 },
        { accountId, accountVersion: 1, cents: 400 }] };
    await write(cashier, request);
    const first = (await t.query(workspace, manager.scope)).shift!.differenceReview!;
    await write(cashier, { ...request, differenceId: first.id, reference: "Sobra confirmada na segunda contagem" });
    await expect(write(manager, { action: "approve_difference", shiftId, differenceId: first.id })).rejects.toThrow("cash_shift_conflict");
    const current = (await t.query(workspace, manager.scope)).shift!.differenceReview!;
    await write(manager, { action: "approve_difference", shiftId, differenceId: current.id });
    await write(cashier, { action: "close", shiftId, cashCents: 10700, differenceId: current.id, destination: "safe", reference: "CF-656" });
    const closing = await t.query(workspace, manager.scope);
    expect(closing.ledger?.rows.filter(row => row.origin.kind === "difference")).toMatchObject([
      { cents: 300, destination: "Sobras de caixa" }, { cents: 400, destination: "Receitas diversas" },
    ]);
    expect(closing.shift?.differenceReview?.lines[1].account?.id).toBe(accountId);
    await write(cashier, { action: "cancel", shiftId, reference: "Recontar antes de lacrar" });
    const reopened = await t.query(workspace, cashier.scope);
    expect(reopened.ledger?.balanceCents).toBe(10000);
    expect(reopened.ledger?.rows.filter(row => row.origin.kind === "difference")).toEqual([]);
    expect(reopened.shift?.recounts?.[0].difference).toMatchObject({ id: current.id, approved: { actor: manager.actor } });
  });
});

describe("DEC603 Caixa do turno", () => {
  it("mantém o PC no histórico, inclui cada recebimento e encerra após repasse e cofre", async () => {
    const { t, cashier, next, manager, courier, shiftId, write } = await fixture();
    const settlement = await t.run(async ctx => {
      const shift = (await ctx.db.get(shiftId))!;
      const pedidoId = await ctx.db.insert("pedidos", {
        unit: "matriz", numero: "000028", canalOrigem: "balcao", modalidadeAtendimento: "delivery",
        status: "entregue", statusEntidade: "ativo", totalBruto: 55, totalLiquido: 55,
        operadorAberturaId: cashier.id, operadorAberturaNomeSnapshot: cashier.actor.name,
        dataAbertura: new Date(shift.opened.at).toISOString(),
      });
      const order = { kind: "presencial" as const, pedidoId };
      const orderKey = "pdv:" + pedidoId;
      const at = shift.opened.at;
      const initial = { order, unit: "matriz", orderKey, version: 0, state: "pending", updatedAt: at };
      const fund = { amountCents: 1000, courierId: courier.id, fact: { at, actor: cashier.actor } };
      const funded = { ...initial, fund, settlementPending: true };
      const cash = { method: "cash", amountCents: 4000, courierId: courier.id, fact: { at, actor: courier.actor } };
      const pix = { method: "pix", amountCents: 1500, courierId: courier.id, fact: { at, actor: courier.actor } };
      const paid = { ...funded, receipt: cash, supplements: [pix] };
      await ctx.db.insert("orderFinancialEvents", { unit: "matriz", orderKey, action: "fund_delivered", actor: cashier.actor,
        at, version: 1, before: JSON.stringify(initial), after: JSON.stringify(funded) });
      await ctx.db.insert("orderFinancialEvents", { unit: "matriz", orderKey, action: "receive", actor: courier.actor,
        at, version: 2, before: JSON.stringify(funded), after: JSON.stringify(paid) });
      return { orderKey, at, paid };
    });
    const inTransit = await t.query(workspace, cashier.scope);
    expect(inTransit.ledger?.rows).toEqual(expect.arrayContaining([expect.objectContaining({ name: "Troco de PC entregue", cents: -1000 })]));
    await expect(write(cashier, { action: "close", shiftId, cashCents: 9000, destination: "safe", reference: "LC-01" }))
      .rejects.toThrow("cash_shift_pending");
    await t.run(async ctx => {
      const { orderKey, at, paid } = settlement;
      const firstCount = { ...paid, checked: { cashCents: 4500, differenceCents: -500, fact: { at, actor: cashier.actor } } };
      await ctx.db.insert("orderFinancialEvents", { unit: "matriz", orderKey, action: "check", actor: cashier.actor,
        at, version: 3, before: JSON.stringify(paid), after: JSON.stringify(firstCount) });
      await ctx.db.insert("orderFinancialEvents", { unit: "matriz", orderKey, action: "present", actor: courier.actor,
        at, version: 4, before: JSON.stringify(firstCount), after: JSON.stringify(paid) });
      const checked = { ...paid, settlementPending: false, checked: { cashCents: 5000, differenceCents: 0, fact: { at, actor: cashier.actor } } };
      await ctx.db.insert("orderFinancialEvents", { unit: "matriz", orderKey, action: "check", actor: cashier.actor,
        at, version: 5, before: JSON.stringify(paid), after: JSON.stringify(checked) });
    });
    const display = await t.query(workspace, cashier.scope);
    expect(display.ledger).toMatchObject({ expectedCents: 14000, custodyCents: 0, pendingCount: 0 });
    expect(display.ledger!.rows.map(({ cents, method }) => [method, cents]))
      .toEqual([["cash", 10000], ["pix", 1500], ["cash", 3500], ["cash", 500]]);
    const day = await t.query(dayLedger, { ...cashier.scope, day: storeDay(settlement.at) });
    expect(day.rows.map(({ name }) => name)).not.toContain("Troco de PC recebido");
    expect(day.rows.map(({ name }) => name)).not.toContain("Troco de PC entregue");
    expect(await t.run(ctx => ctx.db.query("orderFinancialEvents").collect())).toHaveLength(5);
    await expect(write(cashier, { action: "close", shiftId, cashCents: 13999, destination: "safe", reference: "LC-01" }))
      .rejects.toThrow("cash_shift_mismatch");
    await write(cashier, { action: "close", shiftId, cashCents: 14000, destination: "handoff", recipientId: next.id, openingCents: 10000, reference: "LC-01" });
    await expect(t.run(ctx => assertDrawerAvailable(ctx, "matriz"))).rejects.toThrow("cash_shift_in_closing");
    await expect(write(manager, { action: "confirm", shiftId, destination: "handoff", cashCents: 10000 })).rejects.toThrow("client_forbidden");
    await write(next, { action: "confirm", shiftId, destination: "handoff", cashCents: 10000 });
    expect((await t.query(workspace, cashier.scope)).ledger?.balanceCents).toBe(4000);
    expect((await t.query(workspace, next.scope)).shift?.status).toBe("closing");
    await write(manager, { action: "confirm", shiftId, destination: "safe", cashCents: 4000 });
    const ended = await t.query(workspace, cashier.scope);
    expect(ended.shift?.status).toBe("closed");
    expect(ended.ledger?.balanceCents).toBe(0);
    expect((await t.query(workspace, next.scope)).shift).toMatchObject({ status: "open", openingCents: 10000, previousShiftId: shiftId });
  });

  it("exige comprovante para depósito e permite recontar antes de confirmar o cofre", async () => {
    const { t, cashier, shiftId, write } = await fixture();
    await expect(write(cashier, { action: "close", shiftId, cashCents: 10000, destination: "deposit" }))
      .rejects.toThrow("cash_shift_reference");
    await write(cashier, { action: "close", shiftId, cashCents: 10000, destination: "safe", reference: "LC-99" });
    await write(cashier, { action: "cancel", shiftId, reference: "Recontagem" });
    expect((await t.query(workspace, cashier.scope)).shift?.recounts?.[0]?.reason).toBe("Recontagem");
    await write(cashier, { action: "close", shiftId, cashCents: 10000, destination: "deposit", reference: "DEP-138" });
    const result = await t.query(workspace, cashier.scope);
    expect(result.shift).toMatchObject({ status: "closed", transfers: [{ destination: "deposit", reference: "DEP-138" }] });
    expect(result.ledger?.balanceCents).toBe(0);
  });
});
