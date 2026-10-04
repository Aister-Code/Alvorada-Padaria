import type { Product } from "./ProductSheet";

type ProductEditIdentity = Pick<
  Product,
  "documentKey" | "productType" | "catalogProductType" | "productKind"
>;

const typeTitles: Record<string, string> = {
  lanche: "Editar lanche",
  lanches: "Editar lanche",
  pizza: "Editar pizza",
  pizzas: "Editar pizza",
  pizzaria: "Editar pizza",
  caldo: "Editar caldo",
  caldos: "Editar caldo",
  porcao: "Editar porção",
  porcoes: "Editar porção",
  bebida: "Editar bebida",
  bebidas: "Editar bebida",
};

const documentTitles: Record<string, string> = {
  LAN: "Editar lanche",
  ART: "Editar lanche",
  "PIZ-S": "Editar pizza",
  "PIZ-D": "Editar pizza",
  CAL: "Editar caldo",
  POR: "Editar porção",
  SUC: "Editar bebida",
  BEB: "Editar bebida",
  CER: "Editar bebida",
};

export function getProductEditTitle(
  product: ProductEditIdentity,
  hasPizzaConfiguration = false,
): string {
  for (const value of [
    product.productType,
    product.catalogProductType,
    product.productKind,
  ]) {
    if (!value) continue;
    const type = value
      .trim()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[\s-]+/g, "_");
    if (type.startsWith("pizza_")) return "Editar pizza";
    if (Object.hasOwn(typeTitles, type)) return typeTitles[type];
  }

  if (hasPizzaConfiguration) return "Editar pizza";
  const group = product.documentKey?.match(
    /^CATALOG-ALVORADA:PRODUCT:(LAN|ART|PIZ-[SD]|CAL|POR|SUC|BEB|CER)-\d{3}$/,
  )?.[1];
  return group ? documentTitles[group] : "Editar produto";
}
