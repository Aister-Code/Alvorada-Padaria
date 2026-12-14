import { ConvexError, v, type ObjectType } from "convex/values";
import {
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import { publicProductPresentation } from "./publicProductPresentation";
import { requireManagerSession, resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole, isManagerRole, isOwnerRole } from "../auth/rolePermissions";
import type { DatabaseReader } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import {
  CATALOG_DOCUMENT_VERSION,
  catalogMigrationStatusValidator,
  priceStatusValidator,
  productOriginValidator,
  saleUnitValidator,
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
import { catalogReviewIssues, resolveCorrectedCatalogReviewIssues } from "./managerIssues";
import {
  commercialSector, photoMime, productCostSource, productReviewPhoto, productReviewPhotoLimit, reviewPriceValid, reviewProductFields,
} from "./productReviewContracts";
import { readProductCostOrigins, selectProductCostSource } from "./unitProductCosts";
import { productCanAppearInSale, productClass } from "./productClassContracts";
import { applyUnitPrice } from "./unitProductPrices";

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
  if (!product || !productCanAppearInSale(product)) return null;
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
    ...(await publicProductPresentation(
      ctx,
      product._id,
      sellability.priceFrom,
    )),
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
    saleUnit: product.saleUnit,
    active: product.active,
    featured: product.featured,
    displayOrder: product.displayOrder ?? Number.MAX_SAFE_INTEGER,
    basePrice: product.basePrice,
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
    const product = await ctx.db.get(args.productId);
    return product && productCanAppearInSale(product) ? product : null;
  },
});

export const listInternal = query({
  args: {},
  handler: async (ctx) => {
    const products = await ctx.db.query("products").collect();
    return products.filter(product => productCanAppearInSale(product)).sort(compareCatalogOrder);
  },
});

export const existsByDocumentKey = query({
  args: { documentKey: v.string() },
  handler: async (ctx, args) => {
    const product = await ctx.db.query("products").withIndex("by_document_key", q => q.eq("documentKey", args.documentKey)).first();
    return Boolean(product && productCanAppearInSale(product));
  },
});

