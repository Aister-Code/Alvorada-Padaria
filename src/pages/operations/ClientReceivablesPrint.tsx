import { useRef, useState } from "react";
import { useQuery } from "convex/react";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { ClientChoice } from "../clientes/CustomerAddressFields";
import { useClientRequests, clientRequestId } from "../clientes/clientRequests";
import { toast } from "@/components/providers/operationToast";
import { ConvexError } from "convex/values";
import {
  receivablePrintPreviewRef,
  receivablePrintEnqueueRef,
  clientFinanceError,
  type ClientFinanceScope,
} from "./clientFinanceReferences";
import {
  printErrorMessage,
  printQueuedMessage,
} from "./attendancePrintPresentation";
// @ts-expect-error The plain JavaScript layout is shared with the physical print agent.
import { thermalLayout } from "../../../scripts/printing/thermal-layout.mjs";

export function ClientReceivablesPrint({
  scope,
  clientId,
  keys,
  onClose,
}: {
  scope: ClientFinanceScope;
  clientId: Id<"clientRegistrations">;
  keys: string[];
  onClose: () => void;
}) {
  const [format, setFormat] = useState<"summary" | "detailed">("summary");
  const [preview, setPreview] = useState(false),
    [busy, setBusy] = useState(false);
  const [queued, setQueued] = useState(false);
  const http = useClientRequests(),
    flight = useRef(false),
    request = useRef<{ signature: string; id: string } | null>(null);
  const data = useQuery(receivablePrintPreviewRef, {
    ...scope,
    clientId,
    keys,
    format,
  });
  const send = async () => {
    if (!data || !data.companyReady || flight.current || queued) return;
    flight.current = true;
    setBusy(true);
    const signature = JSON.stringify([data.fingerprint, format, keys]);
    if (request.current?.signature !== signature)
      request.current = { signature, id: clientRequestId() };
    try {
      const result = await http.mutation(receivablePrintEnqueueRef, {
        ...scope,
        clientId,
        keys,
        format,
        fingerprint: data.fingerprint,
        requestId: request.current.id,
      });
      setQueued(true);
      toast.success(printQueuedMessage(result.station));
    } catch (error) {
      toast.error(
        error instanceof ConvexError &&
          String(error.data).startsWith("receivable_")
          ? clientFinanceError(error)
          : printErrorMessage(error),
      );
    } finally {
      flight.current = false;
      setBusy(false);
    }
  };
  let lines: Array<{
    text: string;
    size: number;
    bold: boolean;
    align: "left" | "right" | "center";
  }> = [];
  if (data && preview) lines = thermalLayout(data.document);
  return (
    <OperationalDialog
      open
      title={preview ? "Prévia do extrato" : "Imprimir extrato"}
      navigation={{
        backLabel: preview ? "Voltar às opções" : "Voltar às contas",
        subtitle: `${keys.length} conta(s) selecionada(s)`,
      }}
      busy={busy}
      onClose={() => {
        if (!busy) {
          if (preview) setPreview(false);
          else onClose();
        }
      }}
      footer={
        preview ? (
          <Button
            className="h-auto min-h-14 w-full whitespace-normal py-3 leading-snug"
            size="lg"
            disabled={!data?.companyReady || busy || queued}
            onClick={() => void send()}
          >
            {busy
              ? "Enviando…"
              : queued
                ? "Extrato enviado à fila"
                : "Imprimir no Caixa"}
          </Button>
        ) : (
          <Button
            className="w-full"
            size="lg"
            disabled={!data}
            onClick={() => setPreview(true)}
          >
            Ver prévia
          </Button>
        )
      }
    >
      <div className="space-y-4">
        {!preview ? (
          <>
            <p>
              Escolha o modelo. Ambos incluem espaço para nome, assinatura e
              data.
            </p>
            <ClientChoice
              active={format === "summary"}
              onChange={() => {
                setFormat("summary");
                setQueued(false);
              }}
            >
              Resumido · compras, vencimentos e saldos
            </ClientChoice>
            <ClientChoice
              active={format === "detailed"}
              onChange={() => {
                setFormat("detailed");
                setQueued(false);
              }}
            >
              Detalhado · inclui itens, personalizações e vendedor
            </ClientChoice>
            <p className="text-sm text-muted-foreground">
              Documento para conferência das contas. Recibos de pagamento
              continuam separados.
            </p>
          </>
        ) : (
          <div
            aria-label="Extrato térmico para assinatura"
            className="mx-auto max-w-[22rem] bg-white p-4 font-mono text-black shadow-sm"
            style={{ lineHeight: 1.45 }}
          >
            {lines.map((line, i) => (
              <div
                key={i}
                style={{
                  textAlign: line.align,
                  fontWeight: line.bold ? 700 : 400,
                  fontSize: `${line.size * 1.15}px`,
                  minHeight: line.text ? undefined : "1.5em",
                  whiteSpace: "pre-wrap",
                  overflowWrap: "anywhere",
                }}
              >
                {line.text}
              </div>
            ))}
          </div>
        )}
        {!data && <p role="status">Preparando extrato…</p>}
        {data && !data.companyReady && (
          <p role="alert">
            Preencha os dados em Caixa &gt; Empresa e impressão antes de
            imprimir.
          </p>
        )}
        {data && !data.station.online && (
          <p className="text-sm text-muted-foreground">
            A estação do Caixa está desconectada. A impressão ficará na fila até
            a conexão.
          </p>
        )}
      </div>
    </OperationalDialog>
  );
}
