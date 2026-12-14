import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import { api } from "../_generated/api";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import { resolveOperationalItem } from "../catalog/bagResolver";
import { ensureRegistry } from "../clients/registry";
import type { BagInput } from "../catalog/bagContracts";
const modules = {
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./catalog/alvoradaMigration.ts": () =>
    import("../catalog/alvoradaMigration"),
  "./venda/pedidos.ts": () => import("./pedidos"),
  "./venda/configuredItems.ts": () => import("./configuredItems"),
  "./venda/mesas.ts": () => import("./mesas"),
  "./venda/presencialPreparation.ts": () => import("./presencialPreparation"),
};
const credential = "a".repeat(64),
  scope = { credential, unit: "matriz" };
let count = 1;
const requestId = () => (count++).toString(16).padStart(64, "0");
async function fixture(role = "gerente", units = ["matriz", "filial-1"]) {
  const t = convexTest(schema, modules);
  await t.mutation(api.catalog.alvoradaMigration.applyToDev, {
    target: "DEV",
    confirm: "APPLY_CATALOG_INSTANCE_ALVORADA_001_TO_DEV",
  });
  const { actor, generalId } = await t.run(async (ctx) => {
    const actor = await ctx.db.insert("operators", {
      operatorId: "TEST-259",
      name: "Equipe de teste",
      role,
      units,
      pinHash: "test",
      active: true,
    });
    await ctx.db.insert("operatorSessions", {
      credentialHash: await sessionDigest(credential),
      operatorRef: actor,
      baseRole: role,
      units,
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 43200000,
    });
    return { actor, generalId: (await ensureRegistry(ctx)).generalId };
  });
  const products = await t.run((ctx) => ctx.db.query("products").collect());
  const product = products.find((p) => p.documentalId === "ART-001")!;
  const input: BagInput = {
    itemKey: "burger",
    productKey: product.documentKey!,
    quantity: 2,
    optionKey: null,
    legacySizeIndex: null,
    complements: [],
    upgradeKey: null,
    note: "Bem passado",
    expectedUnitCents: Math.round(product.basePrice! * 100),
    pizza: null,
  };
  // The isolated fixture seeds a draft so denied-role tests reach the target action.
  const pedidoId = await t.run((ctx) =>
    ctx.db.insert("pedidos", {
      unit: "matriz",
      numero: "000001",
      canalOrigem: "balcao",
      modalidadeAtendimento: "consumo_local",
      status: "aberto",
      statusEntidade: "ativo",
      operadorAberturaId: actor,
      operadorAberturaNomeSnapshot: "Equipe de teste",
      totalBruto: 0,
      totalLiquido: 0,
      dataAbertura: new Date().toISOString(),
    }),
  );
  const order = { pedidoId, numero: "000001" };
  const rows = () =>
    t.run((ctx) =>
      ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", order.pedidoId))
        .collect(),
    );
  const add = (
    items = [input],
    expectedItems: {
      id: import("../_generated/dataModel").Id<"itensPedido">;
      quantity: number;
    }[] = [],
    id = requestId(),
  ) =>
    t.mutation(api.venda.configuredItems.add, {
      ...scope,
      pedidoId: order.pedidoId,
      expectedItems,
      items,
      requestId: id,
    });
  return { t, actor, product, products, input, order, rows, add, generalId };
}
describe("DEC-259 montagem presencial autoritativa", () => {
  it("grava escolhas completas, calcula totais e mantém snapshot ao alterar quantidade", async () => {
    const f = await fixture();
    const removal = await f.t.run(async (ctx) => {
      const link = (
        await ctx.db
          .query("productComplementGroups")
          .withIndex("by_product", (q) => q.eq("productId", f.product._id))
          .collect()
      )[0];
      return (
        await ctx.db
          .query("complementItems")
          .withIndex("by_group_active_order", (q) =>
            q.eq("groupId", link.groupId).eq("active", true),
          )
          .collect()
      )[0];
    });
    const input = {
      ...f.input,
      complements: [{ key: removal.documentKey, quantity: 1 }],
    };
    await f.add([input]);
    const item = (await f.rows())[0];
    expect(item.configurationSnapshot).toMatchObject({
      quantity: 2,
      note: "Bem passado",
      complements: [{ name: removal.name, operation: "removal" }],
      unitCents: f.input.expectedUnitCents,
    });
    expect(item.subtotal).toBe((f.input.expectedUnitCents * 2) / 100);
    await f.t.mutation(api.venda.pedidos.atualizarQuantidadeItem, {
      credential: credential,
      unit: "matriz",
      itemId: item._id,
      operadorId: f.actor,
      novaQuantidade: 3,
    });
    expect((await f.rows())[0].configurationSnapshot).toMatchObject({
      quantity: 3,
      totalCents: f.input.expectedUnitCents * 3,
      complements: item.configurationSnapshot!.complements,
    });
    const events = await f.t.run((ctx) =>
      ctx.db.query("eventosPedido").collect(),
    );
    expect(
      events.some(
        (event) =>
          event.tipo === "item_adicionado" &&
          event.operadorId === f.actor &&
          event.payload?.includes(removal.name),
      ),
    ).toBe(true);
  });
  it("repetição após resposta perdida não duplica mesmo com pedido já atualizado", async () => {
    const f = await fixture(),
      id = requestId();
    const first = await f.add([f.input], [], id);
    await f.t.run((ctx) =>
      ctx.db.patch(f.order.pedidoId, { status: "em_producao" }),
    );
    expect(await f.add([f.input], [], id)).toEqual(first);
    expect(await f.rows()).toHaveLength(1);
    await expect(f.add([{ ...f.input, quantity: 3 }], [], id)).rejects.toThrow(
      "client_operation_conflict",
    );
  });
  it("mesma montagem acumula, observações diferentes ficam separadas e conflito não sobrescreve", async () => {
    const f = await fixture();
    await f.add();
    const current = () =>
      f
        .rows()
        .then((rows) =>
          rows.map((row) => ({ id: row._id, quantity: row.quantidade })),
        );
    const before = await current();
    await f.add([f.input], before);
    expect((await f.rows())[0].quantidade).toBe(4);
    await expect(
      f.add([{ ...f.input, note: "Outro" }], before),
    ).rejects.toThrow("mesas_conflict");
    await f.add([{ ...f.input, note: "Outro" }], await current());
    expect(await f.rows()).toHaveLength(2);
  });
  it("soma todas as montagens idênticas do mesmo lote, com e sem consumo anterior", async () => {
    const f = await fixture();
    const batch = [
      f.input,
      { ...f.input, itemKey: "burger-again", quantity: 3 },
    ];
    await f.add(batch);
    const first = (await f.rows())[0];
    expect(await f.rows()).toHaveLength(1);
    expect(first.configurationSnapshot).toMatchObject({
      quantity: 5,
      totalCents: f.input.expectedUnitCents * 5,
    });
    await f.add(batch, [{ id: first._id, quantity: 5 }]);
    const rows = await f.rows();
    expect(rows).toHaveLength(1);
    expect(rows[0].quantidade).toBe(10);
    expect(rows[0].configurationSnapshot!.totalCents).toBe(
      f.input.expectedUnitCents * 10,
    );
    const order = await f.t.run((ctx) => ctx.db.get(f.order.pedidoId));
    expect(order!.totalBruto).toBe((f.input.expectedUnitCents * 10) / 100);
  });
  it.each([
    "preco",
    "pendente",
    "indisponivel",
    "opcao",
    "quantidade",
    "preview",
  ])("recusa %s sem gravar parcialmente o lote", async (kind) => {
    const f = await fixture();
    let input = { ...f.input, itemKey: "invalid" };
    if (kind === "preco") input = { ...input, expectedUnitCents: 1 };
    if (kind === "pendente")
      await f.t.run((ctx) =>
        ctx.db.patch(f.product._id, { priceStatus: "pendente" }),
      );
    if (kind === "indisponivel")
      await f.t.run((ctx) => ctx.db.patch(f.product._id, { active: false }));
    if (kind === "opcao") input = { ...input, optionKey: "inventado" };
    if (kind === "quantidade") input = { ...input, quantity: 1.5 };
    if (kind === "preview")
      input = {
        ...input,
        complements: [{ key: "dev-preview-bacon", quantity: 1 }],
      };
    await expect(f.add([f.input, input])).rejects.toThrow();
    expect(await f.rows()).toEqual([]);
  });
  it.each(["producao", "entregador"])(
    "perfil %s não grava consumo",
    async (role) => {
      const f = await fixture(role);
      await expect(f.add()).rejects.toThrow("client_forbidden");
      expect(await f.rows()).toEqual([]);
    },
  );
  it("isola unidade e sessão inválida", async () => {
    const f = await fixture();
    for (const patch of [{ unit: "filial-1" }, { credential: "b".repeat(64) }])
      await expect(
        f.t.mutation(api.venda.configuredItems.add, {
          ...scope,
          pedidoId: f.order.pedidoId,
          expectedItems: [],
          items: [f.input],
          requestId: requestId(),
          ...patch,
        }),
      ).rejects.toThrow();
    expect(await f.rows()).toEqual([]);
  });
  it("disponibilidade usa a unidade presencial exata, mantendo Cardápio na Matriz", async () => {
    const f = await fixture();
    await f.t.run((ctx) =>
      ctx.db.insert("productUnitAvailability", {
        productId: f.product._id,
        unit: "matriz",
        available: false,
        temporarilyUnavailable: false,
        active: true,
        createdAt: "test",
        updatedAt: "test",
        version: "1",
      }),
    );
    await expect(
      f.t.run((ctx) => resolveOperationalItem(ctx, f.input)),
    ).rejects.toThrow("bag_product_unavailable");
    expect(
      await f.t.run((ctx) => resolveOperationalItem(ctx, f.input, "filial-1")),
    ).toMatchObject({ unitCents: f.input.expectedUnitCents });
    await f.t.run((ctx) =>
      ctx.db.insert("productUnitAvailability", {
        productId: f.product._id,
        unit: "filial-1",
        available: false,
        temporarilyUnavailable: false,
        active: true,
        createdAt: "test",
        updatedAt: "test",
        version: "1",
      }),
    );
    await expect(
      f.t.run((ctx) => resolveOperationalItem(ctx, f.input, "filial-1")),
    ).rejects.toThrow("bag_product_unavailable");
  });
  it("pizza chega à cozinha com retiradas por metade e rodada anterior preservada", async () => {
    const f = await fixture(),
      pizzas = f.products
        .filter((p) => p.documentalId?.startsWith("PIZ-S-"))
        .slice(0, 2);
    const removed = await f.t.run(async (ctx) =>
      Promise.all(
        pizzas.map(async (product) => {
          const link = (
            await ctx.db
              .query("productComplementGroups")
              .withIndex("by_product", (q) => q.eq("productId", product._id))
              .collect()
          )[0];
          return (
            await ctx.db
              .query("complementItems")
              .withIndex("by_group_active_order", (q) =>
                q.eq("groupId", link.groupId).eq("active", true),
              )
              .collect()
          )[0].name;
        }),
      ),
    );
    let input: BagInput = {
      ...f.input,
      itemKey: "pizza",
      productKey: pizzas[0].documentKey!,
      quantity: 1,
      pizza: {
        mode: "double",
        size: "G",
        flavorKeys: pizzas.map((p) => p.documentKey!),
        borderKey: "none",
        removed: { flavor1: [removed[0]], flavor2: [removed[1]] },
        previewComplements: [],
      },
    };
    const resolved = await f.t.run((ctx) => resolveOperationalItem(ctx, input));
    input = { ...input, expectedUnitCents: resolved.unitCents };
    await f.t.mutation(api.venda.mesas.saveSettings, {
      ...scope,
      requestId: requestId(),
      expectedVersion: 0,
      activeKeys: ["salao:01"],
      groups: [],
    });
    const opened = await f.t.mutation(api.venda.mesas.openComanda, {
      ...scope,
      requestId: requestId(),
      expectedVersion: 1,
      tableKey: "salao:01",
      clientId: f.generalId,
    });
    const comandaId = opened.comandaId!;
    const args = {
      ...scope,
      requestId: requestId(),
      comandaId,
      expectedVersion: 1,
      items: [input],
    };
    await f.t.mutation(api.venda.mesas.addConfiguredItems, args);
    expect(
      await f.t.mutation(api.venda.mesas.addConfiguredItems, args),
    ).toMatchObject({ version: 2 });
    await expect(
      f.t.mutation(api.venda.mesas.addConfiguredItems, {
        ...args,
        requestId: requestId(),
      }),
    ).rejects.toThrow("mesas_conflict");
    await f.t.mutation(api.venda.mesas.registerRound, {
      ...scope,
      requestId: requestId(),
      comandaId,
      expectedVersion: 2,
    });
    const detail = await f.t.query(api.venda.mesas.detail, {
      ...scope,
      comandaId,
    });
    const kitchen = await f.t.query(api.venda.presencialPreparation.detail, {
      ...scope,
      sector: "cozinha",
      pedidoId: detail.pedidoId,
    });
    expect(
      kitchen.items[0].configuration?.pizza?.flavors.map(
        (flavor) => flavor.removals[0].name,
      ),
    ).toEqual(removed);
    expect(kitchen.items[0].state).toBe("em_producao");
    await expect(
      f.t.mutation(api.venda.mesas.setQuantity, {
        ...scope,
        requestId: requestId(),
        comandaId,
        expectedVersion: detail.version,
        itemId: detail.items[0].id,
        quantity: 2,
      }),
    ).rejects.toThrow("mesas_registered");
    await f.t.mutation(api.venda.mesas.addConfiguredItems, {
      ...scope,
      requestId: requestId(),
      comandaId,
      expectedVersion: detail.version,
      items: [input],
    });
    const after = await f.t.query(api.venda.mesas.detail, {
      ...scope,
      comandaId,
    });
    expect(after.items).toHaveLength(2);
    expect(after.items[0]).toEqual(detail.items[0]);
  });
});

