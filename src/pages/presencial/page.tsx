import { OrderQueueTransitionBoundary } from "../operations/OrderQueueTransition";
import { OrderQueueOrdering, type BasicOrderQueueOrder } from "../operations/OrderQueueOrdering";
import { OrderItemDetailLabel } from "../catalog/_components/OrderItemDetailText";
import {
  formatItemQuantity,
  formatItemCount,
} from "@/pages/catalog/_components/catalogQuantityPresentation";
import { OrderActivityTimeline as Events } from "./OrderActivityTimeline";
import { AuthorizedOrderFinancialHistory } from "../operations/OrderFinancialHistory";
import { ChronologicalHistory } from "../operations/OperationalHistory";
import { retainedQueueRows } from "../operations/retainedQueueRows";
import {
  operationalQueueStatus,
  visibleOperationalStatus,
} from "../dashboard/_components/operationalQueuePresentation";
import { retainedPresencialRef } from "../operations/retainedOrderReferences";
import { OrderDraftResume } from "../operations/OrderDraftResume";
import { OrderQueueGrid } from "../catalog/_components/OrderQueueLayout";
import { OrderCardStatus } from "../catalog/_components/ServiceCommunication";
import { OrderPreparationControl } from "../operations/OrderPreparationControl";
import { PaperPreparationChecklist } from "../operations/PaperPreparationChecklist";
import {
  OrderQueueViewControl,
  useOrderQueueLayout,
  TableQueuePresentation,
  tableQueueViewStorageKey,
} from "../catalog/_components/OrderQueueLayout";
import { OrderFulfillmentControl } from "../operations/OrderFulfillmentControl";
import { OrderPaymentDetails } from "../operations/OrderPaymentDetails";
import { operationalViewportClassName } from "@/pages/dashboard/_components/OperationalViewport";
import { OrderConferencePrimary } from "../operations/OrderConferenceBoard";
import { OrderConferenceHistory } from "../operations/OperationalTimelines";
import {
  isManagerRole,
  hasOperationalRole,
} from "@/convex/auth/rolePermissions";
import { OperationalItemCard } from "../catalog/_components/OperationalItemCard";
import { OperationalPageHeader } from "@/pages/dashboard/_components/OperationalPageHeader";
import { OperationalSectorContext } from "@/pages/dashboard/_components/OperationalSectorSwitcher";
import { createPortal } from "react-dom";
import { ListFilter } from "lucide-react";
import { HomeSearchTargetContext, HomeSectorCardsContext, OperationalHomeRoutineGrid } from "@/pages/dashboard/_components/OperationalHome";
import { OperationalStageFooter } from "@/pages/dashboard/_components/OperationalStageFooter";
import { OperationalQueuePicker } from "../dashboard/_components/OperationalQueuePicker";
import {
  useOperationalQueueNotices,
  useQueueRowsViewed,
} from "../dashboard/_lib/useOperationalQueueNotices";
import { useContext, useEffect, useId, useState } from "react";
import { FolderOpen, Map, ReceiptText, Settings2, UtensilsCrossed } from "lucide-react";
import { operationalMenuRowClassName } from "../dashboard/_components/OperationalMenuSection";
import { DineInAdministration } from "../operations/DineInAdministration";
import { DineInInboxButton } from "../operations/DineInInbox";
import { OperationalSectionNavigation } from "../dashboard/_components/OperationalSectionNavigation";
import { AdministrativeArrivalSlot } from "../dashboard/_components/AdministrativeArrivalPlacement";
import { OrderChanges, OrderChangeHistory } from "../operations/OrderChanges";
import { OrderActionsMenu } from "../operations/OrderActionsMenu";
import { OrderSectionActions } from "../operations/OrderSectionActions";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import type { Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { Button } from "@/components/ui/button";
import { CatalogReadingSurface } from "../catalog/page";
import { TrackingBoundary } from "../catalog/_components/OrderTracking";
import {
  OrderSummaryCard,
  OperationalOrderHeading,
  useOrderItemsProvided,
} from "../catalog/_components/OrderSummaryCard";
import {
  PresencialOrderItemsSection,
  PresencialOrderObservation,
} from "../catalog/_components/OrderItemsPreview";
import { OperationalAccountPayment } from "../operations/OperationalAccountPayment";
import { OperationalStageConversations } from "../catalog/_components/OperationalStageConversations";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import {
  OperationalOrderSearch,
  OperationalOrderSearchToggle,
} from "../catalog/_components/OperationalOrderSearch";
import { OperationalOrderContact } from "../catalog/_components/OperationalOrderContact";
import { ProductionPrintControl } from "../operations/ProductionPrintControl";
import { useManualOrderContacts } from "../catalog/_components/useManualOrderContacts";
import { OrderItemCard } from "../catalog/_components/OrderItemCard";
import { TablesPanel } from "./TablesPanel";
import { OperationalTableIdentity } from "../catalog/_components/OperationalTableIdentity";

import { BasketHistory } from "../operations/BasketControl";
import { tableBack, type TableScreen } from "./tableNavigation";
import { BalcaoOrderConfirmation } from "./BalcaoOrderConfirmation";
import { CounterOrderReadyAction } from "../operations/CounterOrderReadyAction";
import type {
  PresencialSection,
  PresencialStage,
} from "../dashboard/_lib/orderNavigation";
import { formatCheckoutMoney } from "../catalog/_components/checkoutPayment";
import {
  catalogReadingTextClassName,
  catalogProductDescriptionToneClassName,
} from "../catalog/_components/CatalogChoicePrimitives";

type Scope = { credential: string; unit: string };
type View = "balcao" | "mesa" | "history" | PresencialStage;
type Detail = FunctionReturnType<typeof api.venda.presencial.detail>;
const statusLabels: Record<string, string> = {
  aberto: "Aberto",
  enviado_producao: "Aguardando produção",
  em_producao: "Em produção",
  pronto: "Pronto",
  entregue: "Entregue",
  pago: "Pago",
  cancelado: "Cancelado",
  reaberto: "Reaberto",
  aguardando: "Aguardando",
};
const money = (value: number) => formatCheckoutMoney(Math.round(value * 100));
function modality(value: string, table?: number, area?: string) {
  return value === "mesa"
    ? table === undefined
      ? "Mesa"
      : area
        ? `${area === "salao" ? "Salão" : "Calçada"} ${String(table).padStart(2, "0")}`
        : `Mesa ${table}`
    : value === "retirada"
      ? "Retirada"
      : "Consumo no local";
}

import { OrderSearchBoundary } from "../operations/OrderSearchBoundary";
import { useOrderSearchVisit } from "../operations/OrderSearchContext";
import {
  OrderTransferBoundary,
  TransferOriginBoundary,
} from "../operations/OrderTransferControl";
export default function PresencialPage({
  onBack,
  onStartSale,
  initialView = "balcao",
  initialStage,
  initialSection,
}: {
  onBack: () => void;
  onStartSale: () => void;
  initialView?: View;
  initialStage?: PresencialStage;
  initialSection?: PresencialSection;
}) {
  const access = useOperatorAccess();
  const visit = useOrderSearchVisit();
  const unit = visit?.unit ?? access.operator?.units.find((value) => value !== "*") ?? "matriz";
  if (!access.ready) return <p role="status">Carregando...</p>;
  if (
    !access.credential ||
    !access.operator ||
    !hasOperationalRole(
      access.operator,
      ["gerente", "atendente", "caixa"],
      unit,
    ) ||
    !access.operator.units.length
  )
    return <p role="alert">Acesso não autorizado. Faça login novamente.</p>;
  return (
    <OrderTransferBoundary>
      <CatalogReadingSurface>
        <Presencial
          key={JSON.stringify([
            access.credential,
            unit,
            initialStage ?? initialView,
            initialStage ? initialSection : undefined,
          ])}
          scope={{ credential: access.credential, unit }}
          onBack={onBack}
          onStartSale={onStartSale}
          initialView={initialStage ?? initialView}
          initialSection={initialStage || visit ? initialSection : undefined}
          manager={isManagerRole(access.operator.role)}
        />
      </CatalogReadingSurface>
    </OrderTransferBoundary>
  );
}

function Presencial({
  scope,
  onBack,
  onStartSale,
  initialView,
  initialSection,
  manager,
}: {
  scope: Scope;
  onBack: () => void;
  onStartSale: () => void;
  initialView: View;
  initialSection?: PresencialSection;
  manager: boolean;
}) {
  const visit = useOrderSearchVisit();
  const [view, setView] = useState<View>(initialView);
  const sector = useContext(OperationalSectorContext);
  const homeCards = useContext(HomeSectorCardsContext) && sector?.embedded && !visit;
  const headerSearchTarget = useContext(HomeSearchTargetContext);
  const onSummaryChange = sector?.onSummaryChange;
  const embedded = sector?.embedded && !visit;
  const [sorts, setSorts] = useState<Partial<Record<View, BasicOrderQueueOrder>>>({});
  const orderBy = view !== "mesa" && view !== "history" ? sorts[view] ?? "arrival" : undefined;
  const [section, setSection] = useState(initialSection);
  const [selected, setSelected] = useState<Id<"pedidos"> | null>(
    visit?.order.kind === "presencial" ? visit.order.pedidoId : null,
  );
  const [selectedCursor, setSelectedCursor] = useState<string | null>(null);
  const [selectedTableTitle, setSelectedTableTitle] = useState("");
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [otherQueuesOpen, setOtherQueuesOpen] = useState(false);
  const searchId = useId();
  const queueLayout = useOrderQueueLayout();
  const servedLayout = useOrderQueueLayout(tableQueueViewStorageKey, "list");
  const tableLayout = useOrderQueueLayout("alvorada_table_map_view", "grid");
  const [tableScreen, setTableScreen] = useState<TableScreen>({ kind: "home" });
  const tableNavigation = useQuery(
    api.venda.mesas.tables,
    view === "mesa" && tableScreen.kind === "comanda" ? scope : "skip",
  );
  const tableGroup =
    tableScreen.kind === "comanda"
      ? (tableNavigation?.groups.find((group) =>
          group.includes(tableScreen.key),
        ) ?? [tableScreen.key])
      : [];
  const returnToTable = tableNavigation?.comandas.filter((account) =>
    tableGroup.includes(account.tableKey),
  ).length;
  const filtered = [
    "open",
    "preparing",
    "ready",
    "delivered",
    "served",
    "completed",
  ].includes(view);
  const filterLabel =
    view === "open"
      ? "Abertos"
      : view === "preparing"
        ? "Em preparo"
        : view === "delivered"
          ? "Entregues"
          : view === "served"
            ? "Servidos"
            : view === "completed"
              ? "Concluídos"
              : "Prontos";
  const tabs = [
    ["balcao", "Balcão"],
    ["mesa", "Mesas"],
    ["open", "Abertos"],
    ["preparing", "Em preparo"],
    ["ready", "Prontos"],
    ["delivered", "Entregues"],
    ["served", "Servidos"],
    ["completed", "Concluídos"],
    ["history", "Histórico"],
  ] as const;
  const currentTabLabel = tabs.find(([key]) => key === view)?.[1];
  useEffect(() => {
    if (!visit && currentTabLabel) onSummaryChange?.(sector?.active === "mesas" ? "mesas" : "presencial", currentTabLabel);
  }, [visit, currentTabLabel, onSummaryChange, sector?.active]);
  const notices = useOperationalQueueNotices({
    ...scope,
    context: "presencial",
    section:
      section ?? (view === "mesa" || view === "balcao" ? view : undefined),
  });
  const manualContacts = useManualOrderContacts(scope);
  const queueOptions = tabs
    .filter(
      ([value]) =>
        !(section === "mesa" && value === "delivered") &&
        !(section === "balcao" && value === "served"),
    )
    .map(([value, label]) => {
      const notice = notices.data?.queues.find(
        (queue) => queue.value === value,
      );
      return {
        value,
        label,
        count:
          value === "completed" || value === "mesa"
            ? null
            : (notice?.count ?? (value === "history" ? null : undefined)),
        unread:
          (notice?.unread ?? false) ||
          Boolean(
            manualContacts?.orders.some(
              (order) => order.presencialQueue === value,
            ),
          ),
      };
    });
  const chooseQueue = (value: string) => {
    if (!tabs.some(([key]) => key === value)) return;
    setSelected(null);
    setSelectedTableTitle("");
    setSelectedCursor(null);
    setTableScreen({ kind: "home" });
    if (value === "served") setSection("mesa");
    else if (value === "delivered") setSection("balcao");
    else if (
      ["open", "preparing", "ready", "completed"].includes(value) &&
      (view === "mesa" ||
        view === "balcao" ||
        view === "served" ||
        view === "delivered")
    )
      setSection(view === "mesa" || view === "served" ? "mesa" : "balcao");
    else if (["balcao", "mesa", "history"].includes(value))
      setSection(undefined);
    setView(value as View);
  };
  const conversations = (queue: View, label: string) => (
    <OperationalStageConversations
      credential={scope.credential}
      unit={scope.unit}
      selection={{
        kind: "presencial",
        view: queue,
        ...(filtered && queue === view && section ? { section } : {}),
      }}
      label={label}
      className="text-current hover:bg-white/10 hover:text-current"
      pending={Boolean(
        manualContacts?.orders.some((order) => order.presencialQueue === queue),
      )}
    />
  );
  const stageSection =
    section ??
    (view === "mesa" || view === "served"
      ? "mesa"
      : view === "balcao" || view === "delivered"
        ? "balcao"
        : undefined);
  const stageSequence = [
    "open",
    "preparing",
    "ready",
    ...(stageSection
      ? [stageSection === "mesa" ? "served" : "delivered", "completed"]
      : []),
  ];
  const stageOptions = stageSequence.flatMap((value) => {
    const option = queueOptions.find((option) => option.value === value);
    return option ? [option] : [];
  });
  const contextTitle =
    stageSection === "mesa"
      ? "Mesas"
      : stageSection === "balcao"
        ? "Balcão"
        : "Presencial";
  const accountTitle =
    view === "mesa" &&
    (tableScreen.kind === "table" ||
      tableScreen.kind === "comanda" ||
      tableScreen.kind === "open")
      ? `Mesa ${Number(tableScreen.key.split(":")[1])}`
      : view === "served" && selected
        ? selectedTableTitle
        : "";
  const showFormat =
    view !== "mesa" || !["settings", "open"].includes(tableScreen.kind);
  const mapFormat = view === "mesa" && tableScreen.kind === "home";
  const queueFormat = view === "served" ? servedLayout : queueLayout;
  const changeSearch = (value: string) => {
    setSearch(value);
    setSelected(null);
    setSelectedCursor(null);
    setTableScreen({ kind: "home" });
  };
  const closeSearch = () => {
    setSearch("");
    setSearchOpen(false);
  };
  return (
    <OrderQueueTransitionBoundary
      credential={scope.credential}
      unit={scope.unit}
      stage={view === "balcao" ? "open" : view}
      contextKey={`${section ?? ""}:${search}`}
      queues={queueOptions.map((q) => ({
        ...q,
        available: notices.data?.queues.find((n) => n.value === q.value)
          ?.available,
      }))}
      onNavigate={chooseQueue}
    >
      <OrderSearchBoundary
        scope={{
          ...scope,
          mode: "atendimento",
          context: stageSection ?? "presencial",
        }}
        title={contextTitle}
      >
        <TableQueuePresentation enabled={view === "served"}>
          <main
            className={`flex ${operationalViewportClassName} flex-col overflow-hidden bg-background text-foreground`}
          >
            <OperationalPageHeader
              inlineHome={!visit}
              requestTabs
              home={
                !visit &&
                !(view === "served" && selected) &&
                !(view === "mesa" && tableScreen.kind !== "home")
              }
              title={accountTitle || contextTitle}
              unit={scope.unit}
              navigationActions={
                <OperationalSectionNavigation
                  unit={scope.unit}
                  menuTitle={contextTitle}
                  menuContext={accountTitle || queueOptions.find((option) => option.value === view)?.label}
                  conversations={conversations(
                    view,
                    filtered ? filterLabel : contextTitle,
                  )}
                  actions={
                    <>
                      {!accountTitle && !embedded && (
                        <OperationalOrderSearchToggle
                          open={searchOpen}
                          controls={searchId}
                          onToggle={() =>
                            searchOpen ? closeSearch() : setSearchOpen(true)
                          }
                        />
                      )}
                    </>
                  }
                  menuContent={(close) => (
                    <>
                      {homeCards && !accountTitle && (
                        <Button type="button" variant="ghost" className={operationalMenuRowClassName}
                          onClick={() => { close(); setOtherQueuesOpen(true); }}>
                          <ListFilter aria-hidden="true" /> Outras filas
                        </Button>
                      )}
                      {!accountTitle && embedded && !headerSearchTarget && (
                        <OperationalOrderSearchToggle open={searchOpen} controls={searchId} onToggle={() => {
                          close();
                          if (searchOpen) closeSearch();
                          else setSearchOpen(true);
                        }} />
                      )}
                      {stageSection === "mesa" && (
                          <Button
                            type="button"
                            variant="ghost"
                            aria-current={view === "mesa" ? "page" : undefined}
                            className={operationalMenuRowClassName}
                            onClick={() => {
                              close();
                              closeSearch();
                              chooseQueue("mesa");
                            }}
                          >
                            <Map
                              aria-hidden="true"
                              className="size-5 shrink-0"
                            />
                            Mapa de mesas
                          </Button>
                      )}
                      <DineInInboxButton />
                      <DineInAdministration unit="matriz" />
                      {stageSection === "mesa" && (
                          <Button
                            type="button"
                            variant="ghost"
                            aria-current={
                              view === "served" ? "page" : undefined
                            }
                            className={operationalMenuRowClassName}
                            onClick={() => {
                              close();
                              closeSearch();
                              chooseQueue("served");
                            }}
                          >
                            <UtensilsCrossed
                              aria-hidden="true"
                              className="size-5 shrink-0"
                            />
                            Servidos
                          </Button>
                      )}
                      {view === "mesa" && (
                        <>
                          {(tableScreen.kind === "table" ||
                            tableScreen.kind === "comanda") && (
                            <Button
                              type="button"
                              variant="ghost"
                              className={operationalMenuRowClassName}
                              onClick={() => {
                                close();
                                setTableScreen({
                                  kind: "open",
                                  key: tableScreen.key,
                                });
                              }}
                            >
                              <FolderOpen aria-hidden="true" className="size-5 shrink-0" />
                              Abrir outra ficha
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            className={operationalMenuRowClassName}
                            onClick={() => {
                              close();
                              setTableScreen({ kind: "settings" });
                            }}
                          >
                            <Settings2 aria-hidden="true" className="size-5 shrink-0" />
                            {manager ? "Configurar mesas" : "Agrupar mesas"}
                          </Button>
                        </>
                      )}
                      {orderBy && !accountTitle && (
                        <OrderQueueOrdering order={orderBy} distance={false} choose={(value) => {
                          if (value === "distance") return;
                          setSelected(null);
                          setSelectedCursor(null);
                          setSorts(current => ({ ...current, [view]: value }));
                          close();
                        }} />
                      )}
                      {showFormat && (
                        <OrderQueueViewControl
                          presentation="menu"
                          view={mapFormat ? tableLayout.view : queueFormat.view}
                          onViewChange={(value) => {
                            (mapFormat ? tableLayout : queueFormat).chooseView(value);
                            close();
                          }}
                        />
                      )}
                    </>
                  )}
                  relatedMenuContent={(close) => (
                    <Button
                        type="button"
                        variant="ghost"
                        className={operationalMenuRowClassName}
                        onClick={() => {
                          close();
                          onStartSale();
                        }}
                      >
                        <ReceiptText
                          aria-hidden="true"
                          className="size-5 shrink-0"
                        />
                        Novo atendimento no PDV
                    </Button>
                  )}
                />
              }
              queueControl={
                accountTitle ? undefined : (<>
                  {embedded && !homeCards && (
                    <OperationalHomeRoutineGrid label="Rotinas do Presencial" options={[
                      { label: "Balcão", icon: ReceiptText, count: queueOptions.find(option => option.value === "balcao")?.count,
                        selected: view === "balcao" || section === "balcao", onClick: () => chooseQueue("balcao") },
                      { label: "Mesas", icon: UtensilsCrossed, selected: view === "mesa" || section === "mesa",
                        onClick: () => chooseQueue("mesa") },
                    ]} />
                  )}
                  <OperationalQueuePicker
                    title={contextTitle}
                    presentation="inline"
                    openFromMenu={homeCards ? { open: otherQueuesOpen, onOpenChange: setOtherQueuesOpen } : undefined}
                    value={view}
                    selectedLabel={
                      filtered
                        ? filterLabel
                        : view === "mesa"
                          ? "Mapa de mesas"
                          : view === "balcao"
                            ? "Todos do balcão"
                            : undefined
                    }
                    onChange={chooseQueue}
                    groups={[
                      {
                        label: "Atendimento",
                        options: queueOptions.slice(0, 2).map((option) => ({
                          ...option,
                          label:
                            option.value === "mesa"
                              ? "Mapa de mesas"
                              : "Todos do balcão",
                        })),
                      },
                      {
                        label: "Etapas",
                        options: queueOptions
                          .slice(2)
                          .filter((option) => option.value !== "history"),
                      },
                      {
                        label: "Consultas",
                        options: queueOptions.filter(
                          (option) => option.value === "history",
                        ),
                      },
                    ]}
                  />
                </>)
              }
              onBack={
                visit?.onBack ??
                (view === "served" && selected
                  ? () => {
                      setSelected(null);
                      setSelectedTableTitle("");
                    }
                  : view === "mesa" && tableScreen.kind !== "home"
                    ? () =>
                        setTableScreen(
                          tableScreen.kind === "comanda" &&
                            (returnToTable ?? 0) <= 1
                            ? { kind: "home" }
                            : tableBack(tableScreen),
                        )
                    : view === "served"
                      ? () => {
                          closeSearch();
                          chooseQueue("mesa");
                        }
                      : onBack)
              }
              backLabel={
                visit
                  ? "Voltar à pesquisa"
                  : view === "served" && selected
                    ? "Voltar para Servidos"
                    : (view === "mesa" && tableScreen.kind !== "home") ||
                        view === "served"
                      ? "Voltar para Mesas"
                      : "Voltar ao Centro de Operações"
              }
            />
            {!accountTitle && (
              <AdministrativeArrivalSlot
                label={stageSection ? "A corrigir" : "Pendências"}
                sector={stageSection ? contextTitle : undefined}
              />
            )}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-6">
              <div className="mx-auto w-full max-w-2xl space-y-3 pt-2">
                {homeCards && headerSearchTarget && !accountTitle && createPortal(
                  <OperationalOrderSearchToggle open={searchOpen} controls={searchId}
                    className="text-current hover:bg-white/10 hover:text-current"
                    onToggle={() => searchOpen ? closeSearch() : setSearchOpen(true)} />,
                  headerSearchTarget,
                )}
                {searchOpen && !accountTitle && (
                  <OperationalOrderSearch
                    id={searchId}
                    arrivalSlot={false}
                    value={search}
                    label={
                      stageSection === "mesa"
                        ? "Mesa, cliente ou pedido"
                        : undefined
                    }
                    onChange={changeSearch}
                    onClose={closeSearch}
                  />
                )}
                <TrackingBoundary
                  key={`${view}:${section ?? "all"}:${view === "mesa" ? "map" : search}`}
                  audience="operator"
                >
                  <>
                    {view === "mesa" ? (
                      <TablesPanel
                        pageHeadingProvided
                        scope={scope}
                        search={search}
                        manager={manager}
                        screen={tableScreen}
                        navigate={setTableScreen}
                        onStartSale={onStartSale}
                        layout={tableLayout.view}
                        renderEvents={(pedidoId) => (
                          <Events scope={scope} pedidoId={pedidoId} />
                        )}
                      />
                    ) : null}
                    {view !== "mesa" && (
                      <OrderList
                        key={`${view}:${section ?? ""}:${orderBy ?? ""}:${search}`}
                        scope={scope}
                        orderBy={orderBy}
                        search={search}
                        view={view}
                        section={section}
                        selected={selected}
                        selectedCursor={selectedCursor}
                        onSelect={(id, cursor, title) => {
                          setSelected(id);
                          setSelectedCursor(cursor);
                          setSelectedTableTitle(title ?? "");
                        }}
                      />
                    )}
                  </>
                </TrackingBoundary>
              </div>
            </div>
            {!(homeCards && sector?.active === "presencial") && view !== "mesa" && view !== "served" && (
              <OperationalStageFooter
                value={view === "balcao" ? "open" : view}
                options={stageOptions}
                onChange={chooseQueue}
              />
            )}
          </main>
        </TableQueuePresentation>
      </OrderSearchBoundary>
    </OrderQueueTransitionBoundary>
  );
}

function LoadMore({ onClick }: { onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="outline"
      size="lg"
      className={`min-h-11 w-full ${catalogReadingTextClassName}`}
      onClick={onClick}
    >
      Carregar mais
    </Button>
  );
}
function OrderList({
  scope,
  view,
  section,
  selected,
  selectedCursor,
  onSelect,
  cursor = null,
  search,
  orderBy,
}: {
  scope: Scope;
  view: View;
  section?: PresencialSection;
  selected: Id<"pedidos"> | null;
  selectedCursor: string | null;
  onSelect: (
    id: Id<"pedidos"> | null,
    cursor: string | null,
    tableTitle?: string,
  ) => void;
  cursor?: string | null;
  search: string;
  orderBy?: BasicOrderQueueOrder;
}) {
  const [more, setMore] = useState<string | null>(null);
  const data = useQuery(api.venda.presencial.list, {
    ...scope,
    ...(search.trim() ? { search } : {}),
    view,
    ...(orderBy ? { orderBy } : {}),
    ...(section ? { section } : {}),
    paginationOpts: { numItems: 20, cursor, ...(orderBy && more ? { endCursor: more } : {}) },
  });
  const [resuming, setResuming] = useState<Id<"pedidos"> | null>(null);
  const [openedSummary, setOpenedSummary] = useState<
    FunctionReturnType<typeof api.venda.presencial.list>["page"][number] | null
  >(null);
  const [openedPosition, setOpenedPosition] = useState(0);
  const liveSelected = useQuery(
    retainedPresencialRef,
    selectedCursor === cursor && selected
      ? { ...scope, pedidoId: selected }
      : "skip",
  );
  useQueueRowsViewed(
    { ...scope, context: "presencial", section },
    view,
    data?.page.map((row) => row.noticeToken),
  );
  if (data === undefined)
    return (
      <p role="status" className={catalogReadingTextClassName}>
        Carregando...
      </p>
    );
  const ownsSelection = selectedCursor === cursor;
  const tableQueue = view === "served";
  if (tableQueue && selected && !ownsSelection) return null;
  const rows = retainedQueueRows(
    data.page,
    (order) => order.id,
    selected
      ? {
          key: selected,
          row: openedSummary?.id === selected ? openedSummary : null,
          position: openedPosition,
          ownsPage: ownsSelection,
          current: liveSelected,
        }
      : null,
  );
  return (
    <TransferOriginBoundary onRelease={() => onSelect(null, cursor)}>
      <OrderQueueGrid>
        {cursor === null && rows.length === 0 && data.isDone && !more && (
          <p
            className={`${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName}`}
          >
            Nenhum pedido em andamento
          </p>
        )}
        {rows
          .filter((order) => !tableQueue || !selected || order.id === selected)
          .map((order, position) => {
            const status = order.draft
              ? "Rascunho"
              : order.modalidade !== "mesa" &&
                  !["pago", "cancelado"].includes(order.status) &&
                  (order.journeyStage === "delivered" ||
                    order.journeyStage === "completed")
                ? statusLabels.entregue
                : (statusLabels[order.status] ?? order.status);
            const visibleStatus = visibleOperationalStatus(
              status,
              operationalQueueStatus(view),
            );
            const showModality =
              order.modalidade === "mesa" ||
              order.draft ||
              order.modalidade !== "consumo_local";
            const modalityLabel = showModality
              ? modality(order.modalidade, order.mesaNumero, order.mesaArea)
              : null;
            const stageTone = visibleStatus === statusLabels.entregue
              ? "success"
              : visibleStatus === statusLabels.cancelado
                ? "danger"
                : undefined;
            const description = [modalityLabel, stageTone ? null : visibleStatus]
              .filter(Boolean)
              .join(" · ");
            return (
              <OrderSummaryCard
                compact
                counterSheet={order.modalidade !== "mesa" && !order.draft}
                draft={order.draft}
                onResumeDraft={() => setResuming(order.id)}
                accountOpen={
                  tableQueue && ownsSelection && selected === order.id
                }
                accountStatus={
                  order.draft
                    ? "Rascunho"
                    : order.status === "pago"
                      ? "Pago"
                      : order.status === "cancelado"
                        ? "Cancelado"
                        : undefined
                }
                accountStatusTone={order.status === "cancelado" ? "danger" : undefined}
                accountTracking={
                  <>
                    <OrderFulfillmentControl
                      scope={{ ...scope, mode: "atendimento" }}
                      order={{ kind: "presencial", pedidoId: order.id }}
                    />
                    <OrderConferenceHistory
                      credential={scope.credential}
                      unit={scope.unit}
                      order={{ kind: "presencial", pedidoId: order.id }}
                      physical
                    />
                  </>
                }
                accountActions={
                  <div className="space-y-2">
                    <OrderActionsMenu
                      scope={{ ...scope, mode: "atendimento" }}
                      order={{ kind: "presencial", pedidoId: order.id }}
                      placement="primary"
                    />
                    <OperationalAccountPayment
                      scope={scope}
                      order={{ kind: "presencial", pedidoId: order.id }}
                    />
                  </div>
                }
                accountHistory={
                  <>
                    <PresencialOrderObservation
                      scope={scope}
                      pedidoId={order.id}
                    />
                    <OrderDetail
                      scope={scope}
                      pedidoId={order.id}
                      section="history"
                    />
                  </>
                }
                revealDetails={ownsSelection && selected === order.id}
                onDetailsOpenChange={(open) => {
                  if (
                    open &&
                    (tableQueue ||
                      (order.modalidade !== "mesa" && !order.draft))
                  ) {
                    setOpenedSummary(order);
                    setOpenedPosition(position);
                    onSelect(
                      order.id,
                      cursor,
                      order.mesaNumero === undefined
                        ? "Mesas"
                        : `Mesa ${order.mesaNumero}`,
                    );
                  }
                  if (!open && ownsSelection && selected === order.id)
                    onSelect(null, cursor);
                }}
                key={order.id}
                operational
                paymentControl={
                  order.paymentAvailable === false
                    ? undefined
                    : (onBusyChange) => (
                        <OrderPaymentDetails
                          scope={{ ...scope, mode: "atendimento" }}
                          order={{ kind: "presencial", pedidoId: order.id }}
                          onBusyChange={onBusyChange}
                        />
                      )
                }
                facts={order.cardSummary}
                title={`Pedido #${order.numero}`}
                orderIdentity={`presencial:${order.id}`}
                protocol={order.numero}
                heading={
                  <OperationalOrderHeading
                    name={
                      tableQueue && selected === order.id ? (
                        order.cliente || "Consumidor final"
                      ) : order.modalidade === "mesa" &&
                        order.mesaNumero !== undefined ? (
                        <OperationalTableIdentity
                          number={order.mesaNumero}
                          area={tableQueue ? undefined : order.mesaArea}
                          customer={order.cliente}
                        />
                      ) : (
                        order.cliente || `Pedido #${order.numero}`
                      )
                    }
                    timestamp={order.abertura}
                    protocolSuffix={
                      tableQueue
                        ? order.mesaArea === "salao"
                          ? "Salão"
                          : order.mesaArea === "calcada"
                            ? "Calçada"
                            : undefined
                        : undefined
                    }
                  />
                }
                tools={
                  <>
                    <OperationalOrderContact
                      credential={scope.credential}
                      unit={scope.unit}
                      order={{ kind: "presencial", pedidoId: order.id }}
                      protocol={order.numero}
                    />
                  </>
                }
                secondaryTools={
                  !order.draft &&
                  order.status !== "cancelado" &&
                  (order.cardSummary?.productionForwarded === true ||
                    ["aberto", "reaberto"].includes(order.status)) ? (
                    <ProductionPrintControl
                      attendance
                      credential={scope.credential}
                      unit={scope.unit}
                      order={{ kind: "presencial", pedidoId: order.id }}
                      preliminary={
                        order.cardSummary?.productionForwarded !== true
                      }
                      presentation="menu"
                    />
                  ) : undefined
                }
                totalCents={Math.round(order.total * 100)}
                footerActionFullWidth={["em_producao", "pronto"].includes(
                  order.status,
                )}
                footerAction={
                  order.modalidade !== "mesa" &&
                  !order.draft &&
                  ["aberto", "reaberto"].includes(order.status) &&
                  !order.cardSummary?.productionForwarded ? (
                    <BalcaoOrderConfirmation
                      scope={scope}
                      pedidoId={order.id}
                    />
                  ) : order.status === "em_producao" ? (
                    <OrderPreparationControl
                      credential={scope.credential}
                      unit={scope.unit}
                      order={{ kind: "presencial", pedidoId: order.id }}
                    />
                  ) : order.modalidade !== "mesa" &&
                    !order.draft &&
                    order.journeyStage === "ready" &&
                    !["pago", "cancelado"].includes(order.status) ? (
                    <CounterOrderReadyAction
                      scope={scope}
                      order={{ kind: "presencial", pedidoId: order.id }}
                      onServiceConfirmed={
                        view === "ready"
                          ? () => onSelect(null, cursor)
                          : undefined
                      }
                    />
                  ) : order.modalidade === "mesa" &&
                    order.status === "pronto" ? (
                    <OrderConferencePrimary
                      credential={scope.credential}
                      unit={scope.unit}
                      order={{ kind: "presencial", pedidoId: order.id }}
                      includeService
                    />
                  ) : undefined
                }
                orderItems={
                  <PaperPreparationChecklist
                    credential={scope.credential}
                    unit={scope.unit}
                    order={{ kind: "presencial", pedidoId: order.id }}
                    presentation="items"
                    enabled={["em_producao", "pronto"].includes(order.status)}
                    phase={order.status === "pronto" ? "handoff" : "preparing"}
                    fallback={
                      <PresencialOrderItemsSection
                        scope={scope}
                        pedidoId={order.id}
                        count={order.cardSummary?.itemCount}
                        actions={
                          order.modalidade !== "mesa" &&
                          !order.draft ? undefined : (
                            <OrderSectionActions
                              scope={{ ...scope, mode: "atendimento" }}
                              order={{ kind: "presencial", pedidoId: order.id }}
                              disabled={order.status === "cancelado"}
                            />
                          )
                        }
                        open={ownsSelection && selected === order.id}
                        onOpenChange={(open) => {
                          if (open) {
                            setOpenedSummary(order);
                            setOpenedPosition(position);
                            onSelect(
                              order.id,
                              cursor,
                              order.mesaNumero === undefined
                                ? "Mesas"
                                : `Mesa ${order.mesaNumero}`,
                            );
                          } else if (ownsSelection && selected === order.id) {
                            onSelect(null, cursor);
                          }
                        }}
                      >
                        <TrackingBoundary audience="operator" key={order.id}>
                          <OrderDetail
                            scope={scope}
                            pedidoId={order.id}
                            section="operations"
                          />
                        </TrackingBoundary>
                      </PresencialOrderItemsSection>
                    }
                  />
                }
                actions={
                  <OrderActionsMenu
                    scope={{ ...scope, mode: "atendimento" }}
                    order={{ kind: "presencial", pedidoId: order.id }}
                    hideEditAction={order.modalidade === "mesa" || order.draft}
                    readOnly={
                      order.modalidade !== "mesa" &&
                      ["pago", "cancelado"].includes(order.status)
                    }
                    commercialActions={
                      order.modalidade === "mesa" ||
                      !["pago", "cancelado"].includes(order.status)
                    }
                  />
                }
                sections={
                  <>
                    {order.modalidade !== "consumo_local" &&
                    order.modalidade !== "mesa" &&
                    !order.draft ? (
                      <div
                        className={`flex min-w-0 items-center justify-between gap-2 border-t border-border py-2 [&:not(:has(button))]:hidden ${catalogReadingTextClassName}`}
                      >
                        <span>Entrega</span>
                        <OrderFulfillmentControl
                          scope={{ ...scope, mode: "atendimento" }}
                          order={{ kind: "presencial", pedidoId: order.id }}
                        />
                      </div>
                    ) : order.modalidade !== "consumo_local" ? (
                      <InlineOrderSection title="Entrega">
                        <OrderFulfillmentControl
                          scope={{ ...scope, mode: "atendimento" }}
                          order={{ kind: "presencial", pedidoId: order.id }}
                        />
                      </InlineOrderSection>
                    ) : null}
                    {(order.modalidade === "mesa" || order.draft) && (
                      <InlineOrderSection title="Histórico do pedido">
                        <TrackingBoundary audience="operator" key={order.id}>
                          <OrderDetail
                            scope={scope}
                            pedidoId={order.id}
                            section="history"
                          />
                        </TrackingBoundary>
                      </InlineOrderSection>
                    )}
                  </>
                }
              >
                {(description || (stageTone && visibleStatus)) && (
                  <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
                    {description && (
                      <span className={catalogProductDescriptionToneClassName}>{description}</span>
                    )}
                    {stageTone && visibleStatus && (
                      <OrderCardStatus tone={stageTone}>{visibleStatus}</OrderCardStatus>
                    )}
                  </span>
                )}
              </OrderSummaryCard>
            );
          })}
        {more ? (
          <OrderList
            key={more}
            scope={scope}
            orderBy={orderBy}
            search={search}
            view={view}
            section={section}
            selected={selected}
            selectedCursor={selectedCursor}
            onSelect={onSelect}
            cursor={more}
          />
        ) : !data.isDone ? (
          <LoadMore onClick={() => setMore(data.continueCursor)} />
        ) : null}
      </OrderQueueGrid>
      {resuming && (
        <OrderDraftResume
          scope={scope}
          pedidoId={resuming}
          onClose={() => setResuming(null)}
        />
      )}
    </TransferOriginBoundary>
  );
}
function Item({ item }: { item: Detail["itens"][number] }) {
  if (item.configuration)
    return (
      <OperationalItemCard item={item.configuration} showPrice>
        <p className={catalogReadingTextClassName}>
          {statusLabels[item.status] ?? item.status}
        </p>
      </OperationalItemCard>
    );
  const snapshot = item.snapshot;
  const pizza = snapshot?.pizzaConfiguration;
  const additions = [
    ...(snapshot?.complements?.map(
      (value) =>
        `${formatItemQuantity(value.quantity)} ${value.itemNameSnapshot}`,
    ) ??
      item.adicionais?.map(
        (value) =>
          `${formatItemQuantity(value.quantidade)} ${value.nomeSnapshot}`,
      ) ??
      []),
    ...(snapshot?.upgrade ? [snapshot.upgrade.nameSnapshot] : []),
  ];
  const sections = pizza
    ? [
        {
          label: pizza.secondFlavorNameSnapshot
            ? `1ª metade · ${pizza.firstFlavorNameSnapshot}`
            : pizza.firstFlavorNameSnapshot,
          additions: [],
          removals: [],
        },
        ...(pizza.secondFlavorNameSnapshot
          ? [
              {
                label: `2ª metade · ${pizza.secondFlavorNameSnapshot}`,
                additions: [],
                removals: [],
              },
            ]
          : []),
        ...(additions.length ? [{ label: "", additions, removals: [] }] : []),
      ]
    : additions.length
      ? [{ label: "", additions, removals: [] }]
      : [];
  return (
    <OrderItemCard
      name={item.nome}
      quantity={item.quantidade}
      totalCents={Math.round(item.subtotal * 100)}
      note={item.observacao ?? snapshot?.customerNote ?? ""}
      composition={
        snapshot?.productDescriptionSnapshot
          ? [{ description: snapshot.productDescriptionSnapshot }]
          : []
      }
      size={snapshot?.selectedOption?.label ?? pizza?.size}
      sizeLabel={
        snapshot?.selectedOption &&
        !["tamanho", "pizza_tamanho"].includes(
          snapshot.selectedOption.optionType,
        )
          ? "Opção"
          : "Tamanho"
      }
      sections={sections}
    >
      <p
        className={`mt-2 ${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName}`}
      >
        {statusLabels[item.status] ?? item.status}
      </p>
    </OrderItemCard>
  );
}
function OrderDetail({
  scope,
  pedidoId,
  section,
}: {
  scope: Scope;
  pedidoId: Id<"pedidos">;
  section?: "operations" | "history";
}) {
  const itemsProvided = useOrderItemsProvided();
  const data = useQuery(
    api.venda.presencial.detail,
    section === "history" ? "skip" : { ...scope, pedidoId },
  );
  if (section === "history")
    return (
      <ChronologicalHistory>
        <AuthorizedOrderFinancialHistory
          scope={scope}
          order={{ kind: "presencial", pedidoId }}
        />
        <OrderConferenceHistory
          credential={scope.credential}
          unit={scope.unit}
          order={{ kind: "presencial", pedidoId }}
          physical
        />
        <Events scope={scope} pedidoId={pedidoId} />
        <BasketHistory scope={scope} order={{ kind: "presencial", pedidoId }} />
        <OrderChangeHistory
          scope={{ ...scope, mode: "atendimento" }}
          order={{ kind: "presencial", pedidoId }}
        />
      </ChronologicalHistory>
    );
  if (data === undefined)
    return (
      <p role="status" className={catalogReadingTextClassName}>
        Carregando...
      </p>
    );
  return (
    <>
      {section !== "operations" && (
        <p className={`${catalogReadingTextClassName} font-extrabold`}>
          Total · {money(data.total)}
        </p>
      )}
      {!itemsProvided && (
        <InlineOrderSection
          title="Pedido"
          summary={formatItemCount(
            data.itens.reduce((sum, item) => sum + item.quantidade, 0),
          )}
        >
          {data.observacoes && (
            <p className={catalogReadingTextClassName}>
              <OrderItemDetailLabel>Observação:</OrderItemDetailLabel>{" "}
              {data.observacoes}
            </p>
          )}
          {data.itens.map((item) => (
            <Item key={item.id} item={item} />
          ))}
        </InlineOrderSection>
      )}

      <OrderChanges
        hideEditAction
        scope={{ ...scope, mode: "atendimento" }}
        order={{ kind: "presencial", pedidoId }}
      />
      {section !== "operations" && (
        <InlineOrderSection title="Histórico do pedido">
          <OrderConferenceHistory
            credential={scope.credential}
            unit={scope.unit}
            order={{ kind: "presencial", pedidoId }}
            physical
          />
          <Events scope={scope} pedidoId={pedidoId} />
        </InlineOrderSection>
      )}
    </>
  );
}
