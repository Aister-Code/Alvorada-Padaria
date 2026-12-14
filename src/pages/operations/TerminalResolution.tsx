import { useRef, useState, type ReactNode } from "react";
import { useQuery } from "convex/react";
import { CreditCard, Send } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";

export function UnavailableTerminal({ children }: { children?: ReactNode }) {
  return (
    <section
      aria-label="Maquineta"
      className="space-y-2 rounded-lg border border-border p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">Maquineta</span>
        <span className="rounded-md bg-amber-100 px-2 py-1 text-sm font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-100">
          Indisponível
        </span>
      </div>
      <p role="status">Nenhuma maquineta disponível para este recebimento.</p>
      {children}
    </section>
  );
}

export function TerminalResolution({
  scope,
  order,
  paymentMode,
  disabled = false,
}: {
  scope: { credential: string; unit: string };
  order: BasketOrder;
  paymentMode?: "atendimento" | "delivery" | "caixa";
  disabled?: boolean;
}) {
  const context = { credential: scope.credential, unit: scope.unit, order };
  const data = useQuery(api.operations.terminals.contextual, {
    ...context,
    ...(paymentMode ? { paymentMode } : {}),
  });
  const http = useClientRequests();
  const [terminalId, setTerminal] = useState("");
  const [operatorId, setOperator] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  const [showLink, setShowLink] = useState(!paymentMode);
  const [requested, setRequested] = useState(false);
  const requestId = useRef<string | null>(null);
  const sending = useRef(false);
  if (!data?.terminals) return null;
  const canLink = data.canLink !== false;
  const terminal = data.terminals.find((row) => row.id === terminalId);
  const field =
    "mt-1 block min-h-11 w-full rounded-lg border border-border bg-background px-2";

  return (
    <InlineOrderSection
      title="Resolver aqui"
      defaultOpen={Boolean(paymentMode)}
    >
      <div className="space-y-3">
        {paymentMode && canLink && !showLink && (
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full justify-start"
            disabled={disabled || busy}
            onClick={() => setShowLink(true)}
          >
            <CreditCard aria-hidden="true" /> Vincular maquineta
          </Button>
        )}
        {paymentMode && data.canRequest && (
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full justify-start"
            disabled={disabled || busy || requested}
            onClick={async () => {
              if (sending.current || requested) return;
              sending.current = true;
              setBusy(true);
              setResult("");
              requestId.current ??= clientRequestId();
              try {
                await http.mutation(
                  api.operations.terminals.requestFromCashier,
                  {
                    ...context,
                    paymentMode,
                    operationId: requestId.current,
                  },
                );
                setRequested(true);
                setResult("Solicitação enviada ao Caixa.");
              } catch {
                setResult(
                  "Não foi possível solicitar a maquineta. Tente novamente.",
                );
              } finally {
                sending.current = false;
                setBusy(false);
              }
            }}
          >
            <Send aria-hidden="true" /> Solicitar ao Caixa
          </Button>
        )}
        {canLink && showLink && (
          <>
            <p>
              Entregador deste pedido · <strong>{data.courier}</strong>
            </p>
            {!!data.terminals.length && (
              <label className="block">
                Maquineta disponível
                <select
                  className={field}
                  value={terminalId}
                  onChange={(e) => setTerminal(e.target.value)}
                  disabled={busy || disabled}
                >
                  <option value="">Selecionar</option>
                  {data.terminals.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {!data.terminals.length && (
              <p role="status">Nenhuma maquineta livre e sem pendência.</p>
            )}
            {!!data.terminals.length && !!data.operators.length && (
              <label className="block">
                Colaborador para autorização de uso único
                <select
                  className={field}
                  value={operatorId}
                  onChange={(e) => setOperator(e.target.value)}
                  disabled={busy}
                >
                  <option value="">Vincular eu mesmo</option>
                  {data.operators.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {operatorId && (
              <label className="block">
                Motivo
                <Input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={500}
                  disabled={busy}
                />
              </label>
            )}
            {!!data.terminals.length && (
              <Button
                type="button"
                disabled={
                  disabled ||
                  !terminal ||
                  busy ||
                  (!!operatorId && reason.trim().length < 3)
                }
                onClick={async () => {
                  if (!terminal || busy) return;
                  setBusy(true);
                  setResult("");
                  try {
                    if (operatorId) {
                      await http.mutation(
                        api.operations.terminals.grantContextualLink,
                        {
                          ...context,
                          operatorId: operatorId as Id<"operators">,
                          terminalId: terminal.id,
                          reason,
                        },
                      );
                      setResult(
                        "Autorização de uso único concedida para este pedido por 15 minutos.",
                      );
                    } else {
                      await http.mutation(api.operations.terminals.change, {
                        ...context,
                        terminalId: terminal.id,
                        action: "issue",
                        expectedVersion: terminal.version,
                        operationId: clientRequestId(),
                      });
                      setResult(
                        "Maquineta vinculada ao entregador deste pedido.",
                      );
                    }
                  } catch {
                    setResult(
                      "Não foi possível concluir. Confira a disponibilidade e a autorização.",
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {operatorId ? "Autorizar este vínculo" : "Vincular maquineta"}
              </Button>
            )}
          </>
        )}
        {result && <p role="status">{result}</p>}
      </div>
    </InlineOrderSection>
  );
}
