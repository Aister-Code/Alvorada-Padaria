import {
  OrderQueueViewControl,
  useReceptionQueuePresentation,
} from "../catalog/_components/OrderQueueLayout";
import { hasOperationalRole } from "@/convex/auth/rolePermissions";
import { OperationalPageHeader } from "@/pages/dashboard/_components/OperationalPageHeader";
import { OperationalAppearanceMenu } from "@/pages/dashboard/_components/OperationalAppearanceMenu";
import { useEffect, useState } from "react";
import {
  useQueueRowsViewed,
  type QueueNoticeScope,
  type QueueNoticeToken,
} from "@/pages/dashboard/_lib/useOperationalQueueNotices";
import { useOperatorAccess } from "@/auth/sessionCredential";
import type { CatalogRequestReceipt } from "@/convex/catalog/requestContracts";
import { CatalogReadingSurface } from "../catalog/page";
import {
  CatalogOperationalOrderCard,
  OrderDetail,
  OrderHistoryPage,
  TrackingBoundary,
  type TrackingScope,
} from "../catalog/_components/OrderTracking";
import { CatalogAcceptance } from "./CatalogAcceptance";
import { CatalogWorkPanel } from "../production/CatalogWorkPanel";
import { Button } from "@/components/ui/button";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { DeliveryChecklistShortcut, DispatchControl } from "../operations/DispatchPanel";
import { PaymentControl } from "../operations/PaymentControl";
import { OrderActionsMenu } from "../operations/OrderActionsMenu";
import { GroupedOperationalOrders } from "./GroupedOperationalOrders";
import { OperatorOrderTimeline } from "../operations/OperationalTimelines";
import { OperationalOrderSearch } from "../catalog/_components/OperationalOrderSearch";
import { OrderedInitialJourneyQueue, PdvInitialJourneyQueue } from "../operations/ServiceJourneyQueue";
import { OrderQueueOrdering, type BasicOrderQueueOrder } from "../operations/OrderQueueOrdering";
import { OrderSearchBoundary } from "../operations/OrderSearchBoundary";
import { useOrderSearchVisit } from "../operations/OrderSearchContext";
import { SearchJourneySelection } from "../operations/ServiceJourneyQueue";

function JourneyCatalogAcceptance({ credential, requestId, onAccepted }: {
  credential: string;
  requestId: CatalogRequestReceipt["requestId"];
  onAccepted: () => void;
}) {
  const data = useQuery(api.catalog.tracking.operatorDetail, { credential, unit: "matriz", mode: "atendimento", requestId });
  return data?.attendance && <CatalogAcceptance credential={credential} requestId={requestId}
    review={data.attendance} compact sendToPreparation onAccepted={onAccepted} />;
}

