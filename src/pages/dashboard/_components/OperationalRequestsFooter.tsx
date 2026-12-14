import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueries, type RequestForQueries } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { House, Funnel, Bell, TriangleAlert, X } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { CashierHomeModule } from "@/convex/administration/pendingQueue";
import { formatPaymentCents } from "@/convex/operations/financeContracts";
import { Button } from "@/components/ui/button";
import { OperationalPageOverlay } from "./OperationalDialog";
import { useAdministrativeArrivalHost } from "./AdministrativeArrivalPlacement";
import { AdministrativeReadBoundary } from "./AdministrativeReadBoundary";
import { operationalUnitLabel } from "../_lib/unitLabel";
import { OperationalRequestNavigation } from "./OperationalRequestNavigation";
import {
  OperationalRequestFilters,
  type RequestQueueSelection,
} from "./OperationalRequestFilters";
import {
  useOperationalRequestItems,
  useOperationalUrgentItems,
} from "./OperationalAttention";
import { PendingEntryCard } from "./PendingEntryCard";
import {
  pendingFilterChips,
  pendingQueryFilters,
  pendingToday,
  removePendingFilter,
} from "./pendingFilterPresentation";

export type CashHandoffRequest = { source: string; amountCents: number; onReceive: () => void };

type Props = {
  credential: string;
  units: string[];
  sector?: string;
  homeModule?: CashierHomeModule;
  cashHandoff?: CashHandoffRequest;
  compactQueue?: boolean;
  backLabel?: string;
  manager: boolean;
  disabled: boolean;
  onOpen: (key: string, unit: string, order?: BasketOrder) => void;
  onOpenAgenda?: () => void;
};
const emptyFilters = {};
type Queue = FunctionReturnType<typeof api.administration.central.pendingQueue>;
const RequestsScope = createContext<Props | null>(null);

export function useOpenOperationalAgenda() {
  const scope = useContext(RequestsScope);
  return scope?.disabled ? undefined : scope?.onOpenAgenda;
}

export function OperationalRequestsProvider({
  scope,
  children,
}: {
  scope: Props | null;
  children: ReactNode;
}) {
  return scope ? (
    <RequestsScope.Provider value={scope}>
      <ModuleRequests
        key={JSON.stringify([scope.credential, scope.units, scope.sector, scope.homeModule])}
        {...scope}
      >
        {children}
      </ModuleRequests>
    </RequestsScope.Provider>
  ) : (
    children
  );
}

export function OperationalModuleRequests({
  homeModule,
  backLabel,
  unit,
  cashHandoff,
  children,
}: {
  homeModule?: CashierHomeModule;
  backLabel?: string;
  unit: string;
  cashHandoff?: CashHandoffRequest;
  children: ReactNode;
}) {
  const scope = useContext(RequestsScope);
  return scope?.units.includes(unit) ? (
    <ModuleRequests
      key={(homeModule ?? scope.sector) + ":" + unit}
      {...scope}
      units={[unit]}
      sector={homeModule ? undefined : scope.sector}
      homeModule={homeModule}
      cashHandoff={cashHandoff}
      compactQueue
      backLabel={backLabel}
    >
      {children}
    </ModuleRequests>
  ) : (
    <OperationalRequestNavigation.Provider value={null}>
      {children}
    </OperationalRequestNavigation.Provider>
  );
}

