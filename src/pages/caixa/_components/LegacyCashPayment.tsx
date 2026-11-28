import { EditIconButton } from "@/components/ui/EditIconButton";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "convex/react";
import type { Id } from "@/convex/_generated/dataModel";
import { OperationalDialog } from "../../dashboard/_components/OperationalDialog";
import { OrderPaymentPreference } from "../../operations/OrderPaymentDetails";
import { orderPaymentDetailRef } from "../../operations/orderPaymentReferences";
import {
  PaymentControl,
  type FinanceScope,
} from "../../operations/PaymentControl";

export function LegacyCashPayment({
  scope,
  pedidoId,
  onClose,
  onRegistered,
}: {
  scope: FinanceScope;
  pedidoId: Id<"pedidos">;
  onClose: () => void;
  onRegistered: () => void;
}) {
  const order = { kind: "presencial" as const, pedidoId };
  const data = useQuery(orderPaymentDetailRef, { ...scope, order });
  const [busy, setBusy] = useState(false),
    [editing, setEditing] = useState(false);
  const notified = useRef(false);
  useEffect(() => {
    if (data?.record?.saleId && !notified.current) {
      notified.current = true;
      onRegistered();
    }
  }, [data?.record?.saleId, onRegistered]);
  return (
    <OperationalDialog open title="Pagamento" onClose={onClose} busy={busy}>
      {!data ? (
        <p role="status">Carregando pagamento...</p>
      ) : (
        <div inert={busy || undefined} className="min-w-0 space-y-3">
          <p className="font-bold">
            Pedido {data.number} · {data.customer}
          </p>
          {data.canEdit && (
            <>
              <div className="flex justify-end">
                <EditIconButton
                  label="Alterar desconto e forma"
                  disabled={busy}
                  aria-expanded={editing}
                  onClick={() => setEditing(!editing)}
                />
              </div>
              {editing && (
                <OrderPaymentPreference
                  scope={scope}
                  order={order}
                  data={data}
                  allowDiscount
                  onBusyChange={setBusy}
                  onSaved={() => setEditing(false)}
                  onCancel={() => setEditing(false)}
                />
              )}
            </>
          )}
          {!editing && (
            <PaymentControl
              scope={scope}
              order={order}
              showProgress={false}
              onBusyChange={setBusy}
            />
          )}
        </div>
      )}
    </OperationalDialog>
  );
}
