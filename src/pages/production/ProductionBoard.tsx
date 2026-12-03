import { formatItemCount } from "@/pages/catalog/_components/catalogQuantityPresentation";
import { operationalViewportClassName } from "@/pages/dashboard/_components/OperationalViewport";
import { OrderConferenceBoard } from "../operations/OrderConferenceBoard";
import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { useQuery, useConvexConnectionState } from "convex/react";
import { ConvexError } from "convex/values";
import {
  ChevronLeft,
  ChevronRight,
  Expand,
  Minimize,
  WifiOff,
} from "lucide-react";
import { usePreparationCompletionFeedback } from "../operations/PreparationCompletionFeedback";
import { api } from "@/convex/_generated/api";
import type {
  BoardItem,
  ProductionViewStation,
} from "@/convex/production/board";
import {
  stationNames,
  type ProductionStation,
} from "@/convex/production/contracts";
import { useOperatorAccess } from "@/auth/sessionCredential";
import {
  useClientRequests,
  clientRequestId,
} from "@/pages/clientes/clientRequests";
import { CatalogReadingSurface } from "../catalog/page";
import { TrackingBoundary } from "../catalog/_components/OrderTracking";
import { OperationalPageHeader } from "../dashboard/_components/OperationalPageHeader";
import { OperationalAppearanceMenu } from "../dashboard/_components/OperationalAppearanceMenu";
import { operationalMenuRowClassName } from "../dashboard/_components/OperationalMenuSection";
import {
  OperationalRequestNavigation,
  OperationalRequestTabs,
} from "../dashboard/_components/OperationalRequestNavigation";
import { Button } from "@/components/ui/button";
import { ProductionItemCard } from "./ProductionItemCard";
import { usePreparationEmphasis } from "../catalog/_components/usePreparationEmphasis";
import { anchoredPage, horizontalSwipe } from "./boardModel";

import {
  OperationalOrderSearch,
  OperationalOrderSearchToggle,
} from "../catalog/_components/OperationalOrderSearch";
import {
  ProductionFilters,
  ProductionFilterSummary,
  type ProductionFilterValue,
} from "./ProductionFilters";

const pageSize = 2;

