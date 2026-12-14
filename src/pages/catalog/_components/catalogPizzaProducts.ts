import type { Product } from "./ProductSheet";
import {
  getPizzaKey,
  type PizzaFlavorChoice,
  type PizzaFlavorKind as PizzaKind,
} from "./pizzaBuilderUtils";
type PizzaFlavorWithKind = PizzaFlavorChoice & { pizzaKind: PizzaKind };

const normalizeText = (value: string | undefined) =>
  (value ?? "")
    .replace(/PÃ£/g, "Pã")
    .replace(/FrancÃªs/g, "Francês")
    .replace(/HambÃºrguer/g, "Hambúrguer")
    .replace(/SanduÃ­che/g, "Sanduíche")
    .replace(/PorÃ§Ã£o/g, "Porção")
    .replace(/Ãgua/g, "Água")
    .replace(/gÃ¡s/g, "gás")
    .replace(/CafÃ©/g, "Café")
    .replace(/GuaranÃ¡/g, "Guaraná")
    .replace(/MÃ©dia/g, "Média")
    .replace(/PreÃ§o/g, "Preço")
    .replace(/ObservaÃ§Ã£o/g, "Observação")
    .replace(/ConveniÃªncia/g, "Conveniência");

const normalizeKey = (value: string) =>
  normalizeText(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const isManagerPizzaProductType = (value?: string) => {
  if (!value) return false;
  const normalized = normalizeKey(value).replace(/[\s-]+/g, "_");
  return (
    normalized === "pizza" ||
    normalized === "pizzaria" ||
    normalized.startsWith("pizza_")
  );
};

export const isPizzaProduct = (product: Product) => {
  const normalizedName = normalizeKey(product.name);
  const managerMarkedAsPizza = [
    product.productType,
    product.catalogProductType,
    product.productKind,
  ].some(isManagerPizzaProductType);
  return (
    managerMarkedAsPizza ||
    Boolean(product.fallbackConfiguration?.pizzaConfiguration) ||
    Boolean(
      product.options?.some((option) => option.optionType === "pizza_tamanho"),
    ) ||
    normalizedName.includes("pizza") ||
    product.documentKey?.includes("PIZ") === true
  );
};

export type PizzaNameContext = "category" | "general";

/** Presentation only: never rewrite the product or its checkout identity. */
export const pizzaDisplayName = (name: string, context: PizzaNameContext) => {
  const label = normalizeText(name);
  return context === "general" && !/\bpizza\b/i.test(label)
    ? `Pizza ${label}`
    : label;
};

export const operationalProductDisplayName = (product: Product) =>
  isPizzaProduct(product)
    ? pizzaDisplayName(product.name, "general")
    : product.name;

const getFallbackPizzaFlavors = (product: Product): PizzaFlavorChoice[] =>
  (product.fallbackConfiguration?.pizzaFlavors ?? []).map((flavor) => ({
    _id: flavor._id ?? product._id,
    documentKey: flavor.documentKey,
    name: flavor.name,
    description:
      flavor.documentKey === product.documentKey ? product.description : "",
    imageUrl:
      flavor.documentKey === product.documentKey ? product.imageUrl : "",
    options: flavor.options,
    price: product.price,
    basePrice: product.basePrice,
    priceFrom: product.priceFrom,
    fallbackConfiguration: product.fallbackConfiguration,
    catalogPizzaKind: product.catalogPizzaKind,
  }));

export const buildPizzaFlavorChoices = (products: Product[]) => {
  const choices = new Map<string, PizzaFlavorChoice>();
  for (const product of products.filter(isPizzaProduct)) {
    choices.set(getPizzaKey(product), product);
    for (const flavor of getFallbackPizzaFlavors(product)) {
      choices.set(getPizzaKey(flavor), {
        ...choices.get(getPizzaKey(flavor)),
        ...flavor,
        imageUrl: choices.get(getPizzaKey(flavor))?.imageUrl || flavor.imageUrl,
        description:
          choices.get(getPizzaKey(flavor))?.description || flavor.description,
      });
    }
  }
  return Array.from(choices.values());
};

const getPizzaKind = (
  flavor: Pick<
    PizzaFlavorChoice,
    | "name"
    | "description"
    | "documentKey"
    | "catalogPizzaKind"
    | "fallbackConfiguration"
  >,
): PizzaKind => {
  const registeredKind =
    flavor.catalogPizzaKind ??
    flavor.fallbackConfiguration?.pizzaConfiguration?.pizzaKind;
  if (registeredKind === "doce") return "sweet";
  if (registeredKind === "salgada") return "savory";
  const haystack = normalizeKey(
    [flavor.name, flavor.description, flavor.documentKey]
      .filter(Boolean)
      .join(" "),
  );
  const sweetHints = [
    "doce",
    "chocolate",
    "brigadeiro",
    "banana",
    "nutella",
    "morango",
    "prestigio",
    "romeu",
    "goiabada",
    "leite condensado",
  ];
  return sweetHints.some((hint) => haystack.includes(normalizeKey(hint)))
    ? "sweet"
    : "savory";
};

export const withPizzaKind = (
  flavors: PizzaFlavorChoice[],
): PizzaFlavorWithKind[] =>
  flavors.map((flavor) => ({
    ...flavor,
    pizzaKind: getPizzaKind(flavor),
  }));
