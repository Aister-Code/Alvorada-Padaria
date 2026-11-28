import type { Doc } from "../_generated/dataModel";

// The summary and list classify the same order; remote pickup stays remote.
export function presencialSection(order: Doc<"pedidos">) {
  if (order.encomenda && order.encomenda.startedAt === undefined) return null;
  if (
    !["balcao", "garcom"].includes(order.canalOrigem) ||
    !["consumo_local", "retirada", "mesa"].includes(order.modalidadeAtendimento)
  )
    return null;
  return order.modalidadeAtendimento === "mesa" ? "mesa" : "balcao";
}

/** A cart or an unclassified record is not an order assigned to an ERP sector. */
export function assignedOrderSector(order: Doc<"pedidos">) {
  if (order.encomenda && order.encomenda.startedAt === undefined)
    return "encomendas";
  if (order.modalidadeAtendimento === "delivery") return "delivery";
  return presencialSection(order);
}

/** Same projection for the home summary, Delivery counters and its native queue. */
export function pdvDeliveryStage(
  order: Doc<"pedidos">,
  journeyStage: string | undefined,
) {
  if (
    assignedOrderSector(order) !== "delivery" ||
    order.statusEntidade !== "ativo" ||
    order.status === "cancelado" ||
    order.adjustmentCancelled
  )
    return null;
  if (journeyStage === "open") return "received";
  if (
    journeyStage === "preparing" ||
    journeyStage === "ready" ||
    journeyStage === "delivery" ||
    journeyStage === "completed"
  )
    return journeyStage;
  return null;
}
