import { ConvexError, v } from "convex/values";
import { mutation, query } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import {
  ALVORADA_MIGRATION_ACTOR,
  alvoradaCategories,
  alvoradaCommercialUpgrades,
  alvoradaComplementGroups,
  alvoradaComplementItems,
  alvoradaPizzaConfigurations,
  alvoradaProductComplementGroupLinks,
  alvoradaProductOptions,
  alvoradaProducts,
  alvoradaUpgradeLinks,
  expectedSourceCounts,
  type AlvoradaCategorySeed,
  type AlvoradaComplementGroupSeed,
  type AlvoradaComplementItemSeed,
  type AlvoradaOptionSeed,
  type AlvoradaPizzaConfigurationSeed,
  type AlvoradaProductComplementGroupSeed,
  type AlvoradaProductSeed,
  type AlvoradaUpgradeLinkSeed,
  type AlvoradaUpgradeSeed,
} from "./alvoradaCatalogData";
import {
  CATALOG_CONTRACT_VERSION,
  CATALOG_DOCUMENT_VERSION,
} from "./contracts";
import { getNextVersion } from "./helpers";

type CatalogCtx = QueryCtx | MutationCtx;
type Operation = "create" | "update" | "skip" | "pending" | "conflict";
type Entity =
  | "category"
  | "product"
  | "productOption"
  | "pizzaConfiguration"
  | "complementGroup"
  | "complementItem"
  | "productComplementGroup"
  | "commercialUpgrade"
  | "productUpgrade"
  | "preserved";

type ReconciliationEntry = {
  entity: Entity;
  source: string;
  current: string;
  action: Operation;
  finalState: string;
  note?: string;
};

type MigrationSummary = {
  dryRun: boolean;
  source: {
    products: number;
    productOptions: number;
    complementItemsSellable: number;
    commercialUpgradesPending: number;
    sourceDocumentMentionsOptions: number;
    requestMentionsOptionsOrVariations: number;
  };
  counts: Record<Entity, Record<Operation, number>>;
  totals: {
    sourceProducts: number;
    sourceProductOptions: number;
    sourceProductsAppliedOrUpdated: number;
    sourceProductOptionsAppliedOrUpdated: number;
    pendingEntries: number;
    conflicts: number;
    preservedPreviousProducts: number;
    activeProductsOutsideSource?: number;
    finalActiveProducts?: number;
    finalProducts?: number;
    finalOptions?: number;
  };
  pending: ReconciliationEntry[];
  conflicts: ReconciliationEntry[];
  preserved: ReconciliationEntry[];
  matrix: ReconciliationEntry[];
};

const nowIso = () => new Date().toISOString();

