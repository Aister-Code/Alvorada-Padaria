import { HistoryRecord } from "../operations/OperationalHistory";
import { AuthorizedOrderFinancialHistory } from "../operations/OrderFinancialHistory";
import { formatItemCount } from "@/pages/catalog/_components/catalogQuantityPresentation";
import { retainedQueueRows } from "../operations/retainedQueueRows";
import { useItemPreparationControls } from "../operations/ItemPreparationReturn";
import { hasOperationalRole } from "@/convex/auth/rolePermissions";
import {
  OrderPreparationFeedbackBoundary,
  usePreparationCompletionFeedback,
} from "../operations/PreparationCompletionFeedback";
import { OperationalPageHeader } from "@/pages/dashboard/_components/OperationalPageHeader";
import {
  useQueueRowsViewed,
  type QueueNoticeScope,
} from "@/pages/dashboard/_lib/useOperationalQueueNotices";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { PreparationDetail } from "@/convex/catalog/preparationContracts";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { FunctionReturnType } from "convex/server";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { PreparationActionButton } from "../operations/PreparationActionButton";
import { CatalogReadingSurface } from "../catalog/page";
import { TrackingBoundary } from "../catalog/_components/OrderTracking";
import { OrderItemCard } from "../catalog/_components/OrderItemCard";
import { PresencialWorkPanel } from "./PresencialWorkPanel";
import { OrderActionsMenu } from "../operations/OrderActionsMenu";
import { OrderSectionActions } from "../operations/OrderSectionActions";

import {
  OrderSummaryCard,
  OperationalOrderHeading,
} from "../catalog/_components/OrderSummaryCard";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import { OrderQueueProgress } from "../catalog/_components/OrderQueueProgress";
import { OperationalOrderSearch } from "../catalog/_components/OperationalOrderSearch";
import { OperationalOrderContact } from "../catalog/_components/OperationalOrderContact";
import { ProductionPrintControl } from "../operations/ProductionPrintControl";
import { ProductionPrintHistory } from "../operations/ProductionPrintHistory";
import { OperationalStageConversations } from "../catalog/_components/OperationalStageConversations";
import { withApprovedCatalogImages } from "../catalog/_components/catalogProductImages";
import {
  catalogSectionTitleClassName,
  catalogReadingTextClassName,
  catalogProductDescriptionToneClassName,
  catalogChoiceRowClassName,
} from "../catalog/_components/CatalogChoicePrimitives";

type Sector = "cozinha" | "atendimento";
type Scope = {
  credential: string;
  unit: "matriz";
  mode: "producao" | "atendimento";
  sector: Sector;
};
type WorkRow = FunctionReturnType<
  typeof api.catalog.preparation.queue
>["page"][number];
const date = (timestamp: number) =>
  new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(timestamp);
const time = (timestamp: number) => (
  <time dateTime={new Date(timestamp).toISOString()}>{date(timestamp)}</time>
);

