import { useLayoutEffect, useMemo } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { formatPaymentCents as money } from "@/convex/operations/financeContracts";
import { useOrderCardControls } from "../catalog/_components/OrderSummaryCard";
import { orderPaymentDetailRef } from "./orderPaymentReferences";
import type { FinanceScope } from "./PaymentControl";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { buildDeliveryPayment } from "@/convex/operations/orderDeliveryModel";

/** One coherent projection for every operational payment entry and its compact card. */
export function useOrderFinancialSummary(
  scope: FinanceScope,
  order: BasketOrder,
) {
  const card = useOrderCardControls();
  const publish = card?.setFinancialSummary;
  const publishDelivery = card?.setDeliveryPayment;
  const data = useQuery(orderPaymentDetailRef, { ...scope, order });
  const hasLedger = Boolean(data?.record?.receipt || data?.record?.issue);
  const requiresFinance =
    hasLedger && (!data?.cancelled || Boolean(data.record?.adjustmentVersion));
  const finance = useQuery(
    api.operations.finance.detail,
    requiresFinance ? { ...scope, order } : "skip",
  );
  const coherent = Boolean(
    finance &&
    data &&
    finance.record?.version === data.record?.version &&
    (data.cancelled || finance.totalCents === data.totalCents),
  );
  const balance =
    data?.cancelled && !requiresFinance
      ? null
      : hasLedger
        ? coherent
          ? finance!.balanceCents
          : null
        : data
          ? data.totalCents - data.receivedCents
          : null;
  const warning = data?.record?.issue
    ? "Problema no pagamento"
    : balance !== null && balance < 0
      ? `Devolução pendente · ${money(-balance)}`
      : null;
  const paid = Boolean(
    data &&
    !data.cancelled &&
    data.record?.receipt &&
    coherent &&
    balance === 0 &&
    !warning,
  );
  const totalCents = data?.totalCents;
  const receivedCents = data?.receivedCents;
  const partial = Boolean(
    coherent &&
    data?.record?.receipt &&
    !data.cancelled &&
    !warning &&
    balance !== null &&
    balance > 0 &&
    receivedCents &&
    receivedCents > 0,
  );
  const summary = useMemo(
    () =>
      partial
        ? {
            totalCents: totalCents!,
            receivedCents: receivedCents!,
            balanceCents: balance!,
          }
        : null,
    [partial, totalCents, receivedCents, balance],
  );
  useLayoutEffect(() => {
    publish?.(summary);
  }, [publish, summary]);
  const delivery = useMemo(
    () =>
      data?.fulfillment === "delivery" &&
      !data.cancelled &&
      (!hasLedger || coherent)
        ? buildDeliveryPayment(data.totalCents, data.preference, data.record)
        : null,
    [data, hasLedger, coherent],
  );
  useLayoutEffect(() => {
    publishDelivery?.(delivery);
  }, [publishDelivery, delivery]);
  return {
    data,
    hasLedger,
    requiresFinance,
    finance,
    coherent,
    balance,
    warning,
    paid,
  };
}
