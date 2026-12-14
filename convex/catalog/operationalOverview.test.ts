import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionArgs,
  type FunctionReturnType,
} from "convex/server";
import schema from "../schema";
import { api } from "../_generated/api";
import { conferenceSource } from "../operations/fulfillment";
import { operationalSectorFor } from "./operationalOverviewModel";
import type { BagInput } from "./bagContracts";

type OverviewApi = ApiFromModules<{
  overview: typeof import("./operationalOverview");
}>["overview"];
const countsRef = makeFunctionReference<
  "query",
  FunctionArgs<OverviewApi["counts"]>,
  FunctionReturnType<OverviewApi["counts"]>
>("catalog/operationalOverview:counts");
const pageRef = makeFunctionReference<
  "query",
  FunctionArgs<OverviewApi["page"]>,
  FunctionReturnType<OverviewApi["page"]>
>("catalog/operationalOverview:page");
const selectedRef = makeFunctionReference<
  "query",
  FunctionArgs<OverviewApi["selectedSummary"]>,
  FunctionReturnType<OverviewApi["selectedSummary"]>
>("catalog/operationalOverview:selectedSummary");
const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./catalog/customerContexts.ts": () => import("./customerContexts"),
  "./catalog/bag.ts": () => import("./bag"),
  "./catalog/delivery.ts": () => import("./delivery"),
  "./catalog/requests.ts": () => import("./requests"),
  "./catalog/attendanceOrders.ts": () => import("./attendanceOrders"),
  "./catalog/operationalOverview.ts": () => import("./operationalOverview"),
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");
const scope = {
  credential: nonce(1),
  unit: "matriz" as const,
  mode: "atendimento" as const,
};
async function fixture(role = "gerente", units = ["matriz"]) {
  const t = convexTest(schema, modules);
  const actorId = await t.run(async (ctx) => {
    const actorId = await ctx.db.insert("operators", {
      operatorId: "overview-332",
      name: "Pessoa fictícia",
      role,
      units,
      pinHash: "pin_4826",
      active: true,
    });
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "food",
      active: true,
      order: 1,
    });
    await ctx.db.insert("products", {
      categoryId,
      name: "Misto",
      description: "Pão e queijo",
      documentKey: "overview-misto",
      price: 9,
      basePrice: 9,
      priceStatus: "confirmado",
      active: true,
      featured: false,
    });
    return actorId;
  });
  await t.mutation(api.auth.operators.loginOperator, {
    operatorId: "overview-332",
    pinHash: "pin_4826",
    credential: scope.credential,
  });
  const customer = nonce(2);
  await t.mutation(api.catalog.customerContexts.open, {
    credential: customer,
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
    credential: customer,
  }))!;
  const item: BagInput = {
    itemKey: "misto",
    productKey: "overview-misto",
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
    credential: customer,
    items: [item],
  }))!;
  const bag = await t.mutation(api.catalog.bag.quote, {
    credential: customer,
    requestId: nonce(3),
    expectedContextVersion: context.version,
    items: [item],
    confirm: true,
    expectedConditionsHash: preview.conditionsHash,
  });
  const destination = (await t.query(api.catalog.delivery.preview, {
    credential: customer,
    fulfillment: "delivery",
    addressId: "address",
  }))!;
  const delivery = await t.mutation(api.catalog.delivery.quote, {
    credential: customer,
    requestId: nonce(4),
    expectedContextVersion: context.version,
    fulfillment: "delivery",
    addressId: "address",
    confirm: true,
    expectedRatesVersion: destination.ratesVersion,
    expectedAmountCents: destination.amountCents,
  });
  const sent = await t.mutation(api.catalog.requests.submit, {
    credential: customer,
    operationId: nonce(5),
    expectedContextVersion: context.version,
    bagQuoteId: bag.quoteId,
    deliveryQuoteId: delivery.quoteId,
    expectedTotalCents: bag.subtotalCents! + delivery.amountCents,
    payment: { method: "credit", cashChange: null, cashTenderCents: null },
  });
  return { t, actorId, sent };
}

