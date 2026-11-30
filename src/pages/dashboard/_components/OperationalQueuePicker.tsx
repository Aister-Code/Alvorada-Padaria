import { useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import * as Dialog from "@radix-ui/react-dialog";
import * as Popover from "@radix-ui/react-popover";
import { ListFilter, ChevronRight, ChevronDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { HeaderSurfaceCloseButton } from "@/pages/catalog/page";
import {
  CatalogChoiceMarker,
  catalogPanelTitleClassName,
  catalogReadingTextClassName,
} from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { OperationalReadingSurface } from "./OperationalReadingSurface";
import { OperationalQueueBadge } from "./OperationalQueueBadge";
import { operationalStageTone, type OperationalStage } from "./operationalStageTone";
import { operationalQueueLabelClassName } from "./operationalQueuePresentation";
import { useOperationalHeaderViewHost } from "./OperationalPageHeader";
import { operationalHeaderRowControlClassName } from "./OperationalRequestNavigation";

export type OperationalQueueGroup = {
  label: string;
  options: readonly {
    value: string;
    label: string;
    count?: number | null;
    pendingCount?: number;
    unread?: boolean;
    stage?: OperationalStage;
  }[];
};

export const operationalStageGridActionClassName =
  "h-full min-h-11 w-11 shrink-0 rounded-[8px] border border-white/30 bg-white/5 text-current hover:bg-white/10 hover:text-current aria-expanded:bg-[#f9c5a8] aria-expanded:text-[#30261e] dark:aria-expanded:bg-[#edaa8a]";

export function OperationalStageGrid({
  options,
  value,
  onChange,
  pendenciesAction,
  searchAction,
  home = false,
}: {
  options: OperationalQueueGroup["options"];
  value: string;
  onChange: (value: string) => void;
  pendenciesAction: ReactNode;
  searchAction: ReactNode;
  home?: boolean;
}) {
  const controls = options.map((option) => (
    <Button
      key={option.value}
      type="button"
      variant="ghost"
      aria-label={home ? option.label : undefined}
      aria-description={home ? [
        option.count != null ? `${option.count} ${option.count === 1 ? "pedido" : "pedidos"}` : undefined,
        option.pendingCount ? `${option.pendingCount} ${option.pendingCount === 1 ? "pendência" : "pendências"}` : undefined,
        option.unread ? "Atualizações não consultadas" : undefined,
      ].filter(Boolean).join(", ") || undefined : undefined}
      aria-pressed={value === option.value}
      onClick={() => onChange(option.value)}
      className={home ? "group home-sector-option" : cn(operationalHeaderRowControlClassName,
        "group min-h-[53px] flex-col gap-px whitespace-normal rounded-[8px] border border-white/30 bg-[#586041] px-1 text-center text-[#fff4e7] hover:bg-white/15 hover:text-[#fff4e7] aria-pressed:border-transparent aria-pressed:bg-[#f9c5a8] aria-pressed:text-[#30261e] dark:bg-[#3c462f] dark:aria-pressed:bg-[#edaa8a]")}
    >
      {!home && <span className="max-w-full break-words">{option.label}</span>}{" "}
      <span className={home ? "home-sector-count" : "flex max-w-full flex-wrap items-center justify-center gap-x-[3px]"}>
        <strong aria-hidden={option.count === undefined} data-delivery-stage-count className="text-2xl font-extrabold leading-[26px] tabular-nums">
          {option.count ?? "—"}
        </strong>
        {Boolean(option.pendingCount) && <StagePendingCount count={option.pendingCount!} inHeader={!home} />}
        {option.count === undefined && <span className="sr-only"> Contagem carregando</span>}
        {option.unread && option.pendingCount === undefined && (
          <>
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
            <span className="sr-only"> Atualizações não consultadas</span>
          </>
        )}
      </span>
      {home && <span className="home-sector-label">{option.label}</span>}
    </Button>
  ));
  if (home) return <>
    <nav aria-label="Etapas do Delivery" className="home-sector-options">{controls}</nav>
    {pendenciesAction && <div className="home-sector-pendencies flex justify-end px-2 pb-1">{pendenciesAction}</div>}
  </>;
  return (
    <nav aria-label="Etapas do Delivery" className="grid grid-cols-[repeat(3,minmax(0,1fr))_2.75rem] gap-[5px]">
      {controls.slice(0, 3)}
      {pendenciesAction}
      {controls.slice(3)}
      {searchAction}
    </nav>
  );
}

function StagePendingCount({ count, inHeader = false }: { count: number; inHeader?: boolean }) {
  return (
    <span data-delivery-stage-pendencies className={cn(
      "inline-flex shrink-0 items-center gap-0.5 border-l border-current pl-[3px] text-[0.92em] font-bold tabular-nums max-[359px]:gap-px max-[359px]:pl-0.5",
      inHeader ? "text-[14px] text-[#ffdd9d] group-aria-pressed:text-[#60360e]" : "text-[#74450b] dark:text-[#ffdc9c]",
    )}>
      <span aria-hidden="true" className={cn(
        "grid place-items-center rounded-[2px] border border-current leading-none",
        inHeader ? "h-[15px] w-[12px] text-[11px]" : "h-[11px] w-[9px] text-[9px]",
      )}>!</span>
      <span aria-hidden="true">{count}</span>
      <span className="sr-only"> {count} {count === 1 ? "pendência" : "pendências"}</span>
    </span>
  );
}

export function OperationalQueuePicker({
  title,
  value,
  selectedLabel,
  groups,
  onChange,
  selectedAction,
  renderOptionAction,
  headerActions,
  viewControl,
  emphasizeSelection = false,
  highlightActive = false,
  presentation = "header",
  openFromMenu,
}: {
  title: string;
  value: string;
  selectedLabel?: string;
  groups: readonly OperationalQueueGroup[];
  onChange: (value: string) => void;
  selectedAction?: ReactNode;
  renderOptionAction?: (value: string) => ReactNode;
  headerActions?: ReactNode;
  viewControl?: ReactNode;
  emphasizeSelection?: boolean;
  highlightActive?: boolean;
  presentation?: "header" | "surface" | "inline";
  openFromMenu?: { open: boolean; onOpenChange: (open: boolean) => void };
}) {
  const [localOpen, setLocalOpen] = useState(false);
  const open = openFromMenu?.open ?? localOpen;
  const setOpen = openFromMenu?.onOpenChange ?? setLocalOpen;
  const opener = useRef<HTMLButtonElement | null>(null);
  const descriptionId = useId();
  const mobile = useIsMobile();
  const viewHost = useOperationalHeaderViewHost();
  const options = groups.flatMap((group) => group.options);
  const selected = options.find((option) => option.value === value);
  const selectedTone = selected?.stage ? operationalStageTone(selected.stage) : null;
  const unread = options.some((option) => option.unread);
  const inline = presentation === "inline";
  const surface = presentation !== "header";
  const trigger = (
    <button
      type="button"
      onClick={(event) => {
        opener.current = event.currentTarget;
      }}
      aria-label={`Escolher fila de ${title}`}
      aria-describedby={descriptionId}
      data-operational-active-queue={inline && highlightActive ? true : undefined}
      data-operational-stage={selected?.stage}
      className={
        inline
          ? `${operationalHeaderRowControlClassName} flex w-full border text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f7c6a8] ${selectedTone ? `border-transparent ${selectedTone}` : highlightActive ? "operational-active-control" : "border-white/30 text-current hover:bg-white/10"}`
          : surface
            ? `flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-1 py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${catalogReadingTextClassName}`
            : "flex min-h-11 min-w-min flex-1 items-center gap-2 rounded-lg py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f7c6a8]"
      }
    >
      {surface ? (
        <>
          <span
            data-operational-queue-label
            className={
              inline
                ? "min-w-0 [overflow-wrap:anywhere]"
                : `min-w-0 break-words ${operationalQueueLabelClassName}`
            }
          >
            {selectedLabel ?? selected?.label ?? "Carregando…"}
            {typeof selected?.count === "number" && (
              <span className="whitespace-nowrap font-normal tabular-nums">
                {" "}
                · {selected.count}
              </span>
            )}
          </span>
          <ChevronDown
            aria-hidden="true"
            className={inline ? "size-3 shrink-0" : "size-4 shrink-0"}
          />
          {unread && (
            <span
              aria-hidden="true"
              data-queue-unread="true"
              className={
                inline
                  ? `size-1.5 shrink-0 rounded-full ${highlightActive ? "bg-current" : "bg-[#f04a2a]"}`
                  : "size-2 shrink-0 rounded-full bg-[#f04a2a]"
              }
            />
          )}
        </>
      ) : (
        <>
          <span className="min-w-0 flex-1">
            <span
              className={`flex items-center gap-2 ${catalogPanelTitleClassName} break-normal`}
            >
              <span>
                {emphasizeSelection
                  ? (selectedLabel ?? selected?.label ?? title)
                  : title}
              </span>
              {emphasizeSelection && typeof selected?.count === "number" && (
                <span className="font-medium tabular-nums">
                  · {selected.count}
                </span>
              )}
            </span>
            {emphasizeSelection && (
              <span className="block text-[length:var(--catalog-text-sm,13px)] font-medium opacity-85">
                {title}
              </span>
            )}
            {!viewControl && !emphasizeSelection && (
              <span className="mt-0.5 block">
                <OperationalQueueBadge
                  aria-hidden
                  label={selectedLabel ?? selected?.label ?? "Carregando…"}
                  count={selected?.count}
                  stage={selected?.stage}
                />
              </span>
            )}
          </span>
        </>
      )}
      <span id={descriptionId} className="sr-only">
        <span>
          {selectedLabel ?? selected?.label}
          {selected?.count === null
            ? ""
            : selected?.count !== undefined
              ? `, ${selected.count} pedidos.`
              : ", contagem carregando."}
        </span>
        {unread && <span> Há atualizações não consultadas</span>}
      </span>
    </button>
  );
  const viewRow =
    viewControl && !surface ? (
      <div
        className={`flex w-full min-w-0 flex-wrap items-center gap-2 ${emphasizeSelection ? "justify-end" : "justify-between"}`}
        data-order-queue-view-row
      >
        {!emphasizeSelection && (
          <OperationalQueueBadge
            aria-hidden
            label={selectedLabel ?? selected?.label ?? "Carregando…"}
            count={selected?.count}
            stage={selected?.stage}
          />
        )}
        {viewControl}
      </div>
    ) : null;
  const content = (
    <div className="min-h-0 overflow-y-auto overscroll-contain p-3">
      {groups
        .filter((group) => group.options.length)
        .map((group) => (
          <section
            key={group.label}
            aria-label={group.label}
            className="mb-3 last:mb-0"
          >
            <h3 className="mb-1 px-2 text-[length:var(--catalog-text-sm)] font-bold text-[#716c60] dark:text-[#c9c1b4]">
              {group.label}
            </h3>
            {group.options.map((option) => (
              <div
                key={option.value}
                className="flex min-w-0 items-center gap-1"
              >
                <button
                  type="button"
                  aria-label={option.label}
                  aria-describedby={`${descriptionId}-${option.value}`}
                  aria-pressed={value === option.value}
                  className={`flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-3 text-left hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f04a2a] dark:hover:bg-white/5 ${catalogReadingTextClassName}`}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                >
                  <CatalogChoiceMarker active={value === option.value} />
                  <span className="min-w-0 flex-1 break-words font-bold">
                    {option.stage ? <OperationalQueueBadge label={option.label} stage={option.stage} /> : option.label}
                  </span>
                  {option.unread && (
                    <span
                      aria-hidden="true"
                      className="shrink-0 rounded-md bg-[#f04a2a]/10 px-2 py-1 text-[length:var(--catalog-text-sm)] font-bold text-[#b93318] dark:text-[#ffa88f]"
                    >
                      Novo
                    </span>
                  )}
                  {option.count !== null && (
                    <span
                      aria-hidden="true"
                      className="shrink-0 font-semibold tabular-nums"
                    >
                      {option.count ?? "—"}
                    </span>
                  )}
                  {Boolean(option.pendingCount) && <StagePendingCount count={option.pendingCount!} />}
                  <span
                    id={`${descriptionId}-${option.value}`}
                    className="sr-only"
                  >
                    {option.count === null
                      ? ""
                      : option.count === undefined
                        ? "Contagem carregando"
                        : `${option.count} ${option.count === 1 ? "pedido" : "pedidos"}`}
                    {option.unread && ". Atualizações não consultadas"}
                    {Boolean(option.pendingCount) && ` · ${option.pendingCount} ${option.pendingCount === 1 ? "pendência" : "pendências"}`}
                  </span>
                </button>
                {renderOptionAction?.(option.value)}
                {renderOptionAction && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-11 w-11 shrink-0"
                    aria-label={`Abrir fila ${option.label}`}
                    onClick={() => {
                      onChange(option.value);
                      setOpen(false);
                    }}
                  >
                    <ChevronRight aria-hidden="true" className="h-5 w-5" />
                  </Button>
                )}
              </div>
            ))}
          </section>
        ))}
    </div>
  );
  if (mobile)
    return (
      <Dialog.Root open={open} onOpenChange={setOpen}>
        {!openFromMenu && <div
          className={
            inline
              ? "flex min-w-0 max-w-full items-stretch"
              : surface
                ? "flex min-w-[8rem] flex-1 items-center"
                : "flex min-w-0 flex-1 flex-wrap items-center gap-1"
          }
        >
          <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
          {!surface && (
            <div
              data-queue-tools
              className="ml-auto flex max-w-full shrink-0 items-center gap-1"
            >
              {headerActions}
              {selectedAction}
              <Dialog.Trigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="relative h-11 w-11 shrink-0 text-current hover:bg-white/10 hover:text-current"
                  aria-label={`Filas de ${title}`}
                  aria-describedby={descriptionId}
                  title="Filas"
                  onClick={(event) => {
                    opener.current = event.currentTarget;
                  }}
                >
                  <ListFilter aria-hidden="true" className="h-5 w-5" />
                  {unread && (
                    <span
                      aria-hidden="true"
                      data-queue-unread="true"
                      className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-[#f04a2a]"
                    />
                  )}
                </Button>
              </Dialog.Trigger>
            </div>
          )}
          {viewHost ? createPortal(viewRow, viewHost) : viewRow}
        </div>}
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[80] bg-black/35 backdrop-blur-[1px]" />
          <OperationalReadingSurface>
            <Dialog.Content
              aria-label={`${surface ? "Etapas" : "Filas"} de ${title}`}
              aria-describedby={undefined}
              onCloseAutoFocus={(event) => {
                if (opener.current?.isConnected) {
                  event.preventDefault();
                  opener.current.focus();
                }
              }}
              className="fixed inset-x-0 bottom-0 z-[81] flex max-h-[85dvh] flex-col rounded-t-[18px] border border-[#ddd6ca] bg-[#fbfaf7] pb-[env(safe-area-inset-bottom)] text-[#171717] shadow-xl outline-none dark:border-[#3a342c] dark:bg-card dark:text-card-foreground"
            >
              <div className="flex shrink-0 items-center justify-between border-b border-[#ddd6ca] px-4 py-2 dark:border-[#3a342c]">
                <Dialog.Title className={catalogPanelTitleClassName}>
                  {surface ? "Etapas" : "Filas"} de {title}
                </Dialog.Title>
                <Dialog.Close asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-11 w-11 shrink-0"
                    aria-label="Fechar filas"
                  >
                    <X aria-hidden="true" className="h-5 w-5" />
                  </Button>
                </Dialog.Close>
              </div>
              {content}
            </Dialog.Content>
          </OperationalReadingSurface>
        </Dialog.Portal>
      </Dialog.Root>
    );
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <div
        className={
          inline
            ? "flex min-w-0 max-w-full items-stretch"
            : surface
              ? "flex min-w-[8rem] flex-1 items-center"
              : "flex min-w-0 flex-1 flex-wrap items-center gap-1"
        }
      >
        <Popover.Trigger asChild>{trigger}</Popover.Trigger>
        {!surface && (
          <div
            data-queue-tools
            className="ml-auto flex max-w-full shrink-0 items-center gap-1"
          >
            {headerActions}
            {selectedAction}
            <Popover.Trigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="relative h-11 w-11 shrink-0 text-current hover:bg-white/10 hover:text-current"
                aria-label={`Filas de ${title}`}
                aria-describedby={descriptionId}
                title="Filas"
                onClick={(event) => {
                  opener.current = event.currentTarget;
                }}
              >
                <ListFilter aria-hidden="true" className="h-5 w-5" />
                {unread && (
                  <span
                    aria-hidden="true"
                    data-queue-unread="true"
                    className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-[#f04a2a]"
                  />
                )}
              </Button>
            </Popover.Trigger>
          </div>
        )}
        {viewHost ? createPortal(viewRow, viewHost) : viewRow}
      </div>
      <Popover.Portal>
        <OperationalReadingSurface>
          <Popover.Content
            role="dialog"
            aria-label={`${surface ? "Etapas" : "Filas"} de ${title}`}
            onCloseAutoFocus={(event) => {
              if (opener.current?.isConnected) {
                event.preventDefault();
                opener.current.focus();
              }
            }}
            align="start"
            sideOffset={8}
            className="z-[81] max-h-[min(80dvh,36rem)] w-[min(24rem,calc(100vw-24px))] overflow-y-auto rounded-[14px] border border-[#ddd6ca] bg-[#fbfaf7] text-[#171717] shadow-xl outline-none dark:border-[#3a342c] dark:bg-card dark:text-card-foreground"
          >
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-[#ddd6ca] bg-[#fbfaf7] px-4 py-2 dark:border-[#3a342c] dark:bg-card">
              <h2 className={catalogPanelTitleClassName}>
                {surface ? "Etapas" : "Filas"} de {title}
              </h2>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center">
                <HeaderSurfaceCloseButton onClose={() => setOpen(false)} />
              </div>
            </div>
            {content}
          </Popover.Content>
        </OperationalReadingSurface>
      </Popover.Portal>
    </Popover.Root>
  );
}
