import { afterEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import { api } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
import schema from "../schema";
import type { Id } from "../_generated/dataModel";
import { initialMerchandising } from "./merchandisingUtils";

const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./catalog/highlights.ts": () => import("./highlights"),
  "./catalog/highlightsUtils.ts": () => import("./highlightsUtils"),
  "./catalog/attendance.ts": () => import("./attendance"),
  "./catalog/merchandisingUtils.ts": () => import("./merchandisingUtils"),
  "./catalog/helpers.ts": () => import("./helpers"),
};
const manager = {
  operatorId: "manager",
  pinHash: "pin_1234",
  credential: "e".repeat(64),
  unit: "matriz",
};
async function setup(role = "gerente", active = true) {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const operatorId = await ctx.db.insert("operators", {
      operatorId: manager.operatorId,
      pinHash: manager.pinHash,
      name: "Manager",
      role,
      active,
      units: ["matriz"],
    });
    await ctx.db.insert("operatorSessions", {
      credentialHash: await sessionDigest(manager.credential),
      operatorRef: operatorId,
      baseRole: role,
      units: ["matriz"],
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 12 * 60 * 60 * 1000,
    });
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "burger",
      active: true,
      order: 1,
    });
    const products: Id<"products">[] = [];
    const keys = [
      ...initialMerchandising.dayPriorityKeys,
      ...initialMerchandising.nightPriorityKeys.slice(0, 2),
    ];
    for (let i = 0; i < 5; i++)
      products.push(
        await ctx.db.insert("products", {
          categoryId,
          name: `Product ${i}`,
          documentKey: keys[i] ?? "other",
          active: true,
          featured: i === 2 || i === 3,
        }),
      );
    return { operatorId, categoryId, products };
  });
  return { t, ...ids };
}
type Setup = Awaited<ReturnType<typeof setup>>;
async function sale(
  setup: Setup,
  options: {
    at: string;
    openedAt?: string;
    status?: string;
    saleEntity?: string;
    orderStatus?: string;
    orderEntity?: string;
    itemEntity?: string;
    quantities?: number[];
  },
) {
  return setup.t.run(async (ctx) => {
    const orderId = await ctx.db.insert("pedidos", {
      numero: "1",
      unit: "matriz",
      canalOrigem: "catalogo",
      modalidadeAtendimento: "retirada",
      status: options.orderStatus ?? "pago",
      statusEntidade: options.orderEntity ?? "ativo",
      operadorAberturaId: setup.operatorId,
      operadorAberturaNomeSnapshot: "Manager",
      totalBruto: 10,
      totalLiquido: 10,
      dataAbertura: options.openedAt ?? options.at,
    });
    const saleId = await ctx.db.insert("vendas", {
      pedidoId: orderId,
      unit: "matriz",
      numero: "1",
      status: options.status ?? "paga",
      statusEntidade: options.saleEntity ?? "ativo",
      totalBruto: 10,
      desconto: 0,
      totalLiquido: 10,
      formaPagamento: "dinheiro",
      operadorCaixaId: setup.operatorId,
      operadorCaixaNomeSnapshot: "Manager",
      dataVenda: options.at,
    });
    for (const [index, quantity] of (options.quantities ?? [1]).entries()) {
      if (!quantity) continue;
      await ctx.db.insert("itensPedido", {
        pedidoId: orderId,
        unit: "matriz",
        produtoId: setup.products[index],
        nomeProdutoSnapshot: "Product",
        precoProdutoSnapshot: 10,
        categoriaProdutoSnapshot: "Lanches",
        quantidade: quantity,
        subtotal: quantity * 10,
        statusProducao: "entregue",
        statusEntidade: options.itemEntity ?? "ativo",
        dataAdicionado: options.at,
      });
    }
    return { orderId, saleId };
  });
}
afterEach(() => vi.useRealTimers());

