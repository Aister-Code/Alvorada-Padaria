import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import type { Id } from "../_generated/dataModel";
import type { BagResolvedItem } from "./bagContracts";
import {
  formatSaleQuantity,
  formatItemCount,
  saleTotalCents,
} from "./saleQuantity";
import { recipe } from "./preparationRecipe";
import { briefItemSummary } from "../operations/orderCardHelpers";
import { conferenceDifference } from "../operations/conferenceDivergences";
import { serviceChangeSummary } from "../operations/operationalOrderPolicy";
import { conferenceSource } from "../operations/fulfillment";
import type { ChangedItem } from "../operations/changesContracts";

const product: BagResolvedItem = {
  itemKey: "pizza",
  productId: "product" as Id<"products">,
  productKey: "product",
  name: "Pizza Tradicional",
  saleUnit: "unidade",
  description: "Queijo e tomate.",
  categoryId: "category" as Id<"categories">,
  categoryName: "Pizzas",
  productVersion: "1",
  categoryVersion: "1",
  origin: "produzido",
  productionSector: "cozinha",
  documentVersion: "1",
  availabilityVersion: null,
  quantity: 1,
  note: "Texto do cliente: 2x bem assada.",
  option: null,
  legacySizeLabel: "Grande",
  baseCents: 6000,
  unitCents: 6000,
  totalCents: 6000,
  upgrade: null,
  pizza: null,
  complements: [
    {
      groupId: "group" as Id<"complementGroups">,
      groupKey: "group",
      groupName: "Adicionais",
      itemId: "bacon" as Id<"complementItems">,
      itemKey: "bacon",
      name: "Bacon",
      quantity: 2,
      scope: "product",
      operation: "addition",
      unitCents: 500,
      groupVersion: "1",
      itemVersion: "1",
      linkVersion: "1",
    },
  ],
};
const item: ChangedItem = {
  key: "item",
  productId: product.productId,
  name: "Leite",
  quantity: 2,
  unitCents: 500,
  note: "Texto original 2x",
  saleUnit: "unidade",
};

describe("DEC458 — fontes equivalentes de quantidade", () => {
  it.each([
    [1, "01 un."],
    [9, "09 un."],
    [10, "10 un."],
    [15, "15 un."],
    [100, "100 un."],
    [0, "0 un."],
  ] as const)("formata %s sem alterar valores", (quantity, label) => {
    expect(formatSaleQuantity(quantity)).toBe(label);
    expect(formatItemCount(quantity)).toBe(
      `${label.replace(" un.", "")} ${quantity === 1 ? "item" : "itens"}`,
    );
  });
  it("conserva kg inclusive peso inteiro e não inventa unidade para fração legada", () => {
    expect(formatSaleQuantity(1, "kg")).toBe("1,000 kg");
    expect(formatSaleQuantity(0.25, "kg")).toBe("0,250 kg");
    expect(formatSaleQuantity(0.25)).toBe("0.25");
    expect(saleTotalCents(1200, 0.25, "kg")).toBe(300);
  });
  it("forma adicionais da receita sem reescrever texto do cliente ou snapshots", () => {
    const original = JSON.stringify(product),
      visible = recipe(product);
    expect(visible.sections[0].additions).toEqual(["02 un. Bacon"]);
    expect(visible.note).toBe(product.note);
    expect(
      recipe(product, { legacyQuantities: true }).sections[0].additions,
    ).toEqual(["2x Bacon"]);
    expect(JSON.stringify(product)).toBe(original);
  });
  it("resume Caixa e quantidades adicionais, preservando pesos e contagens numéricas", () => {
    expect(
      briefItemSummary([
        { name: "Pizza", quantity: 1 },
        { name: "Suco", quantity: 2 },
      ]),
    ).toBe("01 un. Pizza · +01 item");
    expect(
      briefItemSummary([{ name: "Pão", quantity: 1, saleUnit: "kg" }]),
    ).toBe("1,000 kg Pão");
  });
  it("padroniza novos textos de divergência, inclusão e mudança de quantidade", () => {
    const after = [
      { ...item, quantity: 1 },
      { ...item, key: "new", name: "Fanta", quantity: 10 },
    ];
    expect(conferenceDifference([item], after)).toContain("02 un. → 01 un.");
    expect(conferenceDifference([item], after)).toContain(
      "Incluído: 10 un. Fanta",
    );
    expect(serviceChangeSummary([item], [{ ...item, quantity: 3 }])).toBe(
      "Leite: 02 un. → 03 un.",
    );
    expect(serviceChangeSummary([], [item])).toBe("02 un. Leite adicionado");
    expect(item.note).toBe("Texto original 2x");
  });
  it("conserva byte a byte a revisão anterior da conferência ao mudar só os textos visíveis", async () => {
    const t = convexTest(schema, {
      "./_generated/server.js": () => import("../_generated/server.js"),
    });
    const ids = await t.run(async (ctx) => {
      const operator = await ctx.db.insert("operators", {
        operatorId: "QA458",
        name: "Teste",
        role: "gerente",
        units: ["matriz"],
        active: true,
        pinHash: "test",
      });
      const category = await ctx.db.insert("categories", {
        name: "Bebidas",
        slug: "bebidas",
        icon: "food",
        active: true,
        order: 1,
      });
      const productId = await ctx.db.insert("products", {
        categoryId: category,
        name: "Suco",
        active: true,
        featured: false,
      });
      const orderId = await ctx.db.insert("pedidos", {
        unit: "matriz",
        numero: "QA458",
        canalOrigem: "balcao",
        modalidadeAtendimento: "consumo_local",
        status: "em_producao",
        statusEntidade: "ativo",
        operadorAberturaId: operator,
        operadorAberturaNomeSnapshot: "Teste",
        totalBruto: 10,
        totalLiquido: 10,
        dataAbertura: "2026-10-25T12:00:00Z",
      });
      const lineId = await ctx.db.insert("itensPedido", {
        pedidoId: orderId,
        unit: "matriz",
        produtoId: productId,
        nomeProdutoSnapshot: "Suco",
        precoProdutoSnapshot: 10,
        categoriaProdutoSnapshot: "Bebidas",
        quantidade: 1,
        subtotal: 10,
        statusProducao: "pronto",
        statusEntidade: "ativo",
        dataAdicionado: "2026-10-25T12:00:00Z",
        presencialSentAt: 1,
        adicionais: [
          {
            adicionalId: "queijo",
            nomeSnapshot: "Queijo",
            precoSnapshot: 1,
            quantidade: 2,
          },
        ],
        observacaoItem: "Nota original 2x",
      });
      return { orderId, lineId };
    });
    const before = await t.run((ctx) => ctx.db.get(ids.lineId));
    const source = await t.run((ctx) =>
      conferenceSource(ctx, "matriz", {
        kind: "presencial",
        pedidoId: ids.orderId,
      }),
    );
    expect(source.items[0].details).toEqual([
      "02 un. Queijo",
      "Nota original 2x",
    ]);
    expect(source.fingerprint).toBe(
      JSON.stringify([
        [
          {
            key: ids.lineId,
            name: "Suco",
            quantity: 1,
            details: ["2x Queijo", "Nota original 2x"],
            sector: "atendimento",
          },
        ],
        [[undefined, undefined, "Nota original 2x"]],
        "consumo_local",
        undefined,
        undefined,
        undefined,
      ]),
    );
    expect(await t.run((ctx) => ctx.db.get(ids.lineId))).toEqual(before);
  });
});
