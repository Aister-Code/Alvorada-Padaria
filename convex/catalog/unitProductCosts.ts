import { ConvexError, v, type ObjectType } from "convex/values";
import { mutation, query, type MutationCtx, type QueryCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { requireManagerSession } from "../auth/sessionUtils";
import { productCostOrigin, productCostScope, productCostSource, type ProductCostSource } from "./productReviewContracts";
import { isOwnerRole } from "../auth/rolePermissions";
import { resolveProductClass } from "./productClassContracts";
import { assertStockItem, postStockMovement, validMilli } from "../stock/ledger";

type Scope = ObjectType<typeof productCostScope>;
const args = { credential: v.string(), ...productCostScope };

function profile(ctx: QueryCtx, { unit, productId, measure }: Scope) {
  return ctx.db.query("productUnitCostProfiles").withIndex("by_unit_product_measure", q =>
    q.eq("unit", unit).eq("productId", productId).eq("measure", measure)).unique();
}

function purchase(ctx: QueryCtx, { unit, productId, measure }: Scope) {
  return ctx.db.query("productUnitPurchaseEntries").withIndex("by_unit_product_measure_at", q =>
    q.eq("unit", unit).eq("productId", productId).eq("measure", measure)).order("desc").first();
}

function recipe(ctx: QueryCtx, { unit, productId, measure }: Scope) {
  return ctx.db.query("productUnitRecipes").withIndex("by_unit_product_measure", q =>
    q.eq("unit", unit).eq("productId", productId).eq("measure", measure)).unique();
}

function moneyPerMeasure(totalCents: bigint, quantityMilli: number) {
  const denominator = BigInt(quantityMilli);
  const cents = Number((totalCents + denominator / 2n) / denominator);
  return Number.isSafeInteger(cents) && cents > 0 ? cents : undefined;
}

function purchaseCents(row: Doc<"productUnitPurchaseEntries"> | null) {
  return row ? moneyPerMeasure(BigInt(row.totalCents) * 1000n, row.quantityMilli) : undefined;
}

export async function readProductCostOrigins(ctx: QueryCtx, scope: Scope) {
  const { unit, productId, measure } = scope;
  const [product, rows, receipt, formula, review] = await Promise.all([
    ctx.db.get(productId), profile(ctx, scope), purchase(ctx, scope), recipe(ctx, scope),
    ctx.db.query("catalogProductReviews").withIndex("by_product_unit", q =>
      q.eq("productId", productId).eq("unit", unit)).unique(),
  ]);
  if (!product) throw new ConvexError("Produto não encontrado.");
  const legacy = measure === (product.saleUnit ?? "unidade") ? review?.referenceCost : undefined;
  const inputs = formula ? await Promise.all(formula.components.map(async component => {
    const { productId, measure } = component;
    const [ingredient, bought] = await Promise.all([ctx.db.get(productId), purchase(ctx, { unit, productId, measure })]);
    return { component, name: ingredient?.name, bought, cents: purchaseCents(bought) };
  })) : [];
  const complete = formula && inputs.every(input => input.name && input.cents !== undefined);
  const recipeCents = complete ? moneyPerMeasure(inputs.reduce((sum, input) =>
    sum + BigInt(input.component.quantityMilli) * BigInt(input.cents!), 0n), formula.yieldMilli) : undefined;
  const referenceCents = rows?.referenceCents ?? (legacy?.source === "reference" ? legacy.cents : undefined);
  return {
    source: rows?.source ?? legacy?.source ?? (product.productClass ? product.productClass === "own" ? "recipe" as const : "purchase" as const : undefined),
    sources: {
      purchase: { cents: purchaseCents(receipt), revision: receipt ? `${receipt._id}:${receipt.version}` : "0",
        entry: receipt ? { id: receipt._id, quantityMilli: receipt.quantityMilli, totalCents: receipt.totalCents } : null },
      recipe: { cents: recipeCents, revision: formula ? JSON.stringify([formula.version, ...inputs.map(input => [input.bought?._id ?? null, input.bought?.version ?? null])]) : "0",
        yieldMilli: formula?.yieldMilli, components: inputs.map(input => ({ ...input.component, name: input.name ?? "Produto indisponível", hasCost: input.cents !== undefined })) },
      reference: { cents: referenceCents, revision: rows?.referenceRevision !== undefined ? String(rows.referenceRevision) : legacy?.source === "reference" ? `legacy:${legacy.recordedAt}` : "0" },
    },
  };
}

export async function selectProductCostSource(ctx: MutationCtx, scope: Scope, source: ProductCostSource) {
  const current = await profile(ctx, scope);
  if (current) await ctx.db.patch(current._id, { source });
  else await ctx.db.insert("productUnitCostProfiles", { ...scope, source });
}

export const read = query({
  args,
  handler: async (ctx, { credential, ...scope }) => {
    await requireManagerSession(ctx, credential, scope.unit);
    return readProductCostOrigins(ctx, scope);
  },
});

export const compareForOwner = query({
  args,
  handler: async (ctx, { credential, ...scope }) => {
    const actor = await requireManagerSession(ctx, credential, scope.unit);
    if (!isOwnerRole(actor.role) || scope.unit === "matriz") throw new ConvexError("client_forbidden");
    await requireManagerSession(ctx, credential, "matriz");
    const [matriz, filial] = await Promise.all([readProductCostOrigins(ctx, { ...scope, unit: "matriz" }), readProductCostOrigins(ctx, scope)]);
    return { matriz, filial };
  },
});

export const chooseSource = mutation({
  args: { ...args, source: productCostSource },
  handler: async (ctx, { credential, source, ...scope }) => {
    await requireManagerSession(ctx, credential, scope.unit);
    if (!await ctx.db.get(scope.productId)) throw new ConvexError("Produto não encontrado.");
    await selectProductCostSource(ctx, scope, source);
    return null;
  },
});

export const components = query({
  args: { credential: v.string(), unit: v.string(), search: v.string() },
  handler: async (ctx, { credential, unit, search }) => {
    await requireManagerSession(ctx, credential, unit);
    const term = search.trim().toLocaleLowerCase("pt-BR");
    if (term.length < 2 || term.length > 100) return [];
    const products = await ctx.db.query("products").collect();
    return products.filter(row => row.name.toLocaleLowerCase("pt-BR").includes(term)).slice(0, 12)
      .map(row => ({ productId: row._id, name: row.name, measure: row.saleUnit ?? "unidade" as const }));
  },
});

function positiveInteger(value: number) {
  return Number.isSafeInteger(value) && value > 0 && value <= 1_000_000_000;
}

export const saveOrigin = mutation({
  args: { ...args, expectedRevision: v.string(), origin: productCostOrigin },
  handler: async (ctx, { credential, expectedRevision, origin, ...scope }) => {
    const actor = await requireManagerSession(ctx, credential, scope.unit);
    const current = await readProductCostOrigins(ctx, scope);
    const previous = current.sources[origin.kind];
    if (previous.revision !== expectedRevision) throw new ConvexError("A fonte mudou. Feche e reabra para conferir os dados atuais.");
    const at = Date.now();
    const actorId: Id<"operators"> = actor._id;
    let purchaseEntryId: Id<"productUnitPurchaseEntries"> | undefined;
    switch (origin.kind) {
      case "purchase": {
        await assertStockItem(ctx, scope);
        if (!validMilli(origin.quantityMilli, scope.measure, 1) || !positiveInteger(origin.totalCents) ||
          !moneyPerMeasure(BigInt(origin.totalCents) * 1000n, origin.quantityMilli))
          throw new ConvexError("Informe quantidade e valor total válidos para a entrada.");
        const previousEntry = await purchase(ctx, scope);
        const fields = { quantityMilli: origin.quantityMilli, totalCents: origin.totalCents, actorId };
        if (previousEntry && !origin.newEntry) {
          purchaseEntryId = previousEntry._id;
          const version = previousEntry.version + 1;
          await ctx.db.patch(purchaseEntryId, { ...fields, version });
          if (previousEntry.physicalPosted && origin.quantityMilli !== previousEntry.quantityMilli)
            await postStockMovement(ctx, { ...scope, key: `purchase:${purchaseEntryId}:${version}`,
              kind: "purchase", deltaMilli: origin.quantityMilli - previousEntry.quantityMilli, at, actorId });
        } else {
          purchaseEntryId = await ctx.db.insert("productUnitPurchaseEntries", { ...scope, ...fields, at, version: 1, physicalPosted: true });
          await postStockMovement(ctx, { ...scope, key: `purchase:${purchaseEntryId}:1`, kind: "purchase",
            deltaMilli: origin.quantityMilli, at, actorId });
        }
        break;
      }
      case "recipe": {
        const product = await assertStockItem(ctx, scope);
        if (product.productClass && product.productClass !== "own")
          throw new ConvexError("Use a ficha técnica em um produto de fabricação própria.");
        const components = origin.components;
        if (!validMilli(origin.yieldMilli, scope.measure, 1) || components.length === 0 || components.length > 40 ||
            new Set(components.map(component => component.productId)).size !== components.length)
          throw new ConvexError("Informe o rendimento e adicione componentes diferentes à ficha.");
        for (const row of components) {
          const item = await ctx.db.get(row.productId);
          if (!item || row.productId === scope.productId || !positiveInteger(row.quantityMilli))
            throw new ConvexError("Confira o produto e a quantidade de cada componente.");
          if ((item.saleUnit ?? "unidade") !== row.measure)
            throw new ConvexError("A unidade de um componente mudou. Remova e selecione o item novamente.");
          if (row.usableMilli !== undefined && (!positiveInteger(row.usableMilli) || row.usableMilli > row.quantityMilli))
            throw new ConvexError("A parte aproveitável deve caber na quantidade bruta.");
          if (row.packaging && (row.measure !== "unidade" || !validMilli(row.quantityMilli, row.measure, 1) ||
            resolveProductClass(item) !== "supply" || row.usableMilli !== undefined))
            throw new ConvexError("Cadastre o sachê ou a embalagem como insumo em unidades inteiras.");
          if (row.packaging && scope.measure === "unidade" && row.quantityMilli % origin.yieldMilli !== 0)
            throw new ConvexError("Informe uma quantidade inteira de sachês ou embalagens para cada unidade produzida.");
        }
        const previousRecipe = await recipe(ctx, scope);
        const fields = { yieldMilli: origin.yieldMilli, components, at, actorId, version: (previousRecipe?.version ?? 0) + 1 };
        if (previousRecipe) await ctx.db.patch(previousRecipe._id, fields);
        else await ctx.db.insert("productUnitRecipes", { ...scope, ...fields });
        break;
      }
      case "reference": {
        if (!positiveInteger(origin.cents)) throw new ConvexError("Informe um custo de referência válido.");
        const previousProfile = await profile(ctx, scope);
        const fields = { referenceCents: origin.cents, referenceRevision: (previousProfile?.referenceRevision ?? 0) + 1 };
        if (previousProfile) await ctx.db.patch(previousProfile._id, fields);
        else await ctx.db.insert("productUnitCostProfiles", { ...scope, ...fields });
      }
    }
    await ctx.db.insert("productUnitCostHistory", {
      ...scope, actorId, at, source: origin.kind, before: JSON.stringify(previous), after: JSON.stringify({ ...origin, purchaseEntryId }),
    });
    return null;
  },
});
