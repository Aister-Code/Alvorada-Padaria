import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import type { BasketOrder } from "../operations/basketContracts";
import { effectiveReceipt } from "../operations/changesHelpers";
import { allocateCents } from "../operations/accountingContracts";
import {
  orderPlan,
  stockLineKey,
  type StockOrderLine,
} from "../stock/orderUsage";

export const unitKeys = ["matriz", "filial-1"] as const;
const operationalDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Manaus",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export const localDay = (at: number) => operationalDate.format(at);
export const utcDay = (day: string) => Date.parse(`${day}T00:00:00Z`);
export const dayAt = (day: string) => utcDay(day) + 14_400_000;
export const dayMs = 86_400_000;
export const nextMonth = (month: string) =>
  new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 1))
    .toISOString()
    .slice(0, 7);
export const validDay = (day: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(day) &&
  Number.isFinite(utcDay(day)) &&
  new Date(utcDay(day)).toISOString().slice(0, 10) === day;
export const validMonth = (month: string) => validDay(`${month}-01`);
export const safeCents = (value: number) =>
  Number.isSafeInteger(value) && value >= 0 ? value : 0;
export const distribute = (value: number, weights: number[]) =>
  allocateCents(Math.abs(value), weights.map(safeCents)).map(
    (cents) => cents * Math.sign(value),
  );

export function commissionKey(
  target: Doc<"commercialCommissionRules">["target"],
) {
  return target.kind === "operator"
    ? `operator:${target.operatorId}`
    : `sector:${target.sector}`;
}
export function ruleFor(ctx: QueryCtx, unit: string, key: string, day: string) {
  return ctx.db
    .query("commercialCommissionRules")
    .withIndex("by_target", (q) =>
      q.eq("unit", unit).eq("key", key).lte("starts", day),
    )
    .order("desc")
    .first();
}

export async function purchasedCost(
  ctx: QueryCtx,
  unit: string,
  productId: Id<"products">,
  measure: "unidade" | "kg",
  quantityMilli: number,
  at: number,
) {
  const entry = await ctx.db
    .query("productUnitPurchaseEntries")
    .withIndex("by_unit_product_measure_at", (q) =>
      q
        .eq("unit", unit)
        .eq("productId", productId)
        .eq("measure", measure)
        .lte("at", at),
    )
    .order("desc")
    .first();
  if (!entry || entry.quantityMilli <= 0) return undefined;
  const cents = Math.round(
    (entry.totalCents * quantityMilli) / entry.quantityMilli,
  );
  return Number.isSafeInteger(cents) && cents >= 0 ? cents : undefined;
}

export async function captureSaleResults(
  ctx: QueryCtx,
  unit: string,
  order: BasketOrder,
  lines: StockOrderLine[],
  at: number,
  confirmedCents: number | undefined,
): Promise<Doc<"saleConfirmations">["results"]> {
  if (
    confirmedCents === undefined ||
    !Number.isSafeInteger(confirmedCents) ||
    confirmedCents < 0
  )
    return undefined;
  const day = localDay(at);
  let sellerId: Id<"operators"> | undefined, sellerName: string | undefined;
  let delivery = 0;
  if (order.kind === "presencial") {
    const pedido = await ctx.db.get(order.pedidoId);
    sellerId = pedido?.operadorAberturaId;
    sellerName = pedido?.operadorAberturaNomeSnapshot;
    delivery = pedido?.fulfillmentAdjustment?.amountCents ?? 0;
  } else {
    const request = await ctx.db.get(order.requestId);
    if (request) delivery = effectiveReceipt(request).delivery.amountCents;
  }
  const weights = lines.map((line) => safeCents(line.grossCents));
  const gross = weights.reduce((sum, value) => sum + value, 0);
  const goods = Math.min(gross, Math.max(0, confirmedCents - delivery));
  const allocations = distribute(goods, weights);
  const individual = sellerId
    ? await ruleFor(ctx, unit, `operator:${sellerId}`, day)
    : null;
  const { plan } = await orderPlan(ctx, unit, order, lines);
  const costs = new Map<
    string,
    { missing: boolean; total: number; packaging: number }
  >();
  for (const use of plan.uses) {
    const current = costs.get(use.itemKey) ?? {
      missing: false,
      total: 0,
      packaging: 0,
    };
    const cents = await purchasedCost(
      ctx,
      unit,
      use.productId,
      use.measure,
      use.quantityMilli,
      at,
    );
    if (cents === undefined) current.missing = true;
    else {
      current.total += cents;
      if (use.packaging) current.packaging += cents;
    }
    costs.set(use.itemKey, current);
  }
  const items = [];
  for (const [index, line] of lines.entries()) {
    const itemKey = await stockLineKey(order, line.itemId);
    const product = await ctx.db.get(line.productId);
    const sector = product?.commercialSector;
    const categoryKey =
      line.categoryKey ??
      (product?.categoryId ? `category:${product.categoryId}` : undefined);
    const rule = sellerId
      ? (individual ??
        (sector ? await ruleFor(ctx, unit, `sector:${sector}`, day) : null))
      : null;
    const cost = costs.get(itemKey);
    const verified = cost && !cost.missing && plan.issues.length === 0;
    items.push({
      itemKey,
      productId: line.productId,
      categoryKey,
      sector,
      quantityMilli: Math.round(line.quantity * 1000),
      grossCents: weights[index],
      netCents: allocations[index],
      ...(verified && {
        costCents: cost.total,
        packagingCents: cost.packaging,
      }),
      ruleId: rule?._id,
    });
  }
  return { sellerId, sellerName, confirmedCents, items };
}
