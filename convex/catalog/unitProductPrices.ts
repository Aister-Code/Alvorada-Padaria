import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import {
  mutation,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { requireManagerSession } from "../auth/sessionUtils";
import { hasConfirmedPrice, hasLegacyPrice } from "./helpers";
import {
  priceLegacySize,
  priceOption,
  productCanAppearInSale,
} from "./productClassContracts";

type Prices = Pick<
  Doc<"productUnitSalePrices">,
  "basePrice" | "options" | "legacySizes"
>;

export function unitSalePrice(
  ctx: QueryCtx,
  unit: string,
  productId: Id<"products">,
) {
  return ctx.db
    .query("productUnitSalePrices")
    .withIndex("by_unit_product", (q) =>
      q.eq("unit", unit).eq("productId", productId),
    )
    .unique();
}

export function applyUnitPrice(
  product: Doc<"products">,
  options: Doc<"productOptions">[],
  row?: Doc<"productUnitSalePrices"> | null,
) {
  if (!row) return { product, options };
  const registered = new Map(
    row.options.map((option) => [option.optionId, option.price]),
  );
  return {
    product: {
      ...product,
      version: `${product.version ?? "0"}:local:${row.version}`,
      price: undefined,
      basePrice: row.basePrice,
      priceStatus:
        row.basePrice === undefined
          ? ("pendente" as const)
          : ("confirmado" as const),
      sizes: row.legacySizes,
    },
    options: options.map((option) => ({
      ...option,
      price: registered.get(option._id),
      priceStatus: registered.has(option._id)
        ? ("confirmado" as const)
        : ("pendente" as const),
      version: `${option.version}:local:${row.version}`,
    })),
  };
}

export async function effectiveUnitPrices(
  ctx: QueryCtx,
  unit: string,
  product: Doc<"products">,
  options: Doc<"productOptions">[],
) {
  return applyUnitPrice(
    product,
    options,
    unit === "matriz" ? null : await unitSalePrice(ctx, unit, product._id),
  );
}

function activeOptions(ctx: QueryCtx, productId: Id<"products">) {
  return ctx.db
    .query("productOptions")
    .withIndex("by_product_active_order", (q) =>
      q.eq("productId", productId).eq("active", true),
    )
    .collect();
}

function masterPrices(
  product: Doc<"products">,
  options: Doc<"productOptions">[],
): Prices {
  const basePrice = hasConfirmedPrice(product.priceStatus, product.basePrice)
    ? product.basePrice
    : product.priceStatus === undefined && hasLegacyPrice(product.price)
      ? product.price
      : undefined;
  return {
    basePrice,
    legacySizes: product.documentKey ? undefined : product.sizes,
    options: options
      .filter(
        (option) =>
          option.sellable &&
          hasConfirmedPrice(option.priceStatus, option.price),
      )
      .map((option) => ({ optionId: option._id, price: option.price! })),
  };
}

async function writePrices(
  ctx: MutationCtx,
  unit: string,
  productId: Id<"products">,
  actor: Doc<"operators">,
  prices: Prices,
  existing: Doc<"productUnitSalePrices"> | null,
  copied = false,
) {
  const changes = {
    ...prices,
    version: (existing?.version ?? 0) + 1,
    updated: {
      at: Date.now(),
      actor: { operatorId: actor._id, name: actor.name, role: actor.role },
    },
  };
  if (existing) await ctx.db.patch(existing._id, changes);
  else
    await ctx.db.insert("productUnitSalePrices", {
      unit,
      productId,
      ...changes,
    });
  await ctx.db.insert("productUnitSalePriceHistory", {
    unit,
    productId,
    ...changes,
    ...(copied && { copiedFrom: "matriz" as const }),
  });
}

function validatePrice(price: number) {
  if (
    !Number.isSafeInteger(Math.round(price * 100)) ||
    price < 0 ||
    Math.abs(price * 100 - Math.round(price * 100)) > 0.000001
  )
    throw new ConvexError(
      "Informe um preço válido com até duas casas decimais.",
    );
}

export const save = mutation({
  args: {
    credential: v.string(),
    unit: v.string(),
    productId: v.id("products"),
    expectedVersion: v.number(),
    basePrice: v.optional(v.number()),
    options: v.array(priceOption),
    legacySizes: v.optional(v.array(priceLegacySize)),
  },
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, args.unit);
    if (args.unit === "matriz")
      throw new ConvexError("Use a edição da Matriz.");
    const [product, existing, options] = await Promise.all([
      ctx.db.get(args.productId),
      unitSalePrice(ctx, args.unit, args.productId),
      activeOptions(ctx, args.productId),
    ]);
    if (!product) throw new ConvexError("Produto não encontrado.");
    if ((existing?.version ?? 0) !== args.expectedVersion)
      throw new ConvexError("O preço local mudou. Reabra a edição.");
    if (args.basePrice !== undefined) validatePrice(args.basePrice);
    if (
      args.basePrice !== undefined &&
      !product.documentKey &&
      product.sizes?.length &&
      !(args.legacySizes ?? existing?.legacySizes)?.length
    )
      throw new ConvexError("Cadastre os valores das opções da Filial.");
    if (args.legacySizes !== undefined) {
      if (
        product.documentKey ||
        !product.sizes ||
        args.legacySizes.length !== product.sizes.length ||
        args.legacySizes.some(
          (size, index) => size.label !== product.sizes?.[index].label,
        )
      )
        throw new ConvexError("Os tamanhos foram alterados. Reabra a edição.");
      for (const size of args.legacySizes) validatePrice(size.extraPrice);
    }
    const activeIds = new Set(options.map((option) => option._id));
    const byOption = new Map(
      existing?.options.map((option) => [option.optionId, option.price]),
    );
    for (const option of args.options) {
      if (!activeIds.has(option.optionId))
        throw new ConvexError("Opção indisponível.");
      validatePrice(option.price);
      byOption.set(option.optionId, option.price);
    }
    if (
      args.basePrice === undefined &&
      !args.options.length &&
      args.legacySizes === undefined
    )
      return;
    await writePrices(
      ctx,
      args.unit,
      args.productId,
      actor,
      {
        basePrice: args.basePrice ?? existing?.basePrice,
        legacySizes: args.legacySizes ?? existing?.legacySizes,
        options: [...byOption].map(([optionId, price]) => ({
          optionId,
          price,
        })),
      },
      existing,
    );
  },
});

