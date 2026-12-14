import { CourierPeriodsControl } from "./CourierPeriodsControl";
import { createContext, Fragment, useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import type { BasicOrderQueueOrder, OrderQueueOrder } from "./OrderQueueOrdering";
import { DeliveryQueueCompletion, DispatchRows, type DispatchSelection } from "./DispatchPanel";
import { useSettlementQueueCompletion } from "../dashboard/_lib/orderNavigation";
import {
  useOrderSearchVisit,
  useSearchDispatchSelection,
} from "./OrderSearchContext";
import { OperationalOrderSearch } from "../catalog/_components/OperationalOrderSearch";
import { OrderQueueGrid } from "../catalog/_components/OrderQueueLayout";
import {
  useQueueRowsViewed,
  type QueueNoticeScope,
} from "../dashboard/_lib/useOperationalQueueNotices";
type Stage = "received" | "preparing" | "ready" | "delivery" | "returning" | "settlement" | "completed";
const deliveryStageLabels = {
  ready: "Pedidos prontos",
  delivery: "Pedidos em entrega",
  settlement: "Acerto",
  completed: "Pedidos concluídos",
};
type Scope = { credential: string; unit: string; mode: "atendimento" };
const requestScope = (scope: Scope): Scope => ({
  credential: scope.credential,
  unit: scope.unit,
  mode: scope.mode,
});
const JourneyPagination = createContext<((load: () => void) => () => void) | null>(null);

function JourneyPaginationFooter({ children }: { children: ReactNode }) {
  const [pages, setPages] = useState<(() => void)[]>([]);
  const [register] = useState(() => (load: () => void) => {
    setPages(current => [...current, load]);
    return () => setPages(current => current.filter(page => page !== load));
  });
  return <JourneyPagination.Provider value={register}>
    {children}
    {pages.length > 0 && <Button variant="outline" className="min-h-11 w-full"
      onClick={() => pages.forEach(load => load())}>Carregar mais</Button>}
  </JourneyPagination.Provider>;
}
function JourneyLoadMore({ load }: { load: () => void }) {
  const register = useContext(JourneyPagination);
  const latest = useRef(load);
  latest.current = load;
  useLayoutEffect(() => register?.(() => latest.current()), [register]);
  return register ? null : <Button variant="outline" className="min-h-11 w-full" onClick={load}>Carregar mais</Button>;
}

type InitialJourneyRow = FunctionReturnType<typeof api.catalog.tracking.orderedEarlyJourney>["page"][number];
type InitialJourneyProps = {
  scope: Scope & { unit: "matriz" };
  stage: "received" | "preparing";
  noticeScope?: QueueNoticeScope;
  search: string;
  orderBy: BasicOrderQueueOrder;
  renderCatalog: (row: Extract<InitialJourneyRow, { kind: "catalog" }>["card"]) => ReactNode;
};

export function OrderedInitialJourneyQueue(props: InitialJourneyProps) {
  const { selected, setSelected, detail } = useSearchDispatchSelection(props.scope);
  const onSelect: Parameters<typeof DispatchRows>[0]["onSelect"] = (row, source, position) =>
    setSelected(current => JSON.stringify(current?.row.order) === JSON.stringify(row.order)
      ? null : { row, source, position });
  return (
    <OrderQueueGrid>
      <DispatchRows rows={[]} scope={props.scope} source="search" selected={selected}
        detail={detail} onSelect={onSelect} journey={props.stage} inQueueGrid />
      <OrderedInitialPage {...props} selected={selected} detail={detail} onSelect={onSelect} />
    </OrderQueueGrid>
  );
}

function OrderedInitialPage({
  scope, stage, noticeScope, search, orderBy, renderCatalog, selected, detail, onSelect, cursor = null,
}: InitialJourneyProps & Pick<Parameters<typeof DispatchRows>[0], "selected" | "detail" | "onSelect"> & {
  cursor?: string | null;
}) {
  const [more, setMore] = useState<string | null>(null);
  const data = useQuery(api.catalog.tracking.orderedEarlyJourney, {
    ...scope, stage, search, orderBy,
    paginationOpts: { numItems: 20, cursor, ...(more ? { endCursor: more } : {}) },
  });
  useQueueRowsViewed(noticeScope ?? null, stage,
    data?.page.filter(row => row.kind === "pdv").map(row => row.card.noticeToken));
  if (!data) return <p role="status">Carregando pedidos...</p>;
  return (
    <>
      {cursor === null && !data.page.length && !selected && <p>Nenhum pedido nesta etapa.</p>}
      {data.page.map(row => row.kind === "catalog" ? (
        <Fragment key={row.id}>{renderCatalog(row.card)}</Fragment>
      ) : (
        <DispatchRows key={row.id} rows={[row.card]} scope={scope} source={row.id}
          selected={selected} detail={detail} onSelect={onSelect} journey={stage} inQueueGrid />
      ))}
      {more ? (
        <OrderedInitialPage key={more} {...{ scope, stage, noticeScope, search, orderBy, renderCatalog,
          selected, detail, onSelect }} cursor={more} />
      ) : !data.isDone && data.continueCursor ? (
        <Button variant="outline" className="min-h-11 w-full" onClick={() => setMore(data.continueCursor)}>
          Carregar mais
        </Button>
      ) : null}
    </>
  );
}
/** Continues the canonical catalogue page with PDV rows using the same search. */
export function PdvInitialJourneyQueue({
  scope: providedScope,
  stage,
  noticeScope,
  search,
  found,
}: {
  scope: Scope;
  stage: "received" | "preparing";
  noticeScope?: QueueNoticeScope;
  search: string;
  found: boolean;
}) {
  const scope = requestScope(providedScope);
  const { selected, setSelected, detail } = useSearchDispatchSelection(scope);
  const toggle: Parameters<typeof DispatchRows>[0]["onSelect"] = (
    row,
    source,
    position,
  ) =>
    setSelected((current) =>
      JSON.stringify(current?.row.order) === JSON.stringify(row.order)
        ? null
        : { row, source, position },
    );
  return (
    <>
      <DispatchRows
        rows={[]}
        scope={scope}
        source="search"
        selected={selected}
        detail={detail}
        onSelect={toggle}
        journey={stage}
      />
      <JourneyPage
        scope={scope}
        stage={stage}
        noticeScope={noticeScope}
        search={search}
        found={found}
        origin="pdv"
        selected={selected}
        detail={detail}
        onSelect={toggle}
      />
    </>
  );
}
export function ServiceJourneyQueue({
  scope: providedScope,
  stage,
  noticeScope,
  showCourierPeriods = true,
  returnPendingAfterLastDelivery = false,
  pendingReturns,
  pendingSettlements,
  orderBy,
}: {
  scope: Scope;
  stage: keyof typeof deliveryStageLabels;
  noticeScope: QueueNoticeScope;
  showCourierPeriods?: boolean;
  returnPendingAfterLastDelivery?: boolean;
  pendingReturns?: number;
  pendingSettlements?: number;
  orderBy?: OrderQueueOrder;
}) {
  const scope = requestScope(providedScope);
  const [search, setSearch] = useState("");
  const { selected, setSelected, detail } = useSearchDispatchSelection(scope);
  const movedOutOfSelection =
    (stage === "delivery" && detail?.dispatch?.state === "delivered") ||
    (stage === "settlement" && selected?.source.startsWith("journey:returning:") &&
      Boolean(detail?.dispatch?.storeReturn));
  const queueSelection = movedOutOfSelection ? null : selected;
  const showCompletion = stage === "delivery" && returnPendingAfterLastDelivery;
  const settlementComplete = useSettlementQueueCompletion(
    stage === "settlement" && !search ? pendingSettlements : undefined,
    pendingReturns,
  );
  const QueueBody = stage === "settlement" ? JourneyPaginationFooter : Fragment;
  const toggle: Parameters<typeof DispatchRows>[0]["onSelect"] = (
    row,
    source,
    position,
  ) =>
    setSelected((current) =>
      JSON.stringify(current?.row.order) === JSON.stringify(row.order)
        ? null
        : { row, source, position },
    );
  return (
    <section
      className="mx-auto w-full max-w-2xl space-y-3 py-3"
      aria-label={deliveryStageLabels[stage]}
    >
      {stage === "ready" && showCourierPeriods && (
        <CourierPeriodsControl scope={scope} />
      )}
      <OperationalOrderSearch
        value={search}
        onChange={(value) => {
          setSearch(value);
          setSelected(null);
        }}
      />
      {showCompletion ? (
        <DeliveryQueueCompletion />
      ) : settlementComplete ? (
        <DeliveryQueueCompletion settled />
      ) : (
        <QueueBody>
          {stage === "settlement" && (
            <JourneyPage
              key={`returning:${search}`}
              scope={scope}
              stage="returning"
              search={search}
              noticeScope={noticeScope}
              selected={queueSelection}
              detail={detail}
              onSelect={toggle}
              suppressEmpty
            />
          )}
          <JourneyPage
            key={`${stage}:${search}:${orderBy ?? ""}`}
            scope={scope}
            stage={stage}
            orderBy={orderBy}
            search={search}
            noticeScope={noticeScope}
            selected={queueSelection}
            detail={detail}
            onSelect={toggle}
            suppressEmpty={stage === "settlement" && (pendingReturns ?? 0) > 0}
          />
          <DispatchRows
            rows={[]}
            scope={scope}
            source="search"
            selected={queueSelection}
            detail={detail}
            onSelect={toggle}
            journey={stage}
          />
        </QueueBody>
      )}
    </section>
  );
}
/** Archived native delivery orders keep the existing history environment/actions. */
export function SearchJourneySelection({
  scope: providedScope,
}: {
  scope: Scope;
}) {
  const scope = requestScope(providedScope);
  const visit = useOrderSearchVisit();
  const { selected, setSelected, detail } = useSearchDispatchSelection(scope);
  if (!visit) return null;
  return (
    <DispatchRows
      rows={[]}
      scope={scope}
      source="search"
      selected={selected}
      detail={detail}
      onSelect={() => setSelected(null)}
      readOnly
    />
  );
}
function JourneyPage({
  scope,
  stage,
  search,
  noticeScope,
  selected,
  detail,
  onSelect,
  origin = "catalog",
  cursor = null,
  found = false,
  suppressEmpty = false,
  orderBy,
}: {
  scope: Scope;
  stage: Stage;
  search: string;
  noticeScope?: QueueNoticeScope;
  selected: DispatchSelection | null;
  detail?: Parameters<typeof DispatchRows>[0]["detail"];
  onSelect: Parameters<typeof DispatchRows>[0]["onSelect"];
  origin?: "catalog" | "pdv";
  cursor?: string | null;
  found?: boolean;
  suppressEmpty?: boolean;
  orderBy?: OrderQueueOrder;
}) {
  const [more, setMore] = useState<string | null>(null);
  const paginationOpts = { numItems: 20, cursor };
  const returning = stage === "returning";
  const journeyPage = useQuery(
    api.operations.dispatch.journey,
    returning || orderBy ? "skip" : { ...scope, stage, origin, search, paginationOpts },
  );
  const orderedPage = useQuery(
    api.operations.dispatch.orderedJourney,
    orderBy && !returning ? { ...scope, stage, search, orderBy,
      paginationOpts: { ...paginationOpts, ...(more ? { endCursor: more } : {}) } } : "skip",
  );
  const returnPage = useQuery(
    api.operations.dispatch.list,
    returning ? { ...scope, state: "delivered", search, paginationOpts } : "skip",
  );
  const data = returning ? returnPage : orderBy ? orderedPage : journeyPage;
  useQueueRowsViewed(
    noticeScope ?? null,
    stage,
    data?.page.map((r) => r.noticeToken),
  );
  if (!data) return <p role="status">Carregando pedidos...</p>;
  const continuation = !data.isDone && data.continueCursor !== cursor
    ? data.continueCursor || null
    : null;
  const nextCursor = more ?? (stage === "delivery" && data.page.length === 0 ? continuation : null);
  const source = `journey:${stage}:${origin}:${cursor ?? "first"}`;
  return (
    <>
      <DispatchRows
        rows={data.page}
        scope={scope}
        selected={selected}
        detail={detail}
        source={source}
        onSelect={onSelect}
        journey={stage}
      />
      {nextCursor !== null ? (
        <JourneyPage
          key={nextCursor}
          scope={scope}
          stage={stage}
          search={search}
          noticeScope={noticeScope}
          selected={selected}
          detail={detail}
          onSelect={onSelect}
          origin={origin}
          orderBy={orderBy}
          cursor={nextCursor}
          found={found || data.page.length > 0}
          suppressEmpty={suppressEmpty}
        />
      ) : continuation !== null ? (
        <JourneyLoadMore load={() => setMore(continuation)} />
      ) : origin === "catalog" && !returning && !orderBy ? (
        <JourneyPage
          scope={scope}
          stage={stage}
          search={search}
          noticeScope={noticeScope}
          selected={selected}
          detail={detail}
          onSelect={onSelect}
          origin="pdv"
          found={found || data.page.length > 0}
          suppressEmpty={suppressEmpty}
        />
      ) : !suppressEmpty && !found && !data.page.length && !selected ? (
        <p>Nenhum pedido nesta etapa.</p>
      ) : null}
    </>
  );
}
