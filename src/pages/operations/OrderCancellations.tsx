import { formatItemCount } from "@/pages/catalog/_components/catalogQuantityPresentation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQuery } from "convex/react";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { OrderSummaryCard } from "../catalog/_components/OrderSummaryCard";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import { OperationalItemCard } from "../catalog/_components/OperationalItemCard";
import { OrderItemCard } from "../catalog/_components/OrderItemCard";
import { saleTotalCents } from "@/convex/catalog/saleQuantity";
import { TrackingBoundary } from "../catalog/_components/OrderTracking";
import { OperationalQueueBadge } from "../dashboard/_components/OperationalQueueBadge";
import { OrderCancellationDecision } from "./OrderChanges";
import { CancellationSettings } from "./CancellationSettings";
import { useClientRequests } from "../clientes/clientRequests";
import type { FinanceScope } from "./PaymentControl";
import {
  cancellationListRef,
  cancellationDetailRef,
  cancellationMineListRef,
  cancellationMineDetailRef,
  cancellationResponseReadRef,
  type CancellationRecord,
} from "./cancellationReferences";

type State = CancellationRecord["change"]["state"];
type Scope = Omit<FinanceScope, "unit"> & { unit: "matriz" };
const control = `min-h-11 ${catalogReadingTextClassName}`;
const stages = [
  ["pending", "Pendentes"],
  ["approved", "Aprovados"],
  ["rejected", "Recusados"],
] as const;
const stateLabels: Record<State, string> = {
  pending: "Aguardando decisão",
  approved: "Cancelamento aprovado",
  rejected: "Cancelamento recusado",
};
const originLabels: Record<
  NonNullable<CancellationRecord["origin"]>,
  string
> = {
  delivery: "Entrega",
  pickup: "Retirada no balcão",
  table: "Mesas",
  counter: "Balcão",
};
const date = (timestamp: number) =>
  new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(timestamp);

