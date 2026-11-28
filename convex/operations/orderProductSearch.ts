import type { QueryCtx, MutationCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import type { BasketOrder } from "./basketContracts";
import type { BagResolvedItem } from "../catalog/bagContracts";
import { currentReceipt } from "../catalog/requests";
import { normalizeSearchText, rankNameMatch } from "../textSearch";

type SearchProduct = { name: string; aliases: string[] };

export function catalogOrderSearchProduct(
  item: BagResolvedItem,
): SearchProduct {
  return {
    name: item.name,
    aliases: [
      item.name,
      [item.name, item.option?.label, item.legacySizeLabel]
        .filter(Boolean)
        .join(" "),
      ...(item.pizza?.flavors.map((flavor) => flavor.name) ?? []),
    ],
  };
}

export function presencialOrderSearchProduct(
  item: Doc<"itensPedido">,
): SearchProduct {
  const configured = item.configurationSnapshot;
  const legacy = item.catalogSnapshot;
  return {
    name: item.nomeProdutoSnapshot,
    aliases: [
      item.nomeProdutoSnapshot,
      [
        item.nomeProdutoSnapshot,
        configured?.option?.label ?? legacy?.selectedOption?.label,
      ]
        .filter(Boolean)
        .join(" "),
      ...(configured?.pizza?.flavors.map((flavor) => flavor.name) ?? []),
      ...(legacy?.pizzaConfiguration
        ? [
            legacy.pizzaConfiguration.firstFlavorNameSnapshot,
            legacy.pizzaConfiguration.secondFlavorNameSnapshot ?? "",
          ]
        : []),
    ],
  };
}

/** Caller retains its existing authorization. Search facts use saved snapshots, never live catalog names. */
export async function readOrderSearchProducts(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  order: BasketOrder,
  historical = false,
): Promise<SearchProduct[]> {
  if (order.kind === "catalog") {
    const row = await ctx.db.get(order.requestId);
    if (!row || row.unit !== unit) return [];
    const saved = currentReceipt(row).bag.items;
    const bags: readonly BagResolvedItem[][] = historical
      ? [saved, row.bag.items]
      : [saved];
    return bags.flatMap((items) => items.map(catalogOrderSearchProduct));
  }
  const row = await ctx.db.get(order.pedidoId);
  if (!row || row.unit !== unit) return [];
  const items = await ctx.db
    .query("itensPedido")
    .withIndex("by_pedido", (q) => q.eq("pedidoId", order.pedidoId))
    .collect();
  return items
    .filter(
      (item) =>
        item.unit === unit && (historical || item.statusEntidade === "ativo"),
    )
    .map(presencialOrderSearchProduct);
}

/** Numeric identifiers keep their exact contact/protocol rules. */
export function matchOrderProducts(
  products: readonly SearchProduct[],
  search: string,
) {
  const term = normalizeSearchText(search);
  if (!/[a-z]/.test(term)) return null;
  let best: { product: string; rank: number } | null = null;
  for (const product of products)
    for (const alias of product.aliases) {
      if (!alias.trim()) continue;
      const rank = rankNameMatch(alias, term);
      if (rank !== null && (!best || rank < best.rank))
        best = { product: product.name, rank };
    }
  return best;
}
