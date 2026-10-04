import { ConvexError, v } from "convex/values";
import { internalMutation, query } from "../_generated/server";
import type { DatabaseReader } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import {
  CATALOG_DOCUMENT_VERSION,
  catalogMigrationStatusValidator,
  priceStatusValidator,
  productOriginValidator,
} from "./contracts";
import {
  assertCategoryExists,
  assertUniqueDocumentKey,
  findByDocumentKey,
} from "./dbHelpers";
import {
  assertDocumentKeyUpdateIsImmutable,
  assertProductPriceInvariants,
  compareCatalogOrder,
  determineProductSellability,
  getNextVersion,
  getSellableOptions,
} from "./helpers";

export const listByCategory = query({
  args: { categoryId: v.id("categories") },
  handler: async (ctx, args) => {
    const products = await ctx.db
      .query("products")
      .withIndex("by_category", (q) => q.eq("categoryId", args.categoryId))
      .filter((q) => q.eq(q.field("active"), true))
      .collect();
    const mapped = await Promise.all(
      products
        .sort(compareCatalogOrder)
        .map((product) => buildPublicProduct(ctx, product)),
    );
    return mapped.filter((product) => product !== null);
  },
});

export const search = query({
  args: { term: v.string() },
  handler: async (ctx, args) => {
    if (!args.term.trim()) return [];
    const all = await ctx.db
      .query("products")
      .filter((q) => q.eq(q.field("active"), true))
      .collect();
    const lower = args.term.toLowerCase();
    const filtered = all.filter(
      (p) =>
        p.name.toLowerCase().includes(lower) ||
        (p.description ?? "").toLowerCase().includes(lower),
    );
    const mapped = await Promise.all(
      filtered
        .sort(compareCatalogOrder)
        .map((product) => buildPublicProduct(ctx, product)),
    );
    return mapped.filter((product) => product !== null);
  },
});

async function listActiveOptions(
  ctx: { db: DatabaseReader },
  productId: Id<"products">,
) {
  const options = await ctx.db
    .query("productOptions")
    .withIndex("by_product_active_order", (q) =>
      q.eq("productId", productId).eq("active", true),
    )
    .collect();
  return options.sort(compareCatalogOrder);
}

async function buildPublicProduct(
  ctx: { db: DatabaseReader },
  product: Doc<"products"> | null,
) {
  if (!product) return null;
  const category = await ctx.db.get(product.categoryId);
  if (!category || !category.active || !product.active) return null;
  const options = await listActiveOptions(ctx, product._id);
  const sellability = determineProductSellability({
    product,
    category,
    options,
  });
  const sellableOptions = getSellableOptions(options);
  const source = product.documentKey ? "structured" : "legacy";

  return {
    _id: product._id,
    _creationTime: product._creationTime,
    documentKey: product.documentKey,
    documentalId: product.documentalId,
    categoryId: product.categoryId,
    name: product.name,
    slug: product.slug,
    description: product.shortDescription ?? product.description,
    shortDescription: product.shortDescription,
    origin: product.origin,
    active: product.active,
    featured: product.featured,
    displayOrder: product.displayOrder ?? Number.MAX_SAFE_INTEGER,
    basePrice: product.basePrice,
    price: product.price,
    priceStatus: product.priceStatus,
    imageUrl: product.imageUrl,
    hasSizes: product.hasSizes,
    hasOptions: options.length > 0 || Boolean(product.hasSizes),
    options: sellableOptions,
    legacySizes: source === "legacy" ? product.sizes : undefined,
    sellable: sellability.sellable,
    sellabilityReason: sellability.reason,
    priceFrom: sellability.priceFrom,
    source,
  };
}

export const listPublicByCategoryMaster = query({
  args: { categoryId: v.id("categories") },
  handler: async (ctx, args) => {
    const products = await ctx.db
      .query("products")
      .withIndex("by_category_active_order", (q) =>
        q.eq("categoryId", args.categoryId).eq("active", true),
      )
      .collect();
    const mapped = await Promise.all(
      products
        .sort(compareCatalogOrder)
        .map((product) => buildPublicProduct(ctx, product)),
    );
    return mapped.filter((product) => product !== null);
  },
});

export const getPublicByDocumentKey = query({
  args: { documentKey: v.string() },
  handler: async (ctx, args) => {
    const product = await ctx.db
      .query("products")
      .withIndex("by_document_key", (q) =>
        q.eq("documentKey", args.documentKey),
      )
      .first();
    return await buildPublicProduct(ctx, product);
  },
});

export const getById = query({
  args: { productId: v.id("products") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.productId);
  },
});

export const listInternal = query({
  args: {},
  handler: async (ctx) => {
    const products = await ctx.db.query("products").collect();
    return products.sort(compareCatalogOrder);
  },
});

