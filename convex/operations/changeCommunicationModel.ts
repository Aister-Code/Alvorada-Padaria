import type { ChangedItem } from "./changesContracts";

/** Financial changes and regenerated snapshot identities are not kitchen instructions. */
export function physicalItemSignature(item: ChangedItem) {
  const c = item.configuration;
  return JSON.stringify({
    product: String(item.productId),
    quantity: item.quantity,
    note: item.note.trim(),
    option: c?.option?.label ?? c?.legacySizeLabel,
    upgrade: c?.upgrade?.name,
    complements: c?.complements
      .map((x) => [x.scope, x.operation, x.name, x.quantity])
      .sort(),
    pizza: c?.pizza
      ? {
          size: c.pizza.size,
          border: c.pizza.border?.name,
          flavors: c.pizza.flavors.map((f) => [
            f.name,
            f.removals.map((r) => r.name).sort(),
          ]),
        }
      : undefined,
  });
}
export type CommunicationDifference = {
  key: string;
  name: string;
  beforeKeys: string[];
  afterKeys: string[];
  request: string;
  completed: string;
};
const capitalize = (text: string) =>
  text.charAt(0).toLocaleUpperCase("pt-BR") + text.slice(1);
function instructions(before: ChangedItem, after: ChangedItem) {
  const pending: string[] = [],
    completed: string[] = [];
  const record = (request: string, result: string) => {
    pending.push(request);
    completed.push(result);
  };
  if (before.productId !== after.productId)
    record(
      `Trocar ${before.name} por ${after.name}`,
      `Substituição concluída: ${before.name} → ${after.name}`,
    );
  if (before.quantity !== after.quantity)
    record(
      `Alterar quantidade de ${before.quantity} para ${after.quantity}`,
      `Quantidade alterada: ${before.quantity} → ${after.quantity}`,
    );
  const old = before.configuration,
    next = after.configuration;
  const oldExtras = old?.complements ?? [],
    newExtras = next?.complements ?? [];
  for (const scope of ["product", "flavor1", "flavor2", "global"] as const) {
    const label =
      scope === "flavor1"
        ? "1ª metade: "
        : scope === "flavor2"
          ? "2ª metade: "
          : "";
    const previous = oldExtras.filter(
      (x) => x.scope === scope && x.operation === "addition",
    );
    const current = newExtras.filter(
      (x) => x.scope === scope && x.operation === "addition",
    );
    const removed = previous.filter(
      (x) =>
        !current.some((y) => y.name === x.name && y.quantity === x.quantity),
    );
    const added = current.filter(
      (x) =>
        !previous.some((y) => y.name === x.name && y.quantity === x.quantity),
    );
    if (removed.length === 1 && added.length === 1)
      record(
        `${label}Trocar ${removed[0].name} por ${added[0].name}`,
        `${label}Substituição concluída: ${removed[0].name} → ${added[0].name}`,
      );
    else {
      for (const x of removed)
        record(
          `${label}Retirar adicional: ${x.name}`,
          `${label}Adicional retirado: ${x.name}`,
        );
      for (const x of added)
        record(
          `${label}Adicionar ${x.quantity > 1 ? `${x.quantity} × ` : ""}${x.name}`,
          `${label}Adicionado: ${x.name}`,
        );
    }
    const previousRemovals = oldExtras
      .filter((x) => x.scope === scope && x.operation === "removal")
      .map((x) => x.name);
    const currentRemovals = newExtras
      .filter((x) => x.scope === scope && x.operation === "removal")
      .map((x) => x.name);
    for (const name of currentRemovals.filter(
      (n) => !previousRemovals.includes(n),
    ))
      record(`${label}Retirar ${name}`, `${label}Retirado: ${name}`);
    for (const name of previousRemovals.filter(
      (n) => !currentRemovals.includes(n),
    ))
      record(
        `${label}Manter ${name} na composição`,
        `${label}Composição atualizada: com ${name}`,
      );
  }
  const oldFlavors = old?.pizza?.flavors ?? [],
    newFlavors = next?.pizza?.flavors ?? [];
  newFlavors.forEach((flavor, index) => {
    const previous = oldFlavors[index];
    if (!previous) return;
    const label = newFlavors.length > 1 ? `${index + 1}ª metade: ` : "";
    if (previous.name !== flavor.name)
      record(
        `${label}Trocar ${previous.name} por ${flavor.name}`,
        `${label}Sabor alterado: ${previous.name} → ${flavor.name}`,
      );
    const oldRemoved = previous.removals.map((r) => r.name),
      newRemoved = flavor.removals.map((r) => r.name);
    for (const name of newRemoved.filter((n) => !oldRemoved.includes(n)))
      record(`${label}Retirar ${name}`, `${label}Retirado: ${name}`);
    for (const name of oldRemoved.filter((n) => !newRemoved.includes(n)))
      record(
        `${label}Manter ${name} na composição`,
        `${label}Composição atualizada: com ${name}`,
      );
  });
  const oldOption = old?.option?.label ?? old?.legacySizeLabel,
    newOption = next?.option?.label ?? next?.legacySizeLabel;
  if (oldOption !== newOption && newOption)
    record(`Usar opção: ${newOption}`, `Opção alterada: ${newOption}`);
  if (old?.pizza?.size !== next?.pizza?.size && next?.pizza)
    record(
      `Alterar tamanho para ${next.pizza.size}`,
      `Tamanho alterado: ${next.pizza.size}`,
    );
  if (
    old?.upgrade?.name !== next?.upgrade?.name ||
    old?.pizza?.border?.name !== next?.pizza?.border?.name
  ) {
    const name = next?.pizza?.border?.name ?? next?.upgrade?.name;
    record(
      name ? `Usar ${name}` : "Retirar a borda/upgrade anterior",
      name ? `Alterado para ${name}` : "Borda/upgrade retirado",
    );
  }
  if (before.note.trim() !== after.note.trim())
    record(
      after.note.trim()
        ? `Observação: ${after.note.trim()}`
        : "Desconsiderar a observação anterior",
      after.note.trim()
        ? `Observação aplicada: ${after.note.trim()}`
        : "Observação anterior retirada",
    );
  return {
    request:
      [...new Set(pending)].join("\n") ||
      "Conferir a composição atualizada do item",
    completed:
      [...new Set(completed)].join("\n") || "Composição atualizada e conferida",
  };
}
/** Pair a replacement only when one removed and one added item make it unambiguous. */
export function communicationDifferences(
  previous: ChangedItem[],
  desired: ChangedItem[],
): CommunicationDifference[] {
  const removed = previous.filter(
    (x) => !desired.some((y) => y.key === x.key && y.quantity > 0),
  );
  const added = desired.filter(
    (x) => x.quantity > 0 && !previous.some((y) => y.key === x.key),
  );
  const pair = removed.length === 1 && added.length === 1;
  const result: CommunicationDifference[] = [];
  if (pair)
    result.push({
      key: added[0].key,
      name: `${removed[0].name} → ${added[0].name}`,
      beforeKeys: [removed[0].key],
      afterKeys: [added[0].key],
      request: `Trocar ${removed[0].name} por ${added[0].name}`,
      completed: `Substituição concluída: ${removed[0].name} → ${added[0].name}`,
    });
  else {
    for (const item of removed)
      result.push({
        key: item.key,
        name: item.name,
        beforeKeys: [item.key],
        afterKeys: [],
        request: `Não preparar nem separar ${item.quantity} × ${item.name}. Item retirado do pedido.`,
        completed: `Retirada conferida: ${item.name}`,
      });
    for (const item of added)
      result.push({
        key: item.key,
        name: item.name,
        beforeKeys: [],
        afterKeys: [item.key],
        request: `Preparar/separar ${item.quantity} × ${item.name}${item.note ? `\nObservação: ${item.note}` : ""}`,
        completed: `Inclusão conferida: ${item.name}`,
      });
  }
  for (const after of desired.filter((x) => x.quantity > 0)) {
    const before = previous.find((x) => x.key === after.key);
    if (
      !before ||
      physicalItemSignature(before) === physicalItemSignature(after)
    )
      continue;
    result.push({
      key: after.key,
      name: after.name,
      beforeKeys: [before.key],
      afterKeys: [after.key],
      ...instructions(before, after),
    });
  }
  return result.map((row) => ({
    ...row,
    request: capitalize(row.request),
    completed: capitalize(row.completed),
  }));
}
