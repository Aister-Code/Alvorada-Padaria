import { afterEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import { anyApi } from "convex/server";
import schema from "../schema";
import { api } from "../_generated/api";
import { dispatchKey } from "./dispatchContracts";
import { resolveOperationalItem } from "../catalog/bagResolver";
import { configuredItemFields } from "../venda/configuredItems";
import { enqueueConference } from "./fulfillment";
const prints = anyApi.operations.attendancePrints,
  queue = anyApi.operations.printQueue,
  stations = anyApi.operations.printStations;
const modules = {
  "./operations/fulfillment.ts": () => import("./fulfillment"),
  "./_generated/api.js": () => import("../_generated/api"),
  "./_generated/server.js": () => import("../_generated/server"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./business/profile.ts": () => import("../business/profile"),
  "./operations/attendancePrints.ts": () => import("./attendancePrints"),
  "./operations/printQueue.ts": () => import("./printQueue"),
  "./operations/printStations.ts": () => import("./printStations"),
  "./catalog/alvoradaMigration.ts": () =>
    import("../catalog/alvoradaMigration"),
  "./catalog/customerContexts.ts": () => import("../catalog/customerContexts"),
  "./catalog/bag.ts": () => import("../catalog/bag"),
  "./catalog/delivery.ts": () => import("../catalog/delivery"),
  "./catalog/requests.ts": () => import("../catalog/requests"),
  "./catalog/attendanceOrders.ts": () => import("../catalog/attendanceOrders"),
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");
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
  const t = convexTest(schema, modules);
  let n = 524000;
  const credential = nonce(++n),
    attendant = nonce(++n),
    production = nonce(++n);
  const rows = await t.run(async (ctx) => {
    const operatorId = await ctx.db.insert("operators", {
      operatorId: "524",
      name: "Gestora fictícia",
      role: "gerente",
      units: ["matriz"],
      active: true,
      pinHash: "pin_4826",
    });
    await ctx.db.insert("operators", {
      operatorId: "524A",
      name: "Atendente fictício",
      role: "atendente",
      units: ["matriz"],
      active: true,
      pinHash: "pin_4826",
    });
    await ctx.db.insert("operators", {
      operatorId: "524P",
      name: "Produção fictícia",
      role: "producao",
      units: ["matriz"],
      active: true,
      pinHash: "pin_4826",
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
      name: "Produto fictício",
      price: 60,
      basePrice: 60,
      priceStatus: "confirmado",
      active: true,
      featured: false,
    });
    const pedidoId = await ctx.db.insert("pedidos", {
      unit: "matriz",
      numero: "000022",
      canalOrigem: "balcao",
      modalidadeAtendimento: "consumo_local",
      status: "aberto",
      statusEntidade: "ativo",
      operadorAberturaId: operatorId,
      operadorAberturaNomeSnapshot: "Gestora fictícia",
      clienteNomeSnapshot: "Cliente fictício",
      totalBruto: 120,
      totalLiquido: 120,
      desconto: 0,
      dataAbertura: new Date().toISOString(),
    });
    const itemId = await ctx.db.insert("itensPedido", {
      pedidoId,
      unit: "matriz",
      produtoId: productId,
      nomeProdutoSnapshot: "Produto fictício",
      precoProdutoSnapshot: 60,
      categoriaProdutoSnapshot: "Lanches",
      quantidade: 2,
      subtotal: 120,
      statusProducao: "aguardando",
      statusEntidade: "ativo",
      dataAdicionado: new Date().toISOString(),
      observacaoItem: "Sem manteiga",
    });
    const order = { kind: "presencial" as const, pedidoId };
    const fact = {
      at: Date.now(),
      actor: { operatorId, name: "Gestora fictícia", role: "gerente" },
    };
    const financeId = await ctx.db.insert("orderFinancialRecords", {
      unit: "matriz",
      order,
      orderKey: dispatchKey(order),
      version: 1,
      state: "pending",
      receipt: {
        method: "cash",
        amountCents: 5000,
        tenderCents: 5000,
        changeCents: 0,
        terminal: null,
        reference: null,
        fact,
      },
      updatedAt: Date.now(),
    });
    await ctx.db.insert("businessProfiles", {
      unit: "matriz",
      identity,
      version: 1,
      updated: fact,
    });
    return { operatorId, productId, pedidoId, itemId, financeId, order };
  });
  for (const [operatorId, token] of [
    ["524", credential],
    ["524A", attendant],
    ["524P", production],
  ])
    await t.mutation(api.auth.operators.loginOperator, {
      operatorId,
      pinHash: "pin_4826",
      credential: token,
    });
  const scope = { credential, unit: "matriz" },
    args = { ...scope, order: rows.order };
  const send = async (
    kind: "conference" | "payment" | "both" = "conference",
    extra: Record<string, unknown> = {},
  ) => {
    const current = await t.query(prints.context, args);
    return t.mutation(prints.enqueue, {
      ...args,
      requestId: nonce(++n),
      expectedFingerprint: current.fingerprint,
      kind,
      ...extra,
    });
  };
  const station = async () => {
    const result = await t.mutation(stations.configure, {
      ...scope,
      expectedVersion: 0,
      printerName: "Elgin i9",
      copies: 1,
      enabled: true,
      renewConnection: false,
    });
    const auth = {
      stationId: result.station.id,
      secret: result.connectionSecret,
    };
    await t.mutation(stations.heartbeat, { ...auth, ready: true });
    return auth;
  };
  return {
    t,
    ...rows,
    scope,
    args,
    attendant,
    production,
    send,
    station,
    id: () => nonce(++n),
  };
}
afterEach(() => vi.useRealTimers());
it("DEC528 confere identidade factual e troco no documento, sem confundir com quem imprime", async () => {
  const f = await fixture();
  await f.t.run(async (ctx) => {
    await ctx.db.patch(f.pedidoId, {
      modalidadeAtendimento: "delivery",
      status: "pronto",
      conferenceRequired: true,
    });
    await ctx.db.patch(f.itemId, {
      statusProducao: "pronto",
      presencialSentAt: Date.now(),
      presencialSentBy: f.operatorId,
    });
    const record = (await ctx.db.get(f.financeId))!;
    await ctx.db.patch(f.financeId, {
      paymentPreference: {
        method: "pix",
        portions: [
          { method: "pix", amountCents: 5000 },
          { method: "cash", amountCents: 7000 },
        ],
        cashChange: "change",
        cashTenderCents: 10000,
      },
      receipt: {
        ...record.receipt!,
        method: "pix",
        tenderCents: null,
        changeCents: null,
      },
    });
    await enqueueConference(
      ctx,
      "matriz",
      f.order,
      (await ctx.db.get(f.operatorId))!,
    );
  });
  const conference = (await f.t.query(
    api.operations.fulfillment.detail,
    f.args,
  ))!;
  await f.t.mutation(api.operations.fulfillment.change, {
    ...f.args,
    action: "confirm",
    expectedVersion: conference.version,
    expectedFingerprint: conference.reviewFingerprint,
    operationId: f.id(),
  });
  const scope = { ...f.args, credential: f.attendant };
  const current = await f.t.query(prints.context, scope);
  await f.t.mutation(prints.enqueue, {
    ...scope,
    kind: "conference",
    requestId: f.id(),
    expectedFingerprint: current.fingerprint,
  });
  const document = (
    await f.t.run((ctx) => ctx.db.query("cashPrintDocuments").collect())
  )[0].document;
  expect(document.conferenceReviewer).toEqual({
    id: "524",
    name: "Gestora fictícia",
  });
  expect(document.issuedBy.name).toBe("Atendente fictício");
  expect(document.deliveryPayment).toMatchObject({
    parts: [{ method: "cash", amountCents: 7000 }],
    tenderCents: 10000,
    changeCents: 3000,
    acknowledged: false,
  });
  expect(document.receivedCents).toBe(5000);
  expect(document.balanceCents).toBe(7000);
});
describe("DEC527 — produção por posto na fila do caixa", () => {
  async function sentFixture() {
    const f = await fixture();
    await f.t.run(async (ctx) => {
      await ctx.db.patch(f.productId, { subcategory: "Tradicionais" });
      await ctx.db.patch(f.pedidoId, {
        modalidadeAtendimento: "delivery",
        status: "em_producao",
      });
      await ctx.db.patch(f.itemId, {
        presencialSentAt: Date.now(),
        presencialWorkStation: "tradicionais",
      });
    });
    return f;
  }
  it("não oferece produção antes do envio físico", async () => {
    const f = await fixture();
    const data = await f.t.query(prints.context, f.args);
    expect(data.productionAvailable).toBe(false);
  });
  it("emite receita sem finanças e não altera etapa ou pagamento; duplo toque recupera a mesma solicitação", async () => {
    const f = await sentFixture();
    const data = await f.t.query(prints.context, f.args);
    const args = {
      ...f.args,
      kind: "production",
      requestId: f.id(),
      expectedFingerprint: data.productionFingerprint,
    };
    const one = await f.t.mutation(prints.enqueue, args);
    expect(await f.t.mutation(prints.enqueue, args)).toEqual(one);
    const saved = await f.t.query(prints.document, {
      ...f.scope,
      jobId: one.jobs[0],
    });
    expect(saved.document).toMatchObject({
      kind: "production",
      customer: "Cliente fictício",
      items: [],
      payments: [],
      totalCents: 0,
      receivedCents: 0,
    });
    expect(saved.document.production).toMatchObject({
      revision: 1,
      complement: false,
      parts: [
        {
          station: "tradicionais",
          responsible: null,
          items: [
            {
              quantity: 2,
              details: [{ label: "Observação", text: "Sem manteiga" }],
            },
          ],
        },
      ],
    });
    const state = await f.t.run(async (ctx) => ({
      order: await ctx.db.get(f.pedidoId),
      finance: await ctx.db.get(f.financeId),
      jobs: await ctx.db.query("cashPrintJobs").collect(),
    }));
    expect(state.order?.status).toBe("em_producao");
    expect(state.finance?.receipt?.amountCents).toBe(5000);
    expect(state.jobs).toHaveLength(1);
    await f.t.run((ctx) =>
      ctx.db.patch(f.itemId, { quantidade: 3, subtotal: 180 }),
    );
    expect(await f.t.mutation(prints.enqueue, args)).toEqual(one);
  });
  it("complemento contém só alteração e mantém a emissão anterior imutável", async () => {
    const f = await sentFixture();
    let data = await f.t.query(prints.context, f.args);
    const first = await f.t.mutation(prints.enqueue, {
      ...f.args,
      kind: "production",
      requestId: f.id(),
      expectedFingerprint: data.productionFingerprint,
    });
    await f.t.run(async (ctx) => {
      await ctx.db.patch(f.itemId, { quantidade: 3, subtotal: 180 });
      await ctx.db.patch(f.pedidoId, { totalBruto: 180, totalLiquido: 180 });
    });
    data = await f.t.query(prints.context, f.args);
    const second = await f.t.mutation(prints.enqueue, {
      ...f.args,
      kind: "production",
      requestId: f.id(),
      expectedFingerprint: data.productionFingerprint,
    });
    const current = await f.t.query(prints.document, {
      ...f.scope,
      jobId: second.jobs[0],
    });
    expect(current.document.production).toMatchObject({
      revision: 2,
      complement: true,
      parts: [{ items: [{ quantity: 3, action: "replace" }] }],
    });
    expect(
      (await f.t.query(prints.document, { ...f.scope, jobId: first.jobs[0] }))
        .document.production.parts[0].items[0].quantity,
    ).toBe(2);
  });
  it("impressão automática é opt-in e não repete uma receita já emitida", async () => {
    const f = await sentFixture();
    await f.station();
    const { printProductionOnSend } = await import("./productionPrints");
    const send = () =>
      f.t.run(async (ctx) =>
        printProductionOnSend(
          ctx,
          "matriz",
          f.order,
          (await ctx.db.get(f.operatorId))!,
        ),
      );
    await send();
    expect(
      await f.t.run((ctx) => ctx.db.query("cashPrintJobs").collect()),
    ).toHaveLength(0);
    await f.t.mutation(stations.configure, {
      ...f.scope,
      expectedVersion: 1,
      printerName: "Elgin i9",
      copies: 1,
      enabled: true,
      renewConnection: false,
      productionOnSend: true,
    });
    await send();
    await send();
    expect(
      await f.t.run((ctx) => ctx.db.query("cashPrintJobs").collect()),
    ).toHaveLength(1);
    await f.t.run((ctx) =>
      ctx.db.patch(f.itemId, { statusEntidade: "inativo" }),
    );
    await send();
    const docs = await f.t.run((ctx) =>
      ctx.db.query("cashPrintDocuments").collect(),
    );
    expect(
      docs.find((row) => row.document.production?.revision === 2)?.document
        .production?.parts[0].items[0].action,
    ).toBe("cancel");
  });
  it("não amplia as permissões para emissão", async () => {
    const f = await sentFixture();
    const data = await f.t.query(prints.context, f.args);
    await expect(
      f.t.mutation(prints.enqueue, {
        ...f.args,
        credential: f.production,
        kind: "production",
        requestId: f.id(),
        expectedFingerprint: data.productionFingerprint,
      }),
    ).rejects.toThrow("client_forbidden");
  });
});
it("DEC524 — a fila da unidade processa um trabalho por vez, inclusive imprimir ambos", async () => {
  const f = await fixture(),
    auth = await f.station();
  await f.send("both");
  const first = await f.t.mutation(queue.claim, auth);
  expect(first).toBeTruthy();
  expect(await f.t.mutation(queue.claim, auth)).toBeNull();
  await f.t.mutation(queue.acknowledge, {
    ...auth,
    jobId: first.jobId,
    attemptId: first.attemptId,
    state: "sent",
  });
  const second = await f.t.mutation(queue.claim, auth);
  expect(second.jobId).not.toBe(first.jobId);
});
it("DEC524 — pedido arquivado não emite nova conferência", async () => {
  const f = await fixture();
  await f.t.run((ctx) =>
    ctx.db.patch(f.pedidoId, { statusEntidade: "inativo" }),
  );
  await expect(f.send()).rejects.toThrow("print_unavailable");
});
it("DEC524 — pedido recebido pelo catálogo usa os mesmos documentos e recibo parcial", async () => {
  const f = await fixture();
  await f.t.mutation(api.catalog.alvoradaMigration.applyToDev, {
    target: "DEV",
    confirm: "APPLY_CATALOG_INSTANCE_ALVORADA_001_TO_DEV",
  });
  const product = await f.t.run(async (ctx) =>
    (await ctx.db.query("products").collect()).find(
      (row) => row.documentalId === "PIZ-S-001",
    )!,
  );
  const customer = f.id();
  const opened = await f.t.mutation(api.catalog.customerContexts.open, {
    credential: customer,
    initialData: {
      contact: { name: "Cliente catálogo fictício", phone: "69999990000" },
      addresses: [
        {
          id: "home",
          logradouro: "Rua fictícia",
          numero: "1",
          bairro: "Centro",
          complemento: "",
          referencia: "",
        },
      ],
      selectedAddressId: "home",
    },
  });
  const input = {
    itemKey: "catalog524",
    productKey: product.documentKey!,
    quantity: 2,
    optionKey: null,
    legacySizeIndex: null,
    complements: [],
    upgradeKey: null,
    note: "Assada ao ponto",
    expectedUnitCents: 6000,
    pizza: {
      mode: "single" as const,
      size: "G" as const,
      flavorKeys: [product.documentKey!],
      borderKey: "none",
      removed: { flavor1: [], flavor2: [] },
      previewComplements: [],
    },
  };
  const preview = (await f.t.query(api.catalog.bag.preview, {
    credential: customer,
    items: [input],
  }))!;
  const bag = await f.t.mutation(api.catalog.bag.quote, {
    credential: customer,
    requestId: f.id(),
    expectedContextVersion: opened.version,
    items: [input],
    confirm: true,
    expectedConditionsHash: preview.conditionsHash,
  });
  const destination = {
    credential: customer,
    fulfillment: "pickup" as const,
    addressId: null,
  };
  const shipping = (await f.t.query(
    api.catalog.delivery.preview,
    destination,
  ))!;
  const delivery = await f.t.mutation(api.catalog.delivery.quote, {
    ...destination,
    requestId: f.id(),
    expectedContextVersion: opened.version,
    confirm: true,
    expectedRatesVersion: shipping.ratesVersion,
    expectedAmountCents: shipping.amountCents,
  });
  const receipt = await f.t.mutation(api.catalog.requests.submit, {
    credential: customer,
    operationId: f.id(),
    expectedContextVersion: opened.version,
    bagQuoteId: bag.quoteId,
    deliveryQuoteId: delivery.quoteId,
    expectedTotalCents: bag.subtotalCents! + delivery.amountCents,
    payment: { method: "credit", cashChange: null, cashTenderCents: null },
  });
  await f.t.mutation(api.catalog.attendanceOrders.accept, {
    ...f.scope,
    unit: "matriz",
    mode: "atendimento",
    requestId: receipt.requestId,
    expectedVersion: receipt.version,
  });
  const order = { kind: "catalog" as const, requestId: receipt.requestId };
  await f.t.run(async (ctx) => {
    const old = (await ctx.db.get(f.financeId))!;
    await ctx.db.insert("orderFinancialRecords", {
      unit: "matriz",
      order,
      orderKey: dispatchKey(order),
      version: 1,
      state: "pending",
      receipt: {
        ...old.receipt!,
        method: "pix",
        amountCents: 5000,
        tenderCents: null,
        changeCents: null,
      },
      updatedAt: Date.now(),
    });
  });
  const scope = { ...f.scope, order },
    context = await f.t.query(prints.context, scope);
  const result = await f.t.mutation(prints.enqueue, {
    ...scope,
    kind: "both",
    requestId: f.id(),
    expectedFingerprint: context.fingerprint,
  });
  const document = await f.t.query(prints.document, {
    ...f.scope,
    jobId: result.jobs[0],
  });
  expect(document.document).toMatchObject({
    modality: "Retirada",
    customer: "Cliente catálogo fictício",
    totalCents: 12000,
    receivedCents: 5000,
    balanceCents: 7000,
    attendant: { id: "524" },
  });
  expect(document.document.items[0].quantity).toBe(2);
});
describe("DEC524 — conferência e recibos factuais", () => {
  it("emite conferência 120/50/70 e apenas itens ativos sem mudar pedido ou financeiro", async () => {
    const f = await fixture();
    await f.t.run(async (ctx) => {
      const item = (await ctx.db.get(f.itemId))!;
      const { _id, _creationTime, ...data } = item;
      void _id;
      void _creationTime;
      await ctx.db.insert("itensPedido", {
        ...data,
        nomeProdutoSnapshot: "Item anterior cancelado",
        statusEntidade: "cancelado",
      });
    });
    const before = await f.t.run(async (ctx) => ({
      pedido: await ctx.db.get(f.pedidoId),
      finance: await ctx.db.get(f.financeId),
    }));
    const result = await f.send();
    const data = await f.t.query(prints.document, {
      ...f.scope,
      jobId: result.jobs[0],
    });
    expect(data.document).toMatchObject({
      totalCents: 12000,
      receivedCents: 5000,
      balanceCents: 7000,
      attendant: { id: "524", name: "Gestora fictícia" },
    });
    expect(data.document.items).toHaveLength(1);
    expect(data.document.items[0]).toMatchObject({
      quantity: 2,
      subtotalCents: 12000,
      details: [{ label: "Observação", text: "Sem manteiga" }],
    });
    expect(
      await f.t.run(async (ctx) => ({
        pedido: await ctx.db.get(f.pedidoId),
        finance: await ctx.db.get(f.financeId),
      })),
    ).toEqual(before);
  });
  it("recibo de parcial contém somente o recebimento escolhido", async () => {
    const f = await fixture();
    await f.t.run(async (ctx) => {
      const record = (await ctx.db.get(f.financeId))!;
      await ctx.db.patch(record._id, {
        version: 2,
        supplements: [
          {
            ...record.receipt!,
            method: "pix",
            amountCents: 2000,
            tenderCents: null,
            changeCents: null,
          },
        ],
      });
    });
    const result = await f.send("payment", { paymentKeys: ["receipt"] });
    const { document } = await f.t.query(prints.document, {
      ...f.scope,
      jobId: result.jobs[0],
    });
    expect(document.selectedPaymentKeys).toEqual(["receipt"]);
    expect(document.receivedCents).toBe(7000);
    expect(document.balanceCents).toBe(5000);
    expect(
      document.payments.find((p: { key: string }) => p.key === "receipt")
        .amountCents,
    ).toBe(5000);
  });
  it("imprimir ambos cria dois trabalhos da mesma posição financeira", async () => {
    const f = await fixture(),
      result = await f.send("both");
    expect(result.jobs).toHaveLength(2);
    const docs = await Promise.all(
      result.jobs.map((jobId: (typeof result.jobs)[number]) =>
        f.t.query(prints.document, { ...f.scope, jobId }),
      ),
    );
    expect(docs.map((value) => value.document.kind)).toEqual([
      "conference",
      "payment",
    ]);
    expect(docs.every((value) => value.document.balanceCents === 7000)).toBe(
      true,
    );
  });
  it("transporte repetido não duplica fila e operação alterada é rejeitada", async () => {
    const f = await fixture(),
      context = await f.t.query(prints.context, f.args);
    const args = {
      ...f.args,
      requestId: f.id(),
      expectedFingerprint: context.fingerprint,
      kind: "both",
    };
    const first = await f.t.mutation(prints.enqueue, args);
    expect(await f.t.mutation(prints.enqueue, args)).toEqual(first);
    expect(
      await f.t.run((ctx) => ctx.db.query("cashPrintJobs").collect()),
    ).toHaveLength(2);
    await expect(
      f.t.mutation(prints.enqueue, { ...args, kind: "conference" }),
    ).rejects.toThrow("print_conflict");
  });
  it("pagamento ou item alterado após abrir opções exige revisão", async () => {
    const f = await fixture(),
      context = await f.t.query(prints.context, f.args);
    await f.t.run((ctx) =>
      ctx.db.patch(f.financeId, { version: 2, issue: "Conferir recebimento" }),
    );
    await expect(
      f.t.mutation(prints.enqueue, {
        ...f.args,
        kind: "conference",
        requestId: f.id(),
        expectedFingerprint: context.fingerprint,
      }),
    ).rejects.toThrow("print_conflict");
    expect(
      await f.t.run((ctx) => ctx.db.query("cashPrintJobs").collect()),
    ).toEqual([]);
  });
  it("sem recebimento, sem empresa, rascunho vazio e cancelado não emitem recibos novos", async () => {
    const f = await fixture();
    await f.t.run((ctx) => ctx.db.patch(f.financeId, { receipt: undefined }));
    await expect(f.send("payment")).rejects.toThrow(
      "print_payment_unavailable",
    );
    await f.t.run(async (ctx) => {
      const profile = await ctx.db.query("businessProfiles").first();
      await ctx.db.delete(profile!._id);
    });
    await expect(f.send()).rejects.toThrow("business_profile_missing");
    await f.t.run((ctx) =>
      ctx.db.patch(f.itemId, { statusEntidade: "cancelado" }),
    );
    await expect(f.t.query(prints.context, f.args)).rejects.toThrow(
      "print_unavailable",
    );
  });
  it("conferência e recibo são bloqueados para sessão, unidade ou papel não autorizados", async () => {
    const f = await fixture();
    await expect(
      f.t.query(prints.context, { ...f.args, credential: nonce(9) }),
    ).rejects.toThrow("client_unauthenticated");
    await expect(
      f.t.query(prints.context, { ...f.args, unit: "outra" }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(prints.context, { ...f.args, credential: f.production }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(prints.context, { ...f.args, credential: f.attendant }),
    ).resolves.toMatchObject({ totalCents: 12000 });
  });
  it.each(["mesa", "delivery", "encomenda"])(
    "cobre modalidade %s sem mudar etapa",
    async (mode) => {
      const f = await fixture();
      await f.t.run((ctx) =>
        ctx.db.patch(
          f.pedidoId,
          mode === "encomenda"
            ? {
                encomenda: {
                  dueAt: Date.now() + 1000,
                  version: 1,
                  details: {
                    flavors: "",
                    measure: "",
                    decoration: "",
                    note: "",
                  },
                },
              }
            : { modalidadeAtendimento: mode },
        ),
      );
      const result = await f.send();
      const { document } = await f.t.query(prints.document, {
        ...f.scope,
        jobId: result.jobs[0],
      });
      expect(document.modality).toContain(
        mode === "encomenda"
          ? "Encomenda"
          : mode === "mesa"
            ? "Mesa"
            : "Delivery",
      );
      expect((await f.t.run((ctx) => ctx.db.get(f.pedidoId)))?.status).toBe(
        "aberto",
      );
    },
  );
  it("devolução reduz recebido e pendência financeira impede novo recibo", async () => {
    const f = await fixture();
    await f.t.run(async (ctx) => {
      const record = (await ctx.db.get(f.financeId))!;
      await ctx.db.patch(record._id, {
        refunds: [
          {
            method: "cash",
            amountCents: 1000,
            reference: "Ajuste fictício",
            fact: record.receipt!.fact,
          },
        ],
      });
    });
    const result = await f.send();
    const { document } = await f.t.query(prints.document, {
      ...f.scope,
      jobId: result.jobs[0],
    });
    expect(document).toMatchObject({
      receivedCents: 4000,
      refundedCents: 1000,
      balanceCents: 8000,
    });
    await f.t.run((ctx) => ctx.db.patch(f.financeId, { issue: "Conferir" }));
    await expect(f.send("payment")).rejects.toThrow(
      "print_payment_unavailable",
    );
  });
  it("recibo do atalho fixa a faixa da operação e não inclui pagamento posterior", async () => {
    const f = await fixture();
    await f.t.run(async (ctx) => {
      const record = (await ctx.db.get(f.financeId))!;
      await ctx.db.insert("orderFinancialEvents", {
        unit: "matriz",
        orderKey: dispatchKey(f.order),
        actor: record.receipt!.fact.actor,
        version: 1,
        at: record.receipt!.fact.at,
        action: "receive",
        before: "{}",
        after: JSON.stringify(record),
      });
      await ctx.db.patch(record._id, {
        version: 2,
        supplements: [
          {
            ...record.receipt!,
            method: "pix",
            amountCents: 2000,
            tenderCents: null,
            changeCents: null,
          },
        ],
      });
    });
    const result = await f.send("payment", {
      paymentFromVersion: 0,
      paymentThroughVersion: 1,
    });
    const { document } = await f.t.query(prints.document, {
      ...f.scope,
      jobId: result.jobs[0],
    });
    expect(document.selectedPaymentKeys).toEqual(["receipt"]);
    await f.t.run(async (ctx) => {
      const record = (await ctx.db.get(f.financeId))!;
      await ctx.db.patch(record._id, {
        receipt: { ...record.receipt!, amountCents: 4000 },
      });
    });
    await expect(
      f.send("payment", { paymentFromVersion: 0, paymentThroughVersion: 1 }),
    ).rejects.toThrow("print_payment_unavailable");
  });
  it("preserva duas metades, retiradas e observação dos snapshots aprovados", async () => {
    const f = await fixture();
    await f.t.mutation(api.catalog.alvoradaMigration.applyToDev, {
      target: "DEV",
      confirm: "APPLY_CATALOG_INSTANCE_ALVORADA_001_TO_DEV",
    });
    await f.t.run(async (ctx) => {
      const flavors = (await ctx.db.query("products").collect())
        .filter((product) => product.documentalId?.startsWith("PIZ-S-"))
        .slice(0, 2);
      const item = await resolveOperationalItem(ctx, {
        itemKey: "pizza524",
        productKey: flavors[0].documentKey!,
        quantity: 2,
        optionKey: null,
        legacySizeIndex: null,
        complements: [],
        upgradeKey: null,
        note: "Assada ao ponto",
        expectedUnitCents: 6000,
        pizza: {
          mode: "double",
          size: "G",
          flavorKeys: flavors.map((flavor) => flavor.documentKey!),
          borderKey: "none",
          removed: { flavor1: [], flavor2: [] },
          previewComplements: [],
        },
      });
      const pedido = (await ctx.db.get(f.pedidoId))!;
      await ctx.db.patch(f.itemId, { statusEntidade: "cancelado" });
      await ctx.db.insert("itensPedido", configuredItemFields(pedido, item));
      await ctx.db.patch(pedido._id, {
        totalBruto: item.totalCents / 100,
        totalLiquido: item.totalCents / 100,
      });
    });
    const result = await f.send();
    const { document } = await f.t.query(prints.document, {
      ...f.scope,
      jobId: result.jobs[0],
    });
    expect(document.items).toHaveLength(1);
    expect(
      document.items[0].details.filter((d: { label: string }) =>
        /ª metade/.test(d.label),
      ),
    ).toHaveLength(2);
    expect(document.items[0].details.at(-1)).toEqual({
      label: "Observação",
      text: "Assada ao ponto",
    });
  });
});
describe("DEC524 — estação, fila e reimpressão", () => {
  it("segredo é exibido somente na criação; consulta e histórico não o vazam", async () => {
    const f = await fixture(),
      auth = await f.station();
    expect(auth.secret).toMatch(/^[a-f0-9]{64}$/);
    const read = await f.t.query(stations.read, f.scope);
    expect(JSON.stringify(read)).not.toContain(auth.secret);
    expect(JSON.stringify(read)).not.toContain("secretHash");
    await expect(
      f.t.mutation(stations.configure, {
        ...f.scope,
        credential: f.attendant,
        expectedVersion: 1,
        printerName: "Elgin i9",
        copies: 1,
        enabled: true,
        renewConnection: true,
      }),
    ).rejects.toThrow("client_forbidden");
  });
  it("renovar conexão revoga imediatamente o token anterior", async () => {
    const f = await fixture(),
      old = await f.station();
    const next = await f.t.mutation(stations.configure, {
      ...f.scope,
      expectedVersion: 1,
      printerName: "Elgin i9",
      copies: 1,
      enabled: true,
      renewConnection: true,
    });
    await expect(f.t.query(stations.settings, old)).rejects.toThrow(
      "print_station_unauthorized",
    );
    await expect(
      f.t.query(stations.settings, {
        stationId: next.station.id,
        secret: next.connectionSecret,
      }),
    ).resolves.toMatchObject({ printerName: "Elgin i9" });
  });
  it("fila aguarda estação e reivindicação concorrente não duplica trabalho", async () => {
    const f = await fixture();
    const result = await f.send();
    expect(result.station.online).toBe(false);
    const auth = await f.station();
    const claims = await Promise.all([
      f.t.mutation(queue.claim, auth),
      f.t.mutation(queue.claim, auth),
    ]);
    expect(claims.filter(Boolean)).toHaveLength(1);
    const claim = claims.find(Boolean)!;
    await f.t.mutation(queue.acknowledge, {
      ...auth,
      jobId: claim.jobId,
      attemptId: claim.attemptId,
      state: "sent",
    });
    await f.t.mutation(queue.acknowledge, {
      ...auth,
      jobId: claim.jobId,
      attemptId: claim.attemptId,
      state: "sent",
    });
    const history = await f.t.query(prints.history, f.args);
    expect(
      history.filter((event: { action: string }) => event.action === "sent"),
    ).toHaveLength(1);
  });
  it("resultado incerto não é reenviado automaticamente e requer conferência explícita", async () => {
    const f = await fixture(),
      auth = await f.station();
    await f.send();
    const claim = await f.t.mutation(queue.claim, auth);
    await f.t.run((ctx) =>
      ctx.db.patch(claim.jobId, { leaseUntil: Date.now() - 1 }),
    );
    expect(await f.t.mutation(queue.claim, auth)).toBeNull();
    const request = {
      ...f.scope,
      jobId: claim.jobId,
      requestId: f.id(),
      confirmedNotPrinted: false,
    };
    await expect(f.t.mutation(queue.retry, request)).rejects.toThrow(
      "print_confirmation_required",
    );
    await f.t.mutation(queue.retry, { ...request, confirmedNotPrinted: true });
    const retry = await f.t.mutation(queue.claim, auth);
    expect(retry.attemptId).not.toBe(claim.attemptId);
    await expect(
      f.t.mutation(queue.acknowledge, {
        ...auth,
        jobId: claim.jobId,
        attemptId: claim.attemptId,
        state: "sent",
      }),
    ).rejects.toThrow("print_conflict");
  });
  it("reimpressão mantém snapshot mesmo após mudar item, empresa e cancelamento", async () => {
    const f = await fixture(),
      auth = await f.station();
    const first = await f.send("payment"),
      claim = await f.t.mutation(queue.claim, auth);
    await f.t.mutation(queue.acknowledge, {
      ...auth,
      jobId: claim.jobId,
      attemptId: claim.attemptId,
      state: "sent",
    });
    const original = await f.t.query(prints.document, {
      ...f.scope,
      jobId: first.jobs[0],
    });
    await f.t.run(async (ctx) => {
      await ctx.db.patch(f.pedidoId, { status: "cancelado" });
      const profile = (await ctx.db.query("businessProfiles").first())!;
      await ctx.db.patch(profile._id, {
        identity: { ...identity, tradeName: "Outro nome fictício" },
      });
    });
    const copy = await f.t.mutation(queue.reprint, {
      ...f.scope,
      jobId: first.jobs[0],
      requestId: f.id(),
    });
    const result = await f.t.query(prints.document, {
      ...f.scope,
      jobId: copy.jobId,
    });
    expect(result.document).toEqual(original.document);
    expect(result.reprint).toBe(true);
    await expect(f.send()).rejects.toThrow("print_unavailable");
  });
  it("outro usuário sem acesso não consulta documento nem altera tentativas", async () => {
    const f = await fixture(),
      result = await f.send();
    await expect(
      f.t.query(prints.document, {
        ...f.scope,
        credential: f.production,
        jobId: result.jobs[0],
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.mutation(queue.retry, {
        ...f.scope,
        unit: "outra",
        jobId: result.jobs[0],
        requestId: f.id(),
        confirmedNotPrinted: true,
      }),
    ).rejects.toThrow("print_unavailable");
  });
  it("teste da estação é fictício, idempotente e não cria pedido ou recebimento", async () => {
    const f = await fixture(),
      request = { ...f.scope, requestId: f.id() };
    const before = await f.t.run(async (ctx) => ({
      orders: (await ctx.db.query("pedidos").collect()).length,
      finance: (await ctx.db.query("orderFinancialRecords").collect()).length,
    }));
    const one = await f.t.mutation(prints.test, request);
    expect(await f.t.mutation(prints.test, request)).toEqual(one);
    expect(
      (await f.t.query(prints.document, { ...f.scope, jobId: one.jobId }))
        .document.kind,
    ).toBe("test");
    expect(
      await f.t.run(async (ctx) => ({
        orders: (await ctx.db.query("pedidos").collect()).length,
        finance: (await ctx.db.query("orderFinancialRecords").collect()).length,
      })),
    ).toEqual(before);
  });
});
