import { confirmFixtureOrder } from "./testConferenceFlow";
import type { TestConvex } from "convex-test";
import type { FunctionArgs as DispatchFunctionArgs } from "convex/server";
import { anyApi, makeFunctionReference, type ApiFromModules } from "convex/server";
import type * as mediaModule from "./reasonMedia";
import type { ReasonMediaScope } from "./reasonMediaContracts";
import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import { dispatchKey } from "./dispatchContracts";
import { deliveryPeriod, storeDay } from "./deliveryFilterContracts";
const modules = {
  "./http.ts": () => import("../http"),
  "./operations/reasonMedia.ts": () => import("./reasonMedia"),
  "./operations/baskets.ts": () => import("./baskets"),
  "./operations/fulfillment.ts": () => import("./fulfillment"),
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./operators/manage.ts": () => import("../operators/manage"),
  "./operations/dispatch.ts": () => import("./dispatch"),
  "./operations/deliverySachets.ts": () => import("./deliverySachets"),
  "./operations/cashShift.ts": () => import("./cashShift"),
  "./operations/paperPreparation.ts": () => import("./paperPreparation"),
  "./production/stations.ts": () => import("../production/stations"),
  "./catalog/preparation.ts": () => import("../catalog/preparation"),
  "./operations/deliveryCorrections.ts": () => import("./deliveryCorrections"),
  "./operations/commissions.ts": () => import("./commissions"),
  "./operations/finance.ts": () => import("./finance"),
  "./operations/terminals.ts": () => import("./terminals"),
  "./operations/deliveryPaymentSettings.ts": () => import("./deliveryPaymentSettings"),
  "./operations/deliveryPix.ts": () => import("./deliveryPix"),
  "./catalog/customerContexts.ts": () => import("../catalog/customerContexts"),
  "./catalog/bag.ts": () => import("../catalog/bag"),
  "./catalog/delivery.ts": () => import("../catalog/delivery"),
  "./catalog/requests.ts": () => import("../catalog/requests"),
  "./catalog/attendanceOrders.ts": () => import("../catalog/attendanceOrders"),
  "./catalog/tracking.ts": () => import("../catalog/tracking"),
  "./dashboard/summary.ts": () => import("../dashboard/summary"),
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");
const mediaApi = (
  anyApi as unknown as ApiFromModules<{
    "operations/reasonMedia": typeof mediaModule;
  }>
).operations.reasonMedia;
const paginationOpts = { numItems: 2, cursor: null };
async function fixture({ withTerminal = true } = {}) {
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
  if (withTerminal) {
    const fact = { at: Date.now(), actor: { operatorId: manager.id, name: "Manager", role: "gerente" } };
    await t.run(async ctx => {
      for (const [index, holder] of [courier, other].entries()) {
        await ctx.db.insert("paymentTerminals", {
          unit: "matriz", name: `Sipag ${index}`, brand: "Sipag", terminalNumber: String(index),
          active: true, version: 1, holderId: holder.id, holderName: `Courier ${index}`, issued: fact, updated: fact,
        });
      }
    });
  }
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

async function submitCatalogDelivery(f: Awaited<ReturnType<typeof fixture>>, solo = false) {
  const credential = nonce(40);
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
      ...(solo ? { subcategory: "Tradicionais" } : {}),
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
  return { credential, submitted, order };
}

it("DEC-ERP-701 conduz o pedido, sachês, acerto e cofre pela mesma sessão autorizada", async () => {
  const f = await fixture({ withTerminal: false });
  const operator = await f.operator("Caixa solo", "caixa", 701, ["matriz", "filial-1"]);
  const owner = await f.operator("Dono para autorizações", "proprietario", 702, ["matriz", "filial-1"]);
  const { credential, unit } = operator.scope;
  const scope = { credential, unit };
  const admin = { credential: owner.scope.credential, unit };
  const grantArgs: Pick<DispatchFunctionArgs<typeof api.production.stations.save>, "operatorRef" | "stations" | "functions"> = {
    operatorRef: operator.id, stations: ["tradicionais", "separacao"],
    functions: ["atendente", "producao", "separacao", "delivery"],
  };
  await expect(f.t.mutation(api.production.stations.save, {
    ...scope, ...grantArgs, soloShiftAuthorized: true, expectedVersion: 0, requestId: nonce(7010),
  })).rejects.toThrow();
  await f.t.mutation(api.production.stations.save, {
    ...admin, ...grantArgs, expectedVersion: 0, requestId: nonce(7011),
  });
  await f.t.mutation(api.production.stations.save, {
    ...admin, ...grantArgs, unit: "filial-1", soloShiftAuthorized: true, expectedVersion: 0, requestId: nonce(7012),
  });
  const shift = api.operations.cashShift;
  const shiftId = await f.t.mutation(shift.change, { ...scope, action: "open", cashCents: 1000, operationId: nonce(7013) });
  const close = { ...scope, shiftId, action: "close" as const, destination: "safe" as const, soloClose: true, reference: "Lacre 701" };
  await expect(f.t.mutation(shift.change, { ...close, cashCents: 1000, operationId: nonce(7014) })).rejects.toThrow("client_forbidden");
  expect((await f.t.query(shift.workspace, scope)).soloShiftAuthorized).toBe(false);

  await f.t.mutation(api.operations.deliverySachets.saveSettings, {
    ...admin, settings: { mayonnaise: { perSnack: 1, costTenThousandths: 1200 }, ketchup: { perSnack: 0, costTenThousandths: 0 } },
  });
  const { order, submitted } = await submitCatalogDelivery(f, true);
  const orderScope = { ...scope, order };
  const route = { ...orderScope, mode: "delivery" as const };
  const atendimento = { ...orderScope, mode: "atendimento" as const };
  const accepted = await f.t.mutation(api.catalog.attendanceOrders.accept, {
    ...scope, mode: "atendimento", requestId: submitted.requestId, expectedVersion: 1,
  });
  let operation = 7020;
  const next = () => nonce(++operation);
  const terminal = api.operations.terminals.change;
  const { id: terminalId } = await f.t.mutation(terminal, {
    ...admin, action: "save", identity: { name: "Maquineta 701", terminalNumber: "701", brand: "Sipag", active: true },
    expectedVersion: 0, operationId: next(),
  });
  const paperStep = async (
    action: DispatchFunctionArgs<typeof api.operations.paperPreparation.change>["action"],
    checkItem = false,
  ) => {
    const paper = (await f.t.query(api.operations.paperPreparation.detail, orderScope))!;
    return f.t.mutation(api.operations.paperPreparation.change, {
      ...orderScope, action, expectedVersion: paper.version, signature: paper.signature, operationId: next(),
      ...(checkItem ? { key: paper.items[0].key, checked: true } : {}),
    });
  };
  await paperStep("check", true);
  await paperStep("send");
  expect((await f.t.run(ctx => ctx.db.get(accepted.orderId)))?.workItems?.[0]?.state).toBe("complete");
  await paperStep("claim");
  await paperStep("receive", true);
  await f.t.mutation(api.operations.dispatch.change, {
    ...atendimento, action: "assign", courierId: operator.id, expectedVersion: 0, operationId: next(),
  });
  await paperStep("release");
  const detail = () => f.t.query(api.operations.dispatch.detail, atendimento);
  expect((await detail()).sachets).toMatchObject({ canPrepare: false, canCheck: true });
  const prepare = {
    ...orderScope, action: "prepare" as const, dispatchVersion: 1, version: 0,
    counts: { mayonnaise: 1, ketchup: 0 }, refused: { mayonnaise: false, ketchup: false },
  };
  const sachets = api.operations.deliverySachets.updateChecklist;
  await expect(f.t.mutation(sachets, prepare)).rejects.toThrow("client_forbidden");

  await f.t.mutation(api.production.stations.save, {
    ...admin, ...grantArgs, soloShiftAuthorized: true, expectedVersion: 1, requestId: nonce(7015),
  });
  expect(await detail()).toMatchObject({ soloShiftCourier: true, sachets: { canPrepare: true, canCheck: true } });
  await f.t.mutation(sachets, prepare);
  const confirmSachets = { ...orderScope, action: "confirm" as const, dispatchVersion: 1, version: 1 };
  await f.t.mutation(api.production.stations.save, {
    ...admin, ...grantArgs, soloShiftAuthorized: false, expectedVersion: 2, requestId: nonce(7016),
  });
  await expect(f.t.mutation(sachets, confirmSachets)).rejects.toThrow("client_forbidden");
  await f.t.mutation(api.production.stations.save, {
    ...admin, ...grantArgs, soloShiftAuthorized: true, expectedVersion: 3, requestId: nonce(7017),
  });
  await f.t.mutation(sachets, confirmSachets);
  await f.t.mutation(terminal, {
    ...scope, terminalId, action: "issue", courierId: operator.id, expectedVersion: 1, operationId: next(),
  });
  await f.t.mutation(terminal, { ...scope, terminalId, action: "accept", expectedVersion: 2, operationId: next() });
  const dispatch = api.operations.dispatch.change;
  await f.t.mutation(dispatch, { ...route, action: "depart", expectedVersion: 1, operationId: next() });
  await f.t.mutation(api.operations.finance.change, {
    ...route, action: "receive", expectedVersion: 0, operationId: next(),
    payment: { method: "cash", tenderCents: submitted.totalCents, changeCents: 0 },
  });
  await f.t.mutation(dispatch, { ...route, action: "deliver", expectedVersion: 2, operationId: next(), paidConfirmation: true });
  await f.t.mutation(dispatch, { ...route, action: "return_store", expectedVersion: 3, operationId: next() });
  await f.t.mutation(terminal, {
    ...scope, terminalId, action: "request_return", settlementOrder: order, expectedVersion: 3, operationId: next(),
  });
  await f.t.mutation(terminal, {
    ...scope, terminalId, action: "return", settlementOrder: order, expectedVersion: 4, operationId: next(),
  });
  const finance = api.operations.finance;
  const cashOrder = { ...orderScope, mode: "caixa" as const };
  const beforePresent = await f.t.query(finance.detail, cashOrder);
  await f.t.mutation(finance.change, {
    ...route, action: "present", expectedVersion: beforePresent.record!.version,
    operationId: next(), cashCents: submitted.totalCents,
  });
  const beforeCheck = await f.t.query(finance.detail, cashOrder);
  await f.t.mutation(finance.change, {
    ...cashOrder, action: "check", expectedVersion: beforeCheck.record!.version,
    operationId: next(), cashCents: submitted.totalCents,
  });
  const expectedCents = 1000 + submitted.totalCents;
  await expect(f.t.mutation(shift.change, {
    ...scope, action: "close", destination: "handoff", shiftId, cashCents: expectedCents,
    openingCents: 1000, recipientId: operator.id, reference: "Repasse", operationId: next(),
  })).rejects.toThrow("cash_shift_recipient");
  await expect(f.t.mutation(shift.change, {
    ...close, ...admin, cashCents: expectedCents, operationId: next(),
  })).rejects.toThrow("client_forbidden");
  const request = { ...close, cashCents: expectedCents, operationId: next() };
  await expect(f.t.mutation(shift.change, request)).resolves.toBe(shiftId);
  await expect(f.t.mutation(shift.change, request)).resolves.toBe(shiftId);
  await expect(f.t.query(shift.workspace, scope)).resolves.toMatchObject({
    canOpen: true, shift: { status: "closed", transfers: [{ destination: "safe", soloShift: true,
      amountCents: expectedCents, confirmed: { actor: { operatorId: operator.id } } }] },
  });
  const { record } = await f.t.query(finance.detail, cashOrder);
  expect(record).toMatchObject({ state: "finalized",
    presented: { fact: { actor: { operatorId: operator.id } } },
    checked: { fact: { actor: { operatorId: operator.id } } },
  });
  expect(await f.t.run(ctx => ctx.db.query("deliverySachetMovements").collect())).toMatchObject([{
    soloShift: true, quantityDelta: -1, prepared: { actor: { operatorId: operator.id } },
    confirmed: { actor: { operatorId: operator.id } },
  }]);
});

it("DEC594 bloqueia confirmação sem saldo quitado ou relato e mostra a falha no Acerto", async () => {
  const f = await fixture();
  await f.assign();
  const scope = { ...f.courier.scope, order: f.ref };
  await dispatchChange(f.t, {
    ...scope, action: "depart", expectedVersion: 1, operationId: nonce(5940),
  });
  const deliver = { ...scope, action: "deliver" as const, expectedVersion: 2, operationId: nonce(5941) };
  await expect(f.t.mutation(api.operations.dispatch.change, deliver)).rejects.toThrow("dispatch_payment_required");
  await expect(f.t.mutation(api.operations.dispatch.change, {
    ...deliver, paymentFailureNote: " ",
  })).rejects.toThrow("dispatch_invalid");
  expect(await f.t.query(api.operations.dispatch.detail, scope)).toMatchObject({
    selectedPayment: { method: "pix" },
    dispatch: { state: "en_route" },
    paymentProgress: { balanceCents: 3000 },
  });
  const paymentFailureNote = "Pix não confirmou na casa do cliente.";
  const input = { ...deliver, paymentFailureNote };
  const saved = await f.t.mutation(api.operations.dispatch.change, input);
  expect(saved).toMatchObject({ state: "delivered", paymentFailure: { note: paymentFailureNote } });
  expect(await f.t.mutation(api.operations.dispatch.change, input)).toEqual(saved);
  await f.t.mutation(api.operations.dispatch.change, {
    ...scope, action: "return_store", expectedVersion: 3, operationId: nonce(5942),
  });
  const rows = await f.t.query(api.operations.finance.settlementOutings, {
    unit: "matriz", credential: f.manager.scope.credential, paginationOpts,
  });
  expect(rows.page[0]?.orders[0]).toMatchObject({
    order: f.ref, balanceCents: 3000, paymentFailure: paymentFailureNote, completed: false,
  });
});

it("DEC593 registra a baixa real só na saída após ajuste e conferência do entregador", async () => {
  const f = await fixture();
  const apiSachets = api.operations.deliverySachets;
  const access = (operator: typeof f.manager) => ({ credential: operator.scope.credential, unit: "matriz" });
  const settings = {
    mayonnaise: { perSnack: 4, costTenThousandths: 1375 },
    ketchup: { perSnack: 1, costTenThousandths: 1000 },
  };
  await expect(f.t.mutation(apiSachets.saveSettings, { ...access(f.attendant), settings }))
    .rejects.toThrow("client_forbidden");
  await f.t.mutation(apiSachets.saveSettings, { ...access(f.manager), settings });
  const itemKey = await f.t.run(async (ctx) => {
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches", slug: "lanches", icon: "food", active: true, order: 1,
    });
    const produtoId = await ctx.db.insert("products", {
      categoryId, name: "Misto", description: "Teste", active: true, featured: false,
    });
    return ctx.db.insert("itensPedido", {
      pedidoId: f.ref.pedidoId, unit: "matriz", produtoId,
      nomeProdutoSnapshot: "Misto", categoriaProdutoSnapshot: "Lanches",
      precoProdutoSnapshot: 30, quantidade: 1, subtotal: 30,
      observacaoItem: "Sem ketchup", statusProducao: "pronto",
      statusEntidade: "ativo", dataAdicionado: new Date().toISOString(),
    });
  });
  await f.assign();
  const order = f.ref;
  const depart = { ...f.courier.scope, order, action: "depart" as const, expectedVersion: 1, operationId: nonce(5930) };
  const movements = () => f.t.run((ctx) => ctx.db.query("deliverySachetMovements").collect());
  await expect(dispatchChange(f.t, depart)).rejects.toThrow("dispatch_sachets_required");
  expect((await f.t.query(api.operations.dispatch.detail, { ...f.courier.scope, order })).sachets)
    .toMatchObject({ mayonnaise: { count: 4 }, ketchup: { count: 0, refused: true }, canCheck: true, canPrepare: false });
  const prepare = (version: number, mayonnaise: number, ketchup: number) => f.t.mutation(apiSachets.updateChecklist, {
    ...access(f.attendant), order, action: "prepare", dispatchVersion: 1, version,
    counts: { mayonnaise, ketchup }, refused: { mayonnaise: false, ketchup: false },
  });
  await expect(prepare(0, 4, 1)).rejects.toThrow("dispatch_sachets_invalid");
  await prepare(0, 4, 0);
  await expect(f.t.mutation(apiSachets.updateChecklist, {
    ...access(f.other), order, action: "confirm", dispatchVersion: 1, version: 1,
  })).rejects.toThrow("client_forbidden");
  await f.t.mutation(apiSachets.updateChecklist, {
    ...access(f.courier), order, action: "adjust", dispatchVersion: 1, version: 1,
  });
  await expect(dispatchChange(f.t, depart)).rejects.toThrow("dispatch_sachets_required");
  await prepare(2, 3, 0);
  await f.t.mutation(apiSachets.updateChecklist, {
    ...access(f.courier), order, action: "confirm", dispatchVersion: 1, version: 3,
  });
  expect(await movements()).toEqual([]);
  const saved = await dispatchChange(f.t, depart);
  expect(await f.t.mutation(api.operations.dispatch.change, depart)).toEqual(saved);
  expect(await movements()).toEqual([expect.objectContaining({
    order, itemKey, kind: "mayonnaise", quantityDelta: -3, costTenThousandths: 1375,
    prepared: expect.objectContaining({ actor: expect.objectContaining({ operatorId: f.attendant.id }) }),
    confirmed: expect.objectContaining({ actor: expect.objectContaining({ operatorId: f.courier.id }) }),
  })]);
});