export function CatalogWorkPanel({
  sector,
  onExit,
  noticeScope,
  embedded = false,
}: {
  sector: Sector;
  onExit: () => void;
  noticeScope?: QueueNoticeScope;
  embedded?: boolean;
}) {
  const access = useOperatorAccess();
  if (!access.ready) return <p role="status">Carregando...</p>;
  const permitted =
    sector === "cozinha" ? ["producao", "gerente"] : ["atendente", "gerente"];
  if (
    !access.credential ||
    !access.operator ||
    !hasOperationalRole(access.operator, permitted) ||
    !access.operator.units.some((unit) => unit === "matriz" || unit === "*")
  )
    return <p role="alert">Acesso não autorizado. Faça login novamente.</p>;
  const scope: Scope = {
    credential: access.credential,
    unit: "matriz",
    mode: sector === "cozinha" ? "producao" : "atendimento",
    sector,
  };
  return (
    <CatalogReadingSurface>
      <Work
        key={`${access.credential}:${sector}`}
        scope={scope}
        onExit={onExit}
        noticeScope={noticeScope}
        embedded={embedded}
      />
    </CatalogReadingSurface>
  );
}
function Work({
  scope,
  onExit,
  noticeScope,
  embedded,
}: {
  scope: Scope;
  onExit: () => void;
  noticeScope?: QueueNoticeScope;
  embedded: boolean;
}) {
  const [selected, setSelected] =
    useState<Id<"catalogOperationalOrders"> | null>(null);
  const [selectedCursor, setSelectedCursor] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  return (
    <OrderPreparationFeedbackBoundary credential={scope.credential}>
      <section className="mx-auto w-full max-w-2xl space-y-3 rounded-[14px] bg-[#fbfaf7] p-3 text-[#171717] dark:bg-card dark:text-card-foreground">
        {!embedded && (
          <OperationalPageHeader
            level="h2"
            title={scope.sector === "cozinha" ? "Produção" : "Separação"}
            guideId={scope.sector === "cozinha" ? "production" : "separation"}
            unit={scope.unit}
            onBack={onExit}
            backLabel="Voltar"
          />
        )}
        <TrackingBoundary
          key={`${scope.credential}:${scope.sector}`}
          audience="operator"
        >
          <>
            <section
              data-production-feedback-scope
              data-order-feedback-context={JSON.stringify([
                scope.credential,
                scope.sector,
                search,
              ])}
              aria-label="Pedidos do Cardápio"
              className="space-y-3"
            >
              <div className="flex min-w-0 items-center gap-2">
                <h3
                  className={`min-w-0 flex-1 ${catalogSectionTitleClassName}`}
                >
                  Cardápio
                </h3>
                <OperationalStageConversations
                  credential={scope.credential}
                  unit={scope.unit}
                  selection={{
                    kind: "production",
                    origin: "catalog",
                    sector: scope.sector,
                  }}
                  label={
                    scope.sector === "cozinha"
                      ? "Produção do cardápio"
                      : "Separação do cardápio"
                  }
                />
              </div>
              <OperationalOrderSearch
                value={search}
                onChange={(value) => {
                  setSearch(value);
                  setSelected(null);
                  setSelectedCursor(null);
                }}
              />
              <WorkQueue
                key={search}
                search={search}
                scope={scope}
                selected={selected}
                selectedCursor={selectedCursor}
                onSelect={(id, cursor) => {
                  setSelected(id);
                  setSelectedCursor(cursor);
                }}
                noticeScope={noticeScope}
              />
            </section>
            <PresencialWorkPanel scope={scope} noticeScope={noticeScope} />
          </>
        </TrackingBoundary>
      </section>
    </OrderPreparationFeedbackBoundary>
  );
}
function WorkQueue({
  scope,
  selected,
  selectedCursor,
  onSelect,
  cursor = null,
  noticeScope,
  search,
}: {
  scope: Scope;
  selected: Id<"catalogOperationalOrders"> | null;
  selectedCursor: string | null;
  onSelect: (
    id: Id<"catalogOperationalOrders"> | null,
    cursor: string | null,
  ) => void;
  cursor?: string | null;
  noticeScope?: QueueNoticeScope;
  search: string;
}) {
  const data = useQuery(api.catalog.preparation.queue, {
    ...scope,
    ...(search.trim() ? { search } : {}),
    paginationOpts: { numItems: 20, cursor },
  });
  const [more, setMore] = useState<string | null>(null);
  const [openedSummary, setOpenedSummary] = useState<WorkRow | null>(null);
  const [openedPosition, setOpenedPosition] = useState(0);
  const liveSelected = useQuery(
    api.catalog.preparation.detail,
    selected && selectedCursor === cursor && openedSummary?.orderId === selected
      ? { ...scope, orderId: selected }
      : "skip",
  );
  const openSections = useRef(
    new Map<Id<"catalogOperationalOrders">, Set<string>>(),
  );
  function noteOpen(
    row: WorkRow,
    position: number,
    section: string,
    open: boolean,
  ) {
    const sections = openSections.current.get(row.orderId) ?? new Set<string>();
    if (open) sections.add(section);
    else sections.delete(section);
    openSections.current.set(row.orderId, sections);
    if (open) {
      setOpenedSummary(row);
      setOpenedPosition(position);
      onSelect(row.orderId, cursor);
    } else if (selected === row.orderId && !sections.size)
      onSelect(null, cursor);
  }
  useQueueRowsViewed(
    noticeScope ?? null,
    "separacao",
    data?.page.map((row) => row.noticeToken),
  );
  const count = useQuery(
    api.catalog.preparation.pendingCount,
    cursor === null ? scope : "skip",
  );
  if (data === undefined)
    return (
      <p role="status" className={catalogReadingTextClassName}>
        Carregando...
      </p>
    );
  const ownsSelection = selectedCursor === cursor;
  const rows = retainedQueueRows(
    data.page,
    (row) => row.orderId,
    selected
      ? {
          key: selected,
          row: openedSummary?.orderId === selected ? openedSummary : null,
          position: openedPosition,
          ownsPage: ownsSelection,
          current: liveSelected === null ? null : liveSelected?.summary,
        }
      : null,
  );
  return (
    <>
      {cursor === null && (
        <p
          className={`${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName}`}
          role="status"
          aria-live="polite"
        >
          {count === undefined
            ? "Contagem carregando"
            : `${count} ${count === 1 ? "pedido" : "pedidos"} ${scope.sector === "cozinha" ? "na cozinha" : "na separação"}`}
        </p>
      )}
      {cursor === null && rows.length === 0 && data.isDone && !more && (
        <p
          className={`${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName}`}
        >
          Nenhum pedido em andamento
        </p>
      )}
      {rows.map((row, position) => (
        <OrderSummaryCard
          key={row.orderId}
          operational
          facts={row.cardSummary}
          title={`Pedido ${row.protocol}`}
          orderIdentity={
            row.order?.kind === "catalog"
              ? `catalog:${row.order.requestId}`
              : undefined
          }
          protocol={row.protocol}
          heading={
            <OperationalOrderHeading
              name={row.cardSummary?.customerName || `Pedido ${row.protocol}`}
              timestamp={row.cardSummary?.submittedAt ?? row.acceptedAt}
            />
          }
          tools={
            row.order && (
              <>
                <ProductionPrintControl
                  credential={scope.credential}
                  unit={scope.unit}
                  order={row.order}
                />
                <OperationalOrderContact
                  credential={scope.credential}
                  unit={scope.unit}
                  order={row.order}
                  protocol={row.protocol}
                />
              </>
            )
          }
          contact={
            row.order && (
              <OperationalOrderContact
                credential={scope.credential}
                unit={scope.unit}
                order={row.order}
                protocol={row.protocol}
                presentation="status"
                expanded={ownsSelection && selected === row.orderId}
              />
            )
          }
          totalCents={row.cardSummary?.totalCents}
          orderItems={
            <InlineOrderSection
              title="Pedido"
              actions={
                <OrderSectionActions
                  scope={scope}
                  order={{ kind: "catalogWork", orderId: row.orderId }}
                />
              }
              summary={formatItemCount(
                row.cardSummary?.itemCount ?? row.quantity,
              )}
              onOpenChange={(open) => {
                noteOpen(row, position, "pedido", open);
              }}
            >
              <TrackingBoundary audience="operator" key={row.orderId}>
                <WorkDetail scope={scope} orderId={row.orderId} />
              </TrackingBoundary>
            </InlineOrderSection>
          }
          actions={
            <OrderActionsMenu
              scope={scope}
              order={{ kind: "catalogWork", orderId: row.orderId }}
              hideEditAction
            />
          }
          sections={
            <InlineOrderSection
              title="Histórico"
              onOpenChange={(open) => {
                noteOpen(row, position, "history", open);
              }}
            >
              <TrackingBoundary audience="operator" key={row.orderId}>
                <WorkHistory
                  scope={scope}
                  orderId={row.orderId}
                  order={row.order ?? undefined}
                />
              </TrackingBoundary>
            </InlineOrderSection>
          }
        >
          <span className={`min-w-0 flex-1 ${catalogReadingTextClassName}`}>
            <span className={`block ${catalogProductDescriptionToneClassName}`}>
              {row.fulfillment === "delivery"
                ? "Entrega"
                : "Retirada no balcão"}
            </span>
          </span>
        </OrderSummaryCard>
      ))}
      {more ? (
        <WorkQueue
          key={more}
          scope={scope}
          search={search}
          selected={selected}
          selectedCursor={selectedCursor}
          onSelect={onSelect}
          cursor={more}
          noticeScope={noticeScope}
        />
      ) : !data.isDone ? (
        <button
          type="button"
          onClick={() => setMore(data.continueCursor)}
          className={`w-full ${catalogChoiceRowClassName} font-bold text-[#f04a2a]`}
        >
          Carregar mais
        </button>
      ) : null}
    </>
  );
}
function WorkDetail({
  scope,
  orderId,
}: {
  scope: Scope;
  orderId: Id<"catalogOperationalOrders">;
}) {
  const data = useQuery(api.catalog.preparation.detail, { ...scope, orderId });
  if (data === undefined)
    return (
      <p role="status" className={catalogReadingTextClassName}>
        Carregando...
      </p>
    );
  if (data === null) throw new Error("preparation_unavailable");
  const completeWork =
    data.items.length > 0 &&
    data.items.every((item) => item.progress.state === "complete");
  return (
    <>
      <OrderQueueProgress
        showSteps
        presentation="compact"
        context="production"
        fulfillment={data.fulfillment}
        currentKey={
          !data.items.length ? undefined : completeWork ? "ready" : "preparing"
        }
        completedKeys={[
          "received",
          ...(completeWork ? ["preparing", "ready"] : []),
        ]}
        currentLabel={
          !data.items.length
            ? "Sem itens neste setor"
            : completeWork
              ? "Preparo concluído"
              : data.items.some((item) => item.progress.state === "in_progress")
                ? "Em preparo"
                : scope.sector === "cozinha"
                  ? "Aguardando cozinha"
                  : "Aguardando separação"
        }
        nextLabel={
          !data.items.length
            ? "Consultar situação do pedido"
            : completeWork
              ? "Conferência"
              : scope.sector === "cozinha"
                ? "Concluir preparo dos itens"
                : "Concluir separação dos itens"
        }
        attention={!data.items.length}
      />
      {data.items.map((item) => (
        <WorkItem
          key={item.product.itemKey}
          scope={scope}
          orderId={orderId}
          item={item}
        />
      ))}
    </>
  );
}
function WorkItem({
  scope,
  orderId,
  item,
}: {
  scope: Scope;
  orderId: Id<"catalogOperationalOrders">;
  item: PreparationDetail["items"][number];
}) {
  const advance = useMutation(api.catalog.preparation.advance),
    feedback = usePreparationCompletionFeedback();
  const inFlight = useRef(false),
    mounted = useRef(true);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  const [saved, setSaved] = useState<
    PreparationDetail["items"][number]["progress"] | null
  >(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const code =
    error && typeof error === "object" && "data" in error ? error.data : null;
  if (code === "client_unauthenticated" || code === "client_forbidden")
    throw error;
  const progress =
    saved && saved.version > item.progress.version ? saved : item.progress;
  const product = item.product;
  const preparation = useItemPreparationControls(
    { credential: scope.credential, unit: scope.unit, mode: scope.mode },
    { kind: "catalogWork", orderId },
    false,
  );
  const photo = withApprovedCatalogImages<{
    documentKey?: string;
    imageUrl?: string;
  }>([{ documentKey: product.productKey }])?.[0].imageUrl;
  const action =
    progress.state === "pending" ? ("start" as const) : ("complete" as const);
  const label =
    scope.sector === "cozinha"
      ? action === "start"
        ? "Iniciar preparo"
        : "Concluir preparo"
      : action === "start"
        ? "Iniciar separação"
        : "Concluir separação";
  const onAdvance = async (source?: HTMLElement) => {
    if (inFlight.current || progress.state === "complete") return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    const notice = feedback.begin(scope.credential, source);
    try {
      const result = await advance({
        ...scope,
        orderId,
        itemKey: product.itemKey,
        action,
        expectedVersion: progress.version,
      });
      if (mounted.current)
        setSaved({
          ...progress,
          state: result.nextState,
          version: result.version,
          ...(result.action === "start"
            ? { startedAt: result.timestamp, startedBy: result.actor }
            : { completedAt: result.timestamp, completedBy: result.actor }),
        });
      notice.success(action, result?.completion);
    } catch (cause) {
      if (mounted.current) setError(cause);
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  return (
    <OrderItemCard
      name={product.name}
      preparationEmphasis={progress.state !== "complete"}
      actions={preparation.action(product.itemKey)}
      quantity={product.quantity}
      saleUnit={product.saleUnit}
      photo={photo}
      note={product.note}
      composition={product.compositions}
      size={product.size}
      sizeLabel={product.sizeLabel}
      border={product.border}
      sections={product.sections}
    >
      {feedback.node}
      {preparation.node}
      <section
        className={`mt-3 space-y-2 border-t border-[#e6dfd5] pt-3 dark:border-border/50 ${catalogReadingTextClassName}`}
        aria-label={product.name}
        aria-busy={busy}
      >
        <p role="status" className="font-semibold">
          <span data-preparation-emphasis-text={progress.state !== "complete" || undefined}>{progress.state === "pending"
            ? progress.version > 0
              ? "Aguardando preparo"
              : "Pedido aceito"
            : progress.state === "in_progress"
              ? "Em preparo"
              : "Pronto"}</span>
        </p>
        {Boolean(error) && (
          <p role="alert">Erro ao conectar. Tente novamente.</p>
        )}
        {progress.state !== "complete" && (
          <PreparationActionButton
            phase={action}
            type="button"
            size="lg"
            className={`min-h-11 w-full font-bold ${catalogReadingTextClassName}`}
            disabled={busy}
            aria-label={`${label} · ${product.name}`}
            onClick={(event) => {
              void onAdvance(event.currentTarget);
            }}
          >
            {label}
          </PreparationActionButton>
        )}
      </section>
    </OrderItemCard>
  );
}

function WorkHistory({
  scope,
  orderId,
  order,
}: {
  scope: Scope;
  orderId: Id<"catalogOperationalOrders">;
  order?: BasketOrder;
}) {
  const data = useQuery(api.catalog.preparation.detail, { ...scope, orderId });
  if (data === undefined)
    return (
      <p role="status" className={catalogReadingTextClassName}>
        Carregando...
      </p>
    );
  if (data === null) throw new Error("preparation_unavailable");
  const completeWork =
    data.items.length > 0 &&
    data.items.every(({ progress }) => progress.state === "complete");
  const started = data.items.some(
    ({ progress }) =>
      progress.state === "in_progress" || progress.state === "complete",
  );
  return (
    <>
      <OrderQueueProgress
        context="production"
        presentation="history"
        fulfillment={data.fulfillment}
        currentKey={
          !data.items.length
            ? undefined
            : completeWork
              ? "ready"
              : started
                ? "preparing"
                : "received"
        }
        completedKeys={[
          "received",
          ...(completeWork ? ["preparing", "ready"] : []),
        ]}
        attention={!data.items.length}
      />
      <HistoryRecord
        as="p"
        eventKey={`catalog:${orderId}:accepted`}
        at={data.acceptedAt}
        className={catalogReadingTextClassName}
      >
        Pedido aceito · {time(data.acceptedAt)}
      </HistoryRecord>
      {data.items.map(({ product, progress }) => (
        <section key={product.itemKey}>
          {"startedAt" in progress && progress.startedAt !== undefined && (
            <HistoryRecord
              eventKey={`production:${orderId}:${product.itemKey}:start`}
              at={progress.startedAt}
              className={catalogReadingTextClassName}
            >
              <h4 className="font-semibold">{product.name}</h4>
              <p>
                Em preparo ·{" "}
                {"startedBy" in progress && progress.startedBy && (
                  <>{progress.startedBy.name} · </>
                )}
                {time(progress.startedAt)}
              </p>
            </HistoryRecord>
          )}
          {"completedAt" in progress && progress.completedAt !== undefined && (
            <HistoryRecord
              eventKey={`production:${orderId}:${product.itemKey}:complete`}
              at={progress.completedAt}
              className={catalogReadingTextClassName}
            >
              <h4 className="font-semibold">{product.name}</h4>
              <p>
                Pronto ·{" "}
                {"completedBy" in progress && progress.completedBy && (
                  <>{progress.completedBy.name} · </>
                )}
                {time(progress.completedAt)}
              </p>
            </HistoryRecord>
          )}
        </section>
      ))}
      {order && (
        <>
          <AuthorizedOrderFinancialHistory scope={scope} order={order} />
          <ProductionPrintHistory
            credential={scope.credential}
            unit={scope.unit}
            order={order}
          />
        </>
      )}
    </>
  );
}
