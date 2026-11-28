import { OrderQueueGrid } from "../catalog/_components/OrderQueueLayout";
import { retainedQueueRows } from "../operations/retainedQueueRows";
import { retainedCatalogRef } from "../operations/retainedOrderReferences";
import { useEffect, useState, type ReactNode } from "react";
import { useQuery } from "convex/react";
import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionArgs,
  type FunctionReturnType,
} from "convex/server";
import {
  Archive,
  ChevronDown,
  ClipboardList,
  CookingPot,
  ListChecks,
  PackageCheck,
  Truck,
  Wallet,
} from "lucide-react";
import {
  operationalSectorLabels,
  operationalSectors,
  type OperationalSector,
} from "@/convex/catalog/operationalOverviewModel";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  catalogChoiceRowClassName,
  catalogProductDescriptionToneClassName,
  catalogReadingTextClassName,
  catalogSectionTitleClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
import { CatalogOperationalOrderCard } from "../catalog/_components/OrderTracking";
import type { TrackingScope } from "../catalog/_components/OrderTracking";
import type { CatalogRequestReceipt } from "@/convex/catalog/requestContracts";
import { OperationalStageConversations } from "../catalog/_components/OperationalStageConversations";
import type { AttendanceReview } from "@/convex/catalog/attendanceContracts";

type OverviewApi = ApiFromModules<{
  overview: typeof import("@/convex/catalog/operationalOverview");
}>["overview"];
const countsRef = makeFunctionReference<
  "query",
  FunctionArgs<OverviewApi["counts"]>,
  FunctionReturnType<OverviewApi["counts"]>
>("catalog/operationalOverview:counts");
const pageRef = makeFunctionReference<
  "query",
  FunctionArgs<OverviewApi["page"]>,
  FunctionReturnType<OverviewApi["page"]>
>("catalog/operationalOverview:page");
type Row = FunctionReturnType<OverviewApi["page"]>["page"][number];
type Props = {
  scope: TrackingScope;
  onSelect: (requestId: CatalogRequestReceipt["requestId"]) => void;
  expandedId?: CatalogRequestReceipt["requestId"] | null;
  renderExpanded?: (requestId: CatalogRequestReceipt["requestId"]) => ReactNode;
  renderActions?: (requestId: CatalogRequestReceipt["requestId"]) => ReactNode;
  renderExpandedProgress?: (
    requestId: CatalogRequestReceipt["requestId"],
  ) => ReactNode;
  renderFooterAction?: (
    requestId: CatalogRequestReceipt["requestId"],
    review: Pick<AttendanceReview, "version" | "canAccept">,
    onReview: () => void,
  ) => ReactNode;
  search?: string;
};

// The existing administrative sector tones and reading tokens remain the basis.
// Only section headings carry color; canonical order cards stay unchanged.
const sectorTone: Record<OperationalSector, string> = {
  atendimento: "text-[#9c452d] dark:text-[#f3c4a2]",
  preparo: "text-[#685c20] dark:text-[#e5d797]",
  separacao: "text-[#465b35] dark:text-[#bbd4a5]",
  expedicao: "text-[#9a672b] dark:text-[#e6bf80]",
  entregas: "text-[#4f534a] dark:text-[#d8d1c5]",
  caixa: "text-[#806021] dark:text-[#e5c782]",
  arquivo: "text-[#716c60] dark:text-[#c9c1b4]",
};
const sectorIcon = {
  atendimento: ClipboardList,
  preparo: CookingPot,
  separacao: ListChecks,
  expedicao: PackageCheck,
  entregas: Truck,
  caixa: Wallet,
  arquivo: Archive,
};

export function GroupedOperationalOrders(props: Props) {
  if (props.scope.audience !== "operator")
    return <p role="alert">Acesso não autorizado. Faça login novamente.</p>;
  return (
    <Groups
      key={`${props.scope.credential}:${props.search ?? ""}`}
      {...props}
    />
  );
}

