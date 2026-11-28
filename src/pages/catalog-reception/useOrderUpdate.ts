import { useEffect, useRef, useState } from "react";
import type { OrderUpdate } from "@/convex/catalog/trackingProgress";

export function orderUpdateMessage(update: OrderUpdate) {
  const stage =
    update.kind === "changed" ? "atualizado" : update.kind === "cancelled" ? "cancelado" : update.kind === "received"
      ? "recebido"
      : update.kind === "accepted"
        ? "aceito"
        : update.kind === "ready"
          ? "pronto"
          : update.sector === "cozinha"
            ? update.kind === "start"
              ? "preparo iniciado"
              : "item preparado"
            : update.kind === "start"
              ? "separação iniciada"
              : "item separado";
  return `Pedido ${update.protocol}: ${stage}.`;
}
export function useOrderUpdate(latest: OrderUpdate | null | undefined) {
  const previous = useRef<OrderUpdate | null | undefined>(undefined);
  const [notice, setNotice] = useState<OrderUpdate | null>(null);
  useEffect(() => {
    if (latest === undefined) return;
    const before = previous.current;
    if (before && latest && latest.timestamp < before.timestamp) return;
    previous.current = latest;
    if (
      before === undefined ||
      latest === null ||
      latest.key === before?.key ||
      (before && latest.timestamp < before.timestamp)
    )
      return;
    setNotice(latest);
  }, [latest]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 8000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  return notice;
}

export function operatorStageLabel(
  state: "received" | "accepted" | "preparing" | "ready" | "cancelled",
  pickup = false,
) {
  switch (state) {
    case "cancelled": return "Pedido cancelado";
    case "received":
      return "Pedido recebido";
    case "accepted":
      return "Pedido aceito";
    case "preparing":
      return "Em preparo";
    case "ready":
      return pickup ? "Pronto para retirada" : "Pronto";
  }
}
