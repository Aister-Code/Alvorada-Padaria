import { useEffect, useRef, useState } from "react";
import { Wallet } from "lucide-react";
import { createPortal } from "react-dom";
import { OperationalFinancialBadge } from "./OperationalFinancialBadge";
import { hasOperationalRole } from "@/convex/auth/rolePermissions";
import { formatPaymentCents as money } from "@/convex/operations/financeContracts";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { CatalogPanelHeader } from "../catalog/_components/CatalogPanelHeader";
import { OperationalCatalogLayer } from "../catalog/_components/OperationalCatalogLayer";
import { PaymentBalanceSummary } from "../catalog/_components/PaymentAllocationEditor";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { useOrderCardControls } from "../catalog/_components/OrderSummaryCard";
import { PaymentControl, PaymentHistory } from "./PaymentControl";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import { PaymentCashLink, PaymentCustomerHeading } from "./PaymentPageTools";
import {
  OrderPaymentPreference,
  type OrderPaymentDetailsProps,
} from "./OrderPaymentDetails";
import { useOrderFinancialSummary } from "./useOrderFinancialSummary";

/** The counter sheet and its menu share a single, live payment surface. */
export function CounterOrderPayment({
  scope,
  order,
  onBusyChange,
  showReceive = true,
}: OrderPaymentDetailsProps) {
  const card = useOrderCardControls();
  const { operator } = useOperatorAccess();
  const [busy, setBusy] = useState(false);
  const [paidVersion, setPaidVersion] = useState<number | null>(null);
  const cardRef = useRef(card);
  cardRef.current = card;
  const financialScope = {
    ...scope,
    mode:
      scope.mode === "delivery"
        ? ("delivery" as const)
        : hasOperationalRole(operator, ["gerente", "caixa"], scope.unit)
          ? ("caixa" as const)
          : ("atendimento" as const),
  };
  const {
    data,
    hasLedger,
    requiresFinance,
    finance,
    coherent,
    balance,
    warning,
    paid,
  } = useOrderFinancialSummary(financialScope, order);
  const readOnly = Boolean(
    (data?.closed && !data.canReceive) ||
    data?.cancelled ||
    (card?.accountStatus === "Pago" &&
      !(data?.canReceive && balance !== null && balance > 0)) ||
    card?.accountStatus === "Cancelado",
  );
  const close = () => {
    if (!busy) {
      card?.setCounterPaymentOpen(false);
      card?.revealHeading();
    }
  };
  useEffect(() => {
    if (
      !busy &&
      paid &&
      paidVersion !== null &&
      (data?.record?.version ?? 0) >= paidVersion
    ) {
      setPaidVersion(null);
      cardRef.current?.setCounterPaymentOpen(false);
      cardRef.current?.revealHeading();
    }
  }, [busy, paid, paidVersion, data?.record?.version]);
  const reportBusy = (next: boolean) => {
    setBusy(next);
    onBusyChange?.(next);
  };
  if (!card) return null;
  const badgeHost =
    (!warning && card.paidPaymentStatusHost) || card.counterPaymentStatusHost;
  return (
    <>
      {badgeHost &&
        (warning || (paid && card.accountStatus !== "Pago")) &&
        createPortal(
          <OperationalFinancialBadge
            warning={Boolean(warning)}
            text={warning ?? "Pago"}
          />,
          badgeHost,
        )}
      {card.counterPaymentOpen && (
        <OperationalCatalogLayer title="Pagamento" onClose={close} busy={busy}>
          {() => (
            <div
              data-payment-page
              style={{
                top: "var(--operational-editor-top,0px)",
                height: "var(--operational-editor-height,100dvh)",
                bottom: "auto",
              }}
              className={`fixed inset-x-0 flex min-w-0 flex-col overflow-hidden bg-background text-foreground ${catalogReadingTextClassName}`}
            >
              <CatalogPanelHeader
                title="Pagamento"
                subtitle={data?.number}
                onBack={close}
                backLabel="Voltar para o pedido"
                backDisabled={busy}
                actions={
                  <PaymentCashLink
                    scope={scope}
                    order={order}
                    available={requiresFinance}
                    busy={busy}
                    onBusyChange={reportBusy}
                  />
                }
              />
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
                <div className="mx-auto w-full max-w-2xl space-y-4">
                  {!data ? (
                    <p role="status">Carregando pagamento...</p>
                  ) : (
                    <>
                      <div className="min-w-0 space-y-1 border-b border-[#e6dfd5] pb-3 dark:border-border/50">
                        <PaymentCustomerHeading>
                          {data.customer}
                        </PaymentCustomerHeading>
                      </div>
                      {!readOnly && data.canReceive && showReceive ? (
                        <PaymentControl
                          scope={financialScope}
                          order={order}
                          embedded
                          showProgress={false}
                          showService={false}
                          collectionOnly
                          onBusyChange={reportBusy}
                          onPaymentRegistered={({ balanceCents, version }) => {
                            if (balanceCents === 0) setPaidVersion(version);
                          }}
                        />
                      ) : (
                        <>
                          {requiresFinance && !coherent ? (
                            <p role="status">Carregando pagamento...</p>
                          ) : readOnly && (!hasLedger || !requiresFinance) ? (
                            <dl className="space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <dt>Total</dt>
                                <dd className="font-bold">
                                  {money(data.totalCents)}
                                </dd>
                              </div>
                              {hasLedger && (
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <dt>Recebido</dt>
                                  <dd className="font-bold">
                                    {money(data.receivedCents)}
                                  </dd>
                                </div>
                              )}
                            </dl>
                          ) : (
                            <PaymentBalanceSummary
                              totalCents={
                                hasLedger
                                  ? finance!.totalCents
                                  : data.totalCents
                              }
                              receivedCents={data.receivedCents}
                              refunding={
                                data.cancelled ||
                                (balance !== null && balance < 0)
                              }
                            />
                          )}
                          {readOnly &&
                            (card.accountStatus || data.cancelled || paid) && (
                              <p className="flex items-center gap-2 font-semibold">
                                <Wallet
                                  className="size-5 shrink-0"
                                  aria-hidden="true"
                                />
                                {card.accountStatus ??
                                  (data.cancelled ? "Cancelado" : "Pago")}
                              </p>
                            )}
                          {!readOnly && data.canEdit && (
                            <OrderPaymentPreference
                              key={data.fingerprint}
                              scope={financialScope}
                              order={order}
                              data={data}
                              showCollectionAt={false}
                              onBusyChange={reportBusy}
                              onCancel={close}
                            />
                          )}
                        </>
                      )}
                      {(readOnly || !data.canReceive || !showReceive) &&
                        coherent &&
                        finance && (
                          <InlineOrderSection title="Histórico">
                            <PaymentHistory
                              scope={financialScope}
                              order={order}
                            />
                          </InlineOrderSection>
                        )}
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </OperationalCatalogLayer>
      )}
    </>
  );
}
