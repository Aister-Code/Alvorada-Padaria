import type { Doc } from "../_generated/dataModel";
import { recipe } from "../catalog/preparationRecipe";
import { formatPaymentCents as money } from "./financeContracts";
import { formatSaleQuantity } from "../catalog/saleQuantity";

export function changeRequestTitle(
  change: Pick<
    Doc<"orderChanges">,
    "input" | "previousItems" | "items" | "previousTotalCents" | "totalCents"
  >,
  {
    includeTotals = true,
    itemSummary,
  }: { includeTotals?: boolean; itemSummary?: string } = {},
) {
  if (change.input?.fulfillment)
    return change.input.fulfillment.fulfillment === "delivery"
      ? "Alterar para entrega"
      : "Alterar para retirada";
  const itemNames = [
    ...new Set(
      change.items.filter((item) => item.quantity > 0).map((item) => item.name),
    ),
  ];
  const fallback = itemNames.length
    ? `Itens após a alteração · ${itemNames.join(", ")}`
    : "Alteração do pedido";
  if (!change.previousItems) return itemSummary ?? fallback;
  const changes: string[] = [];
  for (const previous of change.previousItems) {
    if (
      previous.quantity > 0 &&
      !change.items.some(
        (item) => item.key === previous.key && item.quantity > 0,
      )
    )
      changes.push(
        `Retirar ${formatSaleQuantity(previous.quantity, previous.saleUnit)} ${previous.name}`,
      );
  }
  const prices: string[] = [];
  for (const item of change.items) {
    const previous = change.previousItems.find(
      (entry) => entry.key === item.key,
    );
    if (item.quantity <= 0) continue;
    if (!previous || previous.quantity <= 0) {
      changes.push(
        `Adicionar ${formatSaleQuantity(item.quantity, item.saleUnit)} ${item.name}`,
      );
      continue;
    }
    if (previous.name !== item.name)
      changes.push(`Trocar ${previous.name} por ${item.name}`);
    if (previous.quantity !== item.quantity)
      changes.push(
        `Alterar quantidade de ${item.name} para ${formatSaleQuantity(item.quantity, item.saleUnit)}`,
      );
    if (previous.note.trim() !== item.note.trim())
      changes.push(
        `${item.note.trim() ? "Alterar observação" : "Remover observação"} · ${item.name}`,
      );
    if (previous.unitCents !== item.unitCents)
      prices.push(
        `Alterar preço de ${item.name}${includeTotals ? ` de ${money(previous.unitCents)} para ${money(item.unitCents)}` : ""}`,
      );
    if (!previous.configuration || !item.configuration) continue;
    const before = recipe(previous.configuration);
    const after = recipe(item.configuration);
    const detailsStart = changes.length;
    const parts = (
      sections: typeof before.sections,
      field: "removals" | "additions",
    ) =>
      sections.flatMap((section) =>
        section[field].map((value) => ({
          value,
          label: section.label?.match(/^\dª metade/)?.[0] ?? "",
        })),
      );
    for (const [field, verb] of [
      ["removals", "Retirar"],
      ["additions", "Adicionar"],
    ] as const) {
      const old = parts(before.sections, field);
      for (const part of parts(after.sections, field)) {
        if (
          old.some(
            (value) => value.value === part.value && value.label === part.label,
          )
        )
          continue;
        const ingredient = part.value.replace(/^Sem /i, "");
        changes.push(
          `${verb} ${ingredient} · ${item.name}${part.label ? ` · ${part.label}` : ""}`,
        );
      }
    }
    if (
      changes.length === detailsStart &&
      (before.size !== after.size ||
        before.border !== after.border ||
        previous.configuration.pizza?.flavors
          .map(({ name }) => name)
          .join("\n") !==
          item.configuration.pizza?.flavors
            .map(({ name }) => name)
            .join("\n") ||
        JSON.stringify(before.sections) !== JSON.stringify(after.sections))
    )
      changes.push(`Alterar composição de ${item.name}`);
  }
  return changes.length
    ? changes.join(" · ")
    : prices.length
      ? prices.join(" · ")
      : (itemSummary ?? fallback);
}