function Groups({
  scope,
  onSelect,
  expandedId,
  renderExpanded,
  renderActions,
  renderExpandedProgress,
  renderFooterAction,
  search,
}: Props) {
  const counts = useQuery(countsRef, {
    credential: scope.credential,
    unit: "matriz",
    mode: "atendimento",
    ...(search ? { search } : {}),
  });
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [expandedSector, setExpandedSector] =
    useState<OperationalSector | null>(null);
  const [expandedCursor, setExpandedCursor] = useState<string | null>(null);
  if (counts === undefined)
    return (
      <p role="status" className={catalogReadingTextClassName}>
        Carregando...
      </p>
    );
  if (!counts.some((group) => group.count > 0) && !expandedId)
    return (
      <p
        className={`${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName}`}
      >
        Nenhum pedido em andamento
      </p>
    );
  return (
    <div className="space-y-5" aria-label="Pedidos por setor">
      {operationalSectors.map((sector) => {
        const count =
          counts.find((group) => group.sector === sector)?.count ?? 0;
        if (!count && !(expandedId && expandedSector === sector)) return null;
        const Icon = sectorIcon[sector];
        const archive = sector === "arquivo";
        const heading = (
          <>
            <Icon aria-hidden="true" className="size-5 shrink-0" />
            <span className="min-w-0 flex-1 break-words">
              {operationalSectorLabels[sector]}
            </span>
            <span
              className={`shrink-0 font-semibold tabular-nums ${catalogReadingTextClassName}`}
            >
              {count}
            </span>
          </>
        );
        return (
          <section
            key={sector}
            aria-label={operationalSectorLabels[sector]}
            className="space-y-2"
          >
            <div className="flex min-w-0 items-center gap-2">
              <h2
                aria-label={`${operationalSectorLabels[sector]} · ${count} ${count === 1 ? "pedido" : "pedidos"}`}
                className={cn(
                  "min-w-0 flex-1",
                  catalogSectionTitleClassName,
                  sectorTone[sector],
                )}
              >
                {archive ? (
                  <Button
                    type="button"
                    variant="ghost"
                    aria-expanded={archiveOpen}
                    aria-label={operationalSectorLabels[sector]}
                    className="flex h-auto min-h-11 w-full gap-2 whitespace-normal px-0 text-left text-[length:inherit] font-extrabold text-inherit"
                    onClick={() => setArchiveOpen((open) => !open)}
                  >
                    {heading}
                  </Button>
                ) : (
                  <span className="flex min-h-11 items-center gap-2">
                    {heading}
                  </span>
                )}
              </h2>
              <OperationalStageConversations
                credential={scope.credential}
                unit="matriz"
                selection={{ kind: "sector", sector }}
                label={operationalSectorLabels[sector]}
              />
              {archive && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`${archiveOpen ? "Recolher" : "Expandir"} histórico`}
                  aria-expanded={archiveOpen}
                  className="h-11 w-11 shrink-0"
                  onClick={() => setArchiveOpen((open) => !open)}
                >
                  <ChevronDown
                    aria-hidden="true"
                    className={cn("size-5", archiveOpen && "rotate-180")}
                  />
                </Button>
              )}
            </div>
            {(!archive || archiveOpen) && (
              <GroupPage
                scope={scope}
                sector={sector}
                expandedSector={expandedSector}
                expandedCursor={expandedCursor}
                onSelectPage={(id, pageCursor) => {
                  setExpandedSector(sector);
                  setExpandedCursor(pageCursor);
                  onSelect(id);
                }}
                onSelect={onSelect}
                expandedId={expandedId}
                renderExpanded={renderExpanded}
                renderActions={renderActions}
                renderExpandedProgress={renderExpandedProgress}
                renderFooterAction={renderFooterAction}
                search={search}
              />
            )}
          </section>
        );
      })}
    </div>
  );
}

function GroupPage({
  scope,
  sector,
  onSelect,
  cursor = null,
  expandedId,
  renderExpanded,
  renderActions,
  renderExpandedProgress,
  renderFooterAction,
  search,
  expandedSector,
  expandedCursor,
  onSelectPage,
}: Props & {
  sector: OperationalSector;
  cursor?: string | null;
  expandedSector?: OperationalSector | null;
  expandedCursor?: string | null;
  onSelectPage: (
    requestId: CatalogRequestReceipt["requestId"],
    cursor: string | null,
  ) => void;
}) {
  const data = useQuery(pageRef, {
    credential: scope.credential,
    unit: "matriz",
    mode: "atendimento",
    sector,
    paginationOpts: { numItems: 20, cursor },
    ...(search ? { search } : {}),
  });
  const [moreCursor, setMoreCursor] = useState<string | null>(null);
  const [retained, setRetained] = useState<Row | null>(null);
  const [retainedPosition, setRetainedPosition] = useState(0);
  const ownsSelection = expandedSector === sector && expandedCursor === cursor;
  const liveSelected = useQuery(
    retainedCatalogRef,
    ownsSelection && expandedId && retained?.requestId === expandedId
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
    if (selectedRow && expandedSector === sector) {
      setRetained(selectedRow);
      setRetainedPosition(selectedPosition);
    }
  }, [selectedRow, selectedPosition, expandedSector, sector]);
  if (data === undefined)
    return (
      <p role="status" className={catalogReadingTextClassName}>
        Carregando...
      </p>
    );
  return (
    <OrderQueueGrid>
      {retainedQueueRows(
        data.page,
        (row) => row.requestId,
        expandedId
          ? {
              key: expandedId,
              row: retained?.requestId === expandedId ? retained : null,
              position: retainedPosition,
              ownsPage: ownsSelection,
              current: liveSelected,
            }
          : null,
      ).map((row) => (
        <div
          key={row.requestId}
          className={
            scope.highlightedProtocol === row.protocol
              ? "rounded-[14px] ring-2 ring-[#596442]/40"
              : undefined
          }
        >
          <CatalogOperationalOrderCard
            scope={scope}
            row={row}
            active={
              expandedId === undefined
                ? undefined
                : row.requestId === expandedId && ownsSelection
            }
            onConsult={() => {
              if (row.requestId !== expandedId || !ownsSelection)
                onSelectPage(row.requestId, cursor);
            }}
            onDismiss={() => {
              if (row.requestId === expandedId && ownsSelection)
                onSelectPage(row.requestId, cursor);
            }}
            renderOperations={renderExpanded}
            renderActions={renderActions}
            renderFooterAction={renderFooterAction}
          />
        </div>
      ))}
      {moreCursor !== null ? (
        <GroupPage
          key={moreCursor}
          scope={scope}
          sector={sector}
          onSelect={onSelect}
          cursor={moreCursor}
          expandedId={expandedId}
          expandedSector={expandedSector}
          expandedCursor={expandedCursor}
          onSelectPage={onSelectPage}
          renderExpanded={renderExpanded}
          renderActions={renderActions}
          renderExpandedProgress={renderExpandedProgress}
          renderFooterAction={renderFooterAction}
          search={search}
        />
      ) : !data.isDone ? (
        <button
          type="button"
          aria-label={`Carregar mais de ${operationalSectorLabels[sector]}`}
          className={`w-full ${catalogChoiceRowClassName} font-bold text-[#f04a2a]`}
          onClick={() => setMoreCursor(data.continueCursor)}
        >
          Carregar mais
        </button>
      ) : null}
    </OrderQueueGrid>
  );
}
