import { formatItemCount } from "@/pages/catalog/_components/catalogQuantityPresentation";
import {
  OperationalSaleReceipt,
  OperationalSaleLineDialog,
  type OperationalSaleLine,
} from "../catalog/_components/OperationalSaleReceipt";
import { OperationalRegisteredLineEditor } from "../operations/OperationalRegisteredLineEditor";
import type { OrderQueueView } from "../catalog/_components/OrderQueueLayout";
import { OperationalTableIdentity } from "../catalog/_components/OperationalTableIdentity";
import { TableMap, tableGroupLabel } from "./TableMap";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { OperationalAccountPayment } from "../operations/OperationalAccountPayment";
import { PresencialOrderObservation } from "../catalog/_components/OrderItemsPreview";
import { recipe } from "@/convex/catalog/preparationRecipe";
import {
  orderItemNotePresentation,
  orderItemSectionParts,
} from "../catalog/_components/orderItemSectionPresentation";
import { OperationalOrderFacts } from "../catalog/_components/OperationalOrderFacts";
import { OrderFulfillmentControl } from "../operations/OrderFulfillmentControl";
import { OrderPaymentDetails } from "../operations/OrderPaymentDetails";
import { OrderConferencePrimary } from "../operations/OrderConferenceBoard";
import { OrderConferenceHistory } from "../operations/OperationalTimelines";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { OrderChanges, OrderChangeHistory } from "../operations/OrderChanges";
import { OrderActionsMenu } from "../operations/OrderActionsMenu";
import { OrderSectionActions } from "../operations/OrderSectionActions";
import { OrderCorrectionTasks } from "../operations/OrderCorrectionTasks";
import { useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import type { FunctionReference, FunctionReturnType } from "convex/server";
import type { Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import CustomerPicker from "../clientes/CustomerPicker";
import {
  clientRequestId,
  useClientRequests,
  type ClientSummary,
} from "../clientes/clientRequests";
import {
  OrderSummaryCard,
  OperationalOrderHeading,
  useOrderItemsProvided,
  useOrderCardControls,
} from "../catalog/_components/OrderSummaryCard";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import { OperationalOrderContact } from "../catalog/_components/OperationalOrderContact";
import { ProductionPrintControl } from "../operations/ProductionPrintControl";
import {
  CatalogChoiceMarker,
  catalogPageTitleClassName,
  catalogReadingTextClassName,
  catalogSectionTitleClassName,
  catalogProductDescriptionToneClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
import { OperationalSaleEntry, type SaleEntryDraft } from "../catalog/_components/OperationalSaleEntry";
import { useOperationalDraft } from "../venda/_components/useSaleDraft";
import { BasketHistory } from "../operations/BasketControl";
import { PaymentControl, PaymentHistory } from "../operations/PaymentControl";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { hasOperationalRole } from "@/convex/auth/rolePermissions";
import type { BagInput } from "@/convex/catalog/bagContracts";

type Scope = { credential: string; unit: string };
type TableDetail = FunctionReturnType<typeof api.venda.mesas.detail>;
type Tables = FunctionReturnType<typeof api.venda.mesas.tables>;
type Detail = FunctionReturnType<typeof api.venda.mesas.detail>;
import type { TableScreen } from "./tableNavigation";

const label = (key: string) =>
  `${key.startsWith("salao:") ? "Salão" : "Calçada"} ${key.split(":")[1]}`;
const groupLabel = (keys: string[]) => keys.map(label).join(" + ");
const money = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const reading = `${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName}`;
const actionClass = `min-h-11 font-bold ${catalogReadingTextClassName}`;
const panelClass =
  "space-y-3 rounded-[14px] border border-[#e6dfd5] bg-white p-3 dark:border-border/50 dark:bg-card";
function failure(error: unknown) {
  const code = error instanceof ConvexError ? String(error.data) : "";
  const messages: Record<string, string> = {
    mesas_conflict:
      "Mesas ou comanda atualizadas em outra aba. Revise antes de salvar.",
    mesas_occupied: "Mesa ocupada. Finalize as comandas antes de desativar.",
    mesas_inactive: "Mesa desativada. Confira a configuração.",
    mesas_invalid: "Confira os dados antes de salvar.",
    mesas_registered:
      "Rodada já registrada. Adicione o consumo na próxima rodada.",
    mesas_empty_round: "Adicione ao menos um item antes de registrar.",
    mesas_draft: "Registre a rodada antes de solicitar o fechamento.",
    mesas_closed: "Comanda fechada para alterações.",
    mesas_price: "Preço indisponível. Confira o produto.",
    mesas_route: "Setor de preparo pendente. Solicite revisão ao gerente.",
    mesas_not_empty: "Comanda com consumo. Solicite o fechamento.",
    client_forbidden: "Acesso não autorizado. Faça login novamente.",
    client_unauthenticated: "Acesso não autorizado. Faça login novamente.",
  };
  return messages[code] ?? "Não foi possível salvar. Tente novamente.";
}
function useActions(scope: Scope) {
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback(),
    inFlight = useRef(false),
    pending = useRef<{ payload: string; requestId: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function run(
    reference: FunctionReference<"mutation">,
    data: Record<string, unknown>,
    success: string,
    onSuccess?: (result: {
      comandaId?: Id<"presencialComandas">;
      version: number;
    }) => void,
    feedbackOwner: "panel" | "caller" | "dialog" = "panel",
    operationId?: string,
  ) {
    if (inFlight.current) {
      if (feedbackOwner !== "panel")
        throw new Error("client_operation_pending");
      return false;
    }
    inFlight.current = true;
    if (feedbackOwner === "panel") feedback.clear();
    setBusy(true);
    const payload = JSON.stringify(data);
    if (pending.current?.payload !== payload)
      pending.current = { payload, requestId: clientRequestId() };
    try {
      const result = await http.mutation(reference, {
        ...scope,
        ...data,
        requestId: operationId ?? pending.current.requestId,
      });
      pending.current = null;
      if (feedbackOwner !== "caller")
        feedback.show({ kind: "success", message: success });
      onSuccess?.(result);
      return true;
    } catch (reason) {
      if (feedbackOwner !== "panel") throw reason;
      feedback.show({ kind: "error", message: failure(reason) });
      return false;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  return {
    run,
    busy,
    feedback: feedback.node,
  };
}

export function TablesPanel(
  props: Omit<Parameters<typeof TablesPanelBody>[0], "closeEmpty">,
) {
  const closeEmpty = useActions(props.scope);
  const { onBusyChange } = props;
  useEffect(() => {
    onBusyChange?.(closeEmpty.busy);
  }, [onBusyChange, closeEmpty.busy]);
  return (
    <>
      {closeEmpty.feedback}
      <TablesPanelBody {...props} closeEmpty={closeEmpty} />
    </>
  );
}

function TablesPanelBody({
  scope,
  manager,
  screen,
  navigate,
  renderEvents,
  search = "",
  layout = "grid",
  closeEmpty,
  onStartSale,
  pageHeadingProvided = false,
}: {
  scope: Scope;
  manager: boolean;
  screen: TableScreen;
  navigate: (screen: TableScreen) => void;
  renderEvents: (pedidoId: Id<"pedidos">) => ReactNode;
  search?: string;
  layout?: OrderQueueView;
  closeEmpty: ReturnType<typeof useActions>;
  onBusyChange?: (busy: boolean) => void;
  onStartSale?: () => void;
  pageHeadingProvided?: boolean;
}) {
  const [closingId, setClosingId] = useState<Id<"presencialComandas"> | null>(
    null,
  );
  const [closeRequest, setCloseRequest] = useState<{
    comandaId: Id<"presencialComandas">;
    expectedVersion: number;
  } | null>(null);
  const [entryAccountId, setEntryAccountId] =
    useState<Id<"presencialComandas"> | null>(null);
  const entryControls = (id: Id<"presencialComandas">) => ({
    entryOpen: entryAccountId === id,
    onEntryOpenChange: (open: boolean) => setEntryAccountId(open ? id : null),
  });
  const searching =
    Boolean(search.trim()) &&
    screen.kind !== "settings" &&
    screen.kind !== "open";
  const data = useQuery(api.venda.mesas.tables, scope);
  const matches = useQuery(
    api.venda.mesas.tables,
    searching ? { ...scope, search } : "skip",
  );
  const selectedGroup =
    screen.kind === "table"
      ? (data?.groups.find((group) => group.includes(screen.key)) ?? [
          screen.key,
        ])
      : undefined;
  const tableAccounts = selectedGroup
    ? data?.comandas.filter((account) =>
        selectedGroup.includes(account.tableKey),
      )
    : undefined;
  const candidateId =
    screen.kind === "comanda"
      ? screen.id
      : tableAccounts?.length === 1 &&
          tableAccounts[0].cardSummary?.itemCount === 0
        ? tableAccounts[0].id
        : undefined;
  const candidate = useQuery(
    api.venda.mesas.detail,
    candidateId ? { ...scope, comandaId: candidateId } : "skip",
  );
  function closeAccount(request: {
    comandaId: Id<"presencialComandas">;
    expectedVersion: number;
  }) {
    setClosingId(request.comandaId);
    if (screen.kind === "table" && candidate)
      navigate({
        kind: "comanda",
        key: candidate.tableKey,
        id: request.comandaId,
      });
    void closeEmpty
      .run(
        api.venda.mesas.changeState,
        { ...request, state: "cancelada" },
        "Comanda fechada.",
        () => {
          setCloseRequest(null);
          navigate({ kind: "home" });
        },
      )
      .finally(() => setClosingId(null));
  }
  const [mapSelection, setMapSelection] = useState({
    area: "salao",
    filter: "all",
  });
  if (!data)
    return (
      <p role="status" className={reading}>
        Carregando...
      </p>
    );
  if (screen.kind === "settings")
    return <Settings scope={scope} data={data} manager={manager} />;
  const groups = [
    ...data.groups,
    ...data.activeKeys
      .filter((key) => !data.groups.some((group) => group.includes(key)))
      .map((key) => [key]),
  ];
  if (screen.kind === "open")
    return (
      <OpenComanda
        scope={scope}
        tableKey={screen.key}
        version={data.version}
        navigate={navigate}
      />
    );
  if (candidateId && !candidate)
    return (
      <p role="status" className={reading}>
        Carregando...
      </p>
    );
  if (
    candidateId &&
    candidate &&
    (candidate.emptyCloseEligible ||
      (closeEmpty.busy && closingId === candidateId))
  )
    return (
      <>
        <Comanda
          key={candidateId}
          {...entryControls(candidateId)}
          scope={scope}
          id={candidateId}
          renderEvents={renderEvents}
          section="operations"
          hideTableHeading={pageHeadingProvided}
          closingEmpty={closeEmpty.busy && closingId === candidateId}
          onCloseEmpty={() => {
            const request = {
              comandaId: candidateId,
              expectedVersion: candidate.version,
            };
            if (["aberto", "reaberto"].includes(candidate.orderStatus))
              setCloseRequest(request);
            else closeAccount(request);
          }}
        />
        {closeRequest && (
          <OperationalDialog
            open
            title="Encerrar este rascunho?"
            busy={closeEmpty.busy}
            onClose={() => setCloseRequest(null)}
            footer={
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="min-h-11 flex-1"
                  disabled={closeEmpty.busy}
                  onClick={() => setCloseRequest(null)}
                >
                  Voltar
                </Button>
                <Button
                  className="min-h-11 flex-1"
                  disabled={closeEmpty.busy}
                  onClick={() => closeAccount(closeRequest)}
                >
                  Encerrar rascunho
                </Button>
              </div>
            }
          >
            <p className={catalogReadingTextClassName}>
              O registro e o histórico do pedido serão preservados.
            </p>
          </OperationalDialog>
        )}
      </>
    );
  if (screen.kind === "comanda")
    return (
      <SelectedComanda
        scope={scope}
        id={screen.id}
        {...entryControls(screen.id)}
        summary={data.comandas.find((comanda) => comanda.id === screen.id)}
        renderEvents={renderEvents}
      />
    );
  if (screen.kind === "table") {
    const group = groups.find((keys) => keys.includes(screen.key)) ?? [
      screen.key,
    ];
    const list = data.comandas.filter((comanda) =>
      group.includes(comanda.tableKey),
    );
    if (!list.length)
      return (
        <OpenComanda
          scope={scope}
          tableKey={screen.key}
          version={data.version}
          navigate={navigate}
        />
      );
    if (list.length === 1)
      return (
        <SelectedComanda
          scope={scope}
          id={list[0].id}
          {...entryControls(list[0].id)}
          summary={list[0]}
          renderEvents={renderEvents}
        />
      );
    return (
      <section aria-label="Fichas da mesa" className="space-y-4 py-4">
        {group.length > 1 && (
          <p className={reading}>{tableGroupLabel(group)}</p>
        )}
        <div className="divide-y divide-border">
          {list.map((comanda) => (
            <Button
              key={comanda.id}
              aria-label={`${comanda.cardSummary?.customerName || comanda.cliente || "Consumidor final"} · Pedido #${comanda.numero} · ${money((comanda.cardSummary?.payment?.balanceCents ?? Math.round(comanda.total * 100)) / 100)}`}
              variant="ghost"
              className={`h-auto min-h-20 w-full justify-start gap-3 whitespace-normal rounded-none px-1 py-4 text-left ${catalogReadingTextClassName}`}
              onClick={() =>
                navigate({
                  kind: "comanda",
                  key: comanda.tableKey,
                  id: comanda.id,
                })
              }
            >
              <span className="min-w-0 flex-1">
                <strong className="block break-words">
                  {comanda.cardSummary?.customerName ||
                    comanda.cliente ||
                    "Consumidor final"}
                </strong>
                <span className="block text-sm text-muted-foreground">
                  Pedido #{comanda.numero}
                </span>
              </span>
              <strong className="shrink-0 tabular-nums">
                {money(
                  (comanda.cardSummary?.payment?.balanceCents ??
                    Math.round(comanda.total * 100)) / 100,
                )}
              </strong>
              <ChevronRight className="size-5 shrink-0" aria-hidden="true" />
            </Button>
          ))}
        </div>
        {group
          .filter((key) => data.activeKeys.includes(key))
          .map((key) => (
            <Button
              key={key}
              variant="contextual"
              className={`${actionClass} w-full`}
              onClick={() => navigate({ kind: "open", key })}
            >
              Abrir outra ficha{group.length > 1 ? ` · ${label(key)}` : ""}
            </Button>
          ))}
      </section>
    );
  }

  return (
    <>
      <TableMap
        selection={mapSelection}
        onSelectionChange={setMapSelection}
        groups={groups}
        accounts={data.comandas}
        matchingKeys={matches?.comandas.map((comanda) => comanda.tableKey)}
        search={search}
        layout={layout}
        onSelect={(key) => navigate({ kind: "table", key })}
      />
      {onStartSale && (
        <Button
          variant="contextual"
          className={`${actionClass} mt-4 w-full`}
          onClick={onStartSale}
        >
          Abrir ficha sem mesa
        </Button>
      )}
    </>
  );
}

function Settings({
  scope,
  data,
  manager,
}: {
  scope: Scope;
  data: Tables;
  manager: boolean;
}) {
  const [draft, setDraft] = useState(() => ({
      version: data.version,
      activeKeys: data.activeKeys,
      groups: data.groups,
    })),
    [selected, setSelected] = useState<string[]>([]);
  const actions = useActions(scope),
    conflict = data.version > draft.version;
  function toggle(key: string) {
    setDraft((current) => {
      const active = current.activeKeys.includes(key),
        activeKeys = active
          ? current.activeKeys.filter((value) => value !== key)
          : [...current.activeKeys, key];
      return {
        ...current,
        activeKeys,
        groups: current.groups
          .map((group) => group.filter((value) => activeKeys.includes(value)))
          .filter((group) => group.length > 1),
      };
    });
    setSelected((current) => current.filter((value) => value !== key));
  }
  return (
    <>
      <h2 className={catalogSectionTitleClassName}>
        {manager ? "Configurar mesas" : "Agrupar mesas"}
      </h2>
      <p className={reading}>
        {manager
          ? "Ative as mesas em uso. "
          : "A ativação é feita pelo gerente. "}
        Para anexar, selecione duas ou mais mesas ativas e toque em Agrupar.
      </p>
      {conflict && (
        <>
          <p role="alert" className={reading}>
            Mesas atualizadas em outra aba. Revise antes de salvar.
          </p>
          <Button
            variant="outline"
            className={actionClass}
            disabled={actions.busy}
            onClick={() => {
              setDraft({
                version: data.version,
                activeKeys: data.activeKeys,
                groups: data.groups,
              });
              setSelected([]);
            }}
          >
            Recarregar configuração
          </Button>
        </>
      )}
      {(["salao", "calcada"] as const).map((area) => (
        <section key={area} className={panelClass}>
          <h3 className={catalogSectionTitleClassName}>
            {area === "salao" ? "Salão · 01–20" : "Calçada · 01–50"}
          </h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {data.tableKeys
              .filter((key) => key.startsWith(`${area}:`))
              .map((key) => {
                const active = draft.activeKeys.includes(key),
                  occupied = data.comandas.some(
                    (comanda) => comanda.tableKey === key,
                  );
                return (
                  <Button
                    key={key}
                    variant="outline"
                    className={`${actionClass} justify-start gap-2`}
                    aria-pressed={active}
                    aria-label={`Ativar ${label(key)}`}
                    disabled={!manager || actions.busy || (active && occupied)}
                    onClick={() => toggle(key)}
                  >
                    <CatalogChoiceMarker
                      active={active}
                      disabled={!manager || (active && occupied)}
                    />
                    {key.split(":")[1]}
                  </Button>
                );
              })}
          </div>
        </section>
      ))}
      <section className={panelClass}>
        <h3 className={catalogSectionTitleClassName}>Agrupamento</h3>
        {draft.groups.map((group) => (
          <div
            key={group.join("+")}
            className="flex flex-wrap items-center gap-2"
          >
            <p className={`min-w-0 flex-1 ${reading}`}>{groupLabel(group)}</p>
            <Button
              variant="outline"
              className={actionClass}
              disabled={actions.busy}
              onClick={() => {
                setDraft((current) => ({
                  ...current,
                  groups: current.groups.filter((value) => value !== group),
                }));
                setSelected([]);
              }}
            >
              Separar
            </Button>
          </div>
        ))}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {draft.activeKeys
            .filter((key) => !draft.groups.some((group) => group.includes(key)))
            .map((key) => (
              <Button
                key={key}
                variant="outline"
                className={`${actionClass} justify-start gap-2`}
                aria-pressed={selected.includes(key)}
                aria-label={`Agrupar ${label(key)}`}
                disabled={actions.busy}
                onClick={() =>
                  setSelected((current) =>
                    current.includes(key)
                      ? current.filter((value) => value !== key)
                      : [...current, key],
                  )
                }
              >
                <CatalogChoiceMarker active={selected.includes(key)} />
                {label(key)}
              </Button>
            ))}
        </div>
        <Button
          variant="outline"
          className={actionClass}
          disabled={actions.busy || selected.length < 2}
          onClick={() => {
            setDraft((current) => ({
              ...current,
              groups: [...current.groups, selected],
            }));
            setSelected([]);
          }}
        >
          Agrupar
        </Button>
      </section>
      {actions.feedback}
      <Button
        className={`${actionClass} w-full`}
        disabled={actions.busy || conflict}
        onClick={() =>
          void actions.run(
            api.venda.mesas.saveSettings,
            {
              expectedVersion: draft.version,
              activeKeys: draft.activeKeys,
              groups: draft.groups,
            },
            "Mesas salvas.",
            (result) =>
              setDraft((current) => ({ ...current, version: result.version })),
          )
        }
      >
        {actions.busy ? "Salvando..." : "Salvar"}
      </Button>
      <SettingsAudit scope={scope} />
    </>
  );
}
function SettingsAudit({
  scope,
  cursor = null,
}: {
  scope: Scope;
  cursor?: string | null;
}) {
  const rows = useQuery(api.venda.mesas.settingsAudit, {
      ...scope,
      paginationOpts: { numItems: 10, cursor },
    }),
    [more, setMore] = useState(false);
  return (
    <section className="space-y-2">
      <h3 className={catalogSectionTitleClassName}>
        Histórico de configuração
      </h3>
      {rows?.page.map((row) => (
        <details key={row.id} className={panelClass}>
          <summary className={reading}>
            {new Date(row.at).toLocaleString("pt-BR")} · {row.actor}
          </summary>
          {[row.before, row.after].map((value, index) => {
            const config = value
              ? (JSON.parse(value) as {
                  activeKeys: string[];
                  groups: string[][];
                })
              : null;
            return (
              <div key={index} className={reading}>
                <strong>{index ? "Depois" : "Antes"}</strong>
                <p>
                  Ativas:{" "}
                  {config?.activeKeys.map(label).join(", ") || "Nenhuma"}
                </p>
                <p>
                  Agrupamentos:{" "}
                  {config?.groups.map(groupLabel).join("; ") || "Nenhum"}
                </p>
              </div>
            );
          })}
        </details>
      ))}
      {rows &&
        !rows.isDone &&
        (more ? (
          <SettingsAudit scope={scope} cursor={rows.continueCursor} />
        ) : (
          <Button
            variant="outline"
            className={actionClass}
            onClick={() => setMore(true)}
          >
            Carregar mais
          </Button>
        ))}
    </section>
  );
}
function OpenComanda({
  scope,
  tableKey,
  version,
  navigate,
}: {
  scope: Scope;
  tableKey: string;
  version: number;
  navigate: (screen: TableScreen) => void;
}) {
  const [client, setClient] = useState<ClientSummary | null>(null),
    actions = useActions(scope);
  const registry = useQuery(api.clients.manage.registryState, scope);
  const selectedClient = client ?? registry?.general ?? null;
  const [choosing, setChoosing] = useState(false);
  return (
    <>
      <h2 className={`${catalogSectionTitleClassName} pt-4`}>Nova ficha</h2>
      <Button
        type="button"
        variant="ghost"
        className={`h-auto min-h-14 w-full justify-between whitespace-normal px-0 text-left ${catalogReadingTextClassName}`}
        disabled={actions.busy}
        onClick={() => setChoosing(true)}
      >
        {selectedClient?.name ?? "Selecionar cliente"}
        <ChevronDown aria-hidden="true" className="size-5 shrink-0" />
      </Button>
      {choosing && (
        <OperationalDialog
          open
          title="Cliente"
          busy={actions.busy}
          onClose={() => setChoosing(false)}
        >
          <CustomerPicker
            unit={scope.unit}
            delivery={false}
            showHeading={false}
            selectAfterCreate
            value={selectedClient}
            disabled={actions.busy}
            onChange={(next) => {
              setClient(next);
              setChoosing(false);
            }}
          />
        </OperationalDialog>
      )}
      {actions.feedback}
      <Button
        className={`${actionClass} w-full`}
        disabled={!selectedClient || actions.busy}
        onClick={() =>
          selectedClient &&
          void actions.run(
            api.venda.mesas.openComanda,
            {
              expectedVersion: version,
              tableKey,
              clientId: selectedClient._id,
            },
            "Comanda aberta.",
            (result) =>
              result.comandaId &&
              navigate({
                kind: "comanda",
                key: tableKey,
                id: result.comandaId,
              }),
          )
        }
      >
        {actions.busy ? "Salvando..." : "Abrir ficha"}
      </Button>
    </>
  );
}
function SelectedComanda({
  scope,
  id,
  renderEvents,
  summary,
  entryOpen,
  onEntryOpenChange,
}: {
  scope: Scope;
  id: Id<"presencialComandas">;
  renderEvents: (pedidoId: Id<"pedidos">) => ReactNode;
  summary?: Tables["comandas"][number];
  entryOpen?: boolean;
  onEntryOpenChange?: (open: boolean) => void;
}) {
  // The already selected order can be absent from the current queue page.
  const data = useQuery(api.venda.mesas.detail, { ...scope, comandaId: id });
  const actions = useActions(scope);
  if (!data)
    return (
      <p role="status" className={reading}>
        Carregando...
      </p>
    );
  const count = data.items
    .filter((item) => item.status === "ativo")
    .reduce((sum, item) => sum + item.quantidade, 0);
  const forwarded = summary
    ? summary.cardSummary?.productionForwarded === true
    : data.rounds.some((round) => round.registeredAt !== undefined);
  return (
    <>
      <OrderCorrectionTasks
        scope={scope}
        order={{ kind: "presencial", pedidoId: data.pedidoId }}
      />
      <OrderSummaryCard
        operational
        serviceSummary={summary?.cardSummary?.service}
        orderIdentity={`presencial:${data.pedidoId}`}
        attendant={summary?.cardSummary?.attendant}
        accountOpen
        accountStatus={
          data.orderStatus === "pago"
            ? "Pago"
            : data.orderStatus === "cancelado" || data.state === "cancelada"
              ? "Cancelada"
              : data.state === "fechamento"
                ? "Fechamento solicitado"
                : undefined
        }
        accountStatusTone={
          data.orderStatus === "pago"
            ? undefined
            : data.orderStatus === "cancelado" || data.state === "cancelada"
              ? "danger"
              : data.state === "fechamento"
                ? "warning"
                : undefined
        }
        accountTracking={
          <>
            {summary?.cardSummary && (
              <OperationalOrderFacts facts={summary.cardSummary} />
            )}
            <OrderFulfillmentControl
              scope={{ ...scope, mode: "atendimento" }}
              order={{ kind: "presencial", pedidoId: data.pedidoId }}
            />
            <OrderConferenceHistory
              credential={scope.credential}
              unit={scope.unit}
              order={{ kind: "presencial", pedidoId: data.pedidoId }}
              physical
            />
          </>
        }
        accountHistory={
          <>
            <PresencialOrderObservation
              scope={scope}
              pedidoId={data.pedidoId}
            />
            <Comanda
              scope={scope}
              id={id}
              renderEvents={renderEvents}
              section="history"
            />
          </>
        }
        accountActions={
          <OperationalAccountPayment
            scope={scope}
            order={{ kind: "presencial", pedidoId: data.pedidoId }}
          />
        }
        footerActionFullWidth
        footerAction={
          <OrderConferencePrimary
            credential={scope.credential}
            unit={scope.unit}
            order={{ kind: "presencial", pedidoId: data.pedidoId }}
            includeService
          />
        }
        paymentControl={(onBusyChange) => (
          <OrderPaymentDetails
            showReceive={false}
            scope={{ ...scope, mode: "atendimento" }}
            order={{ kind: "presencial", pedidoId: data.pedidoId }}
            onBusyChange={onBusyChange}
          />
        )}
        title={`Comanda · Pedido #${data.numero}`}
        protocol={data.numero}
        heading={<OperationalOrderHeading name={data.cliente} />}
        totalCents={Math.round(data.total * 100)}
        tools={
          <>
            {!data.cancelled &&
              data.orderStatus !== "cancelado" &&
              (forwarded || data.state === "aberta") && (
                <ProductionPrintControl
                  attendance
                  credential={scope.credential}
                  unit={scope.unit}
                  order={{ kind: "presencial", pedidoId: data.pedidoId }}
                  preliminary={!forwarded}
                  presentation="menu"
                />
              )}
            <OperationalOrderContact
              credential={scope.credential}
              unit={scope.unit}
              order={{ kind: "presencial", pedidoId: data.pedidoId }}
              protocol={data.numero}
            />
          </>
        }
        actions={
          <OrderActionsMenu
            scope={{ ...scope, mode: "atendimento" }}
            order={{ kind: "presencial", pedidoId: data.pedidoId }}
            hideEditAction
            journeyOperations={step => step === "round" && !entryOpen && (
              <RegisterTableRound actions={actions} id={id} data={data} />
            )}
          />
        }
        orderItems={
          <InlineOrderSection
            title="Pedido"
            summary={formatItemCount(count)}
            actions={
              <OrderSectionActions
                scope={{ ...scope, mode: "atendimento" }}
                order={{ kind: "presencial", pedidoId: data.pedidoId }}
                disabled={data.cancelled || data.orderStatus === "cancelado"}
              />
            }
            defaultOpen
          >
            <Comanda
              scope={scope}
              id={id}
              renderEvents={renderEvents}
              inline
              entryOpen={entryOpen}
              onEntryOpenChange={onEntryOpenChange}
              hideActions
              section="operations"
            />
          </InlineOrderSection>
        }
        sections={
          <InlineOrderSection title="Histórico do pedido">
            <Comanda
              scope={scope}
              id={id}
              renderEvents={renderEvents}
              section="history"
            />
          </InlineOrderSection>
        }
      >
        <p className={reading}>
          {label(data.tableKey)} ·{" "}
          {data.orderStatus === "pago"
            ? "Pago"
            : data.state === "fechamento"
              ? "Fechamento solicitado"
              : data.state === "cancelada"
                ? "Cancelada"
                : "Aberta"}
        </p>
      </OrderSummaryCard>
    </>
  );
}
function Comanda({
  scope,
  id,
  renderEvents,
  inline = false,
  hideActions = false,
  section,
  onCloseEmpty,
  closingEmpty = false,
  hideTableHeading = false,
  entryOpen,
  onEntryOpenChange,
}: {
  scope: Scope;
  id: Id<"presencialComandas">;
  renderEvents: (pedidoId: Id<"pedidos">) => ReactNode;
  inline?: boolean;
  hideActions?: boolean;
  section?: "operations" | "history";
  onCloseEmpty?: () => void;
  closingEmpty?: boolean;
  hideTableHeading?: boolean;
  entryOpen?: boolean;
  onEntryOpenChange?: (open: boolean) => void;
}) {
  const itemsProvided = useOrderItemsProvided() && section !== "operations";
  const account = useOrderCardControls();
  const accountOpen = account?.accountOpen === true;
  const { operator } = useOperatorAccess();
  const data = useQuery(api.venda.mesas.detail, { ...scope, comandaId: id }),
    actions = useActions(scope),
    [localAdding, setLocalAdding] = useState(false);
  const adding = entryOpen ?? localAdding;
  const setAdding = onEntryOpenChange ?? setLocalAdding;
  const [editingLine, setEditingLine] = useState<{
    line: OperationalSaleLine;
    version: number;
    registered: boolean;
  } | null>(null);
  const [entryPending, setEntryPending] = useState(false);
  const entryDraft = useOperationalDraft<TableEntryDraft>(scope.unit, operator?.operatorId ?? "", "mesa", `${id}:rodada`);
  const lineDraft = useOperationalDraft<{ itemId: string; quantity: string; note: string }>(
    scope.unit, operator?.operatorId ?? "", "mesa", `${id}:item`,
  );
  const restoredEntry = useRef(false);
  const fallbackEntry = useRef<{ fingerprint: string; version: number } | null>(null);
  const [confirmedDraft, setConfirmedDraft] = useState(false);
  const pendingEntryWrite = Boolean(entryDraft.record?.value.attempt);
  useEffect(() => {
    if (!entryDraft.ready || !data || restoredEntry.current) return;
    restoredEntry.current = true;
    if (entryDraft.record) setAdding(true);
  }, [data, entryDraft.ready, entryDraft.record, setAdding]);
  if (!data)
    return (
      <p role="status" className={reading}>
        Carregando...
      </p>
    );
  if (section === "history")
    return (
      <>
        <OrderConferenceHistory
          credential={scope.credential}
          unit={scope.unit}
          order={{ kind: "presencial", pedidoId: data.pedidoId }}
          physical
        />
        {scope.unit === "matriz" && data.state === "fechamento" && (
          <PaymentHistory
            scope={{
              ...scope,
              mode: hasOperationalRole(
                operator,
                ["gerente", "caixa"],
                scope.unit,
              )
                ? "caixa"
                : "atendimento",
            }}
            order={{ kind: "presencial", pedidoId: data.pedidoId }}
          />
        )}
        {renderEvents(data.pedidoId)}
        <BasketHistory
          scope={scope}
          order={{ kind: "presencial", pedidoId: data.pedidoId }}
        />
        <OrderChangeHistory
          scope={{ ...scope, mode: "atendimento" }}
          order={{ kind: "presencial", pedidoId: data.pedidoId }}
        />
      </>
    );
  const continuing =
      data.state === "aberta" &&
      !data.cancelled &&
      !["pago", "cancelado"].includes(data.orderStatus) &&
      !data.released &&
      !data.paymentClosed,
    editable = continuing && !data.paymentReceived,
    active = data.items.filter((item) => item.status === "ativo");
  const draft = data.rounds.find((round) => round.number === data.currentRound),
    pending = active.filter((item) => item.roundId === draft?.id),
    dirty = pending.length > 0;
  const placePrimaryAction = (button: ReactNode) =>
    accountOpen && account?.nativePrimaryActionHost
      ? createPortal(button, account.nativePrimaryActionHost)
      : button;
  const change = (state: "aberta" | "fechamento") =>
    actions.run(
      api.venda.mesas.changeState,
      { comandaId: id, expectedVersion: data.version, state },
      state === "fechamento" ? "Fechamento solicitado." : "Comanda retomada.",
    );
  const consumptionEditor = (adding || (!accountOpen && active.length > 0)) &&
    continuing && (
      <Products
        scope={scope}
        draft={entryDraft}
        onPendingChange={setEntryPending}
        data={data}
        busy={actions.busy}
        add={async (items, version, operationId) => {
          let expectedVersion = version;
          if (!operationId) {
            const fingerprint = JSON.stringify(items);
            if (fallbackEntry.current?.fingerprint !== fingerprint)
              fallbackEntry.current = { fingerprint, version };
            expectedVersion = fallbackEntry.current.version;
          }
          await actions.run(
            api.venda.mesas.addConfiguredItems,
            {
              comandaId: id,
              expectedVersion,
              items,
            },
            "Item adicionado.",
            undefined,
            "caller",
            operationId,
          );
          fallbackEntry.current = null;
          setConfirmedDraft(true);
          setAdding(false);
        }}
      />
    );
  if (
    onCloseEmpty &&
    ((data.emptyCloseEligible && editable && !active.length) || closingEmpty)
  )
    return (
      <section aria-label="Comanda sem consumo" className="space-y-5 py-4">
        <div className="space-y-2">
          <h2
            className={
              hideTableHeading
                ? `${catalogReadingTextClassName} font-bold`
                : catalogPageTitleClassName
            }
          >
            {hideTableHeading ? (
              data.cliente
            ) : (
              <OperationalTableIdentity
                number={Number(data.tableKey.split(":")[1])}
                area={data.tableKey.split(":")[0]}
                customer={data.cliente}
              />
            )}
          </h2>
          <p className={reading}>Sem consumo</p>
        </div>
        {actions.feedback}
        <div className="flex flex-col gap-2">
          <Button
            className={`${actionClass} w-full`}
            disabled={actions.busy || closingEmpty}
            onClick={() => setAdding(!adding)}
          >
            {adding ? "Voltar para comanda" : "Adicionar consumo"}
          </Button>
          <Button
            variant="contextual"
            className={`${actionClass} w-full`}
            disabled={actions.busy || closingEmpty}
            onClick={onCloseEmpty}
          >
            {["aberto", "reaberto"].includes(data.orderStatus)
              ? "Encerrar rascunho"
              : "Fechar comanda"}
          </Button>
        </div>
        {consumptionEditor}
      </section>
    );
  return (
    <>
      {!hideActions && (
        <div className="flex items-center justify-between gap-3">
          <h2 className={catalogSectionTitleClassName}>
            {inline
              ? `Rodada ${data.currentRound}`
              : `Comanda · Pedido #${data.numero}`}
          </h2>
          <OrderActionsMenu
            scope={{ ...scope, mode: "atendimento" }}
            order={{ kind: "presencial", pedidoId: data.pedidoId }}
            journeyOperations={step => step === "round" && (
              <RegisterTableRound actions={actions} id={id} data={data}
                blocked={entryPending || pendingEntryWrite} onRegistered={() => setAdding(false)} />
            )}
          />
        </div>
      )}
      <OrderChanges
        hideEditAction
        scope={{ ...scope, mode: "atendimento" }}
        order={{ kind: "presencial", pedidoId: data.pedidoId }}
      />
      {section !== "operations" && (
        <>
          <p className={catalogReadingTextClassName}>
            {data.cliente} · {label(data.tableKey)}
          </p>
          <p className={reading}>
            {data.orderStatus === "pago"
              ? "Pago"
              : data.state === "fechamento"
                ? "Fechamento solicitado"
                : data.state === "cancelada"
                  ? "Cancelada"
                  : "Aberta"}
          </p>
        </>
      )}
      {actions.feedback}
      {scope.unit === "matriz" &&
        data.state === "fechamento" &&
        !accountOpen && (
          <PaymentControl
            showHistory={false}
            showProgress={false}
            scope={{
              ...scope,
              mode: hasOperationalRole(
                operator,
                ["gerente", "caixa"],
                scope.unit,
              )
                ? "caixa"
                : "atendimento",
            }}
            order={{ kind: "presencial", pedidoId: data.pedidoId }}
          />
        )}
      {continuing && !active.length && (
        <Button
          className={actionClass}
          disabled={actions.busy}
          onClick={() => setAdding(!adding)}
        >
          {adding
            ? "Voltar para comanda"
            : `Adicionar consumo · Rodada ${data.currentRound}`}
        </Button>
      )}
      {consumptionEditor}
      {confirmedDraft && !entryDraft.record && !lineDraft.record && <p role="status" className="text-sm text-muted-foreground">Confirmado no servidor</p>}
      {accountOpen &&
        continuing &&
        account?.addItemsHost &&
        createPortal(
          <Button
            variant="contextual"
            className={`${actionClass} w-full gap-2 text-[length:var(--catalog-choice-label,14px)]`}
            disabled={actions.busy || entryPending || pendingEntryWrite}
            onClick={() => setAdding(!adding)}
          >
            {!adding && <Plus className="size-5 shrink-0" aria-hidden="true" />}
            <span className="min-w-0">
              {adding ? "Voltar para conta" : "Adicionar itens"}
            </span>
          </Button>,
          account.addItemsHost,
        )}
      {(!itemsProvided || section === "operations") && (
        <OperationalSaleReceipt
          title="Itens da mesa"
          compact={accountOpen}
          totalCents={accountOpen ? undefined : Math.round(data.total * 100)}
          lines={active.map((item) => ({
            key: item.id,
            name: item.nome,
            quantity: item.quantidade,
            saleUnit: item.configuration?.saleUnit ?? item.snapshot?.saleUnit,
            unitCents: Math.round(item.preco * 100),
            totalCents: Math.round(item.subtotal * 100),
            ...orderItemNotePresentation([
              item.observacao,
              item.configuration?.option?.label ??
                item.snapshot?.selectedOption?.label,
              ...(item.configuration
                ? recipe(item.configuration).sections.flatMap(
                    orderItemSectionParts,
                  )
                : []),
            ]),
            readOnly: !editable,
          }))}
          onEdit={(line) => {
            const item = active.find((item) => item.id === line.key)!;
            const registered =
              data.rounds.find((round) => round.id === item.roundId)
                ?.registeredAt !== undefined;
            setEditingLine({ line, version: data.version, registered });
          }}
          disabled={actions.busy}
        />
      )}
      {editingLine &&
        (editingLine.registered ? (
          <OperationalRegisteredLineEditor
            scope={scope}
            pedidoId={data.pedidoId}
            line={editingLine.line}
            onClose={() => setEditingLine(null)}
          />
        ) : (
          <OperationalSaleLineDialog
            key={editingLine.line.key}
            line={editingLine.line}
            disabled={actions.busy}
            onClose={() => setEditingLine(null)}
            initialDraft={lineDraft.record?.originVersion === String(editingLine.version) &&
              lineDraft.record.value.itemId === editingLine.line.key ? lineDraft.record.value : undefined}
            onDraftChange={(value) => lineDraft.save({ ...value, itemId: editingLine.line.key }, String(editingLine.version))}
            onSave={async (quantity, note) => {
              const draftId = lineDraft.record?.value.itemId === editingLine.line.key ? lineDraft.record.id : undefined;
              await actions.run(
                api.venda.mesas.updateLine,
                {
                  comandaId: id,
                  expectedVersion: editingLine.version,
                  itemId: editingLine.line.key,
                  quantity,
                  note,
                },
                "Consumo atualizado.",
                () => {
                  setEditingLine(null);
                  account?.revealPrimaryAction();
                },
                "dialog",
              );
              if (draftId) await lineDraft.clear(draftId);
              setConfirmedDraft(true);
            }}
            onRemove={async () => {
              await actions.run(
                api.venda.mesas.updateLine,
                {
                  comandaId: id,
                  expectedVersion: editingLine.version,
                  itemId: editingLine.line.key,
                  quantity: 0,
                  note: editingLine.line.note ?? "",
                },
                "Item retirado.",
                () => {
                  setEditingLine(null);
                  account?.revealPrimaryAction();
                },
                "dialog",
              );
              if (lineDraft.record?.value.itemId === editingLine.line.key) await lineDraft.clear(lineDraft.record.id);
              setConfirmedDraft(true);
            }}
          >
            {lineDraft.status === "saved" && lineDraft.record?.value.itemId === editingLine.line.key &&
              <p role="status" className="text-sm text-muted-foreground">{lineDraft.record.originVersion === String(editingLine.version)
                ? "Salvo neste aparelho" : "O item mudou. Confira a quantidade e a observação antes de editar."}</p>}
          </OperationalSaleLineDialog>
        ))}
      {!active.length && <p className={reading}>Nenhum consumo registrado.</p>}
      {continuing &&
        dirty &&
        placePrimaryAction(
          <RegisterTableRound actions={actions} id={id} data={data} primary
            blocked={entryPending || pendingEntryWrite} onRegistered={() => setAdding(false)} />,
        )}
      {continuing && active.length > 0 && !dirty && (
        <Button
          className={`${actionClass} w-full`}
          disabled={actions.busy || entryPending}
          onClick={() => void change("fechamento")}
        >
          Solicitar fechamento
        </Button>
      )}
      {data.state === "fechamento" &&
        !data.cancelled &&
        !data.paymentReceived &&
        !data.released &&
        !["pago", "cancelado"].includes(data.orderStatus) && (
          <>
            <Button
              variant="outline"
              className={actionClass}
              disabled={actions.busy}
              onClick={() => void change("aberta")}
            >
              Retomar comanda
            </Button>
          </>
        )}
      {section !== "operations" && (
        <InlineOrderSection title="Histórico do pedido">
          <OrderConferenceHistory
            credential={scope.credential}
            unit={scope.unit}
            order={{ kind: "presencial", pedidoId: data.pedidoId }}
            physical
          />
          {scope.unit === "matriz" && data.state === "fechamento" && (
            <PaymentHistory
              scope={{
                ...scope,
                mode: hasOperationalRole(
                  operator,
                  ["gerente", "caixa"],
                  scope.unit,
                )
                  ? "caixa"
                  : "atendimento",
              }}
              order={{ kind: "presencial", pedidoId: data.pedidoId }}
            />
          )}
          {renderEvents(data.pedidoId)}
        </InlineOrderSection>
      )}
    </>
  );
}
type TableEntryDraft = { entry?: SaleEntryDraft; attempt?: { items: BagInput[]; version: number } };

function RegisterTableRound({ actions, id, data, blocked, onRegistered, primary }: {
  actions: ReturnType<typeof useActions>;
  id: Id<"presencialComandas">;
  data: TableDetail;
  blocked?: boolean;
  onRegistered?: () => void;
  primary?: boolean;
}) {
  const round = data.rounds.find(row => row.number === data.currentRound);
  if (!round || round.registeredAt !== undefined || data.state !== "aberta" || data.cancelled ||
    data.released || data.paymentClosed || ["pago", "cancelado"].includes(data.orderStatus) ||
    !data.items.some(item => item.roundId === round.id && item.status === "ativo")) return null;
  return <>
    <Button type="button" data-order-card-primary-action={primary || undefined}
      className={`${actionClass} w-full`} disabled={actions.busy || blocked}
      onClick={() => void actions.run(api.venda.mesas.registerRound,
        { comandaId: id, expectedVersion: data.version }, "Rodada enviada ao preparo.", onRegistered)}>
      Enviar rodada {data.currentRound}
    </Button>
    {!primary && actions.feedback}
  </>;
}

function Products({
  scope,
  data,
  busy,
  add,
  onPendingChange,
  draft,
}: {
  scope: Scope;
  data: Detail;
  busy: boolean;
  add: (items: BagInput[], version: number, id?: string) => Promise<void>;
  onPendingChange?: (pending: boolean) => void;
  draft: ReturnType<typeof useOperationalDraft<TableEntryDraft>>;
}) {
  const [retrying, setRetrying] = useState(false);
  const [including, setIncluding] = useState(false);
  const [error, setError] = useState("");
  const { record } = draft;
  const version = `${data.currentRound}:${data.version}`;
  const attempt = record?.value.attempt;
  async function include(items: BagInput[]) {
    if (typeof indexedDB === "undefined") {
      await add(items, data.version);
      return;
    }
    setIncluding(true);
    const id = clientRequestId();
    try {
      const saved = await draft.save({ entry: record?.value.entry, attempt: { items, version: data.version } }, version, id).saved;
      if (!saved) throw new ConvexError("mesas_local_draft_unavailable");
      await add(items, data.version, id);
      await draft.clear(id);
    } catch (reason) {
      if (reason instanceof ConvexError) {
        if (record?.value.entry) await draft.save({ entry: record.value.entry }, version).saved;
        else await draft.clear(id);
      }
      throw reason;
    } finally {
      setIncluding(false);
    }
  }
  async function retry() {
    if (!attempt || !record || retrying || busy) return;
    setRetrying(true);
    setError("");
    try {
      await add(attempt.items, attempt.version, record.id);
      await draft.clear(record.id);
    } catch (reason) {
      if (reason instanceof ConvexError) {
        if (record.value.entry) await draft.save({ entry: record.value.entry }, version).saved;
        else await draft.clear(record.id);
      }
      setError(failure(reason));
    } finally {
      setRetrying(false);
    }
  }
  return (
    <section aria-label={`Lançamento · Rodada ${data.currentRound}`}>
      {draft.status === "saved" && <p role="status" className="text-sm text-muted-foreground">Salvo neste aparelho</p>}
      {draft.status === "unavailable" && <p role="status" className="text-sm text-muted-foreground">O rascunho não pôde ser salvo neste aparelho.</p>}
      {attempt && !including ? <Button type="button" variant="outline" disabled={retrying || busy} onClick={() => void retry()}>
        Confirmar envio pendente
      </Button> : draft.ready && <OperationalSaleEntry
        catalogScope={{ ...scope, allowSupplies: false }}
        onPendingChange={onPendingChange}
        focusKey={data.id}
        disabled={busy}
        initialDraft={record?.value.entry}
        onDraftChange={entry => {
          if (entry) draft.save({ entry }, version);
          else if (record && !record.value.attempt) void draft.clear(record.id);
        }}
        onInclude={include}
      />}
      {record && !attempt && record.originVersion !== version &&
        <p role="status" className="text-sm text-muted-foreground">A rodada mudou. Confira o item antes de adicionar.</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
