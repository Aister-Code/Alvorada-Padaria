import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useQuery } from "convex/react";
import { makeFunctionReference } from "convex/server";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  Clock3,
  Route,
  TriangleAlert,
} from "lucide-react";
import { ConvexError } from "convex/values";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type {
  JourneyKey,
  JourneyStep,
  OrderJourneyData,
} from "@/convex/operations/orderJourneyContracts";
import { formatServiceDuration } from "@/convex/operations/dineInTiming";
import { CATALOG_STORE_TIME_ZONE } from "@/convex/catalog/merchandisingUtils";
import { Button } from "@/components/ui/button";
import { CatalogChoiceMarker } from "../catalog/_components/CatalogChoicePrimitives";
import { OperationalActionReadBoundary } from "../dashboard/_components/OperationalActionReadBoundary";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { OperationalReasonField } from "../dashboard/_components/OperationalReasonField";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";

type Scope = {
  credential: string;
  unit: string;
  order: BasketOrder;
  view?: "pdv";
};
export type JourneyActions = (
  step: JourneyKey,
  data: OrderJourneyData,
) => ReactNode;
export type JourneyChecks = (
  step: JourneyKey,
  data: OrderJourneyData,
  primaryActionHost: HTMLElement | null,
) => ReactNode;
const journeyRef = makeFunctionReference<"query", Scope, OrderJourneyData>(
  "operations/orderJourney:detail",
);
const reviewRef = makeFunctionReference<
  "mutation",
  Scope & {
    step: JourneyKey;
    cycle: number;
    expectedVersion: number;
    checked: boolean;
  },
  null
>("operations/orderJourney:review");
const reportRef = makeFunctionReference<
  "mutation",
  Scope & {
    step: JourneyKey;
    cycle: number;
    reason: string;
    operationId: string;
  },
  null
>("operations/orderJourney:report");
const clock = new Intl.DateTimeFormat("pt-BR", {
  timeZone: CATALOG_STORE_TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
});
const labels = {
  delivery: "Delivery",
  tables: "Mesas",
  counter: "Balcão",
  pdv: "PDV",
};
const duration = (from: number, through: number) =>
  formatServiceDuration((through - from) / 60_000);
const dateLabel = (at: number | null) =>
  at === null ? null : clock.format(at);