it("DEC480 resumo por pedido acompanha mudança de setor e conserva a contagem nativa", async () => {
  const { t, sent } = await fixture();
  const initial = await t.query(selectedRef, {
    ...scope,
    requestId: sent.requestId,
  });
  expect(initial?.sector).toBe("atendimento");
  await t.mutation(api.catalog.attendanceOrders.accept, {
    ...scope,
    requestId: sent.requestId,
    expectedVersion: 1,
  });
  const before = await t.run(async (ctx) => ({
    requests: await ctx.db.query("catalogOrderRequests").collect(),
    events: await ctx.db.query("catalogPreparationEvents").collect(),
  }));
  const current = await t.query(selectedRef, {
    ...scope,
    requestId: sent.requestId,
  });
  expect(current).toMatchObject({
    requestId: sent.requestId,
    sector: "preparo",
  });
  expect(current?.cardSummary?.totalCents).toBe(current?.totalCents);
  expect(
    (
      await t.query(pageRef, {
        ...scope,
        sector: "atendimento",
        paginationOpts: { numItems: 20, cursor: null },
      })
    ).page,
  ).toEqual([]);
  expect(
    (await t.query(countsRef, scope)).find((row) => row.sector === "preparo")
      ?.count,
  ).toBe(1);
  expect(
    await t.run(async (ctx) => ({
      requests: await ctx.db.query("catalogOrderRequests").collect(),
      events: await ctx.db.query("catalogPreparationEvents").collect(),
    })),
  ).toEqual(before);
});

it("DEC480 resumo do cardápio não atravessa papel ou unidade", async () => {
  const f = await fixture("producao");
  await expect(
    f.t.query(selectedRef, { ...scope, requestId: f.sent.requestId }),
  ).rejects.toThrow("client_forbidden");
  const other = await fixture("gerente", ["filial"]);
  await expect(
    other.t.query(selectedRef, { ...scope, requestId: other.sent.requestId }),
  ).rejects.toThrow("client_forbidden");
});

