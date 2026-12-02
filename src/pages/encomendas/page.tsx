import { OrderQueueTransitionBoundary, useOrderQueueTransition, useOrderTransferNotice } from "../operations/OrderQueueTransition";
import { useId } from "react";
import { OperationalSectionNavigation } from "@/pages/dashboard/_components/OperationalSectionNavigation";
import {
  OperationalOrderSearchDisplay,
  OperationalOrderSearchToggle,
} from "@/pages/catalog/_components/OperationalOrderSearch";
import { useOrderQueueLayout } from "@/pages/catalog/_components/OrderQueueLayout";
import { useRef, useState } from "react";
import { usePaginatedQuery, useQuery } from "convex/react";
import type { FunctionArgs, FunctionReturnType } from "convex/server";
import { Plus } from "lucide-react";
import { DeliveryChecklistShortcut, DispatchControl } from "../operations/DispatchPanel";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { hasOperationalRole } from "@/convex/auth/rolePermissions";
import type {
  EncomendaStage,
  EncomendaPeriod,
} from "@/convex/encomendas/contracts";
import {
  encomendaStageNames,
  encomendaDayStart,
} from "@/convex/encomendas/contracts";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { CatalogReadingSurface } from "../catalog/page";
import { OperationalPageHeader } from "../dashboard/_components/OperationalPageHeader";
import { OperationalQueuePicker } from "../dashboard/_components/OperationalQueuePicker";
import { OperationalStageFooter } from "../dashboard/_components/OperationalStageFooter";
import {
  OrderQueueGrid,
  OrderQueueViewControl,
} from "../catalog/_components/OrderQueueLayout";
import {
  OrderSummaryCard,
  OperationalOrderHeading,
} from "../catalog/_components/OrderSummaryCard";
import { OrderCardStatus } from "../catalog/_components/ServiceCommunication";
import { OperationalOrderContact } from "../catalog/_components/OperationalOrderContact";
import { OperationalOrderSearch } from "../catalog/_components/OperationalOrderSearch";
import { OperationalStageConversations } from "../catalog/_components/OperationalStageConversations";
import { useManualOrderContacts } from "../catalog/_components/useManualOrderContacts";
import { ChangesOrderItemsSection } from "../catalog/_components/OrderItemsPreview";
import { OrderSectionActions } from "../operations/OrderSectionActions";
import { OrderActionsMenu } from "../operations/OrderActionsMenu";
import { ProductionPrintControl } from "../operations/ProductionPrintControl";
import { OrderPaymentDetails } from "../operations/OrderPaymentDetails";
import { OrderPreparationControl } from "../operations/OrderPreparationControl";
import { PaperPreparationChecklist } from "../operations/PaperPreparationChecklist";
import { OrderQueueOrdering, type BasicOrderQueueOrder } from "../operations/OrderQueueOrdering";
import { OrderConferencePrimary } from "../operations/OrderConferenceBoard";
import { PreparationActionButton } from "../operations/PreparationActionButton";
import { TrackingBoundary } from "../catalog/_components/OrderTracking";
import { operationalStableViewportClassName } from "../dashboard/_components/OperationalViewport";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { formatCheckoutMoney } from "../catalog/_components/checkoutPayment";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import { operationalSaveErrorMessage } from "../catalog/_components/operationalFeedback";
import {
  encomendaList,
  encomendaSummary,
  encomendaAdvance,
  encomendaDetail,
} from "./api";
import { EncomendaForm } from "./EncomendaForm";
import { EncomendaDetails } from "./EncomendaDetails";
import { OrderSearchBoundary } from "../operations/OrderSearchBoundary";
import { useOrderSearchVisit } from "../operations/OrderSearchContext";
type Scope = { credential: string; unit: string };
type Row = FunctionReturnType<typeof encomendaList>["page"][number];
export default function EncomendasPage({
  onBack,
  initialStage,
}: {
  onBack: () => void;
  initialStage?: EncomendaStage;
}) {
  const access = useOperatorAccess();
  const visit = useOrderSearchVisit();
  const unit = visit?.unit ?? access.operator?.units.find((u) => u !== "*") ?? "matriz";
  if (
    !access.credential ||
    !hasOperationalRole(
      access.operator,
      ["gerente", "atendente", "caixa"],
      unit,
    )
  )
    return <OperationalPageHeader home title="Encomendas" onBack={onBack} />;
  return (
    <OrderSearchBoundary
      scope={{
        credential: access.credential,
        unit,
        mode: "atendimento",
        context: "encomendas",
      }}
      title="Encomendas"
    >
      <TrackingBoundary audience="operator">
        <Contents
          key={`${access.credential}:${unit}`}
          scope={{ credential: access.credential, unit }}
          onBack={onBack}
          initialStage={initialStage}
        />
      </TrackingBoundary>
    </OrderSearchBoundary>
  );
}
function Contents({
  scope,
  onBack,
  initialStage,
}: {
  scope: Scope;
  onBack: () => void;
  initialStage?: EncomendaStage;
}) {
  const visit = useOrderSearchVisit();
  const [headerSearchOpen, setHeaderSearchOpen] = useState(false);
  const headerSearchId = useId();
  const unit = scope.unit;
  const queueLayout = useOrderQueueLayout();
  const [period, setPeriod] = useState<EncomendaPeriod>(
      initialStage ? "all" : "today",
    ),
    [stage, setStage] = useState<EncomendaStage | undefined>(initialStage),
    [search, setSearch] = useState(""),
    [creating, setCreating] = useState(false),
    [createdId, setCreatedId] = useState<Id<"pedidos"> | null>(
      visit?.order.kind === "presencial" ? visit.order.pedidoId : null,
    );
  const counts = useQuery(encomendaSummary, scope);
  const contacts = useManualOrderContacts(scope);
  const [sorts, setSorts] = useState<Partial<Record<EncomendaStage, BasicOrderQueueOrder>>>({});
  const orderBy = stage && stage !== "scheduled" ? sorts[stage] ?? "arrival" : undefined;
  return (
    <OrderQueueTransitionBoundary
      credential={scope.credential}
      unit={unit}
      stage={stage ?? "active"}
      stageAliases={{
        delivery: "ready",
        delivered: "completed",
        served: "completed",
      }}
      contextKey={`${period}:${search}`}
      queues={Object.entries(encomendaStageNames).map(([value, label]) => ({
        value, label,
        count: counts?.counts[value as EncomendaStage],
        available: true,
      }))}
      onNavigate={(value) => {
        setStage(value as EncomendaStage);
        setPeriod("all");
        setCreatedId(null);
      }}
    >
      <OperationalOrderSearchDisplay
        open={headerSearchOpen}
        id={headerSearchId}
        onClose={() => setHeaderSearchOpen(false)}
      >
        <CatalogReadingSurface>
          <div
            className={`${operationalStableViewportClassName} flex flex-col overflow-hidden bg-[#faf9f6] text-[#26281f] dark:bg-background dark:text-[#f7f2ec]`}
          >
            <OperationalPageHeader
              requestTabs
              home={!visit}
              title="Encomendas"
              onBack={onBack}
              backLabel={visit ? "Voltar à pesquisa" : undefined}
              navigationActions={
                <OperationalSectionNavigation
                  menuTitle="Encomendas"
                  menuContext={stage ? encomendaStageNames[stage] : "Em andamento"}
                  unit={unit}
                  conversations={
                    <OperationalStageConversations
                      {...scope}
                      label="Encomendas"
                      selection={{ kind: "encomendas", period, stage }}
                      pending={counts?.orders.some(
                        (row) =>
                          (!stage || row.stage === stage) &&
                          contacts?.orders.some(
                            (contact) =>
                              contact.orderKey === `presencial:${row.id}`,
                          ),
                      )}
                    />
                  }
                  actions={
                    <OperationalOrderSearchToggle
                      open={headerSearchOpen}
                      controls={headerSearchId}
                      onToggle={() =>
                        setHeaderSearchOpen((current) => !current)
                      }
                    />
                  }
                  menuContent={(close) => (
                    <>
                      {stage && orderBy && (
                        <OrderQueueOrdering order={orderBy} distance={false} choose={(value) => {
                          if (value === "distance") return;
                          setSorts(current => ({ ...current, [stage]: value }));
                          close();
                        }} />
                      )}
                      <OrderQueueViewControl
                        presentation="menu"
                        view={queueLayout.view}
                        onViewChange={(value) => {
                          queueLayout.chooseView(value);
                          close();
                        }}
                      />
                    </>
                  )}
                />
              }
              queueControl={
                <OperationalQueuePicker
                  title="Encomendas"
                  presentation="inline"
                  value={stage ?? "active"}
                  selectedLabel={
                    stage ? encomendaStageNames[stage] : "Em andamento"
                  }
                  groups={[
                    {
                      label: "Filas",
                      options: [
                        {
                          value: "active",
                          label: "Em andamento",
                          count: counts
                            ? counts.today + counts.tomorrow + counts.upcoming
                            : undefined,
                        },
                        ...Object.entries(encomendaStageNames).map(
                          ([value, label]) => ({
                            value,
                            label,
                            count: counts?.counts[value as EncomendaStage],
                          }),
                        ),
                      ],
                    },
                  ]}
                  onChange={(value) => {
                    setStage(
                      value === "active"
                        ? undefined
                        : (value as EncomendaStage),
                    );
                    setCreatedId(null);
                  }}
                />
              }
            />
            <main
              className={`mx-auto w-full max-w-2xl min-h-0 flex-1 space-y-3 overflow-y-auto p-3 pb-6 ${catalogReadingTextClassName}`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Prazo das encomendas"
                  className="flex min-w-0 flex-1 flex-wrap gap-1"
                >
                  {(
                    [
                      ["today", "Hoje"],
                      ["tomorrow", "Amanhã"],
                      ["upcoming", "Próximas"],
                      ["all", "Todas"],
                    ] as const
                  ).map(([value, label]) => (
                    <Button
                      type="button"
                      key={value}
                      variant={value === period ? "default" : "outline"}
                      aria-pressed={value === period}
                      className="min-h-11 px-2 font-bold"
                      onClick={() => {
                        setPeriod(value);
                        setCreatedId(null);
                      }}
                    >
                      {label}
                    </Button>
                  ))}
                </div>
                <Button
                  type="button"
                  className="min-h-11 gap-1 whitespace-normal"
                  onClick={() => setCreating(true)}
                >
                  <Plus aria-hidden className="size-5" />
                  Nova
                </Button>
              </div>
              <OperationalOrderSearch value={search} onChange={setSearch} />
              <EncomendaOrders
                key={JSON.stringify([scope, period, stage, search, orderBy])}
                scope={scope}
                period={period}
                stage={stage}
                search={search}
                createdId={createdId}
                orderBy={orderBy}
              />
            </main>
            {stage && (
              <OperationalStageFooter
                value={stage}
                options={(
                  [
                    "confirm",
                    "scheduled",
                    "preparing",
                    "ready",
                    "completed",
                  ] as const
                ).map((value) => ({
                  value,
                  label: encomendaStageNames[value],
                  count: counts?.counts[value],
                }))}
                onChange={(value) => {
                  setStage(value as EncomendaStage);
                  setCreatedId(null);
                }}
              />
            )}
            {creating && (
              <EncomendaForm
                scope={scope}
                onClose={() => setCreating(false)}
                onSaved={(id) => {
                  setCreatedId(id);
                  setStage(undefined);
                  setPeriod("all");
                  setSearch("");
                  setCreating(false);
                }}
              />
            )}
          </div>
        </CatalogReadingSurface>
      </OperationalOrderSearchDisplay>
    </OrderQueueTransitionBoundary>
  );
}
function EncomendaOrders({
  scope,
  period,
  stage,
  search,
  createdId,
  orderBy,
}: {
  scope: Scope;
  period: EncomendaPeriod;
  stage?: EncomendaStage;
  search: string;
  createdId: Id<"pedidos"> | null;
  orderBy?: BasicOrderQueueOrder;
}) {
  const data = usePaginatedQuery(
    encomendaList,
    orderBy ? "skip" : { ...scope, period, stage, search },
    { initialNumItems: 12 },
  );
  const created = useQuery(
    encomendaDetail,
    createdId ? { ...scope, pedidoId: createdId } : "skip",
  );
  if (orderBy) return (
    <OrderQueueGrid>
      <OrderedEncomendaPage
        args={{ ...scope, period, stage, search, orderBy }}
        created={created ?? null}
      />
    </OrderQueueGrid>
  );
  const rows =
    created && !data.results.some((row) => row.id === created.id)
      ? [created, ...data.results]
      : data.results;
  return (
    <>
      <OrderQueueGrid>
        {rows.map((row) => (
          <EncomendaCard
            key={row.id}
            scope={scope}
            row={row}
            newOrder={createdId === row.id}
          />
        ))}
        {data.status === "LoadingFirstPage" && (
          <p role="status">Carregando encomendas...</p>
        )}
        {!rows.length && data.status !== "LoadingFirstPage" && (
          <p>Nenhuma encomenda nesta seleção.</p>
        )}
      </OrderQueueGrid>
      {data.status === "CanLoadMore" && (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full"
          onClick={() => data.loadMore(12)}
        >
          Ver mais encomendas
        </Button>
      )}
    </>
  );
}

function OrderedEncomendaPage({
  args, created, cursor = null, pinnedId,
}: {
  args: Omit<FunctionArgs<typeof encomendaList>, "paginationOpts">;
  created: Row | null;
  cursor?: string | null;
  pinnedId?: Row["id"];
}) {
  const [more, setMore] = useState<string | null>(null);
  const data = useQuery(encomendaList, {
    ...args,
    paginationOpts: { numItems: 12, cursor, ...(more ? { endCursor: more } : {}) },
  });
  if (!data) return <p role="status">Carregando encomendas...</p>;
  const pinned = cursor === null && created && !data.page.some(row => row.id === created.id) ? created : null;
  const rows = pinned ? [pinned, ...data.page] : data.page.filter(row => row.id !== pinnedId);
  return (
    <>
      {rows.map(row => (
        <EncomendaCard key={row.id} scope={{ credential: args.credential, unit: args.unit }}
          row={row} newOrder={created?.id === row.id} />
      ))}
      {cursor === null && !rows.length && !more && <p>Nenhuma encomenda nesta seleção.</p>}
      {more ? (
        <OrderedEncomendaPage key={more} args={args} created={created} cursor={more}
          pinnedId={pinned?.id ?? pinnedId} />
      ) : !data.isDone && data.continueCursor ? (
        <Button type="button" variant="outline" className="min-h-11 w-full"
          onClick={() => setMore(data.continueCursor)}>Carregar mais</Button>
      ) : null}
    </>
  );
}
export function EncomendaCard({
  scope,
  row,
  newOrder = false,
}: {
  scope: Scope;
  row: Row;
  newOrder?: boolean;
}) {
  const visit = useOrderSearchVisit();
  const searched =
    visit?.order.kind === "presencial" && visit.order.pedidoId === row.id;
  const [itemsOpen, setItemsOpen] = useState(Boolean(searched));
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback(),
    flight = useRef(false),
    intent = useRef<{ signature: string; id: string } | null>(null),
    [busy, setBusy] = useState(false);
  const order = { kind: "presencial" as const, pedidoId: row.id },
    actionScope = { ...scope, mode: "atendimento" as const };
  const beginTransfer = useOrderQueueTransition();
  const announceTransfer = useOrderTransferNotice();
  async function advance(action: "confirm" | "start") {
    if (flight.current) return;
    const finish = beginTransfer();
    flight.current = true;
    setBusy(true);
    const signature = `${row.id}:${row.version}:${action}`;
    if (intent.current?.signature !== signature)
      intent.current = { signature, id: clientRequestId() };
    try {
      await http.mutation(encomendaAdvance, {
        ...scope,
        pedidoId: row.id,
        action,
        expectedVersion: row.version,
        requestId: intent.current.id,
      });
      finish({ orderKey: `presencial:${row.id}`, destination: action === "confirm" ? "scheduled" : "preparing", protocol: row.number });
      if (!announceTransfer) feedback.show({
        kind: "success",
        message:
          action === "confirm" ? "Encomenda confirmada." : "Preparo iniciado.",
      });
    } catch (error) {
      feedback.show({
        kind: "error",
        message: operationalSaveErrorMessage(error),
      });
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  const active = row.stage !== "completed" && row.stage !== "cancelled";
  const overdue = row.dueAt < encomendaDayStart(Date.now()) && active;
  const stageTone = overdue || row.stage === "cancelled"
    ? "danger"
    : row.stage === "completed" ? "success" : undefined;
  const stageLabel = `${overdue ? "Prazo vencido · " : ""}${encomendaStageNames[row.stage]} · ${row.fulfillment === "delivery" ? "Entrega" : "Retirada"}`;
  return (
    <>
      <OrderSummaryCard
        compact
        operational
        title={`Encomenda #${row.number}`}
        orderIdentity={`presencial:${row.id}`}
        protocol={row.number}
        itemCount={row.itemCount}
        totalCents={row.totalCents}
        revealDetails={newOrder}
        heading={
          <OperationalOrderHeading name={row.name} timestamp={row.dueAt} />
        }
        facts={
          row.cardSummary
            ? {
                ...row.cardSummary,
                payment: {
                  method: row.cardSummary.payment?.method ?? "",
                  cashChange: row.cardSummary.payment?.cashChange ?? null,
                  cashTenderCents:
                    row.cardSummary.payment?.cashTenderCents ?? null,
                  changeCents: row.cardSummary.payment?.changeCents ?? null,
                  receivedCents: row.receivedCents,
                  balanceCents: row.remainingCents,
                  collectionAt:
                    row.fulfillment === "delivery" ? "delivery" : "counter",
                },
              }
            : undefined
        }
        attention={
          <div className="space-y-1">
            {stageTone ? (
              <OrderCardStatus tone={stageTone}>{stageLabel}</OrderCardStatus>
            ) : (
              <span className="block text-[length:var(--catalog-text-sm)]">{stageLabel}</span>
            )}
            <p
              className="line-clamp-2 text-[length:var(--catalog-text-sm)] font-semibold"
              title={row.product}
            >
              {row.product}
            </p>
            {row.receivedCents > 0 && (
              <p className="text-[length:var(--catalog-text-sm)] font-bold text-green-800 dark:text-green-200">
                Sinal · {formatCheckoutMoney(row.receivedCents)}
                <span className="block text-[#26281f] dark:text-[#f7f2ec]">
                  Saldo · {formatCheckoutMoney(row.remainingCents)}
                </span>
              </p>
            )}
          </div>
        }
        tools={
          <>
            <OperationalOrderContact
              {...scope}
              order={order}
              protocol={row.number}
            />
          </>
        }
        secondaryTools={
          row.stage !== "cancelled" && (
            <ProductionPrintControl
              attendance
              {...scope}
              order={order}
              preliminary={row.stage === "confirm" || row.stage === "scheduled"}
              presentation="menu"
            />
          )
        }
        actions={
          <OrderActionsMenu
            scope={actionScope}
            order={order}
            hideEditAction
            disabled={!active}
            deliveryChecklistShortcut={active && row.fulfillment === "delivery" ? onOpen => (
              <DeliveryChecklistShortcut scope={actionScope} order={order}
                journey={row.stage === "confirm" ? "received" : undefined} onOpen={onOpen} />
            ) : undefined}
          />
        }
        orderItems={
          <PaperPreparationChecklist
            {...scope}
            order={order}
            presentation="items"
            enabled={["preparing", "ready"].includes(row.stage)}
            phase={row.stage === "ready" ? "handoff" : "preparing"}
            fallback={
              <ChangesOrderItemsSection
                scope={actionScope}
                order={order}
                count={row.itemCount}
                open={searched ? itemsOpen : undefined}
                onOpenChange={searched ? setItemsOpen : undefined}
                actions={
                  <OrderSectionActions
                    scope={actionScope}
                    order={order}
                    disabled={!active}
                  />
                }
              />
            }
          />
        }
        paymentControl={(onBusyChange) => (
          <OrderPaymentDetails
            scope={actionScope}
            order={order}
            onBusyChange={onBusyChange}
          />
        )}
        sections={
          <EncomendaDetails
            scope={scope}
            pedidoId={row.id}
            newOrder={newOrder}
          />
        }
        footerActionFullWidth
        footerAction={
          row.stage === "confirm" ? (
            <Button
              type="button"
              className="min-h-11 whitespace-normal font-bold"
              disabled={busy}
              data-operational-guide-unit={scope.unit} data-operational-guide-step={20}
              onClick={() => void advance("confirm")}
            >
              {busy ? "Salvando..." : "Confirmar encomenda"}
            </Button>
          ) : row.stage === "scheduled" ? (
            <PreparationActionButton
              phase="start"
              type="button"
              disabled={busy}
              data-operational-guide-unit={scope.unit} data-operational-guide-step={20}
              onClick={() => void advance("start")}
            >
              {busy ? "Salvando..." : "Enviar para preparo"}
            </PreparationActionButton>
          ) : row.stage === "preparing" ? (
            <OrderPreparationControl {...scope} order={order} />
          ) : row.stage === "ready" ? (
            <>
              <OrderConferencePrimary
                {...scope}
                order={order}
                showFact={row.fulfillment !== "delivery"}
                includeService
              />
              {row.fulfillment === "delivery" && (
                <DispatchControl
                  {...scope}
                  order={order}
                  receiptOnly
                  showChanges={false}
                  showProgress={false}
                  showHistory={false}
                  showPayment={false}
                />
              )}
            </>
          ) : undefined
        }
      ></OrderSummaryCard>
      {feedback.node}
    </>
  );
}
