/* eslint-disable react-refresh/only-export-components -- Queue presentation is shared by controls and cards. */
import {
  createContext,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { LayoutGrid, Rows2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { contextualControlClassName } from "@/components/ui/buttonVariants";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { OrderPreparationFeedbackBoundary } from "../../operations/PreparationCompletionFeedback";
import { CatalogChoiceMarker } from "./CatalogChoicePrimitives";
import { operationalMenuRowClassName } from "../../dashboard/_components/OperationalMenuSection";

export type OrderQueueView = "grid" | "list";
export const orderQueueViewStorageKey = "alvorada_order_queue_view";
export const receptionQueueViewStorageKey =
  "alvorada_reception_order_queue_view";
export const tableQueueViewStorageKey = "alvorada_table_order_queue_view";
const ReceptionQueueContext = createContext<"default" | "mobile-preparing" | "mobile-ready" | null>(null);
const FixedReceptionListContext = createContext(false);
const TableQueueContext = createContext(false);
export const useReceptionQueuePresentation = () =>
  useContext(ReceptionQueueContext) !== null;
export const useMobilePreparingSummary = () =>
  useContext(ReceptionQueueContext) === "mobile-preparing";
export const useMobileReadySummary = () =>
  useContext(ReceptionQueueContext) === "mobile-ready";
export const useTableQueuePresentation = () => useContext(TableQueueContext);

/** Opt-in table queue presentation; map and other queues keep their own views. */
export function TableQueuePresentation({
  enabled,
  children,
}: {
  enabled: boolean;
  children: ReactNode;
}) {
  return (
    <TableQueueContext.Provider value={enabled}>
      {children}
    </TableQueueContext.Provider>
  );
}

/** Applies Delivery card presentation and optionally fixes its queues to one column. */
export function ReceptionQueuePresentation({
  enabled,
  fixedList = false,
  mobilePreparing = false,
  mobileReady = false,
  children,
}: {
  enabled: boolean;
  fixedList?: boolean;
  mobilePreparing?: boolean;
  mobileReady?: boolean;
  children: ReactNode;
}) {
  return (
    <ReceptionQueueContext.Provider value={enabled ? (mobileReady ? "mobile-ready" : mobilePreparing ? "mobile-preparing" : "default") : null}>
      <FixedReceptionListContext.Provider value={enabled && fixedList}>
        {children}
      </FixedReceptionListContext.Provider>
    </ReceptionQueueContext.Provider>
  );
}
const listeners = new Set<() => void>();
const temporaryViews = new Map<string, OrderQueueView>();
const normalize = (value: unknown): OrderQueueView | null =>
  value === "grid" || value === "list" ? value : null;
function readView(storageKey: string) {
  if (temporaryViews.has(storageKey)) return temporaryViews.get(storageKey)!;
  try {
    return normalize(localStorage.getItem(storageKey));
  } catch {
    return null;
  }
}
function notify() {
  listeners.forEach((listener) => listener());
}
function storageChanged(event: StorageEvent) {
  if (event.key === null) temporaryViews.clear();
  else temporaryViews.delete(event.key);
  notify();
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) window.addEventListener("storage", storageChanged);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener("storage", storageChanged);
  };
}
function chooseView(storageKey: string, view: OrderQueueView) {
  try {
    localStorage.setItem(storageKey, view);
    temporaryViews.delete(storageKey);
  } catch {
    temporaryViews.set(storageKey, view);
  }
  notify();
}
const serverView = () => null;

/** Device-only presentation. No order, credential, permission or queue writes. */
export function useOrderQueueLayout(
  storageKey?: string,
  defaultView?: OrderQueueView,
) {
  const reception = useReceptionQueuePresentation();
  const tables = useTableQueuePresentation();
  const fixedReceptionList = useContext(FixedReceptionListContext);
  const key =
    storageKey ??
    (reception
      ? receptionQueueViewStorageKey
      : tables
        ? tableQueueViewStorageKey
        : orderQueueViewStorageKey);
  const mobile = useIsMobile();
  const fixedList = fixedReceptionList && key === receptionQueueViewStorageKey;
  const saved = useSyncExternalStore(
    subscribe,
    () => fixedList ? null : readView(key),
    serverView,
  );
  return {
    view:
      (fixedList ? "list" : saved) ??
      defaultView ??
      (reception || tables ? "list" : mobile ? "grid" : "list"),
    chooseView: (view: OrderQueueView) => {
      if (!fixedList) chooseView(key, view);
    },
  };
}

