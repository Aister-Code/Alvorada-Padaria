import { expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
const modules = {
  "./venda/delivery.ts": () => import("./delivery"),
  "./_generated/server.js": () => import("../_generated/server.js"),
};
it("DEC541 endereço confirmado cota entrega, recota e não altera itens ou permissões", async () => {
  const t = convexTest(schema, modules),
    credential = "a".repeat(64),
    scope = { credential, unit: "matriz" };
  const pedidoId = await t.run(async (ctx) => {
    const actor = await ctx.db.insert("operators", {
      operatorId: "541",
      name: "Teste",
      role: "gerente",
      units: ["matriz"],
      active: true,
      pinHash: "fixture",
    });
    await ctx.db.insert("operatorSessions", {
      operatorRef: actor,
      credentialHash: await sessionDigest(credential),
      baseRole: "gerente",
      units: ["matriz"],
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 600000,
    });
    const category = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      active: true,
      order: 1,
      icon: "food",
    });
    const product = await ctx.db.insert("products", {
      categoryId: category,
      name: "Lanche",
      price: 12,
      active: true,
      featured: false,
    });
    const id = await ctx.db.insert("pedidos", {
      numero: "541",
      unit: "matriz",
      canalOrigem: "balcao",
      modalidadeAtendimento: "delivery",
      status: "aberto",
      statusEntidade: "ativo",
      operadorAberturaId: actor,
      operadorAberturaNomeSnapshot: "Teste",
      totalBruto: 12,
      totalLiquido: 12,
      dataAbertura: "2026-11-03",
    });
    await ctx.db.insert("itensPedido", {
      pedidoId: id,
      unit: "matriz",
      produtoId: product,
      nomeProdutoSnapshot: "Lanche",
      categoriaProdutoSnapshot: "Lanches",
      precoProdutoSnapshot: 12,
      quantidade: 1,
      subtotal: 12,
      statusProducao: "aguardando",
      statusEntidade: "ativo",
      dataAdicionado: "2026-11-03",
      observacaoItem: "Sem cebola",
    });
    return id;
  });
  const items = await t.run((ctx) => ctx.db.query("itensPedido").collect());
  const input = {
    ...scope,
    pedidoId,
    clienteNomeSnapshot: "Cliente fictício",
    clienteTelefoneSnapshot: "69999999999",
    enderecoEntrega: {
      logradouro: "Rua Teste",
      numero: "10",
      bairro: "Centro",
      cidade: "Alvorada do Oeste",
      uf: "RO",
      cep: "",
    },
  };
  await t.mutation(api.venda.delivery.atualizarDadosDelivery, input);
  expect(await t.run((ctx) => ctx.db.get(pedidoId))).toMatchObject({
    totalLiquido: 15,
    fulfillmentAdjustment: { amountCents: 300, rule: "urban" },
  });
  await t.mutation(api.venda.delivery.atualizarDadosDelivery, input);
  expect((await t.run((ctx) => ctx.db.get(pedidoId)))!.totalLiquido).toBe(15);
  await t.mutation(api.venda.delivery.atualizarDadosDelivery, {
    ...input,
    enderecoEntrega: { ...input.enderecoEntrega, logradouro: "Linha 01" },
  });
  expect((await t.run((ctx) => ctx.db.get(pedidoId)))!.totalLiquido).toBe(17);
  expect(await t.run((ctx) => ctx.db.query("itensPedido").collect())).toEqual(
    items,
  );
  await expect(
    t.mutation(api.venda.delivery.atualizarDadosDelivery, {
      ...input,
      unit: "filial-1",
    }),
  ).rejects.toThrow("client_forbidden");
});
