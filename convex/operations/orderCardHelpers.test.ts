import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import type { CatalogRequestReceipt } from "../catalog/requestContracts";
import { currentReceipt } from "../catalog/requests";
import {
  briefItemSummary,
  manualContactSource,
  manualContactQueueContext,
  matchesOrderContact,
  operationalCardSummary,
  orderMatchesSearch,
  registeredBasketNumbers,
} from "./orderCardHelpers";

const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
};
const credential = "a".repeat(64);
async function fixture(role = "gerente") {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const actor = await ctx.db.insert("operators", {
      operatorId: "F335-helper",
      name: "Gerente",
      role,
      units: ["matriz"],
      active: true,
      pinHash: "fixture",
    });
    await ctx.db.insert("operatorSessions", {
      operatorRef: actor,
      credentialHash: await sessionDigest(credential),
      baseRole: role,
      units: ["matriz"],
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 60000,
    });
    const pedidoId = await ctx.db.insert("pedidos", {
      unit: "matriz",
      numero: "335001",
      canalOrigem: "balcao",
      modalidadeAtendimento: "delivery",
      status: "pronto",
      statusEntidade: "ativo",
      operadorAberturaId: actor,
      operadorAberturaNomeSnapshot: "Gerente",
      clienteNomeSnapshot: "Márcia Souza",
      clienteTelefoneSnapshot: "(69) 99999-1000",
      clienteCpfSnapshot: "private-cpf",
      totalBruto: 28,
      totalLiquido: 28,
      dataAbertura: "2026-10-09T12:00:00Z",
      enderecoEntrega: {
        logradouro: "private-road",
        numero: "4",
        bairro: "private-neighborhood",
        cep: "private-zip",
        cidade: "private-city",
        uf: "RO",
      },
    });
    return { actor, pedidoId };
  });
  const order = { kind: "presencial" as const, pedidoId: ids.pedidoId };
  return { t, ...ids, order };
}

