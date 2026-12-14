import type { Doc } from "../_generated/dataModel";
import { ConvexError } from "convex/values";
import { isValidSaleQuantity, saleTotalCents } from "../catalog/saleQuantity";

// Callers must authenticate, pin revision/version and prohibit registered/paid lines.
export function operationalLinePatch(
  item: Doc<"itensPedido">,
  quantity: number,
  note: string,
) {
  const saleUnit =
    item.configurationSnapshot?.saleUnit ?? item.catalogSnapshot?.saleUnit;
  if (!isValidSaleQuantity(quantity, saleUnit) || note.length > 500)
    throw new ConvexError("mesas_invalid");
  let totalCents: number;
  try {
    totalCents = saleTotalCents(
      item.configurationSnapshot?.unitCents ??
        Math.round(item.precoProdutoSnapshot * 100),
      quantity,
      saleUnit,
    );
  } catch {
    throw new ConvexError("mesas_invalid");
  }
  const customerNote = note.trim();
  return {
    quantidade: quantity,
    subtotal: totalCents / 100,
    observacaoItem: customerNote,
    configurationSnapshot: item.configurationSnapshot
      ? {
          ...item.configurationSnapshot,
          quantity,
          note: customerNote,
          totalCents,
        }
      : undefined,
    catalogSnapshot: item.catalogSnapshot
      ? {
          ...item.catalogSnapshot,
          quantity,
          itemTotal: totalCents / 100,
          customerNote,
        }
      : undefined,
  };
}
