import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import {
  makeFunctionReference,
  type FunctionArgs,
  type FunctionReturnType,
  type ApiFromModules,
} from "convex/server";
import schema from "../schema";
import { api } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import type { QueueNoticeScope } from "./queueNotices";
import type { BagInput } from "../catalog/bagContracts";
import { noticeToken, orderNoticeToken } from "./queueNoticeModel";

type NoticeApi = ApiFromModules<{
  notices: typeof import("./queueNotices");
}>["notices"];
type SnapshotRef = NoticeApi["snapshot"];
type ViewedRef = NoticeApi["markViewed"];
const snapshotRef = makeFunctionReference<
  "query",
  FunctionArgs<SnapshotRef>,
  FunctionReturnType<SnapshotRef>
>("operations/queueNotices:snapshot");
const viewedRef = makeFunctionReference<
  "mutation",
  FunctionArgs<ViewedRef>,
  FunctionReturnType<ViewedRef>
>("operations/queueNotices:markViewed");
const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./operations/queueNotices.ts": () => import("./queueNotices"),
  "./operations/dispatch.ts": () => import("./dispatch"),
  "./operations/finance.ts": () => import("./finance"),
  "./operations/baskets.ts": () => import("./baskets"),
  "./venda/presencial.ts": () => import("../venda/presencial"),
  "./catalog/tracking.ts": () => import("../catalog/tracking"),
  "./catalog/preparation.ts": () => import("../catalog/preparation"),
  "./venda/presencialPreparation.ts": () =>
    import("../venda/presencialPreparation"),
  "./catalog/customerContexts.ts": () => import("../catalog/customerContexts"),
  "./catalog/bag.ts": () => import("../catalog/bag"),
  "./catalog/delivery.ts": () => import("../catalog/delivery"),
  "./catalog/requests.ts": () => import("../catalog/requests"),
  "./catalog/attendanceOrders.ts": () => import("../catalog/attendanceOrders"),
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");
async function fixture(role = "gerente", units = ["matriz"]) {
  const t = convexTest(schema, modules);
  async function operator(
    code: string,
    role: string,
    n: number,
    units: string[] = ["matriz"],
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
    return { id, credential };
  }
  const actor = await operator("Colaborador A", role, 1, units);
  const other = await operator("Colaborador B", role, 2, units);
  const product = await t.run(async (ctx) => {
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "notices468",
      icon: "food",
      active: true,
      order: 1,
    });
    return ctx.db.insert("products", {
      categoryId,
      name: "Misto",
      description: "Teste",
      active: true,
      featured: false,
    });
  });
  async function order(
    extra: Partial<Omit<Doc<"pedidos">, "_id" | "_creationTime">> = {},
  ) {
    return t.run(async (ctx) => {
      const pedidoId = await ctx.db.insert("pedidos", {
        numero: "100",
        unit: "matriz",
        canalOrigem: "balcao",
        modalidadeAtendimento: "consumo_local",
        status: "aberto",
        statusEntidade: "ativo",
        operadorAberturaId: actor.id,
        operadorAberturaNomeSnapshot: "Colaborador A",
        clienteNomeSnapshot: "Cliente fictício",
        totalBruto: 30,
        totalLiquido: 30,
        dataAbertura: new Date().toISOString(),
        ...extra,
      });
      await ctx.db.insert("itensPedido", {
        pedidoId,
        unit: extra.unit ?? "matriz",
        produtoId: product,
        nomeProdutoSnapshot: "Misto",
        categoriaProdutoSnapshot: "Lanches",
        precoProdutoSnapshot: 30,
        quantidade: 1,
        subtotal: 30,
        statusProducao: "aguardando",
        statusEntidade: "ativo",
        dataAdicionado: new Date().toISOString(),
      });
      return pedidoId;
    });
  }
  const scope: QueueNoticeScope = {
    credential: actor.credential,
    unit: "matriz",
    context: "presencial",
  };
  return { t, actor, other, operator, order, scope };
}
const hasNew = (data: FunctionReturnType<SnapshotRef>, queue: string) =>
  data.queues.find((row) => row.value === queue)?.unread;