describe("DEC-335: resumo e consulta autorizada do pedido", () => {
  it("DEC529 preserva destino no histórico de cancelado sem sugerir nova cobrança", async () => {
    const f = await fixture();
    await f.t.run((ctx) =>
      ctx.db.patch(f.pedidoId, {
        status: "cancelado",
        statusEntidade: "cancelado",
      }),
    );
    const summary = await f.t.run((ctx) =>
      operationalCardSummary(ctx, "matriz", f.order, []),
    );
    expect(summary.deliveryAddress?.cidade).toBe("private-city");
    expect(summary.deliveryPayment).toBeUndefined();
  });
  it("DEC523 mantém autor/ID registrado, inclusive inativo, sem trocar pelo nome atual", async () => {
    const f = await fixture();
    await f.t.run((ctx) =>
      ctx.db.patch(f.actor, { name: "Nome alterado", active: false }),
    );
    const summary = await f.t.run((ctx) =>
      operationalCardSummary(ctx, "matriz", f.order),
    );
    expect(summary.attendant).toEqual({ id: "F335-helper", name: "Gerente" });
    expect(
      (await f.t.run((ctx) => operationalCardSummary(ctx, "filial", f.order)))
        .attendant,
    ).toBeUndefined();
    await f.t.run((ctx) => ctx.db.delete(f.actor));
    expect(
      (await f.t.run((ctx) => operationalCardSummary(ctx, "matriz", f.order)))
        .attendant,
    ).toEqual({ name: "Gerente" });
  });
  it("DEC-338: fila presencial usa seção factual do pedido, sem inferir por telefone", async () => {
    const f = await fixture();
    expect(
      await f.t.run((ctx) => manualContactQueueContext(ctx, "matriz", f.order)),
    ).toEqual({ deliveryQueue: "delivery", presencialQueue: "delivery" });
    await f.t.run(async (ctx) => {
      const categoryId = await ctx.db.insert("categories", {
        name: "Lanches",
        slug: "draft468-helper",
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
        pedidoId: f.pedidoId,
        unit: "matriz",
        produtoId,
        nomeProdutoSnapshot: "Misto",
        categoriaProdutoSnapshot: "Lanches",
        precoProdutoSnapshot: 28,
        quantidade: 1,
        subtotal: 28,
        statusProducao: "aguardando",
        statusEntidade: "ativo",
        dataAdicionado: "2026-10-09T12:00:00Z",
      });
      await ctx.db.patch(f.pedidoId, {
        modalidadeAtendimento: "retirada",
        status: "aberto",
      });
    });
    expect(
      await f.t.run((ctx) => manualContactQueueContext(ctx, "matriz", f.order)),
    ).toEqual({ presencialQueue: "open", presencialSection: "balcao" });
    await f.t.run((ctx) =>
      ctx.db.patch(f.pedidoId, {
        modalidadeAtendimento: "mesa",
        canalOrigem: "garcom",
        status: "pronto",
      }),
    );
    expect(
      await f.t.run((ctx) => manualContactQueueContext(ctx, "matriz", f.order)),
    ).toEqual({ presencialQueue: "ready", presencialSection: "mesa" });
    expect(
      await f.t.run((ctx) => manualContactQueueContext(ctx, "filial", f.order)),
    ).toEqual({});
  });
  it("normaliza nome, telefone com/sem país e número do pedido; nome longo não invalida consulta", () => {
    expect(matchesOrderContact("marcia souza", "Márcia  Souza")).toBe(true);
    expect(
      matchesOrderContact("+55 (69) 99999-1000", "Outro", "69999991000"),
    ).toBe(true);
    expect(matchesOrderContact("69999991000", "Outro", "5569999991000")).toBe(
      true,
    );
    expect(matchesOrderContact("#000335", "Outro", null, "#000335")).toBe(true);
    expect(matchesOrderContact("#336", "Outro", null, "#000335")).toBe(false);
    expect(matchesOrderContact("souza", "A".repeat(101) + " Souza")).toBe(true);
    expect(() => matchesOrderContact("A".repeat(101), "Outro")).toThrow(
      "tracking_invalid_search",
    );
  });
  it("resume itens reais com quantidade e mantém receitas fora da projeção", () => {
    expect(
      briefItemSummary([
        { name: "Pizza M", quantity: 1, detail: "Calabresa + Frango" },
        { name: "Suco", quantity: 2 },
      ]),
    ).toBe("01 un. Pizza M · Calabresa + Frango · +01 item");
    expect(briefItemSummary([])).toBe("Nenhum item");
  });
  it("DEC-337: conta as quantidades já usadas no Pedido expansível, sem contar apenas linhas", async () => {
    const f = await fixture();
    const summary = await f.t.run((ctx) =>
      operationalCardSummary(ctx, "matriz", f.order, [
        { name: "Pizza", quantity: 2 },
        { name: "Suco", quantity: 3 },
      ]),
    );
    expect(summary.itemCount).toBe(5);
    const weighted = await f.t.run((ctx) =>
      operationalCardSummary(ctx, "matriz", f.order, [
        { name: "Produto por kg", quantity: 0.75 },
      ]),
    );
    expect(weighted.itemCount).toBe(0.75);
    expect(
      (
        await f.t.run((ctx) =>
          operationalCardSummary(ctx, "matriz", f.order, []),
        )
      ).itemCount,
    ).toBe(0);
  });
  it("não projeta cestinhas arquivadas e não cria fatos comerciais", async () => {
    const f = await fixture();
    expect(
      await f.t.run((ctx) => registeredBasketNumbers(ctx, "matriz", f.order)),
    ).toEqual([]);
    await f.t.run((ctx) =>
      ctx.db.insert("orderBasketControls", {
        unit: "matriz",
        order: f.order,
        orderKey: `presencial:${f.pedidoId}`,
        state: "in_use",
        version: 1,
        numbers: ["12", "15"],
        issued: {
          actor: { operatorId: f.actor, name: "Gerente", role: "gerente" },
          at: Date.now(),
        },
        updatedAt: Date.now(),
      }),
    );
    const before = await f.t.run((ctx) => ctx.db.get(f.pedidoId));
    const summary = await f.t.run((ctx) =>
      operationalCardSummary(ctx, "matriz", f.order, [
        { name: "Pizza", quantity: 1 },
      ]),
    );
    expect(summary).toMatchObject({
      itemSummary: "01 un. Pizza",
      basketNumbers: [],
      customerName: "Márcia Souza",
      totalCents: 2800,
      submittedAt: Date.parse("2026-10-09T12:00:00Z"),
    });
    // DEC529 authorizes only the registered delivery destination in internal cards.
    expect(summary.deliveryAddress).toEqual({
      logradouro: "private-road",
      numero: "4",
      bairro: "private-neighborhood",
      cidade: "private-city",
      uf: "RO",
    });
    expect(JSON.stringify(summary)).not.toMatch(
      /private-cpf|private-zip|receipt|record/,
    );
    expect(
      (await f.t.run((ctx) => operationalCardSummary(ctx, "filial", f.order)))
        .deliveryAddress,
    ).toBeUndefined();
    await f.t.run((ctx) =>
      ctx.db.patch(f.pedidoId, { modalidadeAtendimento: "consumo_local" }),
    );
    expect(
      (await f.t.run((ctx) => operationalCardSummary(ctx, "matriz", f.order)))
        .deliveryAddress,
    ).toBeUndefined();
    await f.t.run((ctx) =>
      ctx.db.patch(f.pedidoId, { modalidadeAtendimento: "delivery" }),
    );
    expect(
      await f.t.run((ctx) =>
        orderMatchesSearch(ctx, "matriz", f.order, "+55 (69) 99999-1000"),
      ),
    ).toBe(true);
    expect(
      await f.t.run((ctx) =>
        orderMatchesSearch(ctx, "filial", f.order, "marcia"),
      ),
    ).toBe(false);
    expect(await f.t.run((ctx) => ctx.db.get(f.pedidoId))).toEqual(before);
    expect(
      await f.t.run((ctx) => ctx.db.query("vendas").collect()),
    ).toHaveLength(0);
  });
  it("contato preserva designação do entregador e isolamento de unidade", async () => {
    const f = await fixture("delivery");
    const access = { credential, unit: "matriz", order: f.order };
    expect(await f.t.run((ctx) => manualContactSource(ctx, access))).toBeNull();
    await f.t.run((ctx) =>
      ctx.db.insert("orderDispatches", {
        unit: "matriz",
        order: f.order,
        orderKey: `pdv:${f.pedidoId}`,
        state: "assigned",
        version: 1,
        assignedTo: f.actor,
        assignedName: "Gerente",
        assigned: {
          actor: { operatorId: f.actor, name: "Gerente", role: "delivery" },
          at: Date.now(),
        },
      }),
    );
    expect(await f.t.run((ctx) => manualContactSource(ctx, access))).toEqual({
      phone: "69999991000",
      protocol: "#335001",
    });
    expect(
      await f.t.run((ctx) =>
        manualContactSource(ctx, { ...access, unit: "filial" }),
      ),
    ).toBeNull();
    expect(
      await f.t.run((ctx) =>
        manualContactSource(ctx, { ...access, credential: "b".repeat(64) }),
      ),
    ).toBeNull();
  });
});

