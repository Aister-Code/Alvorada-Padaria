import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import type { Doc, Id } from "../_generated/dataModel";
import { orderContactMatchRank } from "./orderCardHelpers";
import {
  matchOrderProducts,
  readOrderSearchProducts,
} from "./orderProductSearch";
import {
  sortOrderSearchResults,
  type OrderSearchScope,
} from "./orderSearchContracts";
import type { FunctionArgs, FunctionReturnType } from "convex/server";
const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./operations/orderSearch.ts": () => import("./orderSearch"),
  "./operations/fulfillment.ts": () => import("./fulfillment"),
};
type SearchApi = ApiFromModules<{
  search: typeof import("./orderSearch");
}>["search"];
const searchRef = makeFunctionReference<
  "query",
  FunctionArgs<SearchApi["search"]>,
  FunctionReturnType<SearchApi["search"]>
>("operations/orderSearch:search");
const resolveRef = makeFunctionReference<
  "query",
  FunctionArgs<SearchApi["resolve"]>,
  FunctionReturnType<SearchApi["resolve"]>
>("operations/orderSearch:resolve");
const credential = "a".repeat(64);
async function fixture(role = "gerente") {
  const t = convexTest(schema, modules);
  const { actor, other, product } = await t.run(async (ctx) => {
    const actor = await ctx.db.insert("operators", {
      operatorId: "QA490",
      name: "Operador",
      role,
      units: ["matriz"],
      active: true,
      pinHash: "fixture",
    });
    const other = await ctx.db.insert("operators", {
      operatorId: "QA490-other",
      name: "Outro",
      role: "delivery",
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
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "qa490",
      icon: "food",
      active: true,
      order: 1,
    });
    const product = await ctx.db.insert("products", {
      categoryId,
      name: "Misto",
      description: "Teste",
      active: true,
      featured: false,
    });
    return { actor, other, product };
  });
  let number = 1;
  async function order(
    name: string,
    fields: Partial<Doc<"pedidos">> = {},
    empty = false,
  ) {
    return t.run(async (ctx) => {
      const id = await ctx.db.insert("pedidos", {
        unit: "matriz",
        numero: String(number++).padStart(6, "0"),
        canalOrigem: "balcao",
        modalidadeAtendimento: "consumo_local",
        status: "aberto",
        statusEntidade: "ativo",
        operadorAberturaId: actor,
        operadorAberturaNomeSnapshot: "Operador",
        clienteNomeSnapshot: name,
        clienteTelefoneSnapshot: "(69) 99999-1000",
        totalBruto: 9,
        totalLiquido: 9,
        dataAbertura: new Date(Date.now() - number * 1000).toISOString(),
        ...fields,
      });
      if (!empty)
        await ctx.db.insert("itensPedido", {
          pedidoId: id,
          unit: fields.unit ?? "matriz",
          produtoId: product,
          nomeProdutoSnapshot: "Misto",
          categoriaProdutoSnapshot: "Lanches",
          precoProdutoSnapshot: 9,
          quantidade: 1,
          subtotal: 9,
          statusProducao: "aguardando",
          statusEntidade: "ativo",
          dataAdicionado: new Date().toISOString(),
        });
      return id;
    });
  }
  const scope: OrderSearchScope = {
    credential,
    unit: "matriz",
    context: "balcao",
    mode: "atendimento",
  };
  const find = (
    search: string,
    scopeOverride: Partial<OrderSearchScope> = {},
    numItems = 20,
    cursor: string | null = null,
  ) =>
    t.query(searchRef, {
      ...scope,
      ...scopeOverride,
      source: scopeOverride.mode === "delivery" ? "dispatch" : "presencial",
      search,
      paginationOpts: { numItems, cursor },
    });
  return { t, actor, other, order, scope, find, product };
}
describe("DEC523 produto nos pedidos autorizados", () => {
  it.each(["balcao", "mesa", "delivery", "encomenda"])(
    "DEC532 retorno %s resolve etapa atual sem alterar fatos",
    async (kind) => {
      const f = await fixture();
      const id = await f.order("Cliente 532", {
        status: "em_preparo",
        ...(kind === "mesa"
          ? {
              modalidadeAtendimento: "mesa" as const,
              canalOrigem: "garcom" as const,
            }
          : kind === "delivery"
            ? { modalidadeAtendimento: "delivery" as const }
            : {}),
        ...(kind === "encomenda"
          ? {
              encomenda: {
                dueAt: Date.now() + 86400000,
                confirmedAt: 1,
                version: 1,
                details: { flavors: "", measure: "", decoration: "", note: "" },
              },
            }
          : {}),
      });
      const before = await f.t.run((ctx) => ctx.db.get(id));
      const ref = makeFunctionReference<
        "query",
        {
          credential: string;
          unit: string;
          order: { kind: "presencial"; pedidoId: Id<"pedidos"> };
        },
        {
          scope: OrderSearchScope;
          entry: import("./orderSearchContracts").OrderSearchEntry;
        } | null
      >("operations/fulfillment:correctionDestination");
      const result = await f.t.query(ref, {
        credential,
        unit: "matriz",
        order: { kind: "presencial", pedidoId: id },
      });
      expect(result?.scope.context).toBe(
        kind === "delivery"
          ? "catalog"
          : kind === "encomenda"
            ? "encomendas"
            : kind,
      );
      expect(result?.entry.target.stage).toBe("preparing");
      expect(await f.t.run((ctx) => ctx.db.get(id))).toEqual(before);
      await expect(
        f.t.query(ref, {
          credential,
          unit: "filial",
          order: { kind: "presencial", pedidoId: id },
        }),
      ).rejects.toThrow("client_forbidden");
    },
  );
  it.each(["misto", "MÍSTO", "msto"])(
    "encontra %s pelo snapshot ativo sem mudar a etapa",
    async (term) => {
      const f = await fixture();
      const id = await f.order("ZZZZZZ");
      await f.t.run((ctx) =>
        ctx.db.patch(f.product, { name: "Nome atual diferente" }),
      );
      const page = await f.find(term);
      expect(page.page).toHaveLength(1);
      expect(page.page[0]).toMatchObject({
        order: { pedidoId: id },
        matchedProduct: "Misto",
        target: { stage: "open" },
        summary: { attendant: { id: "QA490", name: "Operador" } },
      });
      expect((await f.t.run((ctx) => ctx.db.get(id)))?.status).toBe("aberto");
    },
  );
  it("não pesquisa item cancelado na operação e mantém o snapshot no histórico", async () => {
    const f = await fixture();
    const id = await f.order("ZZZZZZ");
    await f.t.run(async (ctx) => {
      const items = await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", id))
        .collect();
      await ctx.db.patch(items[0]._id, { statusEntidade: "cancelado" });
    });
    expect((await f.find("misto")).page).toHaveLength(0);
    const active = await f.t.run((ctx) =>
      readOrderSearchProducts(ctx, "matriz", {
        kind: "presencial",
        pedidoId: id,
      }),
    );
    const previous = await f.t.run((ctx) =>
      readOrderSearchProducts(
        ctx,
        "matriz",
        { kind: "presencial", pedidoId: id },
        true,
      ),
    );
    expect(active).toHaveLength(0);
    expect(matchOrderProducts(previous, "misto")?.product).toBe("Misto");
  });
  it("preserva a unidade, permissões e paginação ao procurar produto", async () => {
    const f = await fixture();
    const older = await f.order("ZZZZZZ");
    await f.order("YYYYYY");
    await f.order("XXXXXX", { unit: "filial" });
    const first = await f.find("misto", {}, 1);
    expect(first.page).toHaveLength(1);
    expect(first.isDone).toBe(false);
    const next = await f.find("misto", {}, 1, first.continueCursor);
    expect(next.page).toHaveLength(1);
    expect(next.page[0].order).not.toEqual(first.page[0].order);
    expect(
      await f.t.run((ctx) =>
        readOrderSearchProducts(ctx, "filial", {
          kind: "presencial",
          pedidoId: older,
        }),
      ),
    ).toEqual([]);
    await expect(f.find("misto", { unit: "filial" })).rejects.toThrow(
      "client_forbidden",
    );
  });
  it("considera sabores e variações salvos sem tornar números aproximados", () => {
    const products = [
      {
        name: "Pizza com 2 sabores",
        aliases: ["Pizza com 2 sabores", "Tradicional", "Moda Alvorada"],
      },
      { name: "Suco", aliases: ["Suco", "Suco de uva 500 ml"] },
    ];
    expect(matchOrderProducts(products, "moda alvorad")?.product).toBe(
      "Pizza com 2 sabores",
    );
    expect(matchOrderProducts(products, "suco de uva")?.product).toBe("Suco");
    expect(matchOrderProducts(products, "500")).toBeNull();
  });
});
describe("DEC693 busca na fila do Delivery", () => {
  it("projeta só pedidos dos setores autorizados na mesma unidade e resolve o destino atual", async () => {
    const f = await fixture("atendente");
    const counter = await f.order("Teste Alvorada", { status: "em_preparo" });
    const delivery = await f.order("Teste Alvorada", { modalidadeAtendimento: "delivery" });
    const table = await f.order("Teste Alvorada", { modalidadeAtendimento: "mesa", canalOrigem: "garcom" });
    await f.order("Teste Alvorada", { unit: "filial" });
    const scope = { ...f.scope, context: "deliveryQueue" as const };
    const page = await f.find("alvorada", scope);
    expect(page.page).toHaveLength(3);
    expect(page.page).toEqual(expect.arrayContaining([
      expect.objectContaining({ order: { kind: "presencial", pedidoId: counter }, target: { kind: "presencial", section: "balcao", stage: "preparing" }, matchedField: "name" }),
      expect.objectContaining({ order: { kind: "presencial", pedidoId: table }, target: expect.objectContaining({ kind: "presencial", section: "mesa" }) }),
      expect.objectContaining({ order: { kind: "presencial", pedidoId: delivery }, target: expect.objectContaining({ kind: "catalog" }) }),
    ]));
    expect(await f.t.query(resolveRef, { ...scope, order: { kind: "presencial", pedidoId: counter } })).toMatchObject({
      target: { kind: "presencial", section: "balcao", stage: "preparing" },
    });
    expect((await f.find("alvorada", { context: "catalog" })).page).toHaveLength(1);
    await expect(f.find("alvorada", { ...scope, mode: "delivery" })).rejects.toThrow("client_forbidden");
    await expect(f.find("alvorada", { ...scope, unit: "filial" })).rejects.toThrow("client_forbidden");
  });

  it("identifica protocolo, prefixo, celular e produto sem alterar a busca dos outros módulos", async () => {
    const f = await fixture();
    await f.order("Cliente de teste", { numero: "000007" });
    const scope = { context: "deliveryQueue" as const };
    expect((await f.find("#0000", scope)).page[0]?.matchedField).toBe("protocolPrefix");
    expect((await f.find("#0000")).page).toHaveLength(0);
    expect((await f.find("7", scope)).page[0]?.matchedField).toBe("protocol");
    expect((await f.find("99999-1000", scope)).page[0]?.matchedField).toBe("phone");
    expect((await f.find("misto", scope)).page[0]).toMatchObject({ matchedField: "product", matchedProduct: "Misto" });
    expect((await f.find("#000008", scope)).page).toHaveLength(0);
  });
});

