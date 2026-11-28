import type { SectorReturnOrderRef } from "@/convex/operations/returnsContracts";
import { OrderActionsMenu, type OrderActionScope } from "./OrderActionsMenu";

/** Shares the commercial editor and authorization gates with the order menu. */
export function OrderSectionActions({
  scope,
  order,
  commercialActions = true,
  disabled = false,
}: {
  scope: OrderActionScope;
  order: SectorReturnOrderRef;
  commercialActions?: boolean;
  disabled?: boolean;
}) {
  return (
    <OrderActionsMenu
      scope={scope}
      order={order}
      commercialActions={commercialActions}
      disabled={disabled}
      placement="section"
    />
  );
}
