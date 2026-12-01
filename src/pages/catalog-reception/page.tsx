import { OrderQueueTransitionBoundary, useOrderQueueTransition } from "../operations/OrderQueueTransition";
import { useContext, useEffect, useId } from "react";
import { ListFilter } from "lucide-react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";
import { OperationalNavigationContext } from "@/auth/operationalNavigation";
import { OperationalSectionNavigation } from "@/pages/dashboard/_components/OperationalSectionNavigation";
import {
  OperationalOrderSearch,
  OperationalOrderSearchDisplay,
  OperationalOrderSearchToggle,
} from "@/pages/catalog/_components/OperationalOrderSearch";
import { useOrderQueueLayout } from "@/pages/catalog/_components/OrderQueueLayout";
import { MODULES } from "@/pages/dashboard/_lib/modules";
import { receptionQueueViewStorageKey } from "@/pages/catalog/_components/OrderQueueLayout";
import { CourierPeriodsControl } from "@/pages/operations/CourierPeriodsControl";
const sectorTitle = MODULES.find((module) => module.id === "delivery")!.label;
import {
  OrderQueueViewControl,
  ReceptionQueuePresentation,
} from "../catalog/_components/OrderQueueLayout";
import { OperationalPageHeader } from "@/pages/dashboard/_components/OperationalPageHeader";
import { HomeSearchTargetContext, HomeSectorCardsContext } from "@/pages/dashboard/_components/OperationalHome";
import { OperationalSectorContext } from "@/pages/dashboard/_components/OperationalSectorSwitcher";
import { OperationalStageFooter } from "@/pages/dashboard/_components/OperationalStageFooter";
import { operationalMenuRowClassName } from "@/pages/dashboard/_components/OperationalMenuSection";
import {
  OperationalQueuePicker,
  OperationalStageGrid,
  operationalStageGridActionClassName,
  type OperationalQueueGroup,
} from "@/pages/dashboard/_components/OperationalQueuePicker";
import { useOperationalQueueNotices } from "@/pages/dashboard/_lib/useOperationalQueueNotices";
import { useCallback, useState } from "react";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { hasOperationalRole, isManagerRole } from "@/convex/auth/rolePermissions";
import { TerminalWorkspaceControl } from "../operations/TerminalPanel";
import { CatalogReadingSurface } from "../catalog/page";
import { TrackingBoundary } from "../catalog/_components/OrderTracking";
import { CatalogReceptionPanel } from "../whatsapp/CatalogReceptionPanel";
import { PreparationSentContext } from "../whatsapp/CatalogAcceptance";
import { CatalogWorkPanel } from "../production/CatalogWorkPanel";
import { canReceiveCatalog } from "./access";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { deliveryStages as stages, type CatalogStage } from "../dashboard/_lib/orderNavigation";

import { ServiceJourneyQueue } from "../operations/ServiceJourneyQueue";
import { OrderQueueOrdering, type OrderQueueOrder } from "../operations/OrderQueueOrdering";
import { operationalViewportClassName } from "@/pages/dashboard/_components/OperationalViewport";
import { OperationalStageConversations } from "@/pages/catalog/_components/OperationalStageConversations";
import type { StageConversationSelection } from "@/convex/operations/stageConversationsContracts";
import { useManualOrderContacts } from "../catalog/_components/useManualOrderContacts";
import { ReceivedQueueClock } from "../catalog/_components/OrderQueueWait";
import { DeliveryOrderFooterScope, DeliveryStageCardScope } from "../catalog/_components/OrderSummaryCard";
import { DeliveryPendenciesContext, DeliveryPendingDialog, OtherSectorPendencies, OtherSectorPendenciesAction, OtherSectorPendenciesDialog, OtherSectorPendenciesPanel, ReadyDeliveryScope, useDeliveryPendencies } from "./DeliveryPendencies";
import { ReceivedDeliveryScope, receivedOverviewRef } from "./ReceivedDelivery";
import { PreparingDeliveryScope, preparingOverviewRef } from "./PreparingDelivery";

