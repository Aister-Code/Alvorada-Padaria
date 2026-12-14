import type { DatabaseReader } from "../_generated/server";
import type { Id } from "../_generated/dataModel";

/** Public channels must carry the same authoritative choices, without guessing from names. */
export async function publicProductPresentation(
  ctx: { db: DatabaseReader },
  productId: Id<"products">,
  price: number | undefined,
): Promise<{
  price?: number;
  hasCustomizations?: boolean;
  catalogPizzaKind?: "salgada" | "doce";
}> {
  const [pizza, groupLinks, upgradeLinks] = await Promise.all([
    ctx.db
      .query("pizzaConfigurations")
      .withIndex("by_product", (q) => q.eq("productId", productId))
      .first(),
    ctx.db
      .query("productComplementGroups")
      .withIndex("by_product_active_order", (q) =>
        q.eq("productId", productId).eq("active", true),
      )
      .collect(),
    ctx.db
      .query("productUpgrades")
      .withIndex("by_product_active_order", (q) =>
        q.eq("productId", productId).eq("active", true),
      )
      .collect(),
  ]);
  const [groups, upgrades] = await Promise.all([
    Promise.all(groupLinks.map((link) => ctx.db.get(link.groupId))),
    Promise.all(upgradeLinks.map((link) => ctx.db.get(link.upgradeId))),
  ]);
  return {
    price,
    hasCustomizations:
      groups.some((group) => group?.active) ||
      upgrades.some((upgrade) => upgrade?.active),
    ...(pizza?.active ? { catalogPizzaKind: pizza.pizzaKind } : {}),
  };
}