describe("DEC541 entrega preservada na montagem", () => {
  it("inclui e altera quantidade sem perder ou duplicar a taxa", async () => {
    const f = await fixture();
    await f.t.run((ctx) =>
      ctx.db.patch(f.order.pedidoId, {
        modalidadeAtendimento: "delivery",
        fulfillmentAdjustment: {
          unit: "matriz",
          contextVersion: 1,
          ratesVersion: 1,
          fulfillment: "delivery",
          rule: "urban",
          ruleSource: "customer_condition",
          amountCents: 300,
          destination: {
            id: "teste",
            logradouro: "Rua Teste",
            numero: "10",
            bairro: "Centro",
            complemento: "",
            referencia: "",
          },
        },
      }),
    );
    await f.add();
    let row = await f.t.run((ctx) => ctx.db.get(f.order.pedidoId));
    expect(row!.totalLiquido).toBe((f.input.expectedUnitCents * 2 + 300) / 100);
    const item = (await f.rows())[0];
    await f.t.mutation(api.venda.pedidos.atualizarQuantidadeItem, {
      ...scope,
      itemId: item._id,
      novaQuantidade: 3,
    });
    row = await f.t.run((ctx) => ctx.db.get(f.order.pedidoId));
    expect(row!.totalLiquido).toBe((f.input.expectedUnitCents * 3 + 300) / 100);
    expect((await f.rows())[0].configurationSnapshot?.note).toBe(f.input.note);
  });
});
