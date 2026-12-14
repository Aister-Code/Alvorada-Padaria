import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import { api } from "../_generated/api";
import { readServiceJourney } from "./serviceJourney";
type Functions = ApiFromModules<{
  transfer: typeof import("./orderTransfer");
}>["transfer"];
const detail = makeFunctionReference<
  "query",
  Functions["detail"]["_args"],
  Functions["detail"]["_returnType"]
>("operations/orderTransfer:detail");
const transfer = makeFunctionReference<
  "mutation",
  Functions["toTable"]["_args"],
  Functions["toTable"]["_returnType"]
>("operations/orderTransfer:toTable");
const history = makeFunctionReference<
  "query",
  Functions["deliveryHistory"]["_args"],
  Functions["deliveryHistory"]["_returnType"]
>("operations/orderTransfer:deliveryHistory");
const modules = {
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./operations/orderTransfer.ts": () => import("./orderTransfer"),
  "./operations/changes.ts": () => import("./changes"),
};
const credential = "a".repeat(64),
  scope = { credential, unit: "matriz" as const };
async function fixture(role = "atendente", status = "aberto") {
  const t = convexTest(schema, modules);
  const seeded = await t.run(async (ctx) => {
    const actor = await ctx.db.insert("operators", {
      operatorId: "QA511",
      name: "Operador",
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
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "food",
      active: true,
      order: 1,
    });
    const product = await ctx.db.insert("products", {
      categoryId,
      name: "Misto",
      description: "Pão e queijo",
      basePrice: 9,
      priceStatus: "confirmado",
      active: true,
      featured: false,
    });
    const pedidoId = await ctx.db.insert("pedidos", {
      unit: "matriz",
      numero: "000001",
      canalOrigem: "balcao",
      modalidadeAtendimento: "consumo_local",
      status,
      statusEntidade: "ativo",
      operadorAberturaId: actor,
      operadorAberturaNomeSnapshot: "Operador",
      clienteNomeSnapshot: "Aister",
      totalBruto: 18,
      totalLiquido: 18,
      dataAbertura: new Date().toISOString(),
    });
    const item = await ctx.db.insert("itensPedido", {
      pedidoId,
      unit: "matriz",
      produtoId: product,
      nomeProdutoSnapshot: "Misto",
      categoriaProdutoSnapshot: "Lanches",
      precoProdutoSnapshot: 9,
      quantidade: 2,
      subtotal: 18,
      statusProducao:
        status === "pronto"
          ? "pronto"
          : status === "em_producao"
            ? "em_producao"
            : "aguardando",
      statusEntidade: "ativo",
      observacaoItem: "Sem orégano",
      dataAdicionado: new Date().toISOString(),
      ...(status !== "aberto"
        ? {
            presencialSentAt: 100,
            presencialSentBy: actor,
            presencialWorkVersion: 1,
          }
        : {}),
    });
    await ctx.db.insert("presencialTableSettings", {
      unit: "matriz",
      activeKeys: ["salao:01", "salao:02"],
      groups: [],
      version: 1,
      updatedAt: Date.now(),
      updatedBy: actor,
    });
    const fact = {
      actor: { operatorId: actor, name: "Operador", role },
      at: Date.now(),
    };
    await ctx.db.insert("orderFinancialRecords", {
      unit: "matriz",
      order: { kind: "presencial", pedidoId },
      orderKey: `pdv:${pedidoId}`,
      version: 1,
      state: "pending",
      updatedAt: fact.at,
      receipt: {
        method: "pix",
        amountCents: 500,
        tenderCents: null,
        changeCents: null,
        terminal: null,
        reference: null,
        fact,
      },
    });
    return { actor, pedidoId, item };
  });
  return { t, ...seeded, args: { ...scope, pedidoId: seeded.pedidoId } };
}
describe("DEC511 transferência preserva atendimento", () => {
  it.each(["aberto", "em_producao", "pronto"])(
    "vincula a mesa sem recriar itens, recebimentos ou etapa: %s",
    async (status) => {
      const { t, args, item } = await fixture("atendente", status);
      const before = await t.run(async (ctx) => ({
        journey: await readServiceJourney(ctx, "matriz", {
          kind: "presencial",
          pedidoId: args.pedidoId,
        }),
        items: await ctx.db.query("itensPedido").collect(),
        finance: await ctx.db.query("orderFinancialRecords").collect(),
      }));
      const data = await t.query(detail, args);
      expect(data.eligible).toBe(true);
      const input = {
        ...args,
        tableKey: "salao:01",
        expectedFingerprint: data.fingerprint,
        requestId: "b".repeat(64),
      };
      const result = await t.mutation(transfer, input);
      expect(await t.mutation(transfer, input)).toEqual(result);
      const after = await t.run(async (ctx) => ({
        orders: await ctx.db.query("pedidos").collect(),
        items: await ctx.db.query("itensPedido").collect(),
        finance: await ctx.db.query("orderFinancialRecords").collect(),
        events: await ctx.db.query("eventosPedido").collect(),
        rounds: await ctx.db.query("presencialRounds").collect(),
        journey: await readServiceJourney(ctx, "matriz", {
          kind: "presencial",
          pedidoId: args.pedidoId,
        }),
      }));
      expect(after.orders).toHaveLength(1);
      expect(after.orders[0]).toMatchObject({
        modalidadeAtendimento: "mesa",
        canalOrigem: "balcao",
        numero: "000001",
        status,
      });
      expect(after.items).toHaveLength(1);
      expect(after.items[0]).toMatchObject({
        ...before.items[0],
        _id: item,
        presencialRoundId: after.rounds[0]._id,
      });
      expect(after.finance).toEqual(before.finance);
      expect(after.journey?.stage).toBe(before.journey?.stage);
      expect(after.events).toHaveLength(1);
      expect(after.events[0].tipo).toBe("pedido_transferido");
    },
  );
  it("bloqueia unidade, papel, conflito, mesa ocupada e atendimento encerrado", async () => {
    const { t, args, actor } = await fixture();
    await expect(t.query(detail, { ...args, unit: "outro" })).rejects.toThrow();
    let data = await t.query(detail, args);
    await expect(
      t.mutation(transfer, {
        ...args,
        tableKey: "salao:01",
        expectedFingerprint: "antigo",
        requestId: "b".repeat(64),
      }),
    ).rejects.toThrow("change_conflict");
    await t.run(async (ctx) => {
      await ctx.db.insert("presencialComandas", {
        unit: "matriz",
        tableKey: "salao:01",
        pedidoId: args.pedidoId,
        state: "aberta",
        currentRound: 1,
        version: 1,
      });
      await ctx.db.patch(args.pedidoId, { status: "cancelado" });
    });
    data = await t.query(detail, args);
    expect(data.eligible).toBe(false);
    await expect(
      t.mutation(transfer, {
        ...args,
        tableKey: "salao:01",
        expectedFingerprint: data.fingerprint,
        requestId: "c".repeat(64),
      }),
    ).rejects.toThrow();
    await t.run(async (ctx) => ctx.db.patch(actor, { role: "cozinha" }));
    await expect(t.query(detail, args)).rejects.toThrow();
  });
  it("muda consumo local para Retirada pela reconciliação existente, preservando parcial", async () => {
    const { t, args } = await fixture();
    const order = { kind: "presencial" as const, pedidoId: args.pedidoId };
    const access = { ...scope, mode: "atendimento" as const, order };
    const preview = await t.query(api.operations.changes.fulfillmentPreview, {
      ...access,
      fulfillment: { fulfillment: "pickup", addressId: null },
    });
    expect(preview.available).toBe(true);
    if (!preview.available) throw Error("preview");
    const before = await t.run((ctx) =>
      ctx.db.query("orderFinancialRecords").first(),
    );
    const result = await t.mutation(api.operations.changes.save, {
      ...access,
      input: preview.input,
      expectedFingerprint: preview.fingerprint,
      reason: "",
      operationId: "c".repeat(64),
    });
    expect(result.state).toBe("approved");
    const after = await t.run(async (ctx) => ({
      order: await ctx.db.get(args.pedidoId),
      finance: await ctx.db.query("orderFinancialRecords").first(),
    }));
    expect(after.order).toMatchObject({
      modalidadeAtendimento: "retirada",
      status: "aberto",
      totalLiquido: 18,
    });
    expect(after.finance?.receipt).toEqual(before?.receipt);
    const events = await t.run((ctx) =>
      ctx.db.query("eventosPedido").collect(),
    );
    expect(events.filter((e) => e.tipo === "pedido_transferido")).toHaveLength(
      1,
    );
    expect(JSON.parse(events[0].payload!).summary).toBe(
      "Atendimento transferido de Balcão para Retirada",
    );
  });
  it("usa a taxa configurada para Delivery e mantém o parcial e o preparo", async () => {
    const { t, args } = await fixture("atendente", "em_producao");
    await t.run(async (ctx) => {
      await ctx.db.patch(args.pedidoId, {
        enderecoEntrega: {
          logradouro: "Rua Um",
          numero: "10",
          bairro: "Centro",
          cep: "76800000",
          cidade: "Porto Velho",
          uf: "RO",
        },
      });
      await ctx.db.insert("catalogDeliverySettings", {
        unit: "matriz",
        urbanCents: 450,
        ruralCents: 700,
        version: 3,
        updatedAt: Date.now(),
      });
    });
    const order = { kind: "presencial" as const, pedidoId: args.pedidoId },
      access = { ...scope, mode: "atendimento" as const, order };
    const data = await t.query(api.operations.changes.detail, access);
    const addressId = data.fulfillmentOptions?.addressId ?? null;
    const preview = await t.query(api.operations.changes.fulfillmentPreview, {
      ...access,
      fulfillment: { fulfillment: "delivery", addressId },
    });
    expect(preview.available).toBe(true);
    if (!preview.available) throw Error("preview");
    expect(preview.deliveryCents).toBe(450);
    expect(preview.totalCents).toBe(2250);
    const before = await t.run((ctx) =>
      ctx.db.query("orderFinancialRecords").first(),
    );
    await t.mutation(api.operations.changes.save, {
      ...access,
      input: preview.input,
      expectedFingerprint: preview.fingerprint,
      reason: "",
      operationId: "f".repeat(64),
    });
    const after = await t.run(async (ctx) => ({
      order: await ctx.db.get(args.pedidoId),
      finance: await ctx.db.query("orderFinancialRecords").first(),
      items: await ctx.db.query("itensPedido").collect(),
    }));
    expect(after.order).toMatchObject({
      modalidadeAtendimento: "delivery",
      status: "em_producao",
      totalLiquido: 22.5,
    });
    expect(after.finance?.receipt).toEqual(before?.receipt);
    expect(after.items).toHaveLength(1);
    const audit = await t.query(history, {
      ...args,
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(
      audit?.page.some(
        (e) =>
          e.tipo === "pedido_transferido" &&
          e.resumo === "Atendimento transferido de Balcão para Delivery",
      ),
    ).toBe(true);
  });
  it("preserva versões canceladas no destino e restringe o histórico à unidade e ao nível autorizados", async () => {
    const { t, args, item } = await fixture();
    expect(
      await t.query(history, {
        ...args,
        paginationOpts: { numItems: 20, cursor: null },
      }),
    ).toBeNull();
    await t.run(async (ctx) => {
      await ctx.db.patch(args.pedidoId, { modalidadeAtendimento: "delivery" });
      const original = (await ctx.db.get(item))!,
        { _id, _creationTime, ...fields } = original;
      void _id;
      void _creationTime;
      await ctx.db.insert("itensPedido", {
        ...fields,
        statusEntidade: "cancelado",
        observacaoItem: "Sem orégano",
      });
    });
    const result = await t.query(history, {
      ...args,
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(result?.previous).toHaveLength(1);
    expect(result?.previous[0]).toMatchObject({
      nome: "Misto",
      status: "cancelado",
      observacao: "Sem orégano",
    });
    await expect(
      t.query(history, {
        ...args,
        unit: "filial",
        paginationOpts: { numItems: 20, cursor: null },
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      t.query(history, {
        ...args,
        credential: "invalid",
        paginationOpts: { numItems: 20, cursor: null },
      }),
    ).rejects.toThrow("UNAUTHENTICATED");
    const blocked = await fixture("cozinha");
    await expect(
      blocked.t.query(history, {
        ...blocked.args,
        paginationOpts: { numItems: 20, cursor: null },
      }),
    ).rejects.toThrow("client_forbidden");
  });
  it("mantém os itens ainda não confirmados em rodada separada", async () => {
    const { t, args, item } = await fixture("atendente", "em_producao");
    const pending = await t.run(async (ctx) => {
      const original = (await ctx.db.get(item))!;
      await ctx.db.patch(args.pedidoId, { totalBruto: 36, totalLiquido: 36 });
      const { _id, _creationTime, ...fields } = original;
      void _id;
      void _creationTime;
      return ctx.db.insert("itensPedido", {
        ...fields,
        statusProducao: "aguardando",
        presencialSentAt: undefined,
        presencialSentBy: undefined,
      });
    });
    const data = await t.query(detail, args);
    await t.mutation(transfer, {
      ...args,
      tableKey: "salao:02",
      expectedFingerprint: data.fingerprint,
      requestId: "d".repeat(64),
    });
    const after = await t.run(async (ctx) => ({
      active: await ctx.db.get(item),
      pending: await ctx.db.get(pending),
      rounds: await ctx.db.query("presencialRounds").collect(),
    }));
    const sentRound = after.rounds.find(
        (r) => r._id === after.active?.presencialRoundId,
      ),
      draftRound = after.rounds.find(
        (r) => r._id === after.pending?.presencialRoundId,
      );
    expect(sentRound?.registeredAt).toBeTypeOf("number");
    expect(draftRound?.registeredAt).toBeUndefined();
    expect(draftRound?.number).toBe(2);
    expect(after.pending?.statusProducao).toBe("aguardando");
  });
});
