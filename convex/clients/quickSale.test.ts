import { expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
import { ensureRegistry } from "./registry";
const modules = {
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./clients/manage.ts": () => import("./manage"),
  "./venda/pedidos.ts": () => import("../venda/pedidos"),
  "./venda/configuredItems.ts": () => import("../venda/configuredItems"),
};
async function fixture() {
  const t = convexTest(schema, modules);
  const credential = "a".repeat(64);
  const ids = await t.run(async (ctx) => {
    const operatorRef = await ctx.db.insert("operators", {
      operatorId: "QA447",
      name: "Caixa teste",
      role: "caixa",
      units: ["matriz"],
      pinHash: "test",
      active: true,
    });
    await ctx.db.insert("operatorSessions", {
      operatorRef,
      credentialHash: await sessionDigest(credential),
      baseRole: "caixa",
      units: ["matriz"],
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 43200000,
    });
    const registry = await ensureRegistry(ctx);
    const categoryId = await ctx.db.insert("categories", {
      name: "Pães",
      slug: "paes",
      icon: "food",
      order: 1,
      active: true,
    });
    const productId = await ctx.db.insert("products", {
      name: "Pão francês",
      categoryId,
      price: 1,
      active: true,
      featured: false,
    });
    return { clientId: registry.generalId, productId };
  });
  const args = {
    credential,
    unit: "matriz",
    requestId: "b".repeat(64),
    clientId: ids.clientId,
    canal: "balcao",
    modalidade: "consumo_local",
    items: [
      {
        itemKey: String(ids.productId),
        productKey: String(ids.productId),
        quantity: 15,
        optionKey: null,
        legacySizeIndex: null,
        complements: [],
        upgradeKey: null,
        note: "",
        expectedUnitCents: 100,
        pizza: null,
      },
    ],
  };
  return { t, args };
}
it("opens and adds the first product atomically with the existing general client and server prices", async () => {
  const { t, args } = await fixture();
  const result = await t.mutation(api.clients.manage.createOrder, args);
  expect(await t.run((ctx) => ctx.db.get(result.pedidoId))).toMatchObject({
    numero: "000001",
    status: "aberto",
    clienteNomeSnapshot: "Consumidor final",
    clientRegistrationId: args.clientId,
    totalLiquido: 15,
    operadorAberturaNomeSnapshot: "Caixa teste",
  });
  expect(
    await t.run((ctx) => ctx.db.query("itensPedido").collect()),
  ).toHaveLength(1);
  expect(await t.run((ctx) => ctx.db.query("eventosPedido").collect())).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ tipo: "pedido_criado" }),
      expect.objectContaining({ tipo: "item_adicionado" }),
    ]),
  );
});
it("replaying the same opening after a lost response does not duplicate the sale or quantity", async () => {
  const { t, args } = await fixture();
  const first = await t.mutation(api.clients.manage.createOrder, args);
  expect(await t.mutation(api.clients.manage.createOrder, args)).toEqual(first);
  expect(await t.run((ctx) => ctx.db.query("pedidos").collect())).toHaveLength(
    1,
  );
  expect(
    (await t.run((ctx) => ctx.db.query("itensPedido").collect()))[0].quantidade,
  ).toBe(15);
  await expect(
    t.mutation(api.clients.manage.createOrder, {
      ...args,
      items: [{ ...args.items[0], quantity: 8 }],
    }),
  ).rejects.toThrow("client_operation_conflict");
});
it("an invalid first price rolls back the order, number and operation receipts", async () => {
  const { t, args } = await fixture();
  await expect(
    t.mutation(api.clients.manage.createOrder, {
      ...args,
      items: [{ ...args.items[0], expectedUnitCents: 200 }],
    }),
  ).rejects.toThrow("bag_review_required");
  expect(await t.run((ctx) => ctx.db.query("pedidos").collect())).toHaveLength(
    0,
  );
  expect(
    await t.run((ctx) => ctx.db.query("itensPedido").collect()),
  ).toHaveLength(0);
  expect(
    await t.run((ctx) => ctx.db.query("clientOperationReceipts").collect()),
  ).toHaveLength(0);
  expect((await t.mutation(api.clients.manage.createOrder, args)).numero).toBe(
    "000001",
  );
});
it("keeps unit permissions and the identified-client requirement for Delivery", async () => {
  const { t, args } = await fixture();
  await expect(
    t.mutation(api.clients.manage.createOrder, { ...args, unit: "filial-1" }),
  ).rejects.toThrow("client_forbidden");
  await expect(
    t.mutation(api.clients.manage.createOrder, {
      ...args,
      modalidade: "delivery",
    }),
  ).rejects.toThrow("invalid_customer_data");
  expect(await t.run((ctx) => ctx.db.query("pedidos").collect())).toHaveLength(
    0,
  );
});