it("DEC561 limita a expedição do Caixa às entregas designadas com tarefa financeira", async () => {
  const f = await fixture();
  const cashier = await f.operator("Cashier", "caixa", 7);
  const access = { credential: cashier.scope.credential, unit: "matriz", paginationOpts };
  await f.assign();
  await f.t.run((ctx) => ctx.db.patch(f.ref.pedidoId, { totalBruto: 0, totalLiquido: 0 }));
  expect((await f.t.query(api.operations.dispatch.cashDepartureQueue, access)).page).toEqual([]);
  await f.t.run((ctx) => ctx.db.patch(f.ref.pedidoId, { totalBruto: 30, totalLiquido: 30, formaPagamento: "cartao_credito" }));
  expect((await f.t.query(api.operations.dispatch.cashDepartureQueue, access)).page).toEqual([
    expect.objectContaining({
      order: f.ref,
      courierId: f.courier.id,
      terminalRequired: true,
      cashRequired: false,
    }),
  ]);
  await expect(f.t.query(api.operations.dispatch.cashDepartureQueue, {
    ...access, credential: f.courier.scope.credential,
  })).rejects.toThrow("client_forbidden");
});

it("DEC558 encaminha o local impreciso e usa na rota somente o ponto validado", async () => {
  const f = await fixture();
  const location = api.operations.deliveryCorrections;
  const commission = api.operations.commissions;
  const manager = { credential: f.manager.scope.credential, unit: "matriz" };
  const courier = { credential: f.courier.scope.credential, unit: "matriz" };
  const own = { ...f.courier.scope, order: f.ref };
  const staff = { ...f.attendant.scope, order: f.ref };
  await f.t.mutation(commission.saveRules, {
    ...manager, expectedVersion: 0, deliveryCents: 500, correctionCents: 200,
  });
  await f.t.mutation(location.change, {
    ...staff, action: "flag", expectedVersion: 0, note: "Conferir entrada lateral",
  });
  await f.assign();
  expect((await f.t.query(location.detail, own))?.flag?.note).toBe("Conferir entrada lateral");
  await expect(f.t.query(location.detail, { ...f.other.scope, order: f.ref })).rejects.toThrow("client_forbidden");
  const point = { latitude: -8.76, longitude: -63.9 };
  const submit = { ...own, action: "submit" as const, expectedVersion: 1, point, note: "Portão ao lado" };
  await f.t.mutation(location.change, submit);
  await expect(f.t.mutation(location.change, submit)).rejects.toThrow("location_conflict");
  expect((await f.t.query(api.operations.dispatch.courierRoute, courier)).stops[0].point).toBeNull();
  expect((await f.t.query(location.pending, manager)).map((entry) => entry.protocol)).toEqual(["1234"]);
  await f.t.mutation(commission.saveRules, {
    ...manager, expectedVersion: 1, deliveryCents: 500, correctionCents: 300,
  });
  await expect(f.t.mutation(location.change, {
    ...staff, action: "approve", expectedVersion: 2,
  })).rejects.toThrow("location_unavailable");
  await f.t.mutation(location.change, {
    ...f.manager.scope, order: f.ref, action: "approve", expectedVersion: 2,
  });
  const route = await f.t.query(api.operations.dispatch.courierRoute, courier);
  expect(route.stops[0]).toMatchObject({ point, address: { referencia: "Portão ao lado" } });
  expect((await f.t.query(location.history, own)).map((event) => event.action)).toEqual(["approve", "submit", "flag"]);
  const ledger = await f.t.query(commission.list, { ...courier, view: "mine", paginationOpts });
  expect(ledger.page).toEqual([expect.objectContaining({ kind: "correction", status: "due", amountCents: 200, ruleVersion: 1 })]);
  await f.t.run(async (ctx) => {
    const current = await ctx.db.get(f.ref.pedidoId);
    await ctx.db.patch(f.ref.pedidoId, {
      enderecoEntrega: { ...current!.enderecoEntrega!, numero: "13" },
    });
  });
  expect(await f.t.query(location.detail, own)).toMatchObject({
    suggestion: null, approved: null, hasHistory: true,
  });
  expect((await f.t.query(api.operations.dispatch.courierRoute, courier)).stops[0]).toMatchObject({
    point: null, address: { numero: "13" },
  });
});

