import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { ConvexError } from "convex/values";
import { effectiveReceipt } from "../operations/changesHelpers";
import { dispatchKey } from "../operations/dispatchContracts";
import type { BasketOrder } from "../operations/basketContracts";
import { resolveProductClass } from "../catalog/productClassContracts";
import { normalizeSearchText } from "../textSearch";
import { postStockMovement, stockBalance, stockControl } from "./ledger";

type Plan = Pick<Doc<"stockOrderPlans">, "signature" | "uses" | "issues" | "recipes" | "packagingItemKeys">;
export type StockOrderLine = {
  itemId: string; productId: Id<"products">; quantity: number; note: string;
  saleUnit?: "unidade" | "kg"; flavors?: Id<"products">[];
  grossCents: number; categoryKey?: string;
};
type Line = StockOrderLine;

export async function stockOrderLines(ctx: QueryCtx, unit: string, order: BasketOrder): Promise<Line[]> {
  if (order.kind === "catalog") {
    const row = await ctx.db.get(order.requestId);
    if (!row || row.unit !== unit || row.cancelled) return [];
    return effectiveReceipt(row).bag.items.map(item => ({
      itemId: item.itemKey, productId: item.productId, quantity: item.quantity, note: item.note,
      grossCents: item.totalCents, categoryKey: `category:${item.categoryId}`,
      saleUnit: item.saleUnit, flavors: item.pizza?.flavors.map(flavor => flavor.id),
    }));
  }
  const row = await ctx.db.get(order.pedidoId);
  if (!row || row.unit !== unit || row.adjustmentCancelled || row.statusEntidade !== "ativo") return [];
  const items = await ctx.db.query("itensPedido").withIndex("by_pedido", q => q.eq("pedidoId", row._id)).collect();
  return items.filter(item => item.unit === unit && item.statusEntidade === "ativo").map(item => {
    const legacy = item.catalogSnapshot?.pizzaConfiguration;
    const flavors = item.configurationSnapshot?.pizza?.flavors.map(flavor => flavor.id) ??
      (legacy?.firstFlavorProductId && legacy?.secondFlavorProductId ? [legacy.firstFlavorProductId, legacy.secondFlavorProductId] : undefined);
    return { itemId: item._id, productId: item.produtoId, quantity: item.quantidade,
      grossCents: Math.round(item.subtotal * 100),
      categoryKey: item.configurationSnapshot?.categoryId ? `category:${item.configurationSnapshot.categoryId}` : undefined,
      note: [row.observacoes, item.observacaoItem, item.configurationSnapshot?.note, item.catalogSnapshot?.customerNote].filter(Boolean).join(" · "),
      saleUnit: item.configurationSnapshot?.saleUnit ?? item.catalogSnapshot?.saleUnit, flavors };
  });
}

function digest(text: string) {
  return crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)).then(buffer =>
    Array.from(new Uint8Array(buffer), byte => byte.toString(16).padStart(2, "0")).join(""));
}

export function stockLineKey(order: BasketOrder, key: string) {
  return order.kind === "catalog" ? digest(key) : Promise.resolve(key);
}

function declinedPackaging(note: string, product: string) {
  const name = normalizeSearchText(product), observation = normalizeSearchText(note);
  return (/\bmaionese\b/.test(name) && /\bsem maionese\b/.test(observation)) ||
    (/\b(ketchup|catchup)\b/.test(name) && /\bsem (ketchup|catchup)\b/.test(observation));
}

function scaled(quantity: number, input: number, yieldMilli: number, divisor: number, whole: boolean) {
  const numerator = BigInt(quantity) * BigInt(input);
  const denominator = BigInt(yieldMilli) * BigInt(divisor) * (whole ? 1000n : 1n);
  return Number(whole ? ((numerator + denominator - 1n) / denominator) * 1000n : (numerator + denominator / 2n) / denominator);
}