export const existsByDocumentKey = query({
  args: { documentKey: v.string() },
  handler: async (ctx, args) => {
    return Boolean(await findByDocumentKey(ctx, "products", args.documentKey));
  },
});

export const listWithActiveOptions = query({
  args: {},
  handler: async (ctx) => {
    const products = await ctx.db.query("products").collect();
    return await Promise.all(
      products.sort(compareCatalogOrder).map(async (product) => ({
        ...product,
        options: await listActiveOptions(ctx, product._id),
      })),
    );
  },
});

export const listSellable = query({
  args: {},
  handler: async (ctx) => {
    const products = await ctx.db
      .query("products")
      .withIndex("by_active", (q) => q.eq("active", true))
      .collect();
    const mapped = await Promise.all(
      products.map((product) => buildPublicProduct(ctx, product)),
    );
    return mapped.filter((product) => product?.sellable);
  },
});

export const listWithCatalogIssues = query({
  args: {},
  handler: async (ctx) => {
    const products = await ctx.db.query("products").collect();
    return products
      .filter(
        (product) =>
          product.priceStatus === "pendente" ||
          product.priceStatus === "aguardando_confirmacao" ||
          product.migrationStatus === "dry_run" ||
          product.migrationStatus === "aplicado_com_pendencias" ||
          product.migrationStatus === "rollback_necessario",
      )
      .sort(compareCatalogOrder);
  },
});

async function assertDocumentalIdAvailable(
  ctx: { db: DatabaseReader },
  documentalId: string | undefined,
  currentId?: string,
) {
  if (!documentalId) return;
  const existing = await ctx.db
    .query("products")
    .withIndex("by_documental_id", (q) => q.eq("documentalId", documentalId))
    .first();
  if (existing && existing._id !== currentId)
    throw new ConvexError("documentalId_duplicado");
}

async function assertSlugAvailable(
  ctx: { db: DatabaseReader },
  slug: string,
  currentId?: string,
) {
  const products = await ctx.db.query("products").collect();
  const existing = products.find((product) => product.slug === slug);
  if (existing && existing._id !== currentId)
    throw new ConvexError("slug_duplicado");
}

export const createMaster = internalMutation({
  args: {
    documentKey: v.string(),
    documentalId: v.optional(v.string()),
    categoryId: v.id("categories"),
    subcategory: v.optional(v.string()),
    family: v.optional(v.string()),
    name: v.string(),
    slug: v.string(),
    shortDescription: v.optional(v.string()),
    origin: productOriginValidator,
    active: v.optional(v.boolean()),
    featured: v.optional(v.boolean()),
    displayOrder: v.number(),
    basePrice: v.optional(v.number()),
    priceStatus: v.optional(priceStatusValidator),
    productionSector: v.optional(v.string()),
    migrationStatus: v.optional(catalogMigrationStatusValidator),
    createdBy: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await assertUniqueDocumentKey(ctx, "products", args.documentKey);
    await assertDocumentalIdAvailable(ctx, args.documentalId);
    await assertSlugAvailable(ctx, args.slug);
    const category = await assertCategoryExists(ctx, args.categoryId);
    assertProductPriceInvariants({
      basePrice: args.basePrice,
      priceStatus: args.priceStatus,
    });
    if (args.active ?? false) {
      const sellability = determineProductSellability({
        product: {
          active: true,
          basePrice: args.basePrice,
          priceStatus: args.priceStatus,
        },
        category,
        options: [],
      });
      if (!sellability.sellable) throw new ConvexError(sellability.reason);
    }

    const now = new Date().toISOString();
    return await ctx.db.insert("products", {
      categoryId: args.categoryId,
      name: args.name,
      description: args.shortDescription ?? "",
      active: args.active ?? false,
      featured: args.featured ?? false,
      documentKey: args.documentKey,
      documentalId: args.documentalId,
      slug: args.slug,
      subcategory: args.subcategory,
      family: args.family,
      shortDescription: args.shortDescription,
      origin: args.origin,
      displayOrder: args.displayOrder,
      basePrice: args.basePrice,
      priceStatus: args.priceStatus,
      productionSector: args.productionSector,
      migrationStatus: args.migrationStatus,
      documentVersion: CATALOG_DOCUMENT_VERSION,
      createdAt: now,
      updatedAt: now,
      createdBy: args.createdBy,
      updatedBy: args.createdBy,
      version: "1",
    });
  },
});