describe("DEC-342: telefone e pagamento factuais no resumo autorizado", () => {
  async function catalogFixture(payment: CatalogRequestReceipt["payment"]) {
    const f = await fixture();
    const requestId = await f.t.run(async (ctx) => {
      const contact = {
        name: "Cliente catálogo",
        phone: "+55 (69) 99999-2000",
      };
      const address = {
        id: "home",
        logradouro: "private-road",
        numero: "4",
        bairro: "private-neighborhood",
        complemento: "private-complement",
        referencia: "private-reference",
      };
      const contextId = await ctx.db.insert("catalogCustomerContexts", {
        credentialHash: "fixture-customer",
        unit: "matriz",
        version: 1,
        contact,
        addresses: [address],
        selectedAddressId: address.id,
        ruralCustomer: false,
        createdAt: 1,
        updatedAt: 1,
      });
      const bag = {
        contractVersion: "catalog-checkout-bag-v2" as const,
        unit: "matriz" as const,
        contextVersion: 1,
        items: [],
        issues: [],
        subtotalCents: 2800,
        conditionsHash: "fixture-bag",
        priceChanged: false,
      };
      const bagQuoteId = await ctx.db.insert("catalogBagQuotes", {
        ...bag,
        contextId,
        inputs: [],
        requestId: "fixture-bag",
        fingerprint: "fixture-bag",
        issuedAt: 1,
        confirmedAt: 1,
      });
      const pickup = payment.collectionAt === "counter";
      const delivery = {
        unit: "matriz" as const,
        contextVersion: 1,
        ratesVersion: 1,
        fulfillment: pickup ? ("pickup" as const) : ("delivery" as const),
        destination: pickup ? null : address,
        rule: pickup ? ("pickup" as const) : ("urban" as const),
        ruleSource: pickup ? ("pickup" as const) : ("manager" as const),
        amountCents: pickup ? 0 : 300,
      };
      const deliveryQuoteId = await ctx.db.insert("catalogDeliveryQuotes", {
        ...delivery,
        contextId,
        requestId: "fixture-delivery",
        fingerprint: "fixture-delivery",
        issuedAt: 1,
        confirmedAt: 1,
      });
      return ctx.db.insert("catalogOrderRequests", {
        contractVersion: "catalog-order-request-v1",
        version: 1,
        unit: "matriz",
        status: "aguardando_atendente",
        contextVersion: 1,
        contact,
        bag: { ...bag, quoteId: bagQuoteId, issuedAt: 1, confirmedAt: 1 },
        delivery: {
          ...delivery,
          quoteId: deliveryQuoteId,
          issuedAt: 1,
          confirmedAt: 1,
        },
        subtotalCents: 2800,
        deliveryCents: delivery.amountCents,
        totalCents: 2800 + delivery.amountCents,
        payment,
        origin: "catalog",
        submittedAt: 1,
        contextId,
        bagQuoteId,
        deliveryQuoteId,
        fingerprint: "fixture-request",
        protocolNumber: 342001,
      });
    });
    return { ...f, order: { kind: "catalog" as const, requestId } };
  }
  it.each([
    {
      method: "credit",
      cashChange: null,
      cashTenderCents: null,
      changeCents: null,
      collectionAt: "delivery",
    },
    {
      method: "debit",
      cashChange: null,
      cashTenderCents: null,
      changeCents: null,
      collectionAt: "delivery",
    },
    {
      method: "pix",
      cashChange: null,
      cashTenderCents: null,
      changeCents: null,
      collectionAt: "delivery",
    },
    {
      method: "cash",
      cashChange: "change",
      cashTenderCents: 5000,
      changeCents: 1900,
      collectionAt: "delivery",
    },
    {
      method: "cash",
      cashChange: "exact",
      cashTenderCents: null,
      changeCents: 0,
      collectionAt: "counter",
    },
  ] satisfies CatalogRequestReceipt["payment"][])(
    "DEC529 projeta escolha $method/$cashChange/$collectionAt e destino autorizado, sem receber nem expor registros financeiros",
    async (payment) => {
      const f = await catalogFixture(payment);
      const before = await f.t.run((ctx) => ctx.db.get(f.order.requestId));
      const summary = await f.t.run((ctx) =>
        operationalCardSummary(ctx, "matriz", f.order, []),
      );
      expect(summary.phone).toBe("+55 (69) 99999-2000");
      expect(summary.payment).toEqual(payment);
      expect(summary).not.toHaveProperty("address");
      expect(summary).not.toHaveProperty("receipt");
      expect(summary).not.toHaveProperty("record");
      expect(summary).not.toHaveProperty("financialState");
      if (payment.collectionAt === "delivery") {
        expect(summary.deliveryAddress?.logradouro).toBe(
          before!.delivery.destination!.logradouro,
        );
        expect(summary.deliveryAddress).not.toHaveProperty("id");
        expect(summary.deliveryPayment).toMatchObject({
          status: "pending",
          receivedCents: 0,
          received: [],
        });
      } else {
        expect(summary.deliveryAddress).toBeUndefined();
        expect(summary.deliveryPayment).toBeUndefined();
      }
      expect(JSON.stringify(summary)).not.toMatch(
        /private-cpf|private-zip|confirmedBy|credential|pinHash/,
      );
      expect(await f.t.run((ctx) => ctx.db.get(f.order.requestId))).toEqual(
        before,
      );
      expect(
        await f.t.run((ctx) => ctx.db.query("orderFinancialRecords").collect()),
      ).toEqual([]);
    },
  );
  it.each([
    ["cash", undefined, null],
    ["cash", 7.5, 750],
    ["cash", 0, 0],
    ["cash", -1, null],
    ["Crédito legado", undefined, null],
  ] as const)(
    "presencial preserva %s e troco registrado %s sem inventar local, dinheiro entregue ou Sem troco",
    async (method, troco, changeCents) => {
      const f = await fixture();
      await f.t.run((ctx) =>
        ctx.db.patch(f.pedidoId, {
          formaPagamento: method,
          troco,
          modalidadeAtendimento: "mesa",
        }),
      );
      const summary = await f.t.run((ctx) =>
        operationalCardSummary(ctx, "matriz", f.order, []),
      );
      expect(summary.phone).toBe("(69) 99999-1000");
      expect(summary.payment).toEqual({
        method,
        cashChange: null,
        cashTenderCents: null,
        changeCents,
      });
      expect(summary.payment).not.toHaveProperty("collectionAt");
      expect(summary).not.toHaveProperty("financialState");
    },
  );
  it("forma e telefone ausentes permanecem ausentes; unidade diferente não recebe dados privados", async () => {
    const f = await fixture();
    await f.t.run((ctx) =>
      ctx.db.patch(f.pedidoId, {
        formaPagamento: "",
        clienteTelefoneSnapshot: undefined,
      }),
    );
    const unknown = await f.t.run((ctx) =>
      operationalCardSummary(ctx, "matriz", f.order, []),
    );
    expect(unknown).not.toHaveProperty("phone");
    expect(unknown).not.toHaveProperty("payment");
    await f.t.run((ctx) =>
      ctx.db.patch(f.pedidoId, {
        formaPagamento: "credit",
        clienteTelefoneSnapshot: "69999991000",
      }),
    );
    const otherUnit = await f.t.run((ctx) =>
      operationalCardSummary(ctx, "filial", f.order, []),
    );
    expect(otherUnit).not.toHaveProperty("phone");
    expect(otherUnit).not.toHaveProperty("payment");
    expect(otherUnit).not.toHaveProperty("customerName");
  });
  it("encaminhamento de catálogo depende do aceite, vínculo registrado e ausência de cancelamento, sem ler conferência", async () => {
    const f = await catalogFixture({
      method: "credit",
      cashChange: null,
      cashTenderCents: null,
      changeCents: null,
      collectionAt: "delivery",
    });
    const read = () =>
      f.t.run((ctx) => operationalCardSummary(ctx, "matriz", f.order, []));
    expect((await read()).productionForwarded).toBe(false);
    expect((await read()).catalogOrigin).toBe(true);
    expect((await read()).attendant).toBeUndefined();
    const acceptedOrderId = await f.t.run(async (ctx) => {
      const row = (await ctx.db.get(f.order.requestId))!;
      const id = await ctx.db.insert("catalogOperationalOrders", {
        requestId: row._id,
        unit: "matriz",
        mode: "atendimento",
        version: 1,
        sourceVersion: 1,
        state: "aceito",
        receipt: currentReceipt(row),
        routes: [],
        acceptedAt: 2,
        acceptedBy: { operatorId: f.actor, name: "Gerente", role: "gerente" },
      });
      await ctx.db.patch(row._id, { acceptedOrderId: id });
      return id;
    });
    expect((await read()).productionForwarded).toBe(false);
    await f.t.run((ctx) =>
      ctx.db.patch(f.order.requestId, {
        attendanceState: "aceito",
        acceptedOrderId,
      }),
    );
    expect((await read()).productionForwarded).toBe(true);
    expect((await read()).attendant).toEqual({
      id: "F335-helper",
      name: "Gerente",
    });
    expect(
      await f.t.run((ctx) => ctx.db.query("orderConferences").collect()),
    ).toEqual([]);
    await f.t.run((ctx) =>
      ctx.db.patch(f.order.requestId, {
        cancelled: {
          actor: { operatorId: f.actor, name: "Gerente", role: "gerente" },
          at: 3,
        },
      }),
    );
    expect((await read()).productionForwarded).toBe(false);
  });
  it("encaminhamento presencial usa somente itens ativos enviados; status/comanda não provam envio e recorte sem metadados fica desconhecido", async () => {
    const f = await fixture();
    const itemId = await f.t.run(async (ctx) => {
      const categoryId = await ctx.db.insert("categories", {
        name: "Teste",
        slug: "lanches",
        icon: "food",
        active: true,
        order: 1,
      });
      const productId = await ctx.db.insert("products", {
        name: "Teste",
        description: "Teste",
        categoryId,
        active: true,
        featured: false,
        basePrice: 28,
      });
      return ctx.db.insert("itensPedido", {
        pedidoId: f.pedidoId,
        unit: "matriz",
        produtoId: productId,
        nomeProdutoSnapshot: "Teste",
        precoProdutoSnapshot: 28,
        categoriaProdutoSnapshot: "Teste",
        quantidade: 1,
        subtotal: 28,
        statusProducao: "em_producao",
        statusEntidade: "ativo",
        dataAdicionado: "2026-10-13T00:00:00Z",
      });
    });
    const read = () =>
      f.t.run((ctx) => operationalCardSummary(ctx, "matriz", f.order));
    expect((await read()).productionForwarded).toBe(false);
    await f.t.run((ctx) => ctx.db.patch(itemId, { presencialSentAt: 1 }));
    expect((await read()).productionForwarded).toBe(true);
    expect(
      await f.t.run((ctx) =>
        operationalCardSummary(ctx, "matriz", f.order, [
          { name: "Teste", quantity: 1 },
        ]),
      ),
    ).not.toHaveProperty("productionForwarded");
    await f.t.run((ctx) =>
      ctx.db.patch(itemId, { statusEntidade: "cancelado" }),
    );
    expect((await read()).productionForwarded).toBe(false);
    await f.t.run(async (ctx) => {
      await ctx.db.patch(itemId, { statusEntidade: "ativo" });
      await ctx.db.patch(f.pedidoId, {
        adjustmentCancelled: {
          at: 1,
          actor: { operatorId: f.actor, name: "Gerente", role: "gerente" },
        },
      });
    });
    expect((await read()).productionForwarded).toBe(false);
    expect(
      (
        await f.t.run((ctx) =>
          operationalCardSummary(ctx, "matriz", f.order, []),
        )
      ).productionForwarded,
    ).toBe(false);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderConferences").collect()),
    ).toEqual([]);
  });
});

it("DEC356: resumo presencial consulta parcelas pela chave financeira canônica e mostra saldo factual", async () => {
  const f = await fixture();
  await f.t.run((ctx) =>
    ctx.db.insert("orderFinancialRecords", {
      unit: "matriz",
      order: f.order,
      orderKey: `pdv:${f.pedidoId}`,
      version: 1,
      state: "pending",
      updatedAt: Date.now(),
      receipt: {
        method: "pix",
        amountCents: 1000,
        tenderCents: null,
        changeCents: null,
        terminal: null,
        reference: null,
        fact: {
          at: Date.now(),
          actor: { operatorId: f.actor, name: "Gerente", role: "gerente" },
        },
      },
    }),
  );
  const summary = await f.t.run((ctx) =>
    operationalCardSummary(ctx, "matriz", f.order, []),
  );
  expect(summary.payment).toMatchObject({
    method: "pix",
    receivedCents: 1000,
    balanceCents: 1800,
    portions: [{ method: "pix", amountCents: 1000 }],
  });
  expect(JSON.stringify(summary.payment)).not.toMatch(
    /actor|reference|operatorId/,
  );
});
