import { usePaginatedQuery } from "convex/react";
import { useEffect, useMemo } from "react";
import type {
  OrderSearchEntry,
  OrderSearchScope,
} from "@/convex/operations/orderSearchContracts";
import {
  orderSearchSources,
  orderSearchLocation,
  orderSearchUsesNativePages,
  sortOrderSearchResults,
} from "@/convex/operations/orderSearchContracts";
import { nameSearchPhase } from "@/convex/textSearch";
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OperationalQueueBadge } from "../dashboard/_components/OperationalQueueBadge";
import { OrderQueueGrid } from "../catalog/_components/OrderQueueLayout";
import {
  OrderSummaryCard,
  OperationalOrderHeading,
} from "../catalog/_components/OrderSummaryCard";
import { OperationalOrderSearch } from "../catalog/_components/OperationalOrderSearch";
import { OperationalPageHeader } from "../dashboard/_components/OperationalPageHeader";
import { operationalViewportClassName } from "../dashboard/_components/OperationalViewport";
import { catalogReadingTextClassName, catalogSectionTitleClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { operationalMenuRowClassName } from "../dashboard/_components/OperationalMenuSection";
import { TrackingBoundary } from "../catalog/_components/OrderTracking";
import { orderSearch } from "./orderSearchReferences";
import { NameSearchResults } from "../catalog/_components/NameSearchResults";
import { OrderPaymentDetails } from "./OrderPaymentDetails";

const pageSize = 20;

export function OrderSearchResults(props: {
  scope: OrderSearchScope;
  title: string;
  inputId?: string;
  search: string;
  onChange: (value: string) => void;
  onClose: () => void;
  onOpen: (row: OrderSearchEntry) => void;
}) {
  return (
    <main
      className={`flex ${operationalViewportClassName} flex-col overflow-hidden bg-[#fbfaf7] text-[#171717] dark:bg-background dark:text-foreground`}
    >
      <OperationalPageHeader
        title={props.title}
        onBack={props.onClose}
        backLabel="Fechar pesquisa"
        subtitle="Resultados da pesquisa"
        unit={props.scope.unit}
      />
      <div
        className={`mx-auto min-h-0 w-full max-w-2xl flex-1 space-y-3 overflow-y-auto p-3 ${catalogReadingTextClassName}`}
      >
        <OperationalOrderSearch
          id={props.inputId}
          value={props.search}
          onChange={props.onChange}
          onClose={props.onClose}
        />
        {props.search && (
          <TrackingBoundary audience="operator">
            <ResultPages key={props.search} {...props} />
          </TrackingBoundary>
        )}
      </div>
    </main>
  );
}
export function DeliveryOrderSearchResults(props: {
  scope: OrderSearchScope;
  search: string;
  activeQueue: string;
  onOpen: (row: OrderSearchEntry) => void;
}) {
  return (
    <section aria-label="Resultados da pesquisa" className="mx-auto w-full max-w-2xl space-y-3 py-3">
      <ResultPages key={props.search} {...props} />
    </section>
  );
}

function ResultPages({
  scope,
  search,
  onOpen,
  activeQueue,
}: {
  scope: OrderSearchScope;
  search: string;
  onOpen: (row: OrderSearchEntry) => void;
  activeQueue?: string;
}) {
  const sources = orderSearchSources(scope);
  const hasSecondSource = sources.length > 1;
  const first = usePaginatedQuery(
    orderSearch,
    { ...scope, source: sources[0], search, match: "direct" },
    { initialNumItems: pageSize },
  );
  const second = usePaginatedQuery(
    orderSearch,
    sources[1]
      ? { ...scope, source: sources[1], search, match: "direct" }
      : "skip",
    { initialNumItems: pageSize },
  );
  const direct = sources[1] ? [first, second] : [first];
  const directDone = direct.every((query) => query.status === "Exhausted");
  const similarFirst = usePaginatedQuery(
    orderSearch,
    directDone
      ? { ...scope, source: sources[0], search, match: "similar" }
      : "skip",
    { initialNumItems: pageSize },
  );
  const similarSecond = usePaginatedQuery(
    orderSearch,
    directDone && sources[1]
      ? { ...scope, source: sources[1], search, match: "similar" }
      : "skip",
    { initialNumItems: pageSize },
  );
  const similar = sources[1] ? [similarFirst, similarSecond] : [similarFirst];
  const similarDone =
    directDone && similar.every((query) => query.status === "Exhausted");
  const otherFirst = usePaginatedQuery(
    orderSearch,
    similarDone
      ? { ...scope, source: sources[0], search, match: "other" }
      : "skip",
    { initialNumItems: pageSize },
  );
  const otherSecond = usePaginatedQuery(
    orderSearch,
    similarDone && sources[1]
      ? { ...scope, source: sources[1], search, match: "other" }
      : "skip",
    { initialNumItems: pageSize },
  );
  const rows = sortOrderSearchResults([
    ...first.results,
    ...(sources[1] ? second.results : []),
    ...(directDone ? similarFirst.results : []),
    ...(directDone && sources[1] ? similarSecond.results : []),
    ...(similarDone ? otherFirst.results : []),
    ...(similarDone && sources[1] ? otherSecond.results : []),
  ]);
  // Finish exact pages before revealing approximate matches, even when an
  // older exact customer is beyond the first native cursor.
  const queues = useMemo(() => {
    const active = !directDone
      ? [first, second]
      : !similarDone
        ? [similarFirst, similarSecond]
        : [otherFirst, otherSecond];
    return hasSecondSource ? active : active.slice(0, 1);
  }, [
    directDone,
    first,
    hasSecondSource,
    otherFirst,
    otherSecond,
    second,
    similarDone,
    similarFirst,
    similarSecond,
  ]);
  const nativePages = orderSearchUsesNativePages(scope);
  const emptyPages = useMemo(
    () =>
      nativePages
        ? queues.filter(
            (queue) => queue.status === "CanLoadMore" && !queue.results.length,
          )
        : [],
    [nativePages, queues],
  );
  useEffect(() => {
    for (const queue of emptyPages) queue.loadMore(pageSize);
  }, [emptyPages]);
  const loading =
    emptyPages.length > 0 ||
    queues.some(
      (query) =>
        query.status === "LoadingFirstPage" || query.status === "LoadingMore",
    );
  const more = queues.filter(
    (query) => query.status === "CanLoadMore" && !emptyPages.includes(query),
  );
  // A tap is navigation, never a status mutation or an acknowledgement of hidden rows.
  return (
    <>
      {activeQueue !== undefined ? (
        <DeliveryResultGroups rows={rows} activeQueue={activeQueue} scope={scope} onOpen={onOpen} />
      ) : <NameSearchResults rows={rows} rank={(row) => row.rank}>
        {(matches) => (
          <OrderQueueGrid>
            {matches.map((row) => (
              <SearchResultCard key={row.key} row={row} scope={scope} open={() => onOpen(row)} />
            ))}
          </OrderQueueGrid>
        )}
      </NameSearchResults>}
      {loading && <p role="status">Carregando pedidos...</p>}
      {!loading && !rows.length && !more.length && (
        <p>Nenhum pedido encontrado.</p>
      )}
      {more.length > 0 && (
        <Button
          variant="outline"
          className="min-h-11 w-full"
          disabled={loading}
          onClick={() => more.forEach((query) => query.loadMore(pageSize))}
        >
          Carregar mais
        </Button>
      )}
    </>
  );
}

function searchMatchText(row: OrderSearchEntry) {
  switch (row.matchedField) {
    case "name": return "Nome do cliente";
    case "phone": return "Celular · trecho encontrado";
    case "protocol": return "Número do pedido";
    case "protocolPrefix": return "Início do número do pedido";
    case "product": return `Produto · ${row.matchedProduct}`;
  }
}

function DeliveryResultGroups({ rows, activeQueue, scope, onOpen }: {
  rows: readonly OrderSearchEntry[];
  activeQueue: string;
  scope: OrderSearchScope;
  onOpen: (row: OrderSearchEntry) => void;
}) {
  const groups = new Map<string, { inQueue: boolean; order: number; rows: OrderSearchEntry[] }>();
  for (const row of rows) {
    const location = orderSearchLocation(row);
    const inQueue = row.target.kind === "catalog" && location.stage === activeQueue;
    const phase = nameSearchPhase(row.rank);
    const title = (inQueue ? `Nesta aba · ${location.label}` : location.title) +
      (phase === "similar" ? " · Semelhantes" : phase === "other" ? " · Outras aproximações" : "");
    const group = groups.get(title);
    if (group) group.rows.push(row);
    else groups.set(title, { inQueue, order: (phase === "direct" ? 0 : phase === "similar" ? 2 : 4) + Number(!inQueue), rows: [row] });
  }
  return [...groups].sort(([, a], [, b]) => a.order - b.order).map(([title, group]) => (
    <section key={title} aria-label={title} className="space-y-1.5">
      <h2 className={catalogSectionTitleClassName}>{title}</h2>
      {group.inQueue ? (
        <OrderQueueGrid>
          {group.rows.map((row) => (
            <SearchResultCard key={row.key} row={row} scope={scope} open={() => onOpen(row)} inline />
          ))}
        </OrderQueueGrid>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {group.rows.map((row) => (
            <li key={row.key}>
              <Button type="button" variant="ghost" onClick={() => onOpen(row)} className={operationalMenuRowClassName}>
                <span className="flex min-w-0 flex-1 flex-col break-words">
                  <strong>Pedido {row.protocol.replace(/^#/, "")} · {row.name}</strong>
                  <span className="text-muted-foreground">{searchMatchText(row)}</span>
                </span>
                <ChevronRight aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  ));
}

function SearchResultCard({ row, scope, open, inline = false }: {
  row: OrderSearchEntry;
  scope: OrderSearchScope;
  open: () => void;
  inline?: boolean;
}) {
  const field = inline ? searchMatchText(row) : row.matchedProduct && `Contém: ${row.matchedProduct}`;
  return (
    <OrderSummaryCard
      title={`${row.protocol} · ${row.name}`}
      orderIdentity={row.key}
      operational
      counterSheet
      compact
      facts={row.summary}
      totalCents={row.summary.totalCents}
      attention={field && (
        <span
          data-order-search-product={row.matchedProduct ? "" : undefined}
          className="block min-w-0 break-words text-[length:var(--catalog-text-sm,13px)] font-medium text-[color:var(--order-card-secondary)]"
        >
          {field}
        </span>
      )}
      protocol={row.protocol}
      heading={<OperationalOrderHeading name={row.name} timestamp={row.submittedAt} />}
      paymentControl={
        <OrderPaymentDetails
          scope={{ credential: scope.credential, unit: scope.unit, mode: scope.mode }}
          order={row.order}
          showReceive={false}
        />
      }
      draft={row.stageLabel === "Rascunho"}
      onResumeDraft={open}
      onNavigate={open}
      searchStage={!inline && (
        <span data-order-search-stage className="contents">
          <OperationalQueueBadge
            label={row.stageLabel}
            stage={row.stageLabel === "Cancelado" ? "cancelled"
              : row.stageLabel === "Rascunho" ? "draft" : row.target.stage}
          />
        </span>
      )}
    />
  );
}