function ModuleRequests({
  credential,
  units,
  sector: moduleSector,
  homeModule,
  cashHandoff,
  compactQueue = false,
  backLabel,
  manager,
  disabled,
  onOpen,
  onOpenAgenda,
  children,
}: Props & { children: ReactNode }) {
  const host = useAdministrativeArrivalHost();
  const sector =
    moduleSector === "Balcão" || moduleSector === "Mesas"
      ? (host?.sector ?? moduleSector)
      : moduleSector;
  const defaults: RequestQueueSelection = {
    unit: units[0],
    sector,
    view: !homeModule && (manager || sector === "Produção") ? "sector" : "mine",
    urgent: false,
    type: "all",
    period: "all",
    filters: emptyFilters,
  };
  const [selection, setSelection] = useState<RequestQueueSelection | null>(
    null,
  );
  const applied = selection ?? defaults;
  const unit = units.includes(applied.unit) ? applied.unit : units[0];
  const selectedSector = sector ?? applied.sector;
  const displayedSector = homeModule ?? selectedSector;
  const [queue, setQueue] = useState<"all" | "urgent" | null>(null);
  const [status, setStatus] = useState<"active" | "closed" | "all">("active");
  const [order, setOrder] = useState<BasketOrder>();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const type = applied.type ?? "all";
  const [today, setToday] = useState(pendingToday);
  useEffect(() => {
    const timer = window.setInterval(() => setToday(pendingToday()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const filters = useMemo(
    () => pendingQueryFilters(applied, status, today),
    [applied.filters, applied.period, status, today],
  );
  const effectiveSelection = { ...applied, urgent: queue === "urgent" };
  const chips = pendingFilterChips(effectiveSelection, status);
  const filterControl = useRef<HTMLButtonElement>(null);
  const listScroll = useRef<HTMLDivElement>(null);
  const [limit, setLimit] = useState(20);
  const busy = useRef(new Set<string>());
  const [busyCount, setBusyCount] = useState(0);
  const attention = useOperationalRequestItems(selectedSector, unit);
  const urgent = useOperationalUrgentItems(selectedSector, unit);
  const args = { credential, unit, sector: selectedSector, view: applied.view, homeModule };
  const requests = useMemo<RequestForQueries>(
    () => ({
      count: {
        query: api.administration.central.pendingQueue,
        args: JSON.parse(
          JSON.stringify({
            ...args,
            limit: 20,
            filters: { status: "active" as const },
          }),
        ),
      },
      ...(queue
        ? {
            list: {
              query: api.administration.central.pendingQueue,
              args: JSON.parse(
                JSON.stringify({
                  ...args,
                  filters,
                  type,
                  urgent: queue === "urgent",
                  order,
                  limit,
                }),
              ),
            },
          }
        : {}),
    }),
    [
      credential,
      unit,
      selectedSector,
      homeModule,
      applied.view,
      filters,
      queue,
      status,
      type,
      order,
      limit,
    ],
  );
  const data = useQueries(requests);
  const summary =
    data.count instanceof Error ? undefined : (data.count as Queue | undefined);
  const result =
    data.list instanceof Error ? undefined : (data.list as Queue | undefined);
  const showHandoff = cashHandoff && queue === "all" && status !== "closed" && type === "all" && !order;
  const openCount = (summary?.openCount ?? 0) + (cashHandoff ? 1 : 0),
    urgentCount = summary?.urgentCount ?? 0;
  const close = () => {
    if (!busy.current.size) setQueue(null);
  };
  const openQueue = (value: "all" | "urgent") => {
    setOrder(undefined);
    setQueue(value);
    setStatus("active");
    setFiltersOpen(false);
    setLimit(20);
  };
  return (
    <OperationalRequestNavigation.Provider
      value={{
        credential,
        unit,
        disabled,
        activeQueue: queue,
        regularNew: openCount,
        openCount,
        urgentCount,
        urgentNew: urgentCount > 0,
        openQueue,
        openOrder: (next, state) => {
          setOrder(next);
          setStatus(state);
          setQueue("all");
          setLimit(20);
        },
      }}
    >
      {children}
      {queue && (
        <OperationalPageOverlay title="Pendências" onClose={close}>
          <div className="flex h-full min-h-0 flex-col">
            <header className="shrink-0 bg-[#505735] px-3 pb-3 pt-4 text-[#f7c6a8] dark:bg-[#39442c]">
              <div className="flex items-center gap-2">
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={
                    backLabel ?? (homeModule ? "Voltar ao início" : displayedSector
                      ? "Voltar ao " + displayedSector
                      : "Voltar ao painel")
                  }
                  disabled={busyCount > 0}
                  onClick={close}
                  className="size-11 shrink-0 rounded-full bg-[#eef1e5] text-[#292d23]"
                >
                  <House aria-hidden className="size-5" />
                </Button>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[19px] font-semibold">Pendências</h2>
                  <p className="text-[11px]">
                    {compactQueue && displayedSector ? displayedSector + " · " + operationalUnitLabel(unit) : [
                      operationalUnitLabel(unit),
                      selectedSector ?? "Todos os setores",
                      applied.view === "mine" ? "Minhas" : "Do setor",
                    ].join(" · ")}
                  </p>
                </div>
                {!compactQueue && <>
                <Button
                  size="icon"
                  variant="ghost"
                  ref={filterControl}
                  className={
                    "relative size-11 shrink-0 rounded-lg " +
                    (filtersOpen ? "bg-white/10" : "")
                  }
                  disabled={busyCount > 0}
                  aria-label="Filtros de pendências"
                  aria-expanded={filtersOpen}
                  onClick={() => {
                    if (!busy.current.size) {
                      setFiltersOpen((v) => !v);
                      listScroll.current?.scrollTo?.({ top: 0 });
                    }
                  }}
                >
                  <Funnel aria-hidden className="size-5" />
                  {chips.length > 0 && (
                    <span
                      aria-hidden
                      className="absolute right-0 top-0 rounded-full bg-[#f7c6a8] px-1 text-[10px] text-[#505735]"
                    >
                      {chips.length}
                    </span>
                  )}
                </Button>
                <span
                  className="relative grid size-11 shrink-0 place-items-center"
                  role="status"
                  aria-label={openCount + " pendências em aberto"}
                >
                  <Bell aria-hidden className="size-5" />
                  {openCount > 0 && (
                    <b
                      aria-hidden
                      className="absolute right-0 top-0 rounded-full bg-[#f6ce8a] px-1 text-[10px] text-[#38280d]"
                    >
                      {openCount}
                    </b>
                  )}
                </span>
                </>}
              </div>
              {!compactQueue && <nav
                className="mt-2 grid grid-cols-[1fr_1.1fr_.75fr_44px] gap-1"
                aria-label="Situação das pendências"
              >
                {(
                  [
                    ["active", "Em aberto"],
                    ["closed", "Concluídas"],
                    ["all", "Todas"],
                  ] as const
                ).map(([value, label]) => (
                  <Button
                    key={value}
                    disabled={busyCount > 0}
                    variant="ghost"
                    className={
                      "min-h-11 px-1 text-xs " +
                      (status === value ? "bg-[#f7c6a8] text-[#342d21]" : "")
                    }
                    aria-pressed={status === value}
                    onClick={() => {
                      setStatus(value);
                      setFiltersOpen(false);
                      setLimit(20);
                      if (value !== "closed" && applied.filters.result)
                        setSelection({
                          ...applied,
                          filters: { ...applied.filters, result: undefined },
                        });
                      if (value === "closed") setQueue("all");
                    }}
                  >
                    {label}
                  </Button>
                ))}
                <Button
                  size="icon"
                  variant="ghost"
                  className="relative size-11 rounded-lg border border-[#edba6c88] bg-[#765721] text-[#ffe2ab]"
                  disabled={busyCount > 0}
                  aria-label="Urgentes"
                  aria-pressed={queue === "urgent"}
                  onClick={() => {
                    setQueue(queue === "urgent" ? "all" : "urgent");
                    setFiltersOpen(false);
                    setStatus("active");
                    setLimit(20);
                  }}
                >
                  <TriangleAlert aria-hidden className="size-5" />
                  {urgentCount > 0 && (
                    <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-[#ffd48c] motion-safe:animate-pulse" />
                  )}
                </Button>
              </nav>}
            </header>
            {compactQueue && (
              <nav
                className="grid grid-cols-2 gap-1.5 bg-[#faf9f4] px-[13px] pt-3 dark:bg-[#20251c]"
                aria-label="Filtrar pendências"
              >
                {([["all", "Todas"], ["urgent", "Urgente"]] as const).map(([value, label]) => (
                  <Button
                    key={value}
                    type="button"
                    variant="outline"
                    disabled={busyCount > 0}
                    aria-pressed={queue === value}
                    className="min-h-11 gap-1.5 rounded-lg px-2 aria-pressed:border-[#728054] aria-pressed:bg-[#e8ecdc] aria-pressed:text-[#454d31] dark:aria-pressed:bg-[#39442e] dark:aria-pressed:text-[#dce6cc]"
                    onClick={() => {
                      openQueue(value);
                      listScroll.current?.scrollTo?.({ top: 0 });
                    }}
                  >
                    {value === "urgent" && <Bell aria-hidden className="size-4" />}
                    {label}
                  </Button>
                ))}
              </nav>
            )}
            <div
              ref={listScroll}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#faf9f4] p-[13px] dark:bg-[#20251c]"
            >
              {filtersOpen && (
                <div className="mb-3 space-y-3">
                  <AdministrativeReadBoundary scopeKey={credential + unit}>
                    <OperationalRequestFilters
                      id="pending-filters"
                      credential={credential}
                      units={units}
                      moduleSector={sector}
                      canSeeSector={summary?.canSeeSector ?? manager}
                      status={status}
                      defaults={defaults}
                      selection={effectiveSelection}
                      onApply={(next) => {
                        setSelection(next);
                        setQueue(next.urgent ? "urgent" : "all");
                        setLimit(20);
                        setFiltersOpen(false);
                        listScroll.current?.scrollTo?.({ top: 0 });
                        filterControl.current?.focus();
                      }}
                    />
                  </AdministrativeReadBoundary>
                </div>
              )}
              {!compactQueue && !filtersOpen && chips.length > 0 && (
                <div
                  className="mb-3 flex flex-wrap gap-1.5"
                  aria-label="Filtros aplicados"
                >
                  {chips.map((chip) => (
                    <Button
                      key={chip.key}
                      variant="outline"
                      disabled={busyCount > 0}
                      aria-label={"Remover filtro " + chip.label}
                      className="h-auto min-h-11 max-w-full gap-1.5 whitespace-normal rounded-lg bg-[#eef1e5] px-2 text-left text-xs shadow-none dark:bg-[#35402c]"
                      onClick={() => {
                        const next = removePendingFilter(
                          effectiveSelection,
                          chip.key,
                        );
                        setSelection(next);
                        setQueue(next.urgent ? "urgent" : "all");
                        setLimit(20);
                      }}
                    >
                      {chip.label}
                      <X className="size-3 shrink-0" aria-hidden />
                    </Button>
                  ))}
                </div>
              )}
              {!filtersOpen && (
                <AdministrativeReadBoundary
                  scopeKey={JSON.stringify([
                    credential,
                    unit,
                    selectedSector,
                    applied.view,
                    status,
                    type,
                    order,
                  ])}
                >
                  {showHandoff && (
                    <section className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-3">
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold">Repasse de {cashHandoff.source}</h3>
                        <p className="text-sm tabular-nums">{formatPaymentCents(cashHandoff.amountCents)}</p>
                      </div>
                      <Button type="button" variant="contextualSelected" className="min-h-11" disabled={disabled || busyCount > 0}
                        onClick={() => { close(); cashHandoff.onReceive(); }}>
                        Receber turno
                      </Button>
                    </section>
                  )}
                  {data.list instanceof Error ? (
                    <p role="alert">
                      Não foi possível carregar as pendências. Reabra a central
                      para tentar novamente.
                    </p>
                  ) : !result ? (
                    <p role="status">Carregando pendências…</p>
                  ) : (
                    <div className="grid gap-3">
                      {result.page.map((entry) => (
                        <PendingEntryCard
                          key={entry.groupKey ?? entry.key}
                          entry={entry}
                          scope={{ credential, unit }}
                          manager={manager}
                          onBusyChange={(value) => {
                            if (value)
                              busy.current.add(entry.groupKey ?? entry.key);
                            else
                              busy.current.delete(entry.groupKey ?? entry.key);
                            setBusyCount(busy.current.size);
                          }}
                          onOpenSource={(
                            source,
                            targetOrder,
                            changeId,
                            recordId,
                          ) => {
                            if (busy.current.size) return;
                            close();
                            if (source === "agenda" && onOpenAgenda) {
                              onOpenAgenda();
                              return;
                            }
                            const key =
                              source === "refunds" && recordId
                                ? "refund:" + recordId
                                : source === "refund-result" && changeId
                                  ? "refund-result:" + changeId
                                  : source === "cancellations"
                                    ? "cancellations"
                                    : source === "cancellation-mine" && changeId
                                      ? "cancellation-mine:" + changeId
                                      : entry.key;
                            onOpen(key, unit, targetOrder ?? entry.order);
                          }}
                          onOpen={() => {
                            if (entry.order) {
                              close();
                              onOpen(entry.key, unit, entry.order);
                            } else
                              [...attention, ...urgent]
                                .find((item) => item.key === entry.key)
                                ?.open();
                          }}
                        />
                      ))}
                      {!result.page.length && !showHandoff && (
                        <p
                          role="status"
                          className="p-3 text-sm text-muted-foreground"
                        >
                          {compactQueue && queue === "urgent"
                            ? "Nenhuma pendência urgente."
                            : "Nenhuma pendência neste filtro."}
                        </p>
                      )}
                      {result.hasMore && (
                        <Button
                          variant="outline"
                          className="min-h-11"
                          onClick={() => setLimit((n) => n + 20)}
                        >
                          Carregar mais
                        </Button>
                      )}
                    </div>
                  )}
                </AdministrativeReadBoundary>
              )}
            </div>
          </div>
        </OperationalPageOverlay>
      )}
    </OperationalRequestNavigation.Provider>
  );
}
