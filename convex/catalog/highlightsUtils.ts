import { v, type Infer } from "convex/values";
import {
  getDaypartHighlights,
  type CatalogDaypart,
  type CatalogMerchandising,
} from "./merchandisingUtils";

export const categoryLimitValidator = v.object({
  categoryId: v.id("categories"),
  limit: v.number(),
});
export const manualTagValidator = v.object({
  productId: v.id("products"),
  tag: v.union(v.literal("promocao"), v.literal("novidade")),
});
export const highlightsConfigValidator = v.object({
  mode: v.union(v.literal("demo"), v.literal("live")),
  startedAt: v.optional(v.string()),
  categoryLimits: v.array(categoryLimitValidator),
  manualTags: v.array(manualTagValidator),
});
export type ManualHighlightTag = "promocao" | "novidade";
export type HighlightTag =
  ManualHighlightTag | "maisPedido" | "deSempre" | "feitoNaHora";
export type HighlightSelection = {
  productId: string;
  tag: HighlightTag | null;
};
export type HighlightsConfig = {
  mode: "demo" | "live";
  startedAt?: string;
  categoryLimits: { categoryId: string; limit: number }[];
  manualTags: { productId: string; tag: ManualHighlightTag }[];
};
export type PublicHighlights = HighlightsConfig & {
  categories: {
    categoryId: string;
    name: string;
    productCount: number;
    limit: number;
    maximum: number;
  }[];
  day: HighlightSelection[];
  night: HighlightSelection[];
};
export const initialHighlights: Infer<typeof highlightsConfigValidator> = {
  mode: "demo",
  categoryLimits: [],
  manualTags: [],
};
export const getCategoryHighlightMaximum = (count: number) =>
  count === 0 ? 0 : count < 5 ? 1 : 2;

type HighlightProduct = {
  _id: string;
  categoryId: string;
  documentKey?: string;
  featured?: boolean;
};
// Demonstrative labels are explicit, and never serve as sales evidence.
const demoTags: Record<string, HighlightTag> = {
  "CATALOG-ALVORADA:PRODUCT:LAN-016": "maisPedido",
  "CATALOG-ALVORADA:PRODUCT:ART-002": "maisPedido",
  "CATALOG-ALVORADA:PRODUCT:PIZ-S-004": "deSempre",
  "CATALOG-ALVORADA:PRODUCT:PIZ-S-007": "maisPedido",
  "CATALOG-ALVORADA:PRODUCT:POR-004": "maisPedido",
};

export function buildHighlightSelection(
  products: readonly HighlightProduct[],
  merchandising: CatalogMerchandising,
  daypart: CatalogDaypart,
  config: HighlightsConfig,
  limits: ReadonlyMap<string, number>,
  quantities: ReadonlyMap<string, number>,
): HighlightSelection[] {
  const demo = getDaypartHighlights(products, merchandising, daypart);
  const manual = new Map(
    config.manualTags.map((item) => [item.productId, item.tag]),
  );
  const tagged = products.filter((product) => manual.has(product._id));
  const ranked = products
    .map((product, order) => ({
      product,
      order,
      quantity: quantities.get(product._id) ?? 0,
    }))
    .filter((item) => item.quantity > 0)
    .sort((a, b) => b.quantity - a.quantity || a.order - b.order)
    .map((item) => item.product);
  const categoriesWithHistory = new Set(
    ranked.map((product) => product.categoryId),
  );
  const categoriesWithManualTags = new Set(
    tagged.map((product) => product.categoryId),
  );
  const candidates =
    config.mode === "demo"
      ? [...tagged, ...demo]
      : [
          ...tagged,
          ...ranked,
          ...demo.filter(
            (product) =>
              !categoriesWithHistory.has(product.categoryId) &&
              !categoriesWithManualTags.has(product.categoryId),
          ),
        ];
  const seen = new Set<string>();
  const used = new Map<string, number>();
  return candidates.flatMap((product) => {
    const count = used.get(product.categoryId) ?? 0;
    if (seen.has(product._id) || count >= (limits.get(product.categoryId) ?? 0))
      return [];
    seen.add(product._id);
    used.set(product.categoryId, count + 1);
    const tag =
      manual.get(product._id) ??
      (config.mode === "live"
        ? (quantities.get(product._id) ?? 0) > 0
          ? "maisPedido"
          : null
        : (demoTags[product.documentKey ?? ""] ?? null));
    return [{ productId: product._id, tag }];
  });
}

type SoldItem = {
  produtoId: string;
  quantidade: number;
  statusEntidade: string;
  catalogSnapshot?: {
    pizzaConfiguration?: {
      firstFlavorProductId?: string;
      firstFlavorDocumentKey: string;
      secondFlavorProductId?: string;
      secondFlavorDocumentKey?: string;
    };
  };
};
export function addSoldItemQuantities(
  quantities: Map<string, number>,
  item: SoldItem,
  idsByDocumentKey: ReadonlyMap<string, string>,
) {
  if (
    item.statusEntidade !== "ativo" ||
    !Number.isFinite(item.quantidade) ||
    item.quantidade <= 0
  )
    return;
  const pizza = item.catalogSnapshot?.pizzaConfiguration;
  const hasSecondFlavor = Boolean(
    pizza?.secondFlavorProductId || pizza?.secondFlavorDocumentKey,
  );
  const add = (id: string | undefined, quantity: number) => {
    if (id) quantities.set(id, (quantities.get(id) ?? 0) + quantity);
  };
  if (pizza && hasSecondFlavor) {
    add(
      pizza.firstFlavorProductId ??
        idsByDocumentKey.get(pizza.firstFlavorDocumentKey) ??
        item.produtoId,
      item.quantidade / 2,
    );
    add(
      pizza.secondFlavorProductId ??
        idsByDocumentKey.get(pizza.secondFlavorDocumentKey ?? ""),
      item.quantidade / 2,
    );
  } else add(item.produtoId, item.quantidade);
}
