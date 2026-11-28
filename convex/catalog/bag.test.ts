import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
import { requireConfirmedBagQuote } from "./bag";
import type { BagInput } from "./bagContracts";

const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./catalog/bag.ts": () => import("./bag"),
  "./catalog/customerContexts.ts": () => import("./customerContexts"),
  "./catalog/alvoradaMigration.ts": () => import("./alvoradaMigration"),
};
const customer = "a".repeat(64),
  other = "b".repeat(64),
  manager = "c".repeat(64);
const requestId = (n: number) => n.toString(16).padStart(64, "0");
async function fixture() {
  const t = convexTest(schema, modules);
  await t.mutation(api.catalog.alvoradaMigration.applyToDev, {
    target: "DEV",
    confirm: "APPLY_CATALOG_INSTANCE_ALVORADA_001_TO_DEV",
  });
  const context = await t.mutation(api.catalog.customerContexts.open, {
    credential: customer,
    initialData: {
      contact: { name: "Teste", phone: "69999990000" },
      addresses: [],
      selectedAddressId: null,
    },
  });
  const products = await t.run((ctx) => ctx.db.query("products").collect());
  const product = products.find(
    (product) => product.documentalId === "ART-001",
  )!;
  const input: BagInput = {
    itemKey: "item",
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
  return { t, context, products, product, input };
}
async function operator(
  t: ReturnType<typeof convexTest>,
  role = "gerente",
  unit = "matriz",
) {
  await t.run(async (ctx) => {
    const id = await ctx.db.insert("operators", {
      operatorId: "10",
      name: "Teste",
      role,
      units: [unit],
      active: true,
      pinHash: "pin_test",
    });
    await ctx.db.insert("operatorSessions", {
      credentialHash: await sessionDigest(manager),
      operatorRef: id,
      baseRole: role,
      units: [unit],
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 43200000,
    });
  });
}
const preview = (t: ReturnType<typeof convexTest>, input: BagInput) =>
  t.query(api.catalog.bag.preview, { credential: customer, items: [input] });
describe("DEC-CATALOGO-242: sacola completa e privada", () => {
  it("calcula a partir do cadastro, permite ausência de vínculo e não confia no preço recebido", async () => {
    const { t, input, product } = await fixture();
    const quote = await preview(t, { ...input, expectedUnitCents: 1 });
    expect(quote?.items[0]).toMatchObject({
      name: product.name,
      note: "Bem passado",
      quantity: 2,
      unitCents: Math.round(product.basePrice! * 100),
      availabilityVersion: null,
    });
    expect(quote?.subtotalCents).toBe(Math.round(product.basePrice! * 200));
    expect(quote?.priceChanged).toBe(true);
    expect(
      await t.run((ctx) => ctx.db.query("catalogBagQuotes").collect()),
    ).toEqual([]);
  });
  it("retorna null para outra credencial e recusa confirmação sem contexto", async () => {
    const { t, input } = await fixture();
    expect(
      await t.query(api.catalog.bag.preview, {
        credential: other,
        items: [input],
      }),
    ).toBeNull();
    await expect(
      t.mutation(api.catalog.bag.quote, {
        credential: other,
        requestId: requestId(1),
        expectedContextVersion: 1,
        items: [input],
        confirm: true,
        expectedConditionsHash: null,
      }),
    ).rejects.toThrow("customer_context_unavailable");
  });
  it("confirma somente condições conferidas e repete o mesmo recibo depois de resposta perdida", async () => {
    const { t, input } = await fixture(),
      shown = (await preview(t, input))!;
    const args = {
      credential: customer,
      requestId: requestId(2),
      expectedContextVersion: 1,
      items: [input],
      confirm: true,
      expectedConditionsHash: shown.conditionsHash,
    };
    const first = await t.mutation(api.catalog.bag.quote, args);
    expect(first.confirmedAt).not.toBeNull();
    expect(await t.mutation(api.catalog.bag.quote, args)).toEqual(first);
    expect(
      await t.run((ctx) =>
        requireConfirmedBagQuote(ctx, customer, first.quoteId),
      ),
    ).toEqual(first);
    expect(
      await t.run((ctx) => ctx.db.query("catalogBagQuotes").collect()),
    ).toHaveLength(1);
    await expect(
      t.mutation(api.catalog.bag.quote, {
        ...args,
        items: [{ ...input, quantity: 3 }],
      }),
    ).rejects.toThrow("bag_invalid_request");
    await expect(
      t.run((ctx) => requireConfirmedBagQuote(ctx, other, first.quoteId)),
    ).rejects.toThrow("bag_review_required");
  });
  it("detecta mudança de preço ou receita, conserva snapshot antigo e exige nova conferência", async () => {
    const { t, input, product } = await fixture(),
      shown = (await preview(t, input))!;
    const args = {
      credential: customer,
      requestId: requestId(3),
      expectedContextVersion: 1,
      items: [input],
      confirm: true,
      expectedConditionsHash: shown.conditionsHash,
    };
    const old = await t.mutation(api.catalog.bag.quote, args);
    await t.run((ctx) =>
      ctx.db.patch(product._id, {
        basePrice: product.basePrice! + 1,
        description: "Receita atualizada",
        version: "2",
      }),
    );
    const current = await t.mutation(api.catalog.bag.quote, {
      ...args,
      requestId: requestId(4),
    });
    expect(current.confirmedAt).toBeNull();
    expect(current.items[0].description).toBe("Receita atualizada");
    await expect(
      t.run((ctx) => requireConfirmedBagQuote(ctx, customer, old.quoteId)),
    ).rejects.toThrow("bag_review_required");
    expect(await t.mutation(api.catalog.bag.quote, args)).toEqual(old);
  });
  it.each([
    "product",
    "category",
    "price",
    "quantity",
    "option",
    "upgrade",
    "complement",
    "preview",
    "unit",
  ])("bloqueia %s inválido sem omitir o item", async (kind) => {
    const { t, input, product } = await fixture();
    let changed = input;
    await t.run(async (ctx) => {
      if (kind === "product")
        await ctx.db.patch(product._id, { active: false });
      if (kind === "category")
        await ctx.db.patch(product.categoryId, { active: false });
      if (kind === "price")
        await ctx.db.patch(product._id, { priceStatus: "pendente" });
      if (kind === "unit")
        await ctx.db.insert("productUnitAvailability", {
          productId: product._id,
          unit: "matriz",
          available: true,
          temporarilyUnavailable: true,
          active: true,
          createdAt: "test",
          updatedAt: "test",
          version: "1",
        });
    });
    if (kind === "quantity") changed = { ...input, quantity: 1.5 };
    if (kind === "option") changed = { ...input, optionKey: "other" };
    if (kind === "upgrade")
      changed = { ...input, upgradeKey: "dev-borda-catupiry" };
    if (kind === "complement" || kind === "preview")
      changed = {
        ...input,
        complements: [
          {
            key: kind === "preview" ? "dev-preview-bacon" : "other",
            quantity: 1,
          },
        ],
      };
    const quote = (await preview(t, changed))!;
    expect(quote.items).toEqual([]);
    expect(quote.issues).toHaveLength(1);
    expect(quote.subtotalCents).toBeNull();
  });
  it("ignora vínculo inativo e o bloqueio da Filial, mas bloqueia configurações conflitantes da Matriz", async () => {
    const { t, input, product } = await fixture();
    await t.run(async (ctx) => {
      for (const [unit, active] of [
        ["filial-1", true],
        ["matriz", false],
      ] as const)
        await ctx.db.insert("productUnitAvailability", {
          productId: product._id,
          unit,
          available: false,
          temporarilyUnavailable: false,
          active,
          createdAt: "test",
          updatedAt: "test",
          version: "1",
        });
    });
    expect((await preview(t, input))?.issues).toEqual([]);
    await t.run(async (ctx) => {
      for (let i = 0; i < 2; i++)
        await ctx.db.insert("productUnitAvailability", {
          productId: product._id,
          unit: "matriz",
          available: true,
          temporarilyUnavailable: false,
          active: true,
          createdAt: "test",
          updatedAt: "test",
          version: String(i),
        });
    });
    expect((await preview(t, input))?.subtotalCents).toBeNull();
  });
  it("preserva retirada real, redução gerencial e upgrade de batata", async () => {
    const { t, product, input } = await fixture();
    const { item, upgrade } = await t.run(async (ctx) => {
      const link = (
        await ctx.db
          .query("productComplementGroups")
          .withIndex("by_product", (q) => q.eq("productId", product._id))
          .collect()
      )[0];
      const item = (
        await ctx.db
          .query("complementItems")
          .withIndex("by_group_active_order", (q) =>
            q.eq("groupId", link.groupId).eq("active", true),
          )
          .collect()
      )[0];
      await ctx.db.patch(item._id, {
        metadata: { ...item.metadata, managerPriceReduction: "1.50" },
      });
      const upgrade = (await ctx.db.query("commercialUpgrades").collect())[0];
      return { item, upgrade };
    });
    const quote = (await preview(t, {
      ...input,
      complements: [{ key: item.documentKey, quantity: 1 }],
      upgradeKey: upgrade.documentKey,
    }))!;
    expect(quote.issues).toEqual([]);
    expect(quote.items[0].complements[0]).toMatchObject({
      name: item.name,
      operation: "removal",
      unitCents: -150,
    });
    expect(quote.items[0].unitCents).toBe(
      Math.round(product.basePrice! * 100) - 150 + 1000,
    );
  });
  it("valida limites de grupos e quantidades, sem aceitar duplicações para contornar máximo", async () => {
    const { t, input, product } = await fixture();
    const item = await t.run(async (ctx) => {
      const group = await ctx.db.insert("complementGroups", {
        documentKey: "add",
        name: "Add",
        minSelections: 1,
        maxSelections: 2,
        required: true,
        active: true,
        displayOrder: 0,
        createdAt: "test",
        updatedAt: "test",
        version: "1",
      });
      await ctx.db.insert("productComplementGroups", {
        productId: product._id,
        groupId: group,
        active: true,
        displayOrder: 0,
        createdAt: "test",
        updatedAt: "test",
        version: "1",
      });
      return ctx.db.insert("complementItems", {
        groupId: group,
        documentKey: "bacon",
        name: "Bacon",
        price: 6,
        priceStatus: "confirmado",
        maxQuantity: 2,
        active: true,
        sellable: true,
        displayOrder: 0,
        createdAt: "test",
        updatedAt: "test",
        version: "1",
      });
    });
    expect((await preview(t, input))?.issues).toHaveLength(1);
    const selected = {
      ...input,
      complements: [{ key: String(item), quantity: 2 }],
    };
    expect((await preview(t, selected))?.issues).toEqual([]);
    expect(
      (
        await preview(t, {
          ...selected,
          complements: [{ key: String(item), quantity: 3 }],
        })
      )?.subtotalCents,
    ).toBeNull();
    expect(
      (
        await preview(t, {
          ...selected,
          complements: [...selected.complements, ...selected.complements],
        })
      )?.subtotalCents,
    ).toBeNull();
    expect(
      (
        await preview(t, {
          ...input,
          complements: [
            { key: String(item), quantity: 1 },
            { key: "bacon", quantity: 1 },
          ],
        })
      )?.subtotalCents,
    ).toBeNull();
  });
  it("conserva as duas metades com retiradas diferentes, preço arredondado e adicionais independentes", async () => {
    const { t, input, products } = await fixture();
    const pizzas = products
      .filter((product) => product.documentalId?.startsWith("PIZ-"))
      .slice(0, 2);
    const removals = await t.run(async (ctx) => {
      const removed = [];
      for (const product of pizzas) {
        const link = (
          await ctx.db
            .query("productComplementGroups")
            .withIndex("by_product", (q) => q.eq("productId", product._id))
            .collect()
        )[0];
        removed.push(
          (
            await ctx.db
              .query("complementItems")
              .withIndex("by_group_active_order", (q) =>
                q.eq("groupId", link.groupId).eq("active", true),
              )
              .collect()
          )[0].name,
        );
      }
      const group = await ctx.db.insert("complementGroups", {
        documentKey: "pizza-add",
        name: "Adicionais",
        minSelections: 0,
        maxSelections: 2,
        required: false,
        active: true,
        displayOrder: 0,
        createdAt: "test",
        updatedAt: "test",
        version: "1",
      });
      await ctx.db.insert("productComplementGroups", {
        productId: pizzas[0]._id,
        groupId: group,
        active: true,
        displayOrder: 0,
        rules: { pizzaAddonScope: "global" },
        createdAt: "test",
        updatedAt: "test",
        version: "1",
      });
      await ctx.db.insert("complementItems", {
        groupId: group,
        documentKey: "pizza-bacon",
        name: "Bacon",
        price: 6,
        priceStatus: "confirmado",
        active: true,
        sellable: true,
        maxQuantity: 2,
        displayOrder: 0,
        createdAt: "test",
        updatedAt: "test",
        version: "1",
      });
      return removed;
    });
    const selected: BagInput = {
      ...input,
      productKey: pizzas[0].documentKey!,
      quantity: 1,
      complements: [
        { key: "flavor1:pizza-bacon", quantity: 1 },
        { key: "flavor2:pizza-bacon", quantity: 2 },
      ],
      pizza: {
        mode: "double",
        size: "G",
        flavorKeys: pizzas.map((product) => product.documentKey!),
        borderKey: "none",
        removed: { flavor1: [removals[0]], flavor2: [removals[1]] },
        previewComplements: [],
      },
    };
    const quote = (await preview(t, selected))!;
    expect(quote.issues).toEqual([]);
    expect(
      quote.items[0].pizza?.flavors.map((flavor) => flavor.removals[0].name),
    ).toEqual(removals);
    expect(
      quote.items[0].complements.map((part) => [part.scope, part.quantity]),
    ).toEqual([
      ["flavor1", 1],
      ["flavor2", 2],
    ]);
    const prices = quote.items[0].pizza!.flavors.map(
      (flavor) => flavor.unitCents,
    );
    expect(quote.items[0].unitCents).toBe(
      Math.round((prices[0] + prices[1]) / 100) * 50 + 1800,
    );
    expect(
      (
        await preview(t, {
          ...selected,
          pizza: { ...selected.pizza!, size: "P" },
        })
      )?.subtotalCents,
    ).toBeNull();
    expect(
      (
        await preview(t, {
          ...selected,
          pizza: {
            ...selected.pizza!,
            removed: { flavor1: ["Ingrediente inventado"], flavor2: [] },
          },
        })
      )?.subtotalCents,
    ).toBeNull();
    expect(
      (
        await preview(t, {
          ...selected,
          pizza: {
            ...selected.pizza!,
            previewComplements: [{ key: "dev-preview", quantity: 1 }],
          },
        })
      )?.subtotalCents,
    ).toBeNull();
  });
  it("valida todas as 59 identidades e as 94 opções reais, incluindo doces, sucos e embalagens", async () => {
    const { t, input, products } = await fixture();
    const all = await t.run((ctx) => ctx.db.query("productOptions").collect());
    for (const product of products) {
      const options = all.filter((option) => option.productId === product._id);
      for (const option of options.length ? options : [null]) {
        const selected: BagInput = {
          ...input,
          itemKey: product.documentKey!,
          productKey: product.documentKey!,
          quantity: 1,
          optionKey:
            option?.optionType === "pizza_tamanho"
              ? null
              : (option?.documentKey ?? null),
          pizza:
            option?.optionType === "pizza_tamanho"
              ? {
                  mode: "single",
                  size: option.metadata!.size!,
                  flavorKeys: [product.documentKey!],
                  borderKey: null,
                  removed: { flavor1: [], flavor2: [] },
                  previewComplements: [],
                }
              : null,
        };
        const current = (await preview(t, selected))!;
        expect(
          current.issues,
          `${product.name} ${option?.label ?? ""}`,
        ).toEqual([]);
        expect(current.items[0].unitCents).toBe(
          Math.round((option?.price ?? product.basePrice!) * 100),
        );
      }
    }
  });
  it("mostra pendências paginadas ao gerente sem liberar produto ou mudar dados", async () => {
    const { t } = await fixture();
    await operator(t);
    const args = {
      credential: manager,
      unit: "matriz",
      paginationOpts: { cursor: null, numItems: 20 },
    };
    const first = await t.query(api.catalog.bag.observations, args);
    expect(first.page).toHaveLength(20);
    expect(first.isDone).toBe(false);
    expect(first.page[0].notes).toContain(
      "Disponibilidade da Matriz pendente de conferência.",
    );
    const second = await t.query(api.catalog.bag.observations, {
      ...args,
      paginationOpts: { ...args.paginationOpts, cursor: first.continueCursor },
    });
    expect(second.page).toHaveLength(20);
    await expect(
      t.query(api.catalog.bag.observations, { ...args, credential: other }),
    ).rejects.toThrow();
    await expect(
      t.query(api.catalog.bag.observations, { ...args, unit: "filial-1" }),
    ).rejects.toThrow();
    expect(
      await t.run((ctx) => ctx.db.query("productUnitAvailability").collect()),
    ).toEqual([]);
    expect(await t.run((ctx) => ctx.db.query("pedidos").collect())).toEqual([]);
    expect(await t.run((ctx) => ctx.db.query("vendas").collect())).toEqual([]);
  });
  it("DEC-CATALOGO-296: filtra antes de paginar e preserva origem/data/autoria reais", async () => {
    const { t, products } = await fixture();
    await operator(t);
    const selected = products.find(
      (product) => product.documentalId === "BEB-024",
    )!;
    await t.run((ctx) =>
      ctx.db.patch(selected._id, {
        createdBy: "10",
        createdAt: "2026-10-08T05:00:00.000Z",
      }),
    );
    const args = {
      credential: manager,
      unit: "matriz",
      paginationOpts: { cursor: null, numItems: 1 },
    };
    const before = await t.run((ctx) => ctx.db.query("products").collect());
    const filtered = await t.query(api.catalog.bag.observations, {
      ...args,
      filters: {
        origin: "volumes",
        from: "2026-10-08",
        to: "2026-10-08",
        collaborator: "10",
      },
    });
    expect(filtered.total).toBe(1);
    expect(filtered.page[0]).toMatchObject({
      productId: selected._id,
      issues: [
        {
          origin: "volumes",
          date: "2026-10-08",
          collaborator: "Teste",
          collaboratorId: "10",
        },
      ],
    });
    expect(filtered.isDone).toBe(true);
    const costs = await t.query(api.catalog.bag.observations, {
      ...args,
      filters: { origin: "precos" },
    });
    expect(costs.total).toBeGreaterThan(50);
    expect(
      costs.page[0].notes.some((note) => note.includes("Preço provisório")),
    ).toBe(true);
    const registration = await t.query(api.catalog.bag.observations, {
      ...args,
      filters: { origin: "cadastro", from: "2026-10-07", to: "2026-10-07" },
    });
    expect(registration.page[0]).toMatchObject({
      name: "Meia-lua",
      productId: null,
    });
    expect(await t.run((ctx) => ctx.db.query("products").collect())).toEqual(
      before,
    );
    await t.run((ctx) =>
      ctx.db.patch(selected._id, {
        name: "Coca-Cola - Zero açúcar 600 ml",
        basePrice: 9,
      }),
    );
    const resolved = await t.query(api.catalog.bag.observations, {
      ...args,
      filters: { origin: "volumes", collaborator: "10" },
    });
    expect(resolved.total).toBe(0);
    await expect(
      t.query(api.catalog.bag.observations, {
        ...args,
        filters: { from: "2026-10-09", to: "2026-10-08" },
      }),
    ).rejects.toThrow();
  });
  it("invalida confirmação depois de mudar o contexto ou revogar o acesso", async () => {
    const { t, input, context } = await fixture();
    const shown = (await preview(t, input))!;
    const quoted = await t.mutation(api.catalog.bag.quote, {
      credential: customer,
      requestId: requestId(5),
      expectedContextVersion: 1,
      items: [input],
      confirm: true,
      expectedConditionsHash: shown.conditionsHash,
    });
    await t.run((ctx) => ctx.db.patch(context.contextId, { version: 2 }));
    await expect(
      t.run((ctx) => requireConfirmedBagQuote(ctx, customer, quoted.quoteId)),
    ).rejects.toThrow("bag_review_required");
    await t.mutation(api.catalog.customerContexts.revoke, {
      credential: customer,
    });
    expect(await preview(t, input)).toBeNull();
  });
});