type Queue = CatalogStage | "all" | "history" | "separacao";
type VisibleQueue = Exclude<Queue, "returning">;
function DeliveryPreparationTransfers({ children }: { children: React.ReactNode }) {
  const begin = useOrderQueueTransition();
  return <PreparationSentContext.Provider value={(order, protocol) => begin()({
    orderKey: order.kind === "catalog" ? `catalog:${order.requestId}` : `presencial:${order.pedidoId}`,
    destination: "preparing",
    protocol,
  })}>{children}</PreparationSentContext.Provider>;
}
import { OrderSearchBoundary } from "../operations/OrderSearchBoundary";
import { OrderSearchContext, OrderSearchVisibilityContext, useOrderSearchVisit } from "../operations/OrderSearchContext";
import { DeliveryOrderSearchResults } from "../operations/OrderSearchResults";

export default function CatalogReceptionPage({
  onBack,
  initialStage,
  initialQueue,
}: {
  onBack: () => void;
  initialStage?: CatalogStage;
  initialQueue?: Queue;
}) {
  const access = useOperatorAccess();
  const mobile = useIsMobile();
  if (!access.ready) return <p role="status">Carregando...</p>;
  if (!access.credential || !canReceiveCatalog(access.operator))
    return <p role="alert">Acesso não autorizado. Faça login novamente.</p>;
  return (
    <OrderSearchBoundary
      scope={{
        credential: access.credential,
        unit: "matriz",
        context: mobile ? "deliveryQueue" : "catalog",
        mode: "atendimento",
      }}
      title={sectorTitle}
      openFromShortcut
    >
      <CatalogReadingSurface>
        <main
          className={`flex ${operationalViewportClassName} flex-col overflow-hidden bg-[#fbfaf7] text-[#171717] dark:bg-background dark:text-foreground`}
        >
          <TrackingBoundary
            key={access.credential}
            audience="operator"
            className="flex min-h-0 flex-1 flex-col"
          >
            <Reception
              key={`${access.credential}:${initialStage ?? "received"}`}
              credential={access.credential}
              initialStage={initialStage}
              initialQueue={initialQueue}
              onBack={onBack}
            />
          </TrackingBoundary>
        </main>
      </CatalogReadingSurface>
    </OrderSearchBoundary>
  );
}