export const copyFromMatriz = mutation({
  args: {
    credential: v.string(),
    unit: v.string(),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, "matriz");
    if (args.unit === "matriz") throw new ConvexError("Selecione uma Filial.");
    await requireManagerSession(ctx, args.credential, args.unit);
    const batch = await ctx.db
      .query("products")
      .paginate({ ...args.paginationOpts, numItems: 24 });
    let copied = 0;
    for (const product of batch.page) {
      if (!productCanAppearInSale(product, true)) continue;
      const [row, options] = await Promise.all([
        unitSalePrice(ctx, args.unit, product._id),
        activeOptions(ctx, product._id),
      ]);
      const master = masterPrices(product, options);
      const registered = new Set(row?.options.map((option) => option.optionId));
      const newOptions = master.options.filter(
        (option) => !registered.has(option.optionId),
      );
      const copyBase =
        row?.basePrice === undefined && master.basePrice !== undefined;
      const copySizes =
        !row?.legacySizes && Boolean(master.legacySizes?.length);
      if (!newOptions.length && !copyBase && !copySizes) continue;
      await writePrices(
        ctx,
        args.unit,
        product._id,
        actor,
        {
          basePrice: row?.basePrice ?? master.basePrice,
          legacySizes: row?.legacySizes ?? master.legacySizes,
          options: [...(row?.options ?? []), ...newOptions],
        },
        row,
        true,
      );
      copied++;
    }
    return { copied, cursor: batch.continueCursor, done: batch.isDone };
  },
});
