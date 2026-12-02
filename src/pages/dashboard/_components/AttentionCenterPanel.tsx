import { OrderConferenceBoard } from "@/pages/operations/OrderConferenceBoard";
import { OrderCorrectionQueue } from "@/pages/operations/OrderCorrectionQueue";
import {
  CorrectionCompletionContext,
  CorrectionOrderDestination,
} from "@/pages/operations/CorrectionOrderDestination";
import {
  hasOperationalRole,
  isManagerRole,
  operationalRoles,
} from "@/convex/auth/rolePermissions";
import { RefundsPanel } from "@/pages/operations/RefundsPanel";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { useCallback, useRef, useState } from "react";
import type { Id } from "@/convex/_generated/dataModel";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { ManagerIssuesPanel } from "./ManagerIssuesPanel";
import { AdministrativeInbox } from "./AdministrativeInbox";
import { OperationalPageHeader } from "./OperationalPageHeader";
import { OperationalReadingSurface } from "./OperationalReadingSurface";
import type { InterfaceScale } from "./InterfaceScalePopover";
import { operationalViewportClassName } from "./OperationalViewport";
import { OrderCancellations } from "@/pages/operations/OrderCancellations";
import { Button } from "@/components/ui/button";
import { AttentionBlocksPanel } from "./AttentionBlocksPanel";
import { AdministrativeReadBoundary } from "./AdministrativeReadBoundary";
import { ProductReviewWorkspace } from "./ProductReviewWorkspace";
type PendingReset = {
  _id: Id<"pinResets">;
  operatorId: string;
  operatorName: string;
  status: "pending" | "approved" | "rejected";
};
export default function AttentionCenterPanel({
  open,
  onClose,
  scale,
  onOpenAgenda,
  initialKey,
  initialUnit,
  initialConferenceOrder,
  onBusyChange,
  returnToOrigin = false,
}: {
  open: boolean;
  onClose: () => void;
  pendingResets?: PendingReset[];
  scale?: InterfaceScale;
  onOpenAgenda?: () => void;
  initialKey?: string;
  initialUnit?: string;
  initialConferenceOrder?: BasketOrder;
  onBusyChange?: (busy: boolean) => void;
  returnToOrigin?: boolean;
}) {
  const { credential, operator } = useOperatorAccess();
  const [inboxOpen, setInboxOpen] = useState(false);
  const [productReviewsOpen, setProductReviewsOpen] = useState(false);
  const permitted = operator?.units.filter((value) => value !== "*") ?? [];
  const units = permitted.length
    ? operator?.units.includes("*") && !permitted.includes("matriz")
      ? [...permitted, "matriz"]
      : permitted
    : ["matriz"];
  const unitContextKey = JSON.stringify([credential, initialKey, initialUnit]);
  const [unitChoice, setUnitChoice] = useState<{
    contextKey: string;
    unit: string;
  } | null>(null);
  const selectedUnit =
    unitChoice?.contextKey === unitContextKey
      ? unitChoice.unit
      : initialUnit && units.includes(initialUnit)
        ? initialUnit
        : units[0];
  const setUnit = (next: string) =>
    setUnitChoice({ contextKey: unitContextKey, unit: next });
  const unit = units.includes(selectedUnit) ? selectedUnit : units[0];
  const manager = isManagerRole(operator?.role);
  const cancellationAccess = manager && unit === "matriz";
  const refundAccess = Boolean(
    operator && hasOperationalRole(operator, ["caixa", "gerente"], unit),
  );
  const initialKeyUnit = initialUnit ?? units[0];
  const contextKey = JSON.stringify([
    credential,
    initialKeyUnit,
    initialKey,
    initialConferenceOrder,
  ]);
  const [busyState, setBusyState] = useState<{
    contextKey: string;
    value: boolean;
  } | null>(null);
  type Source =
    | "catalog"
    | "fulfillment"
    | "correction"
    | "cancellations"
    | "cancellation-mine"
    | "refunds"
    | "refund-result"
    | null;
  const [sourceChoice, setSourceChoice] = useState<{
    contextKey: string;
    source: Source;
  } | null>(null);
  const source: Source =
    sourceChoice?.contextKey === contextKey
      ? sourceChoice.source
      : initialConferenceOrder &&
          initialKey?.startsWith("fulfillment:") &&
          unit === initialKeyUnit
        ? "fulfillment"
        : initialKey?.startsWith("correction:") && unit === initialKeyUnit
          ? "correction"
          : initialKey?.startsWith("refund-result:") && unit === initialKeyUnit
            ? "refund-result"
            : (initialKey === "refunds" || initialKey?.startsWith("refund:")) &&
                refundAccess &&
                unit === initialKeyUnit
              ? "refunds"
              : (initialKey === "cancellation-mine" ||
                    initialKey?.startsWith("cancellation-mine:")) &&
                  unit === "matriz" &&
                  unit === initialKeyUnit
                ? "cancellation-mine"
                : initialKey === "cancellations" &&
                    cancellationAccess &&
                    unit === initialKeyUnit
                  ? "cancellations"
                  : null;
  const setSource = (next: Source) =>
    setSourceChoice({ contextKey, source: next });
  const [conferenceTarget, setConferenceTarget] = useState<{
    contextKey: string;
    unit: string;
    order: BasketOrder;
  } | null>(null);
  const [cancellationTarget, setCancellationTarget] = useState<{
    contextKey: string;
    unit: string;
    changeId: Id<"orderChanges">;
  } | null>(null);
  const [refundTarget, setRefundTarget] = useState<{
    contextKey: string;
    unit: string;
    recordId?: Id<"orderFinancialRecords">;
    changeId?: Id<"orderChanges">;
  } | null>(null);
  const busyOwner = JSON.stringify([
    contextKey,
    unit,
    source,
    source === "cancellations" || source === "cancellation-mine"
      ? cancellationTarget?.changeId
      : undefined,
    source === "fulfillment" ? conferenceTarget?.order : undefined,
    source === "refunds" || source === "refund-result"
      ? refundTarget
      : undefined,
  ]);
  const currentBusyOwner = useRef(busyOwner);
  const pendingOriginReturn = useRef<string | null>(null);
  const [correctedOrder, setCorrectedOrder] = useState<BasketOrder | null>(
    null,
  );
  currentBusyOwner.current = busyOwner;
  const busy = busyState?.contextKey === busyOwner && busyState.value;
  const busyCallbacks = useRef({ onClose, onBusyChange });
  busyCallbacks.current = { onClose, onBusyChange };
  const reportBusy = useCallback((value: boolean) => {
    if (currentBusyOwner.current !== busyOwner) return;
    setBusyState({ contextKey: busyOwner, value });
    busyCallbacks.current.onBusyChange?.(value);
    if (!value && pendingOriginReturn.current === busyOwner) {
      pendingOriginReturn.current = null;
      busyCallbacks.current.onClose();
    }
  }, [busyOwner]);
  if (
    !open ||
    !operator ||
    !(operationalRoles as readonly string[]).includes(operator.role) ||
    !credential
  )
    return null;
  return (
    <CorrectionCompletionContext.Provider value={setCorrectedOrder}>
      <OperationalReadingSurface scale={scale}>
        {correctedOrder ? (
          <CorrectionOrderDestination
            credential={credential}
            unit={unit}
            order={correctedOrder}
            onBack={onClose}
          />
        ) : (
          <div
            data-administrative-direct={
              (returnToOrigin && !source) || undefined
            }
            className={`flex ${operationalViewportClassName} flex-col overflow-hidden ${returnToOrigin && !source ? "bg-transparent" : "bg-[#fbfaf7] dark:bg-[#0b0b0a]"} text-[#27251f] dark:text-[#f4eee4]`}
          >
            {source === "fulfillment" ||
            source === "correction" ||
            (source === "catalog" && manager) ||
            (source === "cancellations" && cancellationAccess) ||
            (source === "cancellation-mine" && unit === "matriz") ||
            (source === "refunds" && refundAccess) ||
            source === "refund-result" ? (
              <>
                <div inert={busy || undefined}>
                  <OperationalPageHeader
                    title={
                      source === "correction"
                        ? "A corrigir"
                        : source === "fulfillment"
                          ? "Separação e conferência"
                          : source === "refunds"
                            ? "Devoluções"
                            : source === "refund-result"
                              ? "Devolução conferida"
                              : source === "cancellation-mine"
                                ? "Minhas solicitações"
                                : source === "cancellations"
                                  ? "Cancelamentos"
                                  : "Pendências por área"
                    }
                    activeFunction={
                      source === "correction"
                        ? "A corrigir"
                        : source === "fulfillment"
                          ? "separacao"
                          : source === "refunds"
                            ? "Devoluções"
                            : source === "refund-result"
                              ? "Devolução conferida"
                              : source === "cancellation-mine"
                                ? "Minhas solicitações"
                                : source === "cancellations"
                                  ? "Cancelamentos"
                                  : "Pendências por área"
                    }
                    unit={unit}
                    backLabel={
                      returnToOrigin
                        ? "Voltar para a tela anterior"
                        : "Voltar às mensagens"
                    }
                    onBack={() => {
                      if (!busy) {
                        if (returnToOrigin) {
                          onClose();
                          return;
                        }
                        setSource(null);
                        setConferenceTarget(null);
                        setCancellationTarget(null);
                        setRefundTarget(null);
                      }
                    }}
                  />
                </div>
                <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                  <div className="mx-auto w-full max-w-2xl p-3 md:p-4">
                    {source === "refunds" || source === "refund-result" ? (
                      <RefundsPanel
                        credential={credential}
                        unit={unit}
                        onBusyChange={reportBusy}
                        recordId={
                          refundTarget?.contextKey === contextKey &&
                          refundTarget.unit === unit
                            ? refundTarget.recordId
                            : source === "refunds" &&
                                initialKey?.startsWith("refund:")
                              ? (initialKey.slice(
                                  "refund:".length,
                                ) as Id<"orderFinancialRecords">)
                              : undefined
                        }
                        changeId={
                          refundTarget?.contextKey === contextKey &&
                          refundTarget.unit === unit
                            ? refundTarget.changeId
                            : source === "refund-result" &&
                                initialKey?.startsWith("refund-result:")
                              ? (initialKey.slice(
                                  "refund-result:".length,
                                ) as Id<"orderChanges">)
                              : undefined
                        }
                      />
                    ) : source === "correction" ? (
                      <OrderCorrectionQueue
                        credential={credential}
                        unit={unit}
                        order={
                          conferenceTarget?.contextKey === contextKey &&
                          conferenceTarget.unit === unit
                            ? conferenceTarget.order
                            : initialConferenceOrder
                        }
                      />
                    ) : source === "fulfillment" ? (
                      <OrderConferenceBoard
                        credential={credential}
                        unit={unit}
                        initialOrder={
                          conferenceTarget?.unit === unit &&
                          conferenceTarget.contextKey === contextKey
                            ? conferenceTarget.order
                            : unit === initialKeyUnit &&
                                initialKey?.startsWith("fulfillment:")
                              ? initialConferenceOrder
                              : undefined
                        }
                      />
                    ) : source === "cancellations" ||
                      source === "cancellation-mine" ? (
                      <OrderCancellations
                        audience={
                          source === "cancellation-mine" ? "mine" : "general"
                        }
                        scope={{ credential, unit, mode: "atendimento" }}
                        initialChangeId={
                          cancellationTarget?.unit === unit &&
                          cancellationTarget.contextKey === contextKey
                            ? cancellationTarget.changeId
                            : source === "cancellation-mine" &&
                                initialKey?.startsWith("cancellation-mine:")
                              ? (initialKey.slice(
                                  "cancellation-mine:".length,
                                ) as Id<"orderChanges">)
                              : undefined
                        }
                        onBusyChange={reportBusy}
                      />
                    ) : (
                      <ManagerIssuesPanel
                        key={credential}
                        open={open}
                        credential={credential}
                        unit={unit}
                        units={units}
                        onUnitChange={setUnit}
                        onBusyChange={reportBusy}
                        scale={scale}
                      />
                    )}
                  </div>
                </main>
              </>
            ) : !initialKey && !returnToOrigin && !inboxOpen ? (
              <>
                <div inert={busy || undefined}>
                  <OperationalPageHeader home title="Centro de Atenção" unit={unit} guideId="attention"
                    onBack={() => { if (!busy) onClose(); }} />
                </div>
                <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                  <AdministrativeReadBoundary
                    scopeKey={JSON.stringify(["attention-blocks", credential, unit])}
                    renderRecovery={(recovery) => recovery ? (
                      <div className="mx-auto w-full max-w-2xl space-y-2 p-3">
                        {recovery}
                        <Button type="button" variant="ghost" className="min-h-11" onClick={() => setInboxOpen(true)}>
                          Mensagens e histórico
                        </Button>
                      </div>
                    ) : null}
                  >
                    <AttentionBlocksPanel scope={{ credential, unit }} manager={manager} units={units}
                      onReview={manager && unit === "matriz" ? () => setProductReviewsOpen(true) : undefined}
                      onUnitChange={setUnit} onBusyChange={reportBusy} onHistory={() => setInboxOpen(true)} />
                  </AdministrativeReadBoundary>
                </main>
              </>
            ) : (
              <AdministrativeInbox
                direct={returnToOrigin}
                messagesOnly={!returnToOrigin && initialKey !== "pending-other"}
                onReturnToOrigin={
                  returnToOrigin
                    ? () => {
                        if (busy) pendingOriginReturn.current = busyOwner;
                        else onClose();
                      }
                    : undefined
                }
                refundAccess={refundAccess}
                key={unit}
                credential={credential}
                unit={unit}
                units={units}
                manager={manager}
                onUnitChange={setUnit}
                onBusyChange={reportBusy}
                scale={scale}
                pendingGroup={
                  initialKey === "pending-other" && unit === initialKeyUnit
                    ? "administrative"
                    : undefined
                }
                initialKey={
                  initialKey !== "cancellations" &&
                  initialKey !== "pending-other" &&
                  unit === initialKeyUnit &&
                  !(
                    initialKey?.startsWith("cancellation:") &&
                    sourceChoice?.contextKey === contextKey
                  )
                    ? initialKey
                    : undefined
                }
                renderHeader={(actions) => (
                  <div inert={busy || undefined}>
                    <OperationalPageHeader
                      home
                      title={inboxOpen && !initialKey ? "Mensagens e histórico" : "Central Administrativa"}
                      activeFunction="Central Administrativa"
                      unit={unit}
                      actions={actions}
                      onBack={() => {
                        if (busy) return;
                        if (inboxOpen) setInboxOpen(false);
                        else onClose();
                      }}
                    />
                  </div>
                )}
                onOpenSource={(s, order, changeId, recordId) => {
                  if (s === "catalog") setSource("catalog");
                  else if (s === "fulfillment" || s === "correction") {
                    setConferenceTarget(
                      order ? { contextKey, unit, order } : null,
                    );
                    setSource(s);
                  } else if (
                    s === "cancellations" ||
                    s === "cancellation-mine"
                  ) {
                    if (
                      cancellationAccess ||
                      (s === "cancellation-mine" && unit === "matriz")
                    ) {
                      setCancellationTarget(
                        changeId ? { contextKey, unit, changeId } : null,
                      );
                      setSource(s);
                    }
                  } else if (s === "refunds" || s === "refund-result") {
                    if (s === "refund-result" || refundAccess) {
                      setRefundTarget({ contextKey, unit, changeId, recordId });
                      setSource(s);
                    }
                  } else onOpenAgenda?.();
                }}
              />
            )}
          </div>
        )}
        {productReviewsOpen && manager && unit === "matriz" && <ProductReviewWorkspace scope={{ credential, unit }}
          onClose={() => setProductReviewsOpen(false)} />}
      </OperationalReadingSurface>
    </CorrectionCompletionContext.Provider>
  );
}