export const listWithActiveOptions = query({
  args: {},
  handler: async (ctx) => {
    const products = await ctx.db.query("products").collect();
    return await Promise.all(
      products.filter(product => productCanAppearInSale(product)).sort(compareCatalogOrder).map(async (product) => ({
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
          productCanAppearInSale(product) && (product.priceStatus === "pendente" ||
          product.priceStatus === "aguardando_confirmacao" ||
          product.migrationStatus === "dry_run" ||
          product.migrationStatus === "aplicado_com_pendencias" ||
          product.migrationStatus === "rollback_necessario"),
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
    saleUnit: v.optional(saleUnitValidator),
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
      saleUnit: args.saleUnit,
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

// DEC-CATALOGO-297: session-scoped management; inactive rows stay recoverable.
async function managementActor(
  ctx: QueryCtx,
  credential: string,
  unit: string,
) {
  const actor = await requireManagerSession(ctx, credential, unit);
  if (unit !== "matriz")
    throw new ConvexError("A gestão do catálogo é restrita à Matriz.");
  return actor;
}
const managementArgs = { credential: v.string(), unit: v.string() };

async function canBrowseUnit(ctx: QueryCtx, { credential, unit }: { credential: string; unit: string }) {
  const session = await resolveOperatorSession(ctx, credential);
  if (!session || !unit || unit === "*" || (!session.units.includes(unit) && !session.units.includes("*")) ||
    !hasOperationalRole(session.operator, ["gerente", "atendente", "caixa", "estoque"], unit)) throw new ConvexError("client_forbidden");
  return session.operator;
}

async function unitRows(ctx: QueryCtx, unit: string, managed: boolean) {
  const [products, prices] = await Promise.all([ctx.db.query("products").collect(), unit === "matriz" ? [] :
    ctx.db.query("productUnitSalePrices").withIndex("by_unit_product", q => q.eq("unit", unit)).collect()]);
  const byProduct = new Map(prices.map(row => [row.productId, row]));
  return Promise.all(products.filter(row => managed || row.active && productCanAppearInSale(row, true)).sort(compareCatalogOrder).map(async master => {
    const [category, masterOptions, availability] = await Promise.all([ctx.db.get(master.categoryId), listActiveOptions(ctx, master._id),
      ctx.db.query("productUnitAvailability").withIndex("by_product_unit", q => q.eq("productId", master._id).eq("unit", unit)).collect()]);
    const local = byProduct.get(master._id);
    const { product, options } = applyUnitPrice(master, masterOptions, local);
    const sellability = determineProductSellability({ product, category, options });
    const activeAvailability = availability.filter(row => row.active);
    const available = activeAvailability.length <= 1 && !activeAvailability.some(row => !row.available || row.temporarilyUnavailable);
    return { ...product, localPriceVersion: local?.version ?? 0, options: managed ? options : getSellableOptions(options),
      hasOptions: options.length > 0 || Boolean(product.hasSizes), legacySizes: product.documentKey ? undefined : product.sizes,
      legacySizeLabels: master.documentKey ? undefined : master.sizes?.map(size => size.label),
      sellable: available && sellability.sellable && productCanAppearInSale(product, true), sellabilityReason: sellability.reason,
      priceFrom: sellability.priceFrom, source: product.documentKey ? "structured" as const : "legacy" as const };
  }));
}

export const listForUnit = query({
  args: { ...managementArgs, stock: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const operator = await canBrowseUnit(ctx, args);
    if (args.stock && !hasOperationalRole(operator, ["gerente", "estoque"], args.unit))
      throw new ConvexError("client_forbidden");
    return unitRows(ctx, args.unit, args.stock === true || isManagerRole(operator.role));
  },
});

export const compareUnitPrices = query({
  args: managementArgs,
  handler: async (ctx, args) => {
    if (args.unit === "matriz" || !isOwnerRole((await canBrowseUnit(ctx, args)).role)) throw new ConvexError("client_forbidden");
    await canBrowseUnit(ctx, { ...args, unit: "matriz" });
    const [matriz, filial] = await Promise.all([unitRows(ctx, "matriz", true), unitRows(ctx, args.unit, true)]);
    return { matriz, filial };
  },
});

export const saveProductClass = mutation({
  args: { ...managementArgs, productId: v.optional(v.id("products")), expectedVersion: v.optional(v.string()),
    name: v.string(), categoryId: v.id("categories"), saleUnit: saleUnitValidator, productClass,
    internalSale: v.boolean() },
  handler: async (ctx, args) => {
    const actor = await managementActor(ctx, args.credential, args.unit);
    const name = args.name.trim();
    if (!name || name.length > 200) throw new ConvexError("Informe o nome do item (até 200 caracteres).");
    await assertCategoryExists(ctx, args.categoryId);
    const current = args.productId ? await versionedProduct(ctx, args.productId, args.expectedVersion ?? "0") : null;
    const doc = { name, categoryId: args.categoryId, saleUnit: args.saleUnit, productClass: args.productClass,
      internalSale: args.productClass === "supply" && args.internalSale,
      origin: args.productClass === "own" ? "produzido" as const : "revendido" as const,
      updatedAt: new Date().toISOString(), updatedBy: actor.name, version: getNextVersion(current?.version) };
    if (current) {
      await ctx.db.patch(current._id, { ...doc,
        ...(current.productClass === "supply" && args.productClass !== "supply" && { active: false }),
      });
      return current._id;
    }
    return ctx.db.insert("products", { ...doc, active: args.productClass === "supply", featured: false, priceStatus: "pendente" });
  },
});
function productReviewRecord(ctx: QueryCtx, unit: string, productId: Id<"products">) {
  return ctx.db.query("catalogProductReviews").withIndex("by_product_unit", q =>
    q.eq("productId", productId).eq("unit", unit)).unique();
}
function availabilityFingerprint(rows: Doc<"productUnitAvailability">[]) {
  return JSON.stringify(rows.map(row => [row._id, row.version, row.active,
    row.available, row.temporarilyUnavailable, row.unavailableReason ?? ""]));
}
export const availabilityForManagement = query({
  args: { ...managementArgs, productId: v.id("products") },
  handler: async (ctx, args) => {
    await managementActor(ctx, args.credential, args.unit);
    if (!(await ctx.db.get(args.productId))) throw new ConvexError("Produto não encontrado.");
    const rows = await ctx.db.query("productUnitAvailability")
      .withIndex("by_product_unit", q => q.eq("productId", args.productId).eq("unit", args.unit)).collect();
    const active = rows.filter(row => row.active);
    return { fingerprint: availabilityFingerprint(rows), configured: active.length === 1,
      available: active.length === 1 ? active[0].available && !active[0].temporarilyUnavailable : null,
      reason: active.length === 1 ? active[0].unavailableReason ?? "" : "",
      activeCount: active.length };
  },
});
export const listForManagement = query({
  args: managementArgs,
  handler: async (ctx, args) => {
    await managementActor(ctx, args.credential, args.unit);
    const products = await ctx.db.query("products").collect();
    return Promise.all(
      products.sort(compareCatalogOrder).map(async (product) => {
        const category = await ctx.db.get(product.categoryId);
        const options = await listActiveOptions(ctx, product._id);
        const sellability = determineProductSellability({
          product,
          category,
          options,
        });
        return {
          ...product,
          options,
          hasOptions: options.length > 0 || Boolean(product.hasSizes),
          legacySizes: product.documentKey ? undefined : product.sizes,
          sellable: sellability.sellable,
          sellabilityReason: sellability.reason,
          priceFrom: sellability.priceFrom,
          source: product.documentKey ? "structured" : "legacy",
        };
      }),
    );
  },
});
async function versionedProduct(
  ctx: QueryCtx,
  productId: Id<"products">,
  expectedVersion: string,
) {
  const product = await ctx.db.get(productId);
  if (!product) throw new ConvexError("Produto não encontrado.");
  if ((product.version ?? "0") !== expectedVersion)
    throw new ConvexError(
      "Este produto foi alterado por outro colaborador. Feche a edição e tente novamente.",
    );
  return product;
}
function validPrice(price: number) {
  if (
    !Number.isFinite(price) ||
    price < 0 ||
    Math.round(price * 100) / 100 !== price
  )
    throw new ConvexError(
      "Informe um preço válido com até duas casas decimais.",
    );
}
export const setActiveForManagement = mutation({
  args: {
    ...managementArgs,
    productId: v.id("products"),
    expectedVersion: v.string(),
    active: v.boolean(),
  },
  handler: async (ctx, args) => {
    const actor = await managementActor(ctx, args.credential, args.unit);
    const product = await versionedProduct(
      ctx,
      args.productId,
      args.expectedVersion,
    );
    if (args.active) {
      if (!(await productReviewRecord(ctx, args.unit, product._id))?.approval)
        throw new ConvexError("Conclua a revisão do cadastro na Gestão antes de ativar o produto.");
      const category = await assertCategoryExists(ctx, product.categoryId);
      const options = await listActiveOptions(ctx, product._id);
      const state = determineProductSellability({
        product: { ...product, active: true },
        category,
        options,
      });
      if (!state.sellable)
        throw new ConvexError(
          "Confirme o preço e a categoria antes de ativar o produto.",
        );
    }
    await ctx.db.patch(product._id, {
      active: args.active,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.operatorId,
      version: getNextVersion(product.version),
    });
  },
});
const managedEditArgs = {
    ...managementArgs,
    productId: v.id("products"),
    expectedVersion: v.string(),
    name: v.string(),
    categoryId: v.id("categories"),
    origin: productOriginValidator,
    description: v.string(),
    imageUrl: v.optional(v.string()),
    basePrice: v.optional(v.number()),
    commercialSector: v.optional(commercialSector),
    costSource: v.optional(productCostSource),
    optionPrices: v.array(
      v.object({
        optionId: v.id("productOptions"),
        expectedVersion: v.string(),
        price: v.number(),
      }),
    ),
      availability: v.optional(v.object({
        available: v.boolean(), expectedFingerprint: v.string(), reason: v.string(),
      })),
};
async function editManagedProduct(ctx: MutationCtx, args: ObjectType<typeof managedEditArgs>, actor: Doc<"operators">) {
    const product = await versionedProduct(
      ctx,
      args.productId,
      args.expectedVersion,
    );
    const name = args.name.trim();
    if (!name || name.length > 200)
      throw new ConvexError("Informe o nome do produto (até 200 caracteres).");
    if (args.description.length > 2000)
      throw new ConvexError("A descrição deve ter até 2000 caracteres.");
    const category = await assertCategoryExists(ctx, args.categoryId);
    const imageUrl = args.imageUrl?.trim();
    if (
      imageUrl &&
      !(
        /^https?:\/\/[^\s]+$/i.test(imageUrl) ||
        /^\/(?!\/)[^\s\\]*$/.test(imageUrl)
      )
    )
      throw new ConvexError("Informe uma URL de foto válida.");
    const options = await listActiveOptions(ctx, product._id);
    if (
      new Set(args.optionPrices.map((row) => row.optionId)).size !==
      args.optionPrices.length
    )
      throw new ConvexError("Opção repetida.");
    for (const row of args.optionPrices) {
      validPrice(row.price);
      const option = options.find((option) => option._id === row.optionId);
      if (!option || (option.version ?? "0") !== row.expectedVersion)
        throw new ConvexError(
          "As opções foram alteradas. Feche a edição e tente novamente.",
        );
    }
    if (args.basePrice !== undefined) {
      validPrice(args.basePrice);
      if (options.length || product.hasSizes)
        throw new ConvexError("Edite os preços das opções deste produto.");
    }
    const nextOptions = options.map((option) => {
      const row = args.optionPrices.find((row) => row.optionId === option._id);
      return row
        ? { ...option, price: row.price, priceStatus: "confirmado" as const }
        : option;
    });
    const next = {
      ...product,
      categoryId: args.categoryId,
      ...(args.basePrice !== undefined
        ? { basePrice: args.basePrice, priceStatus: "confirmado" as const }
        : {}),
    };
    if (
      product.active &&
      productCanAppearInSale(product, true) &&
      !determineProductSellability({
        product: next,
        category,
        options: nextOptions,
      }).sellable
    )
      throw new ConvexError(
        "O produto ativo precisa de categoria e preço confirmados.",
      );
      const availabilityRows = args.availability ? await ctx.db.query("productUnitAvailability")
        .withIndex("by_product_unit", q => q.eq("productId", args.productId).eq("unit", args.unit)).collect() : [];
      if (args.availability && availabilityFingerprint(availabilityRows) !== args.availability.expectedFingerprint)
        throw new ConvexError("Disponibilidade alterada. Reabra a revisão antes de salvar.");
      if (args.availability && args.availability.reason.length > 500) throw new ConvexError("Use até 500 caracteres para o motivo.");
      if (args.availability && !args.availability.available && args.availability.reason.trim().length < 3)
        throw new ConvexError("Informe o motivo da indisponibilidade.");
    const audit = {
      updatedAt: new Date().toISOString(),
      updatedBy: actor.operatorId,
    };
    for (const row of args.optionPrices) {
      const option = options.find((option) => option._id === row.optionId)!;
      await ctx.db.patch(option._id, {
        price: row.price,
        priceStatus: "confirmado",
        ...audit,
        version: getNextVersion(option.version),
      });
    }
    await ctx.db.patch(product._id, {
      name,
      categoryId: args.categoryId,
      origin: product.productClass === "own" ? "produzido" : product.productClass ? "revendido" : args.origin,
      ...(args.commercialSector === undefined ? {} : { commercialSector: args.commercialSector }),
      description: args.description.trim(),
      shortDescription: args.description.trim(),
      ...(args.imageUrl !== undefined
        ? { imageUrl: imageUrl || undefined }
        : {}),
      ...(args.basePrice !== undefined
        ? { basePrice: args.basePrice, priceStatus: "confirmado" }
        : {}),
      ...audit,
      version: getNextVersion(product.version),
    });
    const imageChanged = args.imageUrl !== undefined && imageUrl !== product.imageUrl;
    const priceChanged = (args.basePrice !== undefined &&
      (args.basePrice !== product.basePrice || product.priceStatus !== "confirmado")) ||
      args.optionPrices.some(row => options.some(option => option._id === row.optionId &&
        (option.price !== row.price || option.priceStatus !== "confirmado")));
    if (imageChanged || name !== product.name || args.categoryId !== product.categoryId || args.origin !== product.origin ||
        args.commercialSector !== undefined && args.commercialSector !== product.commercialSector || priceChanged) {
      const review = await productReviewRecord(ctx, args.unit, product._id);
      if (review?.approval || (review?.photoStorageId && imageChanged)) await ctx.db.patch(review._id, {
        approval: undefined, ...(imageChanged ? { photoStorageId: undefined } : {}),
      });
    }
    if (args.costSource) await selectProductCostSource(ctx, {
      unit: args.unit, productId: product._id, measure: product.saleUnit ?? "unidade",
    }, args.costSource);
      if (args.availability) {
        const now = new Date().toISOString();
        const current = availabilityRows.find(row => row.active) ?? availabilityRows[0];
        const fields = { available: args.availability.available, temporarilyUnavailable: false,
          unavailableReason: args.availability.available ? undefined : args.availability.reason.trim(),
          active: true, updatedAt: now, updatedBy: actor.operatorId };
        if (current) await ctx.db.patch(current._id, { ...fields, version: getNextVersion(current.version) });
        else await ctx.db.insert("productUnitAvailability", { ...fields, unit: args.unit,
          productId: product._id, createdAt: now, createdBy: actor.operatorId, version: "1" });
        for (const duplicate of availabilityRows.filter(row => row.active && row._id !== current?._id))
          await ctx.db.patch(duplicate._id, { active: false, updatedAt: now,
            updatedBy: actor.operatorId, version: getNextVersion(duplicate.version) });
      }
}

export const editForManagement = mutation({
  args: managedEditArgs,
  handler: async (ctx, args) => editManagedProduct(ctx, args, await managementActor(ctx, args.credential, args.unit)),
});

const reviewScope = { ...managementArgs, productId: v.id("products") };

async function reviewPhotoUrl(ctx: QueryCtx, id: Id<"_storage">) {
  const raw = await ctx.storage.getUrl(id);
  if (!raw) return null;
  const url = new URL(raw);
  return ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    ? "/__convex" + url.pathname + url.search : raw;
}

async function productReview(ctx: QueryCtx, unit: string, productId: Id<"products">) {
  const product = await ctx.db.get(productId);
  if (!product) throw new ConvexError("Produto não encontrado.");
  const [options, availability, review] = await Promise.all([
    listActiveOptions(ctx, productId),
    ctx.db.query("productUnitAvailability").withIndex("by_product_unit", q =>
      q.eq("productId", productId).eq("unit", unit)).collect(),
    productReviewRecord(ctx, unit, productId),
  ]);
  const configured = availability.filter(row => row.active);
  const availabilityVersion = availabilityFingerprint(availability);
  const fingerprint = JSON.stringify([
    product.version ?? "0", options.map(option => [option._id, option.version ?? "0"]), availabilityVersion,
  ]);
  return { product, review, options, configured, availabilityVersion, fingerprint };
}

export const reviewQueue = query({
  args: managementArgs,
  handler: async (ctx, args) => {
    await managementActor(ctx, args.credential, args.unit);
    const [products, issues, reviews] = await Promise.all([
      ctx.db.query("products").collect(), catalogReviewIssues(ctx, args.unit),
      ctx.db.query("catalogProductReviews").withIndex("by_unit", q => q.eq("unit", args.unit)).collect(),
    ]);
    const notes = new Map<Id<"products">, string[]>();
    for (const issue of issues) {
      if (!issue.productId) continue;
      const existing = notes.get(issue.productId) ?? [];
      existing.push(issue.note);
      notes.set(issue.productId, existing);
    }
    const byProduct = new Map(reviews.map(review => [review.productId, review]));
    return products.sort(compareCatalogOrder).filter(product =>
      byProduct.get(product._id)?.draft || !byProduct.get(product._id)?.approval).map(product => ({
      id: product._id,
      name: product.name,
      draft: Boolean(byProduct.get(product._id)?.draft),
      notes: notes.get(product._id) ?? [],
    }));
  },
});

export const reviewDetail = query({
  args: reviewScope,
  handler: async (ctx, args) => {
    await managementActor(ctx, args.credential, args.unit);
    const { product, review, options, configured, fingerprint } = await productReview(ctx, args.unit, args.productId);
    const draft = review?.draft;
    const selected = configured.length === 1 ? configured[0] : undefined;
    const draftFields = draft?.fingerprint === fingerprint ? draft.fields : undefined;
    const photoId = draftFields?.photo?.storageId ?? review?.photoStorageId;
    return {
      fingerprint, draftVersion: draft?.version ?? 0, staleDraft: Boolean(draft && !draftFields),
      name: product.name, active: product.active, hasLegacySizes: Boolean(product.hasSizes && !options.length),
      options: options.map(({ _id, label }) => ({ id: _id, label })),
      fields: draftFields ?? {
        name: product.name, description: product.description ?? "", categoryId: product.categoryId,
        origin: product.origin, sector: product.commercialSector, saleUnit: product.saleUnit,
        basePrice: product.basePrice ?? product.price,
        optionPrices: options.map(option => ({ optionId: option._id, price: option.price })),
        costCents: review?.referenceCost?.cents, costSource: review?.referenceCost?.source,
        available: selected ? selected.available && !selected.temporarilyUnavailable : undefined,
        unavailableReason: selected?.unavailableReason ?? "",
        photo: undefined,
      },
      hasApprovedPhoto: Boolean(review?.photoStorageId),
      photoUrl: photoId ? await reviewPhotoUrl(ctx, photoId) : null,
    };
  },
});

export const prepareReviewPhoto = mutation({
  args: { ...reviewScope, contentType: photoMime, size: v.number(), sha256: v.string() },
  handler: async (ctx, args) => {
    const actor = await managementActor(ctx, args.credential, args.unit);
    if (!(await ctx.db.get(args.productId))) throw new ConvexError("Produto não encontrado.");
    if (!Number.isSafeInteger(args.size) || args.size < 1 || args.size > productReviewPhotoLimit ||
        !/^[a-zA-Z0-9+/]{43}=$/.test(args.sha256)) throw new ConvexError("Envie um arquivo de imagem válido.");
    const uploadId = await ctx.db.insert("catalogProductPhotoUploads", {
      unit: args.unit, productId: args.productId, actor: actor._id, contentType: args.contentType,
      size: args.size, sha256: args.sha256, expiresAt: Date.now() + 15 * 60_000,
    });
    return { uploadId, url: await ctx.storage.generateUploadUrl() };
  },
});

export const attachReviewPhoto = mutation({
  args: { ...reviewScope, photo: productReviewPhoto },
  handler: async (ctx, args) => {
    const actor = await managementActor(ctx, args.credential, args.unit);
    const { uploadId, storageId } = args.photo;
    const pending = await ctx.db.get(uploadId);
    if (!pending || pending.actor !== actor._id || pending.unit !== args.unit || pending.productId !== args.productId)
      throw new ConvexError("A foto não pertence a esta revisão.");
    if (pending.storageId === storageId) return reviewPhotoUrl(ctx, storageId);
    const [file, existing] = await Promise.all([
      ctx.db.system.get("_storage", storageId),
      ctx.db.query("catalogProductPhotoUploads").withIndex("by_storage", q => q.eq("storageId", storageId)).first(),
    ]);
    if (pending.storageId || pending.expiresAt <= Date.now() || !file || existing ||
        file.size !== pending.size || file.sha256 !== pending.sha256 ||
        (file.contentType && file.contentType !== pending.contentType) ||
        file._creationTime < pending._creationTime) throw new ConvexError("Não foi possível validar o arquivo da foto.");
    await ctx.db.patch(uploadId, { storageId });
    return reviewPhotoUrl(ctx, storageId);
  },
});

export const saveProductReview = mutation({
  args: {
    ...reviewScope,
    fingerprint: v.string(),
    draftVersion: v.number(),
    approve: v.boolean(),
    expectedCostRevision: v.optional(v.string()),
    fields: reviewProductFields,
  },
  handler: async (ctx, args) => {
    const actor = await managementActor(ctx, args.credential, args.unit);
    const { product, review, options, availabilityVersion, fingerprint } = await productReview(ctx, args.unit, args.productId);
    if (fingerprint !== args.fingerprint || (review?.draft?.version ?? 0) !== args.draftVersion)
      throw new ConvexError("O cadastro mudou enquanto você revisava. Recarregue a ficha antes de salvar.");
    const fields = args.fields;
    const name = fields.name.trim();
    const reason = fields.unavailableReason.trim();
    if (fields.name.length > 200 || fields.description.length > 2000 || reason.length > 500)
      throw new ConvexError("Confira os limites de nome, descrição e motivo.");
    const byOption = new Map(fields.optionPrices.map(option => [option.optionId, option.price]));
    if (byOption.size !== fields.optionPrices.length ||
        fields.optionPrices.some(row => !options.some(option => option._id === row.optionId)))
      throw new ConvexError("Confira as opções de venda do produto.");
    if (fields.categoryId && !(await ctx.db.get(fields.categoryId)))
      throw new ConvexError("Categoria não encontrada.");
    if (fields.photo) {
      const upload = await ctx.db.get(fields.photo.uploadId);
      if (!upload || upload.productId !== args.productId || upload.unit !== args.unit || upload.storageId !== fields.photo.storageId)
        throw new ConvexError("A foto ainda não foi validada para este produto.");
    }
    if (!args.approve) {
      const version = args.draftVersion + 1;
      const draft = { version, fingerprint, fields };
      if (review) await ctx.db.patch(review._id, { draft });
      else await ctx.db.insert("catalogProductReviews", { productId: product._id, unit: args.unit, draft });
      return { draftVersion: version };
    }
    const storageId = fields.photo?.storageId ?? review?.photoStorageId;
    const imageUrl = storageId ? await reviewPhotoUrl(ctx, storageId) : null;
    const costCents = fields.costCents;
    const missingOptions = options.some(option => !reviewPriceValid(byOption.get(option._id)));
    if (!name || !fields.categoryId || !fields.origin || !fields.sector || !fields.saleUnit ||
        typeof costCents !== "number" || !Number.isSafeInteger(costCents) || costCents <= 0 || !fields.costSource ||
        fields.available === undefined || (!fields.available && reason.length < 3) || !imageUrl)
      throw new ConvexError("Preencha os campos obrigatórios e envie a foto antes de aprovar.");
    if (product.hasSizes && !options.length)
      throw new ConvexError("Cadastre os preços por opção deste produto na configuração do cardápio.");
    if (options.length ? missingOptions : !reviewPriceValid(fields.basePrice))
      throw new ConvexError("Informe preços de venda positivos antes de aprovar.");
    if (args.expectedCostRevision !== undefined) {
      const costScope = { unit: args.unit, productId: product._id, measure: fields.saleUnit };
      const current = (await readProductCostOrigins(ctx, costScope)).sources[fields.costSource];
      if (current.revision !== args.expectedCostRevision || current.cents !== costCents)
        throw new ConvexError("O custo mudou na origem. Confira o valor atualizado antes de aprovar.");
      await selectProductCostSource(ctx, costScope, fields.costSource);
    }
    const before = await catalogReviewIssues(ctx, args.unit, args.productId);
    await editManagedProduct(ctx, {
      ...args, expectedVersion: product.version ?? "0", name,
      categoryId: fields.categoryId, origin: fields.origin, description: fields.description, imageUrl,
      basePrice: options.length ? undefined : fields.basePrice,
      optionPrices: options.map(option => ({
        optionId: option._id, expectedVersion: option.version ?? "0", price: byOption.get(option._id)!,
      })),
      availability: { available: fields.available, expectedFingerprint: availabilityVersion, reason },
    }, actor);
    const at = new Date().toISOString();
    await ctx.db.patch(product._id, { commercialSector: fields.sector, saleUnit: fields.saleUnit });
    const approved = {
      referenceCost: { cents: costCents, source: fields.costSource, recordedAt: at, recordedBy: actor.operatorId },
      photoStorageId: storageId,
      approval: { at, operator: actor.operatorId },
      draft: undefined,
    };
    if (review) await ctx.db.patch(review._id, approved);
    else await ctx.db.insert("catalogProductReviews", { ...approved, unit: args.unit, productId: product._id });
    await resolveCorrectedCatalogReviewIssues(ctx, actor, args.unit, args.productId, before);
    return { draftVersion: 0 };
  },
});
