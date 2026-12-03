/* eslint-disable react-refresh/only-export-components -- Native read-only presentation shares the same charge contract. */
import type { OrderCharges } from "@/convex/operations/orderDeliveryFees";
import type { Doc } from "@/convex/_generated/dataModel";
import type { OrderCardSummary } from "@/convex/operations/orderCardContracts";
import { formatPaymentCents as money } from "@/convex/operations/financeContracts";

export function isOrderPaymentComplete(
  payment: OrderCardSummary["payment"],
  deliveryPayment: OrderCardSummary["deliveryPayment"],
) {
  if (deliveryPayment) return deliveryPayment.status === "paid";
  return payment?.balanceCents === 0 && (payment.receivedCents ?? 0) > 0;
}

export function nativeChargeSummary(
  order: Pick<
    Doc<"pedidos">,
    | "totalBruto"
    | "totalLiquido"
    | "desconto"
    | "fulfillmentAdjustment"
    | "modalidadeAtendimento"
  >,
): OrderCharges {
  const delivery = order.modalidadeAtendimento === "delivery";
  const deliveryCents =
    delivery && order.fulfillmentAdjustment?.fulfillment === "delivery"
      ? order.fulfillmentAdjustment.amountCents
      : 0;
  return {
    delivery,
    deliveryCents,
    deliveryKnown: !delivery || Boolean(order.fulfillmentAdjustment),
    subtotalCents: Math.round(order.totalBruto * 100) - deliveryCents,
    discountCents: Math.round((order.desconto ?? 0) * 100),
    totalCents: Math.round(order.totalLiquido * 100),
    consistent: true,
  };
}

/** Extra charges only: the existing Total/Parcial/Saldo layout stays canonical. */
export function OrderFinancialBreakdown({
  charges,
  compact = false,
  itemLabel,
  paymentComplete = false,
  showPaidDeliveryFee = false,
  deliveryFeeLabel = "Entrega",
  itemized = false,
}: {
  charges?: OrderCharges | null;
  compact?: boolean;
  itemLabel?: string;
  paymentComplete?: boolean;
  showPaidDeliveryFee?: boolean;
  deliveryFeeLabel?: string;
  itemized?: boolean;
}) {
  if (!charges || (!itemized && !charges.delivery && !charges.deliveryCents && !charges.interestCents))
    return null;
  const showDelivery =
    charges.delivery &&
    (itemized || !paymentComplete || (showPaidDeliveryFee && charges.deliveryKnown));
  if (compact && !showDelivery && !charges.interestCents) return null;
  if (compact && !itemLabel)
    return (
      <span
        data-order-delivery-fee={showDelivery || undefined}
        className="inline-flex min-w-0 items-center gap-1 text-[length:var(--order-card-summary-text,var(--catalog-text-sm,13px))] font-medium"
      >
        {charges.interestCents
          ? `Juros ${money(charges.interestCents)}${showDelivery ? " · " : ""}`
          : ""}
        {showDelivery &&
          (charges.deliveryKnown
            ? `${deliveryFeeLabel} ${money(charges.deliveryCents)}`
            : `${deliveryFeeLabel} a confirmar`)}
      </span>
    );
  const discount = charges.discountCents > 0 && (
    <div className="flex items-baseline justify-between gap-3">
      <span>Desconto</span>
      <span className="whitespace-nowrap">{money(charges.discountCents)}</span>
    </div>
  );
  return (
    <div
      data-order-charge-breakdown
      className="w-full min-w-0 space-y-1 font-medium"
    >
      <div className="flex min-w-0 items-baseline justify-between gap-3">
        <span>{itemLabel ?? (itemized ? "Subtotal dos itens" : "Subtotal")}</span>
        <span className="whitespace-nowrap">
          {money(charges.subtotalCents)}
        </span>
      </div>
      {!itemLabel && discount}
      {showDelivery && (
        <div
          data-order-delivery-fee={compact || undefined}
          className="flex min-w-0 items-baseline justify-between gap-3"
        >
          <span className="inline-flex items-center gap-1">{deliveryFeeLabel}</span>
          <strong className="whitespace-nowrap">
            {charges.deliveryKnown
              ? money(charges.deliveryCents)
              : "A confirmar"}
          </strong>
        </div>
      )}
      {itemLabel && discount}
      {Boolean(charges.interestCents) && (
        <div className="flex items-baseline justify-between gap-3">
          <span>Juros do prazo</span>
          <strong className="whitespace-nowrap">
            {money(charges.interestCents!)}
          </strong>
        </div>
      )}
    </div>
  );
}
