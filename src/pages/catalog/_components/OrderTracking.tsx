import { formatItemCount } from "@/pages/catalog/_components/catalogQuantityPresentation";
import {
  ChronologicalHistory,
  HistoryRecord,
} from "../../operations/OperationalHistory";
import { AuthorizedOrderFinancialHistory } from "../../operations/OrderFinancialHistory";
import { retainedQueueRows } from "../../operations/retainedQueueRows";
import { retainedCatalogRef } from "../../operations/retainedOrderReferences";
import type { BasicOrderQueueOrder } from "../../operations/OrderQueueOrdering";
import { OrderConferencePrimary } from "@/pages/operations/OrderConferenceBoard";
import {
  OrderQueueGrid,
  useReceptionQueuePresentation,
} from "./OrderQueueLayout";
import { OrderPreparationControl } from "../../operations/OrderPreparationControl";
import { PaperPreparationChecklist } from "../../operations/PaperPreparationChecklist";
import { OrderFulfillmentControl } from "../../operations/OrderFulfillmentControl";
import { OrderPaymentDetails } from "../../operations/OrderPaymentDetails";
import { OrderStatusMessage } from "../../operations/OrderStatusMessage";
import { OrderConferenceSummary } from "@/pages/operations/OrderConferenceSummary";
import { OperatorOrderTimeline } from "@/pages/operations/OperationalTimelines";
import { operatorStageLabel } from "../../catalog-reception/useOrderUpdate";
import {
  Component,
  Fragment,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import type { CatalogRequestReceipt } from "@/convex/catalog/requestContracts";
import type { AttendanceReview } from "@/convex/catalog/attendanceContracts";
import {
  catalogChoiceRowClassName,
  catalogProductDescriptionToneClassName,
  catalogReadingTextClassName,
  catalogSectionTitleClassName,
} from "./CatalogChoicePrimitives";
import {
  CheckoutReviewSummary,
  CheckoutReviewTotals,
} from "./CheckoutReviewSummary";
import { receiptBagProduct } from "./checkoutBag";
import { getBagComposition, getBagReviewSections } from "./bagReviewUtils";
import { withApprovedCatalogImages } from "./catalogProductImages";
import { OrderItemCard } from "./OrderItemCard";
import {
  OrderSummaryCard,
  OperationalOrderHeading,
  useOrderItemsProvided,
  useOrderFactsProvided,
} from "./OrderSummaryCard";
import { OrderCardStatus } from "./ServiceCommunication";
import { OrderQueueWait, useMobileReceivedSummary } from "./OrderQueueWait";
import type { OrderCardSummary } from "@/convex/operations/orderCardContracts";
import {
  OperationalOrderAddress,
  OperationalOrderFacts,
} from "./OperationalOrderFacts";
import { CatalogOrderItemsSection } from "./OrderItemsPreview";
import { OperationalOrderProgress } from "./OperationalOrderProgress";
import { formatPaymentCents as money } from "@/convex/operations/financeContracts";
import { CustomerOrderTimeline } from "./CustomerOrderTimeline";
import { ChevronDown } from "lucide-react";
import { catalogTotalMoneyClassName } from "./CatalogChoicePrimitives";
import { InlineOrderSection } from "./InlineOrderSection";
import { OrderQueueProgress } from "./OrderQueueProgress";
import { OperationalOrderContact } from "./OperationalOrderContact";
import { ProductionPrintControl } from "../../operations/ProductionPrintControl";
import { ProductionPrintHistory } from "../../operations/ProductionPrintHistory";
import {
  OrderChangeHistoryRecord,
  OrderChangeHistoryRecords,
  type OrderChangeHistoryData,
} from "../../operations/OrderChanges";
import { OrderSectionActions } from "../../operations/OrderSectionActions";
import { OrderActionsMenu } from "../../operations/OrderActionsMenu";
import { OrderDeliveryDestination } from "../../operations/DispatchPanel";

export type TrackingScope = {
  credential: string;
  audience: "customer" | "operator";
  view?:
    | "all"
    | "preparing"
    | "accepted"
    | "started"
    | "ready"
    | "delivery"
    | "completed"
    | "history";
  highlightedProtocol?: string;
};
type RequestId = CatalogRequestReceipt["requestId"];
type Summary = NonNullable<
  FunctionReturnType<typeof api.catalog.tracking.customerHistory>
>["page"][number];
type OperationalSummary = Summary &
  Pick<
    FunctionReturnType<
      typeof api.catalog.tracking.operatorOverview
    >["page"][number],
    "workState" | "sectors"
  >;
function isOperationalSummary(row: Summary): row is OperationalSummary {
  return "workState" in row && "sectors" in row;
}

const operatorArgs = (credential: string) => ({
  credential,
  unit: "matriz" as const,
  mode: "atendimento" as const,
});
const orderDate = (timestamp: number) =>
  new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(timestamp);
class TrackingUnavailable extends Error {}

// A failed/private query removes the entire private subtree, including older pages.
export class TrackingBoundary extends Component<
  {
    children: ReactNode;
    audience: TrackingScope["audience"];
    className?: string;
  },
  { failed: boolean; retry: number; unauthorized: boolean }
> {
  state = { failed: false, retry: 0, unauthorized: false };
  static getDerivedStateFromError(error: unknown) {
    const code =
      error && typeof error === "object" && "data" in error ? error.data : null;
    return {
      failed: true,
      unauthorized:
        code === "client_unauthenticated" || code === "client_forbidden",
    };
  }
  render() {
    if (this.state.failed)
      return (
        <div
          className={`${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName}`}
        >
          <p role="alert">
            {this.state.unauthorized && this.props.audience === "operator"
              ? "Acesso não autorizado. Faça login novamente."
              : "Erro ao conectar. Tente novamente."}
          </p>
          <button
            type="button"
            className={`${catalogChoiceRowClassName} font-bold text-[#f04a2a]`}
            onClick={() =>
              this.setState(({ retry }) => ({
                failed: false,
                unauthorized: false,
                retry: retry + 1,
              }))
            }
          >
            Tentar novamente
          </button>
        </div>
      );
    return (
      <div
        key={this.state.retry}
        className={this.props.className ?? "space-y-3"}
      >
        {this.props.children}
      </div>
    );
  }
}

type HistoryPageProps = {
  scope: TrackingScope;
  onSelect: (requestId: RequestId) => void;
  cursor?: string | null;
  expandedId?: RequestId | null;
  renderExpanded?: (requestId: RequestId) => ReactNode;
  renderActions?: (requestId: RequestId, deliveryChecklist?: "received" | "active") => ReactNode;
  renderExpandedProgress?: (requestId: RequestId) => ReactNode;
  renderFooterAction?: (
    requestId: RequestId,
    review: Pick<AttendanceReview, "version" | "canAccept">,
    onReview: () => void,
  ) => ReactNode;
  search?: string;
  selectionCursor?: string | null;
  onSelectPage?: (requestId: RequestId, cursor: string | null) => void;
  renderAfter?: (found: boolean) => ReactNode;
  foundBefore?: boolean;
  orderBy?: BasicOrderQueueOrder;
};

export type CatalogOperationalCardData = {
  requestId: RequestId;
  protocol: string;
  submittedAt: number;
  contactName?: string | null;
  totalCents: number;
  quantity: number;
  fulfillment: "delivery" | "pickup";
  stage: string;
  workState?: string;
  cardSummary?: OrderCardSummary;
  acceptance?: Pick<AttendanceReview, "version" | "canAccept">;
};

/** Permanent light facts, with three independent authorized lazy disclosures. */
export function CatalogOperationalOrderCard({
  scope,
  row,
  onConsult,
  onDismiss,
  active,
  renderOperations,
  renderActions,
  renderFooterAction,
}: {
  scope: TrackingScope;
  row: CatalogOperationalCardData;
  onConsult?: () => void;
  onDismiss?: () => void;
  active?: boolean;
  renderOperations?: (requestId: RequestId) => ReactNode;
  renderActions?: HistoryPageProps["renderActions"];
  renderFooterAction?: HistoryPageProps["renderFooterAction"];
}) {
  const cleanReception = useReceptionQueuePresentation();
  const mobileReceived = useMobileReceivedSummary();
  const [parts, setParts] = useState({
    pedido: false,
    entrega: false,
    history: false,
  });
  useEffect(() => {
    if (active === false)
      setParts((current) =>
        Object.values(current).some(Boolean)
          ? { pedido: false, entrega: false, history: false }
          : current,
      );
  }, [active]);
  if (scope.audience !== "operator") return null;
  const cancelled = row.stage === "cancelled" || row.workState === "cancelled";
  const awaitingAcceptance = row.workState === "received" || (!row.workState &&
    (row.stage === "submitted" || row.stage === "changed"));
  const deliveryChecklist = row.fulfillment === "delivery" && !cancelled
    ? awaitingAcceptance ? "received"
      : ["accepted", "preparing", "ready"].includes(row.workState ?? row.stage) ? "active" : undefined
    : undefined;
  const showQueueWait = cleanReception && Boolean(row.acceptance) &&
    (row.stage === "submitted" || row.stage === "changed");
  const showAttentionWait = showQueueWait && !mobileReceived;
  const printControl = !cancelled && (
    <ProductionPrintControl
      attendance
      credential={scope.credential}
      unit="matriz"
      order={{ kind: "catalog", requestId: row.requestId }}
      presentation={cleanReception ? "menu" : "icon"}
      preliminary={
        !["accepted", "preparing", "ready"].includes(row.workState ?? "") &&
        ![
          "accepted",
          "preparing",
          "ready",
          "pickup_ready",
          "en_route",
          "delivered",
          "picked_up",
        ].includes(row.stage)
      }
    />
  );
  const changePart = (part: keyof typeof parts, open: boolean) => {
    const next = { ...parts, [part]: open };
    setParts(next);
    if (open) onConsult?.();
    else if (!Object.values(next).some(Boolean)) onDismiss?.();
  };
  return (
    <OrderSummaryCard
      compact
      operational
      counterSheet={cleanReception}
      itemCount={row.cardSummary?.itemCount ?? row.quantity}
      revealDetails={parts.pedido || parts.entrega || parts.history}
      onDetailsOpenChange={(open) => {
        if (open && cleanReception) {
          setParts((previous) => ({ ...previous, pedido: true }));
          onConsult?.();
        } else if (!open) {
          setParts({ pedido: false, entrega: false, history: false });
          onDismiss?.();
        }
      }}
      title={`Pedido ${row.protocol}`}
      orderIdentity={`catalog:${row.requestId}`}
      protocol={row.protocol}
      heading={
        <OperationalOrderHeading
          name={
            row.contactName ||
            row.cardSummary?.customerName ||
            `Pedido ${row.protocol}`
          }
          timestamp={row.submittedAt}
        />
      }
      paymentControl={(onBusyChange) => (
        <OrderPaymentDetails
          scope={operatorArgs(scope.credential)}
          order={{ kind: "catalog", requestId: row.requestId }}
          onBusyChange={onBusyChange}
        />
      )}
      facts={row.cardSummary}
      accountHistory={
        cleanReception ? (
          <OrderDetail
            scope={scope}
            requestId={row.requestId}
            section="history"
          />
        ) : undefined
      }
      totalCents={row.totalCents}
      secondaryTools={cleanReception ? printControl : undefined}
      tools={
        <>
          {!cleanReception && printControl}
          <OperationalOrderContact
            credential={scope.credential}
            unit="matriz"
            order={{ kind: "catalog", requestId: row.requestId }}
            protocol={row.protocol}
          />
        </>
      }
      actions={renderActions?.(row.requestId, deliveryChecklist)}
      attention={
        cancelled ? (
          <OrderCardStatus tone="danger" role="alert">
            Pedido cancelado
          </OrderCardStatus>
        ) : row.stage === "changed" || showAttentionWait ? (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 empty:hidden">
            {row.stage === "changed" && (
              <OrderCardStatus tone="warning" role="alert">Pedido precisa de revisão</OrderCardStatus>
            )}
            {showAttentionWait && <OrderQueueWait since={row.submittedAt} />}
          </div>
        ) : undefined
      }
      orderItems={
        <PaperPreparationChecklist
          credential={scope.credential}
          unit="matriz"
          order={{ kind: "catalog", requestId: row.requestId }}
          presentation="items"
          enabled={
            !cancelled &&
            ["accepted", "preparing", "ready"].includes(row.workState ?? "")
          }
          phase={row.workState === "ready" ? "handoff" : "preparing"}
          fallback={
            <CatalogOrderItemsSection
              scope={scope}
              requestId={row.requestId}
              count={row.cardSummary?.itemCount ?? row.quantity}
              actions={
                cleanReception ? undefined : (
                  <OrderSectionActions
                    scope={{
                      credential: scope.credential,
                      unit: "matriz",
                      mode: "atendimento",
                    }}
                    order={{ kind: "catalog", requestId: row.requestId }}
                    disabled={cancelled}
                  />
                )
              }
              open={parts.pedido}
              onOpenChange={(open) => changePart("pedido", open)}
            >
              {parts.pedido ? renderOperations?.(row.requestId) : null}
            </CatalogOrderItemsSection>
          }
        />
      }
      sections={
        <>
          {cleanReception && parts.pedido && !cancelled &&
            row.fulfillment === "delivery" && !["en_route", "delivered", "picked_up"].includes(row.stage) && (
              <OrderActionsMenu
                scope={{ credential: scope.credential, unit: "matriz", mode: "atendimento" }}
                order={{ kind: "catalog", requestId: row.requestId }}
                placement="primary"
                deliveryRevision
              />
            )}
          {!cancelled && row.fulfillment === "delivery" &&
            row.stage !== "delivered" && row.stage !== "picked_up" && (
              <OrderStatusMessage
                scope={{ credential: scope.credential, unit: "matriz", mode: "atendimento" }}
                order={{ kind: "catalog", requestId: row.requestId }}
              />
            )}
          <CatalogOrderDeliverySection
            scope={scope}
            requestId={row.requestId}
            fulfillment={row.fulfillment}
            open={parts.entrega}
            onOpenChange={(open) => changePart("entrega", open)}
          />
          {!cleanReception && (
            <CatalogOrderHistorySection
              scope={scope}
              requestId={row.requestId}
              open={parts.history}
              onOpenChange={(open) => changePart("history", open)}
            />
          )}
        </>
      }
      footerActionFullWidth={
        !cancelled &&
        ["accepted", "preparing", "ready"].includes(row.workState ?? "")
      }
      showCollapsedPrimaryAction={!cancelled && showQueueWait}
      footerAction={
        !cancelled &&
        ["accepted", "preparing"].includes(row.workState ?? "") ? (
          <OrderPreparationControl
            credential={scope.credential}
            unit="matriz"
            order={{ kind: "catalog", requestId: row.requestId }}
          />
        ) : !cancelled && row.workState === "ready" ? (
          <OrderConferencePrimary
            credential={scope.credential}
            unit="matriz"
            order={{ kind: "catalog", requestId: row.requestId }}
            includeService
          />
        ) : (
          row.acceptance &&
          renderFooterAction?.(row.requestId, row.acceptance, () => {
            changePart("pedido", true);
          })
        )
      }
    ></OrderSummaryCard>
  );
}

export function CatalogOrderDeliverySection({
  scope,
  requestId,
  fulfillment,
  open,
  onOpenChange,
}: {
  scope: TrackingScope;
  requestId: RequestId;
  fulfillment?: "delivery" | "pickup";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  if (scope.audience !== "operator") return null;
  const operationScope = operatorArgs(scope.credential);
  const order = { kind: "catalog", requestId } as const;
  return (
    <OrderDeliveryDestination scope={operationScope} order={order} preparingFallback={
      <InlineOrderSection
        title="Entrega"
        summary={fulfillment === "pickup" ? "Retirada no balcão" : undefined}
        onOpenChange={onOpenChange}
        open={open}
        actions={<OrderFulfillmentControl scope={operationScope} order={order} />}
      >
        <OrderDetail scope={scope} requestId={requestId} section="delivery" />
      </InlineOrderSection>
    } />
  );
}

export function CatalogOrderHistorySection({
  scope,
  requestId,
  open,
  onOpenChange,
}: {
  scope: TrackingScope;
  requestId: RequestId;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  if (scope.audience !== "operator") return null;
  return (
    <InlineOrderSection
      title="Histórico do pedido"
      open={open}
      onOpenChange={onOpenChange}
    >
      <OrderDetail scope={scope} requestId={requestId} section="history" />
    </InlineOrderSection>
  );
}
export function OrderHistoryPage(props: HistoryPageProps) {
  return (
    <HistoryPage
      key={
        props.scope.audience === "operator" ? JSON.stringify([props.search, props.orderBy]) : "customer"
      }
      {...props}
    />
  );
}
function HistoryPage({
  scope,
  onSelect,
  cursor = null,
  expandedId,
  renderExpanded,
  renderActions,
  renderExpandedProgress,
  renderFooterAction,
  search,
  selectionCursor,
  onSelectPage,
  renderAfter,
  foundBefore = false,
  orderBy,
}: HistoryPageProps) {
  const [moreCursor, setMoreCursor] = useState<string | null>(null);
  const paginationOpts = { numItems: 20, cursor };
  const customer = useQuery(
    api.catalog.tracking.customerHistory,
    scope.audience === "customer"
      ? { credential: scope.credential, paginationOpts }
      : "skip",
  );
  const operator = useQuery(
    api.catalog.tracking.operatorQueue,
    scope.audience === "operator" && !scope.view
      ? {
          ...operatorArgs(scope.credential),
          paginationOpts: { ...paginationOpts, ...(orderBy && moreCursor ? { endCursor: moreCursor } : {}) },
          ...(search ? { search } : {}),
          ...(orderBy ? { orderBy } : {}),
        }
      : "skip",
  );
  const overview = useQuery(
    api.catalog.tracking.operatorOverview,
    scope.audience === "operator" && scope.view
      ? {
          ...operatorArgs(scope.credential),
          view: scope.view,
          paginationOpts,
          ...(search ? { search } : {}),
        }
      : "skip",
  );
  const data =
    scope.audience === "customer" ? customer : scope.view ? overview : operator;
  const [localSelectionCursor, setLocalSelectionCursor] = useState<
    string | null
  >(cursor);
  const ownerCursor =
    selectionCursor === undefined ? localSelectionCursor : selectionCursor;
  const selectPage =
    onSelectPage ??
    ((id: RequestId, pageCursor: string | null) => {
      setLocalSelectionCursor(pageCursor);
      onSelect(id);
    });
  const [retained, setRetained] = useState<
    NonNullable<typeof data>["page"][number] | null
  >(null);
  const [retainedPosition, setRetainedPosition] = useState(0);
  const ownsSelection = ownerCursor === cursor;
  const liveSelected = useQuery(
    retainedCatalogRef,
    scope.audience === "operator" && ownsSelection && expandedId
      ? {
          credential: scope.credential,
          unit: "matriz",
          mode: "atendimento",
          requestId: expandedId,
        }
      : "skip",
  );
  const selectedRow = ownsSelection
    ? data?.page.find((row) => row.requestId === expandedId)
    : undefined;
  const selectedPosition =
    data?.page.findIndex((row) => row === selectedRow) ?? -1;
  useEffect(() => {
    if (selectedRow) {
      setRetained(selectedRow);
      setRetainedPosition(selectedPosition);
    }
  }, [selectedRow, selectedPosition]);
  if (data === undefined)
    return (
      <p role="status" className={catalogReadingTextClassName}>
        Carregando...
      </p>
    );
  if (data === null) throw new TrackingUnavailable();
  const QueueContainer =
    scope.audience === "operator" ? OrderQueueGrid : Fragment;
  return (
    <QueueContainer>
      {cursor === null &&
        !renderAfter &&
        data.page.length === 0 &&
        data.isDone &&
        !(retained && retained.requestId === expandedId) &&
        moreCursor === null && (
          <p
            className={`${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName}`}
          >
            Nenhum pedido em andamento
          </p>
        )}
      {(scope.audience === "customer"
        ? (retained &&
          retained.requestId === expandedId &&
          ownsSelection &&
          !selectedRow
            ? [retained, ...data.page]
            : data.page
          ).filter(
            (row) =>
              !renderExpanded || row.requestId !== expandedId || ownsSelection,
          )
        : retainedQueueRows(
            data.page,
            (row) => row.requestId,
            expandedId
              ? {
                  key: expandedId,
                  row: retained?.requestId === expandedId ? retained : null,
                  position: retainedPosition,
                  ownsPage: ownsSelection,
                  current:
                    liveSelected === null
                      ? null
                      : liveSelected
                        ? { ...retained, ...liveSelected }
                        : undefined,
                }
              : null,
          )
      ).map((row) => {
        const internal = scope.audience === "operator";
        const expanded = internal && row.requestId === expandedId;
        const contactName =
          "contactName" in row && typeof row.contactName === "string"
            ? row.contactName
            : null;
        const cardSummary =
          "cardSummary" in row
            ? (row.cardSummary as
                | {
                    itemSummary: string;
                    itemCount?: number;
                    basketNumbers: string[];
                  }
                | undefined)
            : undefined;
        const acceptance =
          "acceptance" in row
            ? (row.acceptance as
                Pick<AttendanceReview, "version" | "canAccept"> | undefined)
            : undefined;
        const card = internal ? (
          <CatalogOperationalOrderCard
            scope={scope}
            row={{
              requestId: row.requestId,
              protocol: row.protocol,
              submittedAt: row.submittedAt,
              contactName,
              totalCents: row.totalCents,
              quantity: row.quantity,
              fulfillment: row.fulfillment,
              stage: row.stage,
              workState: isOperationalSummary(row) ? row.workState : undefined,
              cardSummary,
              acceptance,
            }}
            active={
              expandedId === undefined
                ? undefined
                : row.requestId === expandedId && ownsSelection
            }
            onConsult={() => {
              if (row.requestId !== expandedId || !ownsSelection)
                selectPage(row.requestId, cursor);
            }}
            onDismiss={() => {
              if (row.requestId === expandedId && ownsSelection)
                selectPage(row.requestId, cursor);
            }}
            renderOperations={renderExpanded}
            renderActions={renderActions}
            renderFooterAction={renderFooterAction}
          />
        ) : (
          <OrderSummaryCard
            key={row.requestId}
            onSelect={() => selectPage(row.requestId, cursor)}
            title={`Pedido ${row.protocol}`}
            protocol={internal ? row.protocol : undefined}
            heading={
              internal ? (
                <OperationalOrderHeading
                  name={contactName || `Pedido ${row.protocol}`}
                  timestamp={row.submittedAt}
                />
              ) : undefined
            }
            totalCents={row.totalCents}
            orderItems={
              internal ? (
                <CatalogOrderItemsSection
                  scope={scope}
                  requestId={row.requestId}
                  count={cardSummary?.itemCount ?? row.quantity}
                />
              ) : undefined
            }
            tools={
              internal ? (
                <>
                  {isOperationalSummary(row) &&
                    row.workState !== "received" &&
                    row.workState !== "cancelled" &&
                    row.stage !== "cancelled" && (
                      <ProductionPrintControl
                        attendance
                        credential={scope.credential}
                        unit="matriz"
                        order={{ kind: "catalog", requestId: row.requestId }}
                      />
                    )}
                  <OperationalOrderContact
                    credential={scope.credential}
                    unit="matriz"
                    order={{ kind: "catalog", requestId: row.requestId }}
                    protocol={row.protocol}
                  />
                </>
              ) : undefined
            }
            contact={
              internal ? (
                <OperationalOrderContact
                  credential={scope.credential}
                  unit="matriz"
                  order={{ kind: "catalog", requestId: row.requestId }}
                  protocol={row.protocol}
                  presentation="status"
                  expanded={expanded}
                />
              ) : undefined
            }
            footerAction={
              internal && acceptance
                ? renderFooterAction?.(row.requestId, acceptance, () => {
                    if (row.requestId !== expandedId)
                      selectPage(row.requestId, cursor);
                  })
                : undefined
            }
            expanded={
              scope.audience === "operator" && renderExpanded
                ? row.requestId === expandedId
                : undefined
            }
            expandedContent={
              scope.audience === "operator" && row.requestId === expandedId
                ? renderExpanded?.(row.requestId)
                : undefined
            }
            actions={
              scope.audience === "operator" && row.requestId === expandedId
                ? renderActions?.(row.requestId)
                : undefined
            }
            expandedProgress={
              row.requestId === expandedId
                ? renderExpandedProgress?.(row.requestId)
                : undefined
            }
            progress={
              scope.audience === "operator" && renderExpanded ? (
                <OrderQueueProgress
                  compact
                  showSteps={false}
                  attention={acceptance ? !acceptance.canAccept : undefined}
                  stage={row.stage}
                  workState={
                    isOperationalSummary(row) ? row.workState : undefined
                  }
                  sectors={isOperationalSummary(row) ? row.sectors : undefined}
                  fulfillment={row.fulfillment}
                />
              ) : undefined
            }
          >
            {contactName && !internal && (
              <span className="block break-words font-semibold">
                {contactName}
              </span>
            )}
            {!internal && (
              <span
                className={`block ${catalogProductDescriptionToneClassName}`}
              >
                <time dateTime={new Date(row.submittedAt).toISOString()}>
                  {orderDate(row.submittedAt)}
                </time>{" "}
                ·{" "}
                {row.fulfillment === "delivery"
                  ? "Entrega"
                  : "Retirada no balcão"}
              </span>
            )}
            {!(scope.audience === "operator" && renderExpanded) && (
              <span
                className={`block ${catalogProductDescriptionToneClassName}`}
              >
                {row.stage === "en_route" || row.stage === "delivered"
                  ? publicStageLabel(row.stage)
                  : isOperationalSummary(row)
                    ? row.workState === "accepted"
                      ? "Pedido aceito — aguardando início"
                      : operatorStageLabel(
                          row.workState,
                          row.fulfillment === "pickup",
                        )
                    : publicStageLabel(row.stage)}{" "}
                · {formatItemCount(row.quantity)}
              </span>
            )}

            {isOperationalSummary(row) && !renderExpanded && (
              <OperationalOrderProgress sectors={row.sectors} />
            )}
          </OrderSummaryCard>
        );
        return scope.audience === "operator" ? (
          <div
            key={row.requestId}
            className={
              scope.highlightedProtocol === row.protocol
                ? "rounded-[14px] ring-2 ring-[#596442]/40"
                : undefined
            }
          >
            {card}
          </div>
        ) : (
          card
        );
      })}
      {moreCursor !== null ? (
        <OrderHistoryPage
          key={moreCursor}
          scope={scope}
          onSelect={onSelect}
          cursor={moreCursor}
          expandedId={expandedId}
          renderExpanded={renderExpanded}
          renderActions={renderActions}
          renderExpandedProgress={renderExpandedProgress}
          renderFooterAction={renderFooterAction}
          search={search}
          selectionCursor={ownerCursor}
          onSelectPage={selectPage}
          renderAfter={renderAfter}
          orderBy={orderBy}
          foundBefore={foundBefore || data.page.length > 0}
        />
      ) : !data.isDone ? (
        <LoadMore onClick={() => setMoreCursor(data.continueCursor)} />
      ) : renderAfter ? (
        renderAfter(
          foundBefore ||
            data.page.length > 0 ||
            Boolean(retained && retained.requestId === expandedId),
        )
      ) : null}
    </QueueContainer>
  );
}

function publicStageLabel(stage: Summary["stage"] | "changed") {
  if (stage === "changed") return "Pedido atualizado";
  if (stage === "cancelled") return "Pedido cancelado";
  switch (stage) {
    case "accepted":
      return "Pedido aceito";
    case "separating":
      return "Em separação e conferência";
    case "picked_up":
      return "Retirado";
    case "submitted":
      return "Pedido enviado";
    case "preparing":
      return "Em preparo";
    case "ready":
      return "Pronto";
    case "pickup_ready":
      return "Pronto para retirada";
    case "en_route":
      return "A caminho";
    case "delivered":
      return "Entregue";
    default: {
      const unhandled: never = stage;
      throw new Error(`Unsupported public stage: ${String(unhandled)}`);
    }
  }
}
function LoadMore({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full ${catalogChoiceRowClassName} font-bold text-[#f04a2a]`}
    >
      Carregar mais
    </button>
  );
}

function OrderEventsPage({
  scope,
  requestId,
  cursor = null,
  representedReceivedAt,
  changeRecords,
  canAuthorizeChanges,
}: {
  scope: TrackingScope;
  requestId: RequestId;
  cursor?: string | null;
  representedReceivedAt?: number;
  changeRecords?: ReadonlyMap<
    string,
    OrderChangeHistoryData["changes"][number]
  >;
  canAuthorizeChanges?: boolean;
}) {
  const paginationOpts = { numItems: 20, cursor };
  const customer = useQuery(
    api.catalog.tracking.customerEvents,
    scope.audience === "customer"
      ? { credential: scope.credential, requestId, paginationOpts }
      : "skip",
  );
  const operator = useQuery(
    api.catalog.tracking.operatorTimeline,
    scope.audience === "operator"
      ? { ...operatorArgs(scope.credential), requestId, paginationOpts }
      : "skip",
  );
  const data = scope.audience === "customer" ? customer : operator;
  const [more, setMore] = useState(false);
  if (data === undefined) return <p role="status">Carregando...</p>;
  if (data === null) throw new TrackingUnavailable();
  const visibleEvents = data.page.filter(
    (event) =>
      !(
        scope.audience === "operator" &&
        representedReceivedAt !== undefined &&
        "key" in event &&
        event.kind === "received" &&
        event.timestamp === representedReceivedAt &&
        event.actorName === null &&
        event.sector === null &&
        event.itemName === null &&
        Object.keys(event).every((key) =>
          [
            "key",
            "kind",
            "timestamp",
            "actorName",
            "sector",
            "itemName",
          ].includes(key),
        )
      ),
  );
  return (
    <>
      {visibleEvents.map((event, index) => {
        const change =
          scope.audience === "operator" &&
          "key" in event &&
          (event.kind === "changed" || event.kind === "cancelled")
            ? changeRecords?.get(event.key)
            : undefined;
        if (
          change &&
          "key" in event &&
          (event.kind === "changed" || event.kind === "cancelled")
        )
          return (
            <OrderChangeHistoryRecord
              key={event.key}
              scope={operatorArgs(scope.credential)}
              change={change}
              canAuthorize={canAuthorizeChanges ?? false}
              event={{
                kind: event.kind,
                actorName: event.actorName,
                timestamp: event.timestamp,
              }}
            />
          );
        return (
          <HistoryRecord
            key={
              "key" in event
                ? event.key
                : `${event.kind}:${event.version}:${event.timestamp}:${index}`
            }
            as="p"
            eventKey={`catalog:${"key" in event ? event.key : `${event.kind}:${event.version}:${event.timestamp}:${index}`}`}
            at={event.timestamp}
            enabled={scope.audience === "operator"}
            className={`border-l-2 border-[#cbd3ba] py-1 pl-3 ${catalogReadingTextClassName}`}
          >
            <span className="block font-semibold">
              {"key" in event
                ? event.kind === "conference"
                  ? "Conferência e encaminhamento"
                  : event.kind === "received"
                    ? "Pedido recebido"
                    : event.kind === "accepted"
                      ? "Pedido aceito"
                      : event.kind === "en_route" ||
                          event.kind === "delivered" ||
                          event.kind === "changed" ||
                          event.kind === "cancelled"
                        ? publicStageLabel(event.kind)
                        : event.kind === "ready"
                          ? "Pronto"
                          : event.sector === "cozinha"
                            ? event.kind === "start"
                              ? "Preparo iniciado"
                              : "Preparo concluído"
                            : event.kind === "start"
                              ? "Separação iniciada"
                              : "Separação concluída"
                : publicStageLabel(event.kind)}
            </span>
            {"itemName" in event && event.itemName && (
              <span className="block">{event.itemName}</span>
            )}
            {"actorName" in event && event.actorName && (
              <span
                className={`block ${catalogProductDescriptionToneClassName}`}
              >
                {event.actorName}
              </span>
            )}
            <time
              className={catalogProductDescriptionToneClassName}
              dateTime={new Date(event.timestamp).toISOString()}
            >
              {orderDate(event.timestamp)}
            </time>
          </HistoryRecord>
        );
      })}
      {!data.isDone &&
        (more ? (
          <OrderEventsPage
            key={data.continueCursor}
            scope={scope}
            requestId={requestId}
            cursor={data.continueCursor}
            representedReceivedAt={representedReceivedAt}
            changeRecords={changeRecords}
            canAuthorizeChanges={canAuthorizeChanges}
          />
        ) : (
          <LoadMore onClick={() => setMore(true)} />
        ))}
    </>
  );
}

function OperatorOrderHistoryEvents({
  credential,
  requestId,
  representedReceivedAt,
}: {
  credential: string;
  requestId: RequestId;
  representedReceivedAt: number;
}) {
  const scope = operatorArgs(credential);
  const changes = useQuery(api.operations.changes.detail, {
    ...scope,
    order: { kind: "catalog", requestId },
  });
  const changeRecords = new Map(
    changes?.changes
      .filter((change) => change.state === "approved" && !!change.decided)
      .map((change) => [change._id as string, change]),
  );
  return (
    <>
      <OrderEventsPage
        scope={{ audience: "operator", credential }}
        requestId={requestId}
        representedReceivedAt={representedReceivedAt}
        changeRecords={changeRecords}
        canAuthorizeChanges={changes?.canAuthorize}
      />
      <OrderChangeHistoryRecords
        scope={scope}
        data={changes}
        supplementalOnly
      />
    </>
  );
}

function CustomerTrackingProgress({
  credential,
  requestId,
}: {
  credential: string;
  requestId: RequestId;
}) {
  const progress = useQuery(api.catalog.tracking.customerProgress, {
    credential,
    requestId,
  });
  if (progress === undefined)
    return (
      <p role="status" className={catalogReadingTextClassName}>
        Carregando...
      </p>
    );
  if (progress === null) throw new TrackingUnavailable();
  return <CustomerOrderTimeline progress={progress} />;
}

export function OrderDetail({
  scope,
  requestId,
  renderOperatorActions,
  inline = false,
  section,
}: {
  scope: TrackingScope;
  requestId: RequestId;
  renderOperatorActions?: (review: AttendanceReview) => ReactNode;
  inline?: boolean;
  showProgress?: boolean;
  section?: "delivery" | "history" | "operations";
}) {
  const itemsProvided = useOrderItemsProvided();
  const customer = useQuery(
    api.catalog.requests.read,
    scope.audience === "customer"
      ? { credential: scope.credential, requestId }
      : "skip",
  );
  const operator = useQuery(
    api.catalog.tracking.operatorDetail,
    scope.audience === "operator"
      ? { ...operatorArgs(scope.credential), requestId }
      : "skip",
  );
  const receipt = scope.audience === "customer" ? customer : operator?.receipt;
  if ((scope.audience === "operator" && operator === null) || receipt === null)
    throw new TrackingUnavailable();
  if (receipt === undefined)
    return (
      <p role="status" className={catalogReadingTextClassName}>
        Carregando...
      </p>
    );
  if (scope.audience === "customer")
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className={catalogSectionTitleClassName}>
            Pedido {receipt.protocol}
          </p>
          <span
            className={`${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName}`}
          >
            {receipt.delivery.fulfillment === "delivery"
              ? "Entrega"
              : "Retirada no balcão"}
          </span>
        </div>
        <CustomerTrackingProgress
          credential={scope.credential}
          requestId={requestId}
        />
        <details className="group border-y border-[#e6dfd5] dark:border-border/50">
          <summary
            className={`flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 font-semibold [&::-webkit-details-marker]:hidden ${catalogReadingTextClassName}`}
          >
            Detalhes do pedido
            <ChevronDown
              aria-hidden="true"
              className="h-4 w-4 shrink-0 group-open:rotate-180"
            />
          </summary>
          <div className="space-y-3 pb-3">
            <OrderReceiptContent receipt={receipt} />
          </div>
        </details>
        <div
          className="flex flex-wrap items-center justify-between gap-2"
          aria-label="Total do pedido"
        >
          <span className={catalogReadingTextClassName}>Total do pedido</span>
          <strong className={catalogTotalMoneyClassName}>
            {money(receipt.totalCents)}
          </strong>
        </div>
        <CustomerAdjustment
          credential={scope.credential}
          requestId={requestId}
        />
      </div>
    );
  if (section === "delivery")
    return (
      <>
        {receipt.delivery.fulfillment === "delivery" ? (
          <OperationalOrderAddress address={receipt.delivery.destination} />
        ) : (
          <p className={catalogReadingTextClassName}>Retirada no balcão</p>
        )}
        <CheckoutReviewTotals
          totals={{
            subtotalCents: receipt.subtotalCents,
            freightCents: receipt.deliveryCents,
            totalCents: receipt.totalCents,
          }}
          payment={receiptPayment(receipt)}
          showPaymentDetails={false}
          showTotal={false}
        />
      </>
    );
  if (section === "history")
    return (
      <ChronologicalHistory>
        <OperatorOrderTimeline
          credential={scope.credential}
          requestId={requestId}
          presentation="history"
        />
        <OperatorOrderHistoryEvents
          credential={scope.credential}
          requestId={requestId}
          representedReceivedAt={receipt.submittedAt}
        />
        {operator?.attendance?.accepted && (
          <>
            <AuthorizedOrderFinancialHistory
              scope={{ credential: scope.credential, unit: "matriz" }}
              order={{ kind: "catalog", requestId }}
            />
            <ProductionPrintHistory
              credential={scope.credential}
              unit="matriz"
              order={{ kind: "catalog", requestId }}
            />
            <OrderConferenceSummary
              showProgress={false}
              credential={scope.credential}
              unit="matriz"
              order={{ kind: "catalog", requestId }}
            />
          </>
        )}
      </ChronologicalHistory>
    );
  if (section === "operations")
    return operator?.attendance
      ? renderOperatorActions?.(operator.attendance)
      : null;
  return (
    <div className="min-w-0 space-y-3">
      {!inline && (
        <p className={catalogSectionTitleClassName}>
          Pedido {receipt.protocol}
        </p>
      )}
      <OrderReceiptContent receipt={receipt} inline hideItems={itemsProvided} />
      {operator?.attendance && renderOperatorActions?.(operator.attendance)}
      <InlineOrderSection title="Histórico do pedido">
        <OperatorOrderTimeline
          credential={scope.credential}
          requestId={requestId}
          presentation="history"
        />
        <OperatorOrderHistoryEvents
          credential={scope.credential}
          requestId={requestId}
          representedReceivedAt={receipt.submittedAt}
        />
        {operator?.attendance?.accepted && (
          <>
            <AuthorizedOrderFinancialHistory
              scope={{ credential: scope.credential, unit: "matriz" }}
              order={{ kind: "catalog", requestId }}
            />
            <ProductionPrintHistory
              credential={scope.credential}
              unit="matriz"
              order={{ kind: "catalog", requestId }}
            />
            <OrderConferenceSummary
              showProgress={false}
              credential={scope.credential}
              unit="matriz"
              order={{ kind: "catalog", requestId }}
            />
          </>
        )}
      </InlineOrderSection>
    </div>
  );
}

function CustomerAdjustment({
  credential,
  requestId,
}: {
  credential: string;
  requestId: RequestId;
}) {
  const data = useQuery(api.catalog.tracking.customerAdjustment, {
    credential,
    requestId,
  });
  if (!data) return null;
  return (
    <section
      className={`space-y-2 ${catalogReadingTextClassName}`}
      aria-label="Alterações do pedido"
    >
      <h3 className={catalogSectionTitleClassName}>
        {data.cancelled ? "Pedido cancelado" : "Pedido atualizado"}
      </h3>
      <p>
        Total original: {money(data.originalTotalCents)} · Total atualizado:{" "}
        {money(data.totalCents)}
      </p>
      {data.balanceCents !== null && data.balanceCents > 0 && (
        <p>Complemento a pagar: {money(data.balanceCents)}</p>
      )}
      {data.balanceCents !== null && data.balanceCents < 0 && (
        <p>Devolução pendente: {money(-data.balanceCents)}</p>
      )}
      {data.refundedCents > 0 && (
        <p>Devolução registrada: {money(data.refundedCents)}</p>
      )}
    </section>
  );
}

function OrderReceiptContent({
  receipt,
  inline = false,
  hideItems = false,
}: {
  receipt: CatalogRequestReceipt;
  inline?: boolean;
  hideItems?: boolean;
}) {
  const factsProvided = useOrderFactsProvided();
  const customer = {
    ...receipt.contact,
    fulfillment: receipt.delivery.fulfillment,
    addresses: receipt.delivery.destination
      ? [receipt.delivery.destination]
      : [],
    selectedAddressId: receipt.delivery.destination?.id ?? null,
    addressEditor: null,
  };
  const payment = receiptPayment(receipt);
  const items = receipt.bag.items.map((item) => {
    const product = receiptBagProduct(item);
    const photo = withApprovedCatalogImages([product])?.[0].imageUrl;
    const halves = product.cartPizzaSelection?.mode === "double";
    const composition = getBagComposition(product);
    const sections = getBagReviewSections(product);
    return (
      <OrderItemCard
        key={item.itemKey}
        name={item.name}
        quantity={item.quantity}
        photo={photo}
        totalCents={item.totalCents}
        note={item.note}
        composition={halves ? [] : composition}
        sizeLabel={product.cartReview?.sizeLabel}
        size={product.cartReview?.size}
        border={product.cartReview?.border}
        sections={sections}
      />
    );
  });
  const totals = (
    <CheckoutReviewTotals
      totals={{
        subtotalCents: receipt.subtotalCents,
        freightCents: receipt.deliveryCents,
        totalCents: receipt.totalCents,
      }}
      payment={payment}
    />
  );
  if (inline) {
    const quantity = receipt.bag.items.reduce(
      (sum, item) => sum + item.quantity,
      0,
    );
    return (
      <>
        {!factsProvided && (
          <OperationalOrderFacts facts={receiptFacts(receipt)} />
        )}
        {!hideItems && (
          <InlineOrderSection
            title="Pedido"
            summary={formatItemCount(quantity)}
          >
            {items}
          </InlineOrderSection>
        )}
        <InlineOrderSection
          title="Entrega"
          summary={
            receipt.delivery.fulfillment === "delivery"
              ? receipt.delivery.destination?.bairro
              : "Retirada no balcão"
          }
        >
          {receipt.delivery.fulfillment === "delivery" ? (
            <OperationalOrderAddress address={receipt.delivery.destination} />
          ) : (
            <p className={catalogReadingTextClassName}>Retirada no balcão</p>
          )}
        </InlineOrderSection>
        {totals}
      </>
    );
  }
  return (
    <>
      <CheckoutReviewSummary customer={customer} payment={payment} />
      {items}
      <CheckoutReviewTotals
        totals={{
          subtotalCents: receipt.subtotalCents,
          freightCents: receipt.deliveryCents,
          totalCents: receipt.totalCents,
        }}
        payment={payment}
      />
    </>
  );
}

function receiptPayment(receipt: CatalogRequestReceipt) {
  return {
    method: receipt.payment.method,
    cashChange: receipt.payment.cashChange,
    cashAmount:
      receipt.payment.cashTenderCents === null
        ? ""
        : (receipt.payment.cashTenderCents / 100).toFixed(2).replace(".", ","),
  };
}
function receiptFacts(
  receipt: CatalogRequestReceipt,
): Pick<OrderCardSummary, "phone" | "payment"> {
  return { phone: receipt.contact.phone, payment: { ...receipt.payment, publicCheckout: true } };
}