describe("DEC-CATALOGO-331: recibos de filas operacionais", () => {
  it("DEC371 mantém revisões já vistas sem cestinha e não gera novidade por arquivo antigo", async () => {
    const { t, actor, order } = await fixture();
    const id = await order();
    await t.run(async (ctx) => {
      const ref = { kind: "presencial" as const, pedidoId: id };
      const source = await ctx.db.get(id);
      const original = await noticeToken(`order:pdv:${id}`, {
        source,
        accepted: null,
        dispatch: null,
        finance: null,
        conference: null,
        basket: null,
        lastEvent: null,
      });
      expect(await orderNoticeToken(ctx, "matriz", ref)).toEqual(original);
      await ctx.db.insert("orderBasketControls", {
        unit: "matriz",
        order: ref,
        orderKey: `presencial:${id}`,
        state: "in_use",
        version: 1,
        issued: {
          actor: {
            operatorId: actor.id,
            name: "Registro anterior",
            role: "gerente",
          },
          at: 1000,
        },
        updatedAt: 1000,
      });
      expect(await orderNoticeToken(ctx, "matriz", ref)).toEqual(original);
    });
  });
  it("persiste uma leitura por operador/unidade/contexto e não mistura outras filas", async () => {
    const { t, actor, other, order, scope } = await fixture();
    await order();
    expect(hasNew(await t.query(snapshotRef, scope), "balcao")).toBe(true);
    const page = await t.query(api.venda.presencial.list, {
      credential: actor.credential,
      unit: "matriz",
      view: "balcao",
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(
      await t.mutation(viewedRef, {
        ...scope,
        queue: "balcao",
        observed: page.page.map((row) => row.noticeToken),
      }),
    ).toEqual({ marked: 1 });
    expect(hasNew(await t.query(snapshotRef, scope), "balcao")).toBe(false);
    expect(hasNew(await t.query(snapshotRef, scope), "open")).toBe(true);
    expect(
      hasNew(
        await t.query(snapshotRef, { ...scope, credential: other.credential }),
        "balcao",
      ),
    ).toBe(true);
    const rows = await t.run((ctx) =>
      ctx.db.query("operationalQueueReceipts").collect(),
    );
    expect(rows.map((row) => row.operatorRef)).toEqual([actor.id]);
    expect(
      (await t.query(snapshotRef, scope)).queues.find(
        (row) => row.value === "history",
      ),
    ).toMatchObject({ unread: false, count: null });
    expect(
      await t.mutation(viewedRef, {
        ...scope,
        queue: "balcao",
        observed: page.page.map((row) => row.noticeToken),
      }),
    ).toEqual({ marked: 0 });
  });

  it("uma nova revisão não é engolida por uma confirmação da página antiga", async () => {
    const { t, actor, order, scope } = await fixture();
    const id = await order();
    const args = {
      credential: actor.credential,
      unit: "matriz",
      view: "balcao" as const,
      paginationOpts: { numItems: 20, cursor: null },
    };
    const before = await t.query(api.venda.presencial.list, args);
    await t.run((ctx) => ctx.db.patch(id, { totalLiquido: 31 }));
    expect(
      await t.mutation(viewedRef, {
        ...scope,
        queue: "balcao",
        observed: before.page.map((row) => row.noticeToken),
      }),
    ).toEqual({ marked: 0 });
    expect(hasNew(await t.query(snapshotRef, scope), "balcao")).toBe(true);
    const after = await t.query(api.venda.presencial.list, args);
    expect(after.page[0].noticeToken.revision).not.toBe(
      before.page[0].noticeToken.revision,
    );
    await t.mutation(viewedRef, {
      ...scope,
      queue: "balcao",
      observed: after.page.map((row) => row.noticeToken),
    });
    expect(hasNew(await t.query(snapshotRef, scope), "balcao")).toBe(false);
    await t.run((ctx) =>
      ctx.db.patch(id, { observacoes: "Uma nova observação" }),
    );
    expect(hasNew(await t.query(snapshotRef, scope), "balcao")).toBe(true);
  });

  it("consultar uma página não marca pedidos da próxima página nem outro estágio", async () => {
    const { t, actor, order, scope } = await fixture();
    await order();
    await order();
    // Cross the notice snapshot's native page size as well as the rendered page.
    for (let i = 0; i < 101; i++) await order();
    await order({ status: "pronto" });
    expect(
      (await t.query(snapshotRef, scope)).queues.find(
        (queue) => queue.value === "balcao",
      )?.count,
    ).toBe(104);
    const first = await t.query(api.venda.presencial.list, {
      credential: actor.credential,
      unit: "matriz",
      view: "balcao",
      paginationOpts: { numItems: 1, cursor: null },
    });
    await t.mutation(viewedRef, {
      ...scope,
      queue: "balcao",
      observed: first.page.map((row) => row.noticeToken),
    });
    expect(hasNew(await t.query(snapshotRef, scope), "balcao")).toBe(true);
    expect(
      await t.mutation(viewedRef, {
        ...scope,
        queue: "open",
        observed: first.page.map((row) => row.noticeToken),
      }),
    ).toEqual({ marked: 0 });
    expect(
      (await t.run((ctx) => ctx.db.query("operationalQueueReceipts").collect()))
        .length,
    ).toBe(1);
  });

  it("rejeita unidade, perfil, fila e tokens inválidos e sessão revogada", async () => {
    const { t, scope } = await fixture("atendente");
    await expect(
      t.query(snapshotRef, { ...scope, unit: "filial" }),
    ).rejects.toThrow("client_forbidden");
    await expect(t.query(snapshotRef, { ...scope, unit: "*" })).rejects.toThrow(
      "client_forbidden",
    );
    await expect(
      t.mutation(viewedRef, { ...scope, queue: "inexistente", observed: [] }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      t.mutation(viewedRef, {
        ...scope,
        queue: "balcao",
        observed: [{ key: "foo", revision: "timestamp" }],
      }),
    ).rejects.toThrow("queue_notice_invalid");
    await t.run(async (ctx) => {
      const session = (await ctx.db.query("operatorSessions").collect())[0];
      await ctx.db.patch(session._id, { revokedAt: Date.now() });
    });
    await expect(t.query(snapshotRef, scope)).rejects.toThrow(
      "client_unauthenticated",
    );
    const denied = await fixture("estoque");
    await expect(denied.t.query(snapshotRef, denied.scope)).rejects.toThrow(
      "client_forbidden",
    );
  });

  it("a unidade autorizada mantém recibos separados da outra unidade", async () => {
    const { t, actor, order, scope } = await fixture("gerente", [
      "matriz",
      "filial",
    ]);
    await order();
    await order({ unit: "filial" });
    const page = await t.query(api.venda.presencial.list, {
      credential: actor.credential,
      unit: "matriz",
      view: "balcao",
      paginationOpts: { numItems: 20, cursor: null },
    });
    await t.mutation(viewedRef, {
      ...scope,
      queue: "balcao",
      observed: page.page.map((row) => row.noticeToken),
    });
    expect(hasNew(await t.query(snapshotRef, scope), "balcao")).toBe(false);
    expect(
      hasNew(
        await t.query(snapshotRef, { ...scope, unit: "filial" }),
        "balcao",
      ),
    ).toBe(true);
  });

  it("o entregador consulta somente suas atribuições e não acessa recepção", async () => {
    const { t, actor, other, order, scope } = await fixture("delivery");
    async function assignment(target: Id<"operators">) {
      const id = await order({
        modalidadeAtendimento: "delivery",
        status: "pronto",
      });
      await t.run((ctx) =>
        ctx.db.insert("orderDispatches", {
          order: { kind: "presencial", pedidoId: id },
          orderKey: `pdv:${id}`,
          unit: "matriz",
          state: "assigned",
          version: 1,
          assignedTo: target,
          assignedName: "Entregador fictício",
          assigned: {
            actor: {
              operatorId: target,
              name: "Entregador fictício",
              role: "delivery",
            },
            at: Date.now(),
          },
        }),
      );
    }
    await assignment(actor.id);
    await assignment(other.id);
    const deliveryScope: QueueNoticeScope = {
      ...scope,
      context: "dispatch",
      mode: "delivery",
    };
    const result = await t.query(snapshotRef, deliveryScope);
    expect(result.queues.find((row) => row.value === "assigned")).toMatchObject(
      { count: 1, unread: true },
    );
    const page = await t.query(api.operations.dispatch.list, {
      credential: actor.credential,
      unit: "matriz",
      mode: "delivery",
      state: "assigned",
      paginationOpts: { numItems: 20, cursor: null },
    });
    await t.mutation(viewedRef, {
      ...deliveryScope,
      queue: "assigned",
      observed: page.page.map((row) => row.noticeToken),
    });
    expect(hasNew(await t.query(snapshotRef, deliveryScope), "assigned")).toBe(
      false,
    );
    expect(
      hasNew(
        await t.query(snapshotRef, {
          ...deliveryScope,
          credential: other.credential,
        }),
        "assigned",
      ),
    ).toBe(true);
    await expect(
      t.query(snapshotRef, { ...deliveryScope, context: "delivery" }),
    ).rejects.toThrow("client_forbidden");
  });

  it("recepção sem posto de separação não recebe contagens privadas desse setor", async () => {
    const { t, scope } = await fixture("atendente");
    const result = await t.query(snapshotRef, {
      ...scope,
      context: "delivery",
    });
    expect(result.queues.find((row) => row.value === "separacao")).toEqual({
      value: "separacao",
      count: null,
      unread: false,
      available: false,
    });
  });

  it("usa a revisão do detalhe do catálogo e mantém separadas recepção e aceitação", async () => {
    const { t, actor, scope } = await fixture();
    const credential = nonce(9);
    await t.run(async (ctx) => {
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
        description: "Pão, presunto e queijo.",
        documentKey: "queue-misto",
        price: 9,
        basePrice: 9,
        priceStatus: "confirmado",
        active: true,
        featured: false,
      });
    });
    await t.mutation(api.catalog.customerContexts.open, {
      credential,
      initialData: {
        contact: { name: "Cliente fictício", phone: "69999990000" },
        addresses: [
          {
            id: "address",
            logradouro: "Rua fictícia",
            numero: "10",
            bairro: "Centro",
            complemento: "",
            referencia: "",
          },
        ],
        selectedAddressId: "address",
      },
    });
    const context = (await t.query(api.catalog.customerContexts.read, {
      credential,
    }))!;
    const item: BagInput = {
      itemKey: "misto",
      productKey: "queue-misto",
      quantity: 1,
      optionKey: null,
      legacySizeIndex: null,
      complements: [],
      upgradeKey: null,
      note: "",
      expectedUnitCents: 900,
      pizza: null,
    };
    const preview = (await t.query(api.catalog.bag.preview, {
      credential,
      items: [item],
    }))!;
    const bag = await t.mutation(api.catalog.bag.quote, {
      credential,
      requestId: nonce(20),
      expectedContextVersion: context.version,
      items: [item],
      confirm: true,
      expectedConditionsHash: preview.conditionsHash,
    });
    const destination = (await t.query(api.catalog.delivery.preview, {
      credential,
      fulfillment: "delivery",
      addressId: "address",
    }))!;
    const delivery = await t.mutation(api.catalog.delivery.quote, {
      credential,
      requestId: nonce(21),
      expectedContextVersion: context.version,
      fulfillment: "delivery",
      addressId: "address",
      confirm: true,
      expectedRatesVersion: destination.ratesVersion,
      expectedAmountCents: destination.amountCents,
    });
    const sent = await t.mutation(api.catalog.requests.submit, {
      credential,
      operationId: nonce(22),
      expectedContextVersion: context.version,
      bagQuoteId: bag.quoteId,
      deliveryQuoteId: delivery.quoteId,
      expectedTotalCents: bag.subtotalCents! + delivery.amountCents,
      payment: { method: "credit", cashChange: null, cashTenderCents: null },
    });
    const deliveryScope: QueueNoticeScope = { ...scope, context: "delivery" };
    expect(hasNew(await t.query(snapshotRef, deliveryScope), "received")).toBe(
      true,
    );
    const detail = (await t.query(api.catalog.tracking.operatorDetail, {
      credential: actor.credential,
      unit: "matriz",
      mode: "atendimento",
      requestId: sent.requestId,
    }))!;
    expect(
      await t.mutation(viewedRef, {
        ...deliveryScope,
        queue: "received",
        observed: [detail.noticeToken],
      }),
    ).toEqual({ marked: 1 });
    expect(hasNew(await t.query(snapshotRef, deliveryScope), "received")).toBe(
      false,
    );
    await t.mutation(api.catalog.attendanceOrders.accept, {
      credential: actor.credential,
      unit: "matriz",
      mode: "atendimento",
      requestId: sent.requestId,
      expectedVersion: 1,
    });
    expect(hasNew(await t.query(snapshotRef, deliveryScope), "preparing")).toBe(
      true,
    );
    expect(
      await t.mutation(viewedRef, {
        ...deliveryScope,
        queue: "preparing",
        observed: [detail.noticeToken],
      }),
    ).toEqual({ marked: 0 });
  });

  it("inclui pedidos prontos do PDV e ignora cestinhas arquivadas", async () => {
    const { t, actor, scope, order } = await fixture();
    const ready = await order({
      modalidadeAtendimento: "delivery",
      status: "pronto",
    });
    const basketOrder = await order({ status: "pronto" });
    await t.run((ctx) =>
      ctx.db.insert("orderBasketControls", {
        unit: "matriz",
        order: { kind: "presencial", pedidoId: basketOrder },
        orderKey: `presencial:${basketOrder}`,
        state: "in_use",
        version: 1,
        issued: {
          actor: {
            operatorId: actor.id,
            name: "Colaborador fictício",
            role: "gerente",
          },
          at: Date.now(),
        },
        updatedAt: Date.now(),
      }),
    );
    const deliveryScope: QueueNoticeScope = { ...scope, context: "delivery" };
    const before = await t.query(snapshotRef, deliveryScope);
    expect(before.queues.find((row) => row.value === "delivery")).toMatchObject(
      { count: 1, unread: true },
    );
    expect(
      before.queues.find((row) => row.value === "separacao"),
    ).toMatchObject({ count: 0, unread: false });
    const data = await t.query(api.operations.dispatch.ready, {
      credential: actor.credential,
      unit: "matriz",
      mode: "atendimento",
      origin: "pdv",
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(data.page[0].order).toEqual({ kind: "presencial", pedidoId: ready });
    await t.mutation(viewedRef, {
      ...deliveryScope,
      queue: "delivery",
      observed: data.page.map((row) => row.noticeToken),
    });
    expect(hasNew(await t.query(snapshotRef, deliveryScope), "delivery")).toBe(
      false,
    );
    expect(hasNew(await t.query(snapshotRef, deliveryScope), "separacao")).toBe(
      false,
    );
    const baskets = await t.query(api.operations.baskets.list, {
      credential: actor.credential,
      unit: "matriz",
      view: "pending",
      paginationOpts: { numItems: 20, cursor: null },
    });
    await t.mutation(viewedRef, {
      ...deliveryScope,
      queue: "separacao",
      observed: baskets.page.map((row) => row.noticeToken),
    });
    expect(hasNew(await t.query(snapshotRef, deliveryScope), "separacao")).toBe(
      false,
    );
  });
});