function Reception({
  credential,
  initialStage,
  initialQueue,
  onBack,
}: {
  credential: string;
  initialStage?: CatalogStage;
  initialQueue?: Queue;
  onBack: () => void;
}) {
  const visit = useOrderSearchVisit();
  const searchSession = useContext(OrderSearchContext);
  const queueVisible = useContext(OrderSearchVisibilityContext);
  const sector = useContext(OperationalSectorContext);
  const homeCards = useContext(HomeSectorCardsContext) && sector?.active === "delivery" && !visit;
  const headerSearchTarget = useContext(HomeSearchTargetContext);
  const { operator } = useOperatorAccess();
  const navigation = useContext(OperationalNavigationContext);
  const onSummaryChange = sector?.onSummaryChange;
  const [headerSearchOpen, setHeaderSearchOpen] = useState(false);
  const [terminalsOpen, setTerminalsOpen] = useState(false);
  const [otherQueuesOpen, setOtherQueuesOpen] = useState(false);
  const [otherPendenciesOpen, setOtherPendenciesOpen] = useState(false);
  const mobile = useIsMobile();
  const dedicatedMobile = homeCards && mobile;
  const inlineSearch = mobile && searchSession?.openInlineResult;
  const searchTerm = inlineSearch && headerSearchOpen ? (searchSession?.search ?? "").trim() : "";
  const headerSearchId = useId();
  const unit = "matriz";
  const showTerminals = hasOperationalRole(operator, ["gerente", "caixa", "delivery"], unit);
  const queueLayout = useOrderQueueLayout(receptionQueueViewStorageKey, "list");
  const scope = {
    credential,
    unit: "matriz",
    mode: "atendimento" as const,
    context: "delivery" as const,
  };
  const counts = useQuery(api.catalog.tracking.operatorDashboard, {
    credential,
    unit: "matriz",
    mode: "atendimento",
  });
  const pendencies = useDeliveryPendencies({ credential, unit });
  const receivedProblems = useQuery(receivedOverviewRef, { credential, unit });
  const preparingProblems = useQuery(preparingOverviewRef, { credential, unit });
  const { data: updates } = useOperationalQueueNotices(scope);
  const manualContacts = useManualOrderContacts({ credential, unit: "matriz" });
  const deliveryContacts =
    manualContacts?.orders.filter(
      (order) => order.deliveryQueue !== undefined,
    ) ?? [];
  const pendingConversations = deliveryContacts.filter(
    (order) => order.status === "pending" || order.status === "active",
  ).length;
  const destinationQueue = initialQueue ?? initialStage ?? "received";
  const [tab, setTab] = useState<VisibleQueue>(
    destinationQueue === "returning" ? "settlement" :
      destinationQueue === "accepted" ? "preparing" : destinationQueue,
  );
  const [sorts, setSorts] = useState<Partial<Record<VisibleQueue, OrderQueueOrder>>>({});
  const sortingEligible = tab === "received" || tab === "preparing" || tab === "ready" ||
    tab === "delivery" || tab === "completed";
  const sorting = useQuery(api.operations.dispatch.queueOrderOptions, tab === "delivery" ? { credential, unit, mode: "atendimento" } : "skip");
  const orderBy = sorts[tab] === "distance" && !sorting?.distance ? "arrival" : sorts[tab] ?? "arrival";
  const [, setPhone] = useState<string | null>(null);
  const phoneChanged = useCallback(
    (value: string | undefined) => setPhone(value ?? null),
    [],
  );
  const selectQueue = (requestedQueue: string) => {
    const value = requestedQueue === "returning" ? "settlement" : requestedQueue;
    if (
      ![
        ...stages.map(([stage]) => stage),
        "all",
        "history",
        "separacao",
      ].includes(value)
    )
      return;
    setPhone(null);
    setTab(value as VisibleQueue);
  };
  const updatedQueue = (value: string) =>
    updates?.queues.find((queue) => queue.value === value);
  const pendingReturns = updatedQueue("returning")?.count;
  const pendingSettlements = updatedQueue("settlement")?.count;
  const stageCount = (value: (typeof stages)[number][0]) =>
    value === "settlement"
      ? pendingReturns == null || pendingSettlements == null ? undefined : pendingReturns + pendingSettlements
      : value === "delivery"
      ? updatedQueue(value)?.count
      : counts?.[value];
  const extraPreparingProblems = preparingProblems?.reduce((total, row) => {
    const central = new Set(pendencies.orderContext?.byOrder.get(row.key)?.map(entry => entry.key));
    return total + row.ids.filter(id => !central.has(id)).length;
  }, 0) ?? 0;
  const pendingCount = (value: string) => pendencies.count(value) +
    (value === "received" ? receivedProblems?.count ?? 0 : value === "preparing" ? extraPreparingProblems : 0);
  const hasPendingConversation = (value: string) =>
    deliveryContacts.some((order) => order.deliveryQueue === value ||
      (value === "settlement" && order.deliveryQueue === "returning"));
  const groups: OperationalQueueGroup[] = [
    {
      label: "Etapas",
      options: stages.map(([value, label, stage]) => ({
        value,
        label,
        stage,
        count: stageCount(value),
        pendingCount: pendingCount(value),
        unread: Boolean(
          updatedQueue(value)?.unread || hasPendingConversation(value) ||
          (value === "settlement" && updatedQueue("returning")?.unread),
        ),
      })),
    },
    {
      label: "Setor",
      options:
        updatedQueue("separacao")?.available === true
          ? [
              {
                value: "separacao",
                label: "Separação",
                count: counts?.separation,
                unread: Boolean(
                  updatedQueue("separacao")?.unread ||
                  hasPendingConversation("separacao"),
                ),
              },
            ]
          : [],
    },
    {
      label: "Consultas",
      options: [
        {
          value: "all",
          label:
            pendingConversations > 0
              ? `Todos · ${pendingConversations} a responder`
              : "Todos",
          count: null,
          unread: pendingConversations > 0,
        },
        {
          value: "history",
          label: "Histórico",
          count: null,
          unread: Boolean(
            updatedQueue("history")?.unread ||
            hasPendingConversation("history"),
          ),
        },
      ],
    },
  ];
  const currentQueue = groups.flatMap(group => group.options).find(option => option.value === tab);
  const currentQueueSummary = currentQueue && (currentQueue.count == null
    ? currentQueue.label : `${currentQueue.label} · ${currentQueue.count}`);
  useEffect(() => {
    if (!visit && currentQueueSummary) onSummaryChange?.("delivery", currentQueueSummary);
  }, [visit, currentQueueSummary, onSummaryChange]);
  const conversationFor = (value: string, header = false) => {
    const option = groups
      .flatMap((group) => group.options)
      .find((item) => item.value === value);
    const selection: StageConversationSelection =
      value === "separacao"
        ? { kind: "production", origin: "catalog", sector: "atendimento" }
        : value === "ready" || value === "delivery" || value === "returning" || value === "settlement" || value === "completed"
          ? { kind: "journey", view: value }
          : {
              kind: "catalog",
              view: value as Extract<
                StageConversationSelection,
                { kind: "catalog" }
              >["view"],
            };
    return (
      <OperationalStageConversations
        credential={credential}
        unit="matriz"
        selection={selection}
        label={option?.label ?? "Delivery"}
        disabled={!header && option?.count === 0}
        whatsapp={header ? {
          onStartOrder: navigation ? () => navigation.navigate("venda") : undefined,
          onConfigure: hasOperationalRole(operator, ["gerente"], unit) && navigation?.openReceivingSettings
            ? () => navigation.openReceivingSettings?.(unit, "whatsapp") : undefined,
        } : undefined}
        pending={
          value === "all"
            ? pendingConversations > 0
            : hasPendingConversation(value)
        }
        className="text-current"
      />
    );
  };
  const searchToggle = (
    <OperationalOrderSearchToggle
      open={headerSearchOpen}
      controls={headerSearchId}
      onToggle={() => {
        if (headerSearchOpen && inlineSearch) searchSession?.close();
        setHeaderSearchOpen(!headerSearchOpen);
      }}
      className={homeCards ? "text-current hover:bg-white/10 hover:text-current" :
        mobile ? `${operationalStageGridActionClassName} [&_svg]:size-6!` : undefined}
    />
  );
  return (
    <OrderQueueTransitionBoundary
      credential={credential}
      unit={unit}
      stage={tab}
      stageAliases={{ returning: "settlement" }}
      queues={stages.map(([value, label]) => ({
        value, label,
        count: stageCount(value),
        available: updatedQueue(value)?.available ?? true,
      }))}
      onNavigate={selectQueue}
    >
      <DeliveryPreparationTransfers>
          {homeCards && headerSearchTarget && createPortal(searchToggle, headerSearchTarget)}
          <ReceptionQueuePresentation enabled={tab !== "separacao"} mobilePreparing={mobile && tab === "preparing"} mobileReady={mobile && tab === "ready"}>
            <OperationalPageHeader
              inlineHome={!visit}
              showHelpSearch={false}
              home={!visit}
              title={sectorTitle}
              unit="matriz"
              onBack={onBack}
              backLabel={visit ? "Voltar à pesquisa" : undefined}
              navigationActions={
                <OperationalSectionNavigation
                  unit={unit}
                  contextOnly={dedicatedMobile}
                  helpSearchInMenu
                  menuTitle={sectorTitle}
                  deliveryPendencies={{
                    count: pendencies.other.length,
                    unseen: pendencies.hasNew,
                    presentation: mobile ? "shortcut" : "menu",
                    content: (close) => (
                      <OtherSectorPendencies items={pendencies.other} onView={pendencies.markViewed} onOpen={(entry) => {
                        close();
                        pendencies.open([entry]);
                      }} />
                    ),
                  }}
                  menuContext={currentQueue?.label}
                  conversations={conversationFor(tab, true)}
                  actions={mobile ? undefined : searchToggle}
                  menuContent={(close) => (
                    <>
                      {mobile && (
                        <Button
                          type="button"
                          variant="ghost"
                          className={operationalMenuRowClassName}
                          onClick={() => {
                            close();
                            setOtherQueuesOpen(true);
                          }}
                        >
                          <ListFilter aria-hidden="true" /> Outras filas
                        </Button>
                      )}
                      {dedicatedMobile && !isManagerRole(operator?.role) &&
                        hasOperationalRole(operator, ["atendente", "gerente"], unit) && (
                          <OtherSectorPendenciesAction count={pendencies.other.length} onClick={() => {
                            close();
                            setOtherPendenciesOpen(true);
                          }} />
                        )}
                      {tab !== "separacao" && (
                        <OrderQueueViewControl
                          presentation="menu"
                          view={queueLayout.view}
                          onViewChange={(value) => {
                            queueLayout.chooseView(value);
                            close();
                          }}
                        />
                      )}
                      {sortingEligible && <OrderQueueOrdering order={orderBy} distance={tab === "delivery" && Boolean(sorting?.distance)}
                        choose={(value) => {
                          setSorts((current) => ({ ...current, [tab]: value }));
                          close();
                        }} />}
                      {showTerminals && (
                        <TerminalWorkspaceControl presentation="menu" onOpen={() => {
                          close();
                          setTerminalsOpen(true);
                        }} />
                      )}
                      <CourierPeriodsControl
                        scope={{ credential, unit }}
                        presentation="menu"
                      />
                    </>
                  )}
                />
              }
              queueControl={
                dedicatedMobile ? (
                  <OperationalStageGrid options={groups[0].options} value={tab} onChange={selectQueue} home />
                ) : mobile ? (
                  <OtherSectorPendenciesPanel
                    items={pendencies.other}
                    unseen={pendencies.hasNew}
                    onView={pendencies.markViewed}
                    onOpen={(entry) => pendencies.open([entry])}
                  >
                    {(trigger) => (
                      <OperationalStageGrid
                        options={groups[0].options}
                        value={tab}
                        onChange={selectQueue}
                        pendenciesAction={trigger}
                        searchAction={homeCards && headerSearchTarget ? null : searchToggle}
                        home={homeCards}
                      />
                    )}
                  </OtherSectorPendenciesPanel>
                ) : (
                  <OperationalQueuePicker
                    title={sectorTitle}
                    presentation="inline"
                    highlightActive
                    value={tab}
                    groups={groups}
                    onChange={selectQueue}
                    renderOptionAction={conversationFor}
                  />
                )
              }
            />
            {inlineSearch && headerSearchOpen && (
              <div className="mx-auto w-full max-w-2xl shrink-0 px-3 pt-2">
                <OperationalOrderSearch
                  id={headerSearchId}
                  value={searchSession?.search ?? ""}
                  onChange={() => {}}
                  onClose={() => setHeaderSearchOpen(false)}
                />
              </div>
            )}
            <div hidden={Boolean(searchTerm)} className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] ${mobile && ["preparing", "ready"].includes(tab) ? "[&_section:has([data-preparing-order-card])]:bg-transparent [&_section:has([data-preparing-order-card])]:px-1 dark:[&_section:has([data-preparing-order-card])]:bg-transparent" : ""}`}>
              <OperationalOrderSearchDisplay
                open={!inlineSearch && headerSearchOpen}
                id={headerSearchId}
                onClose={() => setHeaderSearchOpen(false)}
              >
              <OrderSearchVisibilityContext.Provider value={queueVisible && !searchTerm}>
              <ReceivedQueueClock active={tab === "received"} mobileSummary={mobile}>
              <DeliveryOrderFooterScope.Provider value={stages.some(([stage]) => stage === tab)}>
              <DeliveryStageCardScope.Provider value={mobile && tab === "delivery"}>
              <DeliveryPendenciesContext.Provider value={pendencies.orderContext}>
              <ReadyDeliveryScope.Provider value={tab === "ready"}>
              <PreparingDeliveryScope.Provider value={tab === "preparing" ? {
                scope: { credential, unit },
                byOrder: new Map(preparingProblems?.map(row => [row.key, row])),
              } : null}>
              <ReceivedDeliveryScope.Provider value={tab === "received" ? {
                scope: { credential, unit },
                byOrder: new Map(receivedProblems?.orders.map(row => [row.key, row])),
              } : null}>
              <TrackingBoundary key={tab} audience="operator">
                {tab === "separacao" ? (
                  <CatalogWorkPanel
                    sector="atendimento"
                    onExit={() => setTab("received")}
                    noticeScope={scope}
                    embedded
                  />
                ) : tab === "ready" ||
                  tab === "delivery" ||
                  tab === "settlement" ||
                  tab === "completed" ? (
                  <ServiceJourneyQueue
                    key={tab}
                    scope={scope}
                    stage={tab}
                    orderBy={sortingEligible ? orderBy : undefined}
                    returnPendingAfterLastDelivery={stageCount("delivery") === 0 && (stageCount("settlement") ?? 0) > 0}
                    pendingReturns={pendingReturns ?? undefined}
                    pendingSettlements={pendingSettlements ?? undefined}
                    showCourierPeriods={false}
                    noticeScope={scope}
                  />
                ) : (
                  <CatalogReceptionPanel
                    embedded
                    includePdvInitial
                    orderBy={orderBy === "distance" ? "arrival" : orderBy}
                    noticeScope={scope}
                    queue={tab}
                    onPhoneChange={phoneChanged}
                    showSeparationShortcut={false}
                    view={
                      tab === "received"
                        ? undefined
                        : tab === "preparing"
                          ? "preparing"
                          : tab
                    }
                    title={
                      tab === "all"
                        ? "Todos os pedidos"
                        : tab === "history"
                          ? "Histórico"
                          : stages.find(([value]) => value === tab)?.[1]
                    }
                  />
                )}
              </TrackingBoundary>
              </ReceivedDeliveryScope.Provider>
              </PreparingDeliveryScope.Provider>
              </ReadyDeliveryScope.Provider>
              </DeliveryPendenciesContext.Provider>
              </DeliveryStageCardScope.Provider>
              </DeliveryOrderFooterScope.Provider>
              </ReceivedQueueClock>
              </OrderSearchVisibilityContext.Provider>
              </OperationalOrderSearchDisplay>
            </div>
            {inlineSearch && searchTerm && (
              <div key={searchTerm} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
                <DeliveryOrderSearchResults
                  scope={{ credential, unit, context: "deliveryQueue", mode: "atendimento" }}
                  search={searchTerm}
                  activeQueue={tab}
                  onOpen={(entry) => inlineSearch(entry, tab)}
                />
              </div>
            )}
            {mobile ? (
              <OperationalQueuePicker
                title={sectorTitle}
                presentation="inline"
                value={tab}
                groups={groups.slice(1)}
                onChange={selectQueue}
                renderOptionAction={conversationFor}
                openFromMenu={{ open: otherQueuesOpen, onOpenChange: setOtherQueuesOpen }}
              />
            ) : (
              <OperationalStageFooter
                value={tab}
                options={groups[0].options}
                onChange={selectQueue}
              />
            )}
            {showTerminals && terminalsOpen && (
              <TerminalWorkspaceControl presentation="dialog" scope={{ credential, unit }}
                onClose={() => setTerminalsOpen(false)} />
            )}
            {otherPendenciesOpen && (
              <OtherSectorPendenciesDialog items={pendencies.other} onView={pendencies.markViewed}
                onClose={() => setOtherPendenciesOpen(false)}
                onOpen={(entry) => {
                  setOtherPendenciesOpen(false);
                  pendencies.open([entry]);
                }} />
            )}
            {pendencies.dialog && (
              <DeliveryPendingDialog scope={{ credential, unit }} manager={isManagerRole(operator?.role ?? "")} readyReview={tab === "ready"} {...pendencies.dialog} />
            )}
          </ReceptionQueuePresentation>
      </DeliveryPreparationTransfers>
    </OrderQueueTransitionBoundary>
  );
}
