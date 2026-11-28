import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { MessageCircle } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { useOrderCardControls } from "../catalog/_components/OrderSummaryCard";

type Scope = {
  credential: string;
  unit: string;
  mode: "atendimento" | "delivery";
};
export function OrderStatusMessage({
  scope,
  order,
}: {
  scope: Scope;
  order: BasketOrder;
}) {
  const [open, setOpen] = useState(false);
  const card = useOrderCardControls();
  const preparingSummary = card?.preparingSummary;
  return (
    <>
      <Button
        type="button"
        variant={card?.readySummary || card?.preparingDeliverySummary ? "orderOutline" : "outline"}
        className={`min-h-11 w-full gap-2 ${catalogReadingTextClassName}`}
        onClick={() => setOpen(true)}
      >
        {!preparingSummary && <MessageCircle aria-hidden="true" className="size-5" />}
        Avisar cliente
      </Button>
      <OperationalDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Avisar cliente"
      >
        {open && <MessageContent scope={scope} order={order} />}
      </OperationalDialog>
    </>
  );
}
function MessageContent({
  scope,
  order,
}: {
  scope: Scope;
  order: BasketOrder;
}) {
  const data = useQuery(api.operations.orderNotifications.preview, {
    ...scope,
    order,
  });
  const saveConsent = useMutation(api.operations.orderNotifications.setOrderConsent);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  if (data === undefined) return <p role="status">Preparando mensagem…</p>;
  if (!data)
    return (
      <p role="status">
        O acompanhamento deste pedido já foi encerrado ou a modalidade foi
        alterada.
      </p>
    );
  const phone = data.phone;
  const consent = data.consent;
  async function changeConsent() {
    if (!phone || busy) return;
    setBusy(true);
    setFeedback("");
    try {
      const saved = await saveConsent({
        credential: scope.credential, unit: scope.unit, mode: "atendimento",
        order, active: !consent, confirmedPhone: phone,
      });
      setFeedback(saved ? (consent ? "Autorização retirada." : "Autorização registrada.") : "A API do WhatsApp está pausada.");
    } catch {
      setFeedback("Não foi possível registrar. Atualize o pedido e tente novamente.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={`space-y-3 ${catalogReadingTextClassName}`}>
      <p className="font-bold">WhatsApp Business · {data.protocol}</p>
      <p className="rounded-xl bg-emerald-50 p-3 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-100">
        {data.text}
      </p>
      {!data.estimate && (
        <p>
          Cadastre os prazos de entrega para incluir a previsão na mensagem.
        </p>
      )}
      {data.phone ? (
        <Button asChild className="min-h-11 w-full gap-2 whitespace-normal">
          <a
            href={`https://wa.me/${data.phone}?text=${encodeURIComponent(data.text)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle aria-hidden="true" className="size-5" />
            Abrir WhatsApp Business
          </a>
        </Button>
      ) : (
        <p role="status">
          Confira o telefone do cliente para abrir o WhatsApp.
        </p>
      )}
      <p className="text-[length:var(--catalog-text-sm)] text-muted-foreground">
        Confira a conversa e toque em Enviar no WhatsApp Business.
      </p>
      <details className="border-t border-border pt-2">
        <summary className="min-h-11 font-semibold">API oficial</summary>
        <div className="space-y-2 py-2">
          <p>{data.flow ? "API ativa." : "API aguardando configuração."}</p>
          <p>
            {data.flow === "odoo" ? "Avisos ao receber o pedido e quando estiver pronto."
              : "Avisos no início do preparo e na saída para entrega."}
          </p>
          {scope.mode === "atendimento" && data.phone && (data.flow || consent) && (
            <Button type="button" variant="outline" disabled={busy} onClick={() => void changeConsent()}>
              {consent ? "Retirar autorização" : "Registrar autorização do cliente"}
            </Button>
          )}
          {feedback && <p role="status">{feedback}</p>}
        </div>
      </details>
    </div>
  );
}