it("DEC558 revisa venda alterada e preserva o pagamento registrado diante de cancelamento posterior", async () => {
  const f = await fixture();
  const commission = api.operations.commissions;
  const manager = { credential: f.manager.scope.credential, unit: "matriz" };
  const courier = { credential: f.courier.scope.credential, unit: "matriz" };
  const read = async () => (await f.t.query(commission.list, { ...courier, view: "mine", paginationOpts })).page;
  await f.t.mutation(commission.saveRules, {
    ...manager, expectedVersion: 0, deliveryCents: 500, correctionCents: 0,
  });
  await f.assign();
  const dispatch = { ...f.courier.scope, order: f.ref };
  await dispatchChange(f.t, { ...dispatch, action: "depart", expectedVersion: 1, operationId: nonce(55801) });
  const deliver = { ...dispatch, action: "deliver" as const, expectedVersion: 2, operationId: nonce(55802) };
  await dispatchChange(f.t, deliver);
  await dispatchChange(f.t, deliver);
  const original = await read();
  expect(original).toEqual([expect.objectContaining({ status: "due", amountCents: 500 })]);
  const entryId = original[0]._id;
  await f.t.run((ctx) => ctx.db.patch(f.ref.pedidoId, { totalLiquido: 28 }));
  const [review] = await read();
  expect(review.status).toBe("review");
  const pay = { ...manager, entryId, action: "pay" as const, note: "Comprovante 01" };
  await expect(f.t.mutation(commission.change, {
    ...pay, expectedVersion: original[0].version, expectedSale: original[0].sale.revision,
  })).rejects.toThrow("commission_conflict");
  await expect(f.t.mutation(commission.change, {
    ...pay, expectedVersion: review.version, expectedSale: review.sale.revision,
  })).rejects.toThrow("commission_review_required");
  await f.t.mutation(commission.change, {
    ...manager, entryId, expectedVersion: review.version, expectedSale: review.sale.revision,
    action: "adjust", amountCents: 400, note: "Valor revisado após alteração da venda",
  });
  const [adjusted] = await read();
  await f.t.mutation(commission.change, {
    ...pay, expectedVersion: adjusted.version, expectedSale: adjusted.sale.revision,
  });
  await f.t.run((ctx) => ctx.db.patch(f.ref.pedidoId, { status: "cancelado" }));
  const [paid] = await read();
  expect(paid).toMatchObject({ status: "paid", amountCents: 400, originalCents: 500, entrepreneurImpact: true });
  await expect(f.t.mutation(commission.change, {
    ...pay, action: "cancel", expectedVersion: paid.version, expectedSale: paid.sale.revision,
  })).rejects.toThrow("commission_unavailable");
  expect((await f.t.query(commission.history, { ...courier, entryId })).map((event) => event.action)).toEqual(["pay", "adjust"]);
  await expect(f.t.query(commission.history, { credential: f.other.scope.credential, unit: "matriz", entryId }))
    .rejects.toThrow("FORBIDDEN");
});

it("DEC559 mostra nome e pedido por parada somente ao entregador vinculado", async () => {
  const f = await fixture();
  await f.assign();
  const assign = async (number: string, courierId: typeof f.courier.id, operation: number) => {
    const order = await f.order({ numero: number, clienteNomeSnapshot: `Cliente ${number}` });
    await dispatchChange(f.t, {
      ...f.attendant.scope,
      order,
      action: "assign",
      courierId,
      expectedVersion: 0,
      operationId: nonce(operation),
    });
    return order;
  };
  const departed = await assign("1240", f.courier.id, 55601);
  await dispatchChange(f.t, {
    ...f.courier.scope,
    order: departed,
    action: "depart",
    expectedVersion: 1,
    operationId: nonce(55602),
  });
  await assign("1241", f.other.id, 55603);
  const issue = await assign("1242", f.courier.id, 55604);
  await dispatchChange(f.t, {
    ...f.courier.scope,
    order: issue,
    action: "report_issue",
    expectedVersion: 1,
    operationId: nonce(55605),
    note: "Endereço não localizado",
  });
  const route = await f.t.query(api.operations.dispatch.courierRoute, {
    credential: f.courier.scope.credential,
    unit: f.courier.scope.unit,
  });
  expect(route.stops.map(({ protocol, state }) => [protocol, state])).toEqual([
    ["#1240", "en_route"],
    ["#1234", "assigned"],
  ]);
  expect(route.stops[0].address?.cidade).toBe("PRIVATE-CITY");
  expect(route.stops[0]).toMatchObject({ order: departed, customer: "Cliente 1240" });
  expect(JSON.stringify(route)).not.toMatch(/Cliente 1241|PRIVATE-ZIP|CPF-PRIVATE|69999990000/);
  await dispatchChange(f.t, {
    ...f.courier.scope,
    order: departed,
    action: "deliver",
    expectedVersion: 2,
    operationId: nonce(55606),
  });
  const returnedRoute = await f.t.query(api.operations.dispatch.courierRoute, {
    credential: f.courier.scope.credential,
    unit: f.courier.scope.unit,
  });
  expect(returnedRoute.stops.map(({ protocol }) => protocol)).toEqual(["#1234"]);
  expect(returnedRoute.outings).toEqual([
    expect.objectContaining({ orders: [
      expect.objectContaining({ order: departed, customer: "Cliente 1240", delivered: true, eligible: true }),
    ] }),
  ]);
  await expect(f.t.query(api.operations.dispatch.courierRoute, {
    credential: f.attendant.scope.credential,
    unit: f.attendant.scope.unit,
  })).rejects.toThrow("client_forbidden");
});

