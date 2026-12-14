import { useEffect, useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { makeFunctionReference } from "convex/server";
import { ConvexError } from "convex/values";
import { Copy, CreditCard, MessageCircle, QrCode } from "lucide-react";
import qrcode from "qrcode-generator";
import { Button } from "@/components/ui/button";
import type { Id } from "@/convex/_generated/dataModel";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { formatPaymentCents } from "@/convex/operations/financeContracts";
import { operationalWhatsAppHref } from "../catalog/_components/OperationalOrderFacts";
import { CatalogChoiceMarker, catalogChoiceRowClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { OrderCardStatus } from "../catalog/_components/ServiceCommunication";
import { useClientRequests } from "../clientes/clientRequests";
import type { FinanceScope } from "./PaymentControl";

type Scope = FinanceScope & { order: BasketOrder };
type PixState = "creating" | "pending" | "paid" | "expired" | "review";
type PixCharge = {
  id: Id<"deliveryPixCharges">; state: PixState; amountCents: number; account: string;
  expiresAt: number; payload: string | null; paidAt: number | null;
};
type PixData = {
  configured: boolean; canGenerate: boolean; account: string | null; balanceCents: number;
  confirmCard: boolean; number: string; phone: string | null; terminal: string | null; charge: PixCharge | null;
};
const read = makeFunctionReference<"query", Scope, PixData | null>("operations/deliveryPix:read");
const generate = makeFunctionReference<"mutation", Scope & { cardCleared: boolean }, PixCharge | null>("operations/deliveryPix:generate");
const terminal = makeFunctionReference<"action", Scope, { displayed: boolean }>("operations/deliveryPixProvider:showOnTerminal");

const labels: Record<PixState, string> = {
  creating: "Gerando cobrança Pix",
  pending: "Aguardando confirmação do banco",
  paid: "Pix confirmado pelo banco",
  expired: "Cobrança Pix expirada",
  review: "Pix precisa de conferência no Caixa",
};

export function DeliveryPixStatus({ state }: { state: PixState }) {
  return (
    <OrderCardStatus tone={state === "paid" ? "success" : state === "review" ? "danger" : "warning"}>
      {labels[state]}
    </OrderCardStatus>
  );
}

export function useDeliveryPix(scope?: Scope) {
  return useQuery(read, scope ?? "skip");
}

export function DeliveryPixCharge({ scope, data, onBack }: {
  scope: Scope; data?: PixData | null; onBack: () => void;
}) {
  const http = useClientRequests();
  const [cardCleared, setCardCleared] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const charge = data?.charge;
  const [expiredId, setExpiredId] = useState<Id<"deliveryPixCharges">>();
  const chargeId = charge?.id;
  const expiresAt = charge?.expiresAt;
  useEffect(() => {
    if (!chargeId || !expiresAt) return;
    const timer = window.setTimeout(() => setExpiredId(chargeId), Math.max(0, expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [chargeId, expiresAt]);
  const payload = chargeId !== expiredId ? charge?.payload : null;
  const qr = useMemo(() => {
    if (!payload || !showQr) return null;
    const code = qrcode(0, "M");
    code.addData(payload);
    code.make();
    return code.createDataURL(4, 16);
  }, [payload, showQr]);
  const active = charge?.state === "creating" || charge?.state === "pending" || charge?.state === "review";
  const money = formatPaymentCents(charge?.amountCents ?? data?.balanceCents ?? 0);
  const contact = data?.phone ? operationalWhatsAppHref(data.phone) : null;
  const message = `Olá! Segue o Pix do pedido ${data?.number} no valor de ${money}.\n\n${payload ?? ""}`;
  const whatsapp = contact && payload ? `${contact}?text=${encodeURIComponent(message)}` : null;
  const run = async (action: () => Promise<unknown>, success?: string) => {
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      await action();
      if (success) setFeedback(success);
    } catch (cause) {
      const code = cause instanceof ConvexError ? cause.data : null;
      setError(code === "delivery_pix_terminal_unavailable"
        ? "A maquineta não confirmou a exibição. Mostre o QR nesta tela."
        : code === "delivery_pix_confirm_card"
          ? "Confirme primeiro que não há tentativa de cartão em andamento."
          : "Não foi possível concluir. Confira a cobrança antes de tentar de novo.");
    } finally { setBusy(false); }
  };
  return (
    <section aria-label="Pix na conta" className="space-y-3 rounded-xl border border-border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong>Pix na conta · {money}</strong>
        {!active && <Button type="button" variant="ghost" className="min-h-11" disabled={busy} onClick={onBack}>Outras formas</Button>}
      </div>
      {data === undefined ? <p role="status">Consultando integração Pix…</p> : (
        <>
          <p className="text-muted-foreground">{charge?.account ?? data?.account ?? "Integração bancária ainda não configurada."}</p>
          {charge && <DeliveryPixStatus state={charge.state} />}
          {charge?.state === "review" && <p>Confira o recebimento no banco antes de registrar outro pagamento.</p>}
          {charge?.state === "pending" && chargeId === expiredId && (
            <p>O prazo do código terminou. Aguarde a última consulta ao banco.</p>
          )}
          {!active && data?.canGenerate && data.balanceCents > 0 && (
            <>
              {data.confirmCard && (
                <button type="button" role="checkbox" aria-checked={cardCleared} disabled={busy}
                  className={`flex min-h-11 items-center gap-2 text-left ${catalogChoiceRowClassName}`}
                  onClick={() => setCardCleared(!cardCleared)}>
                  <CatalogChoiceMarker active={cardCleared} disabled={busy} />
                  Confirmei que não há cobrança de cartão em andamento
                </button>
              )}
              <Button type="button" className="min-h-11 w-full whitespace-normal"
                disabled={busy || (data.confirmCard && !cardCleared)}
                onClick={() => void run(() => http.mutation(generate, { ...scope, cardCleared }))}>
                <QrCode aria-hidden="true" className="size-5" /> Gerar Pix de {formatPaymentCents(data.balanceCents)}
              </Button>
            </>
          )}
          {payload && (
            <>
              <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => setShowQr(!showQr)} aria-expanded={showQr}>
                <QrCode aria-hidden="true" className="size-5" /> {showQr ? "Ocultar QR" : "Mostrar QR nesta tela"}
              </Button>
              {qr && <img className="mx-auto max-w-full rounded-md" src={qr} alt={`QR Code Pix de ${money}`} />}
              {data?.terminal && <Button type="button" variant="outline" className="min-h-11 w-full whitespace-normal" disabled={busy}
                onClick={() => void run(() => http.action(terminal, scope), "QR exibido na maquineta.")}>
                <CreditCard aria-hidden="true" className="size-5" /> Mostrar QR na {data.terminal}
              </Button>}
              {whatsapp && <Button asChild variant="outline" className="min-h-11 w-full whitespace-normal">
                <a href={whatsapp} target="_blank" rel="noopener noreferrer">
                  <MessageCircle aria-hidden="true" className="size-5" /> Abrir WhatsApp com o Pix
                </a>
              </Button>}
              <Button type="button" variant="ghost" className="min-h-11 w-full" disabled={busy}
                onClick={() => void run(() => navigator.clipboard.writeText(payload), "Código Pix copiado.")}>
                <Copy aria-hidden="true" className="size-4" /> Copiar código Pix
              </Button>
            </>
          )}
        </>
      )}
      {feedback && <p role="status">{feedback}</p>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
    </section>
  );
}
