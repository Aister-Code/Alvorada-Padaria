import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { OrderChangeHistoryRecord, OrderPendingDecision } from "./OrderChanges";

/** Read and decide through the existing versioned commercial change control. */
export function OrderAuthorizationReview({
  credential,
  unit,
  order,
  changeId,
  onBusyChange,
  inline = false,
}: {
  inline?: boolean;
  credential: string;
  unit: string;
  order: BasketOrder;
  changeId: string;
  onBusyChange?: (busy: boolean) => void;
}) {
  const data = useQuery(
    api.operations.changes.detail,
    unit === "matriz"
      ? { credential, unit: "matriz", mode: "atendimento", order }
      : "skip",
  );
  if (unit !== "matriz")
    return <p role="status">Autorização indisponível nesta unidade.</p>;
  if (!data) return <p role="status">Carregando autorização…</p>;
  const change = data.changes.find((row) => String(row._id) === changeId);
  if (!change)
    return <p role="status">Solicitação indisponível. Atualize o pedido.</p>;
  const Record = inline ? OrderPendingDecision : OrderChangeHistoryRecord;
  return (
    <Record
      scope={{ credential, unit: "matriz", mode: "atendimento" }}
      change={change}
      canAuthorize={data.canAuthorize}
      onBusyChange={onBusyChange}
    />
  );
}
