type Item = {
  key: string;
  name: string;
  quantity: number;
  unitCents: number;
  note: string;
  configuration?: unknown;
};
type Change = {
  cancelAll: boolean;
  previousItems?: Item[];
  items: Item[];
  input?: { fulfillment?: { fulfillment: string } };
  communications?: Array<{
    queuedForSend: boolean;
    personallyCommunicated: boolean;
  }>;
};

/** Differences require an actual previous snapshot, never a guessed total. */
export function orderChangePresentation(change: Change) {
  if (change.cancelAll)
    return {
      title: "Cancelar este pedido",
      approve: "Autorizar cancelamento",
      reject: "Recusar cancelamento",
      lines: ["Cancelar todos os itens do pedido."],
    };
  if (change.input?.fulfillment)
    return {
      title: "Alterar a entrega",
      approve: "Autorizar entrega",
      reject: "Recusar alteração",
      lines: [
        change.input.fulfillment.fulfillment === "delivery"
          ? "Entregar no endereço informado."
          : "Trocar entrega por retirada no balcão.",
      ],
    };
  const lines: string[] = [];
  let additions = 0,
    removals = 0,
    edits = 0;
  if (change.previousItems) {
    const keys = new Set([
      ...change.previousItems.map((i) => i.key),
      ...change.items.map((i) => i.key),
    ]);
    for (const key of keys) {
      const before = change.previousItems.find((i) => i.key === key);
      const after = change.items.find((i) => i.key === key);
      if ((!before || before.quantity === 0) && after && after.quantity > 0) {
        additions++;
        lines.push(
          `Adicionar ${after.quantity.toLocaleString("pt-BR")} × ${after.name}.`,
        );
      } else if (
        before &&
        before.quantity > 0 &&
        (!after || after.quantity === 0)
      ) {
        removals++;
        lines.push(
          `Retirar ${before.quantity.toLocaleString("pt-BR")} × ${before.name}.`,
        );
      } else if (before && after) {
        if (before.name !== after.name) {
          edits++;
          lines.push(`Trocar ${before.name} por ${after.name}.`);
        }
        if (before.quantity !== after.quantity) {
          edits++;
          lines.push(
            `${after.name}: quantidade de ${before.quantity.toLocaleString("pt-BR")} para ${after.quantity.toLocaleString("pt-BR")}.`,
          );
        }
        if (before.unitCents !== after.unitCents) {
          edits++;
          lines.push(
            `${after.name}: preço de ${brl(before.unitCents)} para ${brl(after.unitCents)}.`,
          );
        }
        if (before.note.trim() !== after.note.trim()) {
          edits++;
          lines.push(
            `${after.name}: ${after.note.trim() ? `observação “${after.note.trim()}”` : "remover a observação anterior"}.`,
          );
        }
        if (
          JSON.stringify(before.configuration ?? null) !==
          JSON.stringify(after.configuration ?? null)
        ) {
          edits++;
        }
      }
    }
  }
  const kind =
    additions && !removals && !edits
      ? "inclusão"
      : removals && !additions && !edits
        ? "retirada"
        : "alteração";
  return {
    title:
      kind === "inclusão"
        ? "Incluir itens no pedido"
        : kind === "retirada"
          ? "Retirar itens do pedido"
          : "Alterar este pedido",
    approve: `Autorizar ${kind}`,
    reject: `Recusar ${kind}`,
    lines,
  };
}
const brl = (cents: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    cents / 100,
  );