describe("DEC-CATALOGO-212: real sales epoch and manager permissions", () => {
  it("starts with bounded demo examples and one slot when active product count drops below five", async () => {
    const s = await setup();
    expect((await s.t.query(api.catalog.highlights.get, {})).day).toHaveLength(
      2,
    );
    await s.t.run((ctx) => ctx.db.patch(s.products[4], { active: false }));
    const view = await s.t.query(api.catalog.highlights.get, {});
    expect(view.categories[0]).toMatchObject({
      productCount: 4,
      limit: 1,
      maximum: 1,
    });
    expect(view.day).toHaveLength(1);
  });
  it("preserves contacts and merchandising, persists reduced quotas and manual campaigns", async () => {
    const s = await setup();
    await s.t.mutation(api.catalog.attendance.save, {
      ...manager,
      contacts: [{ name: "Help", phone: "5569992720689" }],
      activeIndex: 0,
    });
    await s.t.mutation(api.catalog.highlights.save, {
      ...manager,
      categoryLimits: [{ categoryId: s.categoryId, limit: 1 }],
      manualTags: [{ productId: s.products[4], tag: "novidade" }],
    });
    expect((await s.t.query(api.catalog.highlights.get, {})).night).toEqual([
      { productId: s.products[4], tag: "novidade" },
    ]);
    expect(
      (await s.t.query(api.catalog.attendance.get, {})).contacts[0].name,
    ).toBe("Help");
    expect(
      await s.t.query(api.catalog.attendance.getMerchandising, {}),
    ).toEqual(initialMerchandising);
    expect(
      await s.t.run((ctx) => ctx.db.query("catalogAttendance").collect()),
    ).toHaveLength(1);
  });
  it("starts live counting with an authoritative date and ignores old tests, unpaid and canceled entities", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-04T10:00:00Z"));
    const s = await setup();
    await sale(s, { at: "2026-10-03T10:00:00.000Z", quantities: [999] });
    const config = await s.t.mutation(api.catalog.highlights.startCounting, {
      ...manager,
      action: "start",
    });
    expect(config.startedAt).toBe("2026-10-04T10:00:00.000Z");
    expect(
      (await s.t.query(api.catalog.highlights.get, {})).night.every(
        (item) => item.tag === null,
      ),
    ).toBe(true);
    for (const patch of [
      { openedAt: "2026-10-03T10:00:00.000Z" },
      { status: "pendente" },
      { saleEntity: "cancelado" },
      { orderStatus: "cancelado" },
      { orderEntity: "cancelado" },
      { itemEntity: "cancelado" },
    ])
      await sale(s, {
        at: "2026-10-04T10:01:00.000Z",
        quantities: [999],
        ...patch,
      });
    await sale(s, { at: "2026-10-04T10:01:00.000Z", quantities: [3, 7] });
    const view = await s.t.query(api.catalog.highlights.get, {});
    expect(view.night).toEqual([
      { productId: s.products[1], tag: "maisPedido" },
      { productId: s.products[0], tag: "maisPedido" },
    ]);
  });
  it("restart removes earlier ranking without deleting any orders, sales, items or manual tags", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-04T10:00:00Z"));
    const s = await setup();
    await s.t.mutation(api.catalog.highlights.save, {
      ...manager,
      categoryLimits: [],
      manualTags: [{ productId: s.products[4], tag: "promocao" }],
    });
    await s.t.mutation(api.catalog.highlights.startCounting, {
      ...manager,
      action: "start",
    });
    await sale(s, { at: "2026-10-04T11:00:00.000Z", quantities: [3] });
    const before = await s.t.run(async (ctx) => ({
      sales: await ctx.db.query("vendas").collect(),
      orders: await ctx.db.query("pedidos").collect(),
      items: await ctx.db.query("itensPedido").collect(),
    }));
    vi.setSystemTime(new Date("2026-10-05T10:00:00Z"));
    // A new day requires a new session; the previous twelve-hour period remains fixed.
    await s.t.run(async (ctx) => {
      await ctx.db.insert("operatorSessions", {
        credentialHash: await sessionDigest("f".repeat(64)),
        operatorRef: s.operatorId,
        baseRole: "gerente",
        units: ["matriz"],
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 12 * 60 * 60 * 1000,
      });
    });
    await s.t.mutation(api.catalog.highlights.startCounting, {
      ...manager,
      credential: "f".repeat(64),
      action: "restart",
    });
    const view = await s.t.query(api.catalog.highlights.get, {});
    expect(view.startedAt).toBe("2026-10-05T10:00:00.000Z");
    expect(view.night).toEqual([{ productId: s.products[4], tag: "promocao" }]);
    const after = await s.t.run(async (ctx) => ({
      sales: await ctx.db.query("vendas").collect(),
      orders: await ctx.db.query("pedidos").collect(),
      items: await ctx.db.query("itensPedido").collect(),
    }));
    expect(after).toEqual(before);
  });
  it.each([
    ["atendente", true],
    ["gerente", false],
  ])("rejects profile %s active=%s", async (role, active) => {
    const s = await setup(String(role), Boolean(active));
    await expect(
      s.t.mutation(api.catalog.highlights.startCounting, {
        ...manager,
        action: "start",
      }),
    ).rejects.toThrow();
    await expect(
      s.t.mutation(api.catalog.highlights.save, {
        ...manager,
        categoryLimits: [],
        manualTags: [],
      }),
    ).rejects.toThrow();
  });
  it("rejects wrong PIN, excess/invalid limits, duplicate tags and stale start/restart requests", async () => {
    const s = await setup();
    await expect(
      s.t.mutation(api.catalog.highlights.startCounting, {
        ...manager,
        pinHash: "wrong",
        action: "start",
      }),
    ).rejects.toThrow();
    await expect(
      s.t.mutation(api.catalog.highlights.startCounting, {
        ...manager,
        action: "restart",
      }),
    ).rejects.toThrow();
    for (const limit of [3, -1, 0.5])
      await expect(
        s.t.mutation(api.catalog.highlights.save, {
          ...manager,
          categoryLimits: [{ categoryId: s.categoryId, limit }],
          manualTags: [],
        }),
      ).rejects.toThrow();
    await expect(
      s.t.mutation(api.catalog.highlights.save, {
        ...manager,
        categoryLimits: [{ categoryId: s.categoryId, limit: 0 }],
        manualTags: [{ productId: s.products[0], tag: "promocao" }],
      }),
    ).rejects.toThrow();
    await expect(
      s.t.mutation(api.catalog.highlights.save, {
        ...manager,
        categoryLimits: [],
        manualTags: Array(2).fill({
          productId: s.products[0],
          tag: "promocao",
        }),
      }),
    ).rejects.toThrow();
    await s.t.mutation(api.catalog.highlights.startCounting, {
      ...manager,
      action: "start",
    });
    await expect(
      s.t.mutation(api.catalog.highlights.startCounting, {
        ...manager,
        action: "start",
      }),
    ).rejects.toThrow();
  });
  it("counts both pizza halves through the paid-sale query and keeps the original total quantity", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-04T10:00:00Z"));
    const s = await setup();
    await s.t.mutation(api.catalog.highlights.startCounting, {
      ...manager,
      action: "start",
    });
    const paid = await sale(s, {
      at: "2026-10-04T11:00:00.000Z",
      quantities: [3, 0, 1],
    });
    await s.t.run(async (ctx) => {
      const item = await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", paid.orderId))
        .first();
      await ctx.db.patch(item!._id, {
        catalogSnapshot: {
          contractVersion: "catalog-cart-v1",
          cartItemId: "two-flavors",
          productDocumentKey: initialMerchandising.dayPriorityKeys[0],
          productNameSnapshot: "Pizza",
          productOriginSnapshot: "produzido",
          quantity: 3,
          createdAt: "2026-10-04T11:00:00.000Z",
          updatedAt: "2026-10-04T11:00:00.000Z",
          pizzaConfiguration: {
            size: "G",
            firstFlavorProductId: s.products[0],
            firstFlavorDocumentKey: initialMerchandising.dayPriorityKeys[0],
            firstFlavorNameSnapshot: "First",
            secondFlavorProductId: s.products[1],
            secondFlavorDocumentKey: initialMerchandising.dayPriorityKeys[1],
            secondFlavorNameSnapshot: "Second",
            maxFlavorsForSize: 2,
            pricingPolicy: "media_arredondada_050",
            priceStatus: "confirmado",
          },
        },
      });
    });
    expect((await s.t.query(api.catalog.highlights.get, {})).night).toEqual([
      { productId: s.products[0], tag: "maisPedido" },
      { productId: s.products[1], tag: "maisPedido" },
    ]);
  });
  it("deduplicates paid records for the same order and saving limits does not reset the epoch", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-04T10:00:00Z"));
    const s = await setup();
    const initial = await s.t.mutation(api.catalog.highlights.startCounting, {
      ...manager,
      action: "start",
    });
    const paid = await sale(s, {
      at: "2026-10-04T11:00:00.000Z",
      quantities: [3],
    });
    await s.t.run(async (ctx) => {
      const record = await ctx.db.get(paid.saleId);
      const fields = { ...record! };
      Reflect.deleteProperty(fields, "_id");
      Reflect.deleteProperty(fields, "_creationTime");
      await ctx.db.insert("vendas", { ...fields, numero: "duplicate" });
    });
    await sale(s, { at: "2026-10-04T11:00:00.000Z", quantities: [0, 4] });
    vi.setSystemTime(new Date("2026-10-04T12:00:00Z"));
    await s.t.mutation(api.catalog.highlights.save, {
      ...manager,
      categoryLimits: [{ categoryId: s.categoryId, limit: 1 }],
      manualTags: [],
    });
    const view = await s.t.query(api.catalog.highlights.get, {});
    expect(view.startedAt).toBe(initial.startedAt);
    expect(view.night).toEqual([
      { productId: s.products[1], tag: "maisPedido" },
    ]);
  });
  it("does not expose customers, order IDs, payment amounts or manager PINs in public highlights", async () => {
    const s = await setup();
    const view = JSON.stringify(
      await s.t.query(api.catalog.highlights.get, {}),
    );
    for (const privateField of [
      "pinHash",
      "cliente",
      "totalLiquido",
      "pedidoId",
      "operador",
    ])
      expect(view).not.toContain(privateField);
  });
});
