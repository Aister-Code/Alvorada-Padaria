import { formatSaleQuantity } from "../catalog/saleQuantity";
import type { Doc } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { BasketOrder } from "./basketContracts";
import { hasOperationalRole } from "../auth/rolePermissions";
import { financialRecord } from "./financeHelpers";
import type { ChangedItem } from "./changesContracts";

/** DEC444 changes operational approvals, never session/unit access. */
export function isCounterOrTable(
  order: Pick<Doc<"pedidos">, "canalOrigem" | "modalidadeAtendimento">,
) {
  return (
    ["balcao", "garcom"].includes(order.canalOrigem) &&
    ["mesa", "consumo_local", "retirada"].includes(order.modalidadeAtendimento)
  );
}
export async function directServiceContext(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  order: BasketOrder,
  actor: Doc<"operators">,
) {
  if (
    order.kind !== "presencial" ||
    !hasOperationalRole(actor, ["gerente", "atendente", "caixa"], unit)
  )
    return false;
  const pedido = await ctx.db.get(order.pedidoId);
  if (
    !pedido ||
    pedido.unit !== unit ||
    !isCounterOrTable(pedido) ||
    pedido.adjustmentCancelled ||
    ["pago", "cancelado"].includes(pedido.status)
  )
    return false;
  const comanda = pedido.presencialComandaId
    ? await ctx.db.get(pedido.presencialComandaId)
    : null;
  if (
    comanda &&
    (comanda.unit !== unit ||
      comanda.pedidoId !== pedido._id ||
      comanda.state !== "aberta" ||
      comanda.released)
  )
    return false;
  const finance = await financialRecord(ctx, unit, order);
  if (
    finance &&
    (finance.receipt ||
      finance.saleId ||
      finance.supplements?.length ||
      finance.refunds?.length ||
      finance.fund ||
      finance.additionalFunds?.length ||
      finance.checked ||
      finance.finalized ||
      ["settled", "finalized"].includes(finance.state))
  )
    return false;
  return !(await ctx.db
    .query("vendas")
    .withIndex("by_pedido", (q) => q.eq("pedidoId", pedido._id))
    .first());
}

/** A short factual projection. Full before/after remain in the existing audit. */
export function serviceChangeSummary(
  before: ChangedItem[],
  after: ChangedItem[],
) {
  const removed = before.filter(
    (old) => !after.some((i) => i.key === old.key && i.quantity > 0),
  );
  const added = after.filter(
    (i) => i.quantity > 0 && !before.some((old) => old.key === i.key),
  );
  const exchange =
    removed.length === 1 &&
    added.length === 1 &&
    removed[0].quantity === added[0].quantity;
  const notes: string[] = [];
  if (exchange) notes.push(`${removed[0].name} → ${added[0].name}`);
  for (const item of after) {
    const old = before.find((i) => i.key === item.key);
    if (!old) {
      if (item.quantity > 0 && !exchange)
        notes.push(
          `${formatSaleQuantity(item.quantity, item.saleUnit ?? item.configuration?.saleUnit)} ${item.name} adicionado`,
        );
      continue;
    }
    if (old.quantity !== item.quantity && !(exchange && item.quantity === 0))
      notes.push(
        `${item.name}: ${formatSaleQuantity(old.quantity, old.saleUnit ?? old.configuration?.saleUnit)} → ${formatSaleQuantity(item.quantity, item.saleUnit ?? item.configuration?.saleUnit)}`,
      );
    if (item.quantity > 0 && item.note !== old.note)
      notes.push(`${item.name}: ${item.note || "observação removida"}`);
    else if (
      item.quantity > 0 &&
      JSON.stringify(item.configuration?.complements) !==
        JSON.stringify(old.configuration?.complements)
    )
      notes.push(`${item.name}: composição alterada`);
  }
  return notes.join(" · ") || "Pedido atualizado";
}