export function CatalogReceptionPanel({
  showSeparationShortcut = true,
  view,
  title = "Pedidos",
  highlightedProtocol,
  embedded = false,
  noticeScope,
  queue = "received",
  includePdvInitial = false,
  orderBy,
  onPhoneChange,
  initialSelected,
  onPreparationSent,
}: {
  showSeparationShortcut?: boolean;
  view?: TrackingScope["view"];
  title?: string;
  highlightedProtocol?: string;
  embedded?: boolean;
  noticeScope?: QueueNoticeScope;
  queue?: string;
  includePdvInitial?: boolean;
  orderBy?: BasicOrderQueueOrder;
  onPhoneChange?: (phone: string | undefined) => void;
  initialSelected?: CatalogRequestReceipt["requestId"] | null;
  onPreparationSent?: (requestId: CatalogRequestReceipt["requestId"]) => void;
} = {}) {
  const access = useOperatorAccess();
  if (!access.ready) return <p role="status">Carregando...</p>;
  if (
    !access.credential ||
    !access.operator ||
    !hasOperationalRole(access.operator, ["atendente", "gerente"]) ||
    !access.operator.units.some((unit) => unit === "matriz" || unit === "*")
  )
    return <p role="alert">Acesso não autorizado. Faça login novamente.</p>;
  return (
    <OrderSearchBoundary
      scope={{
        credential: access.credential,
        unit: "matriz",
        context: "catalog",
        mode: "atendimento",
      }}
      title={title}
    >
      <CatalogReadingSurface>
        <TrackingBoundary audience="operator">
          <Reception
            key={`${access.credential}:${view ?? "queue"}:${title}`}
            credential={access.credential}
            showSeparationShortcut={showSeparationShortcut}
            view={view}
            title={title}
            highlightedProtocol={highlightedProtocol}
            embedded={embedded}
            noticeScope={noticeScope}
            queue={queue}
            includePdvInitial={includePdvInitial}
            orderBy={orderBy}
            onPhoneChange={onPhoneChange}
            initialSelected={initialSelected}
            onPreparationSent={onPreparationSent}
          />
        </TrackingBoundary>
      </CatalogReadingSurface>
    </OrderSearchBoundary>
  );
}
function Reception({
  credential,
  showSeparationShortcut,
  view,
  title,
  highlightedProtocol,
  embedded,
  noticeScope,
  queue,
  includePdvInitial,
  orderBy,
  onPhoneChange,
  initialSelected,
  onPreparationSent,
}: {
  credential: string;
  showSeparationShortcut: boolean;
  view?: TrackingScope["view"];
  title: string;
  highlightedProtocol?: string;
  embedded: boolean;
  noticeScope?: QueueNoticeScope;
  queue: string;
  includePdvInitial: boolean;
  orderBy?: BasicOrderQueueOrder;
  onPhoneChange?: (phone: string | undefined) => void;
  initialSelected?: CatalogRequestReceipt["requestId"] | null;
  onPreparationSent?: (requestId: CatalogRequestReceipt["requestId"]) => void;
}) {
  const visit = useOrderSearchVisit();
  const cleanReception = useReceptionQueuePresentation();
  const [separating, setSeparating] = useState(false);
  const [search, setSearch] = useState("");
  const [standaloneOrder, setStandaloneOrder] = useState<BasicOrderQueueOrder>("arrival");
  const canSortStandalone = !embedded && !view && queue === "received";
  const [selected, setSelected] = useState<
    CatalogRequestReceipt["requestId"] | null
  >(
    initialSelected ??
      (visit?.order.kind === "catalog" ? visit.order.requestId : null),
  );
  const scope = {
    credential,
    audience: "operator" as const,
    view,
    highlightedProtocol,
  };
  const detail = useQuery(
    api.catalog.tracking.operatorDetail,
    selected
      ? { credential, unit: "matriz", mode: "atendimento", requestId: selected }
      : "skip",
  );
  useEffect(() => {
    onPhoneChange?.(selected ? detail?.receipt.contact.phone : undefined);
  }, [selected, detail?.receipt.contact.phone, onPhoneChange]);
  useEffect(() => () => onPhoneChange?.(undefined), [onPhoneChange]);
  if (separating)
    return (
      <CatalogWorkPanel
        sector="atendimento"
        onExit={() => setSeparating(false)}
        noticeScope={noticeScope}
      />
    );
  return (
    <section className="mx-auto w-full max-w-2xl space-y-2 rounded-[14px] bg-[#fbfaf7] p-2 text-[#171717] md:p-3 dark:bg-card dark:text-card-foreground">
      {!embedded && (
        <OperationalPageHeader
          level="h2"
          title={title}
          unit="matriz"
          viewControl={<OrderQueueViewControl />}
          navigationActions={canSortStandalone ? (
            <OperationalAppearanceMenu title={title}>
              <OrderQueueOrdering order={standaloneOrder} distance={false} choose={(value) => {
                if (value === "distance") return;
                setSelected(null);
                setStandaloneOrder(value);
              }} />
            </OperationalAppearanceMenu>
          ) : undefined}
        />
      )}
      <TrackingBoundary key={credential} audience="operator">
        <div className="space-y-2">
          <OperationalOrderSearch
            value={search}
            onChange={(value) => {
              setSearch(value);
              setSelected(null);
            }}
          />
          {visit?.order.kind === "presencial" && queue === "history" && (
            <SearchJourneySelection
              scope={{ credential, unit: "matriz", mode: "atendimento" }}
            />
          )}
          {showSeparationShortcut && (
            <Button
              type="button"
              variant="outline"
              size="lg"
              className={`min-h-11 w-full font-bold ${catalogReadingTextClassName}`}
              onClick={() => setSeparating(true)}
            >
              Separação
            </Button>
          )}
          {(() => {
            const renderExpanded = (
              requestId: CatalogRequestReceipt["requestId"],
            ) => (
              <OrderDetail
                key={requestId}
                scope={scope}
                requestId={requestId}
                inline
                showProgress={false}
                section="operations"
                renderOperatorActions={(review) => (
                  <>
                    <ConsultedOrder
                      scope={noticeScope}
                      queue={queue}
                      token={detail?.noticeToken}
                    />
                    {!cleanReception && (
                      <CatalogAcceptance
                        credential={credential}
                        requestId={requestId}
                        review={review}
                        showAction={false}
                      />
                    )}
                    {!cleanReception &&
                      detail?.attendance.accepted &&
                      detail.receipt.delivery.fulfillment === "pickup" && (
                        <PaymentControl
                          scope={{
                            credential,
                            unit: "matriz",
                            mode: "atendimento",
                          }}
                          order={{ kind: "catalog", requestId }}
                          timelinePresentation="compact"
                          showProgress={false}
                        />
                      )}
                    {!cleanReception &&
                      detail?.receipt.delivery.fulfillment === "delivery" &&
                      detail.attendance.accepted && (
                        <DispatchControl
                          credential={credential}
                          unit="matriz"
                          order={{ kind: "catalog", requestId }}
                          showChanges={false}
                          timelinePresentation="compact"
                          showProgress={view === "delivery"}
                        />
                      )}
                  </>
                )}
              />
            );
            const props = {
              scope,
              search: search.trim(),
              expandedId: selected,
              onSelect: (requestId: CatalogRequestReceipt["requestId"]) =>
                setSelected((current) =>
                  current === requestId ? null : requestId,
                ),
              renderExpanded,
              renderExpandedProgress: (
                requestId: CatalogRequestReceipt["requestId"],
              ) => (
                <OperatorOrderTimeline
                  credential={credential}
                  requestId={requestId}
                  presentation="compact"
                  showSteps={false}
                />
              ),
              renderActions: (
                requestId: CatalogRequestReceipt["requestId"],
                deliveryChecklist?: "received" | "active",
              ) => (
                <OrderActionsMenu
                  scope={{ credential, unit: "matriz", mode: "atendimento" }}
                  order={{ kind: "catalog", requestId }}
                  hideEditAction
                  deliveryChecklistShortcut={deliveryChecklist ? onOpen => (
                    <DeliveryChecklistShortcut
                      scope={{ credential, unit: "matriz", mode: "atendimento" }}
                      order={{ kind: "catalog", requestId }}
                      journey={deliveryChecklist === "received" ? "received" : undefined}
                      onOpen={onOpen}
                    />
                  ) : undefined}
                  journeyOperations={step => step === "entry" ? (
                    <JourneyCatalogAcceptance credential={credential} requestId={requestId}
                      onAccepted={() => onPreparationSent?.(requestId)} />
                  ) : deliveryChecklist && ["conference", "departure", "delivery", "settlement"].includes(step) ? (
                    <DispatchControl credential={credential} unit="matriz" order={{ kind: "catalog", requestId }}
                      showChanges={false} showProgress={false} showHistory={false} showPayment={false}
                      returnOnly={step === "settlement"} />
                  ) : null}
                />
              ),
              renderFooterAction: (
                requestId: CatalogRequestReceipt["requestId"],
                review: { version: number; canAccept: boolean },
                onReview: () => void,
              ) => (
                <CatalogAcceptance
                  key={requestId}
                  credential={credential}
                  requestId={requestId}
                  review={review}
                  compact
                  onReview={onReview}
                  sendToPreparation={cleanReception}
                  onAccepted={() => onPreparationSent?.(requestId)}
                />
              ),
            };
            return view === "all" ? (
              <GroupedOperationalOrders
                key={`groups:${search.trim()}`}
                {...props}
              />
            ) : includePdvInitial && orderBy && (queue === "received" || queue === "preparing") ? (
              <OrderedInitialJourneyQueue
                key={JSON.stringify([queue, orderBy, props.search])}
                scope={{ credential, unit: "matriz", mode: "atendimento" }}
                stage={queue}
                search={props.search}
                orderBy={orderBy}
                noticeScope={noticeScope}
                renderCatalog={(row) => (
                  <div className={scope.highlightedProtocol === row.protocol
                    ? "rounded-[14px] ring-2 ring-[#596442]/40" : undefined}>
                    <CatalogOperationalOrderCard
                      scope={scope}
                      row={row}
                      active={selected === row.requestId}
                      onConsult={() => {
                        if (selected !== row.requestId) props.onSelect(row.requestId);
                      }}
                      onDismiss={() => {
                        if (selected === row.requestId) props.onSelect(row.requestId);
                      }}
                      renderOperations={renderExpanded}
                      renderActions={props.renderActions}
                      renderFooterAction={props.renderFooterAction}
                    />
                  </div>
                )}
              />
            ) : (
              <OrderHistoryPage
                key={`history:${search.trim()}`}
                {...props}
                orderBy={canSortStandalone ? standaloneOrder : undefined}
                renderAfter={
                  includePdvInitial &&
                  (queue === "received" || queue === "preparing")
                    ? (found) => (
                        <PdvInitialJourneyQueue
                          scope={{
                            credential,
                            unit: "matriz",
                            mode: "atendimento",
                          }}
                          stage={queue}
                          search={search.trim()}
                          noticeScope={noticeScope}
                          found={found}
                        />
                      )
                    : undefined
                }
              />
            );
          })()}
        </div>
      </TrackingBoundary>
    </section>
  );
}

// This subtree commits only after the real order detail has rendered inside its
// boundary. A failed detail must not acknowledge the selector's newer snapshot.
function ConsultedOrder({
  scope,
  queue,
  token,
}: {
  scope?: QueueNoticeScope;
  queue: string;
  token?: QueueNoticeToken;
}) {
  useQueueRowsViewed(scope ?? null, queue, token ? [token] : undefined);
  return null;
}
