import type { BasketOrder } from "@/convex/operations/basketContracts";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { OrderConferenceHistory } from "./OperationalTimelines";
export function OperationalOrderHistoryDialog({
  entry,
  scope,
  onClose,
}: {
  entry: {
    order: BasketOrder;
    customerName?: string;
    orderNumber?: string;
  } | null;
  scope: { credential: string; unit: string };
  onClose: () => void;
}) {
  return (
    <OperationalDialog
      compact
      open={!!entry}
      title="Histórico do pedido"
      onClose={onClose}
    >
      {entry && (
        <>
          <div>
            <p className="font-bold">{entry.customerName}</p>
            <p className="text-sm text-muted-foreground">{entry.orderNumber}</p>
          </div>
          <OrderConferenceHistory
            {...scope}
            order={entry.order}
            physical={entry.order.kind === "presencial"}
          />
        </>
      )}
    </OperationalDialog>
  );
}