export function OrderCancellations({
  scope,
  initialChangeId,
  onBusyChange,
  audience = "general",
}: {
  scope: FinanceScope;
  initialChangeId?: Id<"orderChanges">;
  onBusyChange?: (busy: boolean) => void;
  audience?: "general" | "mine";
}) {
  if (scope.unit !== "matriz" || !scope.credential)
    return (
      <p role="alert" className={catalogReadingTextClassName}>
        Acesso não autorizado. Faça login novamente.
      </p>
    );
  const identity = `${scope.credential}:${scope.unit}:${scope.mode}:${audience}:${initialChangeId ?? "list"}`;
  return (
    <CancellationContext
      key={identity}
      scope={{ ...scope, unit: "matriz" }}
      initialChangeId={initialChangeId}
      onBusyChange={onBusyChange}
      audience={audience}
    />
  );
}
function CancellationContext({
  scope,
  initialChangeId,
  onBusyChange,
  audience,
}: {
  scope: Scope;
  initialChangeId?: Id<"orderChanges">;
  onBusyChange?: (busy: boolean) => void;
  audience: "general" | "mine";
}) {
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  const ledger = useRef(new Set<object>());
  const currentBusy = useRef(false);
  const callback = useRef(onBusyChange);
  callback.current = onBusyChange;
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      ledger.current.clear();
    };
  }, []);
  const reportBusy = useCallback((token: object, value: boolean) => {
    if (!mounted.current) return;
    if (value) ledger.current.add(token);
    else if (!ledger.current.delete(token)) return;
    const next = ledger.current.size > 0;
    if (next === currentBusy.current) return;
    currentBusy.current = next;
    setBusy(next);
    callback.current?.(next);
  }, []);
  return (
    <div inert={busy || undefined} aria-busy={busy || undefined}>
      <TrackingBoundary audience="operator">
        <Queue
          scope={scope}
          initialChangeId={initialChangeId}
          busy={busy}
          onDecisionBusyChange={reportBusy}
          audience={audience}
        />
      </TrackingBoundary>
    </div>
  );
}
function Queue({
  scope,
  initialChangeId,
  busy,
  onDecisionBusyChange,
  audience,
}: {
  scope: Scope;
  initialChangeId?: Id<"orderChanges">;
  busy: boolean;
  onDecisionBusyChange: (token: object, busy: boolean) => void;
  audience: "general" | "mine";
}) {
  const [mine, setMine] = useState(audience === "mine");
  const [settings, setSettings] = useState(false);
  const [selected, setSelected] = useState(initialChangeId ?? null);
  const [state, setState] = useState<State>("pending");
  return (
    <section
      aria-label={
        mine ? "Minhas solicitações de cancelamento" : "Cancelamentos"
      }
      className="mx-auto w-full max-w-2xl space-y-3 p-3"
    >
      {audience === "general" && (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={mine ? "outline" : "default"}
            className={control}
            disabled={busy}
            onClick={() => {
              setMine(false);
              setSelected(null);
            }}
          >
            Geral
          </Button>
          <Button
            type="button"
            variant={mine ? "default" : "outline"}
            className={control}
            disabled={busy}
            onClick={() => {
              setMine(true);
              setSelected(null);
            }}
          >
            Minhas solicitações
          </Button>
          {!mine && (
            <Button
              type="button"
              variant="outline"
              className={control}
              disabled={busy}
              onClick={() => setSettings(true)}
            >
              Configuração
            </Button>
          )}
        </div>
      )}
      <nav
        aria-label="Etapas de cancelamentos"
        className="flex gap-2 overflow-x-auto"
      >
        {stages.map(([value, label]) => (
          <Button
            key={value}
            type="button"
            className={control}
            variant={state === value ? "default" : "outline"}
            aria-pressed={state === value}
            disabled={busy}
            onClick={() => {
              setSelected(null);
              setState(value);
            }}
          >
            {mine
              ? value === "pending"
                ? "Aguardando"
                : value === "approved"
                  ? "Aprovadas"
                  : "Recusadas"
              : label}
          </Button>
        ))}
      </nav>
      {selected ? (
        <>
          <Button
            type="button"
            variant="outline"
            className={control}
            disabled={busy}
            onClick={() => setSelected(null)}
          >
            Voltar para cancelamentos
          </Button>
          <CancellationDetail
            key={`${mine}:${selected}`}
            scope={scope}
            changeId={selected}
            busy={busy}
            onDecisionBusyChange={onDecisionBusyChange}
            mine={mine}
            onResponseState={setState}
          />
        </>
      ) : (
        <CancellationPage
          key={`${mine}:${state}`}
          scope={scope}
          state={state}
          onSelect={setSelected}
          mine={mine}
        />
      )}
      {settings && (
        <CancellationSettings
          credential={scope.credential}
          onClose={() => setSettings(false)}
        />
      )}
    </section>
  );
}
function CancellationPage({
  scope,
  state,
  onSelect,
  cursor = null,
  mine = false,
}: {
  scope: Scope;
  state: State;
  onSelect: (changeId: Id<"orderChanges">) => void;
  cursor?: string | null;
  mine?: boolean;
}) {
  const result = useQuery(
    mine ? cancellationMineListRef : cancellationListRef,
    {
      credential: scope.credential,
      unit: scope.unit,
      state,
      paginationOpts: { numItems: 20, cursor },
    },
  );
  const [more, setMore] = useState(false);
  if (result === undefined)
    return (
      <p role="status" className={catalogReadingTextClassName}>
        Carregando cancelamentos...
      </p>
    );
  return (
    <div className="space-y-3">
      {cursor === null && result.isDone && result.page.length === 0 && (
        <p className={catalogReadingTextClassName}>
          Nenhum cancelamento nesta etapa.
        </p>
      )}
      {result.page.map((record) => (
        <CancellationCard
          key={record.change._id}
          record={record}
          action={
            <Button
              type="button"
              className={control}
              onClick={() => onSelect(record.change._id)}
            >
              {mine ? "Ver solicitação" : "Analisar"}
            </Button>
          }
        />
      ))}
      {!result.isDone &&
        (more ? (
          <CancellationPage
            scope={scope}
            state={state}
            onSelect={onSelect}
            cursor={result.continueCursor}
            mine={mine}
          />
        ) : (
          <Button
            type="button"
            variant="outline"
            className={`${control} w-full`}
            onClick={() => setMore(true)}
          >
            Carregar mais
          </Button>
        ))}
    </div>
  );
}
function CancellationDetail({
  scope,
  changeId,
  busy,
  onDecisionBusyChange,
  mine,
  onResponseState,
}: {
  scope: Scope;
  changeId: Id<"orderChanges">;
  busy: boolean;
  onDecisionBusyChange: (token: object, busy: boolean) => void;
  mine: boolean;
  onResponseState: (state: State) => void;
}) {
  const record = useQuery(
    mine ? cancellationMineDetailRef : cancellationDetailRef,
    {
      credential: scope.credential,
      unit: scope.unit,
      changeId,
    },
  );
  if (record === undefined)
    return (
      <p role="status" className={catalogReadingTextClassName}>
        Carregando cancelamento...
      </p>
    );
  if (record === null)
    return (
      <p role="alert" className={catalogReadingTextClassName}>
        Solicitação de cancelamento indisponível.
      </p>
    );
  return (
    <div className="space-y-3">
      <CancellationCard record={record} />
      {mine ? (
        <ReadCancellationResponse
          key={`${record.change._id}:${record.change.version}:${Boolean(record.responseUnread)}`}
          scope={scope}
          record={record}
          onState={onResponseState}
        />
      ) : (
        <div className={`space-y-3 ${catalogReadingTextClassName}`}>
          <OrderCancellationDecision
            scope={scope}
            change={record.change}
            canAuthorize
            disabled={busy}
            onDecisionBusyChange={onDecisionBusyChange}
          />
        </div>
      )}
    </div>
  );
}
function CancellationCard({
  record,
  action,
}: {
  record: CancellationRecord;
  action?: ReactNode;
}) {
  const { change } = record;
  const title = record.number ? `Pedido ${record.number}` : "Cancelamento";
  return (
    <OrderSummaryCard
      title={title}
      operational
      protocol={record.number ?? undefined}
      heading={
        <>
          <span className="block">{title}</span>
          {record.customer && <span className="block">{record.customer}</span>}
        </>
      }
      totalCents={change.previousTotalCents}
      footerAction={action}
      orderItems={
        <InlineOrderSection
          title="Produtos"
          summary={
            record.snapshotAvailable
              ? formatItemCount(record.originalItems.length)
              : undefined
          }
        >
          {record.snapshotAvailable ? (
            record.originalItems.map((item) =>
              item.configuration ? (
                <OperationalItemCard
                  key={item.key}
                  item={item.configuration}
                  showPrice
                />
              ) : (
                <OrderItemCard
                  key={item.key}
                  name={item.name}
                  quantity={item.quantity}
                  saleUnit={item.saleUnit}
                  totalCents={saleTotalCents(
                    item.unitCents,
                    item.quantity,
                    item.saleUnit,
                  )}
                  note={item.note}
                  composition={[]}
                  sections={[]}
                />
              ),
            )
          ) : (
            <p className={catalogReadingTextClassName}>
              Dados originais dos produtos indisponíveis.
            </p>
          )}
        </InlineOrderSection>
      }
    >
      <div className="space-y-2 py-2">
        <OperationalQueueBadge label={stateLabels[change.state]} />
        {record.responseUnread && (
          <p className="font-bold text-primary">Nova resposta</p>
        )}
        <p>
          Origem: {record.origin ? originLabels[record.origin] : "indisponível"}
        </p>
        {!record.customer && <p>Cliente indisponível.</p>}
        {change.cancellationRouting && (
          <p>Responsável: {change.cancellationRouting.responsible.name}</p>
        )}
        <p>
          {change.requested.actor.name} ·{" "}
          <time dateTime={new Date(change.requested.at).toISOString()}>
            {date(change.requested.at)}
          </time>
        </p>
        <p>
          <strong>Motivo:</strong> {change.reason}
        </p>
        {change.decided && (
          <p>
            {change.decided.actor.name} ·{" "}
            <time dateTime={new Date(change.decided.at).toISOString()}>
              {date(change.decided.at)}
            </time>
            {change.decisionNote && <> · {change.decisionNote}</>}
          </p>
        )}
        {!record.snapshotAvailable && <p>Dados originais indisponíveis.</p>}
      </div>
    </OrderSummaryCard>
  );
}

function ReadCancellationResponse({
  scope,
  record,
  onState,
}: {
  scope: Scope;
  record: CancellationRecord;
  onState: (state: State) => void;
}) {
  const http = useClientRequests(),
    [failed, setFailed] = useState(false);
  const active = useRef(true),
    flight = useRef(false);
  const { change } = record;
  async function read() {
    if (flight.current || !record.responseUnread) return;
    flight.current = true;
    try {
      await http.mutation(cancellationResponseReadRef, {
        credential: scope.credential,
        unit: scope.unit,
        changeId: change._id,
        expectedVersion: change.version,
      });
      if (active.current) setFailed(false);
    } catch {
      if (active.current) setFailed(true);
    } finally {
      flight.current = false;
    }
  }
  useEffect(() => {
    active.current = true;
    onState(change.state);
    if (record.responseUnread) void read();
    return () => {
      active.current = false;
    };
    // One automatic read per mounted response; failures require explicit retry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return failed ? (
    <div role="alert" className={catalogReadingTextClassName}>
      <p>Não foi possível marcar esta resposta como lida.</p>
      <Button variant="outline" className={control} onClick={() => void read()}>
        Tentar novamente
      </Button>
    </div>
  ) : null;
}