export const updateMaster = internalMutation({
  args: {
    productId: v.id("products"),
    documentKey: v.optional(v.string()),
    documentalId: v.optional(v.string()),
    categoryId: v.optional(v.id("categories")),
    subcategory: v.optional(v.string()),
    family: v.optional(v.string()),
    name: v.optional(v.string()),
    slug: v.optional(v.string()),
    shortDescription: v.optional(v.string()),
    origin: v.optional(productOriginValidator),
    displayOrder: v.optional(v.number()),
    basePrice: v.optional(v.number()),
    priceStatus: v.optional(priceStatusValidator),
    productionSector: v.optional(v.string()),
    updatedBy: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const product = await ctx.db.get(args.productId);
    if (!product) throw new ConvexError("produto_nao_encontrado");
    assertDocumentKeyUpdateIsImmutable(product.documentKey, args.documentKey);
    await assertDocumentalIdAvailable(ctx, args.documentalId, args.productId);
    if (args.categoryId) await assertCategoryExists(ctx, args.categoryId);
    if (args.slug !== undefined && args.slug !== product.slug) {
      await assertSlugAvailable(ctx, args.slug, args.productId);
    }
    assertProductPriceInvariants({
      basePrice: args.basePrice ?? product.basePrice,
      priceStatus: args.priceStatus ?? product.priceStatus,
    });

    await ctx.db.patch(args.productId, {
      ...(args.documentalId !== undefined
        ? { documentalId: args.documentalId }
        : {}),
      ...(args.categoryId !== undefined ? { categoryId: args.categoryId } : {}),
      ...(args.subcategory !== undefined
        ? { subcategory: args.subcategory }
        : {}),
      ...(args.family !== undefined ? { family: args.family } : {}),
      ...(args.name !== undefined ? { name: args.name } : {}),
      ...(args.slug !== undefined ? { slug: args.slug } : {}),
      ...(args.shortDescription !== undefined
        ? {
            shortDescription: args.shortDescription,
            description: args.shortDescription,
          }
        : {}),
      ...(args.origin !== undefined ? { origin: args.origin } : {}),
      ...(args.displayOrder !== undefined
        ? { displayOrder: args.displayOrder }
        : {}),
      ...(args.basePrice !== undefined ? { basePrice: args.basePrice } : {}),
      ...(args.priceStatus !== undefined
        ? { priceStatus: args.priceStatus }
        : {}),
      ...(args.productionSector !== undefined
        ? { productionSector: args.productionSector }
        : {}),
      updatedAt: new Date().toISOString(),
      updatedBy: args.updatedBy,
      version: getNextVersion(product.version),
    });
    return args.productId;
  },
});

export const setActiveMaster = internalMutation({
  args: {
    productId: v.id("products"),
    active: v.boolean(),
    updatedBy: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const product = await ctx.db.get(args.productId);
    if (!product) throw new ConvexError("produto_nao_encontrado");
    const category = await assertCategoryExists(ctx, product.categoryId);
    if (args.active) {
      const options = await listActiveOptions(ctx, args.productId);
      const sellability = determineProductSellability({
        product: { ...product, active: true },
        category,
        options,
      });
      if (!sellability.sellable) throw new ConvexError(sellability.reason);
    }
    await ctx.db.patch(args.productId, {
      active: args.active,
      updatedAt: new Date().toISOString(),
      updatedBy: args.updatedBy,
      version: getNextVersion(product.version),
    });
    return args.productId;
  },
});

export const updateDisplayOrderMaster = internalMutation({
  args: {
    productId: v.id("products"),
    displayOrder: v.number(),
    updatedBy: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const product = await ctx.db.get(args.productId);
    if (!product) throw new ConvexError("produto_nao_encontrado");
    await ctx.db.patch(args.productId, {
      displayOrder: args.displayOrder,
      updatedAt: new Date().toISOString(),
      updatedBy: args.updatedBy,
      version: getNextVersion(product.version),
    });
    return args.productId;
  },
});

export const setFeaturedMaster = internalMutation({
  args: {
    productId: v.id("products"),
    featured: v.boolean(),
    updatedBy: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const product = await ctx.db.get(args.productId);
    if (!product) throw new ConvexError("produto_nao_encontrado");
    await ctx.db.patch(args.productId, {
      featured: args.featured,
      updatedAt: new Date().toISOString(),
      updatedBy: args.updatedBy,
      version: getNextVersion(product.version),
    });
    return args.productId;
  },
});

export const updateMigrationStatusMaster = internalMutation({
  args: {
    productId: v.id("products"),
    migrationStatus: catalogMigrationStatusValidator,
    updatedBy: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const product = await ctx.db.get(args.productId);
    if (!product) throw new ConvexError("produto_nao_encontrado");
    await ctx.db.patch(args.productId, {
      migrationStatus: args.migrationStatus,
      updatedAt: new Date().toISOString(),
      updatedBy: args.updatedBy,
      version: getNextVersion(product.version),
    });
    return args.productId;
  },
});
