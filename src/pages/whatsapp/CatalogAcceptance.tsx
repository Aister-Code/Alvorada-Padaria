import { createContext, useEffect, useRef, useState, useContext } from "react";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { CatalogRequestReceipt } from "@/convex/catalog/requestContracts";
import type {
  AttendanceReview,
  CatalogAcceptanceResult,
} from "@/convex/catalog/attendanceContracts";
import { Button } from "@/components/ui/button";
import { useOrderCardControls } from "../catalog/_components/OrderSummaryCard";
import { ReceivedPrepareButton } from "../catalog-reception/ReceivedDelivery";
import { cn } from "@/lib/utils";
import {
  catalogReadingTextClassName,
  catalogProductDescriptionToneClassName,
  catalogSectionTitleClassName,
} from "../catalog/_components/CatalogChoicePrimitives";

// eslint-disable-next-line react-refresh/only-export-components -- Shared operational send destination.
export const PreparationSentContext = createContext<
  ((order: BasketOrder, protocol?: string) => void) | null
>(null);
const connectionErrorMessage = "Erro ao conectar. Tente novamente.";
export function CatalogAcceptance({
  credential,
  requestId,
  review,
  compact = false,
  showAction = true,
  onReview,
  sendToPreparation = false,
  onAccepted,
}: {
  credential: string;
  requestId: CatalogRequestReceipt["requestId"];
  review: Pick<AttendanceReview, "version" | "canAccept"> &
    Partial<Pick<AttendanceReview, "accepted" | "routes">>;
  compact?: boolean;
  showAction?: boolean;
  onReview?: () => void;
  sendToPreparation?: boolean;
  onAccepted?: (result: CatalogAcceptanceResult) => void;
}) {
  const accept = useMutation(api.catalog.attendanceOrders.accept);
  const card = useOrderCardControls();
  const preparationSent = useContext(PreparationSentContext);
  const inFlight = useRef(false);
  const mounted = useRef(true);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<CatalogAcceptanceResult | null>(null);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const code =
    error && typeof error === "object" && "data" in error ? error.data : null;
  if (code === "client_unauthenticated" || code === "client_forbidden")
    throw error;
  const accepted = review.accepted ?? saved;
  const needsReview =
    !review.canAccept || code === "attendance_review_required";
  const received = Boolean(card?.receivedDeliveryActions && compact && sendToPreparation);

  const onAccept = async () => {
    if (inFlight.current || accepted || needsReview) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await accept({
        credential,
        unit: "matriz",
        mode: "atendimento",
        requestId,
        expectedVersion: review.version,
      });
      // Reactive queues can remove this row before the mutation ACK arrives.
      // The page still needs the confirmed destination even after that removal.
      onAccepted?.(result);
      if (sendToPreparation) preparationSent?.({ kind: "catalog", requestId }, card?.protocol);
      if (mounted.current) {
        setSaved(result);
      }
    } catch (cause) {
      if (mounted.current) setError(cause);
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  };

  if (received && !accepted && (!needsReview || card?.receivedPreparationBlocked))
    return <ReceivedPrepareButton compact={Boolean(card?.receivedDeliverySummary && !card.detailsOpen)}
      blocked={Boolean(card?.receivedPreparationBlocked)} failedWithPending={code === "received_delivery_pending"}
      errorMessage={error ? connectionErrorMessage : undefined}
      supportHost={card?.detailsOpen ? card.readyReleaseSupportHost : undefined} busy={busy} onSend={() => void onAccept()} />;

  if (compact)
    return (
      <div className="min-w-0 space-y-1" aria-busy={busy}>
        {accepted ? (
          <span
            role="status"
            className={`font-bold text-[#465b35] dark:text-[#bbd4a5] ${catalogReadingTextClassName}`}
          >
            {sendToPreparation ? "Enviado para preparo" : "Aceito"}
          </span>
        ) : (
          <Button
            type="button"
            data-operational-guide-unit="matriz" data-operational-guide-step={20}
            className={`h-auto min-h-11 min-w-0 whitespace-normal px-3 py-1.5 font-bold ${catalogReadingTextClassName}`}
            disabled={busy || (needsReview && !onReview)}
            onClick={() => {
              if (needsReview) onReview?.();
              else void onAccept();
            }}
          >
            {busy
              ? sendToPreparation
                ? "Enviando…"
                : "Aceitando…"
              : needsReview
                ? "Revisar"
                : sendToPreparation
                  ? "Enviar para preparo"
                  : "Aceitar"}
          </Button>
        )}
        {(Boolean(error) || needsReview) && (
          <p role="alert" className="max-w-48 text-sm font-semibold">
            {needsReview
              ? "Revise o pedido atualizado."
              : connectionErrorMessage}
          </p>
        )}
      </div>
    );

  if (!accepted && !showAction && !needsReview && !error) return null;

  return (
    <section
      className={`space-y-3 border-t border-[#e6dfd5] pt-3 dark:border-border/50 ${catalogReadingTextClassName}`}
      aria-label="Conferência do pedido"
      aria-busy={busy}
    >
      {accepted ? (
        <div role="status" className={catalogProductDescriptionToneClassName}>
          <p
            className={cn(
              catalogSectionTitleClassName,
              "text-[#465b35] dark:text-[#bbd4a5]",
            )}
          >
            {sendToPreparation ? "Enviado para preparo" : "Pedido aceito"}
          </p>
          <p className="text-[length:var(--catalog-text-sm,12px)]">
            {accepted.acceptedBy.name} ·{" "}
            <time dateTime={new Date(accepted.acceptedAt).toISOString()}>
              {new Intl.DateTimeFormat("pt-BR", {
                dateStyle: "short",
                timeStyle: "short",
              }).format(accepted.acceptedAt)}
            </time>
          </p>
        </div>
      ) : (
        <>
          {needsReview && (
            <p role="alert">Pedido alterado. Revise antes de aceitar.</p>
          )}
          {Boolean(error) && !needsReview && (
            <p role="alert">{connectionErrorMessage}</p>
          )}
          {showAction && (
            <Button
              type="button"
              data-operational-guide-unit="matriz" data-operational-guide-step={20}
              size="lg"
              className={`min-h-11 w-full font-bold ${catalogReadingTextClassName}`}
              disabled={busy || needsReview}
              onClick={() => {
                void onAccept();
              }}
            >
              {sendToPreparation ? "Enviar para preparo" : "Aceitar pedido"}
            </Button>
          )}
        </>
      )}
    </section>
  );
}
