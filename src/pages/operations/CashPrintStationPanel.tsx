import { useEffect, useId, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { ClipboardCopy, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import {
  catalogReadingTextClassName,
  catalogSectionTitleClassName,
  CatalogChoiceMarker,
} from "../catalog/_components/CatalogChoicePrimitives";
import { PaymentMethodSelect } from "../catalog/_components/PaymentMethodSelect";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import {
  cashPrintStationRef,
  configureCashPrintStationRef,
  recentCashPrintRef,
  testCashPrintRef,
} from "./attendancePrintReferences";
import {
  printErrorMessage,
  printKindName,
  printStateName,
} from "./attendancePrintPresentation";
import { CashPrintJobActions } from "./AttendancePrintHistory";
import { elginDriverPage } from "./receiptPrinting";

export function CashPrintStationPanel({
  scope,
}: {
  scope: { credential: string; unit: string };
}) {
  const data = useQuery(cashPrintStationRef, scope),
    jobs = useQuery(recentCashPrintRef, scope);
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback(),
    id = useId(),
    locked = useRef(false);
  const [busy, setBusy] = useState(false),
    [now, setNow] = useState(Date.now);
  const [draft, setDraft] = useState<{
    printerName: string;
    copies: number;
    enabled: boolean;
    productionOnSend: boolean;
    version: number;
  } | null>(null);
  const [connection, setConnection] = useState<{
    stationId: string;
    secret: string;
  } | null>(null);
  const attempt = useRef<string | null>(null);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 10_000);
    return () => clearInterval(timer);
  }, []);
  if (!data?.station)
    return <p role="status">Carregando estação de impressão...</p>;
  const station = data.station;
  const values = draft ?? {
    printerName: station.printerName || "Elgin i9",
    copies: station.copies,
    enabled: station.id ? station.enabled : true,
    productionOnSend: station.productionOnSend ?? false,
    version: station.version,
  };
  const online =
    station.enabled &&
    station.lastSeenAt !== null &&
    station.lastSeenAt >= now - 30_000;
  function change(patch: Partial<typeof values>) {
    setDraft({ ...values, ...patch });
  }
  async function save(renewConnection: boolean) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      const result = await http.mutation(configureCashPrintStationRef, {
        ...scope,
        expectedVersion: values.version,
        printerName: values.printerName,
        copies: values.copies,
        enabled: values.enabled,
        productionOnSend: values.productionOnSend,
        renewConnection,
      });
      setDraft(null);
      if (result.connectionSecret && result.station.id)
        setConnection({
          stationId: result.station.id,
          secret: result.connectionSecret,
        });
      feedback.show({
        kind: "success",
        message: "Configuração da impressão salva.",
      });
    } catch (error) {
      feedback.show({ kind: "error", message: printErrorMessage(error) });
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  async function test() {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    const requestId = attempt.current ?? clientRequestId();
    attempt.current = requestId;
    try {
      await http.mutation(testCashPrintRef, { ...scope, requestId });
      attempt.current = null;
      feedback.show({
        kind: "info",
        message: "Teste salvo na fila do caixa. Confira o papel na impressora.",
      });
    } catch (error) {
      feedback.show({ kind: "error", message: printErrorMessage(error) });
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return (
    <section
      className={`space-y-4 rounded-[14px] border border-[#e6dfd5] bg-white p-4 dark:border-border/50 dark:bg-card ${catalogReadingTextClassName}`}
      aria-label="Impressão"
    >
      <h3 className={`flex items-center gap-2 ${catalogSectionTitleClassName}`}>
        <Printer className="size-5" aria-hidden="true" />
        Caixa · Elgin i9
      </h3>
      <p>Windows · Driver da Elgin · Bobina de 80 mm</p>
      <p role="status" className="font-semibold">
        {!station.id
          ? "Aguardando configuração"
          : !station.enabled
            ? "Estação desativada"
            : !online
              ? "Aguardando conexão do caixa"
              : station.ready
                ? "Estação conectada"
                : "Impressora indisponível no caixa"}
      </p>
      <div className="space-y-3">
        <label className="block space-y-2" htmlFor={`${id}-printer`}>
          <span>Nome da impressora no Windows</span>
          <Input
            id={`${id}-printer`}
            value={values.printerName}
            readOnly={!data.manager}
            disabled={busy}
            onChange={(event) => change({ printerName: event.target.value })}
          />
        </label>
        <label className="block space-y-2">
          <span>Vias de cada documento</span>
          <PaymentMethodSelect
            value={values.copies}
            disabled={busy || !data.manager}
            onChange={(event) => change({ copies: Number(event.target.value) })}
          >
            {[1, 2, 3].map((value) => (
              <option key={value} value={value}>
                {value === 1 ? "Uma via" : `${value} vias`}
              </option>
            ))}
          </PaymentMethodSelect>
        </label>
        {data.manager && (
          <button
            type="button"
            role="checkbox"
            aria-checked={values.enabled}
            disabled={busy}
            className="flex min-h-11 items-center gap-3 text-left"
            onClick={() => change({ enabled: !values.enabled })}
          >
            <CatalogChoiceMarker active={values.enabled} />
            <span>Estação habilitada</span>
          </button>
        )}
      </div>
      {data.manager && (
        <button
          type="button"
          role="checkbox"
          aria-checked={values.productionOnSend}
          disabled={busy}
          className="flex min-h-11 items-center gap-3 text-left"
          onClick={() => change({ productionOnSend: !values.productionOnSend })}
        >
          <CatalogChoiceMarker active={values.productionOnSend} />
          <span>Imprimir produção por posto ao enviar para preparo</span>
        </button>
      )}
      {data.manager && (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={busy || !values.printerName.trim()}
            onClick={() => void save(false)}
          >
            Salvar configuração
          </Button>
          {station.id && (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => void save(true)}
            >
              Gerar nova chave de conexão
            </Button>
          )}
        </div>
      )}
      {connection && (
        <div className="space-y-3 border-t border-[#e6dfd5] pt-3 dark:border-border/50">
          <p className="font-semibold">Conexão da estação</p>
          <p>
            Copie a chave para a instalação no computador do caixa. Ela será
            exibida somente agora; gerar outra revoga a anterior.
          </p>
          <label className="block space-y-2">
            <span>Identificador da estação</span>
            <Input readOnly value={connection.stationId} />
          </label>
          <label className="block space-y-2">
            <span>Chave de conexão</span>
            <Input type="password" readOnly value={connection.secret} />
          </label>
          <Button
            type="button"
            variant="outline"
            className="gap-2"
            onClick={() =>
              void navigator.clipboard
                .writeText(JSON.stringify(connection))
                .then(() =>
                  feedback.show({
                    kind: "success",
                    message: "Conexão copiada.",
                  }),
                )
                .catch(() =>
                  feedback.show({
                    kind: "error",
                    message: "Não foi possível copiar a conexão.",
                  }),
                )
            }
          >
            <ClipboardCopy className="size-5" aria-hidden="true" />
            Copiar conexão
          </Button>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {data.manager && (
          <Button
            variant="outline"
            type="button"
            disabled={busy || !station.id}
            onClick={() => void test()}
          >
            Testar impressão
          </Button>
        )}
        <Button variant="outline" asChild>
          <a href={elginDriverPage} target="_blank" rel="noopener noreferrer">
            Driver oficial
          </a>
        </Button>
      </div>
      <p className="text-muted-foreground">
        Mobile e desktop enviam para esta estação. O computador do caixa precisa
        permanecer ligado. Margens e corte devem ser conferidos na impressora
        física.
      </p>
      {jobs && jobs.length > 0 && (
        <div
          className="space-y-3 border-t border-[#e6dfd5] pt-3 dark:border-border/50"
          aria-label="Fila de impressão do caixa"
        >
          <h4 className="font-semibold">Solicitações recentes</h4>
          {jobs.map((job) => {
            const state =
              job.state === "processing" &&
              job.leaseUntil !== null &&
              job.leaseUntil < now
                ? "uncertain"
                : job.state;
            return (
              <div
                key={job.id}
                className="space-y-1 border-t border-[#e6dfd5] pt-3 dark:border-border/50"
              >
                <p className="font-semibold">
                  {job.number} · {printKindName[job.kind]}
                  {job.reprint ? " · Reimpressão" : ""}
                </p>
                <p>{printStateName[state]}</p>
                <CashPrintJobActions
                  key={`${job.id}:${job.attempt}:${state}`}
                  scope={scope}
                  jobId={job.id}
                  state={state}
                />
              </div>
            );
          })}
        </div>
      )}
      {feedback.node}
    </section>
  );
}