describe("DEC490 busca entre etapas autorizadas", () => {
  it("Atendimento pesquisa catálogo e preserva retirada/entrega e cancelamento no destino nativo", async () => {
    const f = await fixture();
    async function catalog(pickup: boolean) {
      return f.t.run(async (ctx) => {
        const contact = { name: "Aister", phone: "69999991000" };
        const address = {
          id: "test",
          logradouro: "Via de teste",
          numero: "1",
          bairro: "Centro",
          complemento: "",
          referencia: "",
        };
        const contextId = await ctx.db.insert("catalogCustomerContexts", {
          credentialHash: "fixture",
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
          subtotalCents: 900,
          conditionsHash: "fixture",
          priceChanged: false,
        };
        const bagQuoteId = await ctx.db.insert("catalogBagQuotes", {
          ...bag,
          contextId,
          inputs: [],
          requestId: "fixture",
          fingerprint: "fixture",
          issuedAt: 1,
          confirmedAt: 1,
        });
        const delivery = {
          unit: "matriz" as const,
          contextVersion: 1,
          ratesVersion: 1,
          fulfillment: pickup ? ("pickup" as const) : ("delivery" as const),
          destination: pickup ? null : address,
          rule: pickup ? ("pickup" as const) : ("urban" as const),
          ruleSource: pickup ? ("pickup" as const) : ("manager" as const),
          amountCents: 0,
        };
        const deliveryQuoteId = await ctx.db.insert("catalogDeliveryQuotes", {
          ...delivery,
          contextId,
          requestId: "fixture",
          fingerprint: "fixture",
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
          subtotalCents: 900,
          deliveryCents: 0,
          totalCents: 900,
          payment: {
            method: "pix",
            cashChange: null,
            cashTenderCents: null,
            changeCents: null,
            collectionAt: pickup ? "counter" : "delivery",
          },
          origin: "catalog",
          submittedAt: 1,
          contextId,
          bagQuoteId,
          deliveryQuoteId,
          fingerprint: "fixture",
          protocolNumber: pickup ? 49001 : 49002,
        });
      });
    }
    await catalog(true);
    const delivery = await catalog(false);
    const args = {
      ...f.scope,
      context: "catalog" as const,
      source: "catalog" as const,
      search: "aiter",
      paginationOpts: { numItems: 20, cursor: null },
    };
    const found = await f.t.query(searchRef, args);
    expect(found.page).toHaveLength(2);
    expect(
      found.page.every(
        (row) =>
          row.target.kind === "catalog" && row.target.stage === "received",
      ),
    ).toBe(true);
    const deliveryOnly = await f.t.query(searchRef, {
      ...args,
      context: "dispatch",
    });
    expect(deliveryOnly.page.map((row) => row.order)).toEqual([
      { kind: "catalog", requestId: delivery },
    ]);
    const pendingConference = await f.order("Aister", {
      modalidadeAtendimento: "delivery",
      status: "pronto",
      conferenceRequired: true,
    });
    expect(
      (
        await f.t.query(resolveRef, {
          ...f.scope,
          context: "dispatch",
          order: { kind: "presencial", pedidoId: pendingConference },
        })
      )?.target,
    ).toEqual({ kind: "catalog", stage: "ready" });
    // The approved expanded card now carries its delivery address. Only that
    // explicit card projection is exempt from the former blanket assertion.
    expect(
      JSON.stringify(
        found.page.map((row) => ({
          ...row,
          summary: { ...row.summary, deliveryAddress: undefined },
        })),
      ),
    ).not.toMatch(/destination|logradouro|credential/);
    await f.t.run((ctx) =>
      ctx.db.patch(delivery, {
        cancelled: {
          actor: { operatorId: f.actor, name: "Gerente", role: "gerente" },
          at: 1,
        },
      }),
    );
    const cancelled = await f.t.query(resolveRef, {
      ...f.scope,
      context: "catalog",
      order: { kind: "catalog", requestId: delivery },
    });
    expect(cancelled?.target).toEqual({ kind: "catalog", stage: "history" });
    expect(cancelled?.stageLabel).toBe("Cancelado");
  });
  it("separa correspondências diretas e semelhantes sem perder o cursor das duas consultas", async () => {
    const f = await fixture();
    await f.order("Aister");
    await f.order("Aiter");
    const args = {
      ...f.scope,
      source: "presencial" as const,
      search: "aiter",
      paginationOpts: { numItems: 20, cursor: null },
    };
    const direct = await f.t.query(searchRef, { ...args, match: "direct" });
    const similar = await f.t.query(searchRef, { ...args, match: "similar" });
    expect(direct.page.map((row) => row.name)).toEqual(["Aiter"]);
    expect(similar.page.map((row) => row.name)).toEqual(["Aister"]);
  });
  it.each(["catalog", "dispatch"] as const)(
    "DEC490 busca do Delivery (%s) devolve o cursor da página vazia sem paginar duas vezes",
    async (context) => {
      const f = await fixture();
      const delivery = { modalidadeAtendimento: "delivery" as const };
      await f.order("Aister", {
        ...delivery,
        dataAbertura: "2026-11-18T12:00:00.000Z",
      });
      await f.order("Cliente sem correspondência", {
        ...delivery,
        dataAbertura: "2026-11-19T12:00:00.000Z",
      });
      const args = {
        ...f.scope,
        context,
        source: "presencial" as const,
        search: "Ai",
        match: "direct" as const,
      };
      const first = await f.t.query(searchRef, {
        ...args,
        paginationOpts: { numItems: 1, cursor: null },
      });
      expect(first.page).toEqual([]);
      expect(first.isDone).toBe(false);
      expect(first.continueCursor).toBeTruthy();

      const later = await f.t.query(searchRef, {
        ...args,
        paginationOpts: { numItems: 1, cursor: first.continueCursor },
      });
      expect(later.page.map((row) => row.name)).toEqual(["Aister"]);
      await expect(
        f.t.query(searchRef, {
          ...args,
          paginationOpts: { numItems: 101, cursor: null },
        }),
      ).rejects.toThrow("tracking_invalid_pagination");
    },
  );
  it("aiter encontra Aister; nomes diretos vêm antes, sem aproximação numérica", () => {
    expect(orderContactMatchRank("aiter", "Aister")).toBeCloseTo(3 + 1 / 24);
    expect(orderContactMatchRank("AÍTER", "Aiter Silva")).toBe(0);
    expect(orderContactMatchRank("ait", "Aister")).toBeGreaterThan(100);
    expect(
      orderContactMatchRank("#13", "Aister", "69999991000", "#12"),
    ).toBeNull();
    expect(
      orderContactMatchRank("#12", "Cliente 312", null, "#312"),
    ).toBeNull();
    expect(
      orderContactMatchRank("69999991001", "Aister", "69999991000", "#12"),
    ).toBeNull();
    expect(
      orderContactMatchRank(
        "+55 (69) 99999-1000",
        "Aister",
        "69999991000",
        "#12",
      ),
    ).toBe(0);
  });
  it("encontra Aister em Abertos, Em preparo e Prontos, sem trocar etapa por pagamento", async () => {
    const f = await fixture();
    const ids = await Promise.all([
      f.order("Aister"),
      f.order("Aister", { status: "em_preparo" }),
      f.order("Aister", { status: "pronto", formaPagamento: "pix" }),
      f.order("Aiter"),
    ]);
    const page = await f.find("aiter");
    expect(page.page).toHaveLength(4);
    const rows = sortOrderSearchResults(page.page);
    expect(rows[0].name).toBe("Aiter");
    expect(new Set(rows.map((row) => row.stageLabel))).toEqual(
      new Set(["Abertos", "Em preparo", "Prontos"]),
    );
    expect(
      rows.find(
        (row) =>
          row.order.kind === "presencial" && row.order.pedidoId === ids[2],
      )?.target.stage,
    ).toBe("ready");
  });
  it("DEC493 separa ater e water em faixas sem misturar etapas, números ou cursores", async () => {
    const f = await fixture();
    await f.order("Aister");
    await f.order("Aiter");
    await f.order("Walter");
    const args = {
      ...f.scope,
      source: "presencial" as const,
      search: "water",
      paginationOpts: { numItems: 20, cursor: null },
    };
    const direct = await f.t.query(searchRef, { ...args, match: "direct" });
    const similar = await f.t.query(searchRef, { ...args, match: "similar" });
    const other = await f.t.query(searchRef, { ...args, match: "other" });
    expect(direct.page).toEqual([]);
    expect(sortOrderSearchResults(similar.page).map((row) => row.name)).toEqual(
      ["Walter", "Aiter"],
    );
    expect(other.page.map((row) => row.name)).toEqual(["Aister"]);
    expect(other.page[0].stageLabel).toBe("Abertos");
    expect(
      (await f.find("ater")).page.some((row) => row.name === "Aister"),
    ).toBe(true);
  });
  it("DEC494 encontra waster e fragmentos na faixa apropriada, preservando números e a etapa", async () => {
    const f = await fixture();
    await f.order("Aister", { status: "em_preparo" });
    const rows = (await f.find("waster")).page;
    expect(rows.map((row) => row.name)).toEqual(["Aister"]);
    expect(rows[0].target.stage).toBe("preparing");
    const partial = await f.t.query(searchRef, {
      ...f.scope,
      source: "presencial",
      search: "wast",
      match: "other",
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(partial.page.map((row) => row.name)).toEqual(["Aister"]);
    expect(orderContactMatchRank("#15", "Aister", null, "#14")).toBeNull();
  });
  it("revalida a fila ao abrir, conserva personalização/histórico e não escreve", async () => {
    const f = await fixture(),
      id = await f.order("Aister");
    const before = await f.t.run((ctx) => ctx.db.get(id));
    const entry = (await f.find("aiter")).page[0];
    await f.t.run((ctx) => ctx.db.patch(id, { status: "em_preparo" }));
    const resolved = await f.t.query(resolveRef, {
      ...f.scope,
      order: entry.order,
    });
    expect(resolved?.target).toEqual({
      kind: "presencial",
      section: "balcao",
      stage: "preparing",
    });
    expect((await f.t.run((ctx) => ctx.db.get(id)))?.totalLiquido).toBe(
      before?.totalLiquido,
    );
    expect(
      await f.t.run((ctx) => ctx.db.query("eventosPedido").collect()),
    ).toHaveLength(0);
    await f.t.run((ctx) => ctx.db.patch(id, { unit: "filial" }));
    expect(
      await f.t.query(resolveRef, { ...f.scope, order: entry.order }),
    ).toBeNull();
  });
  it("mantém os setores e encontra rascunhos/histórico apenas na etapa factual", async () => {
    const f = await fixture();
    await f.order("Aister", {}, true);
    await f.order("Aister", {
      modalidadeAtendimento: "mesa",
      canalOrigem: "garcom",
    });
    await f.order("Aister", { unit: "filial" });
    await f.order("Aister", { status: "pago" });
    const counter = await f.find("aiter");
    expect(counter.page.map((row) => row.stageLabel).sort()).toEqual([
      "Histórico",
      "Rascunho",
    ]);
    expect((await f.find("aiter", { context: "mesa" })).page).toHaveLength(1);
    expect(
      (await f.find("aiter", { context: "presencial" })).page,
    ).toHaveLength(3);
    await expect(f.find("aiter", { unit: "filial" })).rejects.toThrow(
      "client_forbidden",
    );
  });
  it("Encomendas ignora o prazo de apresentação, respeitando a fila real", async () => {
    const f = await fixture();
    await f.order("Aister", {
      encomenda: {
        dueAt: Date.now() - 864000000,
        confirmedAt: 1,
        version: 1,
        details: { flavors: "", measure: "", decoration: "", note: "" },
      },
    });
    const page = await f.find("aiter", { context: "encomendas" });
    expect(page.page[0].target).toEqual({
      kind: "encomenda",
      stage: "scheduled",
    });
    expect((await f.find("aiter")).page).toHaveLength(0);
  });
  it("continua por cursor nativo além de páginas sem correspondência, sem teto silencioso", async () => {
    const f = await fixture();
    const first = await f.order("Aister");
    for (let i = 0; i < 27; i++) await f.order("Cliente diferente");
    await f.order("Aister");
    const page = await f.find("aiter", {}, 1);
    expect(page.page).toHaveLength(1);
    const next = await f.find("aiter", {}, 1, page.continueCursor);
    expect(next.page).toHaveLength(1);
    expect(
      new Set([...page.page, ...next.page].map((row) => row.key)).size,
    ).toBe(2);
    expect(
      [...page.page, ...next.page].some(
        (row) =>
          row.order.kind === "presencial" && row.order.pedidoId === first,
      ),
    ).toBe(true);
  });
  it("entregador só localiza seus pedidos, revalidando também a atribuição", async () => {
    const f = await fixture("delivery"),
      mine = await f.order("Aister", {
        modalidadeAtendimento: "delivery",
        status: "pronto",
      }),
      other = await f.order("Aister", {
        modalidadeAtendimento: "delivery",
        status: "pronto",
      });
    await f.order("Aister", {
      modalidadeAtendimento: "delivery",
      status: "pronto",
    });
    async function assign(id: Id<"pedidos">, actor: Id<"operators">) {
      return f.t.run((ctx) =>
        ctx.db.insert("orderDispatches", {
          unit: "matriz",
          order: { kind: "presencial", pedidoId: id },
          orderKey: `pdv:${id}`,
          state: "assigned",
          version: 1,
          assignedTo: actor,
          assignedName: "Entregador",
          assigned: {
            actor: { operatorId: actor, name: "Entregador", role: "delivery" },
            at: Date.now(),
          },
        }),
      );
    }
    const dispatch = await assign(mine, f.actor);
    await assign(other, f.other);
    const page = await f.find("aiter", {
      context: "dispatch",
      mode: "delivery",
    });
    expect(page.page.map((row) => row.order)).toEqual([
      { kind: "presencial", pedidoId: mine },
    ]);
    await f.t.run((ctx) => ctx.db.patch(dispatch, { assignedTo: f.other }));
    expect(
      await f.t.query(resolveRef, {
        ...f.scope,
        context: "dispatch",
        mode: "delivery",
        order: { kind: "presencial", pedidoId: mine },
      }),
    ).toBeNull();
    await expect(f.find("aiter")).rejects.toThrow("client_forbidden");
  });
  it("não permite contexto Atendimento com modo de entregador ou catálogo fora da matriz", async () => {
    const f = await fixture();
    await expect(
      f.t.query(searchRef, {
        ...f.scope,
        context: "catalog",
        mode: "delivery",
        source: "catalog",
        search: "aiter",
        paginationOpts: { numItems: 20, cursor: null },
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(searchRef, {
        ...f.scope,
        context: "balcao",
        source: "catalog",
        search: "aiter",
        paginationOpts: { numItems: 20, cursor: null },
      }),
    ).rejects.toThrow("client_forbidden");
    await f.t.run(async (ctx) => {
      await ctx.db.patch(f.actor, { units: ["matriz", "filial"] });
      for (const session of await ctx.db.query("operatorSessions").collect())
        await ctx.db.patch(session._id, { units: ["matriz", "filial"] });
    });
    const foreign = {
      ...f.scope,
      unit: "filial",
      source: "catalog" as const,
      search: "aiter",
      paginationOpts: { numItems: 20, cursor: null },
    };
    await expect(
      f.t.query(searchRef, { ...foreign, context: "catalog" }),
    ).rejects.toThrow("client_forbidden");
    expect(
      (await f.t.query(searchRef, { ...foreign, context: "dispatch" })).page,
    ).toEqual([]);
    await f.order("Aister", {
      unit: "filial",
      modalidadeAtendimento: "delivery",
    });
    expect(
      (await f.find("aiter", { unit: "filial", context: "dispatch" })).page,
    ).toEqual([]);
  });
});
