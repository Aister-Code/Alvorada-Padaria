import { confirmFixtureOrder } from "../operations/testConferenceFlow";
import { afterEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import schema from "../schema";
import { api } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
import type { BagInput } from "../catalog/bagContracts";
import { encomendaRange } from "./contracts";
import { stageConversationsPage } from "../../src/pages/catalog/_components/useStageConversations";
import {
  encomendaCreate,
  encomendaAdvance,
  encomendaDetail,
  encomendaList,
  encomendaSummary,
  encomendaImages,
  encomendaUpload,
} from "../../src/pages/encomendas/api";
type Native = ApiFromModules<{ chat: typeof import("../chat/native") }>["chat"];
const conversation = makeFunctionReference<
  "query",
  Native["conversation"]["_args"],
  Native["conversation"]["_returnType"]
>("chat/native:conversation");
const send = makeFunctionReference<
  "mutation",
  Native["send"]["_args"],
  Native["send"]["_returnType"]
>("chat/native:send");
const markRead = makeFunctionReference<
  "mutation",
  Native["markRead"]["_args"],
  Native["markRead"]["_returnType"]
>("chat/native:markRead");
const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./encomendas/orders.ts": () => import("./orders"),
  "./encomendas/media.ts": () => import("./media"),
  "./operations/finance.ts": () => import("../operations/finance"),
  "./operations/orderPayment.ts": () => import("../operations/orderPayment"),
  "./operations/fulfillment.ts": () => import("../operations/fulfillment"),
  "./operations/dispatch.ts": () => import("../operations/dispatch"),
  "./operations/stageConversations.ts": () =>
    import("../operations/stageConversations"),
  "./venda/presencial.ts": () => import("../venda/presencial"),
  "./venda/presencialPreparation.ts": () =>
    import("../venda/presencialPreparation"),
  "./production/board.ts": () => import("../production/board"),
  "./chat/native.ts": () => import("../chat/native"),
};
const key = (n: number) => n.toString(16).padStart(64, "0"),
  scope = { credential: key(1), unit: "matriz" as const },
  details = {
    flavors: "Chocolate",
    measure: "2 kg",
    decoration: "Flores",
    note: "Sem amendoim",
  };
let next = 100;
async function fixture(role = "gerente", unit = "matriz") {
  const t = convexTest(schema, modules);
  const data = await t.run(async (ctx) => {
    const actor = await ctx.db.insert("operators", {
      operatorId: "FIXTURE-379",
      name: "Equipe fictícia",
      role,
      units: [unit],
      active: true,
      pinHash: "fixture",
    });
    await ctx.db.insert("operatorSessions", {
      credentialHash: await sessionDigest(scope.credential),
      operatorRef: actor,
      baseRole: role,
      units: [unit],
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 3600000,
    });
    const category = await ctx.db.insert("categories", {
      name: "Caldos",
      slug: "caldos",
      icon: "food",
      active: true,
      order: 1,
    });
    const product = await ctx.db.insert("products", {
      name: "Produto fictício",
      description: "Receita de teste",
      documentKey: "fixture-379",
      categoryId: category,
      basePrice: 30,
      priceStatus: "confirmado",
      active: true,
      featured: false,
      productionSector: "cozinha",
      origin: "produzido",
    });
    const client = await ctx.db.insert("clientRegistrations", {
      unit,
      code: 1,
      kind: "presencial",
      name: "Cliente fictício",
      phone: "69999990000",
      cpfAuthorized: false,
      ruralCustomer: false,
      version: 1,
      searchText: "cliente ficticio 69999990000",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      addresses: [
        {
          id: "home",
          logradouro: "Rua de teste",
          numero: "1",
          bairro: "Centro",
          cidade: "Alvorada do Oeste",
          uf: "RO",
          cep: "76930000",
          complemento: "",
          referencia: "",
          locationConfirmed: true,
        },
      ],
    });
    return { actor, product, client };
  });
  const local = { ...scope, unit },
    input: BagInput = {
      itemKey: "fixture-item",
      productKey: "fixture-379",
      quantity: 1,
      optionKey: null,
      legacySizeIndex: null,
      complements: [],
      upgradeKey: null,
      note: "Observação do produto",
      expectedUnitCents: 3000,
      pizza: null,
    };
  const dueAt = Date.now() + 86400000;
  const create = (extra = {}) =>
    t.mutation(encomendaCreate, {
      ...local,
      requestId: key(next++),
      clientId: data.client,
      dueAt,
      details,
      items: [input],
      fulfillment: "pickup",
      ...extra,
    });
  return { t, ...data, scope: local, input, create };
}
afterEach(() => vi.useRealTimers());

