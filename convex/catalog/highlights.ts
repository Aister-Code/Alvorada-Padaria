import { requireManagerSession } from "../auth/sessionUtils";
import { verifyPin } from "../auth/pins";
import { ConvexError, v } from "convex/values";
import { mutation, query, type MutationCtx } from "../_generated/server";
import { compareCatalogOrder } from "./helpers";
import { productCanAppearInSale } from "./productClassContracts";
import { initialMerchandising } from "./merchandisingUtils";
import { initialAttendance } from "./attendance";
import {
  addSoldItemQuantities,
  buildHighlightSelection,
  categoryLimitValidator,
  getCategoryHighlightMaximum,
  initialHighlights,
  manualTagValidator,
} from "./highlightsUtils";

const managerArgs = {
  credential: v.string(),
  unit: v.string(),
  operatorId: v.string(),
  pinHash: v.string(),
};
async function requireManager(
  ctx: MutationCtx,
  args: {
    credential: string;
    unit: string;
    operatorId: string;
    pinHash: string;
  },
) {
  const operator = await requireManagerSession(ctx, args.credential, args.unit);
  if (
    args.unit !== "matriz" ||
    operator.operatorId !== args.operatorId ||
    !(await verifyPin(args.pinHash, operator.pinHash))
  ) {
    throw new ConvexError("Confirme o PIN de um gerente ativo para salvar.");
  }
  return operator;
}

export const get = query({
  args: {},
  handler: async (ctx) => {
    const settings = await ctx.db
      .query("catalogAttendance")
      .withIndex("by_key", (q) => q.eq("key", "catalog"))
      .unique();
    const config = settings?.highlights ?? initialHighlights;
    const merchandising = settings?.merchandising ?? initialMerchandising;
    const categories = (
      await ctx.db
        .query("categories")
        .withIndex("by_active_order", (q) => q.eq("active", true))
        .collect()
    ).sort(compareCatalogOrder);
    const categoryIds = new Set(categories.map((category) => category._id));
    const products = (
      await ctx.db
        .query("products")
        .withIndex("by_active", (q) => q.eq("active", true))
        .collect()
    )
      .filter((product) => productCanAppearInSale(product) && categoryIds.has(product.categoryId))
      .sort(compareCatalogOrder);
    const overrides = new Map(
      config.categoryLimits.map((item) => [item.categoryId, item.limit]),
    );
    const rows = categories.map((category) => {
      const productCount = products.filter(
        (product) => product.categoryId === category._id,
      ).length;
      const maximum = getCategoryHighlightMaximum(productCount);
      return {
        categoryId: category._id,
        name: category.name,
        productCount,
        maximum,
        limit: Math.min(maximum, overrides.get(category._id) ?? maximum),
      };
    });
    const quantities = new Map<string, number>();
    if (config.mode === "live" && config.startedAt) {
      const sales = await ctx.db
        .query("vendas")
        .withIndex("by_data", (q) => q.gte("dataVenda", config.startedAt!))
        .collect();
      const seenOrders = new Set<string>();
      const idsByDocumentKey = new Map(
        products
          .filter((product) => product.documentKey)
          .map((product) => [product.documentKey!, product._id]),
      );
      for (const sale of sales) {
        if (
          sale.status !== "paga" ||
          sale.statusEntidade !== "ativo" ||
          seenOrders.has(sale.pedidoId)
        )
          continue;
        const order = await ctx.db.get(sale.pedidoId);
        if (
          !order ||
          order.status !== "pago" ||
          order.statusEntidade !== "ativo" ||
          order.dataAbertura < config.startedAt
        )
          continue;
        seenOrders.add(sale.pedidoId);
        const items = await ctx.db
          .query("itensPedido")
          .withIndex("by_pedido", (q) => q.eq("pedidoId", sale.pedidoId))
          .collect();
        for (const item of items)
          addSoldItemQuantities(quantities, item, idsByDocumentKey);
      }
    }
    const limits = new Map(rows.map((row) => [row.categoryId, row.limit]));
    return {
      ...config,
      categories: rows,
      day: buildHighlightSelection(
        products,
        merchandising,
        "day",
        config,
        limits,
        quantities,
      ),
      night: buildHighlightSelection(
        products,
        merchandising,
        "night",
        config,
        limits,
        quantities,
      ),
    };
  },
});

