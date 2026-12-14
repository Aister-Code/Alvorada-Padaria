import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import { api } from "../_generated/api";
import schema from "../schema";
import {
  alvoradaCommercialUpgrades,
  alvoradaComplementGroups,
  alvoradaComplementItems,
  alvoradaPizzaConfigurations,
  alvoradaProductComplementGroupLinks,
  alvoradaProductOptions,
  alvoradaProducts,
  alvoradaUpgradeLinks,
  expectedSourceCounts,
  photoBatchProductSeeds,
  sweetsAndSnacksProductSeeds,
  iceCreamsAndBakedSnacksProductSeeds,
  drinksAndBiscuitProductSeeds,
  confirmedPhotoProductSeeds,
  beverageBatch298ProductSeeds,
  managerVolumePendingIds,
  managerDocumentPendingIssues,
} from "./alvoradaCatalogData";

const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./catalog/alvoradaMigration.ts": () => import("./alvoradaMigration"),
};

describe("migração controlada do catálogo real Alvorada", () => {
  it("DEC-CATALOGO-298: preserva identidades das novas bebidas e pendências de todos os tamanhos de cerveja", () => {
    expect(
      beverageBatch298ProductSeeds.map((p) => [
        p.documentalId,
        p.name,
        p.subcategory ?? null,
      ]),
    ).toEqual([
      ["BEB-026", "Guaraná Antarctica 1 litro", null],
      ["BEB-027", "Ou Mais - Tradicional 400 ml", null],
      ["BEB-028", "Guaraná Antarctica 600 ml", null],
      ["BEB-029", "Coca-Cola - Retornável 1 litro", null],
      ["BEB-030", "Del Valle FRUT - Uva", null],
      ["BEB-031", "Del Valle - Laranja 1 litro", null],
      ["BEB-032", "Del Valle FRUT - Laranja 1,5 litro", null],
      ["BEB-033", "H2OH! - Limoneto 1,5 litro", null],
      ["BEB-034", "Guaraná Antarctica 2 litros", null],
      ["CER-004", "Caracu", "Cervejas"],
      ["CER-005", "Corona Cero", "Cervejas"],
      ["BEB-035", "Beats Senses", null],
      ["CER-006", "Michelob Ultra", "Cervejas"],
      ["CER-007", "Heineken", "Cervejas"],
      ["CER-008", "Stella Artois Pure Gold", "Cervejas"],
    ]);
    for (const p of beverageBatch298ProductSeeds) {
      expect(p).toMatchObject({
        categoryCode: "BEBIDAS",
        origin: "revendido",
        basePrice: 1,
        priceStatus: "confirmado",
        active: true,
        migrationStatus: "aplicado_com_pendencias",
      });
      expect(
        alvoradaProductOptions.filter(
          (o) => o.productDocumentalId === p.documentalId,
        ),
      ).toEqual([]);
      expect(p.shortDescription).toBeUndefined();
      if (p.subcategory === "Cervejas")
        expect(p.name).not.toMatch(/\d+\s*(ml|l|litro)/i);
    }
    for (const id of [
      "CER-001",
      "CER-002",
      "CER-003",
      "CER-004",
      "CER-005",
      "CER-006",
      "CER-007",
      "CER-008",
      "BEB-030",
      "BEB-035",
    ])
      expect(managerVolumePendingIds).toContain(id);
    expect(
      managerDocumentPendingIssues.filter((p) => p.key.endsWith("lote-298")),
    ).toHaveLength(2);
    expect(alvoradaProducts.filter((p) => p.name === "Brahma")).toHaveLength(1);
    expect(
      alvoradaProducts.find((p) => p.documentalId === "BEB-023")?.name,
    ).toBe("H2OH! - Limão 1,5 litro");
  });

  it("DEC-CATALOGO-296: cadastra produção própria e duas Coca-Colas sem deduzir volumes ou alterar preços anteriores", () => {
    expect(
      confirmedPhotoProductSeeds.map((product) => [
        product.documentalId,
        product.origin,
        product.categoryCode,
      ]),
    ).toEqual([
      ["PAD-021", "produzido", "PADARIA"],
      ["BEB-024", "revendido", "BEBIDAS"],
      ["BEB-025", "revendido", "BEBIDAS"],
    ]);
    for (const product of confirmedPhotoProductSeeds) {
      expect(product.basePrice).toBe(1);
      expect(
        alvoradaProductOptions.filter(
          (option) => option.productDocumentalId === product.documentalId,
        ),
      ).toEqual([]);
    }
    expect(
      confirmedPhotoProductSeeds
        .filter((product) => product.categoryCode === "BEBIDAS")
        .every((product) => !/\d/.test(product.name)),
    ).toBe(true);
    expect(
      alvoradaProductOptions
        .filter((option) => option.productDocumentalId === "BEB-001")
        .map((option) => option.price),
    ).toEqual([6, 9, 12, 15]);
    expect(
      alvoradaProductOptions
        .filter((option) => option.productDocumentalId === "BEB-004")
        .map((option) => option.price),
    ).toEqual([4, 5]);
  });
  it("DEC-CATALOGO-295: mantém identidade das novas embalagens e deixa correspondências pendentes fora do cadastro", () => {
    expect(
      drinksAndBiscuitProductSeeds.map(
        ({ documentalId, name, slug, origin, categoryCode }) => ({
          documentalId,
          name,
          slug,
          origin,
          categoryCode,
        }),
      ),
    ).toEqual([
      {
        documentalId: "BEB-010",
        name: "Gatorade - Morango e maracujá 500 ml",
        slug: "gatorade-morango-e-maracuja-500ml",
        origin: "revendido",
        categoryCode: "BEBIDAS",
      },
      {
        documentalId: "BEB-011",
        name: "Gatorade - Laranja 500 ml",
        slug: "gatorade-laranja-500ml",
        origin: "revendido",
        categoryCode: "BEBIDAS",
      },
      {
        documentalId: "BEB-012",
        name: "Tampico Frutas Cítricas 450 ml",
        slug: "tampico-frutas-citricas-450ml",
        origin: "revendido",
        categoryCode: "BEBIDAS",
      },
      {
        documentalId: "BEB-013",
        name: "Gatorade - Uva 500 ml",
        slug: "gatorade-uva-500ml",
        origin: "revendido",
        categoryCode: "BEBIDAS",
      },
      {
        documentalId: "BEB-014",
        name: "Gatorade - Tangerina 500 ml",
        slug: "gatorade-tangerina-500ml",
        origin: "revendido",
        categoryCode: "BEBIDAS",
      },
      {
        documentalId: "BEB-015",
        name: "Puragua Citrus 497 ml",
        slug: "puragua-citrus-497ml",
        origin: "revendido",
        categoryCode: "BEBIDAS",
      },
      {
        documentalId: "BEB-016",
        name: "Monster Energy",
        slug: "monster-energy",
        origin: "revendido",
        categoryCode: "BEBIDAS",
      },
      {
        documentalId: "BEB-017",
        name: "Puragua Soda - Com gás 497 ml",
        slug: "puragua-soda-com-gas-497ml",
        origin: "revendido",
        categoryCode: "BEBIDAS",
      },
      {
        documentalId: "BEB-018",
        name: "Blue Ray Energy Drink 350 ml",
        slug: "blue-ray-energy-drink-350ml",
        origin: "revendido",
        categoryCode: "BEBIDAS",
      },
      {
        documentalId: "BEB-019",
        name: "Del Valle - Uva 1 litro",
        slug: "del-valle-uva-1l",
        origin: "revendido",
        categoryCode: "BEBIDAS",
      },
      {
        documentalId: "BEB-020",
        name: "Guaraná Antarctica 269 ml",
        slug: "guarana-antarctica-269ml",
        origin: "revendido",
        categoryCode: "BEBIDAS",
      },
      {
        documentalId: "BEB-021",
        name: "Guaraná Antarctica 350 ml",
        slug: "guarana-antarctica-350ml",
        origin: "revendido",
        categoryCode: "BEBIDAS",
      },
      {
        documentalId: "BEB-022",
        name: "Tônica Antarctica - Zero açúcares",
        slug: "tonica-antarctica-zero-acucares",
        origin: "revendido",
        categoryCode: "BEBIDAS",
      },
      {
        documentalId: "BEB-023",
        name: "H2OH! - Limão 1,5 litro",
        slug: "h2oh-limao-1-5l",
        origin: "revendido",
        categoryCode: "BEBIDAS",
      },
    ]);
    for (const product of drinksAndBiscuitProductSeeds) {
      expect(product).toMatchObject({
        basePrice: 1,
        priceStatus: "confirmado",
        active: true,
        featured: false,
        migrationStatus: "aplicado_com_pendencias",
      });
      expect(product.shortDescription).toBeUndefined();
      expect(
        alvoradaProductOptions.filter(
          (option) => option.productDocumentalId === product.documentalId,
        ),
      ).toEqual([]);
    }
    expect(
      alvoradaProducts.find((p) => p.documentalId === "BEB-009")?.name,
    ).toBe("Tampico Frutas Cítricas");
    expect(
      alvoradaProducts.filter((p) => p.name === "Biscoito de polvilho"),
    ).toHaveLength(1);
  });

  it("DEC-CATALOGO-294: mantém os salgados produzidos e sorvetes revendidos simples e com preço provisório", () => {
    expect(iceCreamsAndBakedSnacksProductSeeds).toHaveLength(24);
    expect(
      iceCreamsAndBakedSnacksProductSeeds
        .filter((p) => p.origin === "produzido")
        .map((p) => p.documentalId),
    ).toEqual(["PAD-016", "PAD-017", "PAD-018", "PAD-019", "PAD-020"]);
    expect(
      iceCreamsAndBakedSnacksProductSeeds.filter(
        (p) => p.origin === "revendido",
      ),
    ).toHaveLength(19);
    for (const product of iceCreamsAndBakedSnacksProductSeeds) {
      expect(product).toMatchObject({
        active: true,
        featured: false,
        basePrice: 1,
        priceStatus: "confirmado",
        migrationStatus: "aplicado_com_pendencias",
      });
      expect(product.pendingReason).toContain(
        "Revisar custos e preço de venda",
      );
      expect(product.shortDescription).toBeUndefined();
      expect(
        alvoradaProductOptions.filter(
          (option) => option.productDocumentalId === product.documentalId,
        ),
      ).toEqual([]);
    }
  });

  it("DEC-CATALOGO-293: registra sete salgados produzidos e dez embalados revendidos sem opções inventadas", () => {
    expect(sweetsAndSnacksProductSeeds).toHaveLength(17);
    expect(
      sweetsAndSnacksProductSeeds
        .filter((product) => product.origin === "produzido")
        .map((product) => product.documentalId),
    ).toEqual([
      "PAD-008",
      "PAD-009",
      "PAD-010",
      "PAD-011",
      "PAD-012",
      "PAD-013",
      "PAD-014",
    ]);
    expect(
      sweetsAndSnacksProductSeeds.filter(
        (product) => product.origin === "revendido",
      ),
    ).toHaveLength(10);
    for (const product of sweetsAndSnacksProductSeeds) {
      expect(product).toMatchObject({
        active: true,
        featured: false,
        basePrice: 1,
        priceStatus: "confirmado",
        migrationStatus: "aplicado_com_pendencias",
      });
      expect(product.pendingReason).toContain(
        "Revisar custos e preço de venda",
      );
      expect(product.shortDescription).toBeUndefined();
      expect(
        alvoradaProductOptions.filter(
          (option) => option.productDocumentalId === product.documentalId,
        ),
      ).toEqual([]);
    }
  });

  it("DEC-CATALOGO-292: mantém os novos itens simples e registra as cinco origens produzidas confirmadas", () => {
    expect(photoBatchProductSeeds).toHaveLength(30);
    expect(
      photoBatchProductSeeds
        .filter((product) => product.origin === "produzido")
        .map((product) => product.documentalId),
    ).toEqual(["CON-001", "CON-002", "PAD-005", "PAD-006", "PAD-007"]);
    expect(
      photoBatchProductSeeds.filter(
        (product) => product.origin === "revendido",
      ),
    ).toHaveLength(25);
    for (const product of photoBatchProductSeeds) {
      expect(product).toMatchObject({
        active: true,
        featured: false,
        basePrice: 1,
        priceStatus: "confirmado",
        migrationStatus: "aplicado_com_pendencias",
      });
      expect(product.pendingReason).toContain(
        "Revisar custos e preço de venda",
      );
      expect(product.shortDescription).toBeUndefined();
      expect(
        alvoradaProductOptions.filter(
          (option) => option.productDocumentalId === product.documentalId,
        ),
      ).toEqual([]);
    }
  });

  it("mantém as contagens da fonte sem inventar opções além do documento", () => {
    expect(alvoradaProducts).toHaveLength(expectedSourceCounts.products);
    expect(alvoradaProductOptions).toHaveLength(
      expectedSourceCounts.productOptions,
    );
    expect(expectedSourceCounts.sourceDocumentMentionsOptions).toBe(94);
    expect(expectedSourceCounts.requestMentionsOptionsOrVariations).toBe(98);
  });

  it("confirma somente os preços aprovados sem criar fallback para zero", () => {
    const pendingOptions = alvoradaProductOptions.filter(
      (option) => option.priceStatus !== "confirmado",
    );

    expect(pendingOptions).toEqual([]);
    expect(
      alvoradaProductOptions
        .filter((option) =>
          [
            "CATALOG-ALVORADA:OPTION:BEB-001:600ML",
            "CATALOG-ALVORADA:OPTION:BEB-001:1L",
            "CATALOG-ALVORADA:OPTION:BEB-003:2L",
          ].includes(option.documentKey),
        )
        .map((option) => [option.documentKey, option.price, option.sellable]),
    ).toEqual([
      ["CATALOG-ALVORADA:OPTION:BEB-001:600ML", 9, true],
      ["CATALOG-ALVORADA:OPTION:BEB-001:1L", 12, true],
      ["CATALOG-ALVORADA:OPTION:BEB-003:2L", 10, true],
    ]);
  });

  it("mantém pizzas com P/M/G e política media_arredondada_050", () => {
    const pizzaOptions = alvoradaProductOptions.filter((option) =>
      option.documentKey.includes(":PIZ-"),
    );
    expect(pizzaOptions).toHaveLength(42);
    expect(
      alvoradaPizzaConfigurations.every(
        (config) =>
          config.allowedSizes.join(",") === "P,M,G" &&
          config.maxFlavorsBySize.P === 1 &&
          config.maxFlavorsBySize.M === 2 &&
          config.maxFlavorsBySize.G === 2 &&
          config.pricingPolicy === "media_arredondada_050",
      ),
    ).toBe(true);
  });

  it("confirma Filé Mignon com a maior tabela de preços do catálogo", () => {
    expect(
      alvoradaProducts.find((product) => product.documentalId === "PIZ-S-008"),
    ).toMatchObject({
      name: "Strogonoff de Filé Mignon",
      migrationStatus: "aplicado",
    });
    expect(
      alvoradaProductOptions
        .filter((option) => option.productDocumentalId === "PIZ-S-008")
        .map((option) => [option.label, option.price]),
    ).toEqual([
      ["P", 52],
      ["M", 60],
      ["G", 70],
    ]);
  });

  it("registra adicionais reais e mantém o modelo gerencial oculto", () => {
    expect(
      alvoradaComplementItems.slice(0, 4).map((item) => item.name),
    ).toEqual(["Hambúrguer", "Mucarela", "Bacon", "Outro adicional"]);
    expect(alvoradaComplementItems).toHaveLength(
      expectedSourceCounts.complementItemsTotal,
    );
    expect(
      alvoradaComplementItems.filter((item) => item.sellable),
    ).toHaveLength(expectedSourceCounts.complementItemsSellable);
    expect(alvoradaComplementItems[3]).toMatchObject({
      name: "Outro adicional",
      price: 3.5,
      active: false,
      sellable: false,
    });
  });

  it("ativa 100 g de batata por R$ 10 somente nos dois artesanais aprovados", () => {
    expect(alvoradaCommercialUpgrades[0]).toMatchObject({
      name: "+100 g de batata",
      price: 10,
      active: true,
      operationalStatus: "ativo",
      priceStatus: "confirmado",
    });
    expect(alvoradaUpgradeLinks).toHaveLength(2);
    expect(
      alvoradaUpgradeLinks.map((link) => [
        link.productDocumentalId,
        link.active,
        link.rules?.priceAdjustment,
      ]),
    ).toEqual([
      ["ART-001", true, "10.00"],
      ["ART-008", true, "10.00"],
    ]);
  });

  it("estrutura retiradas sem pão, massa ou desconto automático", () => {
    const removalGroups = alvoradaComplementGroups.filter((group) =>
      group.documentKey.includes(":REMOVAL-"),
    );
    const removalItems = alvoradaComplementItems.filter(
      (item) => item.metadata?.interactionType === "removal",
    );

    expect(removalGroups).toHaveLength(38);
    expect(alvoradaProductComplementGroupLinks).toHaveLength(38);
    expect(removalItems.length).toBeGreaterThan(200);
    expect(
      removalItems.some((item) =>
        ["pão", "pão brioche", "massa"].includes(item.name.toLowerCase()),
      ),
    ).toBe(false);
    expect(
      removalItems.every(
        (item) =>
          item.price === 0 &&
          item.priceStatus === "confirmado" &&
          item.metadata?.managerPriceReduction === "0.00" &&
          item.metadata?.managerPriceReductionEnabled === "true",
      ),
    ).toBe(true);
    expect(
      alvoradaProductComplementGroupLinks.every(
        (link) =>
          link.active &&
          link.rules?.interactionType === "removal" &&
          link.rules?.defaultPriceAdjustment === "0.00" &&
          link.rules?.managerCanConfigurePriceReduction === "true",
      ),
    ).toBe(true);
  });

  it("confirma porção mista e preserva as combinações atuais dos sucos", () => {
    expect(
      alvoradaProducts.find((product) => product.documentalId === "POR-003"),
    ).toMatchObject({
      shortDescription: "Frango e batata frita.",
      migrationStatus: "aplicado",
    });
    expect(
      alvoradaProducts
        .filter((product) =>
          ["SUC-007", "SUC-008"].includes(product.documentalId),
        )
        .map((product) => [
          product.documentalId,
          product.subcategory,
          product.migrationStatus,
        ]),
    ).toEqual([
      ["SUC-007", "Sucos", "aplicado"],
      ["SUC-008", "Sucos", "aplicado"],
    ]);
    expect(
      alvoradaProductOptions
        .filter((option) =>
          ["SUC-007", "SUC-008"].includes(option.productDocumentalId),
        )
        .map((option) => [
          option.productDocumentalId,
          option.label,
          option.price,
        ]),
    ).toEqual([
      ["SUC-007", "Copo", 10],
      ["SUC-007", "Jarra", 20],
      ["SUC-008", "Copo", 12],
      ["SUC-008", "Jarra", 22],
    ]);
  });

  it("aplica no banco de teste de forma idempotente", async () => {
    const t = convexTest(schema, modules);

    const first = await t.mutation(api.catalog.alvoradaMigration.applyToDev, {
      target: "DEV",
      confirm: "APPLY_CATALOG_INSTANCE_ALVORADA_001_TO_DEV",
    });
    expect(first.totals.sourceProductsAppliedOrUpdated).toBe(
      expectedSourceCounts.products,
    );
    expect(first.totals.sourceProductOptionsAppliedOrUpdated).toBe(94);
    expect(first.totals.activeProductsOutsideSource).toBe(0);
    expect(first.totals.finalActiveProducts).toBe(
      expectedSourceCounts.products,
    );
    expect(first.totals.conflicts).toBe(0);

    const second = await t.mutation(api.catalog.alvoradaMigration.applyToDev, {
      target: "DEV",
      confirm: "APPLY_CATALOG_INSTANCE_ALVORADA_001_TO_DEV",
    });
    expect(second.counts.product.create).toBe(0);
    expect(second.counts.productOption.create).toBe(0);
    expect(second.counts.product.update).toBe(0);
    expect(second.counts.productOption.update).toBe(0);
    expect(second.counts.productComplementGroup.create).toBe(0);
    expect(second.counts.productComplementGroup.update).toBe(0);

    const summary = await t.query(
      api.catalog.alvoradaMigration.postMigrationSummary,
      {},
    );
    expect(summary.database.sourceProducts).toBe(expectedSourceCounts.products);
    expect(summary.database.activeProducts).toBe(expectedSourceCounts.products);
    expect(summary.database.activeProductsOutsideSource).toBe(0);
    expect(summary.database.sourceProductOptions).toBe(94);
    expect(summary.database.pendingOptions).toBe(0);
    expect(summary.database.productComplementGroups).toBe(38);
    expect(summary.database.activeCommercialUpgrades).toBe(1);
    expect(summary.database.activeProductUpgrades).toBe(2);
  });

  it("remove produtos legados sem referencia depois da auditoria", async () => {
    const t = convexTest(schema, modules);
    const legacyProductId = await t.run(async (ctx) => {
      const categoryId = await ctx.db.insert("categories", {
        name: "Padaria",
        slug: "padaria",
        icon: "wheat",
        order: 1,
        active: true,
      });
      return await ctx.db.insert("products", {
        categoryId,
        name: "Croissant de Presunto e Queijo",
        description: "Produto demonstrativo anterior.",
        price: 7.5,
        active: true,
        featured: true,
      });
    });

    const dryRun = await t.query(api.catalog.alvoradaMigration.dryRun, {});
    expect(dryRun.totals.activeProductsOutsideSource).toBe(1);
    expect(dryRun.preserved).toContainEqual(
      expect.objectContaining({
        source: "Croissant de Presunto e Queijo",
        action: "update",
        finalState: "inativo; preservado somente no historico",
      }),
    );

    await t.mutation(api.catalog.alvoradaMigration.applyToDev, {
      target: "DEV",
      confirm: "APPLY_CATALOG_INSTANCE_ALVORADA_001_TO_DEV",
    });

    const legacyProduct = await t.run(async (ctx) =>
      ctx.db.get(legacyProductId),
    );
    expect(legacyProduct).toMatchObject({
      name: "Croissant de Presunto e Queijo",
      active: false,
    });

    const audit = await t.query(api.catalog.alvoradaMigration.cleanupAudit, {});
    expect(audit).toMatchObject({
      outsideSource: 1,
      purgeable: 1,
      blockedByOrders: 0,
    });

    const cleanup = await t.mutation(
      api.catalog.alvoradaMigration.purgeProductsOutsideSource,
      {
        target: "DEV",
        confirm: "PURGE_PRODUCTS_OUTSIDE_CATALOG_SOURCE",
      },
    );
    expect(cleanup.deletedProducts).toEqual([legacyProductId]);
    expect(cleanup.blockedProducts).toEqual([]);
    expect(cleanup.remaining.outsideSource).toBe(0);
    expect(await t.run(async (ctx) => ctx.db.get(legacyProductId))).toBeNull();

    const repeatedCleanup = await t.mutation(
      api.catalog.alvoradaMigration.purgeProductsOutsideSource,
      {
        target: "DEV",
        confirm: "PURGE_PRODUCTS_OUTSIDE_CATALOG_SOURCE",
      },
    );
    expect(repeatedCleanup.deletedProducts).toEqual([]);
    expect(repeatedCleanup.remaining.outsideSource).toBe(0);

    const summary = await t.query(
      api.catalog.alvoradaMigration.postMigrationSummary,
      {},
    );
    expect(summary.database.activeProducts).toBe(expectedSourceCounts.products);
    expect(summary.database.activeProductsOutsideSource).toBe(0);
    expect(summary.database.products).toBe(expectedSourceCounts.products);
  });

  it("remove a cadeia de pedido demonstrativo confirmada e fica idempotente", async () => {
    const t = convexTest(schema, modules);
    const { legacyProductId, orderId, itemId, eventId } = await t.run(
      async (ctx) => {
        const categoryId = await ctx.db.insert("categories", {
          name: "Padaria",
          slug: "padaria-legada",
          icon: "wheat",
          order: 99,
          active: false,
        });
        const productId = await ctx.db.insert("products", {
          categoryId,
          name: "Produto historico",
          price: 7.5,
          active: true,
          featured: false,
        });
        const operatorId = await ctx.db.insert("operators", {
          operatorId: "OP-TEST",
          name: "Operador Teste",
          role: "caixa",
          pinHash: "hash",
          units: ["ALVORADA"],
          active: true,
        });
        const orderId = await ctx.db.insert("pedidos", {
          numero: "TEST-001",
          unit: "ALVORADA",
          canalOrigem: "catalogo",
          modalidadeAtendimento: "retirada",
          status: "aberto",
          statusEntidade: "ativo",
          operadorAberturaId: operatorId,
          operadorAberturaNomeSnapshot: "Operador Teste",
          totalBruto: 7.5,
          totalLiquido: 7.5,
          dataAbertura: new Date().toISOString(),
        });
        const itemId = await ctx.db.insert("itensPedido", {
          pedidoId: orderId,
          unit: "ALVORADA",
          produtoId: productId,
          nomeProdutoSnapshot: "Produto historico",
          precoProdutoSnapshot: 7.5,
          categoriaProdutoSnapshot: "Padaria",
          quantidade: 1,
          subtotal: 7.5,
          statusProducao: "pendente",
          statusEntidade: "ativo",
          dataAdicionado: new Date().toISOString(),
        });
        const eventId = await ctx.db.insert("eventosPedido", {
          pedidoId: orderId,
          unit: "ALVORADA",
          tipo: "pedido_criado",
          categoria: "operacional",
          operadorId: operatorId,
          operadorNomeSnapshot: "Operador Teste",
          timestamp: new Date().toISOString(),
        });
        return { legacyProductId: productId, orderId, itemId, eventId };
      },
    );

    await t.mutation(api.catalog.alvoradaMigration.applyToDev, {
      target: "DEV",
      confirm: "APPLY_CATALOG_INSTANCE_ALVORADA_001_TO_DEV",
    });
    const cleanup = await t.mutation(
      api.catalog.alvoradaMigration.purgeProductsOutsideSource,
      {
        target: "DEV",
        confirm: "PURGE_PRODUCTS_OUTSIDE_CATALOG_SOURCE",
      },
    );

    expect(cleanup.deletedProducts).toEqual([]);
    expect(cleanup.blockedProducts).toEqual([legacyProductId]);
    expect(cleanup.remaining).toMatchObject({
      outsideSource: 1,
      purgeable: 0,
      blockedByOrders: 1,
    });
    expect(
      await t.run(async (ctx) => ctx.db.get(legacyProductId)),
    ).toMatchObject({ active: false });

    const audit = await t.query(
      api.catalog.alvoradaMigration.demonstrativeOrderCleanupAudit,
      {},
    );
    expect(audit).toMatchObject({
      legacyProducts: 1,
      orders: 1,
      purgeableOrders: 1,
      blockedOrders: 0,
      totals: { items: 1, events: 1, sales: 0 },
    });

    const purge = await t.mutation(
      api.catalog.alvoradaMigration.purgeDemonstrativeOrdersAndLegacyProducts,
      {
        target: "DEV",
        confirm: "PURGE_CONFIRMED_TEST_ORDERS_AND_LEGACY_PRODUCTS",
      },
    );
    expect(purge.deleted).toMatchObject({
      orders: [orderId],
      items: 1,
      events: 1,
      products: [legacyProductId],
    });
    expect(purge.after.orders).toBe(0);
    expect(purge.remainingCatalogCleanup.outsideSource).toBe(0);
    expect(
      await t.run(async (ctx) =>
        Promise.all([
          ctx.db.get(legacyProductId),
          ctx.db.get(orderId),
          ctx.db.get(itemId),
          ctx.db.get(eventId),
        ]),
      ),
    ).toEqual([null, null, null, null]);

    const repeatedPurge = await t.mutation(
      api.catalog.alvoradaMigration.purgeDemonstrativeOrdersAndLegacyProducts,
      {
        target: "DEV",
        confirm: "PURGE_CONFIRMED_TEST_ORDERS_AND_LEGACY_PRODUCTS",
      },
    );
    expect(repeatedPurge.deleted).toMatchObject({
      orders: [],
      items: 0,
      events: 0,
      products: [],
    });
  });

  it("bloqueia a limpeza quando o pedido mistura produto oficial", async () => {
    const t = convexTest(schema, modules);
    const { legacyProductId, orderId } = await t.run(async (ctx) => {
      const categoryId = await ctx.db.insert("categories", {
        name: "Padaria legada",
        slug: "padaria-legada",
        icon: "wheat",
        order: 99,
        active: false,
      });
      const productId = await ctx.db.insert("products", {
        categoryId,
        name: "Produto historico",
        price: 0.75,
        active: true,
        featured: false,
      });
      const operatorId = await ctx.db.insert("operators", {
        operatorId: "OP-MIXED",
        name: "Operador Teste",
        role: "caixa",
        pinHash: "hash",
        units: ["ALVORADA"],
        active: true,
      });
      const orderId = await ctx.db.insert("pedidos", {
        numero: "TEST-MIXED",
        unit: "ALVORADA",
        canalOrigem: "catalogo",
        modalidadeAtendimento: "retirada",
        status: "aberto",
        statusEntidade: "ativo",
        operadorAberturaId: operatorId,
        operadorAberturaNomeSnapshot: "Operador Teste",
        totalBruto: 1.5,
        totalLiquido: 1.5,
        dataAbertura: new Date().toISOString(),
      });
      await ctx.db.insert("itensPedido", {
        pedidoId: orderId,
        unit: "ALVORADA",
        produtoId: productId,
        nomeProdutoSnapshot: "Produto historico",
        precoProdutoSnapshot: 0.75,
        categoriaProdutoSnapshot: "Padaria",
        quantidade: 1,
        subtotal: 0.75,
        statusProducao: "pendente",
        statusEntidade: "ativo",
        dataAdicionado: new Date().toISOString(),
      });
      return { legacyProductId: productId, orderId };
    });

    await t.mutation(api.catalog.alvoradaMigration.applyToDev, {
      target: "DEV",
      confirm: "APPLY_CATALOG_INSTANCE_ALVORADA_001_TO_DEV",
    });
    await t.run(async (ctx) => {
      const officialProduct = await ctx.db
        .query("products")
        .withIndex("by_document_key", (q) =>
          q.eq("documentKey", "CATALOG-ALVORADA:PRODUCT:LAN-001"),
        )
        .unique();
      if (!officialProduct) throw new Error("official_product_missing");
      await ctx.db.insert("itensPedido", {
        pedidoId: orderId,
        unit: "ALVORADA",
        produtoId: officialProduct._id,
        nomeProdutoSnapshot: officialProduct.name,
        precoProdutoSnapshot: 0.75,
        categoriaProdutoSnapshot: "Lanches",
        quantidade: 1,
        subtotal: 0.75,
        statusProducao: "pendente",
        statusEntidade: "ativo",
        dataAdicionado: new Date().toISOString(),
      });
    });

    const audit = await t.query(
      api.catalog.alvoradaMigration.demonstrativeOrderCleanupAudit,
      {},
    );
    expect(audit).toMatchObject({
      orders: 1,
      purgeableOrders: 0,
      blockedOrders: 1,
    });
    expect(audit.details[0].blockers).toContain(
      "pedido_contem_produto_nao_demonstrativo",
    );
    await expect(
      t.mutation(
        api.catalog.alvoradaMigration.purgeDemonstrativeOrdersAndLegacyProducts,
        {
          target: "DEV",
          confirm: "PURGE_CONFIRMED_TEST_ORDERS_AND_LEGACY_PRODUCTS",
        },
      ),
    ).rejects.toThrow("demonstrative_order_cleanup_blocked");
    expect(
      await t.run(async (ctx) =>
        Promise.all([ctx.db.get(legacyProductId), ctx.db.get(orderId)]),
      ),
    ).toEqual([expect.objectContaining({ active: false }), expect.any(Object)]);
  });
});
