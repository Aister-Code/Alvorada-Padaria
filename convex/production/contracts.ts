import { v, type Infer } from "convex/values";

export const productionStation = v.union(
  v.literal("tradicionais"),
  v.literal("artesanais"),
  v.literal("pizzas"),
  v.literal("padaria"),
  v.literal("montador"),
  v.literal("separacao"),
);
export type ProductionStation = Infer<typeof productionStation>;
export const stationNames: Record<ProductionStation, string> = {
  tradicionais: "Tradicionais",
  artesanais: "Artesanais",
  pizzas: "Pizzas",
  padaria: "Padaria · Encomendas",
  montador: "Montador",
  separacao: "Separação",
};
// Legacy Montador facts remain readable, but new assignments use the approved posts.
export const allStations: ProductionStation[] = (
  Object.keys(stationNames) as ProductionStation[]
).filter((station) => station !== "montador");
export function stationSector(station: ProductionStation) {
  return station === "separacao"
    ? ("atendimento" as const)
    : ("cozinha" as const);
}
// Classification is explicit catalogue metadata, never a guess from product names.
export function productionStationFor(
  product: { subcategory?: string; origin?: string; productionSector?: string },
  category: { slug: string },
  bakeryEncomenda = false,
): ProductionStation | null {
  if (bakeryEncomenda && category.slug === "padaria") return "padaria";
  let station: ProductionStation | null = null;
  if (category.slug === "pizzas") station = "pizzas";
  if (category.slug === "lanches")
    station =
      product.subcategory === "Tradicionais"
        ? "tradicionais"
        : product.subcategory === "Hambúrgueres Artesanais"
          ? "artesanais"
          : null;
  if (["porcoes", "caldos"].includes(category.slug)) station = "tradicionais";
  if (["padaria", "conveniencia"].includes(category.slug))
    station = "separacao";
  if (category.slug === "bebidas")
    station =
      product.subcategory === "Sucos"
        ? "tradicionais"
        : product.origin === "revendido"
          ? "separacao"
          : null;
  return station &&
    (!product.productionSector ||
      product.productionSector === stationSector(station))
    ? station
    : null;
}
