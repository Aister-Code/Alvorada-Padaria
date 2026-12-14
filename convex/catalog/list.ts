import { v } from "convex/values";
import { query } from "../_generated/server";
import { authorize } from "../venda/presencialUtils";
import { operationalCatalogScope, productCanAppearInSale } from "./productClassContracts";
import { applyUnitPrice } from "./unitProductPrices";
import { publicProductPresentation } from "./publicProductPresentation";
import {
  compareCatalogOrder,
  determineProductSellability,
  getSellableOptions,
} from "./helpers";

export const listCategories = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("categories")
      .withIndex("by_order")
      .filter((q) => q.eq(q.field("active"), true))
      .collect();
  },
});

export const listProducts = query({
  args: { operational: v.optional(operationalCatalogScope) },
  handler: async (ctx, { operational }) => {
    if (operational) await authorize(ctx, operational);
    const unit = operational?.unit;
    const local = unit && unit !== "matriz" ? await ctx.db.query("productUnitSalePrices")
      .withIndex("by_unit_product", q => q.eq("unit", unit)).collect() : [];
    const localByProduct = new Map(local.map(row => [row.productId, row]));
    const availability = unit ? await ctx.db.query("productUnitAvailability")
      .withIndex("by_unit_available", q => q.eq("unit", unit)).collect() : [];
    const counts = new Map<string, number>();
    const unavailable = new Set<string>();
    for (const row of availability) {
      if (!row.active) continue;
      const count = (counts.get(row.productId) ?? 0) + 1;
      counts.set(row.productId, count);
      if (count > 1 || !row.available || row.temporarilyUnavailable) unavailable.add(row.productId);
    }
    const products = await ctx.db
      .query("products")
      .withIndex("by_active", (q) => q.eq("active", true))
      .collect();
    const mapped = await Promise.all(
      products.filter(product => productCanAppearInSale(product, operational?.allowSupplies) &&
        !unavailable.has(product._id)).sort(compareCatalogOrder).map(async (master) => {
        const category = await ctx.db.get(master.categoryId);
        const masterOptions = (
          await ctx.db
            .query("productOptions")
            .withIndex("by_product_active_order", (q) =>
              q.eq("productId", master._id).eq("active", true),
            )
            .collect()
        ).sort(compareCatalogOrder);
        const { product, options: activeOptions } = applyUnitPrice(master, masterOptions, localByProduct.get(master._id));
        const sellability = determineProductSellability({
          product,
          category,
          options: activeOptions,
        });
        return {
          ...product,
          ...(await publicProductPresentation(
            ctx,
            product._id,
            sellability.priceFrom,
          )),
          options: getSellableOptions(activeOptions),
          hasOptions: activeOptions.length > 0 || Boolean(product.hasSizes),
          legacySizes: product.documentKey ? undefined : product.sizes,
          sellable: sellability.sellable,
          sellabilityReason: sellability.reason,
          priceFrom: sellability.priceFrom,
          source: product.documentKey ? "structured" : "legacy",
        };
      }),
    );
    return mapped;
  },
});

export const getPublicCatalog = query({
  args: {},
  handler: async (ctx) => {
    const categories = (
      await ctx.db
        .query("categories")
        .withIndex("by_active_order", (q) => q.eq("active", true))
        .collect()
    ).sort(compareCatalogOrder);

    const products = await ctx.db
      .query("products")
      .withIndex("by_active", (q) => q.eq("active", true))
      .collect();
    const productsByCategory = new Map<string, typeof products>();
    for (const product of products.sort(compareCatalogOrder)) {
      if (!productCanAppearInSale(product)) continue;
      const list = productsByCategory.get(product.categoryId) ?? [];
      list.push(product);
      productsByCategory.set(product.categoryId, list);
    }

    const categoriesWithProducts = await Promise.all(
      categories.map(async (category) => {
        const categoryProducts = productsByCategory.get(category._id) ?? [];
        const publicProducts = await Promise.all(
          categoryProducts.map(async (product) => {
            const activeOptions = (
              await ctx.db
                .query("productOptions")
                .withIndex("by_product_active_order", (q) =>
                  q.eq("productId", product._id).eq("active", true),
                )
                .collect()
            ).sort(compareCatalogOrder);
            const sellableOptions = getSellableOptions(activeOptions);
            const sellability = determineProductSellability({
              product,
              category,
              options: activeOptions,
            });

            return {
              ...(await publicProductPresentation(
                ctx,
                product._id,
                sellability.priceFrom,
              )),
              _id: product._id,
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
              displayOrder: product.displayOrder,
              basePrice: product.basePrice,
              priceStatus: product.priceStatus,
              imageUrl: product.imageUrl,
              options: sellableOptions,
              hasOptions: activeOptions.length > 0 || Boolean(product.hasSizes),
              legacySizes: product.documentKey ? undefined : product.sizes,
              sellable: sellability.sellable,
              sellabilityReason: sellability.reason,
              priceFrom: sellability.priceFrom,
              source: product.documentKey ? "structured" : "legacy",
            };
          }),
        );

        return {
          _id: category._id,
          documentKey: category.documentKey,
          code: category.code,
          name: category.name,
          slug: category.slug,
          icon: category.icon,
          displayOrder: category.displayOrder ?? category.order,
          products: publicProducts,
        };
      }),
    );

    return {
      categories: categoriesWithProducts,
      empty: categoriesWithProducts.length === 0,
    };
  },
});
