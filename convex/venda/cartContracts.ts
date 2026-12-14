import type { Doc } from "../_generated/dataModel";

export function stableCartValue(value: unknown): string {
  const ordered = (part: unknown): unknown =>
    Array.isArray(part)
      ? part.map(ordered)
      : part && typeof part === "object"
        ? Object.fromEntries(
            Object.entries(part)
              .filter(([, v]) => v !== undefined)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([k, v]) => [k, ordered(v)]),
          )
        : part;
  return JSON.stringify(ordered(value));
}
// A revision is an optimistic comparison, never an access credential.
export function cartItemRevision(item: Doc<"itensPedido">) {
  return stableCartValue({
    id: item._id,
    quantity: item.quantidade,
    price: item.precoProdutoSnapshot,
    total: item.subtotal,
    status: item.statusEntidade,
    configuration: item.configurationSnapshot,
    legacy: item.catalogSnapshot,
    note: item.observacaoItem,
    sentAt: item.presencialSentAt,
  });
}
