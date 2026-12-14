import { expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
import { ensureRegistry } from "./registry";
const modules = {
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./clients/manage.ts": () => import("./manage"),
};
async function fixture() {
  const t = convexTest(schema, modules),
    credential = "a".repeat(64),
    unit = "matriz";
  const ids = await t.run(async (ctx) => {
    const actor = await ctx.db.insert("operators", {
      operatorId: "QA448",
      name: "Caixa teste",
      role: "caixa",
      units: [unit],
      pinHash: "test",
      active: true,
    });
    await ctx.db.insert("operatorSessions", {
      operatorRef: actor,
      credentialHash: await sessionDigest(credential),
      baseRole: "caixa",
      units: [unit],
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 43200000,
    });
    const general = (await ensureRegistry(ctx)).generalId;
    const pedidoId = await ctx.db.insert("pedidos", {
      unit,
      numero: "000001",
      canalOrigem: "balcao",
      modalidadeAtendimento: "consumo_local",
      status: "aberto",
      statusEntidade: "ativo",
      operadorAberturaId: actor,
      operadorAberturaNomeSnapshot: "Caixa teste",
      clientRegistrationId: general,
      clienteNomeSnapshot: "Consumidor final",
      totalBruto: 7,
      desconto: 1,
      totalLiquido: 6,
      dataAbertura: new Date().toISOString(),
    });
    const category = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "food",
      order: 1,
      active: true,
    });
    const product = await ctx.db.insert("products", {
      name: "Coxinha",
      categoryId: category,
      price: 3.5,
      active: true,
      featured: false,
    });
    const itemId = await ctx.db.insert("itensPedido", {
      pedidoId,
      unit,
      produtoId: product,
      nomeProdutoSnapshot: "Coxinha",
      precoProdutoSnapshot: 3.5,
      categoriaProdutoSnapshot: "Lanches",
      quantidade: 2,
      subtotal: 7,
      statusProducao: "aguardando",
      statusEntidade: "ativo",
      dataAdicionado: new Date().toISOString(),
    });
    return { general, pedidoId, itemId };
  });
  const client = await t.mutation(api.clients.manage.save, {
    credential,
    unit,
    requestId: "b".repeat(64),
    profile: { name: "Ana teste", phone: "69999990000", addresses: [] },
    cpf: "",
  });
  const args = {
    credential,
    unit,
    pedidoId: ids.pedidoId,
    clientId: client._id,
    expectedClientId: ids.general,
    expectedClientVersion: client.version,
    requestId: "c".repeat(64),
  };
  return { t, ids, args };
}
it("changes only identification, preserving every item and monetary field, with one audited event on replay", async () => {
  const { t, ids, args } = await fixture();
  const before = await t.run(async (ctx) => ({
    order: await ctx.db.get(ids.pedidoId),
    item: await ctx.db.get(ids.itemId),
  }));
  await t.mutation(api.clients.manage.selectForOrder, args);
  await t.mutation(api.clients.manage.selectForOrder, args);
  const after = await t.run(async (ctx) => ({
    order: await ctx.db.get(ids.pedidoId),
    item: await ctx.db.get(ids.itemId),
    events: await ctx.db.query("eventosPedido").collect(),
  }));
  expect(after.item).toEqual(before.item);
  expect(after.order).toEqual({
    ...before.order,
    clientRegistrationId: args.clientId,
    clienteNomeSnapshot: "Ana teste",
    clienteTelefoneSnapshot: "69999990000",
  });
  expect(after.events).toHaveLength(1);
  expect(after.events[0]).toMatchObject({
    tipo: "cliente_alterado",
    operadorNomeSnapshot: "Caixa teste",
  });
  await expect(
    t.mutation(api.clients.manage.selectForOrder, {
      ...args,
      clientId: ids.general,
    }),
  ).rejects.toThrow("client_operation_conflict");
});
it("rejects stale order selection and stale customer version without touching the cupom", async () => {
  const { t, ids, args } = await fixture();
  await expect(
    t.mutation(api.clients.manage.selectForOrder, {
      ...args,
      expectedClientId: null,
    }),
  ).rejects.toThrow("client_order_conflict");
  await expect(
    t.mutation(api.clients.manage.selectForOrder, {
      ...args,
      expectedClientVersion: 99,
    }),
  ).rejects.toThrow("client_conflict");
  expect(
    (await t.run((ctx) => ctx.db.get(ids.pedidoId)))?.clientRegistrationId,
  ).toBe(ids.general);
  expect(
    await t.run((ctx) => ctx.db.query("eventosPedido").collect()),
  ).toHaveLength(0);
});
it("keeps unit, session, lifecycle and already-sent item restrictions", async () => {
  const { t, ids, args } = await fixture();
  await expect(
    t.mutation(api.clients.manage.selectForOrder, {
      ...args,
      unit: "filial-1",
    }),
  ).rejects.toThrow("client_forbidden");
  await expect(
    t.mutation(api.clients.manage.selectForOrder, {
      ...args,
      credential: "e".repeat(64),
    }),
  ).rejects.toThrow("client_unauthenticated");
  await t.run((ctx) => ctx.db.patch(ids.pedidoId, { status: "em_producao" }));
  await expect(
    t.mutation(api.clients.manage.selectForOrder, args),
  ).rejects.toThrow("client_unavailable");
  await t.run(async (ctx) => {
    await ctx.db.patch(ids.pedidoId, { status: "aberto" });
    await ctx.db.patch(ids.itemId, { presencialSentAt: Date.now() });
  });
  await expect(
    t.mutation(api.clients.manage.selectForOrder, args),
  ).rejects.toThrow("client_unavailable");
});
it("Delivery rejects general customer and removes the prior person's destination on a genuine change without changing prices", async () => {
  const { t, ids, args } = await fixture();
  await t.run((ctx) =>
    ctx.db.patch(ids.pedidoId, {
      modalidadeAtendimento: "delivery",
      enderecoEntrega: {
        logradouro: "Destino anterior",
        numero: "1",
        bairro: "Centro",
        cidade: "Alvorada do Oeste",
        uf: "RO",
        cep: "76.930-000",
      },
    }),
  );
  await expect(
    t.mutation(api.clients.manage.selectForOrder, {
      ...args,
      clientId: ids.general,
      expectedClientVersion: 1,
    }),
  ).rejects.toThrow("invalid_customer_data");
  await t.mutation(api.clients.manage.selectForOrder, args);
  const order = await t.run((ctx) => ctx.db.get(ids.pedidoId));
  expect(order?.enderecoEntrega).toBeUndefined();
  expect(order).toMatchObject({
    totalBruto: 7,
    desconto: 1,
    totalLiquido: 6,
    clienteNomeSnapshot: "Ana teste",
  });
});
it("refreshes an edited customer's snapshot with order history even when the registration id stays the same", async () => {
  const { t, ids, args } = await fixture();
  await t.mutation(api.clients.manage.selectForOrder, args);
  await t.run((ctx) =>
    ctx.db.patch(args.clientId, { name: "Ana atualizada", version: 2 }),
  );
  await t.mutation(api.clients.manage.selectForOrder, {
    ...args,
    expectedClientId: args.clientId,
    expectedClientVersion: 2,
    requestId: "d".repeat(64),
  });
  expect(await t.run((ctx) => ctx.db.get(ids.pedidoId))).toMatchObject({
    clienteNomeSnapshot: "Ana atualizada",
    totalLiquido: 6,
  });
  expect(
    await t.run((ctx) => ctx.db.query("eventosPedido").collect()),
  ).toHaveLength(2);
});
