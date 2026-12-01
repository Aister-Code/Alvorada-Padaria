import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePaginatedQuery } from "convex/react";
import { Search, ListFilter } from "lucide-react";
import { OperatorContext } from "@/auth/sessionCredential";
import { hasOperationalRole } from "@/convex/auth/rolePermissions";
import {
  historySources,
  mergeHistoryStreams,
  type HistoryFilters,
  type HistorySource,
  type HistoryStream,
  type HistorySearchRow,
} from "@/convex/operations/historySearchContracts";
import { Button } from "@/components/ui/button";
import {
  OperationalDialog,
  OperationalPageOverlay,
} from "../dashboard/_components/OperationalDialog";
import { OperationalOrderSearch } from "../catalog/_components/OperationalOrderSearch";
import { catalogContactFieldClassName as field } from "../catalog/_components/CatalogContactFields";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { OperationalQueueBadge } from "../dashboard/_components/OperationalQueueBadge";
import { OrderSummaryCard } from "../catalog/_components/OrderSummaryCard";
import {
  OrderSearchContext,
  OrderSearchVisitContext,
} from "./OrderSearchContext";
import { OrderSearchDestination } from "./OrderSearchDestination";
import { TrackingBoundary } from "../catalog/_components/OrderTracking";
import { HistoryRecord } from "./OperationalHistory";
import { historySearchRef } from "./historySearchReferences";
import {
  OrderTransferBoundary,
  TransferOriginBoundary,
  useHistorySearchHost,
  useTransferOriginRelease,
} from "./OrderTransferControl";
type Scope = { credential: string; unit: string };
export function GeneralHistorySearch({ scope, shortcut = false, fromLauncher }: {
  scope: Scope;
  shortcut?: boolean;
  fromLauncher?: { open: boolean; onClose: () => void };
}) {
  const access = useContext(OperatorContext),
    operator = access?.operator;
  const [open, setOpen] = useState(false);
  if (
    !access?.ready ||
    access.credential !== scope.credential ||
    !operator ||
    (!operator.units.includes(scope.unit) && !operator.units.includes("*")) ||
    !hasOperationalRole(operator, ["gerente", "atendente", "caixa"], scope.unit)
  )
    return null;
  if (fromLauncher) {
    return fromLauncher.open ? <HistorySearch scope={scope} onClose={fromLauncher.onClose} /> : null;
  }
  if (shortcut) return <>
    <Button type="button" variant="ghost" size="icon" aria-label="Pesquisar nome ou pedido"
      aria-haspopup="dialog" className="size-11 text-current hover:bg-white/10 hover:text-current"
      onClick={() => setOpen(true)}>
      <Search aria-hidden="true" />
    </Button>
    {open && <HistorySearch scope={scope} onClose={() => setOpen(false)} />}
  </>;
  return (
    <HistoryRecord eventKey="general-history-tools" at={null} tools>
      <OrderTransferBoundary>
        <HistorySearchLauncher scope={scope} />
      </OrderTransferBoundary>
    </HistoryRecord>
  );
}
function HistorySearchLauncher({ scope }: { scope: Scope }) {
  const host = useHistorySearchHost(),
    releaseOrigin = useTransferOriginRelease();
  return (
    <Button
      variant="outline"
      className="min-h-11 w-full gap-2"
      onClick={() =>
        host?.(
          <TransferOriginBoundary onRelease={() => releaseOrigin?.()}>
            <HistorySearch scope={scope} onClose={() => host(null)} />
          </TransferOriginBoundary>,
        )
      }
    >
      <Search aria-hidden="true" className="size-5" />
      Pesquisar histórico geral
    </Button>
  );
}
function HistorySearch({
  scope,
  onClose,
}: {
  scope: Scope;
  onClose: () => void;
}) {
  const [search, setSearch] = useState(""),
    [dates, setDates] = useState(false),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [selected, setSelected] = useState<HistorySearchRow | null>(null);
  const filters: HistoryFilters = {
    search,
    ...(from ? { from: new Date(from + "T00:00:00-04:00").getTime() } : {}),
    ...(to ? { to: new Date(to + "T23:59:59.999-04:00").getTime() } : {}),
  };
  const invalid = Boolean(from && to && from > to);
  return (
    <OrderSearchVisitContext.Provider value={null}>
      <OrderSearchContext.Provider value={null}>
        <OrderTransferBoundary>
          <OperationalDialog
            open
            title="Pesquisar histórico"
            onClose={onClose}
            navigation={{ backLabel: "Voltar ao histórico" }}
          >
            <div className={`space-y-3 ${catalogReadingTextClassName}`}>
              <OperationalOrderSearch
                value={search}
                onChange={setSearch}
                onClose={onClose}
                label="Item, nome, celular, pedido ou data"
                arrivalSlot={false}
              />
              <Button
                variant="ghost"
                className="min-h-11 gap-2"
                aria-expanded={dates}
                onClick={() => setDates(!dates)}
              >
                <ListFilter aria-hidden="true" className="size-5" />
                Período
              </Button>
              {dates && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="min-w-0">
                    De
                    <input
                      type="date"
                      className={`${field} min-w-0 dark:[color-scheme:dark]`}
                      value={from}
                      onChange={(e) => setFrom(e.target.value)}
                    />
                  </label>
                  <label className="min-w-0">
                    Até
                    <input
                      type="date"
                      className={`${field} min-w-0 dark:[color-scheme:dark]`}
                      value={to}
                      onChange={(e) => setTo(e.target.value)}
                    />
                  </label>
                </div>
              )}
              {invalid ? (
                <p role="alert">
                  A data final deve ser igual ou posterior à inicial.
                </p>
              ) : (
                <ResultStreams
                  key={JSON.stringify(filters)}
                  scope={scope}
                  filters={filters}
                  onOpen={setSelected}
                />
              )}
            </div>
          </OperationalDialog>
          {selected && (
            <OperationalPageOverlay
              title={`Pedido ${selected.entry.protocol}`}
              onClose={() => setSelected(null)}
            >
              <TrackingBoundary audience="operator">
                <OrderSearchDestination
                  scope={selected.scope}
                  entry={selected.entry}
                  onBack={() => setSelected(null)}
                />
              </TrackingBoundary>
            </OperationalPageOverlay>
          )}
        </OrderTransferBoundary>
      </OrderSearchContext.Provider>
    </OrderSearchVisitContext.Provider>
  );
}
type StreamState = HistoryStream & { more: () => void };
function SourceStream({
  scope,
  filters,
  source,
  report,
}: {
  scope: Scope;
  filters: HistoryFilters;
  source: HistorySource;
  report: (source: HistorySource, data: StreamState) => void;
}) {
  const query = usePaginatedQuery(
    historySearchRef,
    { ...scope, ...filters, source },
    { initialNumItems: 20 },
  );
  const { results, status, loadMore } = query;
  useEffect(() => {
    report(source, {
      rows: results.flatMap((p) => p.rows),
      done: status === "Exhausted",
      loading: status === "LoadingFirstPage" || status === "LoadingMore",
      watermark: results.at(-1)?.watermark ?? null,
      more: () => loadMore(20),
    });
  }, [source, report, results, status, loadMore]);
  return null;
}
export function ResultStreams({
  scope,
  filters,
  onOpen,
}: {
  scope: Scope;
  filters: HistoryFilters;
  onOpen: (row: HistorySearchRow) => void;
}) {
  const [streams, setStreams] = useState<
      Partial<Record<HistorySource, StreamState>>
    >({}),
    [limit, setLimit] = useState(20);
  const report = useCallback(
    (source: HistorySource, data: StreamState) =>
      setStreams((previous) => ({ ...previous, [source]: data })),
    [],
  );
  const sources = useMemo(
    () =>
      scope.unit === "matriz"
        ? historySources
        : historySources.filter(
            (s) => !["catalog", "accepted", "preparation"].includes(s),
          ),
    [scope.unit],
  );
  const all = useMemo(
    () => sources.map((source) => streams[source]),
    [sources, streams],
  );
  const complete = all.every((stream): stream is StreamState =>
    Boolean(stream),
  );
  const { rows, floor } = mergeHistoryStreams(
    all.filter((stream): stream is StreamState => Boolean(stream)),
  );
  const loading = all.some((s) => !s || s.loading),
    done = complete && all.every((s) => s?.done);
  useEffect(() => {
    if (!complete || loading || rows.length >= limit || done) return;
    const next = all.filter((s): s is StreamState =>
      Boolean(s && !s.done && (s.watermark ?? Infinity) === floor),
    );
    next.forEach((s) => s.more());
  }, [complete, loading, rows.length, limit, done, floor, all]);
  return (
    <>
      {sources.map((source) => (
        <SourceStream
          key={source}
          scope={scope}
          filters={filters}
          source={source}
          report={report}
        />
      ))}
      {!rows.length && !done && (
        <p role="status">Pesquisando movimentações...</p>
      )}
      {!rows.length && done && <p>Nenhum pedido encontrado.</p>}
      <ol className="space-y-3" aria-label="Resultados do histórico">
        {rows.slice(0, limit).map((row, index) => {
          const day = new Date(row.at).toLocaleDateString("pt-BR", {
              timeZone: "America/Manaus",
            }),
            previous = rows[index - 1];
          return (
            <li key={row.entry.key}>
              {(!previous ||
                new Date(previous.at).toLocaleDateString("pt-BR", {
                  timeZone: "America/Manaus",
                }) !== day) && (
                <h4 className="mb-2 border-b border-border pb-2 font-bold">
                  {day}
                </h4>
              )}
              <OrderSummaryCard
                title={row.entry.name}
                onSelect={() => onOpen(row)}
              >
                <span className="block">
                  {row.entry.protocol}{" "}
                  <span className="px-1 text-muted-foreground">|</span>{" "}
                  {new Date(row.at).toLocaleTimeString("pt-BR", {
                    timeZone: "America/Manaus",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  <span>{row.modality}</span>
                  <OperationalQueueBadge
                    label={row.entry.stageLabel}
                    stage={
                      row.entry.stageLabel === "Rascunho"
                        ? "draft"
                        : row.entry.stageLabel === "Cancelado"
                          ? "cancelled"
                          : row.entry.target.stage
                    }
                  />
                </span>
                <span className="block text-muted-foreground">
                  {row.action} · {row.actor}
                </span>
              </OrderSummaryCard>
            </li>
          );
        })}
      </ol>
      {(rows.length > limit || !done) && rows.length > 0 && (
        <Button
          variant="outline"
          className="min-h-11 w-full"
          disabled={loading}
          onClick={() => setLimit((n) => n + 20)}
        >
          Carregar mais
        </Button>
      )}
    </>
  );
}