describe("DEC-335: consulta da entrega antes da paginação", () => {
  it("DEC586 bloqueia pedido pago se outro da mesma saída tiver saldo e dispensa maquineta quando todos quitarem", async () => {
    const f = await fixture({ withTerminal: false });
    const save = makeFunctionReference<"mutation", {
      credential: string; unit: string; requireTerminal: boolean; expectedVersion: number;
    }>("operations/deliveryPaymentSettings:save");
    const policy = { unit: "matriz", requireTerminal: false, expectedVersion: 0 };
    await f.assign();
    const otherOrder = await f.order({ numero: "1235" });
    await dispatchChange(f.t, {
      ...f.attendant.scope, order: otherOrder, action: "assign", courierId: f.courier.id,
      operationId: nonce(57409), expectedVersion: 0,
    });
    const pay = (order: typeof f.ref, operationId: string) =>
      f.t.mutation(api.operations.finance.change, {
        ...f.manager.scope, mode: "caixa", order, action: "receive",
        expectedVersion: 0, operationId, payment: { method: "pix" },
      });
    await pay(f.ref, nonce(57410));
    const access = { ...f.courier.scope, order: f.ref };
    const departure = { ...access, action: "depart" as const, expectedVersion: 1, operationId: nonce(57401) };
    expect(await f.t.query(api.operations.dispatch.detail, access)).toMatchObject({
      terminalBlocked: true, departureBalance: { orders: 1, cents: 3000 },
    });
    await expect(dispatchChange(f.t, departure)).rejects.toThrow("dispatch_terminal_required");
    await expect(f.t.mutation(save, { ...policy, credential: f.attendant.scope.credential }))
      .rejects.toThrow("client_forbidden");
    await f.t.mutation(save, { ...policy, credential: f.manager.scope.credential });
    expect(await f.t.query(api.operations.dispatch.detail, access)).toMatchObject({
      terminalBlocked: true, terminalOptional: false,
    });
    await expect(dispatchChange(f.t, departure)).rejects.toThrow("dispatch_terminal_required");
    await pay(otherOrder, nonce(57411));
    expect(await f.t.query(api.operations.dispatch.detail, access)).toMatchObject({
      terminalRequired: false, terminalBlocked: false, departureBalance: { orders: 0, cents: 0 },
    });
    expect(await dispatchChange(f.t, departure)).toMatchObject({ state: "en_route", equipment: [] });
  });

  it("DEC574 bloqueia baixa manual com Pix pendente e contabiliza a confirmação bancária uma vez", async () => {
    const f = await fixture();
    const observe = makeFunctionReference<"mutation", {
      id: Id<"deliveryPixCharges">; kind: "paid"; endToEndId: string; paidAt: number;
    }>("operations/deliveryPix:observe");
    await f.assign();
    await dispatchChange(f.t, {
      ...f.courier.scope, order: f.ref, action: "depart", expectedVersion: 1, operationId: nonce(57402),
    });
    const now = Date.now();
    const id = await f.t.run((ctx) => ctx.db.insert("deliveryPixCharges", {
      unit: "matriz", order: f.ref, orderKey: dispatchKey(f.ref),
      txid: "0".repeat(32), state: "pending", amountCents: 3000,
      account: "Conta de teste", receiverKey: "teste@example.com",
      operationId: nonce(57403), expiresAt: now + 60_000,
      requested: { at: now, actor: { operatorId: f.courier.id, name: "Courier A", role: "delivery" } },
    }));
    await expect(f.t.mutation(api.operations.finance.change, {
      ...f.courier.scope, order: f.ref, action: "receive", expectedVersion: 0, operationId: nonce(57404),
      payment: { method: "cash", amountCents: 3000, tenderCents: 3000 },
    })).rejects.toThrow("delivery_pix_confirmation_pending");
    const payment = { id, kind: "paid" as const, endToEndId: "E" + "1".repeat(31), paidAt: now };
    await f.t.mutation(observe, payment);
    await f.t.mutation(observe, payment);
    const receipts = await f.t.run((ctx) => ctx.db.query("orderFinancialRecords").collect());
    expect(receipts).toHaveLength(1);
    expect(receipts[0]).toMatchObject({
      receipt: { method: "pix", amountCents: 3000, reference: payment.endToEndId },
    });
    expect(receipts[0].supplements ?? []).toHaveLength(0);
    expect(await f.t.run((ctx) => ctx.db.get(id))).toMatchObject({ state: "paid" });
  });

  it("DEC591 exige aceite da maquineta antes da saída e preserva a identificação", async () => {
    const f = await fixture({ withTerminal: false });
    await f.t.run((ctx) => ctx.db.patch(f.ref.pedidoId, { formaPagamento: "credit" }));
    await f.assign();
    const departure = { ...f.courier.scope, order: f.ref, action: "depart" as const, expectedVersion: 1, operationId: nonce(9556) };
    await expect(dispatchChange(f.t, departure)).rejects.toThrow("dispatch_terminal_required");
    const fact = { at: Date.now(), actor: { operatorId: f.manager.id, name: "Manager", role: "gerente" } };
    const id = await f.t.run((ctx) => ctx.db.insert("paymentTerminals", {
      unit: "matriz", name: "Sipag 02", brand: "Sipag", terminalNumber: "02",
      active: true, version: 1, holderId: f.courier.id, holderName: "Courier A", issued: fact, updated: fact,
      custody: {},
    }));
    const before = await f.t.query(api.operations.dispatch.detail, { ...f.courier.scope, order: f.ref });
    expect(before.terminalAcceptancePending).toBe(true);
    await expect(dispatchChange(f.t, departure)).rejects.toThrow("dispatch_terminal_required");
    await f.t.mutation(api.operations.terminals.change, {
      credential: f.courier.scope.credential, unit: f.courier.scope.unit,
      terminalId: id, action: "accept", expectedVersion: 1, operationId: nonce(9557),
    });
    const result = await dispatchChange(f.t, departure);
    expect(result.equipment).toEqual([expect.objectContaining({ id, name: "Sipag 02" })]);
    await f.t.run((ctx) => ctx.db.patch(id, { name: "Nome posterior" }));
    const detail = await f.t.query(api.operations.dispatch.detail, { ...f.courier.scope, order: f.ref });
    expect(detail.equipment).toEqual([expect.objectContaining({ id, name: "Sipag 02" })]);
  });
  it("DEC480 detalhe da entrega fornece fatos atuais mantendo a atribuição obrigatória", async () => {
    const f = await fixture();
    await f.assign();
    await f.t.run((ctx) =>
      ctx.db.patch(f.ref.pedidoId, {
        totalLiquido: 69,
        totalBruto: 69,
        clienteNomeSnapshot: "Cliente atualizado",
      }),
    );
    const detail = await f.t.query(api.operations.dispatch.detail, {
      ...f.courier.scope,
      order: f.ref,
    });
    expect(detail).toMatchObject({
      customer: "Cliente atualizado",
      totalCents: 6900,
      cardSummary: { totalCents: 6900, customerName: "Cliente atualizado" },
    });
    await expect(
      f.t.query(api.operations.dispatch.detail, {
        ...f.other.scope,
        order: f.ref,
      }),
    ).rejects.toThrow();
  });
  it("encontra contato em página posterior sem atravessar a designação do entregador", async () => {
    const f = await fixture();
    await f.t.run((ctx) =>
      ctx.db.patch(f.ref.pedidoId, {
        clienteNomeSnapshot: "Márcia Souza",
        clienteTelefoneSnapshot: "69999991000",
      }),
    );
    await f.assign();
    for (let i = 0; i < 6; i++) {
      const order = await f.order({
        numero: `335${i}`,
        clienteNomeSnapshot: "Outro cliente",
      });
      await dispatchChange(f.t, {
        ...f.attendant.scope,
        order,
        action: "assign",
        courierId: f.courier.id,
        expectedVersion: 0,
        operationId: nonce(33500 + i),
      });
    }
    const before = await f.t.run(async (ctx) => ({
      orders: await ctx.db.query("pedidos").collect(),
      dispatches: await ctx.db.query("orderDispatches").collect(),
      financial: await ctx.db.query("orderFinancialRecords").collect(),
    }));
    const input = {
      state: "assigned" as const,
      paginationOpts: { numItems: 1, cursor: null },
      search: "+55 (69) 99999-1000",
    };
    const mine = await f.t.query(api.operations.dispatch.list, {
      ...f.courier.scope,
      ...input,
    });
    expect(mine.page.map((row) => row.order)).toEqual([f.ref]);
    expect(
      (
        await f.t.query(api.operations.dispatch.list, {
          ...f.other.scope,
          ...input,
        })
      ).page,
    ).toEqual([]);
    expect(mine.page[0].cardSummary?.customerName).toBe("Márcia Souza");
    expect(
      await f.t.run(async (ctx) => ({
        orders: await ctx.db.query("pedidos").collect(),
        dispatches: await ctx.db.query("orderDispatches").collect(),
        financial: await ctx.db.query("orderFinancialRecords").collect(),
      })),
    ).toEqual(before);
  });
});
let conferenceOperation = 800000;
async function releaseConference(
  f: Awaited<ReturnType<typeof fixture>>,
  order: { kind: "catalog"; requestId: Doc<"catalogOrderRequests">["_id"] },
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

describe("DEC-CATALOGO-270: entrega autenticada independente de pagamento e cestinha", () => {
  it("gerente cadastra e autentica Entregador pelo cadastro existente; Entregador não administra contas", async () => {
    const f = await fixture();
    const created = await f.t.mutation(api.operators.manage.createOperator, {
      credential: f.manager.scope.credential,
      unit: "matriz",
      name: "Entregador de teste isolado",
      role: "delivery",
      pinHash: "pin_1234",
    });
    const credential = nonce(300);
    await f.t.mutation(api.auth.operators.loginOperator, {
      operatorId: created.operatorId,
      pinHash: "pin_1234",
      credential,
    });
    const registered = await f.t.run((ctx) =>
      ctx.db
        .query("operators")
        .withIndex("by_operatorId", (q) =>
          q.eq("operatorId", created.operatorId),
        )
        .unique(),
    );
    await f.assign(nonce(301), 0, registered!._id);
    const scope = { credential, unit: "matriz", mode: "delivery" as const };
    expect(
      (
        await f.t.query(api.operations.dispatch.list, {
          ...scope,
          state: "assigned",
          paginationOpts,
        })
      ).page,
    ).toHaveLength(1);
    await expect(
      f.t.query(api.operators.manage.listOperatorsByUnit, {
        credential,
        unit: "matriz",
      }),
    ).rejects.toThrow();
  });
  it("atribui uma entrega pronta, mantém o pedido original e filtra os dados privados", async () => {
    const f = await fixture(),
      before = await f.t.run((ctx) => ctx.db.get(f.ref.pedidoId));
    const saved = await f.assign();
    expect(saved.state).toBe("assigned");
    expect(saved.assignedTo).toBe(f.courier.id);
    const detail = await f.t.query(api.operations.dispatch.detail, {
      ...f.courier.scope,
      order: f.ref,
    });
    expect(detail.totalCents).toBe(3000);
    expect(detail.historyPrelude?.initial[0]).toMatchObject({
      label: "Pedido aberto",
      actor: "Manager",
    });
    expect(detail.historyPrelude?.dispatch[0]).toMatchObject({
      label: "Entregador designado",
      note: "Courier A",
    });
    expect(detail.destination?.logradouro).toBe("Rua fictícia");
    const serialized = JSON.stringify(detail);
    for (const value of [
      "CPF-PRIVATE",
      "PRIVATE-ZIP",
      "pinHash",
      f.manager.scope.credential,
    ])
      expect(serialized).not.toContain(value);
    expect(await f.t.run((ctx) => ctx.db.get(f.ref.pedidoId))).toEqual(before);
    expect(await f.t.run((ctx) => ctx.db.query("vendas").collect())).toEqual(
      [],
    );
  });
  it.each(["caixa", "producao", "estoque", "financeiro", "superadmin"])(
    "recusa o perfil %s e contexto falsificado",
    async (role) => {
      const f = await fixture(),
        actor = await f.operator(`Forbidden-${role}`, role, 11);
      await expect(
        f.t.query(api.operations.dispatch.list, {
          ...actor.scope,
          state: "assigned",
          paginationOpts,
        }),
      ).rejects.toThrow("client_forbidden");
      await expect(
        dispatchChange(f.t, {
          ...actor.scope,
          mode: "delivery",
          order: f.ref,
          action: "depart",
          expectedVersion: 1,
          operationId: nonce(101),
        }),
      ).rejects.toThrow("client_forbidden");
    },
  );
  it("isola vínculo, unidade, modo e operadores ativos", async () => {
    const f = await fixture();
    await f.assign();
    await expect(
      f.t.query(api.operations.dispatch.detail, {
        ...f.other.scope,
        order: f.ref,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(api.operations.dispatch.list, {
        ...f.courier.scope,
        unit: "filial-1",
        state: "assigned",
        paginationOpts,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(api.operations.dispatch.ready, {
        ...f.courier.scope,
        origin: "pdv",
        paginationOpts,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      dispatchChange(f.t, {
        ...f.attendant.scope,
        mode: "delivery",
        order: f.ref,
        action: "depart",
        expectedVersion: 1,
        operationId: nonce(102),
      }),
    ).rejects.toThrow("client_forbidden");
    await f.t.run((ctx) => ctx.db.patch(f.courier.id, { active: false }));
    await expect(
      f.t.query(api.operations.dispatch.detail, {
        ...f.courier.scope,
        order: f.ref,
      }),
    ).rejects.toThrow("client_unauthenticated");
  });
  it("consulta não cria registros, evita atribuição a retirada ou pedido não pronto", async () => {
    const f = await fixture();
    expect(
      (
        await f.t.query(api.operations.dispatch.ready, {
          ...f.manager.scope,
          origin: "pdv",
          paginationOpts,
        })
      ).page,
    ).toHaveLength(1);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderDispatches").collect()),
    ).toHaveLength(0);
    for (const extra of [
      { status: "em_producao" as const },
      { modalidadeAtendimento: "retirada" as const },
      { statusEntidade: "cancelado" as const },
    ]) {
      const order = await f.order(extra);
      await expect(
        dispatchChange(f.t, {
          ...f.manager.scope,
          order,
          action: "assign",
          courierId: f.courier.id,
          expectedVersion: 0,
          operationId: nonce(103),
        }),
      ).rejects.toThrow();
    }
    expect(
      await f.t.run((ctx) => ctx.db.query("orderDispatches").collect()),
    ).toHaveLength(0);
  });
  it("só permite transferência antes da saída e retira o acesso do entregador anterior", async () => {
    const f = await fixture();
    await f.assign();
    await f.assign(nonce(104), 1, f.other.id);
    await expect(
      f.t.query(api.operations.dispatch.detail, {
        ...f.courier.scope,
        order: f.ref,
      }),
    ).rejects.toThrow("client_forbidden");
    expect(
      (
        await f.t.query(api.operations.dispatch.list, {
          ...f.courier.scope,
          state: "assigned",
          paginationOpts,
        })
      ).page,
    ).toEqual([]);
    await dispatchChange(f.t, {
      ...f.other.scope,
      order: f.ref,
      action: "depart",
      expectedVersion: 2,
      operationId: nonce(105),
    });
    await expect(f.assign(nonce(106), 3)).rejects.toThrow(
      "dispatch_invalid_state",
    );
    const events = await f.t.query(api.operations.dispatch.events, {
      ...f.other.scope,
      order: f.ref,
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(events.page.map((e) => e.action)).toEqual([
      "assign",
      "assign",
      "depart",
    ]);
    expect(events.page[1].assignedName).toBe("Courier B");
  });
  it("reenvio de uma ocorrência antiga não restaura acesso após transferência", async () => {
    const f = await fixture();
    await f.assign();
    const action = {
      ...f.courier.scope,
      order: f.ref,
      action: "report_issue" as const,
      expectedVersion: 1,
      operationId: nonce(200),
      note: "Endereço não localizado",
    };
    await dispatchChange(f.t, action);
    await f.assign(nonce(201), 2, f.other.id);
    await expect(dispatchChange(f.t, action)).rejects.toThrow(
      "client_forbidden",
    );
  });
  it("reenvio após perda de resposta recupera o fato original sem duplicar e detecta novo conteúdo", async () => {
    const f = await fixture(),
      assigned = await f.assign();
    expect(await f.assign()).toEqual(assigned);
    const depart = {
      ...f.courier.scope,
      order: f.ref,
      action: "depart" as const,
      expectedVersion: 1,
      operationId: nonce(107),
    };
    const first = await dispatchChange(f.t, depart);
    await dispatchChange(f.t, {
      ...f.courier.scope,
      order: f.ref,
      action: "deliver",
      expectedVersion: 2,
      operationId: nonce(108),
    });
    expect(await dispatchChange(f.t, depart)).toEqual(first);
    await expect(
      dispatchChange(f.t, {
        ...depart,
        expectedVersion: 2,
      }),
    ).rejects.toThrow("dispatch_conflict");
    expect(
      await f.t.run((ctx) => ctx.db.query("orderDispatchEvents").collect()),
    ).toHaveLength(3);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderDispatches").collect()),
    ).toHaveLength(1);
  });
  it("confirma entrega física apenas após saída, sem pagamento, venda ou recebimento de cestinha", async () => {
    const f = await fixture();
    await f.assign();
    await expect(
      dispatchChange(f.t, {
        ...f.courier.scope,
        order: f.ref,
        action: "deliver",
        expectedVersion: 1,
        operationId: nonce(109),
      }),
    ).rejects.toThrow("dispatch_invalid_state");
    await dispatchChange(f.t, {
      ...f.manager.scope,
      mode: "delivery",
      order: f.ref,
      action: "depart",
      expectedVersion: 1,
      operationId: nonce(110),
    });
    const before = await f.t.run((ctx) => ctx.db.get(f.ref.pedidoId));
    const saved = await dispatchChange(f.t, {
      ...f.courier.scope,
      order: f.ref,
      action: "deliver",
      expectedVersion: 2,
      operationId: nonce(111),
    });
    expect(saved.state).toBe("delivered");
    expect(saved.departed?.actor.name).toBe("Manager");
    expect(saved.delivered?.actor.name).toBe("Courier A");
    expect(await f.t.run((ctx) => ctx.db.get(f.ref.pedidoId))).toEqual(before);
    expect(
      await f.t.run((ctx) => ctx.db.query("vendas").collect()),
    ).toHaveLength(0);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderBasketControls").collect()),
    ).toHaveLength(0);
  });
  it("mantém problema real e solução auditáveis sem apagar a entrega", async () => {
    const f = await fixture();
    await f.assign();
    await dispatchChange(f.t, {
      ...f.courier.scope,
      order: f.ref,
      action: "report_issue",
      note: "Endereço a confirmar",
      expectedVersion: 1,
      operationId: nonce(112),
    });
    await expect(
      dispatchChange(f.t, {
        ...f.courier.scope,
        order: f.ref,
        action: "depart",
        expectedVersion: 2,
        operationId: nonce(113),
      }),
    ).rejects.toThrow("dispatch_invalid_state");
    await expect(
      dispatchChange(f.t, {
        ...f.courier.scope,
        order: f.ref,
        action: "resolve_issue",
        note: "Resolvido",
        expectedVersion: 2,
        operationId: nonce(114),
      }),
    ).rejects.toThrow("client_forbidden");
    const saved = await dispatchChange(f.t, {
      ...f.attendant.scope,
      order: f.ref,
      action: "resolve_issue",
      note: "Destino confirmado com o cliente",
      expectedVersion: 2,
      operationId: nonce(115),
    });
    expect(saved.issue).toBeNull();
    expect(saved.state).toBe("assigned");
    const events = await f.t.query(api.operations.dispatch.events, {
      ...f.manager.scope,
      order: f.ref,
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(events.page.map((e) => e.note)).toEqual([
      null,
      "Endereço a confirmar",
      "Destino confirmado com o cliente",
    ]);
  });
  it("duas atribuições concorrentes conservam um vínculo e impedem sobrescrita", async () => {
    const f = await fixture();
    const results = await Promise.allSettled([
      f.assign(nonce(116)),
      f.assign(nonce(117), 0, f.other.id),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderDispatches").collect()),
    ).toHaveLength(1);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderDispatchEvents").collect()),
    ).toHaveLength(1);
  });
  it("pagina sem expor pedidos de outro entregador e esvazia a fila pronta ao atribuir", async () => {
    const f = await fixture();
    await f.assign();
    expect(
      (
        await f.t.query(api.operations.dispatch.ready, {
          ...f.manager.scope,
          origin: "pdv",
          paginationOpts,
        })
      ).page,
    ).toEqual([]);
    for (let n = 0; n < 3; n++) {
      const order = await f.order();
      await dispatchChange(f.t, {
        ...f.manager.scope,
        order,
        action: "assign",
        courierId: f.courier.id,
        expectedVersion: 0,
        operationId: nonce(120 + n),
      });
    }
    const first = await f.t.query(api.operations.dispatch.list, {
      ...f.courier.scope,
      state: "assigned",
      paginationOpts,
    });
    expect(first.page).toHaveLength(2);
    expect(first.isDone).toBe(false);
    const second = await f.t.query(api.operations.dispatch.list, {
      ...f.courier.scope,
      state: "assigned",
      paginationOpts: { ...paginationOpts, cursor: first.continueCursor },
    });
    expect(second.page).toHaveLength(2);
    expect(second.isDone).toBe(true);
    expect(
      (
        await f.t.query(api.operations.dispatch.list, {
          ...f.other.scope,
          state: "assigned",
          paginationOpts,
        })
      ).page,
    ).toEqual([]);
  });
  it("liga à solicitação real do Cardápio e publica somente saída/entrega ao próprio cliente", async () => {
    const f = await fixture();
    const { order, submitted, credential } = await submitCatalogDelivery(f);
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
    await releaseConference(f, order);
    const original = await f.t.run((ctx) => ctx.db.get(submitted.requestId));
    await dispatchChange(f.t, {
      ...f.manager.scope,
      order,
      action: "assign",
      courierId: f.courier.id,
      expectedVersion: 0,
      operationId: nonce(44),
    });
    const catalogDetail = await f.t.query(api.operations.dispatch.detail, {
      ...f.courier.scope,
      order,
    });
    expect(catalogDetail.historyPrelude?.initial.map((s) => s.label)).toEqual([
      "Pedido recebido",
      "Pedido aceito",
      "Em preparo",
      "Pronto",
    ]);
    expect(catalogDetail.historyPrelude?.initial[0].at).toBe(
      original!.submittedAt,
    );
    expect(catalogDetail.historyPrelude?.initial[1].actor).toBe("Attendant");
    expect(catalogDetail.historyPrelude?.conference.length).toBeGreaterThan(0);
    expect(catalogDetail.historyPrelude?.dispatch[0].note).toBe("Courier A");
    expect(
      (
        await f.t.query(api.catalog.tracking.customerEvents, {
          credential,
          requestId: submitted.requestId,
          paginationOpts: { numItems: 20, cursor: null },
        })
      )?.page.map((e) => e.kind),
    ).toEqual(["submitted", "accepted", "preparing", "separating", "ready"]);
    await dispatchChange(f.t, {
      ...f.courier.scope,
      order,
      action: "depart",
      expectedVersion: 1,
      operationId: nonce(45),
    });
    expect(
      (
        await f.t.query(api.dashboard.summary.orders, {
          credential: f.manager.scope.credential,
          unit: "matriz",
        })
      ).catalog.pronto,
    ).toBe(0);
    await dispatchChange(f.t, {
      ...f.courier.scope,
      order,
      action: "deliver",
      expectedVersion: 2,
      operationId: nonce(46),
    });
    const events = await f.t.query(api.catalog.tracking.customerEvents, {
      credential,
      requestId: submitted.requestId,
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(events?.page.map((e) => e.kind)).toEqual([
      "submitted",
      "accepted",
      "preparing",
      "separating",
      "ready",
      "en_route",
      "delivered",
    ]);
    expect(JSON.stringify(events)).not.toContain("Courier");
    expect(
      (
        await f.t.query(api.catalog.tracking.customerHistory, {
          credential,
          paginationOpts,
        })
      )?.page[0].stage,
    ).toBe("delivered");
    expect(await f.t.run((ctx) => ctx.db.get(submitted.requestId))).toEqual(
      original,
    );
    expect(
      await f.t.query(api.catalog.tracking.customerEvents, {
        credential: nonce(47),
        requestId: submitted.requestId,
        paginationOpts,
      }),
    ).toBeNull();
  });
});

describe("DEC-278 período do pedido e entregador", () => {
  it("converte datas inclusivas no fuso da loja e rejeita intervalos inválidos", () => {
    expect(
      deliveryPeriod({ from: "2026-10-06", through: "2026-10-06" }),
    ).toEqual({
      start: Date.parse("2026-10-06T04:00:00Z"),
      end: Date.parse("2026-10-07T04:00:00Z"),
    });
    expect(storeDay(Date.parse("2026-10-06T03:59:59Z"))).toBe("2026-10-05");
    for (const filters of [
      { from: "2026-10-06" },
      { through: "2026-10-06" },
      { from: "2026-10-07", through: "2026-10-06" },
      { from: "2026-02-30", through: "2026-03-01" },
      { from: "", through: "" },
    ])
      expect(() => deliveryPeriod(filters)).toThrow("delivery_invalid_filter");
  });
  it("filtra prontos, preserva cursores vazios e mantém contadores iguais à lista sem gravações", async () => {
    const f = await fixture();
    await f.t.run((ctx) =>
      ctx.db.patch(f.ref.pedidoId, {
        dataAbertura: "2026-10-06T03:59:59.999Z",
      }),
    );
    const inside = await f.order({
      numero: "inside",
      dataAbertura: "2026-10-06T04:00:00Z",
    });
    const later = await f.order({
      numero: "later",
      dataAbertura: "2026-10-07T04:00:00Z",
    });
    const filters = { from: "2026-10-06", through: "2026-10-06" };
    const ready = await f.t.query(api.operations.dispatch.ready, {
      ...f.manager.scope,
      origin: "pdv",
      filters,
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(ready.page.map((row) => row.order)).toEqual([inside]);
    for (const [i, order] of [f.ref, inside, later].entries())
      await dispatchChange(f.t, {
        ...f.manager.scope,
        order,
        action: "assign",
        courierId: f.courier.id,
        operationId: nonce(700 + i),
        expectedVersion: 0,
      });
    const snapshot = () =>
      f.t.run(async (ctx) => ({
        orders: await ctx.db.query("pedidos").collect(),
        dispatch: await ctx.db.query("orderDispatches").collect(),
        events: await ctx.db.query("orderDispatchEvents").collect(),
        finance: await ctx.db.query("orderFinancialRecords").collect(),
      }));
    const before = await snapshot();
    let cursor: string | null = null,
      emptyIntermediate = false;
    const found = [];
    for (let i = 0; i < 10; i++) {
      const result: import("convex/server").FunctionReturnType<
        typeof api.operations.dispatch.list
      > = await f.t.query(api.operations.dispatch.list, {
        ...f.manager.scope,
        state: "assigned",
        filters: { ...filters, courierId: f.courier.id },
        paginationOpts: { numItems: 1, cursor },
      });
      found.push(...result.page.map((row) => row.order));
      if (!result.page.length && !result.isDone) emptyIntermediate = true;
      if (result.isDone) break;
      cursor = result.continueCursor;
    }
    expect(found).toEqual([inside]);
    expect(emptyIntermediate).toBe(true);
    expect(
      (
        await f.t.query(api.operations.finance.counts, {
          ...f.manager.scope,
          filters: { ...filters, courierId: f.courier.id },
        })
      ).assigned,
    ).toBe(1);
    expect(
      (
        await f.t.query(api.operations.dispatch.ready, {
          ...f.manager.scope,
          origin: "pdv",
          filters: { courierId: f.courier.id },
          paginationOpts,
        })
      ).page,
    ).toEqual([]);
    expect(await snapshot()).toEqual(before);
  });
  it("mantém inativos no histórico e bloqueia filtro fabricado de outro entregador ou unidade", async () => {
    const f = await fixture();
    await f.assign();
    await f.t.run((ctx) => ctx.db.patch(f.courier.id, { active: false }));
    expect(
      (await f.t.query(api.operations.dispatch.couriers, f.manager.scope)).map(
        (p) => p.id,
      ),
    ).not.toContain(f.courier.id);
    expect(
      (
        await f.t.query(api.operations.dispatch.couriers, {
          ...f.manager.scope,
          includeHistory: true,
        })
      ).map((p) => p.id),
    ).toContain(f.courier.id);
    await expect(
      f.t.query(api.operations.dispatch.list, {
        ...f.other.scope,
        state: "assigned",
        filters: { courierId: f.courier.id },
        paginationOpts,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(api.operations.finance.counts, {
        ...f.other.scope,
        filters: { courierId: f.courier.id },
      }),
    ).rejects.toThrow("client_forbidden");
    const foreign = await f.operator("Foreign courier", "delivery", 71, [
      "filial-1",
    ]);
    await expect(
      f.t.query(api.operations.dispatch.list, {
        ...f.manager.scope,
        state: "assigned",
        filters: { courierId: foreign.id },
        paginationOpts,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(api.operations.dispatch.couriers, {
        ...f.other.scope,
        includeHistory: true,
      }),
    ).rejects.toThrow("client_forbidden");
    expect(
      (
        await f.t.query(api.operations.dispatch.list, {
          ...f.other.scope,
          state: "assigned",
          filters: {},
          paginationOpts,
        })
      ).page,
    ).toEqual([]);
  });
});

// Existing delivery scenarios now perform the separately authenticated handoff.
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
      )
        await receiveFixture(t, {
          credential,
          unit,
          mode,
          order,
          expectedVersion: args.expectedVersion,
          expectedFingerprint: current.handoff.fingerprint,
        });
    } catch {
      /* Preserve the original state/authorization assertion in the change call. */
    }
  }
  return t.mutation(api.operations.dispatch.change, args);
}

it("DEC358 conferência própria bloqueia saída, conserva autor e exige rever pedido alterado", async () => {
  const f = await fixture();
  await f.assign();
  const args = { ...f.courier.scope, order: f.ref };
  const departure = {
    ...args,
    action: "depart" as const,
    expectedVersion: 1,
    operationId: nonce(358010),
  };
  await expect(
    f.t.mutation(api.operations.dispatch.change, departure),
  ).rejects.toThrow("dispatch_receipt_required");
  const detail = await f.t.query(api.operations.dispatch.detail, args);
  const input = {
    ...args,
    expectedVersion: 1,
    expectedFingerprint: detail.handoff.fingerprint,
  };
  await expect(
    receiveFixture(f.t, {
      ...input,
      credential: f.other.scope.credential,
    }),
  ).rejects.toThrow("client_forbidden");
  const fact = await receiveFixture(f.t, input);
  expect(fact.actor.operatorId).toBe(f.courier.id);
  const withHistory = await f.t.query(api.operations.dispatch.detail, args);
  expect(
    withHistory.historyPrelude?.dispatch.some(
      (step) =>
        step.label === "Recebido pelo entregador" && step.actor === "Courier A",
    ),
  ).toBe(true);
  expect(await receiveFixture(f.t, input)).toEqual(fact);
  expect(
    await f.t.run((ctx) =>
      ctx.db.query("orderDispatchConfirmations").collect(),
    ),
  ).toHaveLength(1);
  if (f.ref.kind !== "presencial") throw Error("fixture");
  const id = f.ref.pedidoId;
  await f.t.run((ctx) =>
    ctx.db.patch(id, { clienteNomeSnapshot: "Cliente atualizado" }),
  );
  await expect(
    f.t.mutation(api.operations.dispatch.change, departure),
  ).rejects.toThrow("dispatch_receipt_required");
  await expect(receiveFixture(f.t, input)).rejects.toThrow("dispatch_conflict");
  const refreshed = await f.t.query(api.operations.dispatch.detail, args);
  await receiveFixture(f.t, {
    ...input,
    expectedFingerprint: refreshed.handoff.fingerprint,
  });
  expect(
    (await f.t.mutation(api.operations.dispatch.change, departure)).state,
  ).toBe("en_route");
});

it("DEC371 cestinhas antigas não exigem retorno e não aceitam novas movimentações", async () => {
  const f = await fixture();
  await f.assign();
  const args = { ...f.courier.scope, order: f.ref };
  const basketArgs = {
    credential: f.courier.scope.credential,
    unit: "matriz",
    order: f.ref,
  };

  const courierBasket = await f.t.query(
    api.operations.baskets.status,
    basketArgs,
  );
  expect(courierBasket.canReturn).toBe(false);
  expect(courierBasket.canReceive).toBe(false);
  await expect(
    f.t.mutation(api.operations.baskets.change, {
      ...basketArgs,
      action: "return",
      expectedVersion: 1,
      operationId: nonce(358022),
    }),
  ).rejects.toThrow("basket_retired");
  await dispatchChange(f.t, {
    ...args,
    action: "depart",
    expectedVersion: 1,
    operationId: nonce(358023),
  });
  await f.t.mutation(api.operations.dispatch.change, {
    ...args,
    action: "deliver",
    expectedVersion: 2,
    operationId: nonce(358024),
    paymentFailureNote: "Cobrança não concluída no cenário de teste.",
  });

  await expect(
    f.t.mutation(api.operations.baskets.change, {
      ...basketArgs,
      action: "receive",
      expectedVersion: 2,
      operationId: nonce(358026),
    }),
  ).rejects.toThrow("basket_retired");

  expect(
    (await f.t.query(api.operations.baskets.status, basketArgs)).basketComplete,
  ).toBe(true);
  await expect(
    f.t.query(api.operations.baskets.status, {
      credential: f.other.scope.credential,
      unit: "matriz",
      order: f.ref,
    }),
  ).rejects.toThrow("client_forbidden");
});

async function returnFixtureTerminal(f: Awaited<ReturnType<typeof fixture>>, operation: number) {
  const terminal = (await f.t.run((ctx) => ctx.db.query("paymentTerminals")
    .withIndex("by_holder", (q) => q.eq("unit", "matriz").eq("holderId", f.courier.id)).first()))!;
  return f.t.mutation(api.operations.terminals.change, {
    credential: f.manager.scope.credential, unit: "matriz", terminalId: terminal._id,
    action: "return", expectedVersion: terminal.version, operationId: nonce(operation),
  });
}

describe("DEC381 volta da mesma saída e acerto", () => {
  it("DEC591 pagamento já conferido conclui na volta física com maquineta ainda vinculada", async () => {
    const f = await fixture();
    await f.assign();
    const finance = {
      ...f.manager.scope,
      mode: "caixa" as const,
      order: f.ref,
    };
    await f.t.mutation(api.operations.finance.change, {
      ...finance,
      action: "receive",
      expectedVersion: 0,
      operationId: nonce(381300),
      payment: { method: "pix" },
    });
    await f.t.mutation(api.operations.finance.change, {
      ...finance,
      action: "check",
      expectedVersion: 1,
      operationId: nonce(381301),
      cashCents: 0,
    });
    await dispatchChange(f.t, {
      ...f.courier.scope,
      order: f.ref,
      action: "depart",
      expectedVersion: 1,
      operationId: nonce(381302),
    });
    await dispatchChange(f.t, {
      ...f.courier.scope,
      order: f.ref,
      action: "deliver",
      expectedVersion: 2,
      operationId: nonce(381303),
    });
    const pending = await f.t.query(api.operations.finance.detail, finance);
    expect(pending.settlementRequired).toBe(false);
    expect(pending.completion.completed).toBe(false);
    await f.t.mutation(api.operations.dispatch.change, {
      ...f.courier.scope,
      order: f.ref,
      action: "return_store",
      expectedVersion: 3,
      operationId: nonce(381304),
    });
    const final = await f.t.query(api.operations.finance.detail, finance);
    expect(final.completion.completed).toBe(true);
    expect(final.record?.presented).toBeUndefined();
    expect(
      await f.t.run((ctx) => ctx.db.query("orderFinancialSales").collect()),
    ).toHaveLength(1);
  });

  it("não mistura saídas de entregadores diferentes nem exige volta retroativa de concluídos antigos", async () => {
    const f = await fixture();
    await f.assign();
    await dispatchChange(f.t, {
      ...f.courier.scope,
      order: f.ref,
      action: "depart",
      expectedVersion: 1,
      operationId: nonce(381400),
    });
    await dispatchChange(f.t, {
      ...f.courier.scope,
      order: f.ref,
      action: "deliver",
      expectedVersion: 2,
      operationId: nonce(381401),
    });
    const second = await f.order();
    await dispatchChange(f.t, {
      ...f.attendant.scope,
      order: second,
      action: "assign",
      courierId: f.other.id,
      expectedVersion: 0,
      operationId: nonce(381402),
    });
    const otherDeparture = await dispatchChange(f.t, {
      ...f.other.scope,
      order: second,
      action: "depart",
      expectedVersion: 1,
      operationId: nonce(381403),
    });
    const returned = await f.t.mutation(api.operations.dispatch.change, {
      ...f.courier.scope,
      order: f.ref,
      action: "return_store",
      expectedVersion: 3,
      operationId: nonce(381404),
    });
    expect(otherDeparture.outingKey).not.toBe(returned.outingKey);
    expect(
      (
        await f.t.query(api.operations.dispatch.detail, {
          ...f.other.scope,
          order: second,
        })
      ).dispatch?.storeReturn,
    ).toBeUndefined();
    const finance = {
      ...f.manager.scope,
      mode: "caixa" as const,
      order: f.ref,
    };
    await f.t.mutation(api.operations.finance.change, {
      ...finance,
      action: "receive",
      expectedVersion: 0,
      operationId: nonce(381405),
      payment: { method: "pix" },
    });
    await returnFixtureTerminal(f, 381407);
    expect((await f.t.query(api.operations.finance.detail, finance)).record?.prepaidClosed).toBeUndefined();
    await f.t.mutation(api.operations.finance.change, {
      ...finance,
      action: "check",
      expectedVersion: 1,
      operationId: nonce(381406),
      cashCents: 0,
    });
    await f.t.run((ctx) =>
      ctx.db.patch(returned.id, {
        outingKey: undefined,
        returnOpen: undefined,
        storeReturn: undefined,
      }),
    );
    const snapshot = await f.t.run((ctx) =>
      ctx.db.query("orderFinancialRecords").collect(),
    );
    expect(
      (await f.t.query(api.operations.finance.detail, finance)).completion
        .completed,
    ).toBe(true);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderFinancialRecords").collect()),
    ).toEqual(snapshot);
  });
  it("DEC559 registra a volta da saída com saldo pendente, autoria e repetição segura", async () => {
    const f = await fixture();
    const other = await f.order({ numero: "381002" });
    for (const [index, order] of [f.ref, other].entries()) {
      await dispatchChange(f.t, {
        ...f.attendant.scope,
        order,
        action: "assign",
        courierId: f.courier.id,
        expectedVersion: 0,
        operationId: nonce(381000 + index),
      });
      await dispatchChange(f.t, {
        ...f.courier.scope,
        order,
        action: "depart",
        expectedVersion: 1,
        operationId: nonce(381010 + index),
      });
      await dispatchChange(f.t, {
        ...f.courier.scope,
        order,
        action: "deliver",
        expectedVersion: 2,
        operationId: nonce(381020 + index),
      });
    }
    const input = {
      ...f.courier.scope,
      order: f.ref,
      action: "return_store" as const,
      expectedVersion: 3,
      operationId: nonce(381030),
    };
    const saved = await f.t.mutation(api.operations.dispatch.change, input);
    expect(await f.t.mutation(api.operations.dispatch.change, input)).toEqual(
      saved,
    );
    for (const order of [f.ref, other]) {
      const data = await f.t.query(api.operations.dispatch.detail, {
        ...f.courier.scope,
        order,
      });
      expect(data.dispatch?.storeReturn?.actor.operatorId).toBe(f.courier.id);
      expect(data.dispatch?.storeReturn?.at).toBe(saved.storeReturn?.at);
      expect(data.paymentProgress?.balanceCents).toBe(3000);
      expect(data.completion?.completed).toBe(false);
      expect(
        data.historyPrelude?.dispatch.some(
          (step) => step.key === "store_return",
        ),
      ).toBe(true);
      const events = await f.t.query(api.operations.dispatch.events, {
        ...f.courier.scope,
        order,
        paginationOpts: { numItems: 20, cursor: null },
      });
      expect(
        events.page.filter((event) => event.action === "return_store"),
      ).toHaveLength(1);
    }
    expect((await f.t.query(api.operations.dispatch.courierRoute, {
      credential: f.courier.scope.credential,
      unit: f.courier.scope.unit,
    })).outings).toEqual([]);
    const cash = { credential: f.manager.scope.credential, unit: "matriz", paginationOpts: { numItems: 1, cursor: null }, search: "381002" };
    const grouped = await f.t.query(api.operations.finance.settlementOutings, cash);
    expect(grouped.page).toEqual([expect.objectContaining({
      id: saved.outingKey, courier: "Courier A", returnedAt: saved.storeReturn?.at,
      orders: [
        expect.objectContaining({ order: f.ref, planned: [{ method: "pix", amountCents: 3000 }] }),
        expect.objectContaining({ order: other, planned: [{ method: "pix", amountCents: 3000 }] }),
      ],
    })]);
    await expect(f.t.query(api.operations.finance.settlementOutings, {
      ...cash, credential: f.courier.scope.credential,
    })).rejects.toThrow("client_forbidden");
    const courierSummary = makeFunctionReference<"query",
      { credential: string; unit: string; order: typeof f.ref }
    >("operations/finance:courierSettlementSummary");
    const summaryArgs = {
      credential: f.courier.scope.credential,
      unit: f.courier.scope.unit,
      order: f.ref,
    };
    const summary = await f.t.query(courierSummary, summaryArgs);
    expect(summary).toMatchObject({
      departedAt: expect.any(Number),
      cashToCheck: 0,
      orders: [
        expect.objectContaining({ key: dispatchKey(f.ref) }),
        expect.objectContaining({ key: dispatchKey(other) }),
      ],
    });
    expect(await f.t.query(courierSummary, { ...summaryArgs, order: other })).toEqual(summary);
    await expect(f.t.query(courierSummary, {
      ...summaryArgs, credential: f.attendant.scope.credential,
    })).rejects.toThrow("client_forbidden");
    const next = await f.order({ numero: "381003" });
    await dispatchChange(f.t, {
      ...f.attendant.scope,
      order: next,
      action: "assign",
      courierId: f.courier.id,
      expectedVersion: 0,
      operationId: nonce(381040),
    });
    await expect(dispatchChange(f.t, {
      ...f.courier.scope,
      order: next,
      action: "depart",
      expectedVersion: 1,
      operationId: nonce(381041),
    })).rejects.toThrow("dispatch_settlement_pending");
  });

  it("DEC-ERP-727 permite ao Caixa do turno registrar a volta e bloqueia o repasse até resolver a saída", async () => {
    const f = await fixture();
    const cashier = await f.operator("Caixa 727", "caixa", 727);
    const { credential, unit } = cashier.scope;
    const scope = { credential, unit };
    const shiftId = await f.t.mutation(api.operations.cashShift.change, {
      ...scope, action: "open", cashCents: 10000, operationId: nonce(72701),
    });
    await f.assign(nonce(72702));
    await dispatchChange(f.t, {
      ...f.courier.scope, order: f.ref, action: "depart", expectedVersion: 1, operationId: nonce(72703),
    });
    const close = { ...scope, shiftId, action: "close" as const, cashCents: 10000, destination: "safe" as const,
      reference: "Lacre 727", operationId: nonce(72704) };
    const checklist = async () => (await f.t.query(api.operations.cashShift.workspace, scope)).ledger?.closingChecklist;
    expect((await checklist())?.returns).toMatchObject([{ ready: false }]);
    await expect(f.t.mutation(api.operations.cashShift.change, close)).rejects.toThrow("cash_shift_pending");
    await dispatchChange(f.t, {
      ...f.courier.scope, order: f.ref, action: "deliver", expectedVersion: 2, operationId: nonce(72705),
    });
    expect((await checklist())?.returns).toMatchObject([{ ready: true, order: f.ref }]);
    const command = { ...cashier.scope, order: f.ref, cashShiftId: shiftId, action: "return_store" as const,
      expectedVersion: 3, operationId: nonce(72706) };
    await expect(f.t.mutation(api.operations.dispatch.change, { ...command, ...f.attendant.scope })).rejects.toThrow("client_forbidden");
    const result = await f.t.mutation(api.operations.dispatch.change, command);
    expect(result.storeReturn?.actor.operatorId).toBe(cashier.id);
    expect(await f.t.mutation(api.operations.dispatch.change, command)).toEqual(result);
    const remaining = await checklist();
    expect(remaining?.returns).toEqual([]);
    expect(remaining?.settlements).toMatchObject([{ order: f.ref }]);
  });

  it("DEC559 informa a pendência da saída e bloqueia retorno com pedido em rota, ator errado, unidade errada ou versão antiga", async () => {
    const f = await fixture();
    await f.assign();
    await dispatchChange(f.t, {
      ...f.courier.scope,
      order: f.ref,
      action: "depart",
      expectedVersion: 1,
      operationId: nonce(381100),
    });
    const input = {
      ...f.courier.scope,
      order: f.ref,
      action: "return_store" as const,
      expectedVersion: 2,
      operationId: nonce(381101),
    };
    await expect(
      f.t.mutation(api.operations.dispatch.change, input),
    ).rejects.toThrow("dispatch_invalid_state");
    await dispatchChange(f.t, {
      ...f.courier.scope,
      order: f.ref,
      action: "deliver",
      expectedVersion: 2,
      operationId: nonce(381102),
    });
    await expect(
      f.t.mutation(api.operations.dispatch.change, {
        ...input,
        credential: f.other.scope.credential,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.mutation(api.operations.dispatch.change, {
        ...input,
        ...f.attendant.scope,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.mutation(api.operations.dispatch.change, {
        ...input,
        unit: "filial-1",
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.mutation(api.operations.dispatch.change, input),
    ).rejects.toThrow("dispatch_conflict");
    const next = await f.order();
    await dispatchChange(f.t, {
      ...f.attendant.scope,
      order: next,
      action: "assign",
      courierId: f.courier.id,
      expectedVersion: 0,
      operationId: nonce(381103),
    });
    await dispatchChange(f.t, {
      ...f.courier.scope,
      order: next,
      action: "depart",
      expectedVersion: 1,
      operationId: nonce(381104),
    });
    await expect(
      f.t.mutation(api.operations.dispatch.change, {
        ...input,
        expectedVersion: 3,
      }),
    ).rejects.toThrow("dispatch_outing_pending");
    const detail = await f.t.query(api.operations.dispatch.detail, {
      ...f.courier.scope,
      order: f.ref,
    });
    expect(detail.dispatch?.storeReturn).toBeUndefined();
    expect(detail.returnBlocked).toBe(true);
    const route = await f.t.query(api.operations.dispatch.courierRoute, {
      credential: f.courier.scope.credential,
      unit: f.courier.scope.unit,
    });
    expect(route.outings[0].orders).toEqual(expect.arrayContaining([
      expect.objectContaining({ order: f.ref, delivered: true, eligible: true }),
      expect.objectContaining({ order: next, delivered: false, eligible: false }),
    ]));
  });

  it("conclui apenas após volta, apresentação e caixa autorizado, sem apagar diferenças", async () => {
    const f = await fixture();
    await f.assign();
    await dispatchChange(f.t, {
      ...f.courier.scope,
      order: f.ref,
      action: "depart",
      expectedVersion: 1,
      operationId: nonce(381200),
    });
    await dispatchChange(f.t, {
      ...f.courier.scope,
      order: f.ref,
      action: "deliver",
      expectedVersion: 2,
      operationId: nonce(381201),
    });
    const finance = { ...f.courier.scope, order: f.ref };
    await f.t.mutation(api.operations.finance.change, {
      ...finance,
      action: "receive",
      expectedVersion: 0,
      operationId: nonce(381202),
      payment: { method: "pix", amountCents: 1000 },
    });
    expect(
      (await f.t.query(api.operations.finance.detail, finance)).balanceCents,
    ).toBe(2000);
    await f.t.mutation(api.operations.finance.change, {
      ...finance,
      action: "receive_supplement",
      expectedVersion: 1,
      operationId: nonce(381203),
      payment: { method: "pix", amountCents: 2000 },
    });
    await expect(
      f.t.mutation(api.operations.finance.change, {
        ...finance,
        action: "present",
        expectedVersion: 2,
        operationId: nonce(381204),
        cashCents: 0,
      }),
    ).rejects.toThrow("finance_invalid_state");
    await f.t.mutation(api.operations.dispatch.change, {
      ...f.courier.scope,
      order: f.ref,
      action: "return_store",
      expectedVersion: 3,
      operationId: nonce(381205),
    });
    await returnFixtureTerminal(f, 381210);
    const returnQueue = await f.t.query(api.operations.dispatch.list, {
      ...f.courier.scope, state: "delivered", paginationOpts,
    });
    const settlementQueue = await f.t.query(api.operations.finance.queue, {
      ...f.courier.scope, view: "settlement", paginationOpts,
    });
    expect(returnQueue.page).toHaveLength(0);
    expect(settlementQueue.page.map((row) => row.order)).toContainEqual(f.ref);
    expect(await f.t.query(api.operations.finance.counts, f.courier.scope))
      .toMatchObject({ delivered: 0, settlement: 1 });
    await f.t.mutation(api.operations.finance.change, {
      ...finance,
      action: "present",
      expectedVersion: 2,
      operationId: nonce(381206),
      cashCents: 0,
    });
    await expect(
      f.t.mutation(api.operations.finance.change, {
        ...finance,
        action: "check",
        expectedVersion: 3,
        operationId: nonce(381207),
        cashCents: 0,
      }),
    ).rejects.toThrow("client_forbidden");
    expect(
      (await f.t.query(api.operations.finance.detail, finance)).completion
        .completed,
    ).toBe(false);
    const cashier = {
      ...f.manager.scope,
      mode: "caixa" as const,
      order: f.ref,
    };
    await f.t.mutation(api.operations.finance.change, {
      ...cashier,
      action: "check",
      expectedVersion: 3,
      operationId: nonce(381208),
      cashCents: 100,
      note: "Diferença conferida",
    });
    expect(
      (await f.t.query(api.operations.finance.detail, cashier)).completion
        .completed,
    ).toBe(false);
    const version = (await f.t.query(api.operations.finance.detail, cashier))
      .record!.version;
    await f.t.mutation(api.operations.finance.change, {
      ...cashier,
      action: "check",
      expectedVersion: version,
      operationId: nonce(381209),
      cashCents: 0,
      note: "Valor reconciliado",
    });
    const final = await f.t.query(api.operations.finance.detail, cashier);
    expect(final.completion.completed).toBe(true);
    expect(final.balanceCents).toBe(0);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderFinancialSales").collect()),
    ).toHaveLength(1);
  });
});

describe("DEC405: mídia privada no problema do entregador", () => {
  type Fixture = Awaited<ReturnType<typeof fixture>>;
  const ogg = new Blob(["OggSrelato de teste"], { type: "audio/ogg" });
  const png = new Blob(
    [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0])],
    { type: "image/png" },
  );
  const mp4 = new Blob([new Uint8Array([0, 0, 0, 0]), "ftypconteudo"], {
    type: "video/mp4",
  });
  function mediaScope(
    f: Fixture,
    purpose: "dispatch_issue" | "dispatch_solution" = "dispatch_issue",
    who = f.courier,
  ): ReasonMediaScope {
    return { ...who.scope, order: f.ref, purpose };
  }
  async function upload(
    f: Fixture,
    scope: ReasonMediaScope,
    blob = ogg,
    kind: "audio" | "image" | "video" = "audio",
  ) {
    const ticket = await f.t.mutation(mediaApi.prepareUpload, {
      scope,
      kind,
      fileName: "evidencia",
      contentType: blob.type,
      size: blob.size,
    });
    const metadata = new TextEncoder().encode(
      JSON.stringify({
        scope,
        attachmentId: ticket.attachmentId,
        operationId: nonce(405001),
        contentType: blob.type,
      }),
    );
    const length = new ArrayBuffer(4);
    new DataView(length).setUint32(0, metadata.length, false);
    const response = await f.t.fetch("/operations/reason-media", {
      method: "POST",
      headers: { "Content-Type": "application/x-alvorada-chat-upload" },
      body: new Blob([length, metadata, blob]),
    });
    return { id: ticket.attachmentId, response };
  }
  function command(
    f: Fixture,
    attachmentIds: Parameters<
      typeof f.t.mutation<typeof api.operations.dispatch.change>
    >[1]["attachmentIds"],
    extra: Partial<
      DispatchFunctionArgs<typeof api.operations.dispatch.change>
    > = {},
  ) {
    return {
      ...f.courier.scope,
      order: f.ref,
      action: "report_issue" as const,
      expectedVersion: 1,
      operationId: nonce(405002),
      note: "",
      attachmentIds,
      ...extra,
    };
  }
  const read = (f: Fixture, scope: ReasonMediaScope, attachmentId: string) =>
    f.t.fetch("/operations/reason-media", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope, attachmentId }),
    });
  it("aceita áudio sem texto, bloqueia saída e mantém histórico privado e idempotência", async () => {
    const f = await fixture();
    await f.assign();
    const scope = mediaScope(f);
    const audio = await upload(f, scope);
    expect(audio.response.status).toBe(200);
    const input = command(f, [audio.id]);
    const saved = await f.t.mutation(api.operations.dispatch.change, input);
    expect(saved.issue).toBe("Motivo em áudio");
    expect(saved.issueAttachmentIds).toEqual([audio.id]);
    expect(await f.t.mutation(api.operations.dispatch.change, input)).toEqual(
      saved,
    );
    expect((await read(f, scope, audio.id)).status).toBe(200);
    expect(
      (await read(f, { ...scope, ...f.attendant.scope }, audio.id)).status,
    ).toBe(200);
    expect(
      (await read(f, { ...scope, ...f.other.scope }, audio.id)).status,
    ).toBe(403);
    expect(
      (await read(f, { ...scope, purpose: "report" }, audio.id)).status,
    ).toBe(403);
    const events = await f.t.query(api.operations.dispatch.events, {
      ...f.courier.scope,
      order: f.ref,
      paginationOpts: { numItems: 20, cursor: null },
    });
    const problems = events.page.filter((e) => e.action === "report_issue");
    expect(problems).toHaveLength(1);
    expect(problems[0].note).toBe("");
    expect(problems[0].attachmentIds).toEqual([audio.id]);
    await expect(
      f.t.mutation(api.operations.dispatch.change, {
        ...input,
        action: "depart",
        attachmentIds: undefined,
        expectedVersion: 2,
        operationId: nonce(405003),
      }),
    ).rejects.toThrow("dispatch_invalid_state");
  });
  it("solução por áudio continua exclusiva de atendimento e preserva os dois anexos no histórico", async () => {
    const f = await fixture();
    await f.assign();
    const issueScope = mediaScope(f),
      issue = await upload(f, issueScope);
    await f.t.mutation(api.operations.dispatch.change, command(f, [issue.id]));
    await expect(
      f.t.mutation(mediaApi.prepareUpload, {
        scope: mediaScope(f, "dispatch_solution"),
        kind: "audio",
        fileName: "solucao.ogg",
        contentType: "audio/ogg",
        size: ogg.size,
      }),
    ).rejects.toThrow("reason_media_unavailable");
    const solutionScope = mediaScope(f, "dispatch_solution", f.attendant);
    const solution = await upload(f, solutionScope);
    expect(solution.response.status).toBe(200);
    const input = command(f, [solution.id], {
      ...f.attendant.scope,
      action: "resolve_issue",
      expectedVersion: 2,
      operationId: nonce(405004),
    });
    const solved = await f.t.mutation(api.operations.dispatch.change, input);
    expect(solved.issue).toBeNull();
    expect(solved.issueAttachmentIds).toBeUndefined();
    expect(await f.t.mutation(api.operations.dispatch.change, input)).toEqual(
      solved,
    );
    expect((await read(f, issueScope, issue.id)).status).toBe(200);
    expect(
      (await read(f, { ...solutionScope, ...f.courier.scope }, solution.id))
        .status,
    ).toBe(200);
    const events = await f.t.query(api.operations.dispatch.events, {
      ...f.attendant.scope,
      order: f.ref,
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(
      events.page
        .filter((e) => e.attachmentIds?.length)
        .map((e) => e.attachmentIds),
    ).toEqual([[issue.id], [solution.id]]);
  });
  it.each([
    ["image", png],
    ["video", mp4],
  ] as const)(
    "%s sozinho não substitui motivo e a rejeição não consome o anexo",
    async (kind, blob) => {
      const f = await fixture();
      await f.assign();
      const attachment = await upload(f, mediaScope(f), blob, kind);
      expect(attachment.response.status).toBe(200);
      await expect(
        f.t.mutation(
          api.operations.dispatch.change,
          command(f, [attachment.id]),
        ),
      ).rejects.toThrow("dispatch_invalid");
      const row = await f.t.run((ctx) => ctx.db.get(attachment.id));
      expect(row?.state).toBe("ready");
      const saved = await f.t.mutation(
        api.operations.dispatch.change,
        command(f, [attachment.id], { note: "Embalagem danificada" }),
      );
      expect(saved.issue).toBe("Embalagem danificada");
    },
  );
  it("outro entregador e outra unidade não podem reservar evidência deste despacho", async () => {
    const f = await fixture();
    await f.assign();
    for (const scope of [
      mediaScope(f, "dispatch_issue", f.other),
      { ...mediaScope(f), unit: "filial" },
    ])
      await expect(
        f.t.mutation(mediaApi.prepareUpload, {
          scope,
          kind: "audio",
          fileName: "x.ogg",
          contentType: "audio/ogg",
          size: ogg.size,
        }),
      ).rejects.toThrow("client_forbidden");
  });
  it("rejeita anexo reservado, de outro autor, finalidade, pedido, duplicado e ação sem mídia", async () => {
    const f = await fixture();
    await f.assign();
    const scope = mediaScope(f);
    const reserved = await f.t.mutation(mediaApi.prepareUpload, {
      scope,
      kind: "audio",
      fileName: "x.ogg",
      contentType: "audio/ogg",
      size: ogg.size,
    });
    await expect(
      f.t.mutation(
        api.operations.dispatch.change,
        command(f, [reserved.attachmentId]),
      ),
    ).rejects.toThrow("reason_media_unavailable");
    const audio = await upload(f, scope);
    expect(audio.response.status).toBe(200);
    for (const patch of [
      { purpose: "dispatch_solution" as const },
      { uploaderId: f.other.id },
      { orderKey: "outro-pedido" },
      { unit: "filial" },
      { expiresAt: 0 },
    ]) {
      const original = await f.t.run((ctx) => ctx.db.get(audio.id));
      await f.t.run((ctx) => ctx.db.patch(audio.id, patch));
      await expect(
        f.t.mutation(api.operations.dispatch.change, command(f, [audio.id])),
      ).rejects.toThrow("reason_media_unavailable");
      await f.t.run((ctx) =>
        ctx.db.patch(audio.id, {
          purpose: original!.purpose,
          uploaderId: original!.uploaderId,
          orderKey: original!.orderKey,
          unit: original!.unit,
          expiresAt: original!.expiresAt,
        }),
      );
    }
    await expect(
      f.t.mutation(
        api.operations.dispatch.change,
        command(f, [audio.id, audio.id]),
      ),
    ).rejects.toThrow("reason_media_unavailable");
    await expect(
      f.t.mutation(
        api.operations.dispatch.change,
        command(f, [audio.id], { action: "depart" }),
      ),
    ).rejects.toThrow("dispatch_invalid");
    const current = await f.t.query(api.operations.dispatch.detail, {
      ...f.courier.scope,
      order: f.ref,
    });
    expect(current.dispatch?.version).toBe(1);
    expect(current.dispatch?.issue).toBeNull();
    expect((await read(f, scope, audio.id)).status).toBe(403);
  });
  it("conteúdo inválido ou storage removido nunca confirma áudio como motivo", async () => {
    const f = await fixture();
    await f.assign();
    const scope = mediaScope(f);
    expect(
      (await upload(f, scope, new Blob(["invalido"], { type: "audio/ogg" })))
        .response.status,
    ).toBe(403);
    const audio = await upload(f, scope);
    expect(audio.response.status).toBe(200);
    await f.t.run(async (ctx) => {
      const row = await ctx.db.get(audio.id);
      await ctx.storage.delete(row!.storageId!);
    });
    await expect(
      f.t.mutation(api.operations.dispatch.change, command(f, [audio.id])),
    ).rejects.toThrow("reason_media_unavailable");
  });
});

async function receiveFixture(
  t: import("convex-test").TestConvex<typeof schema>,
  args: import("convex/server").FunctionArgs<
    typeof api.operations.dispatch.confirmReceipt
  >,
) {
  await t.mutation(api.operations.dispatch.checkReceipt, args);
  return t.mutation(api.operations.dispatch.confirmReceipt, args);
}

it("DEC434 — fila inicial PDV coincide com contagem e conserva restrições de atendimento", async () => {
  const f = await fixture();
  await f.t.run(async (ctx) => {
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "dispatch468",
      icon: "food",
      active: true,
      order: 1,
    });
    const produtoId = await ctx.db.insert("products", {
      categoryId,
      name: "Misto",
      description: "Teste",
      active: true,
      featured: false,
    });
    await ctx.db.insert("itensPedido", {
      pedidoId: f.ref.pedidoId,
      unit: "matriz",
      produtoId,
      nomeProdutoSnapshot: "Misto",
      categoriaProdutoSnapshot: "Lanches",
      precoProdutoSnapshot: 30,
      quantidade: 1,
      subtotal: 30,
      statusProducao: "aguardando",
      statusEntidade: "ativo",
      dataAdicionado: new Date().toISOString(),
    });
    await ctx.db.patch(f.ref.pedidoId, { status: "aberto" });
  });
  const query = (stage: "received" | "preparing" | "ready") =>
    f.t.query(api.operations.dispatch.journey, {
      ...f.attendant.scope,
      stage,
      origin: "pdv",
      paginationOpts,
    });
  expect((await query("received")).page.map((r) => r.order)).toEqual([f.ref]);
  expect((await query("ready")).page).toEqual([]);
  await f.t.run((ctx) =>
    ctx.db.patch(f.ref.pedidoId, { status: "em_producao" }),
  );
  expect((await query("received")).page).toEqual([]);
  expect((await query("preparing")).page.map((r) => r.order)).toEqual([f.ref]);
  await f.t.run((ctx) => ctx.db.patch(f.ref.pedidoId, { status: "cancelado" }));
  expect((await query("preparing")).page).toEqual([]);
  await expect(
    f.t.query(api.operations.dispatch.journey, {
      ...f.courier.scope,
      stage: "received",
      origin: "pdv",
      paginationOpts,
    }),
  ).rejects.toThrow("client_forbidden");
});