function normalize(value: string | undefined) {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function isMutationCtx(ctx: CatalogCtx): ctx is MutationCtx {
  return "patch" in ctx.db;
}

function record(matrix: ReconciliationEntry[], entry: ReconciliationEntry) {
  matrix.push(entry);
}

function createEmptyCounts(): MigrationSummary["counts"] {
  const entities: Entity[] = [
    "category",
    "product",
    "productOption",
    "pizzaConfiguration",
    "complementGroup",
    "complementItem",
    "productComplementGroup",
    "commercialUpgrade",
    "productUpgrade",
    "preserved",
  ];
  const operations: Operation[] = [
    "create",
    "update",
    "skip",
    "pending",
    "conflict",
  ];
  return Object.fromEntries(
    entities.map((entity) => [
      entity,
      Object.fromEntries(operations.map((operation) => [operation, 0])),
    ]),
  ) as MigrationSummary["counts"];
}

function summarize(
  matrix: ReconciliationEntry[],
  finalProducts?: number,
  finalOptions?: number,
): MigrationSummary {
  const counts = createEmptyCounts();
  for (const entry of matrix) counts[entry.entity][entry.action] += 1;
  const pending = matrix.filter((entry) => entry.action === "pending");
  const conflicts = matrix.filter((entry) => entry.action === "conflict");
  const preserved = matrix.filter((entry) => entry.entity === "preserved");
  const activeProductsOutsideSource = preserved.filter(
    (entry) => entry.action === "update",
  ).length;

  return {
    dryRun: true,
    source: expectedSourceCounts,
    counts,
    totals: {
      sourceProducts: expectedSourceCounts.products,
      sourceProductOptions: expectedSourceCounts.productOptions,
      sourceProductsAppliedOrUpdated:
        counts.product.create +
        counts.product.update +
        counts.product.skip +
        counts.product.pending,
      sourceProductOptionsAppliedOrUpdated:
        counts.productOption.create +
        counts.productOption.update +
        counts.productOption.skip +
        counts.productOption.pending,
      pendingEntries: pending.length,
      conflicts: conflicts.length,
      preservedPreviousProducts: preserved.length,
      activeProductsOutsideSource,
      finalActiveProducts: alvoradaProducts.filter((product) => product.active)
        .length,
      finalProducts,
      finalOptions,
    },
    pending,
    conflicts,
    preserved,
    matrix,
  };
}

function shallowChanged<T extends Record<string, unknown>>(
  current: Record<string, unknown>,
  patch: T,
) {
  const auditKeys = new Set([
    "createdAt",
    "createdBy",
    "updatedAt",
    "updatedBy",
    "version",
  ]);
  return Object.entries(patch).some(([key, value]) => {
    if (auditKeys.has(key)) return false;
    const currentValue = current[key];
    return (
      stableStringify(currentValue ?? null) !== stableStringify(value ?? null)
    );
  });
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value && typeof value === "object") {
    const recordValue = value as Record<string, unknown>;
    return `{${Object.keys(recordValue)
      .filter((key) => recordValue[key] !== undefined)
      .sort()
      .map(
        (key) => `${JSON.stringify(key)}:${stableStringify(recordValue[key])}`,
      )
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

async function getCategoryByDocumentKey(ctx: CatalogCtx, documentKey: string) {
  return await ctx.db
    .query("categories")
    .withIndex("by_document_key", (q) => q.eq("documentKey", documentKey))
    .first();
}

async function getProductByDocumentKey(ctx: CatalogCtx, documentKey: string) {
  return await ctx.db
    .query("products")
    .withIndex("by_document_key", (q) => q.eq("documentKey", documentKey))
    .first();
}

async function getProductByDocumentalId(ctx: CatalogCtx, documentalId: string) {
  return await ctx.db
    .query("products")
    .withIndex("by_documental_id", (q) => q.eq("documentalId", documentalId))
    .first();
}

async function getOptionByDocumentKey(ctx: CatalogCtx, documentKey: string) {
  return await ctx.db
    .query("productOptions")
    .withIndex("by_document_key", (q) => q.eq("documentKey", documentKey))
    .first();
}

async function getComplementGroupByDocumentKey(
  ctx: CatalogCtx,
  documentKey: string,
) {
  return await ctx.db
    .query("complementGroups")
    .withIndex("by_document_key", (q) => q.eq("documentKey", documentKey))
    .first();
}

async function getComplementItemByDocumentKey(
  ctx: CatalogCtx,
  documentKey: string,
) {
  return await ctx.db
    .query("complementItems")
    .withIndex("by_document_key", (q) => q.eq("documentKey", documentKey))
    .first();
}

async function getUpgradeByDocumentKey(ctx: CatalogCtx, documentKey: string) {
  return await ctx.db
    .query("commercialUpgrades")
    .withIndex("by_document_key", (q) => q.eq("documentKey", documentKey))
    .first();
}

async function findLegacyCategory(ctx: CatalogCtx, seed: AlvoradaCategorySeed) {
  const bySlug = await ctx.db
    .query("categories")
    .withIndex("by_slug", (q) => q.eq("slug", seed.slug))
    .first();
  if (bySlug) return bySlug;

  const aliases: Record<string, string[]> = {
    Lanches: ["lanches", "lanchonete"],
    Pizzas: ["pizzas", "pizzaria"],
    Bebidas: ["bebidas", "sucos", "cervejas"],
    Padaria: ["padaria"],
    Porções: ["porcoes", "porcoes"],
    Caldos: ["caldos"],
    Conveniência: ["conveniencia"],
  };
  const normalizedAliases = new Set(
    (aliases[seed.name] ?? [seed.name]).map(normalize),
  );
  const all = await ctx.db.query("categories").collect();
  return (
    all.find((category) => normalizedAliases.has(normalize(category.name))) ??
    null
  );
}

async function findLegacyProduct(
  ctx: CatalogCtx,
  seed: AlvoradaProductSeed,
  categoryId: Id<"categories">,
) {
  const products = await ctx.db
    .query("products")
    .withIndex("by_category", (q) => q.eq("categoryId", categoryId))
    .collect();
  return (
    products.find(
      (product) => normalize(product.name) === normalize(seed.name),
    ) ?? null
  );
}

async function upsertCategory(
  ctx: CatalogCtx,
  seed: AlvoradaCategorySeed,
  matrix: ReconciliationEntry[],
) {
  const existing =
    (await getCategoryByDocumentKey(ctx, seed.documentKey)) ??
    (await findLegacyCategory(ctx, seed));
  const patch = {
    name: seed.name,
    slug: seed.slug,
    icon: seed.icon,
    order: seed.displayOrder,
    active: seed.active,
    documentKey: seed.documentKey,
    code: seed.code,
    description: seed.description,
    displayOrder: seed.displayOrder,
    updatedAt: nowIso(),
    updatedBy: ALVORADA_MIGRATION_ACTOR,
    version: "1",
  };

  if (!existing) {
    record(matrix, {
      entity: "category",
      source: seed.documentKey,
      current: "ausente",
      action: "create",
      finalState: seed.active ? "ativa" : "inativa",
    });
    if (isMutationCtx(ctx)) {
      return await ctx.db.insert("categories", {
        ...patch,
        createdAt: patch.updatedAt,
        createdBy: ALVORADA_MIGRATION_ACTOR,
      });
    }
    return seed.documentKey as Id<"categories">;
  }

  const changed = shallowChanged(existing, patch);
  record(matrix, {
    entity: "category",
    source: seed.documentKey,
    current: existing.documentKey
      ? "documentKey existente"
      : "legado reconciliado",
    action: changed ? "update" : "skip",
    finalState: seed.active ? "ativa" : "inativa",
  });
  if (isMutationCtx(ctx) && changed) await ctx.db.patch(existing._id, patch);
  return existing._id;
}

function productPatch(seed: AlvoradaProductSeed, categoryId: Id<"categories">) {
  return {
    categoryId,
    name: seed.name,
    description: seed.shortDescription ?? "",
    active: seed.active,
    featured: seed.featured ?? false,
    documentKey: seed.documentKey,
    documentalId: seed.documentalId,
    slug: seed.slug,
    subcategory: seed.subcategory,
    family: seed.family,
    shortDescription: seed.shortDescription,
    origin: seed.origin,
    saleUnit: seed.saleUnit,
    displayOrder: seed.displayOrder,
    basePrice: seed.basePrice,
    priceStatus: seed.priceStatus,
    migrationStatus: seed.migrationStatus,
    documentVersion: CATALOG_DOCUMENT_VERSION,
    updatedAt: nowIso(),
    updatedBy: ALVORADA_MIGRATION_ACTOR,
  };
}

async function upsertProduct(
  ctx: CatalogCtx,
  seed: AlvoradaProductSeed,
  categoryId: Id<"categories">,
  matrix: ReconciliationEntry[],
) {
  const existing =
    (await getProductByDocumentKey(ctx, seed.documentKey)) ??
    (await getProductByDocumentalId(ctx, seed.documentalId)) ??
    (await findLegacyProduct(ctx, seed, categoryId));
  const patch = productPatch(seed, categoryId);

  if (!existing) {
    record(matrix, {
      entity: "product",
      source: seed.documentKey,
      current: "ausente",
      action: seed.pendingReason ? "pending" : "create",
      finalState: seed.active ? "vendavel" : "bloqueado",
      note: seed.pendingReason,
    });
    if (isMutationCtx(ctx)) {
      return await ctx.db.insert("products", {
        ...patch,
        createdAt: patch.updatedAt,
        createdBy: ALVORADA_MIGRATION_ACTOR,
        version: "1",
      });
    }
    return seed.documentKey as Id<"products">;
  }

  const changed = shallowChanged(existing, patch);
  record(matrix, {
    entity: "product",
    source: seed.documentKey,
    current: existing.documentKey
      ? "documentKey existente"
      : "legado reconciliado",
    action: seed.pendingReason ? "pending" : changed ? "update" : "skip",
    finalState: seed.active ? "vendavel" : "bloqueado",
    note: seed.pendingReason,
  });
  if (isMutationCtx(ctx) && changed) await ctx.db.patch(existing._id, patch);
  return existing._id;
}

async function upsertOption(
  ctx: CatalogCtx,
  seed: AlvoradaOptionSeed,
  productId: Id<"products">,
  matrix: ReconciliationEntry[],
) {
  const byDocumentKey = await getOptionByDocumentKey(ctx, seed.documentKey);
  const byCode = (
    await ctx.db
      .query("productOptions")
      .withIndex("by_product_active_order", (q) => q.eq("productId", productId))
      .collect()
  ).find((option) => option.code === seed.code);
  const existing = byDocumentKey ?? byCode ?? null;
  const patch = {
    documentKey: seed.documentKey,
    productId,
    code: seed.code,
    label: seed.label,
    optionType: seed.optionType,
    price: seed.price,
    priceStatus: seed.priceStatus,
    active: seed.active,
    sellable: seed.sellable,
    required: seed.required,
    displayOrder: seed.displayOrder,
    metadata: seed.metadata,
    updatedAt: nowIso(),
    updatedBy: ALVORADA_MIGRATION_ACTOR,
    version: "1",
  };

  if (!existing) {
    record(matrix, {
      entity: "productOption",
      source: seed.documentKey,
      current: "ausente",
      action: seed.sellable ? "create" : "pending",
      finalState: seed.sellable ? "vendavel" : "bloqueada",
      note: seed.pendingReason,
    });
    if (isMutationCtx(ctx)) {
      return await ctx.db.insert("productOptions", {
        ...patch,
        createdAt: patch.updatedAt,
        createdBy: ALVORADA_MIGRATION_ACTOR,
      });
    }
    return null;
  }

  const changed = shallowChanged(existing, patch);
  record(matrix, {
    entity: "productOption",
    source: seed.documentKey,
    current: existing.documentKey
      ? "documentKey existente"
      : "codigo legado reconciliado",
    action: seed.sellable ? (changed ? "update" : "skip") : "pending",
    finalState: seed.sellable ? "vendavel" : "bloqueada",
    note: seed.pendingReason,
  });
  if (isMutationCtx(ctx) && changed) await ctx.db.patch(existing._id, patch);
  return existing._id;
}

async function upsertPizzaConfiguration(
  ctx: CatalogCtx,
  seed: AlvoradaPizzaConfigurationSeed,
  productId: Id<"products">,
  matrix: ReconciliationEntry[],
) {
  const existing = await ctx.db
    .query("pizzaConfigurations")
    .withIndex("by_product", (q) => q.eq("productId", productId))
    .first();
  const patch = {
    productId,
    pizzaKind: seed.pizzaKind,
    allowedSizes: seed.allowedSizes,
    maxFlavorsBySize: seed.maxFlavorsBySize,
    secondFlavorAllowed: seed.secondFlavorAllowed,
    pricingPolicy: seed.pricingPolicy,
    active: seed.active,
    updatedAt: nowIso(),
    updatedBy: ALVORADA_MIGRATION_ACTOR,
    version: "1",
  };
  const source = `PIZZA-CONFIG:${seed.productDocumentalId}`;

  if (!existing) {
    record(matrix, {
      entity: "pizzaConfiguration",
      source,
      current: "ausente",
      action: "create",
      finalState: "media_arredondada_050",
    });
    if (isMutationCtx(ctx)) {
      return await ctx.db.insert("pizzaConfigurations", {
        ...patch,
        createdAt: patch.updatedAt,
        createdBy: ALVORADA_MIGRATION_ACTOR,
      });
    }
    return null;
  }

  const changed = shallowChanged(existing, patch);
  record(matrix, {
    entity: "pizzaConfiguration",
    source,
    current: "existente",
    action: changed ? "update" : "skip",
    finalState: "media_arredondada_050",
  });
  if (isMutationCtx(ctx) && changed) await ctx.db.patch(existing._id, patch);
  return existing._id;
}

async function upsertComplementGroup(
  ctx: CatalogCtx,
  seed: AlvoradaComplementGroupSeed,
  matrix: ReconciliationEntry[],
) {
  const isRemoval = seed.documentKey.includes(":REMOVAL-");
  const existing = await getComplementGroupByDocumentKey(ctx, seed.documentKey);
  const patch = {
    documentKey: seed.documentKey,
    name: seed.name,
    description: seed.description,
    minSelections: seed.minSelections,
    maxSelections: seed.maxSelections,
    required: seed.required,
    active: seed.active,
    displayOrder: seed.displayOrder,
    updatedAt: nowIso(),
    updatedBy: ALVORADA_MIGRATION_ACTOR,
    version: "1",
  };
  if (!existing) {
    record(matrix, {
      entity: "complementGroup",
      source: seed.documentKey,
      current: "ausente",
      action: "create",
      finalState: isRemoval
        ? "grupo de retiradas ativo"
        : "estrutura criada sem vinculos operacionais amplos",
      note: isRemoval
        ? "Retiradas sem reducao de preco por padrao."
        : "Aplicacao a todos os artesanais permanece pendente de confirmacao.",
    });
    if (isMutationCtx(ctx)) {
      return await ctx.db.insert("complementGroups", {
        ...patch,
        createdAt: patch.updatedAt,
        createdBy: ALVORADA_MIGRATION_ACTOR,
      });
    }
    return seed.documentKey as Id<"complementGroups">;
  }
  const changed = shallowChanged(existing, patch);
  record(matrix, {
    entity: "complementGroup",
    source: seed.documentKey,
    current: "existente",
    action: changed ? "update" : "skip",
    finalState: isRemoval
      ? "grupo de retiradas ativo"
      : "estrutura criada sem vinculos operacionais amplos",
    note: isRemoval
      ? "Retiradas sem reducao de preco por padrao."
      : "Aplicacao a todos os artesanais permanece pendente de confirmacao.",
  });
  if (isMutationCtx(ctx) && changed) await ctx.db.patch(existing._id, patch);
  return existing._id;
}

async function upsertComplementItem(
  ctx: CatalogCtx,
  seed: AlvoradaComplementItemSeed,
  groupId: Id<"complementGroups">,
  matrix: ReconciliationEntry[],
) {
  const isRemoval = seed.metadata?.interactionType === "removal";
  const existing = await getComplementItemByDocumentKey(ctx, seed.documentKey);
  const patch = {
    documentKey: seed.documentKey,
    groupId,
    name: seed.name,
    price: seed.price,
    priceStatus: seed.priceStatus,
    active: seed.active,
    sellable: seed.sellable,
    displayOrder: seed.displayOrder,
    metadata: seed.metadata,
    updatedAt: nowIso(),
    updatedBy: ALVORADA_MIGRATION_ACTOR,
    version: "1",
  };
  if (!existing) {
    record(matrix, {
      entity: "complementItem",
      source: seed.documentKey,
      current: "ausente",
      action: "create",
      finalState: isRemoval
        ? "retirada ativa; ajuste padrao R$ 0,00"
        : "preco confirmado; sem vinculo amplo aplicado",
    });
    if (isMutationCtx(ctx)) {
      return await ctx.db.insert("complementItems", {
        ...patch,
        createdAt: patch.updatedAt,
        createdBy: ALVORADA_MIGRATION_ACTOR,
      });
    }
    return null;
  }
  const changed = shallowChanged(existing, patch);
  record(matrix, {
    entity: "complementItem",
    source: seed.documentKey,
    current: "existente",
    action: changed ? "update" : "skip",
    finalState: isRemoval
      ? "retirada ativa; ajuste padrao R$ 0,00"
      : "preco confirmado; sem vinculo amplo aplicado",
  });
  if (isMutationCtx(ctx) && changed) await ctx.db.patch(existing._id, patch);
  return existing._id;
}

async function upsertProductComplementGroup(
  ctx: CatalogCtx,
  seed: AlvoradaProductComplementGroupSeed,
  productId: Id<"products">,
  groupId: Id<"complementGroups">,
  matrix: ReconciliationEntry[],
) {
  const existing = (
    await ctx.db
      .query("productComplementGroups")
      .withIndex("by_product", (q) => q.eq("productId", productId))
      .collect()
  ).find((link) => link.groupId === groupId);
  const patch = {
    productId,
    groupId,
    active: seed.active,
    displayOrder: seed.displayOrder,
    rules: seed.rules,
    updatedAt: nowIso(),
    updatedBy: ALVORADA_MIGRATION_ACTOR,
    version: "1",
  };
  const source = `${seed.productDocumentalId}->${seed.groupDocumentKey}`;
  if (!existing) {
    record(matrix, {
      entity: "productComplementGroup",
      source,
      current: "ausente",
      action: "create",
      finalState: "retiradas ativas; ajuste gerencial permitido",
    });
    if (isMutationCtx(ctx)) {
      return await ctx.db.insert("productComplementGroups", {
        ...patch,
        createdAt: patch.updatedAt,
        createdBy: ALVORADA_MIGRATION_ACTOR,
      });
    }
    return null;
  }
  const changed = shallowChanged(existing, patch);
  record(matrix, {
    entity: "productComplementGroup",
    source,
    current: "existente",
    action: changed ? "update" : "skip",
    finalState: "retiradas ativas; ajuste gerencial permitido",
  });
  if (isMutationCtx(ctx) && changed) await ctx.db.patch(existing._id, patch);
  return existing._id;
}

async function upsertUpgrade(
  ctx: CatalogCtx,
  seed: AlvoradaUpgradeSeed,
  matrix: ReconciliationEntry[],
) {
  const existing = await getUpgradeByDocumentKey(ctx, seed.documentKey);
  const patch = {
    documentKey: seed.documentKey,
    name: seed.name,
    description: seed.description,
    price: seed.price,
    priceStatus: seed.priceStatus,
    operationalStatus: seed.operationalStatus,
    active: seed.active,
    displayOrder: seed.displayOrder,
    updatedAt: nowIso(),
    updatedBy: ALVORADA_MIGRATION_ACTOR,
    version: "1",
  };
  if (!existing) {
    const pending =
      seed.operationalStatus !== "ativo" || seed.priceStatus !== "confirmado";
    record(matrix, {
      entity: "commercialUpgrade",
      source: seed.documentKey,
      current: "ausente",
      action: pending ? "pending" : "create",
      finalState: pending ? "pendente_modelagem; inativo" : "ativo; R$ 10,00",
      note: pending
        ? "Upgrade nao fica vendavel ate decisao operacional."
        : "Adicional aprovado no segundo bloco comercial.",
    });
    if (isMutationCtx(ctx)) {
      return await ctx.db.insert("commercialUpgrades", {
        ...patch,
        createdAt: patch.updatedAt,
        createdBy: ALVORADA_MIGRATION_ACTOR,
      });
    }
    return seed.documentKey as Id<"commercialUpgrades">;
  }
  const changed = shallowChanged(existing, patch);
  const pending =
    seed.operationalStatus !== "ativo" || seed.priceStatus !== "confirmado";
  record(matrix, {
    entity: "commercialUpgrade",
    source: seed.documentKey,
    current: "existente",
    action: pending ? "pending" : changed ? "update" : "skip",
    finalState: pending ? "pendente_modelagem; inativo" : "ativo; R$ 10,00",
    note: pending
      ? "Upgrade nao fica vendavel ate decisao operacional."
      : "Adicional aprovado no segundo bloco comercial.",
  });
  if (isMutationCtx(ctx) && changed) await ctx.db.patch(existing._id, patch);
  return existing._id;
}

async function upsertUpgradeLink(
  ctx: CatalogCtx,
  seed: AlvoradaUpgradeLinkSeed,
  productId: Id<"products">,
  upgradeId: Id<"commercialUpgrades">,
  matrix: ReconciliationEntry[],
) {
  const existing = (
    await ctx.db
      .query("productUpgrades")
      .withIndex("by_product", (q) => q.eq("productId", productId))
      .collect()
  ).find((link) => link.upgradeId === upgradeId);
  const patch = {
    productId,
    upgradeId,
    active: seed.active,
    displayOrder: seed.displayOrder,
    rules: seed.rules,
    updatedAt: nowIso(),
    updatedBy: ALVORADA_MIGRATION_ACTOR,
    version: "1",
  };
  const source = `${seed.productDocumentalId}->${seed.upgradeDocumentKey}`;
  if (!existing) {
    record(matrix, {
      entity: "productUpgrade",
      source,
      current: "ausente",
      action: seed.active ? "create" : "pending",
      finalState: seed.active
        ? "vinculo ativo; acrescimo R$ 10,00"
        : "vinculo inativo; pendente_modelagem",
    });
    if (isMutationCtx(ctx)) {
      return await ctx.db.insert("productUpgrades", {
        ...patch,
        createdAt: patch.updatedAt,
        createdBy: ALVORADA_MIGRATION_ACTOR,
      });
    }
    return null;
  }
  const changed = shallowChanged(existing, patch);
  record(matrix, {
    entity: "productUpgrade",
    source,
    current: "existente",
    action: seed.active ? (changed ? "update" : "skip") : "pending",
    finalState: seed.active
      ? "vinculo ativo; acrescimo R$ 10,00"
      : "vinculo inativo; pendente_modelagem",
  });
  if (isMutationCtx(ctx) && changed) await ctx.db.patch(existing._id, patch);
  return existing._id;
}

async function reconcileProductsOutsideSource(
  ctx: CatalogCtx,
  matrix: ReconciliationEntry[],
) {
  const sourceKeys = new Set(
    alvoradaProducts.map((product) => product.documentKey),
  );
  const products = await ctx.db.query("products").collect();
  for (const product of products) {
    if (product.documentKey && sourceKeys.has(product.documentKey)) continue;
    const requiresDeactivation = product.active;
    record(matrix, {
      entity: "preserved",
      source: product.documentKey ?? product.name,
      current: "produto anterior fora da fonte atual",
      action: requiresDeactivation ? "update" : "skip",
      finalState: "inativo; preservado somente no historico",
      note: "Produto sem evidencia nas paginas 03 a 07 do cardapio fisico.",
    });
    if (isMutationCtx(ctx) && requiresDeactivation) {
      await ctx.db.patch(product._id, {
        active: false,
        updatedAt: nowIso(),
        updatedBy: ALVORADA_MIGRATION_ACTOR,
        version: getNextVersion(product.version),
      });
    }
  }
}

async function runMigration(ctx: CatalogCtx) {
  const matrix: ReconciliationEntry[] = [];
  const categoryIds = new Map<string, Id<"categories">>();
  const productIds = new Map<string, Id<"products">>();
  const complementGroupIds = new Map<string, Id<"complementGroups">>();
  const upgradeIds = new Map<string, Id<"commercialUpgrades">>();

  for (const category of alvoradaCategories) {
    const id = await upsertCategory(ctx, category, matrix);
    if (id) categoryIds.set(category.code, id);
  }

  for (const product of alvoradaProducts) {
    const categoryId = categoryIds.get(product.categoryCode);
    if (!categoryId) {
      record(matrix, {
        entity: "product",
        source: product.documentKey,
        current: "categoria ausente",
        action: "conflict",
        finalState: "bloqueado",
      });
      continue;
    }
    const id = await upsertProduct(ctx, product, categoryId, matrix);
    if (id) productIds.set(product.documentalId, id);
  }

  for (const option of alvoradaProductOptions) {
    const productId = productIds.get(option.productDocumentalId);
    if (!productId) {
      record(matrix, {
        entity: "productOption",
        source: option.documentKey,
        current: "produto ausente",
        action: "conflict",
        finalState: "bloqueada",
      });
      continue;
    }
    await upsertOption(ctx, option, productId, matrix);
  }

  for (const config of alvoradaPizzaConfigurations) {
    const productId = productIds.get(config.productDocumentalId);
    if (!productId) continue;
    await upsertPizzaConfiguration(ctx, config, productId, matrix);
  }

  for (const group of alvoradaComplementGroups) {
    const id = await upsertComplementGroup(ctx, group, matrix);
    if (id) complementGroupIds.set(group.documentKey, id);
  }

  for (const item of alvoradaComplementItems) {
    const groupId = complementGroupIds.get(item.groupDocumentKey);
    if (!groupId) {
      record(matrix, {
        entity: "complementItem",
        source: item.documentKey,
        current: "grupo ausente",
        action: "conflict",
        finalState: "bloqueado",
      });
      continue;
    }
    await upsertComplementItem(ctx, item, groupId, matrix);
  }

  for (const link of alvoradaProductComplementGroupLinks) {
    const productId = productIds.get(link.productDocumentalId);
    const groupId = complementGroupIds.get(link.groupDocumentKey);
    if (!productId || !groupId) {
      record(matrix, {
        entity: "productComplementGroup",
        source: `${link.productDocumentalId}->${link.groupDocumentKey}`,
        current: "produto ou grupo ausente",
        action: "conflict",
        finalState: "bloqueado",
      });
      continue;
    }
    await upsertProductComplementGroup(ctx, link, productId, groupId, matrix);
  }

  for (const upgrade of alvoradaCommercialUpgrades) {
    const id = await upsertUpgrade(ctx, upgrade, matrix);
    if (id) upgradeIds.set(upgrade.documentKey, id);
  }

  for (const link of alvoradaUpgradeLinks) {
    const productId = productIds.get(link.productDocumentalId);
    const upgradeId = upgradeIds.get(link.upgradeDocumentKey);
    if (!productId || !upgradeId) {
      record(matrix, {
        entity: "productUpgrade",
        source: `${link.productDocumentalId}->${link.upgradeDocumentKey}`,
        current: "produto ou upgrade ausente",
        action: "conflict",
        finalState: "bloqueado",
      });
      continue;
    }
    await upsertUpgradeLink(ctx, link, productId, upgradeId, matrix);
  }

  await reconcileProductsOutsideSource(ctx, matrix);
  const finalProducts = (await ctx.db.query("products").collect()).length;
  const finalOptions = (await ctx.db.query("productOptions").collect()).length;
  return summarize(matrix, finalProducts, finalOptions);
}

async function inspectProductsOutsideSource(ctx: CatalogCtx) {
  const sourceKeys = new Set(
    alvoradaProducts.map((product) => product.documentKey),
  );
  const products = (await ctx.db.query("products").collect()).filter(
    (product) => !product.documentKey || !sourceKeys.has(product.documentKey),
  );
  const orderItems = await ctx.db.query("itensPedido").collect();

  return await Promise.all(
    products.map(async (product) => {
      const [
        options,
        complementGroups,
        upgrades,
        images,
        availability,
        pizzaConfigurations,
      ] = await Promise.all([
        ctx.db
          .query("productOptions")
          .withIndex("by_product_active_order", (q) =>
            q.eq("productId", product._id),
          )
          .collect(),
        ctx.db
          .query("productComplementGroups")
          .withIndex("by_product", (q) => q.eq("productId", product._id))
          .collect(),
        ctx.db
          .query("productUpgrades")
          .withIndex("by_product", (q) => q.eq("productId", product._id))
          .collect(),
        ctx.db
          .query("productImages")
          .withIndex("by_product", (q) => q.eq("productId", product._id))
          .collect(),
        ctx.db
          .query("productUnitAvailability")
          .withIndex("by_product_active", (q) => q.eq("productId", product._id))
          .collect(),
        ctx.db
          .query("pizzaConfigurations")
          .withIndex("by_product", (q) => q.eq("productId", product._id))
          .collect(),
      ]);
      const orderReferences = orderItems.filter(
        (item) => item.produtoId === product._id,
      );

      return {
        product,
        dependencies: {
          options,
          complementGroups,
          upgrades,
          images,
          availability,
          pizzaConfigurations,
        },
        orderReferences,
      };
    }),
  );
}

function summarizeCleanupAudit(
  entries: Awaited<ReturnType<typeof inspectProductsOutsideSource>>,
) {
  return {
    sourceProducts: alvoradaProducts.length,
    outsideSource: entries.length,
    purgeable: entries.filter((entry) => entry.orderReferences.length === 0)
      .length,
    blockedByOrders: entries.filter((entry) => entry.orderReferences.length > 0)
      .length,
    products: entries.map((entry) => ({
      productId: entry.product._id,
      documentKey: entry.product.documentKey,
      name: entry.product.name,
      active: entry.product.active,
      orderReferences: entry.orderReferences.length,
      dependencies: {
        productOptions: entry.dependencies.options.length,
        productComplementGroups: entry.dependencies.complementGroups.length,
        productUpgrades: entry.dependencies.upgrades.length,
        productImages: entry.dependencies.images.length,
        productUnitAvailability: entry.dependencies.availability.length,
        pizzaConfigurations: entry.dependencies.pizzaConfigurations.length,
      },
      action:
        entry.orderReferences.length > 0
          ? "preserve_inactive"
          : "purge_atomically",
    })),
  };
}

type OutsideSourceProductEntry = Awaited<
  ReturnType<typeof inspectProductsOutsideSource>
>[number];

async function deleteOutsideSourceProduct(
  ctx: MutationCtx,
  entry: OutsideSourceProductEntry,
) {
  const deletedDependencies = {
    productOptions: 0,
    productComplementGroups: 0,
    productUpgrades: 0,
    productImages: 0,
    productUnitAvailability: 0,
    pizzaConfigurations: 0,
  };

  for (const option of entry.dependencies.options) {
    await ctx.db.delete(option._id);
    deletedDependencies.productOptions += 1;
  }
  for (const link of entry.dependencies.complementGroups) {
    await ctx.db.delete(link._id);
    deletedDependencies.productComplementGroups += 1;
  }
  for (const link of entry.dependencies.upgrades) {
    await ctx.db.delete(link._id);
    deletedDependencies.productUpgrades += 1;
  }
  for (const image of entry.dependencies.images) {
    await ctx.db.delete(image._id);
    deletedDependencies.productImages += 1;
  }
  for (const availability of entry.dependencies.availability) {
    await ctx.db.delete(availability._id);
    deletedDependencies.productUnitAvailability += 1;
  }
  for (const configuration of entry.dependencies.pizzaConfigurations) {
    await ctx.db.delete(configuration._id);
    deletedDependencies.pizzaConfigurations += 1;
  }
  await ctx.db.delete(entry.product._id);
  return deletedDependencies;
}

async function inspectDemonstrativeOrderCleanup(ctx: CatalogCtx) {
  const outsideSourceEntries = await inspectProductsOutsideSource(ctx);
  const entriesWithOrders = outsideSourceEntries.filter(
    (entry) => entry.orderReferences.length > 0,
  );
  const transfers = await ctx.db.query("transferenciasTrabalho").collect();
  const orders = [];

  for (const entry of entriesWithOrders) {
    const orderIds = [
      ...new Set(entry.orderReferences.map((item) => item.pedidoId)),
    ];
    for (const orderId of orderIds) {
      const order = await ctx.db.get(orderId);
      const [items, events, sales, conversations, sessions, directSnapshots] =
        await Promise.all([
          ctx.db
            .query("itensPedido")
            .withIndex("by_pedido", (q) => q.eq("pedidoId", orderId))
            .collect(),
          ctx.db
            .query("eventosPedido")
            .withIndex("by_pedido", (q) => q.eq("pedidoId", orderId))
            .collect(),
          ctx.db
            .query("vendas")
            .withIndex("by_pedido", (q) => q.eq("pedidoId", orderId))
            .collect(),
          ctx.db
            .query("conversasWhatsApp")
            .withIndex("by_pedido", (q) => q.eq("pedidoId", orderId))
            .collect(),
          ctx.db
            .query("sessoesCatalogo")
            .withIndex("by_pedido", (q) => q.eq("pedidoId", orderId))
            .collect(),
          ctx.db
            .query("catalogConversionSnapshots")
            .withIndex("by_pedido", (q) => q.eq("pedidoId", orderId))
            .collect(),
        ]);
      const sessionSnapshots = (
        await Promise.all(
          sessions.map((session) =>
            ctx.db
              .query("catalogConversionSnapshots")
              .withIndex("by_sessao", (q) =>
                q.eq("sessaoCatalogoId", session._id),
              )
              .collect(),
          ),
        )
      ).flat();
      const snapshots = [
        ...new Map(
          [...directSnapshots, ...sessionSnapshots].map((snapshot) => [
            snapshot._id,
            snapshot,
          ]),
        ).values(),
      ];
      const orderTransfers = transfers.filter(
        (transfer) => transfer.origemId === String(orderId),
      );
      const blockers: string[] = [];
      if (!order) blockers.push("pedido_ausente");
      if (items.length === 0) blockers.push("pedido_sem_itens");
      if (items.some((item) => item.produtoId !== entry.product._id)) {
        blockers.push("pedido_contem_produto_nao_demonstrativo");
      }
      if (sales.length > 0) blockers.push("pedido_possui_venda");
      if (conversations.length > 0) {
        blockers.push("pedido_vinculado_a_conversa_whatsapp");
      }
      if (orderTransfers.length > 0) {
        blockers.push("pedido_vinculado_a_transferencia_de_trabalho");
      }
      if (order) {
        const itemsTotal = items.reduce(
          (total, item) => total + item.subtotal,
          0,
        );
        if (Math.abs(order.totalBruto - itemsTotal) > 0.001) {
          blockers.push("total_do_pedido_diverge_dos_itens");
        }
      }

      orders.push({
        product: entry.product,
        order,
        items,
        events,
        sales,
        conversations,
        sessions,
        snapshots,
        transfers: orderTransfers,
        blockers,
      });
    }
  }

  return { entriesWithOrders, orders };
}

function summarizeDemonstrativeOrderCleanup(
  audit: Awaited<ReturnType<typeof inspectDemonstrativeOrderCleanup>>,
) {
  return {
    legacyProducts: audit.entriesWithOrders.length,
    orders: audit.orders.length,
    purgeableOrders: audit.orders.filter((order) => order.blockers.length === 0)
      .length,
    blockedOrders: audit.orders.filter((order) => order.blockers.length > 0)
      .length,
    totals: {
      items: audit.orders.reduce(
        (total, order) => total + order.items.length,
        0,
      ),
      events: audit.orders.reduce(
        (total, order) => total + order.events.length,
        0,
      ),
      sales: audit.orders.reduce(
        (total, order) => total + order.sales.length,
        0,
      ),
      conversations: audit.orders.reduce(
        (total, order) => total + order.conversations.length,
        0,
      ),
      sessions: audit.orders.reduce(
        (total, order) => total + order.sessions.length,
        0,
      ),
      snapshots: audit.orders.reduce(
        (total, order) => total + order.snapshots.length,
        0,
      ),
      transfers: audit.orders.reduce(
        (total, order) => total + order.transfers.length,
        0,
      ),
    },
    details: audit.orders.map((entry) => ({
      orderId: entry.order?._id,
      orderNumber: entry.order?.numero,
      status: entry.order?.status,
      productId: entry.product._id,
      productName: entry.product.name,
      items: entry.items.length,
      events: entry.events.length,
      blockers: entry.blockers,
      action:
        entry.blockers.length === 0
          ? "purge_test_chain"
          : "preserve_for_review",
    })),
  };
}

export const dryRun = query({
  args: {},
  handler: async (ctx) => {
    return await runMigration(ctx);
  },
});

export const applyToDev = mutation({
  args: {
    target: v.literal("DEV"),
    confirm: v.literal("APPLY_CATALOG_INSTANCE_ALVORADA_001_TO_DEV"),
  },
  handler: async (ctx) => {
    const result = await runMigration(ctx);
    return { ...result, dryRun: false };
  },
});

export const cleanupAudit = query({
  args: {},
  handler: async (ctx) => {
    return summarizeCleanupAudit(await inspectProductsOutsideSource(ctx));
  },
});

export const demonstrativeOrderCleanupAudit = query({
  args: {},
  handler: async (ctx) => {
    return summarizeDemonstrativeOrderCleanup(
      await inspectDemonstrativeOrderCleanup(ctx),
    );
  },
});

export const purgeDemonstrativeOrdersAndLegacyProducts = mutation({
  args: {
    target: v.literal("DEV"),
    confirm: v.literal("PURGE_CONFIRMED_TEST_ORDERS_AND_LEGACY_PRODUCTS"),
  },
  handler: async (ctx) => {
    const audit = await inspectDemonstrativeOrderCleanup(ctx);
    const blocked = audit.orders.filter((entry) => entry.blockers.length > 0);
    if (blocked.length > 0) {
      throw new ConvexError({
        code: "demonstrative_order_cleanup_blocked",
        orders: blocked.map((entry) => ({
          orderId: entry.order?._id,
          orderNumber: entry.order?.numero,
          blockers: entry.blockers,
        })),
      });
    }

    const deleted = {
      orders: [] as Array<Id<"pedidos">>,
      items: 0,
      events: 0,
      sessions: 0,
      snapshots: 0,
      products: [] as Array<Id<"products">>,
    };
    for (const entry of audit.orders) {
      for (const snapshot of entry.snapshots) {
        await ctx.db.delete(snapshot._id);
        deleted.snapshots += 1;
      }
      for (const session of entry.sessions) {
        await ctx.db.delete(session._id);
        deleted.sessions += 1;
      }
      for (const event of entry.events) {
        await ctx.db.delete(event._id);
        deleted.events += 1;
      }
      for (const item of entry.items) {
        await ctx.db.delete(item._id);
        deleted.items += 1;
      }
      if (entry.order) {
        await ctx.db.delete(entry.order._id);
        deleted.orders.push(entry.order._id);
      }
    }

    const targetProductIds = new Set(
      audit.entriesWithOrders.map((entry) => entry.product._id),
    );
    const remainingProducts = await inspectProductsOutsideSource(ctx);
    for (const entry of remainingProducts) {
      if (
        targetProductIds.has(entry.product._id) &&
        entry.orderReferences.length === 0
      ) {
        await deleteOutsideSourceProduct(ctx, entry);
        deleted.products.push(entry.product._id);
      }
    }

    const after = await inspectDemonstrativeOrderCleanup(ctx);
    return {
      before: summarizeDemonstrativeOrderCleanup(audit),
      deleted,
      after: summarizeDemonstrativeOrderCleanup(after),
      remainingCatalogCleanup: summarizeCleanupAudit(
        await inspectProductsOutsideSource(ctx),
      ),
    };
  },
});

export const purgeProductsOutsideSource = mutation({
  args: {
    target: v.literal("DEV"),
    confirm: v.literal("PURGE_PRODUCTS_OUTSIDE_CATALOG_SOURCE"),
  },
  handler: async (ctx) => {
    const entries = await inspectProductsOutsideSource(ctx);
    const deletedProducts: Array<Id<"products">> = [];
    const blockedProducts: Array<Id<"products">> = [];
    const deletedDependencies = {
      productOptions: 0,
      productComplementGroups: 0,
      productUpgrades: 0,
      productImages: 0,
      productUnitAvailability: 0,
      pizzaConfigurations: 0,
    };

    for (const entry of entries) {
      if (entry.orderReferences.length > 0) {
        blockedProducts.push(entry.product._id);
        if (entry.product.active) {
          await ctx.db.patch(entry.product._id, {
            active: false,
            updatedAt: nowIso(),
            updatedBy: ALVORADA_MIGRATION_ACTOR,
            version: getNextVersion(entry.product.version),
          });
        }
        continue;
      }

      const removed = await deleteOutsideSourceProduct(ctx, entry);
      deletedDependencies.productOptions += removed.productOptions;
      deletedDependencies.productComplementGroups +=
        removed.productComplementGroups;
      deletedDependencies.productUpgrades += removed.productUpgrades;
      deletedDependencies.productImages += removed.productImages;
      deletedDependencies.productUnitAvailability +=
        removed.productUnitAvailability;
      deletedDependencies.pizzaConfigurations += removed.pizzaConfigurations;
      deletedProducts.push(entry.product._id);
    }

    const remaining = await inspectProductsOutsideSource(ctx);
    return {
      deletedProducts,
      blockedProducts,
      deletedDependencies,
      remaining: summarizeCleanupAudit(remaining),
    };
  },
});

export const postMigrationSummary = query({
  args: {},
  handler: async (ctx) => {
    const products = await ctx.db.query("products").collect();
    const options = await ctx.db.query("productOptions").collect();
    const categories = await ctx.db.query("categories").collect();
    const complementGroups = await ctx.db.query("complementGroups").collect();
    const complementItems = await ctx.db.query("complementItems").collect();
    const productComplementGroups = await ctx.db
      .query("productComplementGroups")
      .collect();
    const upgrades = await ctx.db.query("commercialUpgrades").collect();
    const productUpgrades = await ctx.db.query("productUpgrades").collect();
    const sourceProductKeys = new Set(
      alvoradaProducts.map((product) => product.documentKey),
    );
    const sourceOptionKeys = new Set(
      alvoradaProductOptions.map((option) => option.documentKey),
    );
    return {
      catalogInstance: CATALOG_DOCUMENT_VERSION,
      contractVersion: CATALOG_CONTRACT_VERSION,
      source: expectedSourceCounts,
      database: {
        categories: categories.length,
        products: products.length,
        activeProducts: products.filter((product) => product.active).length,
        activeProductsOutsideSource: products.filter(
          (product) =>
            product.active &&
            (!product.documentKey ||
              !sourceProductKeys.has(product.documentKey)),
        ).length,
        productOptions: options.length,
        sourceProducts: products.filter((product) =>
          product.documentKey
            ? sourceProductKeys.has(product.documentKey)
            : false,
        ).length,
        sourceProductOptions: options.filter((option) =>
          sourceOptionKeys.has(option.documentKey),
        ).length,
        complementGroups: complementGroups.length,
        complementItems: complementItems.length,
        productComplementGroups: productComplementGroups.length,
        activeCommercialUpgrades: upgrades.filter((upgrade) => upgrade.active)
          .length,
        activeProductUpgrades: productUpgrades.filter((link) => link.active)
          .length,
        pendingProducts: products.filter(
          (product) => product.migrationStatus === "aplicado_com_pendencias",
        ).length,
        pendingOptions: options.filter(
          (option) =>
            option.priceStatus === "pendente" ||
            option.priceStatus === "aguardando_confirmacao",
        ).length,
      },
    };
  },
});

export const validateSourceData = query({
  args: {},
  handler: async () => {
    const pendingOptions = alvoradaProductOptions.filter(
      (option) => !option.sellable,
    );
    if (
      alvoradaProducts.length !== expectedSourceCounts.products ||
      alvoradaProductOptions.length !== expectedSourceCounts.productOptions
    ) {
      throw new ConvexError("contagem_fonte_invalida");
    }
    return {
      products: alvoradaProducts.length,
      productOptions: alvoradaProductOptions.length,
      pendingOptions: pendingOptions.map((option) => ({
        documentKey: option.documentKey,
        label: option.label,
        price: option.price,
        priceStatus: option.priceStatus,
        sellable: option.sellable,
      })),
      countDivergence: {
        sourceDocumentMentionsOptions:
          expectedSourceCounts.sourceDocumentMentionsOptions,
        requestMentionsOptionsOrVariations:
          expectedSourceCounts.requestMentionsOptionsOrVariations,
        treatment:
          "A migracao usa as 94 opcoes documentadas e trata a diferenca como itens adicionais/pendencias, sem inventar opcoes.",
      },
    };
  },
});
