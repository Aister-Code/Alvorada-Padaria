import { useContext, useState } from "react";
import { PreparationSentContext } from "../whatsapp/CatalogAcceptance";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { Button } from "@/components/ui/button";
import { OperationalCatalogLayer } from "../catalog/_components/OperationalCatalogLayer";
import VendaPage from "../venda/page";
import { useClientRequests, clientRequestId } from "../clientes/clientRequests";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { operationalSaveErrorMessage } from "../catalog/_components/operationalFeedback";
import { useOrderCardControls } from "../catalog/_components/OrderSummaryCard";
import { ReceivedPrepareButton } from "../catalog-reception/ReceivedDelivery";

/** Opens the existing live PDV review; this bridge never writes an order. */
export function BalcaoOrderConfirmation({
  scope,
  pedidoId,
}: {
  scope: { credential: string; unit: string };
  pedidoId: Id<"pedidos">;
}) {
  const { operator } = useOperatorAccess();
  const card = useOrderCardControls();
  const cartScope = {
    credential: scope.credential,
    unit: scope.unit,
    pedidoId,
  };
  const data = useQuery(api.venda.cart.detail, cartScope);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pendingAtSend, setPendingAtSend] = useState(false);
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback();
  const delivery = data?.pedido.modalidadeAtendimento === "delivery";
  const preparationSent = useContext(PreparationSentContext);
  async function sendDelivery() {
    if (busy || !data) return;
    setBusy(true);
    setPendingAtSend(false);
    try {
      const review = await http.query(api.venda.cart.review, cartScope);
      await http.mutation(api.venda.cart.confirm, {
        ...cartScope,
        expectedReviewHash: review.hash,
        requestId: clientRequestId(),
      });
      feedback.show({
        kind: "success",
        message: "Pedido enviado para preparo.",
      });
      preparationSent?.({ kind: "presencial", pedidoId });
    } catch (error) {
      if (card?.receivedDeliveryActions && typeof error === "object" && error && "data" in error && error.data === "received_delivery_pending")
        setPendingAtSend(true);
      else feedback.show({
        kind: "error",
        message: operationalSaveErrorMessage(error),
      });
    } finally {
      setBusy(false);
    }
  }
  const available =
    data &&
    ["aberto", "reaberto"].includes(data.pedido.status) &&
    data.itens.length > 0 &&
    !data.itens.some((item) => item.presencialSentAt !== undefined);
  return (
    <>
      {available && (delivery && card?.receivedDeliveryActions ? (
        <ReceivedPrepareButton compact={Boolean(card.receivedDeliverySummary && !card.detailsOpen)}
          blocked={Boolean(card.receivedPreparationBlocked)} failedWithPending={pendingAtSend}
          supportHost={card.detailsOpen ? card.readyReleaseSupportHost : undefined} busy={busy} onSend={() => void sendDelivery()} />
      ) : (
        <Button
          type="button"
          className="min-h-11 w-full whitespace-normal font-bold"
          disabled={busy}
          onClick={() => (delivery ? void sendDelivery() : setOpen(true))}
        >
          {busy
            ? "Enviando…"
            : delivery
              ? "Enviar para preparo"
              : "Confirmar pedido"}
        </Button>
      ))}
      {open && data && operator && (
        <OperationalCatalogLayer
          title="Revisar pedido"
          busy={busy}
          onClose={() => setOpen(false)}
          delegateEscape
        >
          {() => (
            <VendaPage
              operator={operator}
              initialOrder={{
                pedidoId,
                numero: data.pedido.numero,
                canalOrigem: data.pedido.canalOrigem,
                modalidade: data.pedido.modalidadeAtendimento,
              }}
              reviewOnOpen
              backLabel="Voltar para o pedido"
              onBack={() => setOpen(false)}
              onOrderClosed={() => setOpen(false)}
              onBusyChange={setBusy}
            />
          )}
        </OperationalCatalogLayer>
      )}
      {feedback.node}
    </>
  );
}
