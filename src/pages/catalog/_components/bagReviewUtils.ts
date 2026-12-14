import type { Product } from "./ProductSheet";
import { getPizzaKey } from "./pizzaBuilderUtils";

type BagComposition = { label?: string; description: string };
type BagReviewSection = {
  label: string;
  description?: string;
  additions: string[];
  removals: string[];
};

function comparableText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function usefulComposition(
  name: string,
  description?: string,
): string | undefined {
  const text = description?.trim();
  if (!text) return undefined;
  const comparable = comparableText(text);
  // The current juice descriptions describe alternatives, not a confirmed recipe.
  if (
    !comparable ||
    comparable === comparableText(name) ||
    /^natural(?:\s|$)/.test(comparable)
  )
    return undefined;
  return text;
}

export function getBagComposition(product: Product): BagComposition[] {
  const pizza = product.cartPizzaSelection;
  if (pizza) {
    const keys =
      pizza.mode === "double"
        ? [pizza.flavor1Key, pizza.flavor2Key]
        : [pizza.flavor1Key];
    return keys.flatMap((key, index) => {
      const flavor = pizza.availableFlavors.find(
        (choice) => getPizzaKey(choice) === key,
      );
      if (!flavor) return [];
      const description = usefulComposition(flavor.name, flavor.description);
      return description
        ? [
            {
              label:
                pizza.mode === "double"
                  ? `${index + 1}ª metade · ${flavor.name.replace(/^Pizza\s+/i, "")}`
                  : undefined,
              description,
            },
          ]
        : [];
    });
  }
  const description = usefulComposition(product.name, product.description);
  return description ? [{ description }] : [];
}

export function getBagReviewSections(product: Product): BagReviewSection[] {
  const sections = product.cartReview?.sections ?? [];
  const pizza = product.cartPizzaSelection;
  if (!pizza || pizza.mode !== "double") return sections;

  const composition = getBagComposition(product);
  const consumed = new Set<number>();
  const halves = [pizza.flavor1Key, pizza.flavor2Key].flatMap((key, index) => {
    const prefix = `${index + 1}ª metade · `;
    const flavor = pizza.availableFlavors.find(
      (choice) => getPizzaKey(choice) === key,
    );
    const matching = sections.filter((section, sectionIndex) => {
      if (!section.label.startsWith(prefix)) return false;
      consumed.add(sectionIndex);
      return true;
    });
    const label = flavor
      ? `${prefix}${flavor.name.replace(/^Pizza\s+/i, "")}`
      : matching[0]?.label;
    if (!label) return [];
    const description = composition.find(
      (part) => part.label === label,
    )?.description;
    const additions = matching.flatMap((section) => section.additions);
    const removals = matching.flatMap((section) => section.removals);
    if (!description && additions.length === 0 && removals.length === 0)
      return [];
    return [{ label, description, additions, removals }];
  });

  return [
    ...halves,
    ...sections.filter(
      (section, index) =>
        !consumed.has(index) &&
        (section.additions.length > 0 || section.removals.length > 0),
    ),
  ];
}