export function ProductionBoard({
  onBack,
  separation = false,
}: {
  onBack: () => void;
  separation?: boolean;
}) {
  const access = useOperatorAccess();
  if (!access.ready) return <p role="status">Carregando...</p>;
  if (!access.credential || !access.operator)
    return <p role="alert">Acesso não autorizado. Faça login novamente.</p>;
  const unit = access.operator.units.find((u) => u !== "*") ?? "matriz";
  if (unit !== "matriz")
    return <p role="alert">Postos de produção disponíveis na Matriz.</p>;
  return (
    <CatalogReadingSurface>
      <TrackingBoundary
        key={`${access.credential}:${unit}`}
        audience="operator"
      >
        <AuthorizedBoard
          credential={access.credential}
          onBack={onBack}
          separation={separation}
        />
      </TrackingBoundary>
    </CatalogReadingSurface>
  );
}
function AuthorizedBoard({
  credential,
  onBack,
  separation,
}: {
  credential: string;
  onBack: () => void;
  separation: boolean;
}) {
  const access = useQuery(api.production.stations.access, {
    credential,
    unit: "matriz",
  });
  const [chosen, setChosen] = useState<ProductionViewStation | null>(null),
    [bench, setBench] = useState(false);
  const stations =
    access?.stations.filter((s) =>
      separation ? s === "separacao" : s !== "separacao",
    ) ?? [];
  const station =
    chosen === "all" && !separation && stations.length
      ? "all"
      : chosen && chosen !== "all" && stations.includes(chosen)
        ? chosen
        : !separation && stations.length > 1
          ? "all"
          : stations[0];
  return (
    <main
      className={`flex ${operationalViewportClassName} flex-col overflow-hidden bg-[#fbfaf7] text-[#171717] dark:bg-background dark:text-foreground`}
    >
      {(separation || !station) && (
        <OperationalPageHeader
          requestTabs={separation}
          home
          title={separation ? "Separação e conferência" : "Produção"}
          guideId={separation ? "separation" : "production"}
          stageLabel={separation ? "Pedidos" : undefined}
          unit="matriz"
          onBack={onBack}
        />
      )}
      {access === undefined ? (
        <p role="status" className="p-4">
          Carregando...
        </p>
      ) : separation && station ? (
        <div className="mx-auto min-h-0 w-full max-w-2xl flex-1 overflow-y-auto p-3">
          <OrderConferenceBoard credential={credential} unit="matriz" />
        </div>
      ) : !station ? (
        <p className="p-4">
          Nenhum posto atribuído. Solicite o vínculo ao gerente.
        </p>
      ) : (
        <Board
          key={credential}
          credential={credential}
          station={station}
          stations={stations}
          onStationChange={setChosen}
          bench={bench}
          onBenchChange={setBench}
          onBack={onBack}
        />
      )}
    </main>
  );
}
export function Board({
  credential,
  station,
  bench = false,
  onBenchChange,
  onBack,
  stations,
  onStationChange,
}: {
  credential: string;
  station: ProductionViewStation;
  stations?: ProductionStation[];
  onStationChange?: (station: ProductionViewStation) => void;
  bench?: boolean;
  onBenchChange?: (bench: boolean) => void;
  onBack?: () => void;
}) {
  const http = useClientRequests(),
    connection = useConvexConnectionState(),
    feedback = usePreparationCompletionFeedback();
  const activeQueue = useContext(OperationalRequestNavigation)?.activeQueue;
  const preparation = usePreparationEmphasis<HTMLElement>();
  const searchId = useId();
  const [limit, setLimit] = useState(100),
    [anchor, setAnchor] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [filters, setFilters] = useState<
    Pick<ProductionFilterValue, "origin" | "state">
  >({ origin: "all", state: "all" });
  const [zoom, setZoom] = useState<BoardItem | null>(null),
    [busy, setBusy] = useState<string | null>(null),
    [error, setError] = useState("");
  const [now, setNow] = useState(Date.now);
  const previous = useRef<BoardItem[]>([]),
    touch = useRef<{ x: number; y: number } | null>(null),
    zoomButton = useRef<HTMLElement | null>(null);
  const intents = useRef(new Map<string, string[]>());
  const data = useQuery(api.production.board.list, {
    credential,
    unit: "matriz",
    station,
    limit,
    ...(search.trim() ? { search } : {}),
    ...(filters.origin !== "all" ? { origin: filters.origin } : {}),
    ...(filters.state !== "all" ? { state: filters.state } : {}),
  });
  const items = data?.items ?? [],
    page = anchoredPage(items, anchor, pageSize);
  const liveZoom = zoom && items.find((i) => i.id === zoom.id);
  const currentZoom = liveZoom ?? zoom;
  const zoomDone = Boolean(zoom && data && !liveZoom);
  const orderProgress =
    zoomDone && zoom
      ? items.find((i) => i.orderKey === zoom.orderKey)?.progress
      : undefined;
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!data) return;
    const previousItems = previous.current;
    setAnchor((current) => {
      if (current && data.items.some((i) => i.id === current)) return current;
      const index = Math.max(
        0,
        previousItems.findIndex((i) => i.id === current),
      );
      return (
        previousItems
          .slice(index)
          .find((i) => data.items.some((n) => n.id === i.id))?.id ??
        data.items[Math.min(index, Math.max(0, data.items.length - 1))]?.id ??
        null
      );
    });
    previous.current = data.items;
  }, [data]);
  const closeZoom = useCallback(() => {
    setZoom(null);
    window.requestAnimationFrame(() => {
      if (zoomButton.current)
        document.getElementById(zoomButton.current.id)?.focus();
    });
  }, []);
  useEffect(() => {
    if (!zoom || activeQueue) return;
    const close = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !(
          event.target instanceof Element &&
          event.target.closest('[role="dialog"]')
        )
      )
        closeZoom();
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [zoom, closeZoom, activeQueue]);
  async function advance(item: BoardItem, source?: HTMLElement) {
    if (busy || !connection.isWebSocketConnected || !navigator.onLine) return;
    const action =
      item.state === "pending" ? ("start" as const) : ("complete" as const);
    const fingerprint = JSON.stringify([item.members, action]);
    if (!intents.current.has(fingerprint))
      intents.current.set(
        fingerprint,
        item.members.map(() => clientRequestId()),
      );
    setBusy(item.id);
    setError("");
    const notice = feedback.begin(credential, source);
    try {
      const result = await http.mutation(api.production.board.advance, {
        credential,
        unit: "matriz",
        station: item.station,
        members: item.members,
        action,
        requestIds: intents.current.get(fingerprint)!,
      });
      intents.current.delete(fingerprint);
      if (action === "complete" && result?.saved) {
        const { complete, total } = item.progress;
        setZoom((openItem) =>
          openItem?.id === item.id
            ? {
                ...item,
                progress: {
                  complete: result.completion?.ready
                    ? total
                    : Math.min(total, complete + item.members.length),
                  total,
                },
              }
            : openItem,
        );
      }
      notice.success(action, result?.completion);
    } catch (e) {
      setError(
        e instanceof ConvexError &&
          ["preparation_review_required", "mesas_conflict"].includes(
            String(e.data),
          )
          ? "Item atualizado. Revise antes de continuar."
          : e instanceof ConvexError && e.data === "client_forbidden"
            ? "Peça ao gerente para liberar seu acesso a este preparo."
            : "Não foi possível salvar. Tente novamente.",
      );
    } finally {
      setBusy(null);
    }
  }
  const online = connection.isWebSocketConnected && navigator.onLine;
  const filterValue = { ...filters, station };
  const hasFilters =
    station !== "all" || filters.origin !== "all" || filters.state !== "all";
  const lookingUp = Boolean(search.trim() || hasFilters);
  const resultCount = lookingUp
    ? `${items.length} ${items.length === 1 ? "item encontrado" : "itens encontrados"}`
    : `${items.length} ${items.length === 1 ? "item" : "itens"}`;
  const first = page.index + 1;
  const last = Math.min(page.index + pageSize, items.length);

  function resetList() {
    setLimit(100);
    setAnchor(null);
    setZoom(null);
    previous.current = [];
  }

  function closeSearch() {
    if (search) {
      setSearch("");
      resetList();
    }
    setSearchOpen(false);
  }

  function changeFilters(value: ProductionFilterValue) {
    onStationChange?.(value.station);
    setFilters({ origin: value.origin, state: value.state });
    resetList();
    setError("");
  }

  const headerActions = (
    <>
      <OperationalOrderSearchToggle
        open={searchOpen}
        controls={searchId}
        onToggle={() => (searchOpen ? closeSearch() : setSearchOpen(true))}
      />
      {station !== "separacao" && onStationChange && (
        <ProductionFilters
          value={filterValue}
          stations={stations ?? []}
          disabled={busy !== null}
          onChange={changeFilters}
          triggerClassName={
            onBack && !bench
              ? "size-11 rounded-full border-transparent bg-transparent text-current hover:bg-white/10 hover:text-current dark:bg-transparent dark:hover:bg-white/10"
              : "size-11"
          }
        />
      )}
    </>
  );

  return (
    <section
      ref={preparation}
      data-production-feedback-scope
      data-order-feedback-context={JSON.stringify([station, search, filters])}
      aria-label={`Painel ${station === "all" ? "Todos os postos" : stationNames[station]}`}
      style={
        {
          "--catalog-reading-text": "1rem",
          "--catalog-reading-leading": "1.4",
        } as import("react").CSSProperties
      }
      className={`mx-auto flex min-h-0 w-full flex-1 flex-col ${bench ? "max-w-none" : "max-w-2xl"}`}
    >
      {feedback.node}
      {onBack && !bench ? (
        <div className="shrink-0 [&_[data-operational-page-header]>div]:flex-nowrap max-[359px]:[&_[data-operational-page-header]>div]:gap-x-1 max-[359px]:[&_[data-operational-page-header]>div]:px-1.5 max-[359px]:[&_[data-operational-page-header]_.ml-auto]:gap-0">
          <OperationalPageHeader
            home
            title="Produção"
            titleControl={
              <span className="whitespace-nowrap text-[clamp(16px,5vw,22px)]">
                Produção
              </span>
            }
            unit="matriz"
            onBack={onBack}
            actions={headerActions}
            navigationActions={
              <OperationalAppearanceMenu>
                {onBenchChange && (
                  <Button
                    variant="ghost"
                    className={operationalMenuRowClassName}
                    onClick={() => onBenchChange(true)}
                  >
                    <Expand aria-hidden="true" /> Modo bancada
                  </Button>
                )}
              </OperationalAppearanceMenu>
            }
          />
        </div>
      ) : (
        <div className="flex shrink-0 justify-end gap-1 px-2 pb-1">
          {headerActions}
          {bench && onBenchChange && (
            <Button
              variant="outline"
              size="icon"
              className="size-11"
              aria-label="Sair do modo bancada"
              onClick={() => onBenchChange(false)}
            >
              <Minimize aria-hidden="true" />
            </Button>
          )}
        </div>
      )}
      <div className="shrink-0 space-y-1.5 px-2 py-2">
        {searchOpen && (
          <OperationalOrderSearch
            id={searchId}
            value={search}
            label="Cliente, celular, pedido ou produto"
            placeholder="Nº, nome, celular, item"
            onChange={(value) => {
              setSearch(value);
              resetList();
            }}
            onClose={closeSearch}
            closeOnClear
            arrivalSlot={false}
          />
        )}
        {hasFilters && (
          <div className="flex items-center justify-between gap-2">
            <ProductionFilterSummary value={filterValue} />
            <Button
              variant="ghost"
              className="min-h-11 shrink-0 px-1.5 text-xs"
              onClick={() =>
                changeFilters({
                  station: onStationChange ? "all" : station,
                  origin: "all",
                  state: "all",
                })
              }
            >
              Limpar filtros
            </Button>
          </div>
        )}
        <OperationalRequestTabs
          inQueue
          leading={
            <div className="min-w-0 self-center">
              <h2 className="text-xs font-bold leading-tight sm:text-sm">
                Fila de preparo
              </h2>
              {data && (
                <p role="status" className="text-xs text-muted-foreground">
                  {resultCount}
                </p>
              )}
            </div>
          }
        />
        {!online && (
          <p
            role="status"
            className="flex items-center gap-1 text-xs text-red-700 dark:text-red-300"
          >
            <WifiOff className="size-4" aria-hidden="true" /> Reconecte para salvar o preparo.
          </p>
        )}
      </div>
      {error && (
        <p
          role="alert"
          className="shrink-0 px-3 pb-2 text-red-700 dark:text-red-300"
        >
          {error}
        </p>
      )}
      {data?.unrouted ? (
        <p role="alert" className="shrink-0 px-3 pb-2">
          {formatItemCount(data.unrouted)} sem destino de preparo. Peça à gerência para revisar o cadastro.
        </p>
      ) : null}
      {data === undefined ? (
        <p role="status" className="p-3">
          Carregando...
        </p>
      ) : currentZoom ? (
        <div className="flex min-h-0 flex-1 flex-col gap-1.5 px-2 pb-2 [&>article]:flex-1">
          <div className="flex shrink-0 justify-end">
            <Button variant="outline" className="min-h-11" onClick={closeZoom}>
              Recolher
            </Button>
          </div>
          <ProductionItemCard
            credential={credential}
            item={
              orderProgress
                ? { ...currentZoom, progress: orderProgress }
                : currentZoom
            }
            showStation={station === "all"}
            compact={false}
            expanded
            now={now}
            busy={busy === currentZoom.id}
            disabled={!online || busy !== null || zoomDone}
            onAction={(source) => void advance(currentZoom, source)}
          />
          {zoomDone && <p role="status">Item concluído ou retirado da fila.</p>}
        </div>
      ) : items.length === 0 ? (
        <p className="p-3">
          {search.trim() || filters.origin !== "all" || filters.state !== "all"
            ? "Nenhum item encontrado com estes filtros."
            : station === "all"
              ? "Nenhum item em andamento nos postos autorizados."
              : "Nenhum item em andamento neste posto."}
        </p>
      ) : (
        <div
          aria-label="Cards de preparo"
          className="grid min-h-0 flex-1 touch-pan-y grid-cols-1 grid-rows-2 gap-2 px-2 pb-2"
          onTouchStart={(event) => {
            if (
              event.touches.length !== 1 ||
              (event.target as HTMLElement).closest("button")
            ) {
              touch.current = null;
              return;
            }
            const point = event.touches[0];
            touch.current = { x: point.clientX, y: point.clientY };
          }}
          onTouchCancel={() => {
            touch.current = null;
          }}
          onTouchEnd={(event) => {
            if (!touch.current) return;
            const point = event.changedTouches[0],
              direction = horizontalSwipe(touch.current, {
                x: point.clientX,
                y: point.clientY,
              });
            touch.current = null;
            if (direction === "next" && page.next) setAnchor(page.next);
            if (direction === "previous" && page.index > 0)
              setAnchor(page.previous);
          }}
        >
          {page.items.map((item) => (
            <ProductionItemCard
              credential={credential}
              key={item.id}
              item={item}
              showStation={station === "all"}
              compact={false}
              now={now}
              busy={busy === item.id}
              disabled={!online || busy !== null}
              onZoom={(button) => {
                zoomButton.current = button;
                setZoom(item);
              }}
              onAction={(source) => void advance(item, source)}
            />
          ))}
        </div>
      )}
      {data?.hasMore && !currentZoom && (
        <div className="shrink-0 px-3 pb-2">
          {limit < 1000 ? (
            <Button
              variant="outline"
              className="min-h-12 w-full"
              onClick={() => setLimit(Math.min(1000, limit + 100))}
            >
              Carregar mais
            </Button>
          ) : (
            <p role="status" className="text-sm">
              Fila parcial: conclua os itens para liberar os próximos.
            </p>
          )}
        </div>
      )}
      {data && !currentZoom && items.length > 0 && (
        <nav
          aria-label="Navegação dos itens"
          className="flex shrink-0 items-center justify-between gap-2 border-t border-[#e6dfd5] p-2 dark:border-border/50"
        >
          <Button
            variant="outline"
            className="h-12 w-12 px-0"
            aria-label="Itens anteriores"
            disabled={page.index === 0}
            onClick={() => setAnchor(page.previous)}
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <span className="text-sm font-semibold tabular-nums">
            {first === last ? last : `${first}–${last}`} de {items.length}
          </span>
          <Button
            variant="outline"
            className="h-12 w-12 px-0"
            aria-label="Próximos itens"
            disabled={!page.next}
            onClick={() => setAnchor(page.next)}
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        </nav>
      )}
    </section>
  );
}