async function buildPlan(ctx: QueryCtx, unit: string, order: BasketOrder, lines: Line[], signature: string): Promise<Plan> {
  const uses: Plan["uses"] = [], issues = new Set<string>(), recipes = new Map<Id<"products">, number>();
  const packagingItemKeys: string[] = [];
  for (const line of lines) {
    const itemKey = await stockLineKey(order, line.itemId);
    const product = await ctx.db.get(line.productId);
    const quantity = Math.round(line.quantity * 1000);
    const measure = product?.saleUnit ?? "unidade";
    if (!product || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1_000_000_000 ||
      Math.abs(line.quantity * 1000 - quantity) > 0.000001 || (line.saleUnit && line.saleUnit !== measure) ||
      (measure === "unidade" && quantity % 1000 !== 0)) {
      issues.add(`${product?.name ?? "Item fora do cadastro"} · confira a unidade e a quantidade da venda`);
      continue;
    }
    const flavors = line.flavors?.length === 2 ? line.flavors : [line.productId];
    const packaging = new Map<Id<"products">, Plan["uses"][number]>();
    const ingredients = new Map<Id<"products">, Plan["uses"][number]>();
    for (const flavorId of flavors) {
      const flavor = flavorId === product._id ? product : await ctx.db.get(flavorId);
      if (!flavor) { issues.add(`${product.name} · sabor fora do cadastro`); continue; }
      const kind = resolveProductClass(flavor);
      if (flavors.length === 1 && (kind === "resale" || kind === "supply")) {
        uses.push({ itemKey, productId: line.productId, measure, quantityMilli: quantity });
        continue;
      }
      const recipe = await ctx.db.query("productUnitRecipes").withIndex("by_unit_product_measure", q =>
        q.eq("unit", unit).eq("productId", flavor._id).eq("measure", flavor.saleUnit ?? "unidade")).unique();
      if (!recipe) {
        issues.add(`${flavor.name} · ${kind === "own" || flavors.length > 1 ? "ficha técnica faltante" : "classe a revisar"}`);
        continue;
      }
      if (!Number.isSafeInteger(recipe.yieldMilli) || recipe.yieldMilli <= 0) {
        issues.add(`${flavor.name} · rendimento inválido`);
        continue;
      }
      recipes.set(flavor._id, recipe.version);
      if (recipe.components.some(component => component.packaging)) packagingItemKeys.push(itemKey);
      for (const component of recipe.components) {
        const ingredient = await ctx.db.get(component.productId);
        if (!ingredient || (ingredient.saleUnit ?? "unidade") !== component.measure ||
          !Number.isSafeInteger(component.quantityMilli) || component.quantityMilli <= 0) {
          issues.add(`${flavor.name} · confira a unidade dos componentes`);
          continue;
        }
        if (component.packaging && declinedPackaging(line.note, ingredient.name)) continue;
        const amount = scaled(quantity, component.quantityMilli, recipe.yieldMilli, component.packaging ? 1 : flavors.length, component.packaging === true);
        if (!Number.isSafeInteger(amount)) {
          issues.add(`${flavor.name} · quantidade de componente fora do limite`);
          continue;
        }
        if (amount <= 0) continue;
        const target = component.packaging ? packaging : ingredients;
        const previous = target.get(component.productId)?.quantityMilli ?? 0;
        const combined = component.packaging ? Math.max(previous, amount) : previous + amount;
        if (!Number.isSafeInteger(combined)) { issues.add(`${flavor.name} · quantidade acumulada fora do limite`); continue; }
        target.set(component.productId, { itemKey, productId: component.productId, measure: component.measure,
          quantityMilli: combined,
          ...(component.packaging && { packaging: true as const }), recipeVersion: recipe.version });
      }
    }
    uses.push(...ingredients.values(), ...packaging.values());
  }
  return { signature, uses, issues: [...issues], recipes: Array.from(recipes, ([productId, version]) => ({ productId, version })),
    packagingItemKeys: [...new Set(packagingItemKeys)] };
}