export function OrderQueueViewControl({
  tone = "header",
  presentation = "inline",
  storageKey,
  label = "Formato dos pedidos",
  defaultView,
  view: controlledView,
  onViewChange,
}: {
  tone?: "header" | "surface";
  presentation?: "inline" | "menu";
  storageKey?: string;
  label?: string;
  defaultView?: OrderQueueView;
} & (
  | { view: OrderQueueView; onViewChange: (view: OrderQueueView) => void }
  | { view?: undefined; onViewChange?: undefined }
)) {
  const savedLayout = useOrderQueueLayout(storageKey, defaultView);
  const view = controlledView ?? savedLayout.view;
  const chooseView = onViewChange ?? savedLayout.chooseView;
  const menu = presentation === "menu";
  return (
    <div
      role="group"
      aria-label={label}
      data-order-queue-view-control
      className={menu ? "grid gap-1" : "inline-flex shrink-0 items-center rounded-[10px] p-0.5"}
    >
      {menu && (
        <p className="px-3 pt-1 text-[length:var(--catalog-text-sm,13px)] font-semibold text-muted-foreground">
          Visualização
        </p>
      )}
      {(
        [
          ["list", "Lista", "Lista de uma coluna", Rows2],
          ["grid", "Grade", "Grade de duas colunas", LayoutGrid],
        ] as const
      ).map(([value, label, accessibleLabel, Icon]) => (
        <Button
          key={value}
          type="button"
          variant="ghost"
          aria-label={accessibleLabel}
          aria-pressed={view === value}
          className={menu ? cn(
            operationalMenuRowClassName,
            view === value && "bg-[#fbeadd] font-semibold text-[#5c3222] hover:bg-[#fbeadd] hover:text-[#5c3222] dark:bg-[#493429] dark:text-[#ffd1b6] dark:hover:bg-[#493429] dark:hover:text-[#ffd1b6]",
          ) : cn(
            "h-auto min-h-11 gap-1.5 rounded-lg px-2 py-1.5 text-[length:var(--catalog-text-sm,13px)] font-bold",
            tone === "header"
              ? view === value
                ? "bg-[#f7c6a8] text-[#414829] hover:bg-[#f7c6a8] hover:text-[#414829]"
                : "bg-transparent text-[#f7c6a8] hover:bg-white/10 hover:text-[#f7c6a8]"
              : view === value
                ? contextualControlClassName
                : "bg-transparent text-foreground",
          )}
          onClick={() => chooseView(value)}
        >
          <Icon aria-hidden="true" className={menu ? "size-5 shrink-0" : "size-4 shrink-0"} />
          {menu ? <span className="min-w-0 flex-1">{label}</span> : label}
          {menu && view === value && <CatalogChoiceMarker active />}
        </Button>
      ))}
    </div>
  );
}

/** Pagination stays full-width; a disclosed order spans both grid columns. */
export function OrderQueueGrid({
  children,
  className,
  disabled = false,
}: {
  children: ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <OrderPreparationFeedbackBoundary>
      {disabled ? (
        <QueueGridFrame className={className}>{children}</QueueGridFrame>
      ) : (
        <ResponsiveQueueGrid className={className}>
          {children}
        </ResponsiveQueueGrid>
      )}
    </OrderPreparationFeedbackBoundary>
  );
}
function ResponsiveQueueGrid({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const { view } = useOrderQueueLayout();
  return (
    <QueueGridFrame grid={view === "grid"} className={className}>
      {children}
    </QueueGridFrame>
  );
}
function QueueGridFrame({
  children,
  className,
  grid = false,
}: {
  children: ReactNode;
  className?: string;
  grid?: boolean;
}) {
  return (
    <div
      data-order-queue-layout={grid ? "grid" : "list"}
      className={cn(
        "col-span-full grid min-w-0 grid-cols-1 items-start gap-2 [&>button]:col-span-full [&>p]:col-span-full [&>div:has([data-order-card-expanded])]:col-span-full",
        grid && "sm:grid-cols-2",
        className,
      )}
    >
      {children}
    </div>
  );
}
