import { useMemo, useState, type ComponentProps } from "react";
import { useQueries } from "convex/react";
import { makeFunctionReference } from "convex/server";
import { ListChecks } from "lucide-react";
import {
  compareTurnChecklists,
  type TurnChecklistCursor,
  type TurnChecklistEntry,
  type TurnChecklistsData,
} from "@/convex/operations/orderJourneyContracts";
import { dispatchKey } from "@/convex/operations/dispatchContracts";
import { Button } from "@/components/ui/button";
import { CatalogChoiceMarker } from "../../catalog/_components/CatalogChoicePrimitives";
import { useClientRequests } from "../../clientes/clientRequests";
import { useCourierMinute } from "../../operations/courierPeriodApi";
import { OrderJourneyDialog } from "../../operations/OrderJourney";
import { PaperPreparationChecklist } from "../../operations/PaperPreparationChecklist";
import { OperationalActionReadBoundary } from "./OperationalActionReadBoundary";
import { OperationalDialog } from "./OperationalDialog";
import OperationalDock from "./OperationalDock";
import { OperationalMenuGroup } from "./OperationalMenuSection";
import { OperationalPageGuide } from "./OperationalPageGuide";

type Scope = { credential: string; unit: string };
type OrderScope = Scope & Pick<TurnChecklistEntry, "order" | "view">;
const read = makeFunctionReference<
  "query",
  Scope & {
    refreshMinute: number;
    before?: TurnChecklistCursor;
    retry?: number;
  },
  TurnChecklistsData
>("operations/orderJourney:turnPending");
const review = makeFunctionReference<
  "mutation",
  OrderScope & {
    step: TurnChecklistEntry["step"]["key"];
    cycle: number;
    expectedVersion: number;
    checked: boolean;
  },
  null
>("operations/orderJourney:review");
const channelLabels = {
  delivery: "Delivery",
  tables: "Mesas",
  counter: "Balcão",
  pdv: "PDV",
};

type ChecklistQueryResult = TurnChecklistsData | Error | undefined;
const firstPageOnly: readonly TurnChecklistCursor[] = [];

function useChecklistPages(
  { credential, unit }: Scope,
  cursors = firstPageOnly,
  retry?: number,
) {
  const refreshMinute = useCourierMinute();
  // Convex keeps the subscription keyed by the identity of this request map.
  const requests = useMemo(() => {
    const args = {
      credential,
      unit,
      refreshMinute,
      ...(retry !== undefined && { retry }),
    };
    return {
      checklists: { query: read, args },
      ...Object.fromEntries(
        cursors.map((before, index) => [
          index,
          { query: read, args: { ...args, before } },
        ]),
      ),
    };
  }, [credential, unit, refreshMinute, cursors, retry]);
  return useQueries(requests) as Record<string, ChecklistQueryResult>;
}

export function TurnChecklistDock({
  scope,
  ...props
}: ComponentProps<typeof OperationalDock> & { scope: Scope }) {
  const { checklists } = useChecklistPages(scope);
  const data = checklists instanceof Error ? undefined : checklists;
  const actions = props.primaryActions.map((action) =>
    action.label === "Checklists"
      ? {
          ...action,
          counter: {
            count: data?.rows.length,
            limited: data?.limited,
            newCount: 0,
            description: "pedidos com checklist pendente",
          },
        }
      : action,
  );
  return <OperationalDock {...props} primaryActions={actions} />;
}

export function TurnChecklistsDialog({
  scope,
  onClose,
}: {
  scope: Scope;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<OrderScope | null>(null);
  const [attempt, setAttempt] = useState(0);
  if (selected)
    return (
      <OrderJourneyDialog
        scope={selected}
        onClose={onClose}
        onBack={() => setSelected(null)}
        checks={(step, _data, host) =>
          (step === "preparation" || step === "conference") && (
            <PreparationChecks
              scope={selected}
              conference={step === "conference"}
              host={host}
            />
          )
        }
      />
    );
  return (
    <OperationalDialog
      open
      title="Checklists do turno"
      compact
      onClose={onClose}
      headerActions={
        <OperationalPageGuide
          title="Checklists do turno"
          guideId="turnChecklists"
          unit={scope.unit}
        />
      }
    >
      <OperationalActionReadBoundary
        key={attempt}
        fallback={
          <ChecklistReadError onRetry={() => setAttempt(attempt + 1)} />
        }
      >
        <ChecklistGroups scope={scope} onOpen={setSelected} />
      </OperationalActionReadBoundary>
    </OperationalDialog>
  );
}

function ChecklistReadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="grid gap-2">
      <p role="alert">
        Não foi possível consultar os checklists desta unidade.
      </p>
      <Button variant="outline" onClick={onRetry}>
        Tentar novamente
      </Button>
    </div>
  );
}