const stopwatch = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return s >= 3600
    ? duration(0, ms)
    : `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export function OrderJourneyShortcut({
  scope,
  actions,
  disabled,
}: {
  scope: Scope;
  actions?: JourneyActions;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Jornada 360º"
        title="Jornada 360º"
        aria-haspopup="dialog"
        className="size-11"
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        <Route className="size-5" aria-hidden="true" />
      </Button>
      {open && (
        <OrderJourneyDialog
          scope={scope}
          actions={actions}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

export function OrderJourneyDialog({
  scope,
  actions,
  checks,
  onClose,
  onBack,
}: {
  scope: Scope;
  actions?: JourneyActions;
  checks?: JourneyChecks;
  onClose: () => void;
  onBack?: () => void;
}) {
  return (
    <OperationalDialog
      open
      compact
      title="Jornada 360º"
      onClose={onClose}
      footer={
        onBack && (
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 w-full"
            onClick={onBack}
          >
            <ChevronLeft className="size-4" aria-hidden="true" /> Voltar às
            ações do pedido
          </Button>
        )
      }
    >
      <OperationalActionReadBoundary
        fallback={
          <p role="alert">Não foi possível consultar a jornada do pedido.</p>
        }
      >
        <OrderJourneyContent scope={scope} actions={actions} checks={checks} />
      </OperationalActionReadBoundary>
    </OperationalDialog>
  );
}

function OrderJourneyContent({
  scope,
  actions,
  checks,
}: {
  scope: Scope;
  actions?: JourneyActions;
  checks?: JourneyChecks;
}) {
  const data = useQuery(journeyRef, scope);
  const active = data?.steps.find((step) => step.state === "current")?.key;
  return data ? (
    <JourneyScreen
      key={active ?? data.state}
      data={data}
      scope={scope}
      actions={actions}
      checks={checks}
    />
  ) : (
    <p role="status">Carregando jornada…</p>
  );
}

function JourneyScreen({
  data,
  scope,
  actions,
  checks,
}: {
  data: OrderJourneyData;
  scope: Scope;
  actions?: JourneyActions;
  checks?: JourneyChecks;
}) {
  const [tick, setTick] = useState({ base: data.now, elapsed: 0 });
  useEffect(() => {
    if (data.state !== "active") return;
    const started = performance.now();
    const timer = window.setInterval(
      () => setTick({ base: data.now, elapsed: performance.now() - started }),
      1000,
    );
    return () => clearInterval(timer);
  }, [data.state, data.now]);
  const now =
    data.endAt ??
    data.now +
      (data.state === "active" && tick.base === data.now ? tick.elapsed : 0);
  const alert = [...data.steps]
    .reverse()
    .find(
      (step) =>
        step.state !== "future" &&
        step.dueAt !== null &&
        (step.endAt ??
          (step.state === "current" && data.state === "active" ? now : 0)) >
          step.dueAt,
    );
  const summary =
    data.entryAt && (data.endAt !== null || data.state === "active")
      ? duration(data.entryAt, now)
      : "—";
  const order = data.number.startsWith("#") ? data.number : `#${data.number}`;
  const identity =
    data.table === null ? `Pedido ${order}` : `Mesa ${data.table} · ${order}`;
  const items = data.itemNames.join(" · ");
  const active = data.steps.find((step) => step.state === "current");
  return (
    <div className="grid gap-2" data-order-journey>
      <section
        className="grid min-w-0 gap-1 rounded-xl border border-muted-foreground/35 bg-card px-2.5 py-2"
        aria-label="Resumo do pedido"
      >
        <div className="flex min-w-0 items-center justify-between gap-1.5">
          <h2
            className="min-w-0 truncate text-sm font-bold"
            title={`${identity} · ${data.customer}`}
          >
            {identity} · {data.customer}
          </h2>
          <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[11px] font-semibold">
            {labels[data.channel]} · {data.origin}
          </span>
        </div>
        {items && (
          <p
            className="min-w-0 truncate text-[13px] text-muted-foreground"
            title={items}
          >
            {items}
          </p>
        )}
        <div className="flex items-center gap-1 whitespace-nowrap text-xs tabular-nums">
          <span
            className={`rounded-full px-1.5 py-0.5 font-semibold ${data.financial === "A receber" ? "bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-100" : "bg-muted"}`}
          >
            {data.financial}
          </span>
          {data.entryAt !== null && (
            <>
              <span aria-hidden="true">·</span>
              <span>Entrada {dateLabel(data.entryAt)}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className="text-muted-foreground">
            Total <strong className="text-foreground">{summary}</strong>
          </span>
        </div>
      </section>
      {data.estimate && (
        <p className="text-xs text-muted-foreground">
          Previsão de entrega · {dateLabel(data.estimate.earliestAt)} às{" "}
          {dateLabel(data.estimate.latestAt)}
        </p>
      )}
      {data.state !== "active" && (
        <p className="text-sm font-semibold">
          {data.state === "cancelled"
            ? "Pedido cancelado"
            : "Jornada concluída"}
        </p>
      )}
      {alert && alert !== active && alert.dueAt !== null && (
        <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">
          {alert.title} acima do prazo ·{" "}
          {duration(alert.dueAt, alert.endAt ?? now)}
        </p>
      )}
      <ol
        aria-label="Etapas do pedido"
        className="ml-2.5 grid gap-0.5 border-l border-border pl-3.5"
      >
        {data.steps.map((step) => (
          <JourneyStage
            key={step.key}
            step={step}
            data={data}
            scope={scope}
            now={now}
            overdue={alert === step && step.state === "current"}
            actions={actions}
            checks={checks}
          />
        ))}
      </ol>
    </div>
  );
}

function JourneyStage({
  step,
  data,
  scope,
  now,
  overdue,
  actions,
  checks,
}: {
  step: JourneyStep;
  data: OrderJourneyData;
  scope: Scope;
  now: number;
  overdue: boolean;
  actions?: JourneyActions;
  checks?: JourneyChecks;
}) {
  const current = step.state === "current";
  const future = step.state === "future";
  const active = current && data.state === "active";
  const [open, setOpen] = useState(current);
  const [moreOpen, setMoreOpen] = useState(false);
  const [primaryActionHost, setPrimaryActionHost] =
    useState<HTMLDivElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const moreId = useId();
  const http = useClientRequests();
  const title = step.title;
  const facts = current
    ? [...new Map(step.facts.map((fact) => [fact.label, fact])).values()]
    : step.facts;
  const totalChecks = facts.length + step.pending.length;
  const moreAvailable = active && (actions || data.canReview);
  const meta = current
    ? [
        data.state === "cancelled" ? "Etapa interrompida" : "Etapa atual",
        step.key === "preparation" && checks ? null : step.actor,
      ]
        .filter(Boolean)
        .join(" · ")
    : future
      ? "Etapa prevista"
      : [
          dateLabel(step.endAt),
          step.startAt && step.endAt
            ? duration(step.startAt, step.endAt)
            : null,
          step.actor,
        ]
          .filter(Boolean)
          .join(" · ") || "Concluída";
  async function toggleReview() {
    setBusy(true);
    setError("");
    try {
      await http.mutation(reviewRef, {
        ...scope,
        step: step.key,
        cycle: step.startAt ?? 0,
        expectedVersion: step.review.version,
        checked: !step.review.checked,
      });
    } catch (cause) {
      setError(
        cause instanceof ConvexError &&
          typeof cause.data === "string" &&
          cause.data.includes("mudou")
          ? cause.data
          : "Não foi possível registrar a conferência da etapa.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <li
      data-journey-state={step.state}
      aria-current={current ? "step" : undefined}
      className={`relative min-w-0 ${current ? "rounded-xl border border-muted-foreground/50 bg-card" : "border-b border-border/70"} ${future ? "text-muted-foreground" : ""}`}
    >
      <span
        aria-hidden="true"
        className={`absolute -left-[24px] top-3 grid size-5 place-items-center rounded-full border bg-background ${current ? "border-primary text-primary" : "border-border text-muted-foreground"}`}
      >
        {current ? (
          <Clock3 className="size-3" />
        ) : !future ? (
          <Check className="size-3" />
        ) : (
          <span className="size-1 rounded-full bg-current" />
        )}
      </span>
      <Button
        type="button"
        variant="ghost"
        aria-label={`${title} · ${meta}`}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="h-auto min-h-11 w-full justify-between gap-2 whitespace-normal px-2 py-1 text-left text-current"
      >
        <span
          className={`min-w-0 flex-1 ${future ? "flex items-center justify-between gap-2" : ""}`}
        >
          <strong className="block">{title}</strong>
          <small className="block text-xs">
            {future && step.targetMinutes !== null
              ? `${step.targetMinutes} min previstos`
              : meta}
          </small>
        </span>
        {active && (
          <strong
            className="shrink-0 text-[13px] tabular-nums"
            aria-label="Tempo na etapa"
          >
            {step.startAt ? stopwatch(now - step.startAt) : "—"}
          </strong>
        )}
        <ChevronDown
          className={`size-4 shrink-0 ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </Button>
      {open && (
        <div className="grid min-w-0 gap-1.5 px-2 pb-2 text-sm">
          {active &&
            step.targetMinutes !== null &&
            (overdue ? (
              <p className="flex items-center gap-1 text-xs font-semibold text-amber-900 dark:text-amber-200">
                <TriangleAlert
                  className="size-3.5 shrink-0"
                  aria-hidden="true"
                />
                Acima do prazo de {step.targetMinutes} min
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Prazo da etapa · {step.targetMinutes} min
              </p>
            ))}
          {future ? (
            <>
              <p>{step.rule}</p>
              <p>
                {step.targetMinutes !== null
                  ? `Prazo previsto · ${step.targetMinutes} min`
                  : "Prazo não configurado"}
              </p>
            </>
          ) : (
            <>
              <section
                className="min-w-0 rounded-[10px] border border-muted-foreground/55 bg-muted/35 px-2 py-1"
                aria-label="Checklist da etapa"
              >
                <div className="flex items-baseline justify-between gap-1 pb-1">
                  <h3 className="text-[13px] font-semibold">
                    Checklist da etapa
                  </h3>
                  {totalChecks > 0 && (
                    <span className="whitespace-nowrap text-[11px] text-muted-foreground">
                      {facts.length}/{totalChecks} concluídos
                    </span>
                  )}
                </div>
                {facts.map((fact, index) => (
                  <div
                    key={index}
                    className="flex min-w-0 items-center gap-2 border-t border-border py-1"
                  >
                    <CatalogChoiceMarker active />
                    <div className="min-w-0 break-words">
                      <span>{fact.label}</span>
                      <small className="block text-muted-foreground">
                        {[dateLabel(fact.at), fact.actor]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    </div>
                  </div>
                ))}
                {active && checks && (
                  <OperationalActionReadBoundary
                    fallback={
                      <p role="status">
                        Não foi possível consultar o checklist operacional.
                      </p>
                    }
                  >
                    {checks(step.key, data, primaryActionHost)}
                  </OperationalActionReadBoundary>
                )}
                {step.pending.map((label) => (
                  <p
                    key={label}
                    className="flex min-h-9 items-center gap-2 border-t border-border text-sm"
                  >
                    <CatalogChoiceMarker active={false} />
                    {label}
                    <span className="sr-only"> · Pendente</span>
                  </p>
                ))}
                {(!current || !data.canReview) && step.review.version > 0 && (
                  <p className="flex min-h-9 items-center gap-2 border-t border-border">
                    <CatalogChoiceMarker active={step.review.checked} />
                    <span>
                      {step.review.label}{" "}
                      <small className="block text-muted-foreground">
                        {step.review.actor} · {dateLabel(step.review.at)}
                      </small>
                    </span>
                  </p>
                )}
                {!current &&
                  !step.facts.length &&
                  step.review.version === 0 && (
                    <p className="text-muted-foreground">
                      Sem registros detalhados para esta etapa.
                    </p>
                  )}
              </section>
              {!!step.occurrences?.length && (
                <div className="grid gap-2 border-t border-border pt-2">
                  <h3 className="font-semibold">Ocorrências</h3>
                  {step.occurrences.map((row, index) => (
                    <div key={index} className="min-w-0 break-words">
                      <p>{row.label}</p>
                      <small className="text-muted-foreground">
                        {[dateLabel(row.at), row.actor]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
          {active && (
            <div className="flex gap-1.5 empty:hidden">
              {moreAvailable && (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 min-w-0 flex-1"
                  aria-controls={moreId}
                  aria-expanded={moreOpen}
                  onClick={() => setMoreOpen((value) => !value)}
                >
                  Mais ações
                </Button>
              )}
              {checks && (
                <div
                  className="min-w-0 flex-1 empty:hidden"
                  ref={setPrimaryActionHost}
                />
              )}
            </div>
          )}
          {moreAvailable && (
            <div
              id={moreId}
              hidden={!moreOpen}
              className={
                moreOpen
                  ? "grid gap-1.5 border-t border-border pt-1.5"
                  : undefined
              }
            >
              {moreOpen && (
                <>
                  {data.canReview && (
                    <div>
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={step.review.checked}
                        disabled={busy}
                        className="flex min-h-11 w-full items-center gap-2 text-left disabled:opacity-60"
                        onClick={() => void toggleReview()}
                      >
                        <CatalogChoiceMarker active={step.review.checked} />{" "}
                        {step.review.label}
                      </button>
                      {step.review.actor && (
                        <p className="text-xs text-muted-foreground">
                          {step.review.actor} · {dateLabel(step.review.at)}
                        </p>
                      )}
                    </div>
                  )}
                  <OperationalActionReadBoundary
                    fallback={
                      <p role="status">
                        Não foi possível consultar as ações operacionais.
                      </p>
                    }
                  >
                    {actions?.(step.key, data)}
                  </OperationalActionReadBoundary>
                  {data.canReview && data.channel !== "delivery" && (
                    <JourneyOccurrence scope={scope} step={step} />
                  )}
                </>
              )}
            </div>
          )}
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
        </div>
      )}
    </li>
  );
}

function JourneyOccurrence({
  scope,
  step,
}: {
  scope: Scope;
  step: JourneyStep;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const intent = useRef<{ reason: string; id: string } | null>(null);
  const http = useClientRequests();
  async function save() {
    const text = reason.trim();
    if (busy || text.length < 3 || text.length > 180) return;
    if (intent.current?.reason !== text)
      intent.current = { reason: text, id: clientRequestId() };
    setBusy(true);
    setError("");
    try {
      await http.mutation(reportRef, {
        ...scope,
        step: step.key,
        cycle: step.startAt ?? 0,
        reason: text,
        operationId: intent.current.id,
      });
      intent.current = null;
      setReason("");
      setOpen(false);
    } catch (cause) {
      setError(
        cause instanceof ConvexError &&
          typeof cause.data === "string" &&
          cause.data.includes("mudou")
          ? cause.data
          : "Não foi possível registrar a ocorrência.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        aria-expanded={open}
        disabled={busy}
        onClick={() => setOpen((value) => !value)}
      >
        Registrar ocorrência da etapa
      </Button>
      {open && (
        <form
          className="grid gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <OperationalReasonField
            multiline
            value={reason}
            onChange={setReason}
            disabled={busy}
            label="Descreva a ocorrência"
          />
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          <Button
            type="submit"
            className="min-h-11"
            disabled={
              busy || reason.trim().length < 3 || reason.trim().length > 180
            }
          >
            Salvar ocorrência
          </Button>
        </form>
      )}
    </>
  );
}