describe("DEC-CATALOGO-332: Todos pela próxima ação factual", () => {
  const pendingKitchen = {
    sector: "cozinha" as const,
    state: "pending" as const,
    completedItems: 0,
    totalItems: 1,
  };
  const pendingSeparation = {
    sector: "atendimento" as const,
    state: "pending" as const,
    completedItems: 0,
    totalItems: 1,
  };
  const base = {
    cancelled: false,
    accepted: true,
    sectors: [pendingKitchen, pendingSeparation],
    ready: false,
    released: false,
    physicalComplete: false,
  };
  it("cada pedido pertence a um único setor, com trabalho paralelo preservado", () => {
    expect(operationalSectorFor({ ...base, accepted: false })).toBe(
      "atendimento",
    );
    expect(operationalSectorFor(base)).toBe("preparo");
    expect(
      operationalSectorFor({
        ...base,
        sectors: [
          { ...pendingKitchen, state: "complete", completedItems: 1 },
          pendingSeparation,
        ],
      }),
    ).toBe("separacao");
    expect(operationalSectorFor({ ...base, ready: true })).toBe("separacao");
    expect(operationalSectorFor({ ...base, ready: true, released: true })).toBe(
      "expedicao",
    );
    expect(operationalSectorFor({ ...base, dispatchState: "en_route" })).toBe(
      "entregas",
    );
    expect(
      operationalSectorFor({
        ...base,
        dispatchState: "delivered",
        physicalComplete: true,
      }),
    ).toBe("caixa");
    expect(
      operationalSectorFor({
        ...base,
        physicalComplete: true,
        financialState: "finalized",
      }),
    ).toBe("arquivo");
    expect(operationalSectorFor({ ...base, cancelled: true })).toBe("arquivo");
  });
  it("conta todo o conjunto além de 100 registros; pagina por setor em ordem cronológica", async () => {
    const { t, sent } = await fixture();
    await t.run(async (ctx) => {
      const row = (await ctx.db.get(sent.requestId))!;
      const { _id, _creationTime, ...fields } = row;
      void _id;
      void _creationTime;
      await ctx.db.patch(row._id, { submittedAt: 1 });
      for (let n = 2; n <= 104; n++)
        await ctx.db.insert("catalogOrderRequests", {
          ...fields,
          protocolNumber: n,
          submittedAt: n,
        });
    });
    const counts = await t.query(countsRef, scope);
    expect(counts.find((group) => group.sector === "atendimento")?.count).toBe(
      104,
    );
    expect(counts.reduce((sum, group) => sum + group.count, 0)).toBe(104);
    const seen: number[] = [];
    let cursor: string | null = null;
    for (;;) {
      const page: FunctionReturnType<typeof pageRef> = await t.query(pageRef, {
        ...scope,
        sector: "atendimento",
        paginationOpts: { numItems: 20, cursor },
      });
      seen.push(...page.page.map((row) => row.submittedAt));
      if (page.isDone) break;
      cursor = page.continueCursor;
    }
    expect(seen).toEqual(Array.from({ length: 104 }, (_, n) => n + 1));
    expect(new Set(seen).size).toBe(104);
  });
  it("preenche a página com pedidos do setor sem confundir registros intermediários com fim", async () => {
    const { t, sent, actorId } = await fixture();
    await t.run(async (ctx) => {
      const row = (await ctx.db.get(sent.requestId))!;
      const { _id, _creationTime, ...fields } = row;
      void _id;
      void _creationTime;
      const fact = {
        actor: {
          operatorId: actorId,
          name: "Pessoa fictícia",
          role: "gerente",
        },
        at: 1,
      };
      await ctx.db.patch(row._id, { submittedAt: 1 });
      for (let n = 2; n <= 45; n++)
        await ctx.db.insert("catalogOrderRequests", {
          ...fields,
          protocolNumber: n,
          submittedAt: n,
          ...(n % 15 === 0 ? { cancelled: fact } : {}),
        });
    });
    const first = await t.query(pageRef, {
      ...scope,
      sector: "arquivo",
      paginationOpts: { numItems: 2, cursor: null },
    });
    expect(first.page.map((row) => row.submittedAt)).toEqual([15, 30]);
    expect(first.isDone).toBe(false);
    const next = await t.query(pageRef, {
      ...scope,
      sector: "arquivo",
      paginationOpts: { numItems: 2, cursor: first.continueCursor },
    });
    expect(next.page.map((row) => row.submittedAt)).toEqual([45]);
    expect(next.isDone).toBe(true);
    expect(
      (await t.query(countsRef, scope)).find(
        (group) => group.sector === "arquivo",
      )?.count,
    ).toBe(3);
  });
  it("classifica aceite, preparo, conferência, saída, entrega e caixa pelos registros reais", async () => {
    const { t, sent, actorId } = await fixture();
    const read = () =>
      t.query(pageRef, {
        ...scope,
        sector: "preparo",
        paginationOpts: { numItems: 20, cursor: null },
      });
    const accepted = await t.mutation(api.catalog.attendanceOrders.accept, {
      ...scope,
      requestId: sent.requestId,
      expectedVersion: 1,
    });
    expect((await read()).page[0].sector).toBe("preparo");
    const fact = {
      actor: { operatorId: actorId, name: "Pessoa fictícia", role: "gerente" },
      at: 1,
    };
    await t.run(async (ctx) => {
      const order = (await ctx.db.get(accepted.orderId))!;
      await ctx.db.patch(order._id, {
        workItems: order.routes.map((route) => ({
          itemKey: route.itemKey,
          state: "complete",
          version: 2,
        })),
        preparationStartedAt: 1,
        preparationReadyAt: 2,
      });
    });
    let counts = await t.query(countsRef, scope);
    expect(counts.find((row) => row.sector === "separacao")?.count).toBe(1);
    await t.run(async (ctx) => {
      const source = await conferenceSource(ctx, "matriz", {
        kind: "catalog",
        requestId: sent.requestId,
      });
      const conference = await ctx.db
        .query("orderConferences")
        .withIndex("by_order", (q) =>
          q.eq("unit", "matriz").eq("orderKey", `catalog:${sent.requestId}`),
        )
        .unique();
      await ctx.db.patch(conference!._id, {
        state: "released",
        fingerprint: source.fingerprint,
        released: fact,
      });
    });
    counts = await t.query(countsRef, scope);
    expect(counts.find((row) => row.sector === "expedicao")?.count).toBe(1);
    const dispatchId = await t.run((ctx) =>
      ctx.db.insert("orderDispatches", {
        unit: "matriz",
        order: { kind: "catalog", requestId: sent.requestId },
        orderKey: `catalog:${sent.requestId}`,
        state: "en_route",
        version: 1,
        assignedTo: actorId,
        assignedName: "Pessoa fictícia",
        assigned: fact,
        departed: fact,
      }),
    );
    counts = await t.query(countsRef, scope);
    expect(counts.find((row) => row.sector === "entregas")?.count).toBe(1);
    await t.run((ctx) =>
      ctx.db.patch(dispatchId, { state: "delivered", delivered: fact }),
    );
    counts = await t.query(countsRef, scope);
    expect(counts.find((row) => row.sector === "caixa")?.count).toBe(1);
    await t.run((ctx) =>
      ctx.db.insert("orderFinancialRecords", {
        unit: "matriz",
        order: { kind: "catalog", requestId: sent.requestId },
        orderKey: `catalog:${sent.requestId}`,
        version: 1,
        state: "finalized",
        finalized: fact,
        updatedAt: 1,
      }),
    );
    counts = await t.query(countsRef, scope);
    expect(counts.find((row) => row.sector === "arquivo")?.count).toBe(1);
    expect(counts.reduce((sum, row) => sum + row.count, 0)).toBe(1);
  });
  it("nega função não autorizada e outra unidade antes dos dados", async () => {
    const { t } = await fixture("caixa");
    await expect(t.query(countsRef, scope)).rejects.toThrow("client_forbidden");
    await expect(
      t.query(pageRef, {
        ...scope,
        credential: nonce(777),
        sector: "atendimento",
        paginationOpts: { numItems: 20, cursor: null },
      }),
    ).rejects.toThrow("client_unauthenticated");
    const otherUnit = await fixture("gerente", ["outra"]);
    await expect(otherUnit.t.query(countsRef, scope)).rejects.toThrow(
      "client_forbidden",
    );
  });
  it("remove acesso de sessão revogada antes de ler novamente qualquer setor", async () => {
    const { t } = await fixture();
    expect(
      (await t.query(countsRef, scope)).reduce(
        (sum, row) => sum + row.count,
        0,
      ),
    ).toBe(1);
    await t.run(async (ctx) => {
      const session = (await ctx.db.query("operatorSessions").collect())[0];
      await ctx.db.patch(session._id, { revokedAt: Date.now() });
    });
    await expect(
      t.query(pageRef, {
        ...scope,
        sector: "atendimento",
        paginationOpts: { numItems: 20, cursor: null },
      }),
    ).rejects.toThrow("client_unauthenticated");
    await expect(t.query(countsRef, scope)).rejects.toThrow(
      "client_unauthenticated",
    );
  });
  it("falha com vínculo de aceite inconsistente e paginação inválida", async () => {
    const { t, sent } = await fixture();
    await expect(
      t.query(pageRef, {
        ...scope,
        sector: "atendimento",
        paginationOpts: { numItems: 0, cursor: null },
      }),
    ).rejects.toThrow("tracking_invalid_pagination");
    await t.run((ctx) =>
      ctx.db.patch(sent.requestId, { attendanceState: "aceito" }),
    );
    await expect(t.query(countsRef, scope)).rejects.toThrow(
      "attendance_inconsistent_link",
    );
  });
});