it("DEC510 mantém histórico de encomendas recente primeiro, sem perder páginas antigas", async () => {
  const f = await fixture(),
    saved = await f.create();
  const now = Date.now();
  vi.useFakeTimers();
  for (let index = 1; index <= 23; index++) {
    vi.setSystemTime(now + index * 1000);
    await f.t.run((ctx) =>
      ctx.db.insert("eventosPedido", {
        pedidoId: saved.pedidoId,
        unit: "matriz",
        tipo: "pedido_alterado",
        categoria: "operacional",
        operadorId: f.actor,
        operadorNomeSnapshot: "Ruth",
        timestamp: new Date().toISOString(),
      }),
    );
  }
  const before = await f.t.run((ctx) =>
    ctx.db.query("eventosPedido").collect(),
  );
  const first = await f.t.query(api.encomendas.orders.events, {
    ...f.scope,
    pedidoId: saved.pedidoId,
    paginationOpts: { numItems: 20, cursor: null },
  });
  const next = await f.t.query(api.encomendas.orders.events, {
    ...f.scope,
    pedidoId: saved.pedidoId,
    paginationOpts: { numItems: 20, cursor: first.continueCursor },
  });
  const all = [...first.page, ...next.page];
  expect(all).toHaveLength(before.length);
  expect(new Set(all.map((row) => row._id)).size).toBe(before.length);
  expect(all.map((row) => row.timestamp)).toEqual(
    all
      .map((row) => row.timestamp)
      .sort()
      .reverse(),
  );
  expect(first.page[0].timestamp).toBe(new Date(now + 23000).toISOString());
  expect(
    await f.t.run((ctx) => ctx.db.query("eventosPedido").collect()),
  ).toEqual(before);
});
describe("DEC-379 Encomendas integradas", () => {
  it("respeita preço e precisão do quilo sem transformar peso em quantidade de itens", async () => {
    const f = await fixture();
    await f.t.run((ctx) => ctx.db.patch(f.product, { saleUnit: "kg" }));
    const saved = await f.create({ items: [{ ...f.input, quantity: 2.5 }] });
    const result = await f.t.query(encomendaDetail, {
      ...scope,
      pedidoId: saved.pedidoId,
    });
    expect(result).toMatchObject({ totalCents: 7500, itemCount: 1 });
    expect(result.product).toContain("2,500 kg");
    expect(result.cardSummary?.itemCount).toBe(1);
  });
  it("grava preço autoritativo, especificações, criação única e não antecipa a produção", async () => {
    const f = await fixture(),
      requestId = key(next++),
      saved = await f.create({ requestId });
    expect(await f.create({ requestId })).toEqual(saved);
    const state = await f.t.run(async (ctx) => ({
      orders: await ctx.db.query("pedidos").collect(),
      items: await ctx.db.query("itensPedido").collect(),
      conferences: await ctx.db.query("orderConferences").collect(),
      events: await ctx.db.query("eventosPedido").collect(),
    }));
    expect(state.orders).toHaveLength(1);
    expect(state.orders[0].totalLiquido).toBe(30);
    expect(state.items[0].presencialSentAt).toBeUndefined();
    expect(state.items[0].configurationSnapshot?.note).toContain(
      "Sem amendoim",
    );
    expect(state.conferences).toHaveLength(0);
    expect(state.events[0].tipo).toBe("encomenda_criada");
    expect(
      (await f.t.query(encomendaDetail, { ...scope, pedidoId: saved.pedidoId }))
        .stage,
    ).toBe("confirm");
    expect(
      (
        await f.t.query(api.venda.presencial.list, {
          ...scope,
          view: "balcao",
          paginationOpts: { numItems: 10, cursor: null },
        })
      ).page,
    ).toHaveLength(0);
    await expect(
      f.create({ items: [{ ...f.input, expectedUnitCents: 1 }] }),
    ).rejects.toThrow("bag_review_required");
  });
  it("confirma sem produzir e inicia uma única vez na produção e conferência existentes", async () => {
    const f = await fixture(),
      saved = await f.create(),
      target = { ...scope, pedidoId: saved.pedidoId };
    await f.t.mutation(encomendaAdvance, {
      ...target,
      action: "confirm",
      expectedVersion: 1,
      requestId: key(next++),
    });
    expect((await f.t.query(encomendaDetail, target)).stage).toBe("scheduled");
    expect(
      await f.t.run((ctx) => ctx.db.query("orderConferences").collect()),
    ).toHaveLength(0);
    const request = {
      ...target,
      action: "start" as const,
      expectedVersion: 2,
      requestId: key(next++),
    };
    await f.t.mutation(encomendaAdvance, request);
    await f.t.mutation(encomendaAdvance, request);
    const state = await f.t.run(async (ctx) => ({
      items: await ctx.db.query("itensPedido").collect(),
      conferences: await ctx.db.query("orderConferences").collect(),
    }));
    expect(state.items[0]).toMatchObject({
      statusProducao: "em_producao",
      presencialWorkStation: "tradicionais",
      presencialWorkVersion: 1,
    });
    expect(state.conferences).toHaveLength(1);
    expect((await f.t.query(encomendaDetail, target)).stage).toBe("preparing");
    await expect(
      f.t.mutation(encomendaAdvance, { ...request, requestId: key(next++) }),
    ).rejects.toThrow("encomenda_conflict");
    const board = await f.t.query(api.production.board.list, {
      ...scope,
      station: "all",
      limit: 20,
    });
    expect(
      board.items.some(
        (row) =>
          row.order?.kind === "presencial" &&
          row.order.pedidoId === saved.pedidoId,
      ),
    ).toBe(true);
  });
  it("mantém prazo, telefone e pesquisa antes da paginação, sem alterar registros", async () => {
    const f = await fixture(),
      later = await f.create();
    await f.t.run(async (ctx) => {
      for (let i = 0; i < 14; i++) {
        const prior = (await ctx.db.get(later.pedidoId))!;
        const { _id, _creationTime, ...fields } = prior;
        void _id;
        void _creationTime;
        await ctx.db.insert("pedidos", {
          ...fields,
          numero: String(i + 2).padStart(6, "0"),
          clienteNomeSnapshot: "Outro cliente",
          clienteTelefoneSnapshot: "11111111111",
          encomenda: { ...fields.encomenda!, dueAt: Date.now() + 1000 + i },
        });
      }
    });
    const result = await f.t.query(encomendaList, {
      ...scope,
      period: "all",
      search: "69999990000",
      paginationOpts: { numItems: 1, cursor: null },
    });
    expect(result.page.map((row) => row.id)).toEqual([later.pedidoId]);
    expect((await f.t.query(encomendaSummary, scope)).counts.confirm).toBe(15);
    const today = encomendaRange("today", Date.parse("2026-10-17T03:30:00Z"));
    expect(new Date(today.to).toISOString()).toBe("2026-10-17T04:00:00.000Z");
  });
  it.each(["matriz", "filial-1"])(
    "sinal parcial e quitação usam recebimentos reais sem encerrar o preparo em %s",
    async (unit) => {
      const f = await fixture("gerente", unit),
        saved = await f.create(),
        order = { kind: "presencial" as const, pedidoId: saved.pedidoId },
        finance = { ...f.scope, mode: "caixa" as const, order };
      await f.t.mutation(api.operations.finance.change, {
        ...finance,
        action: "receive",
        expectedVersion: 0,
        operationId: key(next++),
        payment: {
          method: "cash",
          amountCents: 1000,
          tenderCents: 1000,
          changeCents: 0,
        },
      });
      const partial = await f.t.query(encomendaDetail, {
        ...f.scope,
        pedidoId: saved.pedidoId,
      });
      expect(partial).toMatchObject({
        receivedCents: 1000,
        remainingCents: 2000,
        stage: "confirm",
      });
      await expect(
        f.t.mutation(api.operations.finance.change, {
          ...finance,
          action: "check",
          expectedVersion: 1,
          operationId: key(next++),
          cashCents: 1000,
        }),
      ).rejects.toThrow("finance_conflict");
      await f.t.mutation(api.operations.finance.change, {
        ...finance,
        action: "receive_supplement",
        expectedVersion: 1,
        operationId: key(next++),
        payment: { method: "pix", amountCents: 2000 },
      });
      await f.t.mutation(api.operations.finance.change, {
        ...finance,
        action: "check",
        expectedVersion: 2,
        operationId: key(next++),
        cashCents: 1000,
      });
      const final = await f.t.query(encomendaDetail, {
        ...f.scope,
        pedidoId: saved.pedidoId,
      });
      expect(final).toMatchObject({
        receivedCents: 3000,
        remainingCents: 0,
        stage: "confirm",
      });
      expect(
        await f.t.run(
          async (ctx) => (await ctx.db.get(saved.pedidoId))!.status,
        ),
      ).toBe("aberto");
      expect(
        await f.t.run((ctx) => ctx.db.query("vendas").collect()),
      ).toHaveLength(1);
    },
  );
  it("calcula entrega pelo endereço e tabela vigentes e recusa endereço ausente", async () => {
    const f = await fixture();
    await expect(f.create({ fulfillment: "delivery" })).rejects.toThrow(
      "change_address_required",
    );
    const saved = await f.create({
        fulfillment: "delivery",
        addressId: "home",
      }),
      detail = await f.t.query(encomendaDetail, {
        ...scope,
        pedidoId: saved.pedidoId,
      });
    expect(detail).toMatchObject({
      totalCents: 3300,
      fulfillment: "delivery",
      address: { logradouro: "Rua de teste" },
    });
  });
  it.each(["pickup", "delivery"] as const)(
    "só conclui %s depois do preparo, conferência, recebimento físico e financeiro",
    async (fulfillment) => {
      const f = await fixture(),
        saved = await f.create({
          fulfillment,
          ...(fulfillment === "delivery" ? { addressId: "home" } : {}),
        }),
        target = { ...scope, pedidoId: saved.pedidoId },
        order = { kind: "presencial" as const, pedidoId: saved.pedidoId },
        financial = { ...scope, mode: "caixa" as const, order },
        total = fulfillment === "delivery" ? 3300 : 3000;
      await f.t.mutation(api.operations.finance.change, {
        ...financial,
        action: "receive",
        expectedVersion: 0,
        operationId: key(next++),
        payment: { method: "pix", amountCents: total },
      });
      await f.t.mutation(api.operations.finance.change, {
        ...financial,
        action: "check",
        expectedVersion: 1,
        operationId: key(next++),
        cashCents: 0,
      });
      await f.t.mutation(encomendaAdvance, {
        ...target,
        action: "confirm",
        expectedVersion: 1,
        requestId: key(next++),
      });
      await f.t.mutation(encomendaAdvance, {
        ...target,
        action: "start",
        expectedVersion: 2,
        requestId: key(next++),
      });
      const item = (
        await f.t.run((ctx) =>
          ctx.db
            .query("itensPedido")
            .withIndex("by_pedido", (q) => q.eq("pedidoId", saved.pedidoId))
            .collect(),
        )
      )[0];
      await f.t.mutation(api.venda.presencialPreparation.complete, {
        ...scope,
        sector: "cozinha",
        itemId: item._id,
        expectedVersion: 1,
        requestId: key(next++),
      });
      expect((await f.t.query(encomendaDetail, target)).stage).toBe("ready");
      const conference = await confirmFixtureOrder(f.t, { ...scope, order });
      await f.t.mutation(api.operations.fulfillment.change, {
        ...scope,
        order,
        action: "release",
        expectedVersion: conference.version,
        expectedFingerprint: conference.reviewFingerprint,
        operationId: key(next++),
      });
      expect((await f.t.query(encomendaDetail, target)).stage).toBe("ready");
      if (fulfillment === "pickup") {
        const current = (await f.t.query(api.operations.fulfillment.detail, {
          ...scope,
          order,
        }))!;
        await f.t.mutation(api.operations.fulfillment.change, {
          ...scope,
          order,
          action: "service",
          expectedVersion: current.version,
          operationId: key(next++),
        });
      } else {
        const courierToken = key(98),
          courierId = await f.t.run(async (ctx) => {
            const id = await ctx.db.insert("operators", {
              operatorId: "COURIER-379",
              name: "Entregador fictício",
              role: "delivery",
              units: ["matriz"],
              pinHash: "fixture",
              active: true,
            });
            await ctx.db.insert("operatorSessions", {
              credentialHash: await sessionDigest(courierToken),
              operatorRef: id,
              baseRole: "delivery",
              units: ["matriz"],
              authVersion: 0,
              createdAt: Date.now(),
              expiresAt: Date.now() + 3600000,
            });
            return id;
          });
        await f.t.mutation(api.operations.dispatch.change, {
          ...scope,
          mode: "atendimento",
          order,
          action: "assign",
          courierId,
          expectedVersion: 0,
          operationId: key(next++),
        });
        const delivery = {
            credential: courierToken,
            unit: "matriz",
            mode: "delivery" as const,
            order,
          },
          current = await f.t.query(api.operations.dispatch.detail, delivery);
        await expect(
          f.t.mutation(api.operations.dispatch.change, {
            ...delivery,
            action: "depart",
            expectedVersion: 1,
            operationId: key(next++),
          }),
        ).rejects.toThrow("dispatch_receipt_required");
        await f.t.mutation(api.operations.dispatch.checkReceipt, {
          ...delivery,
          expectedVersion: 1,
          expectedFingerprint: current.handoff.fingerprint,
        });
        await f.t.mutation(api.operations.dispatch.confirmReceipt, {
          ...delivery,
          expectedVersion: 1,
          expectedFingerprint: current.handoff.fingerprint,
        });
        await f.t.mutation(api.operations.dispatch.change, {
          ...delivery,
          action: "depart",
          expectedVersion: 1,
          operationId: key(next++),
        });
        expect((await f.t.query(encomendaDetail, target)).stage).toBe("ready");
        await f.t.mutation(api.operations.dispatch.change, {
          ...delivery,
          action: "deliver",
          expectedVersion: 2,
          operationId: key(next++),
        });
        expect((await f.t.query(encomendaDetail, target)).stage).toBe("ready");
        await f.t.mutation(api.operations.dispatch.change, {
          ...delivery,
          action: "return_store",
          expectedVersion: 3,
          operationId: key(next++),
        });
      }
      expect((await f.t.query(encomendaDetail, target)).stage).toBe(
        "completed",
      );
      expect(
        await f.t.run((ctx) => ctx.db.query("vendas").collect()),
      ).toHaveLength(1);
    },
  );
  it.each(["delivery", "producao", "superadmin"])(
    "não amplia autorização do perfil %s",
    async (role) => {
      const f = await fixture(role);
      await expect(f.create()).rejects.toThrow("client_forbidden");
    },
  );
  it("recusa outra unidade, consumidor geral, prazo passado e etapa fora de sequência", async () => {
    const f = await fixture();
    await expect(f.create({ unit: "outra" })).rejects.toThrow(
      "client_forbidden",
    );
    await expect(f.create({ dueAt: Date.now() - 1 })).rejects.toThrow(
      "encomenda_invalid",
    );
    const saved = await f.create();
    await expect(
      f.t.mutation(encomendaAdvance, {
        ...scope,
        pedidoId: saved.pedidoId,
        action: "start",
        expectedVersion: 1,
        requestId: key(next++),
      }),
    ).rejects.toThrow("encomenda_conflict");
    await f.t.run((ctx) => ctx.db.patch(f.client, { kind: "general" }));
    await expect(f.create()).rejects.toThrow("invalid_customer_data");
  });
  it("vincula chat apenas ao contexto privado do cadastro, leitura não encerra a pendência", async () => {
    const f = await fixture(),
      saved = await f.create(),
      target = {
        kind: "order" as const,
        order: { kind: "presencial" as const, pedidoId: saved.pedidoId },
      },
      operatorScope = { audience: "operator" as const, ...scope };
    expect(
      await f.t.query(conversation, { scope: operatorScope, target }),
    ).toBeNull();
    await f.t.run(async (ctx) => {
      const contextId = await ctx.db.insert("catalogCustomerContexts", {
        credentialHash: await sessionDigest(key(99)),
        unit: "matriz",
        version: 1,
        contact: { name: "Cliente fictício", phone: "69999990000" },
        addresses: [],
        selectedAddressId: null,
        ruralCustomer: false,
        registrationId: f.client,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      await ctx.db.patch(f.client, { catalogContextId: contextId });
    });
    const customerScope = {
      audience: "customer" as const,
      credential: key(99),
    };
    const sent = await f.t.mutation(send, {
      scope: customerScope,
      target,
      text: "Dúvida sobre a encomenda",
      operationId: key(next++),
    });
    await f.t.mutation(markRead, {
      scope: operatorScope,
      threadId: sent.threadId,
      throughSeq: 1,
    });
    expect(
      await f.t.query(conversation, { scope: operatorScope, target }),
    ).toMatchObject({ pending: true, unreadCount: 0 });
    const directory = await f.t.query(stageConversationsPage, {
      ...scope,
      selection: { kind: "encomendas", period: "all", stage: "confirm" },
      paginationOpts: { numItems: 10, cursor: null },
    });
    expect(directory.page.map((row) => row.order)).toEqual([target.order]);
    await f.t.run(async (ctx) => {
      await ctx.db.insert("catalogCustomerContexts", {
        credentialHash: await sessionDigest(key(97)),
        unit: "matriz",
        version: 1,
        contact: { name: "Outra sessão", phone: "69999990000" },
        addresses: [],
        selectedAddressId: null,
        ruralCustomer: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    });
    expect(
      await f.t.query(conversation, {
        scope: { audience: "customer", credential: key(97) },
        target,
      }),
    ).toBeNull();
    await f.t.run((ctx) =>
      ctx.db.patch(f.client, { catalogContextId: undefined }),
    );
    expect(
      await f.t.query(conversation, { scope: customerScope, target }),
    ).toBeNull();
  });
  it("protege fotos por pedido e perfil, bloqueia dados de arquivo inválidos", async () => {
    const f = await fixture(),
      saved = await f.create();
    expect(
      await f.t.query(encomendaImages, { ...scope, pedidoId: saved.pedidoId }),
    ).toEqual([]);
    await expect(
      f.t.action(encomendaUpload, {
        ...scope,
        pedidoId: saved.pedidoId,
        fileName: "foto.jpg",
        base64: "PHNjcmlwdD4=",
        operationId: key(next++),
      }),
    ).rejects.toThrow("encomenda_invalid_photo");
    await expect(
      f.t.query(encomendaImages, {
        ...scope,
        unit: "outra",
        pedidoId: saved.pedidoId,
      }),
    ).rejects.toThrow("client_forbidden");
  });
  it("salva referência com autor, repete sem duplicar e mantém limite sem arquivos órfãos", async () => {
    const f = await fixture(),
      saved = await f.create(),
      payload = {
        ...scope,
        pedidoId: saved.pedidoId,
        fileName: "referencia.jpg",
        base64: "/9j/2Q==",
        operationId: key(next++),
      };
    const result = await f.t.action(encomendaUpload, payload);
    expect(await f.t.action(encomendaUpload, payload)).toEqual(result);
    for (let i = 0; i < 4; i++)
      await f.t.action(encomendaUpload, {
        ...payload,
        operationId: key(next++),
      });
    await expect(
      f.t.action(encomendaUpload, { ...payload, operationId: key(next++) }),
    ).rejects.toThrow("encomenda_photo_limit");
    const photos = await f.t.query(encomendaImages, {
      ...scope,
      pedidoId: saved.pedidoId,
    });
    expect(photos).toHaveLength(5);
    expect(photos[0]).toMatchObject({
      actorName: "Equipe fictícia",
      fileName: "referencia.jpg",
    });
    expect(photos.every((photo) => photo.url)).toBe(true);
    expect(
      await f.t.run((ctx) => ctx.db.system.query("_storage").collect()),
    ).toHaveLength(5);
  });
});
