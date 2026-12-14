import { createContext, useContext } from "react";
import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api";
import type { BasketOrder } from "@/convex/operations/basketContracts";

type Detail = FunctionReturnType<typeof api.operations.finance.detail>;
export type PaymentCashVisit = {
  unit: string;
  order: BasketOrder;
  view: "check" | "completion" | "finalized";
  receipt: { at: number; amountCents: number; method: string };
};
export const CashWorkspaceContext = createContext(false);
export const PaymentCashVisitContext = createContext<PaymentCashVisit | null>(
  null,
);
export const usePaymentCashVisit = () => useContext(PaymentCashVisitContext);

/** The existing record index determines its queue; this never changes a stage. */
export function paymentCashVisit(
  unit: string,
  order: BasketOrder,
  data: Pick<Detail, "record" | "completion">,
): PaymentCashVisit | null {
  const record = data.record;
  const receipt = record?.supplements?.at(-1) ?? record?.receipt;
  if (!receipt || !Number.isFinite(receipt.fact?.at)) return null;
  const view =
    record?.state === "pending"
      ? "check"
      : record?.state === "settled"
        ? data.completion?.completed
          ? "finalized"
          : "completion"
        : record?.state === "finalized"
          ? "finalized"
          : null;
  return view
    ? {
        unit,
        order,
        view,
        receipt: {
          at: receipt.fact.at,
          amountCents: receipt.amountCents,
          method: receipt.method,
        },
      }
    : null;
}