function ChecklistGroups({
  scope,
  onOpen,
}: {
  scope: Scope;
  onOpen: (order: OrderScope) => void;
}) {
  const [cursors, setCursors] = useState<TurnChecklistCursor[]>([]);
  const [retry, setRetry] = useState<number>();
  const pages = useChecklistPages(scope, cursors, retry);
  const retryRead = () =>
    setRetry((previous) => Math.max(Date.now(), (previous ?? 0) + 1));
  const data = pages.checklists;
  if (data instanceof Error) return <ChecklistReadError onRetry={retryRead} />;
  if (!data) return <p role="status">Carregando checklists…</p>;
  const orders = new Map(data.rows.map((row) => [dispatchKey(row.order), row]));
  let tail = data;
  let loading = false;
  let pageFailed = false;
  for (const index of cursors.keys()) {
    const page = pages[index];
    if (page instanceof Error) {
      pageFailed = true;
      break;
    }
    if (!page) {
      loading = true;
      break;
    }
    tail = page;
    for (const row of page.rows) {
      const key = dispatchKey(row.order);
      if (!orders.has(key)) orders.set(key, row);
    }
  }
  const groups = new Map<string, TurnChecklistEntry[]>();
  for (const row of [...orders.values()].sort(compareTurnChecklists)) {
    const label = `${channelLabels[row.channel]} · ${row.step.title}`;
    const group = groups.get(label) ?? [];
    group.push(row);
    groups.set(label, group);
  }
  return (
    <div className="grid gap-2">
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {orders.size}
        {tail.limited ? "+" : ""} pedidos com checklist pendente
      </p>
      {!orders.size && !tail.limited && (
        <p>Nenhum checklist pendente neste período.</p>
      )}
      {[...groups].map(([label, rows], index) => (
        <OperationalMenuGroup
          key={label}
          title={label}
          icon={ListChecks}
          summary={String(rows.length)}
          defaultOpen={index === 0}
        >
          <ul className="grid gap-2">
            {rows.map((row) => (
              <ChecklistRow
                key={dispatchKey(row.order)}
                scope={scope}
                row={row}
                now={data.now}
                onOpen={onOpen}
              />
            ))}
          </ul>
        </OperationalMenuGroup>
      ))}
      {pageFailed && <ChecklistReadError onRetry={retryRead} />}
      {tail.next && !pageFailed && (
        <Button
          type="button"
          variant="outline"
          disabled={loading}
          onClick={() => {
            const next = tail.next;
            if (next) setCursors((current) => [...current, next]);
          }}
        >
          {loading ? "Carregando…" : "Carregar mais pedidos"}
        </Button>
      )}
    </div>
  );
}

function ChecklistRow({
  scope,
  row,
  now,
  onOpen,
}: {
  scope: Scope;
  row: TurnChecklistEntry;
  now: number;
  onOpen: (order: OrderScope) => void;
}) {
  const transport = useClientRequests();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [itemsOpen, setItemsOpen] = useState(false);
  const orderScope = {
    ...scope,
    order: row.order,
    ...(row.view && { view: row.view }),
  };
  const { step } = row;
  return (
    <li className="grid gap-2 rounded-lg border border-border bg-card p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <strong>
          {row.table ? `Mesa ${row.table} · ` : ""}Pedido #{row.number}
        </strong>
        {step.dueAt !== null && step.dueAt <= now && (
          <span className="rounded-full bg-destructive/10 px-2 text-xs font-semibold text-destructive">
            Prazo vencido
          </span>
        )}
      </div>
      <p className="text-sm text-muted-foreground">{row.customer}</p>
      {step.pending.length > 0 && (
        <ul className="list-disc ps-4 text-sm">
          {step.pending.map((label) => (
            <li key={label}>{label}</li>
          ))}
        </ul>
      )}
      {row.canReview && (
        <Button
          type="button"
          variant="ghost"
          role="checkbox"
          aria-checked={step.review.checked}
          disabled={busy}
          className="h-auto min-h-11 justify-start whitespace-normal text-start"
          onClick={async () => {
            setBusy(true);
            setError(false);
            try {
              await transport.mutation(review, {
                ...orderScope,
                step: step.key,
                cycle: step.startAt ?? 0,
                expectedVersion: step.review.version,
                checked: !step.review.checked,
              });
            } catch {
              setError(true);
            } finally {
              setBusy(false);
            }
          }}
        >
          <CatalogChoiceMarker active={step.review.checked} />
          {step.review.label}
        </Button>
      )}
      {error && (
        <p role="alert" className="text-sm">
          Não foi possível registrar a revisão. Confira se o pedido mudou de
          etapa.
        </p>
      )}
      {(step.key === "preparation" || step.key === "conference") && (
        <>
          <Button
            type="button"
            variant="ghost"
            aria-expanded={itemsOpen}
            onClick={() => setItemsOpen(!itemsOpen)}
          >
            Itens do checklist
          </Button>
          {itemsOpen && (
            <PreparationChecks
              scope={orderScope}
              conference={step.key === "conference"}
            />
          )}
        </>
      )}
      <Button
        type="button"
        variant="outline"
        onClick={() => onOpen(orderScope)}
      >
        Abrir Jornada 360º
      </Button>
    </li>
  );
}

function PreparationChecks({
  scope,
  conference,
  host,
}: {
  scope: OrderScope;
  conference: boolean;
  host?: HTMLElement | null;
}) {
  return (
    <OperationalActionReadBoundary
      fallback={
        <p role="status">
          Consulte os controles autorizados na ficha do setor.
        </p>
      }
    >
      <PaperPreparationChecklist
        {...scope}
        phase={conference ? "handoff" : "preparing"}
        presentation={host === undefined || conference ? "items" : "full"}
        journeyActionHost={host ?? null}
        fallback={
          <p role="status">
            Consulte os controles autorizados na ficha do setor.
          </p>
        }
      />
    </OperationalActionReadBoundary>
  );
}
