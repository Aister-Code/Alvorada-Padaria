/* eslint-disable react-refresh/only-export-components -- The shared service signal and its factual clock use the same contract. */
import { useEffect, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { ServiceSummary } from "@/convex/operations/dineInContracts";
import { formatServiceDuration } from "@/convex/operations/dineInTiming";
import { CATALOG_STORE_TIME_ZONE } from "@/convex/catalog/merchandisingUtils";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { packagingPending, StockPackagingChecklist } from "@/pages/operations/StockPackagingChecklist";
import { ChevronLeft, ChevronRight, Clock, ClockAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CatalogChoiceMarker } from "./CatalogChoicePrimitives";
import {
  OperationalQuantityField,
  parseOperationalQuantity,
} from "./OperationalQuantityField";
import { halfGuidancePulseCss } from "./halfGuidance";
import { OperationalDialog } from "../../dashboard/_components/OperationalDialog";
import { useClientRequests } from "../../clientes/clientRequests";
import { dineInRefs } from "../../operations/dineInReferences";
const storeClock = new Intl.DateTimeFormat("pt-BR", {
  timeZone: CATALOG_STORE_TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
import {
  dineInError,
  dineInKey,
  preparationTimingPresentation,
  serviceTones,
  serviceSurfaceTones,
  serviceSummaryPresentation,
} from "../../operations/dineInPresentation";
import {
  ServicePriorityCard,
  ServiceStageCounts,
  ServiceItemProgress,
} from "./ServiceCommunication";
let sharedClockAnchor = { serverNow: 0, local: 0 };
export function useServiceClock(serverNow: number, shared = false) {
  const [tick, setTick] = useState(0),
    anchor = useRef({ serverNow, local: performance.now() });
  if (anchor.current.serverNow !== serverNow)
    anchor.current = { serverNow, local: performance.now() };
  if (shared && serverNow > 0 && sharedClockAnchor.serverNow !== serverNow)
    sharedClockAnchor = { serverNow, local: performance.now() };
  useEffect(() => {
    const timer = window.setInterval(() => setTick((c) => c + 1), 15000);
    return () => clearInterval(timer);
  }, []);
  void tick;
  const reference = shared ? sharedClockAnchor : anchor.current;
  return serverNow > 0
    ? reference.serverNow + performance.now() - reference.local
    : Date.now();
}
export function ServiceDot({
  summary,
  onClick,
}: {
  summary: ServiceSummary;
  onClick: () => void;
}) {
  const presentation = useServiceStatus(summary)!;
  const color = presentation.tone;
  const label =
    presentation.title === presentation.text
      ? presentation.text
      : `${presentation.title} · ${presentation.text}`;
  return (
    <button
      type="button"
      aria-label={`Ver andamento: ${label}`}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="relative -my-4 inline-flex size-11 shrink-0 items-center justify-center align-middle"
    >
      <style>{halfGuidancePulseCss}</style>
      <span
        key={summary.newRequests}
        data-order-search-arrival={summary.newRequests > 0 ? "true" : undefined}
        className={`size-3 rounded-full ring-2 ring-background ${serviceTones[color]}`}
      />
    </button>
  );
}
export function useServiceStatus(summary?: ServiceSummary | null, inlinePreparation = false, inlineReady = false, orderSince?: number) {
  const serverClock = useQuery(dineInRefs.clock, summary ? {} : "skip");
  const now = useServiceClock(
    serverClock ?? summary?.serverNow ?? 0,
    serverClock !== undefined,
  );
  return summary ? {
    ...serviceSummaryPresentation(summary, now),
    preparation: inlinePreparation ? preparationTimingPresentation(summary, now, inlineReady ? "ready" : "preparing") : null,
    orderElapsed: orderSince !== undefined && Number.isFinite(orderSince) && orderSince > 0
      ? formatServiceDuration(Math.max(0, (now - orderSince) / 60_000)) : undefined,
  } : null;
}

export function OrderTimingSummary({
  presentation,
  submittedAt,
  elapsed,
  estimate,
  onOpen,
  disabled,
}: {
  presentation?: ReturnType<typeof serviceSummaryPresentation>;
  submittedAt?: number;
  elapsed?: string;
  estimate?: { earliestAt: number; latestAt: number } | null;
  onOpen?: () => void;
  disabled?: boolean;
}) {
  const now = useServiceClock(0);
  const Icon = presentation?.kind === "late" ? ClockAlert : Clock;
  const timing = submittedAt !== undefined && submittedAt > 0 && Number.isFinite(submittedAt)
    ? `Entrada ${storeClock.format(submittedAt)} · há ${elapsed ?? formatServiceDuration(Math.max(0, (now - submittedAt) / 60_000))}`
    : !presentation || presentation.kind === "unconfigured" ? "Horário não registrado" : presentation.text;
  const forecast = estimate
    ? `Previsão de entrega · ${storeClock.format(estimate.earliestAt)} às ${storeClock.format(estimate.latestAt)}`
    : undefined;
  const content = <>
    <Icon className="size-4 shrink-0" aria-hidden="true" />
    <span className="min-w-0 flex-1 leading-snug">
      <span className="block font-semibold tabular-nums">{timing}</span>
      {forecast && <span className="mt-0.5 block tabular-nums">{forecast}</span>}
    </span>
  </>;
  if (!onOpen) return <div data-service-menu-summary className="flex min-w-0 items-center gap-2 px-1 pb-2 text-sm">{content}</div>;
  return <Button type="button" variant="ghost" data-service-menu-summary aria-haspopup="dialog"
    className="h-auto min-h-11 w-full min-w-0 justify-start gap-2 whitespace-normal px-1 py-1.5 text-left text-sm"
    disabled={disabled} onClick={onOpen}>
    <span className="sr-only">Ver andamento do pedido</span>
    {content}
    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
  </Button>;
}

/** The clock owns timing; the adjacent order menu keeps its ordinary actions. */
export function ServiceTimingControl({
  presentation,
  preparation,
  orderElapsed,
  disabled,
  onClick,
}: {
  presentation: ReturnType<typeof serviceSummaryPresentation>;
  preparation?: ReturnType<typeof preparationTimingPresentation>;
  orderElapsed?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  if (orderElapsed) {
    const Icon = presentation.kind === "late" ? ClockAlert : Clock;
    return (
      <Button type="button" variant="ghost" disabled={disabled} onClick={onClick}
        data-order-card-timing-control data-service-tone={presentation.tone}
        aria-label={`Tempo do pedido: ${orderElapsed} · ${presentation.text}`}
        className="h-auto min-h-11 min-w-0 px-0 hover:bg-transparent">
        <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-1 text-[length:calc(11px*var(--catalog-text-scale,1))] ${serviceSurfaceTones[presentation.tone]}`}>
          <Icon aria-hidden="true" className="size-3.5" />
          <strong className="tabular-nums">{orderElapsed}</strong>
        </span>
      </Button>
    );
  }
  if (preparation) {
    const ready = preparation.status === "pronto";
    const Icon = preparation.tone === "red" ? ClockAlert : Clock;
    const label = preparation.status === "Prazo não configurado" ? "Sem prazo" : preparation.status;
    return (
      <Button
        type="button"
        variant="ghost"
        disabled={disabled}
        aria-label={`Ver andamento do pedido: ${preparation.elapsed ? `${preparation.elapsed}${preparation.status === "pronto" ? "" : " em preparo"} · ` : ""}${preparation.status}`}
        data-order-card-timing-control
        data-service-tone={preparation.tone}
        className={`h-auto min-h-11 min-w-0 rounded-lg px-0 ${ready ? "py-0" : "py-1"} hover:bg-transparent dark:hover:bg-transparent`}
        onClick={onClick}
      >
        <span className={`inline-flex ${ready ? "min-h-11 flex-nowrap whitespace-nowrap" : "min-h-7 flex-wrap whitespace-normal"} min-w-0 items-center gap-x-1 gap-y-0 rounded-md px-1.5 py-1 text-[length:calc(11px*var(--catalog-text-scale,1))] leading-tight ${serviceSurfaceTones[preparation.tone]}`}>
          <span className="inline-flex shrink-0 items-center gap-1">
            <Icon aria-hidden="true" className="size-3.5 shrink-0" />
            {preparation.elapsed && <strong className="whitespace-nowrap tabular-nums">{preparation.elapsed}</strong>}
          </span>
          {!ready && <span>{label}</span>}
        </span>
      </Button>
    );
  }
  const tones = {
    green:
      "text-emerald-700 hover:text-emerald-800 dark:text-emerald-300 dark:hover:text-emerald-200",
    amber:
      "text-amber-800 hover:text-amber-900 dark:text-amber-300 dark:hover:text-amber-200",
    red: "text-red-700 hover:text-red-800 dark:text-red-300 dark:hover:text-red-200",
    neutral:
      "text-slate-600 hover:text-slate-800 dark:text-sky-200 dark:hover:text-sky-100",
  };
  const Icon = presentation.kind === "late" ? ClockAlert : Clock;
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      disabled={disabled}
      aria-label={`Ver andamento do pedido: ${presentation.title} · ${presentation.text}`}
      data-order-card-timing-control
      data-service-tone={presentation.tone}
      className={`size-11 min-h-11 min-w-11 shrink-0 bg-transparent ${tones[presentation.tone]}`}
      onClick={onClick}
    >
      <Icon aria-hidden="true" className="size-[22px]" strokeWidth={2.7} />
    </Button>
  );
}

export function ServiceDetails({
  credential,
  order,
  onClose,
  onBack,
}: {
  credential: string;
  order: BasketOrder;
  onClose: () => void;
  onBack?: () => void;
}) {
  const data = useQuery(dineInRefs.detail, {
      credential,
      unit: "matriz",
      order,
    }),
    service = useQuery(
      api.operations.fulfillment.serviceDeliveryContext,
      order.kind === "presencial"
        ? { credential, unit: "matriz", order, includePaid: true }
        : "skip",
    );
  const http = useClientRequests(),
    [chosen, setChosen] = useState<Record<string, string>>({}),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(false),
    flight = useRef(false),
    attempt = useRef<
      | import("convex/server").FunctionArgs<
          typeof api.operations.fulfillment.deliverServiceItems
        >
      | null
    >(null);
  const now = useServiceClock(data?.summary.serverNow ?? 0);
  const entry = data?.entryAt != null && Number.isFinite(data.entryAt) && data.entryAt > 0 ? data.entryAt : null;
  async function deliver() {
    if ((!service && !attempt.current) || flight.current || packagingPending(service?.packaging)) return;
    const quantities = Object.entries(chosen).map(([key, quantity]) => ({
      key,
      quantity: parseOperationalQuantity(
        quantity,
        data?.items.find((i) => i.key === key)?.saleUnit,
      ),
    }));
    if (
      !attempt.current &&
      quantities.some(
        (q) =>
          !Number.isFinite(q.quantity) ||
          q.quantity >
            (service?.items.find((i) => i.key === q.key)?.quantity ?? 0),
      )
    ) {
      setError("Confira a quantidade que ainda falta entregar.");
      return;
    }
    const args = attempt.current ?? {
      credential,
      unit: "matriz",
      order,
      includePaid: true,
      keys: quantities.map((i) => i.key),
      quantities,
      expectedFingerprint: service!.fingerprint,
      operationId: dineInKey(),
    };
    flight.current = true;
    attempt.current = args;
    setBusy(true);
    setError("");
    try {
      await http.mutation(api.operations.fulfillment.deliverServiceItems, args);
      attempt.current = null;
      setRetry(false);
      setChosen({});
    } catch (e) {
      const known = typeof e === "object" && e && "data" in e;
      if (known) attempt.current = null;
      setRetry(!known);
      setError(dineInError(e));
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  return (
    <OperationalDialog
      open
      title="Andamento do pedido"
      busy={busy}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      {!data ? (
        <p role="status">Carregando andamento...</p>
      ) : (
        <div className="space-y-3">
          <div>
            <p className="text-[length:var(--catalog-text-sm,15px)] font-semibold">
              {data.number.startsWith("#") ? data.number : `#${data.number}`}
            </p>
            <p className="mt-1 break-words font-bold">{data.customer}</p>
          </div>
          <dl className="grid grid-cols-2 divide-x divide-border rounded-xl border bg-card px-3 py-2 tabular-nums">
            <div>
              <dt className="text-sm text-muted-foreground">Entrada</dt>
              <dd className="text-xl font-bold">{entry === null ? "—" : storeClock.format(entry)}</dd>
            </div>
            <div className="pl-3">
              <dt className="text-sm text-muted-foreground">Tempo decorrido</dt>
              <dd className="text-xl font-bold">{entry === null ? "—" : `há ${formatServiceDuration((now - entry) / 60_000)}`}</dd>
            </div>
          </dl>
          {data.estimate && <div className="rounded-xl bg-emerald-600/10 p-3 text-emerald-900 dark:text-emerald-200">
            <p className="text-sm font-medium">Previsão de entrega</p>
            <p className="font-bold tabular-nums">{storeClock.format(data.estimate.earliestAt)} às {storeClock.format(data.estimate.latestAt)}</p>
          </div>}
          {data.summary.timers.some(timer => timer.stage !== "served" && timer.dueAt !== null) &&
            <ServicePriorityCard summary={data.summary} now={now} />}
          <ServiceStageCounts summary={data.summary} />
          {data.pending.map((row) => (
            <div key={row.id}>
              {row.items.map((item, i) => (
                <ServiceItemProgress
                  key={i}
                  name={item.name}
                  quantity={item.quantity}
                  consumption={row.label}
                  timer={
                    data.summary.timers.find((t) => t.key === row.id) ?? {
                      stage: "requested",
                      startedAt: row.createdAt,
                      dueAt: null,
                    }
                  }
                  now={now}
                  showTiming={data.pending.length + data.items.length > 1}
                />
              ))}
            </div>
          ))}
          {data.items.map((item) => {
            const available = service?.items.find((i) => i.key === item.key);
            return (
              <ServiceItemProgress
                key={item.key}
                name={item.name}
                quantity={item.quantity}
                saleUnit={item.saleUnit}
                timer={item}
                now={now}
                consumption={item.consumption}
                servedQuantity={item.servedQuantity}
                showTiming={data.pending.length + data.items.length > 1}
              >
                {available && (
                  <>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={chosen[item.key] !== undefined}
                      className="flex min-h-11 items-center gap-3"
                      disabled={busy || retry}
                      onClick={() =>
                        setChosen((c) => {
                          const next = { ...c };
                          if (next[item.key] !== undefined)
                            delete next[item.key];
                          else next[item.key] = String(available.quantity);
                          return next;
                        })
                      }
                    >
                      <CatalogChoiceMarker
                        active={chosen[item.key] !== undefined}
                      />
                      <span>Registrar entrega</span>
                    </button>
                    {chosen[item.key] !== undefined && (
                      <OperationalQuantityField
                        label="Quantidade entregue"
                        ariaLabel={`Quantidade entregue de ${item.name}`}
                        saleUnit={item.saleUnit}
                        value={chosen[item.key]}
                        disabled={busy || retry}
                        onChange={(value) =>
                          setChosen((c) => ({
                            ...c,
                            [item.key]: value,
                          }))
                        }
                      />
                    )}
                  </>
                )}
              </ServiceItemProgress>
            );
          })}
          <StockPackagingChecklist packaging={service?.packaging} scope={{ credential, unit: "matriz", order }} canConfirm={!busy} />
          {error && <p role="alert">{error}</p>}
          {(Object.keys(chosen).length > 0 || retry) && (
            <Button
              className="w-full"
              disabled={busy || packagingPending(service?.packaging)}
              onClick={() => void deliver()}
            >
              {retry ? "Tentar novamente" : "Confirmar entrega dos itens"}
            </Button>
          )}
          {onBack && (
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={onBack}
              className="mt-4 min-h-11 w-full gap-2 border-t border-border pt-4"
            >
              <ChevronLeft className="size-5 shrink-0" aria-hidden="true" />
              Voltar às ações do pedido
            </Button>
          )}
        </div>
      )}
    </OperationalDialog>
  );
}
