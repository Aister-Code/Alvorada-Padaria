import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import { ConvexError } from "convex/values";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole } from "../auth/rolePermissions";

export type StockMeasure = Doc<"stockBalances">["measure"];
export type StockItem = Pick<Doc<"stockBalances">, "productId" | "measure">;
type BalanceScope = StockItem & { unit: string };
type Movement = Omit<Doc<"stockMovements">, "_id" | "_creationTime">;

export function stockControl(ctx: QueryCtx, unit: string) {
  return ctx.db.query("stockControls").withIndex("by_unit", q => q.eq("unit", unit)).unique();
}

export function stockBalance(ctx: QueryCtx, { unit, productId, measure }: BalanceScope) {
  return ctx.db.query("stockBalances").withIndex("by_item", q =>
    q.eq("unit", unit).eq("productId", productId).eq("measure", measure)).unique();
}

export function validMilli(value: number, measure: StockMeasure, minimum = 0) {
  return Number.isSafeInteger(value) && value >= minimum && value <= 1_000_000_000 &&
    (measure !== "unidade" || value % 1000 === 0);
}

export function actorFact(actor: Doc<"operators">, at = Date.now()) {
  return { at, actor: { operatorId: actor._id, name: actor.name, role: actor.role } };
}

export async function requireStockAccess(ctx: QueryCtx, { credential, unit }: { credential: string; unit: string }) {
  const session = await resolveOperatorSession(ctx, credential);
  if (!session || !unit || unit === "*" || (!session.units.includes(unit) && !session.units.includes("*")) ||
    !hasOperationalRole(session.operator, ["gerente", "estoque"], unit))
    throw new ConvexError("Você não tem acesso ao estoque desta unidade.");
  return session.operator;
}

export async function assertStockItem(ctx: QueryCtx, item: StockItem) {
  const product = await ctx.db.get(item.productId);
  if (!product || (product.saleUnit ?? "unidade") !== item.measure)
    throw new ConvexError("Confira a unidade de medida no cadastro do item.");
  return product;
}

export async function postStockMovement(ctx: MutationCtx, movement: Movement) {
  const prior = await ctx.db.query("stockMovements").withIndex("by_key", q =>
    q.eq("unit", movement.unit).eq("key", movement.key)).unique();
  if (prior) return prior._id;
  const { unit, productId, measure, deltaMilli } = movement;
  const balance = await stockBalance(ctx, { unit, productId, measure });
  const quantityMilli = (balance?.quantityMilli ?? 0) + deltaMilli;
  if (!Number.isSafeInteger(quantityMilli) || !Number.isSafeInteger(deltaMilli))
    throw new ConvexError("O movimento excede o limite de quantidade.");
  const revision = (balance?.revision ?? 0) + 1;
  if (balance) await ctx.db.patch(balance._id, { quantityMilli, revision });
  else await ctx.db.insert("stockBalances", { unit, productId, measure, quantityMilli, revision });
  return ctx.db.insert("stockMovements", movement);
}
