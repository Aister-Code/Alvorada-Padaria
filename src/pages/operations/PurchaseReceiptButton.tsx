import type { BasketOrder } from "@/convex/operations/basketContracts";
import { AttendancePrintControl } from "./AttendancePrintControl";

/** DEC524: operator receipts use the unit-scoped cashier queue. */
export function PurchaseReceiptButton({
  scope,
  order,
}: {
  scope: { credential: string; unit: string };
  order: BasketOrder;
}) {
  return <AttendancePrintControl {...scope} order={order} directPayment />;
}