export async function orderPlan(ctx: QueryCtx, unit: string, order: BasketOrder, lines?: Line[]) {
  const source = lines ?? await stockOrderLines(ctx, unit, order);
  const stockLines = source.map(({ grossCents: _gross, categoryKey: _category, ...line }) => line);
  const signature = await digest(JSON.stringify(stockLines.sort((a, b) => a.itemId.localeCompare(b.itemId))));
  const orderKey = dispatchKey(order);
  const row = await ctx.db.query("stockOrderPlans").withIndex("by_order", q => q.eq("unit", unit).eq("orderKey", orderKey)).unique();
  const match = row?.signature === signature ? row : null;
  return { orderKey, row, checked: match?.checked, plan: match ?? await buildPlan(ctx, unit, order, source, signature) };
}

export async function packagingReview(ctx: QueryCtx, unit: string, order: BasketOrder) {
  const view = await orderPlan(ctx, unit, order);
  const grouped = new Map<Id<"products">, number>();
  for (const entry of view.plan.uses) {
    if (entry.packaging) grouped.set(entry.productId, (grouped.get(entry.productId) ?? 0) + entry.quantityMilli / 1000);
  }
  const rows = await Promise.all(Array.from(grouped, async ([productId, quantity]) =>
    ({ productId, quantity, name: (await ctx.db.get(productId))?.name ?? "Embalagem cadastrada" })));
  return { rows, confirmed: Boolean(view.checked), fingerprint: await digest(JSON.stringify([view.plan.signature, rows])) };
}

export async function checkStockPackaging(ctx: MutationCtx, unit: string, order: BasketOrder, fingerprint: string, fact: NonNullable<Doc<"stockOrderPlans">["checked"]>) {
  const review = await packagingReview(ctx, unit, order);
  if (!review.rows.length || review.fingerprint !== fingerprint) throw new ConvexError("Os sachês ou embalagens mudaram. Confira novamente.");
  if (review.confirmed) return;
  const { row, plan, orderKey } = await orderPlan(ctx, unit, order);
  const fields = { unit, orderKey, signature: plan.signature, uses: plan.uses, issues: plan.issues,
    recipes: plan.recipes, packagingItemKeys: plan.packagingItemKeys, checked: fact };
  if (row) await ctx.db.replace(row._id, fields);
  else await ctx.db.insert("stockOrderPlans", fields);
}

export async function managedPackagingLines(ctx: QueryCtx, unit: string, order: BasketOrder, keys: string[]) {
  const { plan } = await orderPlan(ctx, unit, order);
  const managed = new Set(plan.packagingItemKeys);
  return new Set((await Promise.all(keys.map(async key => ({ key, managed: managed.has(await stockLineKey(order, key)) }))))
    .filter(row => row.managed).map(row => row.key));
}

export async function applySaleStock(ctx: MutationCtx, unit: string, order: BasketOrder, saleId: Id<"saleConfirmations">, at: number, lines: Line[]) {
  const control = await stockControl(ctx, unit);
  if (control?.openedAt === undefined || at < control.openedAt) return;
  if (await ctx.db.query("stockSaleApplications").withIndex("by_sale", q => q.eq("saleId", saleId)).unique()) return;
  const { plan, row, orderKey } = await orderPlan(ctx, unit, order, lines);
  if (row?.signature !== plan.signature) {
    const fields = { unit, orderKey, signature: plan.signature, uses: plan.uses, issues: plan.issues,
      recipes: plan.recipes, packagingItemKeys: plan.packagingItemKeys };
    if (row) await ctx.db.replace(row._id, fields);
    else await ctx.db.insert("stockOrderPlans", fields);
  }
  const issues = new Set(plan.issues);
  for (const { quantityMilli, packaging, ...item } of plan.uses) {
    const balance = await stockBalance(ctx, { unit, ...item });
    if (!Number.isSafeInteger((balance?.quantityMilli ?? 0) - quantityMilli)) {
      issues.add(`${(await ctx.db.get(item.productId))?.name ?? "Item"} · saldo fora do limite`);
      continue;
    }
    const key = JSON.stringify(["sale", saleId, item.itemKey, item.productId, packaging ?? false]);
    await postStockMovement(ctx, { unit, ...item, key, kind: "sale", deltaMilli: -quantityMilli, at, saleId });
  }
  await ctx.db.insert("stockSaleApplications", { unit, orderKey, saleId, appliedAt: at,
    issues: [...issues], needsReview: issues.size > 0, recipes: plan.recipes });
}
