import { useCallback, useEffect, useRef } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { hasOperationalRole } from "@/convex/auth/rolePermissions";
import { useOperatorAccess } from "@/auth/sessionCredential";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { useOrderCardControls } from "../catalog/_components/OrderSummaryCard";
import { OrderConferencePrimary } from "./OrderConferenceBoard";
import { PaymentControl } from "./PaymentControl";

/** Uses the same physical confirmation as conference or the legacy payment flow. */
export function CounterOrderReadyAction({
  scope,
  order,
  onServiceConfirmed,
}: {
  scope: { credential: string; unit: string };
  order: BasketOrder;
  onServiceConfirmed?: () => void;
}) {
  const card = useOrderCardControls();
  const { operator } = useOperatorAccess();
  const row = useQuery(api.operations.fulfillment.detail, { ...scope, order });
  const mounted = useRef(true),
    completed = useRef(onServiceConfirmed);
  completed.current = onServiceConfirmed;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const confirmed = useCallback(() => {
    if (mounted.current) completed.current?.();
  }, []);
  if (row === undefined) return null;
  if (row)
    return (
      <OrderConferencePrimary
        {...scope}
        order={order}
        includeService
        pickupLabel="Confirmar retirada"
        onServiceConfirmed={confirmed}
        onBusyChange={card?.setOperationBusy}
      />
    );
  return (
    <PaymentControl
      scope={{
        ...scope,
        mode: hasOperationalRole(operator, ["gerente", "caixa"], scope.unit)
          ? "caixa"
          : "atendimento",
      }}
      order={order}
      serviceOnly
      onBusyChange={card?.setOperationBusy}
      onServiceConfirmed={confirmed}
    />
  );
}
