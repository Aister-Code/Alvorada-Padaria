import { useState } from "react";
import { useQuery } from "convex/react";
import { Button } from "@/components/ui/button";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { hasOperationalRole } from "@/convex/auth/rolePermissions";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { orderPaymentDetailRef } from "./orderPaymentReferences";
import { OrderPaymentDetails } from "./OrderPaymentDetails";
import { formatCheckoutMoney } from "../catalog/_components/checkoutPayment";
import { useOrderCardControls } from "../catalog/_components/OrderSummaryCard";
import { OperationalFinancialBadge } from "./OperationalFinancialBadge";
import { PaymentCashLink, PaymentCustomerHeading } from "./PaymentPageTools";
import { PaymentHistory } from "./PaymentControl";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";

/** Presentation only: eligibility and the financial transaction remain canonical. */
export function OperationalAccountPayment({
  scope,
  order,
}: {
  scope: { credential: string; unit: string };
  order: BasketOrder;
}) {
  const { operator } = useOperatorAccess();
  const card = useOrderCardControls();
  const financialScope = {
    ...scope,
    mode: hasOperationalRole(operator, ["gerente", "caixa"], scope.unit)
      ? ("caixa" as const)
      : ("atendimento" as const),
  };
  const data = useQuery(orderPaymentDetailRef, { ...financialScope, order });
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const close = () => {
    if (busy) return;
    setOpen(false);
    card?.revealHeading();
  };
  if (!data) return null;
  return (
    <>
      {data.record?.receipt &&
        !data.record.issue &&
        !data.cancelled &&
        data.receivedCents === data.totalCents && (
          <OperationalFinancialBadge text="Pago" warning={false} />
        )}
      {data.receivedCents > 0 &&
        !(
          card?.financialSummary &&
          (card.detailsOpen || card.accountOpen) &&
          card.financialSummary.totalCents === data.totalCents &&
          card.financialSummary.receivedCents === data.receivedCents
        ) && (
          <div className="space-y-1 py-2 text-sm">
            <p className="flex justify-between gap-3 text-muted-foreground">
              <span>Já pago</span>
              <span className="tabular-nums">
                {formatCheckoutMoney(data.receivedCents)}
              </span>
            </p>
            <p className="flex justify-between gap-3 font-bold">
              <span>Falta</span>
              <span className="tabular-nums">
                {formatCheckoutMoney(
                  Math.max(0, data.totalCents - data.receivedCents),
                )}
              </span>
            </p>
          </div>
        )}
      {data.canReceive && (
        <Button
          type="button"
          variant="contextual"
          className="min-h-12 w-full font-bold"
          onClick={() => setOpen(true)}
        >
          Receber
        </Button>
      )}
      {data.canReceive && open && (
        <OperationalDialog
          open
          title="Receber"
          busy={busy}
          onClose={close}
          navigation={{
            backLabel: "Voltar para o pedido",
            subtitle: data.number,
            actions: (
              <PaymentCashLink
                scope={scope}
                order={order}
                available={Boolean(data.record?.receipt)}
                busy={busy}
                onBusyChange={setBusy}
              />
            ),
          }}
        >
          <PaymentCustomerHeading>{data.customer}</PaymentCustomerHeading>
          <OrderPaymentDetails
            scope={financialScope}
            order={order}
            onBusyChange={setBusy}
            onPaymentRegistered={({ balanceCents }) => {
              if (balanceCents === 0) {
                setOpen(false);
                card?.revealHeading();
              }
            }}
          />
          <InlineOrderSection title="Histórico">
            <PaymentHistory scope={financialScope} order={order} />
          </InlineOrderSection>
        </OperationalDialog>
      )}
    </>
  );
}
