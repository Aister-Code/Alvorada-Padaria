import { HistoryRecord } from "../operations/OperationalHistory";
import { AuthorizedOrderFinancialHistory } from "../operations/OrderFinancialHistory";
import { useItemPreparationControls } from "../operations/ItemPreparationReturn";
import { retainedQueueRows } from "../operations/retainedQueueRows";
import { EncomendaProductionReference } from "../encomendas/EncomendaProductionReference";
import { OperationalItemCard } from "../catalog/_components/OperationalItemCard";
import {
  OrderPreparationFeedbackBoundary,
  usePreparationCompletionFeedback,
} from "../operations/PreparationCompletionFeedback";
import { OrderActionsMenu } from "../operations/OrderActionsMenu";
import { OrderSectionActions } from "../operations/OrderSectionActions";
import { useRef, useState } from "react";
import { useQuery } from "convex/react";
import {
  useQueueRowsViewed,
  type QueueNoticeScope,
} from "@/pages/dashboard/_lib/useOperationalQueueNotices";
import { ConvexError } from "convex/values";
import type { Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { PreparationActionButton } from "../operations/PreparationActionButton";
import {
  OrderSummaryCard,
  OperationalOrderHeading,
} from "../catalog/_components/OrderSummaryCard";
import { OrderItemCard } from "../catalog/_components/OrderItemCard";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import { OrderQueueProgress } from "../catalog/_components/OrderQueueProgress";
import { OperationalOrderSearch } from "../catalog/_components/OperationalOrderSearch";
import { OperationalOrderContact } from "../catalog/_components/OperationalOrderContact";
import { ProductionPrintControl } from "../operations/ProductionPrintControl";
import { ProductionPrintHistory } from "../operations/ProductionPrintHistory";
import { OperationalStageConversations } from "../catalog/_components/OperationalStageConversations";
import { TrackingBoundary } from "../catalog/_components/OrderTracking";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import {
  catalogReadingTextClassName,
  catalogSectionTitleClassName,
  catalogProductDescriptionToneClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
type Scope = {
  credential: string;
  unit: string;
  sector: "cozinha" | "atendimento";
};
type WorkRow = import("convex/server").FunctionReturnType<
  typeof api.venda.presencialPreparation.queue
>["page"][number];
const text = `${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName}`;
const action = `min-h-11 ${catalogReadingTextClassName}`;
function modality(value: string, number?: number, area?: string) {
  return value === "mesa"
    ? `${area === "calcada" ? "Calçada" : area === "salao" ? "Salão" : "Mesa"} ${number === undefined ? "" : String(number).padStart(2, "0")}`
    : "Balcão";
}
export function PresencialWorkPanel({
  scope: incoming,
  noticeScope,
}: {
  scope: Scope;
  noticeScope?: QueueNoticeScope;
}) {
  const scope: Scope = {
    credential: incoming.credential,
    unit: incoming.unit,
    sector: incoming.sector,
  };
  const [selected, setSelected] = useState<Id<"pedidos"> | null>(null);
  const [selectedCursor, setSelectedCursor] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  return (
    <OrderPreparationFeedbackBoundary credential={scope.credential}>
      <section
        data-production-feedback-scope
        data-order-feedback-context={JSON.stringify([
          scope.credential,
          scope.unit,
          scope.sector,
          search,
        ])}
        className="space-y-3 border-t border-[#e6dfd5] pt-3 dark:border-border/50"
      >
        <div className="flex items-center gap-2">
          <h3 className={`min-w-0 flex-1 ${catalogSectionTitleClassName}`}>
            Balcão e Mesas
          </h3>
          <OperationalStageConversations
            credential={scope.credential}
            unit={scope.unit}
            selection={{
              kind: "production",
              origin: "presencial",
              sector: scope.sector,
            }}
            label="Produção de Balcão e Mesas"
          />
        </div>
        <TrackingBoundary
          key={`${scope.credential}:${scope.unit}:${scope.sector}`}
          audience="operator"
        >
          <>
            <OperationalOrderSearch
              value={search}
              onChange={(value) => {
                setSearch(value);
                setSelected(null);
                setSelectedCursor(null);
              }}
            />
            <Queue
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
          </>
        </TrackingBoundary>
      </section>
    </OrderPreparationFeedbackBoundary>
  );
}
function Queue({
  scope,
  selected,
  selectedCursor,
  onSelect,
  cursor = null,
  shownOrders = [],
  noticeScope,
  search,
}: {
  scope: Scope;
  selected: Id<"pedidos"> | null;
  selectedCursor: string | null;
  onSelect: (id: Id<"pedidos"> | null, cursor: string | null) => void;
  cursor?: string | null;
  shownOrders?: readonly Id<"pedidos">[];
  noticeScope?: QueueNoticeScope;
  search: string;
}) {
  const data = useQuery(api.venda.presencialPreparation.queue, {
      ...scope,
      ...(search.trim() ? { search } : {}),
      paginationOpts: { numItems: 20, cursor },
    }),
    [more, setMore] = useState<string | null>(null),
    [openedSummary, setOpenedSummary] = useState<WorkRow | null>(null),
    [openedPosition, setOpenedPosition] = useState(0);
  const liveSelected = useQuery(
    api.venda.presencialPreparation.detail,
    selected &&
      selectedCursor === cursor &&
      openedSummary?.pedidoId === selected
      ? { ...scope, pedidoId: selected }
      : "skip",
  );
  const openSections = useRef(new Map<Id<"pedidos">, Set<string>>());
  function noteOpen(
    row: WorkRow,
    position: number,
    section: string,
    open: boolean,
  ) {
    const sections =
      openSections.current.get(row.pedidoId) ?? new Set<string>();
    if (open) sections.add(section);
    else sections.delete(section);
    openSections.current.set(row.pedidoId, sections);
    if (open) {
      setOpenedSummary(row);
      setOpenedPosition(position);
      onSelect(row.pedidoId, cursor);
    } else if (selected === row.pedidoId && !sections.size)
      onSelect(null, cursor);
  }
  useQueueRowsViewed(
    noticeScope ?? null,
    "separacao",
    data?.page.map((row) => row.noticeToken),
  );
  if (!data)
    return (
      <p role="status" className={text}>
        Carregando...
      </p>
    );
  const ownsSelection = selectedCursor === cursor;
  const nativeRows = data.page.filter(
    (row, index) =>
      !shownOrders.includes(row.pedidoId) &&
      (row.pedidoId !== selected || ownsSelection) &&
      data.page.findIndex((item) => item.pedidoId === row.pedidoId) === index,
  );
  const rows = retainedQueueRows(
    nativeRows,
    (row) => row.pedidoId,
    selected
      ? {
          key: selected,
          row: openedSummary?.pedidoId === selected ? openedSummary : null,
          position: openedPosition,
          ownsPage: ownsSelection,
          current: liveSelected?.summary,
        }
      : null,
  );
  return (
    <>
      {data.isDone && !cursor && !rows.length && !more && (
        <p className={text}>Nenhum item presencial em preparo.</p>
      )}
      {rows.map((row, position) => (
        <OrderSummaryCard
          key={row.pedidoId}
          operational
          facts={row.cardSummary}
          title={`Pedido #${row.numero} · ${row.name}`}
          orderIdentity={`presencial:${row.pedidoId}`}
          protocol={row.numero}
          totalCents={row.cardSummary?.totalCents}
          orderItems={
            <InlineOrderSection
              title="Pedido"
              actions={
                <OrderSectionActions
                  scope={{
                    ...scope,
                    mode:
                      scope.sector === "cozinha" ? "producao" : "atendimento",
                  }}
                  order={{ kind: "presencial", pedidoId: row.pedidoId }}
                />
              }
              onOpenChange={(open) => {
                noteOpen(row, position, "pedido", open);
              }}
            >
              <TrackingBoundary audience="operator" key={row.pedidoId}>
                <Detail scope={scope} pedidoId={row.pedidoId} />
              </TrackingBoundary>
            </InlineOrderSection>
          }
          heading={
            <OperationalOrderHeading
              name={row.cardSummary?.customerName || `Pedido #${row.numero}`}
              timestamp={row.cardSummary?.submittedAt}
            />
          }
          tools={
            <>
              {row.sentAt !== undefined && (
                <ProductionPrintControl
                  credential={scope.credential}
                  unit={scope.unit}
                  order={{ kind: "presencial", pedidoId: row.pedidoId }}
                />
              )}
              <OperationalOrderContact
                credential={scope.credential}
                unit={scope.unit}
                order={{ kind: "presencial", pedidoId: row.pedidoId }}
                protocol={row.numero}
              />
            </>
          }
          contact={
            <OperationalOrderContact
              credential={scope.credential}
              unit={scope.unit}
              order={{ kind: "presencial", pedidoId: row.pedidoId }}
              protocol={row.numero}
              presentation="status"
              expanded={ownsSelection && selected === row.pedidoId}
            />
          }
          actions={
            <OrderActionsMenu
              scope={{
                ...scope,
                mode: scope.sector === "cozinha" ? "producao" : "atendimento",
              }}
              order={{ kind: "presencial", pedidoId: row.pedidoId }}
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
              <TrackingBoundary audience="operator" key={row.pedidoId}>
                <WorkHistory scope={scope} pedidoId={row.pedidoId} />
              </TrackingBoundary>
            </InlineOrderSection>
          }
        >
          <span className={`block ${catalogProductDescriptionToneClassName}`}>
            {modality(row.modalidade, row.mesaNumero, row.mesaArea)}
          </span>
        </OrderSummaryCard>
      ))}
      {more ? (
        <Queue
          scope={scope}
          search={search}
          selected={selected}
          selectedCursor={selectedCursor}
          shownOrders={[...shownOrders, ...rows.map((row) => row.pedidoId)]}
          onSelect={onSelect}
          cursor={more}
          noticeScope={noticeScope}
        />
      ) : !data.isDone ? (
        <Button
          variant="outline"
          className={action}
          onClick={() => setMore(data.continueCursor)}
        >
          Carregar mais
        </Button>
      ) : null}
    </>
  );
}
function Detail({
  scope,
  pedidoId,
}: {
  scope: Scope;
  pedidoId: Id<"pedidos">;
}) {
  const data = useQuery(api.venda.presencialPreparation.detail, {
      ...scope,
      pedidoId,
    }),
    http = useClientRequests(),
    feedback = usePreparationCompletionFeedback();
  const pending = useRef<{ payload: string; id: string } | null>(null),
    inFlight = useRef(false),
    [busy, setBusy] = useState(false);
  const preparation = useItemPreparationControls(
    {
      credential: scope.credential,
      unit: scope.unit,
      mode: scope.sector === "cozinha" ? "producao" : "atendimento",
    },
    { kind: "presencial", pedidoId },
    false,
  );
  if (!data)
    return (
      <p role="status" className={text}>
        Carregando...
      </p>
    );
  async function complete(
    itemId: Id<"itensPedido">,
    version: number,
    source?: HTMLElement,
    waiting = false,
  ) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    const notice = feedback.begin(scope.credential, source);
    const payload = JSON.stringify({
      itemId,
      expectedVersion: version,
      waiting,
    });
    if (pending.current?.payload !== payload)
      pending.current = { payload, id: clientRequestId() };
    try {
      const args = {
        ...scope,
        itemId,
        expectedVersion: version,
        requestId: pending.current.id,
      };
      if (waiting) {
        await http.mutation(api.venda.presencialPreparation.start, args);
        notice.success("start");
      } else {
        const result = await http.mutation(
          api.venda.presencialPreparation.complete,
          args,
        );
        notice.success("complete", result.completion);
      }
      pending.current = null;
    } catch (error) {
      notice.error(
        error instanceof ConvexError && String(error.data) === "mesas_conflict"
          ? "Pedido atualizado. Revise antes de concluir."
          : "Não foi possível salvar. Tente novamente.",
      );
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  const completeWork =
    data.items.length > 0 &&
    data.items.every((item) => item.state === "pronto");
  return (
    <>
      {feedback.node}
      {preparation.node}
      {data.encomendaDueAt !== undefined && (
        <EncomendaProductionReference
          credential={scope.credential}
          unit={scope.unit}
          pedidoId={pedidoId}
          dueAt={data.encomendaDueAt}
        />
      )}
      <OrderQueueProgress
        showSteps={false}
        context="production"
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
              ? "Concluído"
              : scope.sector === "cozinha"
                ? "Em preparo"
                : "Em separação"
        }
        nextLabel={
          data.items.length ? "Conferência" : "Consultar situação do pedido"
        }
        attention={!data.items.length}
      />
      {data.items.map((item) => (
        <PreparationItemCard
          item={item}
          preparationEmphasis={item.state !== "pronto"}
          actions={preparation.action(item.id)}
          key={item.id}
          name={item.name}
          quantity={item.quantity}
          note={item.note}
          composition={
            item.description ? [{ description: item.description }] : []
          }
          size={item.option}
          sizeLabel={
            item.optionType &&
            ["tamanho", "pizza_tamanho"].includes(item.optionType)
              ? "Tamanho"
              : "Opção"
          }
          sections={
            item.additions.length || item.upgrade
              ? [
                  {
                    label: "Adicionais",
                    additions: [
                      ...item.additions,
                      ...(item.upgrade ? [item.upgrade] : []),
                    ],
                    removals: [],
                  },
                ]
              : []
          }
        >
          <p className={`mt-2 ${text}`}>
            <span data-preparation-emphasis-text>{item.waitingForPreparation
              ? "Aguardando preparo"
              : item.state === "pronto"
                ? "Concluído"
                : "Em preparo"}</span>
          </p>
          {item.state === "em_producao" && (
            <PreparationActionButton
              phase={item.waitingForPreparation ? "start" : "complete"}
              className={`${action} mt-3 w-full font-bold`}
              disabled={busy}
              onClick={(event) =>
                void complete(
                  item.id,
                  item.version,
                  event.currentTarget,
                  item.waitingForPreparation,
                )
              }
            >
              {busy
                ? "Salvando..."
                : item.waitingForPreparation
                  ? "Iniciar preparo"
                  : scope.sector === "cozinha"
                    ? "Concluir preparo"
                    : "Concluir separação"}
            </PreparationActionButton>
          )}
        </PreparationItemCard>
      ))}
    </>
  );
}

function WorkHistory({
  scope,
  pedidoId,
}: {
  scope: Scope;
  pedidoId: Id<"pedidos">;
}) {
  const data = useQuery(api.venda.presencialPreparation.detail, {
    ...scope,
    pedidoId,
  });
  if (!data)
    return (
      <p role="status" className={text}>
        Carregando...
      </p>
    );
  const completeWork =
    data.items.length > 0 &&
    data.items.every((item) => item.state === "pronto");
  return (
    <>
      <OrderQueueProgress
        context="production"
        presentation="history"
        currentKey={
          !data.items.length ? undefined : completeWork ? "ready" : "preparing"
        }
        completedKeys={[
          "received",
          ...(completeWork ? ["preparing", "ready"] : []),
        ]}
        attention={!data.items.length}
      />
      {data.items.map((item) => (
        <HistoryRecord
          key={item.id}
          as="section"
          eventKey={`production:${item.id}:complete`}
          at={item.completedAt ?? null}
          className={text}
        >
          <h4 className="font-semibold">{item.name}</h4>
          {item.completedAt !== undefined && (
            <p>
              Concluído · {new Date(item.completedAt).toLocaleString("pt-BR")}
            </p>
          )}
        </HistoryRecord>
      ))}
      <AuthorizedOrderFinancialHistory
        scope={scope}
        order={{ kind: "presencial", pedidoId }}
      />
      <ProductionPrintHistory
        credential={scope.credential}
        unit={scope.unit}
        order={{ kind: "presencial", pedidoId }}
      />
    </>
  );
}

function PreparationItemCard({
  item,
  ...props
}: {
  item: NonNullable<
    import("convex/server").FunctionReturnType<
      typeof api.venda.presencialPreparation.detail
    >
  >["items"][number];
} & React.ComponentProps<typeof OrderItemCard>) {
  return item.configuration ? (
    <OperationalItemCard item={item.configuration}>
      {props.children}
    </OperationalItemCard>
  ) : (
    <OrderItemCard {...props} saleUnit={item.saleUnit} />
  );
}
