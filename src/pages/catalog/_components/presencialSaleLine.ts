import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api";
import { recipe } from "@/convex/catalog/preparationRecipe";
import { formatItemQuantity } from "./catalogQuantityPresentation";
import type { OperationalSaleLine } from "./OperationalSaleReceipt";
import {
  orderItemNotePresentation,
  orderItemSectionParts,
} from "./orderItemSectionPresentation";

export type PresencialSaleItem = FunctionReturnType<
  typeof api.venda.presencial.detail
>["itens"][number];

/** Read-only projection shared by the current receipt and its historical versions. */
export function presencialSaleLine(
  item: PresencialSaleItem,
  {
    compactCounter = true,
    readOnly = false,
  }: { compactCounter?: boolean; readOnly?: boolean } = {},
): OperationalSaleLine {
  const prepared = item.configuration ? recipe(item.configuration) : null;
  const notes = [
    item.observacao,
    item.configuration?.note,
    ...(compactCounter
      ? (item.adicionais?.map(
          (part) =>
            `${formatItemQuantity(part.quantidade)} ${part.nomeSnapshot}`,
        ) ?? [])
      : []),
    compactCounter && item.configuration?.pizza
      ? ""
      : (item.snapshot?.selectedOption?.label ?? prepared?.size),
    prepared?.border ? { label: "Borda:", text: prepared.border } : null,
    ...(prepared?.sections.flatMap(orderItemSectionParts) ?? []),
  ];
  return {
    key: item.id,
    name:
      compactCounter && item.configuration?.pizza
        ? `Pizza ${item.configuration.pizza.size}`
        : (item.configuration?.name ?? item.nome),
    description: compactCounter
      ? item.configuration?.pizza?.flavors
          .map((flavor) => flavor.name)
          .join(" / ")
      : undefined,
    quantity: item.quantidade,
    saleUnit: item.configuration?.saleUnit ?? item.snapshot?.saleUnit,
    unitCents: Math.round(item.preco * 100),
    totalCents: Math.round(item.subtotal * 100),
    ...orderItemNotePresentation(notes),
    readOnly: readOnly || item.status === "cancelado",
  };
}
