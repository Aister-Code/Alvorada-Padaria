import { useContext, useEffect, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import type { Id } from "@/convex/_generated/dataModel";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import {
  canReadAttendancePrints,
  type PrintJobState,
} from "@/convex/operations/attendancePrintContracts";
import { OperatorContext } from "@/auth/sessionCredential";
import { Printer, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import {
  CatalogChoiceMarker,
  catalogReadingTextClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import { HistoryGroup, HistoryRecord } from "./OperationalHistory";
import {
  attendancePrintHistoryRef,
  reprintCashPrintRef,
  retryCashPrintRef,
} from "./attendancePrintReferences";
import {
  printErrorMessage,
  printKindName,
  printStateName,
} from "./attendancePrintPresentation";

const eventName = {
  queued: "Solicitação enviada à fila",
  retry: "Nova tentativa solicitada",
  claimed: "Envio iniciado",
  sent: "Enviado ao spooler do caixa",
  failed: "Falha no envio",
  uncertain: "Resultado da impressão a verificar",
};
export function AttendancePrintHistory(scope: {
  credential: string;
  unit: string;
  order: BasketOrder;
}) {
  const access = useContext(OperatorContext);
  return canReadAttendancePrints(access?.operator, scope.unit) ? (
    <AuthorizedAttendancePrintHistory {...scope} />
  ) : null;
}
function AuthorizedAttendancePrintHistory(scope: {
  credential: string;
  unit: string;
  order: BasketOrder;
}) {
  const data = useQuery(attendancePrintHistoryRef, scope);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!data?.some((event) => event.state === "processing")) return;
    const timer = window.setInterval(() => setNow(Date.now()), 10_000);
    return () => clearInterval(timer);
  }, [data]);
  if (data === undefined)
    return (
      <p role="status" className={catalogReadingTextClassName}>
        Carregando impressões do caixa...
      </p>
    );
  const latest = new Set<string>();
  return (
    <HistoryGroup
      as="ol"
      aria-label="Impressões no caixa"
      className="min-w-0 space-y-3"
    >
      {data.map((event) => {
        if (!event.kind) return null;
        const controls = !latest.has(event.jobId);
        latest.add(event.jobId);
        const state =
          event.state === "processing" &&
          event.leaseUntil !== null &&
          event.leaseUntil < now
            ? "uncertain"
            : event.state;
        return (
          <HistoryRecord
            key={event.id}
            as="li"
            eventKey={`cash-print:${event.id}`}
            at={event.at}
            className={`min-w-0 border-l-2 border-[#f04a2a] pl-3 dark:border-[#ff9f77] ${catalogReadingTextClassName}`}
          >
            <p className="flex items-start gap-2 font-semibold">
              <Printer className="mt-1 size-5 shrink-0" aria-hidden="true" />
              {printKindName[event.kind]}
              {event.reprint ? " · Reimpressão" : ""}
            </p>
            <p>{eventName[event.action]}</p>
            <p className="text-muted-foreground">
              {event.actor} ·{" "}
              {new Date(event.at).toLocaleString("pt-BR", {
                timeZone: "America/Manaus",
              })}
            </p>
            {controls && (
              <CashPrintJobActions
                scope={scope}
                jobId={event.jobId}
                state={state}
              />
            )}
          </HistoryRecord>
        );
      })}
    </HistoryGroup>
  );
}
export function CashPrintJobActions({
  scope,
  jobId,
  state,
}: {
  scope: { credential: string; unit: string };
  jobId: Id<"cashPrintJobs">;
  state: PrintJobState;
}) {
  const [open, setOpen] = useState(false),
    [checked, setChecked] = useState(false),
    [busy, setBusy] = useState(false);
  const pending = useRef<{ id: string; action: "retry" | "reprint" } | null>(
      null,
    ),
    locked = useRef(false);
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback();
  async function send(action: "retry" | "reprint") {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    if (pending.current?.action !== action) pending.current = null;
    const attempt = pending.current ?? { id: clientRequestId(), action };
    pending.current = attempt;
    try {
      if (attempt.action === "reprint")
        await http.mutation(reprintCashPrintRef, {
          ...scope,
          jobId,
          requestId: attempt.id,
        });
      else
        await http.mutation(retryCashPrintRef, {
          ...scope,
          jobId,
          requestId: attempt.id,
          confirmedNotPrinted: checked,
        });
      pending.current = null;
      setOpen(false);
      feedback.show({
        kind: "info",
        message: "Solicitação salva na fila do caixa.",
      });
    } catch (error) {
      if (error instanceof ConvexError) pending.current = null;
      feedback.show({ kind: "error", message: printErrorMessage(error) });
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  if (!["sent", "failed", "uncertain"].includes(state)) return null;
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        className="min-h-11 justify-start gap-2 whitespace-normal"
        disabled={busy}
        onClick={() => {
          if (state === "uncertain") {
            setChecked(false);
            setOpen(true);
          } else void send(state === "sent" ? "reprint" : "retry");
        }}
      >
        <RotateCcw className="size-5 shrink-0" aria-hidden="true" />
        {state === "sent"
          ? "Reimprimir"
          : state === "uncertain"
            ? "Verificar e tentar novamente"
            : "Tentar novamente"}
      </Button>
      {open && (
        <OperationalDialog
          open
          title="Verificar impressão"
          onClose={() => {
            if (!busy) setOpen(false);
          }}
          busy={busy}
          footer={
            <Button
              type="button"
              disabled={!checked || busy}
              onClick={() => void send("retry")}
            >
              Tentar novamente
            </Button>
          }
        >
          <p className={catalogReadingTextClassName}>
            {printStateName.uncertain}. Confira se o papel saiu antes de enviar
            outra vez.
          </p>
          <button
            type="button"
            role="checkbox"
            aria-checked={checked}
            disabled={busy}
            className={`mt-3 flex min-h-11 w-full items-center gap-3 text-left ${catalogReadingTextClassName}`}
            onClick={() => setChecked((value) => !value)}
          >
            <CatalogChoiceMarker active={checked} />
            <span>Conferi que o papel não foi impresso.</span>
          </button>
        </OperationalDialog>
      )}
      {feedback.node}
    </>
  );
}
