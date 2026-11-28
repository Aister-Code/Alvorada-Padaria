import { formatSaleQuantity } from "./saleQuantity";
import type { BagResolvedItem } from "./bagContracts";
import type { PreparationProduct } from "./preparationContracts";

const removal = (name: string) =>
  `Sem ${name.charAt(0).toLocaleLowerCase("pt-BR")}${name.slice(1)}`;
export function recipe(
  item: BagResolvedItem,
  compatibility?: { legacyQuantities: boolean },
): PreparationProduct {
  // Only conference fingerprints may request the pre-458 representation.
  const countName = (part: { name: string; quantity: number }) =>
    `${part.quantity > 1 ? `${compatibility?.legacyQuantities ? `${part.quantity}x` : formatSaleQuantity(part.quantity)} ` : ""}${part.name}`;
  const compositions: PreparationProduct["compositions"] = [];
  const sections: PreparationProduct["sections"] = [];
  if (item.pizza) {
    const multiple = item.pizza.flavors.length > 1;
    for (const [index, flavor] of item.pizza.flavors.entries()) {
      const scope = index === 0 ? "flavor1" : "flavor2";
      const label = multiple
        ? `${index + 1}ª metade · ${flavor.name.replace(/^Pizza\s+/i, "")}`
        : "";
      if (!multiple && flavor.description)
        compositions.push({ label: null, description: flavor.description });
      const additions = item.complements
        .filter((p) => p.scope === scope && p.operation === "addition")
        .map(countName);
      const removals = [
        ...flavor.removals.map((p) => removal(p.name)),
        ...item.complements
          .filter((p) => p.scope === scope && p.operation === "removal")
          .map((p) => removal(p.name)),
      ];
      if (multiple || additions.length || removals.length)
        sections.push({
          label,
          description: multiple ? flavor.description || null : null,
          additions,
          removals,
        });
    }
    const global = item.complements.filter((p) => p.scope === "global");
    if (global.length)
      sections.push({
        label: "Pizza inteira",
        description: null,
        additions: global
          .filter((p) => p.operation === "addition")
          .map(countName),
        removals: global
          .filter((p) => p.operation === "removal")
          .map((p) => removal(p.name)),
      });
  } else {
    if (item.description)
      compositions.push({ label: null, description: item.description });
    for (const group of new Set(item.complements.map((p) => p.groupId))) {
      const parts = item.complements.filter((p) => p.groupId === group);
      sections.push({
        label:
          parts[0].operation === "removal" ? "Retiradas" : parts[0].groupName,
        description: null,
        additions: parts
          .filter((p) => p.operation === "addition")
          .map(countName),
        removals: parts
          .filter((p) => p.operation === "removal")
          .map((p) => removal(p.name)),
      });
    }
  }
  if (item.upgrade)
    sections.push({
      label: "Upgrade",
      description: null,
      additions: [item.upgrade.name],
      removals: [],
    });
  return {
    itemKey: item.itemKey,
    productKey: item.productKey,
    name: item.name,
    description: item.description,
    quantity: item.quantity,
    saleUnit: item.saleUnit,
    note: item.note,
    compositions,
    sections,
    size: item.pizza
      ? { P: "Pequena", M: "Média", G: "Grande" }[item.pizza.size]
      : (item.option?.label ?? item.legacySizeLabel),
    sizeLabel:
      item.option && item.option.type !== "tamanho" ? "Opção" : "Tamanho",
    border: item.pizza?.border?.name ?? null,
  };
}
