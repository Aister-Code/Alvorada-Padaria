import { formatItemCount } from "@/pages/catalog/_components/catalogQuantityPresentation";
import { OrderHistoryPrelude } from "./OrderHistoryPrelude";
import { OrderQueueGrid } from "../catalog/_components/OrderQueueLayout";
import { OrderQueueViewControl } from "../catalog/_components/OrderQueueLayout";
import { OrderFulfillmentControl } from "./OrderFulfillmentControl";
import { OrderPaymentDetails } from "./OrderPaymentDetails";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePaymentCashVisit } from "./paymentCashVisit";
import { useOrderSearchVisit } from "./OrderSearchContext";
import { useQuery } from "convex/react";
import { makeFunctionReference, type ApiFromModules, type FunctionArgs, type FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { DeliveryFilters } from "@/convex/operations/deliveryFilterContracts";
import { dispatchKey } from "@/convex/operations/dispatchContracts";
import { deliveryPreference } from "@/convex/operations/orderDeliveryModel";
import { Button } from "@/components/ui/button";
import { PaymentControl, type FinanceScope } from "./PaymentControl";
import { SettlementOutings } from "./SettlementOutings";
import { DeliveryFinanceAction } from "./DeliveryFinanceAction";
import { DeliveryActionButton } from "./DeliveryActionButton";
import { CourierHomeCard, CourierHomeMoney, courierHomePaymentMethods } from "./CourierHomeCard";
import {
  CourierOrderDestination,
  CourierProgressSummary,
  DispatchControl,
  DispatchOrderHistory,
  selectedPaymentLabel,
} from "./DispatchPanel";
import { formatPaymentCents } from "@/convex/operations/financeContracts";
import { DeliveryLocationControl } from "./DeliveryLocationControl";
import { OrderFinancialHistory as FinancialEvents } from "./OrderFinancialHistory";
import { ChronologicalHistory } from "./OperationalHistory";

import {
  OrderSummaryCard,
  OperationalOrderHeading,
} from "../catalog/_components/OrderSummaryCard";
import { OrderCardStatus } from "../catalog/_components/ServiceCommunication";
import { OrderDeliveryPayment } from "../catalog/_components/OrderDeliveryPayment";
import {
  isOrderPaymentComplete,
  OrderFinancialBreakdown,
} from "../catalog/_components/OrderFinancialBreakdown";
import { DeliveryPixStatus } from "./DeliveryPixCharge";
import { OperationalOrderSearch } from "../catalog/_components/OperationalOrderSearch";
import { OperationalOrderContact } from "../catalog/_components/OperationalOrderContact";
import { ProductionPrintControl } from "./ProductionPrintControl";
import { ProductionPrintHistory } from "./ProductionPrintHistory";
import {
  ChangesOrderItemsSection,
  KnownOrderItemsSection,
} from "../catalog/_components/OrderItemsPreview";
import { OperationalStageConversations } from "../catalog/_components/OperationalStageConversations";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import { OperationalPageHeader } from "../dashboard/_components/OperationalPageHeader";
import { OperationalQueueBadge } from "../dashboard/_components/OperationalQueueBadge";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { TrackingBoundary } from "../catalog/_components/OrderTracking";
import { OrderChanges, OrderChangeHistory } from "./OrderChanges";
import { OrderActionsMenu } from "./OrderActionsMenu";
import { OrderSectionActions } from "./OrderSectionActions";
import {
  refundPaymentFacts,
  refundIsComplete,
  refundPresentedAmount,
} from "./refundReferences";
import {
  useQueueRowsViewed,
  type QueueNoticeScope,
  type QueueNoticeToken,
} from "../dashboard/_lib/useOperationalQueueNotices";

export type FinanceView =
  | "receivable"
  | "check"
  | "settlement"
  | "finalized"
  | "comandas"
  | "completion";
const titles: Record<FinanceView, string> = {
  receivable: "A receber",
  check: "Conferência",
  settlement: "Prestar contas",
  finalized: "Finalizados",
  comandas: "Comandas",
  completion: "Pendências",
};
type FinanceRow = FunctionReturnType<
  typeof api.operations.finance.queue
>["page"][number];
type FinanceSelection = {
  part?: "items" | "payment";
  row: FinanceRow;
  cursor: string | null;
  position: number;
};
export function FinanceQueue({
  scope,
  view,
  filters,
  parentQueueScope,
  outerQueueScope,
  refundsOnly = false,
  onBusyChange,
  cashPage = false,
  courierHome = false,
}: {
  scope: FinanceScope;
  view: FinanceView;
  filters?: DeliveryFilters;
  parentQueueScope?: QueueNoticeScope;
  outerQueueScope?: QueueNoticeScope;
  refundsOnly?: boolean;
  cashPage?: boolean;
  courierHome?: boolean;
  onBusyChange?: (busy: boolean) => void;
}) {
  return (
    <QueueContents
      key={`${scope.credential}:${scope.unit}:${scope.mode}:${view}:${JSON.stringify(filters)}`}
      scope={scope}
      view={view}
      filters={filters}
      parentQueueScope={parentQueueScope}
      outerQueueScope={outerQueueScope}
      refundsOnly={refundsOnly}
      onBusyChange={onBusyChange}
      cashPage={cashPage}
      courierHome={courierHome}
    />
  );
}
function QueueContents({
  scope,
  view,
  filters,
  parentQueueScope,
  outerQueueScope,
  refundsOnly,
  onBusyChange,
  cashPage,
  courierHome,
}: {
  scope: FinanceScope;
  view: FinanceView;
  filters?: DeliveryFilters;
  parentQueueScope?: QueueNoticeScope;
  outerQueueScope?: QueueNoticeScope;
  refundsOnly: boolean;
  cashPage: boolean;
  courierHome: boolean;
  onBusyChange?: (busy: boolean) => void;
}) {
  const [selected, setSelected] = useState<FinanceSelection | null>(null);
  const searchVisit = useOrderSearchVisit();
  const paymentVisit = usePaymentCashVisit();
  const cashVisit =
    paymentVisit?.unit === scope.unit && paymentVisit.view === view
      ? paymentVisit
      : null;
  const visit = cashVisit?.unit === scope.unit ? cashVisit : searchVisit;
  const consumed = useRef(false);
  const initial = useQuery(
    api.operations.finance.detail,
    visit && !consumed.current ? { ...scope, order: visit.order } : "skip",
  );
  useEffect(() => {
    if (initial && !consumed.current) {
      consumed.current = true;
      setSelected({
        row: initial,
        cursor: null,
        position: 0,
        ...(cashVisit ? { part: "payment" as const } : {}),
      });
    }
  }, [initial, cashVisit]);
  const [search, setSearch] = useState("");
  const outingView = scope.mode === "caixa" && view === "settlement" && !refundsOnly;
  const [paymentBusy, setPaymentBusy] = useState(false);
  const reportPaymentBusy = (next: boolean) => {
    setPaymentBusy(next);
    onBusyChange?.(next);
  };
  const toggle = (
    row: FinanceRow,
    cursor: string | null,
    position: number,
    part: "items" | "payment" = "items",
  ) =>
    setSelected((current) =>
      JSON.stringify(current?.row.order) === JSON.stringify(row.order) &&
      (current?.part ?? "items") === part
        ? null
        : { row, cursor, position, part },
    );
  return (
    <TrackingBoundary
      key={`${scope.credential}:${scope.mode}:${view}`}
      audience="operator"
    >
      <section
        inert={(refundsOnly && paymentBusy) || undefined}
        className={`mx-auto w-full space-y-3 p-3 ${outingView ? "max-w-5xl" : "max-w-2xl"}`}
      >
        {!parentQueueScope && !cashPage && (
          <OperationalPageHeader
            level="h2"
            title={refundsOnly ? "Devoluções" : titles[view]}
            viewControl={!refundsOnly ? <OrderQueueViewControl /> : undefined}
            titleControl={
              <OperationalQueueBadge
                label={refundsOnly ? "Devoluções" : titles[view]}
              />
            }
            unit={scope.unit}
            actions={
              !refundsOnly && (
                <OperationalStageConversations
                  credential={scope.credential}
                  unit={scope.unit}
                  selection={{
                    kind: "finance",
                    view,
                    mode: scope.mode,
                    ...(filters ? { filters } : {}),
                  }}
                  label={titles[view]}
                />
              )
            }
          />
        )}
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <div className="min-w-[12rem] flex-1">
            <OperationalOrderSearch
              value={search}
              onChange={(value) => {
                setSearch(value);
                setSelected(null);
              }}
            />
          </div>
          {cashPage && (
            <div className="flex flex-wrap items-center gap-1">
              <OperationalStageConversations
                credential={scope.credential}
                unit={scope.unit}
                selection={{ kind: "finance", view, mode: scope.mode, ...(filters ? { filters } : {}) }}
                label={titles[view]}
              />
            </div>
          )}
        </div>
        {outingView ? (
          <SettlementOutings key={search} scope={{ credential: scope.credential, unit: scope.unit }}
            search={search} filters={filters} parentQueueScope={parentQueueScope}
            outerQueueScope={outerQueueScope} initial={selected?.row}
            clearInitial={() => setSelected(null)} onBusyChange={reportPaymentBusy} />
        ) : <Page
          key={search}
          search={search}
          scope={scope}
          view={view}
          selected={selected}
          onSelect={toggle}
          filters={filters}
          parentQueueScope={parentQueueScope}
          outerQueueScope={outerQueueScope}
          refundsOnly={refundsOnly}
          onBusyChange={reportPaymentBusy}
          clientQueue={cashPage && (view === "receivable" || view === "comandas")}
          courierHome={courierHome}
        />}
      </section>
    </TrackingBoundary>
  );
}
export function FinancialDetail({
  scope,
  order,
  view,
  parentQueueScope,
  outerQueueScope,
  onBusyChange,
  showPayment = true,
}: {
  scope: FinanceScope;
  order: BasketOrder;
  view: FinanceView;
  parentQueueScope?: QueueNoticeScope;
  outerQueueScope?: QueueNoticeScope;
  onBusyChange?: (busy: boolean) => void;
  showPayment?: boolean;
}) {
  const detail = useQuery(api.operations.finance.detail, { ...scope, order });
  return (
    <>
      <OrderHistoryPrelude data={detail?.historyPrelude} through="dispatch" />
      {showPayment && (
        <PaymentControl
          scope={scope}
          order={order}
          timelinePresentation="compact"
          showHistory={false}
          showProgress={false}
          onBusyChange={onBusyChange}
        />
      )}
      <OrderChanges scope={scope} order={order} hideEditAction />

      {detail && (
        <ViewedFinancialDetail
          view={view}
          token={detail.noticeToken}
          parentQueueScope={parentQueueScope}
          outerQueueScope={outerQueueScope}
        />
      )}
    </>
  );
}
export function FinancialHistory({
  scope,
  order,
}: {
  scope: FinanceScope;
  order: BasketOrder;
}) {
  return (
    <ChronologicalHistory>
      <FinancialEvents scope={scope} order={order} />
      <ProductionPrintHistory
        credential={scope.credential}
        unit={scope.unit}
        order={order}
      />
      {scope.unit === "matriz" && (
        <OrderChangeHistory scope={scope} order={order} />
      )}
    </ChronologicalHistory>
  );
}
function ViewedFinancialDetail({
  view,
  token,
  parentQueueScope,
  outerQueueScope,
}: {
  view: FinanceView;
  token?: QueueNoticeToken;
  parentQueueScope?: QueueNoticeScope;
  outerQueueScope?: QueueNoticeScope;
}) {
  useQueueRowsViewed(
    parentQueueScope ?? null,
    view,
    [token],
    view !== "finalized",
  );
  useQueueRowsViewed(
    outerQueueScope ?? null,
    "delivery",
    [token],
    view !== "finalized",
  );
  return null;
}

type CourierSettlementRef = ApiFromModules<{
  finance: typeof import("@/convex/operations/finance");
}>["finance"]["courierSettlementSummary"];
const courierSettlementSummary = makeFunctionReference<"query",
  FunctionArgs<CourierSettlementRef>, FunctionReturnType<CourierSettlementRef>
>("operations/finance:courierSettlementSummary");

type CourierHomeSettlementRef = ApiFromModules<{
  finance: typeof import("@/convex/operations/finance");
}>["finance"]["courierHomeSettlement"];
const courierHomeSettlement = makeFunctionReference<"query",
  FunctionArgs<CourierHomeSettlementRef>, FunctionReturnType<CourierHomeSettlementRef>
>("operations/finance:courierHomeSettlement");

export function CourierHomeOutingCard({ scope, order, expanded, onToggle, returnControl, viewedDetail }: {
  scope: FinanceScope & { mode: "delivery" };
  order: BasketOrder;
  expanded: boolean;
  onToggle: () => void;
  returnControl?: ReactNode;
  viewedDetail?: ReactNode;
}) {
  const outing = useQuery(courierHomeSettlement, { credential: scope.credential, unit: scope.unit, order });
  if (outing === undefined) return <p role="status">Carregando...</p>;
  if (!outing?.orders.length) return null;
  const { orders } = outing;
  const cash = orders.reduce((sum, item) => sum + item.cashCents, 0);
  const fund = orders.reduce((sum, item) => sum + item.fundCents, 0);
  const pending = orders.filter((item) => item.needsAction);
  const issue = pending.find((item) => item.issue);
  const presented = pending.length > 0 && pending.every((item) => item.presented);
  const status = !outing.returned ? "Aguardando volta à loja"
    : presented ? "Aguardando conferência do Caixa" : "Retorno registrado";
  return (
    <CourierHomeCard stage="settlement" protocol={`Saída ${orders[0].number}`} title="Acerto da saída"
      time={outing.courier} expanded={expanded} onToggle={onToggle}
      history={<DispatchOrderHistory scope={scope} order={order} />}
      details={<>
        <h4>Pedidos da saída</h4>
        <ul>{orders.map((item) => (
          <li key={dispatchKey(item.order)}>
            <strong>{item.number} · {item.customer}</strong>
            <p className="courier-home-support">
              {[
                ...item.payments.map((part) => `${formatPaymentCents(part.amountCents)} ${courierHomePaymentMethods[part.method].toLocaleLowerCase("pt-BR")}`),
                ...(item.balanceCents > 0 ? [`${formatPaymentCents(item.balanceCents)} pendentes`] : []),
              ].join(" · ")}
            </p>
          </li>
        ))}</ul>
        {viewedDetail}
      </>}
    >
      <div className="courier-home-state">
        <strong>{status}</strong>
        <span>{orders.length} {orders.length === 1 ? "pedido" : "pedidos"}</span>
      </div>
      <CourierHomeMoney label="Resumo do acerto da saída" lines={[
        { label: "Vendas em dinheiro", value: cash - fund },
        { label: "Fundo de troco da saída", value: fund },
        { label: "Dinheiro esperado na volta", value: cash, primary: true },
        { label: "Maquineta", value: outing.equipmentNames.join(" · ") || "Dispensada" },
      ]} />
      {issue && <p className="courier-home-blocker" role="status">
        {issue.balanceCents > 0 && `${formatPaymentCents(issue.balanceCents)} não recebidos · `}
        Aguardando revisão do Caixa.
      </p>}
      {!outing.returned ? returnControl : (
        <>
          <DeliveryFinanceAction scope={scope} order={order} settlementEquipment={[]} courierHome equipmentOnly />
          {!presented && pending.length > 1 && <h4 className="font-semibold">Acerto por pedido</h4>}
          {!presented && pending.map((item) => (
            <div key={dispatchKey(item.order)} className="grid gap-1">
              {pending.length > 1 && <p className="courier-home-support">Pedido {item.number}</p>}
              <DeliveryFinanceAction scope={scope} order={item.order} settlementEquipment={[]} courierHome
                blockPresentation={Boolean(issue)} showEquipment={false} />
            </div>
          ))}
        </>
      )}
    </CourierHomeCard>
  );
}

function CourierSettlementCard({
  scope,
  row,
  expanded,
  toggle,
  linkedOrderAction,
  viewedDetail,
}: {
  scope: FinanceScope & { mode: "delivery" };
  row: FinanceRow;
  expanded: boolean;
  toggle: () => void;
  linkedOrderAction: (key: string) => (() => void) | undefined;
  viewedDetail?: ReactNode;
}) {
  const { order, cardSummary: facts } = row;
  const dispatchDetail = useQuery(api.operations.dispatch.detail,
    expanded ? { ...scope, order } : "skip");
  const outing = useQuery(courierSettlementSummary, expanded ? {
    credential: scope.credential, unit: scope.unit, order,
  } : "skip");
  const paymentMethod = selectedPaymentLabel(deliveryPreference({
    method: row.preference ?? "",
    portions: row.paymentPlan,
    cashChange: null,
    cashTenderCents: null,
  }));
  return (
    <OrderSummaryCard
      operational
      compact
      counterSheet
      paymentByTotal
      deliveryFocus
      deferDeliveryItems
      hideDuplicatePaidBadge
      orderIdentity={order.kind === "catalog"
        ? `catalog:${order.requestId}` : `presencial:${order.pedidoId}`}
      title={`Pedido ${row.number}`}
      protocol={row.number}
      totalCents={row.totalCents}
      itemCount={facts?.itemCount}
      facts={facts}
      revealDetails={expanded}
      onDetailsOpenChange={(open) => { if (open !== expanded) toggle(); }}
      attention={row.record?.issue || row.dispatchIssue || row.record?.checked?.differenceCents ? (
        <OrderCardStatus tone="danger">
          {row.record?.issue || row.dispatchIssue || "Diferença no acerto"}
        </OrderCardStatus>
      ) : undefined}
      headingLeading={<OperationalQueueBadge stage="settlement" label="Acerto pendente" />}
      heading={
        <OperationalOrderHeading
          keepProtocolDetail
          name={<CourierOrderDestination address={facts?.deliveryAddress}
            customer={row.customer} compactSummary />}
          timestamp={facts?.submittedAt}
        />
      }
      settlement={{
        paymentMethod,
        footerContent: (
          <div className="space-y-3">
            {outing && (
              <section aria-label="Resumo da saída" className="space-y-1 border-t border-border pt-2">
                <h3 className="font-semibold">Pedidos desta saída</h3>
                {outing.departedAt !== null && (
                  <p>Saída às {new Date(outing.departedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</p>
                )}
                <p><strong>Dinheiro a prestar contas</strong> · {formatPaymentCents(outing.cashToCheck)}</p>
                <ul className="space-y-1">
                  {outing.orders.map((item) => {
                    const openOrder = linkedOrderAction(item.key);
                    const label = `Pedido ${item.number} · ${item.customer}`;
                    return <li key={item.key}>{openOrder ? (
                      <Button type="button" variant="ghost" className="min-h-11 whitespace-normal text-left"
                        onClick={openOrder}>{label}</Button>
                    ) : label}</li>;
                  })}
                </ul>
              </section>
            )}
            <DeliveryFinanceAction scope={scope} order={order}
              settlementEquipment={[]} linkedOrderAction={linkedOrderAction} />
            {dispatchDetail && <CourierProgressSummary data={dispatchDetail} />}
          </div>
        ),
      }}
      orderItems={(
        <>
          {scope.unit === "matriz" ? (
            <ChangesOrderItemsSection scope={scope} order={order}
              count={facts?.itemCount} />
          ) : (
            <KnownOrderItemsSection items={dispatchDetail?.items ?? []}
              count={facts?.itemCount} />
          )}
          {viewedDetail}
        </>
      )}
      accountHistory={<DispatchOrderHistory scope={scope} order={order} />}
      actions={
        <OrderActionsMenu
          scope={scope}
          order={order}
          hideEditAction
          deliverySettlement={Boolean(row.storeReturn)}
          deliveryDetails={{
            info: <DeliveryLocationControl scope={scope} order={order} placement="menu" />,
            payment: (
              <>
                <OrderFinancialBreakdown charges={facts?.charges}
                  paymentComplete={isOrderPaymentComplete(facts?.payment, facts?.deliveryPayment)} />
                {facts?.deliveryPayment && <OrderDeliveryPayment payment={facts.deliveryPayment} />}
              </>
            ),
          }}
        />
      }
    />
  );
}

function Page({
  scope,
  view,
  selected,
  onSelect,
  cursor = null,
  filters,
  parentQueueScope,
  outerQueueScope,
  search,
  refundsOnly,
  onBusyChange,
  clientQueue = false,
  courierHome = false,
  previousOutings = [],
}: {
  scope: FinanceScope;
  view: FinanceView;
  selected: FinanceSelection | null;
  onSelect: (
    row: FinanceRow,
    cursor: string | null,
    position: number,
    part?: "items" | "payment",
  ) => void;
  cursor?: string | null;
  search: string;
  filters?: DeliveryFilters;
  parentQueueScope?: QueueNoticeScope;
  outerQueueScope?: QueueNoticeScope;
  refundsOnly: boolean;
  clientQueue?: boolean;
  onBusyChange?: (busy: boolean) => void;
  courierHome?: boolean;
  previousOutings?: string[];
}) {
  const cashVisit = usePaymentCashVisit();
  const liveSelected = useQuery(
    api.operations.finance.detail,
    selected?.cursor === cursor
      ? { ...scope, order: selected.row.order }
      : "skip",
  );
  const result = useQuery(api.operations.finance.queue, {
    ...scope,
    ...(search.trim() ? { search } : {}),
    view,
    ...(refundsOnly ? { refundsOnly: true } : {}),
    ...(filters === undefined ? {} : { filters }),
    paginationOpts: { numItems: 20, cursor },
  });
  const [more, setMore] = useState<string | null>(null);
  useQueueRowsViewed(
    parentQueueScope ?? null,
    view,
    result?.page.map((row) => row.noticeToken),
  );
  useQueueRowsViewed(
    outerQueueScope ?? null,
    "delivery",
    result?.page.map((row) => row.noticeToken),
    view !== "finalized",
  );
  if (!result) return <p role="status">Carregando...</p>;
  const selectedKey = selected ? JSON.stringify(selected.row.order) : null;
  const currentSelected =
    liveSelected && JSON.stringify(liveSelected.order) === selectedKey
      ? liveSelected
      : selected?.row;
  const rows = result.page
    .map((row) =>
      JSON.stringify(row.order) === selectedKey && currentSelected
        ? currentSelected
        : row,
    )
    .filter(
      (row) =>
        selected?.cursor === cursor ||
        JSON.stringify(row.order) !== selectedKey,
    );
  if (
    selected?.cursor === cursor &&
    !rows.some((row) => JSON.stringify(row.order) === selectedKey)
  )
    rows.splice(
      Math.min(selected.position, rows.length),
      0,
      currentSelected ?? selected.row,
    );
  const groupedCourier = courierHome && view === "settlement" && scope.mode === "delivery";
  const shownOutings = new Set(previousOutings);
  return (
    <OrderQueueGrid disabled={refundsOnly}>
      {cursor === null && result.isDone && rows.length === 0 && (
        <p className={catalogReadingTextClassName}>
          Nenhum pedido nesta etapa.
        </p>
      )}
      {rows.map((row, position) => {
        const key = JSON.stringify(row.order);
        const expanded = selected?.cursor === cursor && selectedKey === key;
        const paymentSelected = selected?.part === "payment" && expanded;
        if (view === "settlement" && scope.mode === "delivery" &&
            !refundsOnly && !clientQueue && row.delivery && !row.cancelled &&
            row.dispatchState === "delivered") {
          if (groupedCourier) {
            if (row.outingKey && shownOutings.has(row.outingKey)) return null;
            if (row.outingKey) shownOutings.add(row.outingKey);
            return <CourierHomeOutingCard key={row.outingKey ?? key} scope={{ ...scope, mode: "delivery" }}
              order={row.order} expanded={expanded} onToggle={() => onSelect(row, cursor, position)}
              viewedDetail={expanded && liveSelected && JSON.stringify(liveSelected.order) === key && (
                <ViewedFinancialDetail view={view} token={liveSelected.noticeToken}
                  parentQueueScope={parentQueueScope} outerQueueScope={outerQueueScope} />
              )} />;
          }
          return (
            <CourierSettlementCard
              key={key}
              scope={{ ...scope, mode: "delivery" }}
              row={row}
              expanded={expanded}
              toggle={() => onSelect(row, cursor, position, selected?.part)}
              linkedOrderAction={(linkedKey) => {
                const index = rows.findIndex((candidate) => dispatchKey(candidate.order) === linkedKey);
                return index < 0 || index === position
                  ? undefined : () => onSelect(rows[index], cursor, index);
              }}
              viewedDetail={expanded && liveSelected && JSON.stringify(liveSelected.order) === key && (
                <ViewedFinancialDetail view={view} token={liveSelected.noticeToken}
                  parentQueueScope={parentQueueScope} outerQueueScope={outerQueueScope} />
              )}
            />
          );
        }
        return (
        <OrderSummaryCard
          compact={!refundsOnly}
          cashClient={clientQueue}
          paymentByTotal={clientQueue}
          readingPriority="payment"
          revealDetails={
            selected?.cursor === cursor &&
            selectedKey === JSON.stringify(row.order)
          }
          onDetailsOpenChange={(open) => {
            if (
              !open &&
              selected?.cursor === cursor &&
              selectedKey === JSON.stringify(row.order)
            )
              onSelect(row, cursor, position, selected?.part);
          }}
          attention={
            row.record?.issue ||
            row.dispatchIssue ||
            row.record?.checked?.differenceCents ? (
              <OrderCardStatus tone="danger">
                {row.record?.issue ||
                  row.dispatchIssue ||
                  "Diferença no acerto"}
              </OrderCardStatus>
            ) : undefined
          }
          key={JSON.stringify(row.order)}
          title={`Pedido ${row.number}`}
          paymentControl={
            !refundsOnly
              ? (report) => (
                  <OrderPaymentDetails
                    scope={scope}
                    order={row.order}
                    clientCollection={clientQueue}
                    showReceive={!clientQueue || paymentSelected}
                    onBusyChange={(busy) => {
                      report(busy);
                      onBusyChange?.(busy);
                    }}
                  />
                )
              : undefined
          }
          paymentOpen={
            !refundsOnly
              ? paymentSelected
              : undefined
          }
          onPaymentOpenChange={
            !refundsOnly
              ? () => onSelect(row, cursor, position, "payment")
              : undefined
          }
          protocol={row.number}
          footerLabel={
            !clientQueue && (refundsOnly ||
            !row.delivery ||
            row.cancelled ||
            scope.mode === "caixa")
              ? (row.assignedName ?? undefined)
              : undefined
          }
          footerAction={
            clientQueue ? (
              row.balanceCents > 0 && !row.cancelled && !paymentSelected ? (
                <DeliveryActionButton
                  tone="payment"
                  disabled={Boolean(row.dispatchIssue || row.record?.issue)}
                  onClick={() => onSelect(row, cursor, position, "payment")}
                >
                  Receber pagamento
                </DeliveryActionButton>
              ) : undefined
            ) : !refundsOnly && row.delivery && !row.cancelled ? (
              scope.mode === "caixa" ? (
                <DeliveryFinanceAction scope={scope} order={row.order} />
              ) : (
                <DispatchControl
                  credential={scope.credential}
                  unit={scope.unit}
                  order={row.order}
                  receiptOnly
                  showChanges={false}
                  showProgress={false}
                  showHistory={false}
                  showPayment={false}
                />
              )
            ) : undefined
          }
          footerActionFullWidth={clientQueue || (!refundsOnly && row.delivery)}
          heading={
            <OperationalOrderHeading
              name={row.customer}
              timestamp={row.cardSummary?.submittedAt}
            />
          }
          tools={
            <>
              <OperationalOrderContact
                credential={scope.credential}
                unit={scope.unit}
                order={row.order}
                protocol={row.number}
              />
            </>
          }

          secondaryTools={
            !row.cancelled &&
            row.cardSummary?.itemCount !== 0 && (
              <ProductionPrintControl
                attendance
                credential={scope.credential}
                unit={scope.unit}
                order={row.order}
                presentation="menu"
              />
            )
          }
          totalCents={
            refundsOnly
              ? refundPresentedAmount(
                  row.record,
                  row.refundStatus,
                  row.totalCents,
                )
              : row.totalCents
          }
          orderItems={
            scope.unit === "matriz" ? (
              <ChangesOrderItemsSection
                scope={scope}
                order={row.order}
                actions={
                  <OrderSectionActions scope={scope} order={row.order} />
                }
                count={row.cardSummary?.itemCount}
                open={
                  selected?.part !== "payment" &&
                  selected?.cursor === cursor &&
                  selectedKey === JSON.stringify(row.order)
                }
                onOpenChange={() => onSelect(row, cursor, position)}
              >
                <FinancialDetail
                  scope={scope}
                  order={row.order}
                  view={view}
                  showPayment={refundsOnly}
                  parentQueueScope={parentQueueScope}
                  outerQueueScope={outerQueueScope}
                  onBusyChange={onBusyChange}
                />
              </ChangesOrderItemsSection>
            ) : (
              <InlineOrderSection
                title="Pedido"
                summary={
                  row.cardSummary?.itemCount === undefined
                    ? undefined
                    : formatItemCount(row.cardSummary.itemCount)
                }
                open={
                  selected?.part !== "payment" &&
                  selected?.cursor === cursor &&
                  selectedKey === JSON.stringify(row.order)
                }
                onOpenChange={() => onSelect(row, cursor, position)}
              >
                <FinancialDetail
                  scope={scope}
                  order={row.order}
                  view={view}
                  showPayment={refundsOnly}
                  parentQueueScope={parentQueueScope}
                  outerQueueScope={outerQueueScope}
                  onBusyChange={onBusyChange}
                />
              </InlineOrderSection>
            )
          }

          actions={
            <OrderActionsMenu scope={scope} order={row.order} hideEditAction />
          }

          sections={
            <>
              {!refundsOnly && (
                <InlineOrderSection
                  title="Entrega"
                  expandable={false}
                  actions={
                    <OrderFulfillmentControl scope={scope} order={row.order} />
                  }
                >
                  {null}
                </InlineOrderSection>
              )}
              <InlineOrderSection
                title="Histórico do pedido"
                defaultOpen={
                  cashVisit?.unit === scope.unit &&
                  cashVisit.view === view &&
                  JSON.stringify(cashVisit.order) === JSON.stringify(row.order)
                }
              >
                <FinancialHistory scope={scope} order={row.order} />
              </InlineOrderSection>
            </>
          }
          facts={
            refundsOnly
              ? refundPaymentFacts(row.cardSummary, row.record)
              : row.cardSummary
          }
          operational
        >
          <span className="w-full space-y-1">
            {row.deliveryPix && <DeliveryPixStatus state={row.deliveryPix.state} />}
            {refundsOnly &&
              (row.refundStatus || refundIsComplete(row.record)) && (
                <OrderCardStatus tone={row.refundStatus ? "warning" : "success"}>
                  {!row.refundStatus
                    ? "Devolução conferida"
                    : row.refundStatus.stage === "refund"
                      ? "Devolução pendente"
                      : "A conferir"}
                </OrderCardStatus>
              )}
            {row.comanda && (
              <span className="block font-semibold text-[#596442] dark:text-[#d6dfbd]">
                {tableLabel(row.comanda.tableKey)} · Comanda
              </span>
            )}
          </span>
        </OrderSummaryCard>
        );
      })}
      {more !== null ? (
        <Page
          scope={scope}
          search={search}
          view={view}
          selected={selected}
          onSelect={onSelect}
          cursor={more}
          filters={filters}
          parentQueueScope={parentQueueScope}
          outerQueueScope={outerQueueScope}
          refundsOnly={refundsOnly}
          onBusyChange={onBusyChange}
          clientQueue={clientQueue}
          courierHome={courierHome}
          previousOutings={[...shownOutings]}
        />
      ) : !result.isDone ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full"
          onClick={() => setMore(result.continueCursor)}
        >
          Carregar mais
        </Button>
      ) : null}
    </OrderQueueGrid>
  );
}
const tableLabel = (key: string) =>
  `${key.startsWith("salao:") ? "Salão" : "Calçada"} ${key.split(":")[1]}`;
