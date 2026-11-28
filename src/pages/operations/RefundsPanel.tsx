import { useEffect, useRef, useState } from "react";
import { useQuery } from "convex/react";
import type { Id } from "@/convex/_generated/dataModel";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import {
  OrderSummaryCard,
  OperationalOrderHeading,
} from "../catalog/_components/OrderSummaryCard";
import { OperationalOrderContact } from "../catalog/_components/OperationalOrderContact";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import { TrackingBoundary } from "../catalog/_components/OrderTracking";
import {
  FinanceQueue,
  FinancialDetail,
  FinancialHistory,
} from "./FinanceQueue";
import { RefundResultDetails } from "./RefundResultDetails";
import {
  refundDetailRef,
  refundResultDetailRef,
  refundResultReadRef,
  type RefundResult,
  refundPaymentFacts,
  refundIsComplete,
  refundPresentedAmount,
} from "./refundReferences";
import { useClientRequests } from "../clientes/clientRequests";
import { ProductionPrintControl } from "./ProductionPrintControl";
import { OrderActionsMenu } from "./OrderActionsMenu";

export function RefundsPanel({
  credential,
  unit,
  recordId,
  changeId,
  onBusyChange,
}: {
  credential: string;
  unit: string;
  recordId?: Id<"orderFinancialRecords">;
  changeId?: Id<"orderChanges">;
  onBusyChange?: (busy: boolean) => void;
}) {
  return (
    <TrackingBoundary
      key={`${credential}:${unit}:${recordId ?? ""}:${changeId ?? ""}`}
      audience="operator"
    >
      {changeId ? (
        <RefundResponse
          credential={credential}
          unit={unit}
          changeId={changeId}
        />
      ) : recordId ? (
        <RefundTarget
          credential={credential}
          unit={unit}
          recordId={recordId}
          onBusyChange={onBusyChange}
        />
      ) : (
        <FinanceQueue
          scope={{ credential, unit, mode: "caixa" }}
          view="check"
          refundsOnly
          onBusyChange={onBusyChange}
        />
      )}
    </TrackingBoundary>
  );
}

function RefundTarget({
  credential,
  unit,
  recordId,
  onBusyChange,
}: {
  credential: string;
  unit: string;
  recordId: Id<"orderFinancialRecords">;
  onBusyChange?: (busy: boolean) => void;
}) {
  const target = useQuery(refundDetailRef, { credential, unit, recordId });
  if (target === undefined) return <p role="status">Carregando devolução...</p>;
  if (!target) return <p role="alert">Devolução indisponível.</p>;
  return (
    <RefundFinancialCard
      credential={credential}
      unit={unit}
      order={target.order}
      onBusyChange={onBusyChange}
    />
  );
}

function RefundFinancialCard({
  credential,
  unit,
  order,
  onBusyChange,
}: {
  credential: string;
  unit: string;
  order: BasketOrder;
  onBusyChange?: (busy: boolean) => void;
}) {
  const scope = { credential, unit, mode: "caixa" as const };
  const [busy, setBusy] = useState(false);
  const reportBusy = (next: boolean) => {
    setBusy(next);
    onBusyChange?.(next);
  };
  const detail = useQuery(api.operations.finance.detail, { ...scope, order });
  if (!detail) return <p role="status">Carregando pagamento...</p>;
  return (
    <div inert={busy || undefined}>
      <OrderSummaryCard
        title={`Pedido ${detail.number}`}
        protocol={detail.number}
        heading={
          <OperationalOrderHeading
            name={detail.customer}
            timestamp={detail.cardSummary?.submittedAt}
          />
        }
        tools={
          <>
            {detail.cardSummary?.productionForwarded && (
              <ProductionPrintControl
                credential={credential}
                unit={unit}
                order={order}
              />
            )}
            <OperationalOrderContact
              credential={credential}
              unit={unit}
              order={order}
              protocol={detail.number}
            />
          </>
        }
        actions={
          <OrderActionsMenu scope={scope} order={order} hideEditAction />
        }
        totalCents={refundPresentedAmount(
          detail.record,
          detail.refundStatus,
          detail.totalCents,
        )}
        facts={refundPaymentFacts(detail.cardSummary, detail.record)}
        operational
        readingPriority="payment"
        showOrderItemsLabel={false}
        orderItems={
          <InlineOrderSection
            title={
              detail.refundStatus?.stage === "refund"
                ? "Devolução pendente"
                : detail.refundStatus?.stage === "check"
                  ? "A conferir"
                  : refundIsComplete(detail.record)
                    ? "Devolução conferida"
                    : "Pagamento"
            }
            defaultOpen
          >
            <FinancialDetail
              scope={scope}
              order={order}
              view="check"
              onBusyChange={reportBusy}
            />
          </InlineOrderSection>
        }
        sections={
          <InlineOrderSection title="Histórico do pedido">
            <FinancialHistory scope={scope} order={order} />
          </InlineOrderSection>
        }
      />
    </div>
  );
}

function RefundResponse({
  credential,
  unit,
  changeId,
}: {
  credential: string;
  unit: string;
  changeId: Id<"orderChanges">;
}) {
  const result = useQuery(refundResultDetailRef, {
    credential,
    unit,
    changeId,
  });
  if (result === undefined) return <p role="status">Carregando devolução...</p>;
  if (!result) return <p role="alert">Resultado indisponível.</p>;
  return (
    <>
      <OrderSummaryCard
        title={`Devolução · Pedido ${result.number ?? ""}`}
        protocol={result.number ?? undefined}
        heading={
          <OperationalOrderHeading
            name={result.customer ?? "Cliente"}
            timestamp={result.checked.at}
          />
        }
        totalCents={result.amountCents}
      >
        <RefundResultDetails result={result} />
      </OrderSummaryCard>
      {result.canRead && (
        <ReadRefundResult
          key={`${result.eventId}:${result.unread}`}
          credential={credential}
          unit={unit}
          result={result}
        />
      )}
    </>
  );
}

function ReadRefundResult({
  credential,
  unit,
  result,
}: {
  credential: string;
  unit: string;
  result: RefundResult;
}) {
  const requests = useClientRequests();
  const requestsRef = useRef(requests);
  requestsRef.current = requests;
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!result.unread) return;
    let active = true;
    void requestsRef.current
      .mutation(refundResultReadRef, {
        credential,
        unit,
        changeId: result.changeId,
        eventId: result.eventId,
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [
    credential,
    unit,
    result.changeId,
    result.eventId,
    result.unread,
    attempt,
  ]);
  return failed ? (
    <div>
      <p role="alert" className="text-red-800 dark:text-red-200">
        Não foi possível registrar a leitura.
      </p>
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          setFailed(false);
          setAttempt((value) => value + 1);
        }}
      >
        Tentar novamente
      </Button>
    </div>
  ) : null;
}