export const save = mutation({
  args: {
    ...managerArgs,
    categoryLimits: v.array(categoryLimitValidator),
    manualTags: v.array(manualTagValidator),
  },
  handler: async (ctx, args) => {
    const operator = await requireManager(ctx, args);
    const categories = await ctx.db
      .query("categories")
      .withIndex("by_active_order", (q) => q.eq("active", true))
      .collect();
    const products = (await ctx.db
      .query("products")
      .withIndex("by_active", (q) => q.eq("active", true))
      .collect()).filter(product => productCanAppearInSale(product));
    if (
      args.categoryLimits.length > categories.length ||
      new Set(args.categoryLimits.map((item) => item.categoryId)).size !==
        args.categoryLimits.length ||
      new Set(args.manualTags.map((item) => item.productId)).size !==
        args.manualTags.length
    )
      throw new ConvexError("Não repita categorias ou produtos.");
    const limits = new Map(
      categories.map((category) => [
        category._id,
        getCategoryHighlightMaximum(
          products.filter((product) => product.categoryId === category._id)
            .length,
        ),
      ]),
    );
    for (const item of args.categoryLimits) {
      const maximum = limits.get(item.categoryId);
      if (
        maximum === undefined ||
        !Number.isInteger(item.limit) ||
        item.limit < 0 ||
        item.limit > maximum
      )
        throw new ConvexError(
          "Respeite o limite de destaques de cada categoria.",
        );
      limits.set(item.categoryId, item.limit);
    }
    const used = new Map<string, number>();
    for (const item of args.manualTags) {
      const product = products.find(
        (product) => product._id === item.productId,
      );
      if (!product || !limits.has(product.categoryId))
        throw new ConvexError("Selecione apenas produtos ativos do cardápio.");
      const count = (used.get(product.categoryId) ?? 0) + 1;
      if (count > limits.get(product.categoryId)!)
        throw new ConvexError(
          "As tags manuais também respeitam o limite da categoria.",
        );
      used.set(product.categoryId, count);
    }
    const settings = await ctx.db
      .query("catalogAttendance")
      .withIndex("by_key", (q) => q.eq("key", "catalog"))
      .unique();
    const highlights = {
      ...(settings?.highlights ?? initialHighlights),
      categoryLimits: args.categoryLimits,
      manualTags: args.manualTags,
    };
    const value = {
      highlights,
      updatedBy: operator.operatorId,
      updatedAt: new Date().toISOString(),
    };
    if (settings) await ctx.db.patch(settings._id, value);
    else
      await ctx.db.insert("catalogAttendance", {
        key: "catalog",
        ...initialAttendance,
        ...value,
      });
    return highlights;
  },
});

export const startCounting = mutation({
  args: {
    ...managerArgs,
    action: v.union(v.literal("start"), v.literal("restart")),
  },
  handler: async (ctx, args) => {
    const operator = await requireManager(ctx, args);
    const settings = await ctx.db
      .query("catalogAttendance")
      .withIndex("by_key", (q) => q.eq("key", "catalog"))
      .unique();
    const previous = settings?.highlights ?? initialHighlights;
    if (
      (args.action === "start" && previous.mode === "live") ||
      (args.action === "restart" && previous.mode !== "live")
    ) {
      throw new ConvexError(
        "A contagem mudou. Atualize a tela antes de continuar.",
      );
    }
    const startedAt = new Date().toISOString();
    const highlights = { ...previous, mode: "live" as const, startedAt };
    const value = {
      highlights,
      updatedBy: operator.operatorId,
      updatedAt: startedAt,
    };
    if (settings) await ctx.db.patch(settings._id, value);
    else
      await ctx.db.insert("catalogAttendance", {
        key: "catalog",
        ...initialAttendance,
        ...value,
      });
    return highlights;
  },
});
