/* eslint-disable react-refresh/only-export-components -- Shared queue row stays outside the heading and in normal header flow. */
import {
  createContext,
  useContext,
  useState,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react";
import { HeaderSurfaceBackButton } from "@/pages/catalog/_components/HeaderSurfaceBackButton";
import {
  catalogPanelTitleClassName,
  catalogPageTitleClassName,
} from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { operationalUnitLabel } from "../_lib/unitLabel";
import { cn } from "@/lib/utils";
import { OperationalAppearanceMenu } from "./OperationalAppearanceMenu";
import { OperationalHelpSearch } from "./OperationalHelpSearch";
import { OperationalQueueBadge } from "./OperationalQueueBadge";
import {
  OperationalRequestTabs,
  operationalHeaderRowControlClassName,
} from "./OperationalRequestNavigation";

const QueueViewHostContext = createContext<HTMLDivElement | null>(null);
export const useOperationalHeaderViewHost = () =>
  useContext(QueueViewHostContext);

/** Shared visual weight for the stage and its contextual corrections. */
export const operationalHeaderMetaControlClassName =
  "inline-flex h-auto min-h-11 min-w-0 items-center gap-1.5 rounded-lg px-2 py-1 text-left text-[length:calc(13px*var(--catalog-text-scale,1))] font-medium leading-snug";

/** Fit the registered sector name into its own column without moving touch targets. */
function SectorTitle({
  title,
  level: Title,
}: {
  title: string;
  level: "h1" | "h2";
}) {
  const heading = useRef<HTMLHeadingElement>(null),
    measure = useRef<HTMLSpanElement>(null);
  const [ratio, setRatio] = useState(1);
  useLayoutEffect(() => {
    let active = true;
    const fit = () => {
      if (!active || !heading.current || !measure.current) return;
      const width = heading.current.getBoundingClientRect().width,
        natural = measure.current.getBoundingClientRect().width;
      if (!(width > 0 && natural > 0)) return;
      const next = Math.min(1, width / natural);
      setRatio((previous) =>
        Math.abs(previous - next) < 0.001 ? previous : next,
      );
    };
    fit();
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    if (heading.current) observer?.observe(heading.current);
    if (measure.current) observer?.observe(measure.current);
    void document.fonts?.ready.then(fit);
    document.fonts?.addEventListener("loadingdone", fit);
    return () => {
      active = false;
      observer?.disconnect();
      document.fonts?.removeEventListener("loadingdone", fit);
    };
  }, [title]);
  return (
    <Title
      ref={heading}
      title={title}
      data-operational-sector-title
      className={cn(
        catalogPageTitleClassName,
        "relative min-w-0 flex-1 overflow-hidden whitespace-nowrap",
      )}
    >
      <span
        ref={measure}
        aria-hidden="true"
        data-measure-text={title}
        className="pointer-events-none invisible absolute left-0 top-0 whitespace-nowrap before:content-[attr(data-measure-text)]"
      />
      <span
        className="block truncate"
        style={{
          fontSize: `max(calc(14px * var(--catalog-text-scale, 1)), calc(1em * ${ratio}))`,
        }}
      >
        {title}
      </span>
    </Title>
  );
}

export function OperationalPageHeader({
  title,
  onBack,
  backLabel = "Voltar ao Centro de Operações",
  unit,
  actions,
  titleControl,
  subtitle,
  viewControl,
  queueView = false,
  level = "h1",
  navigationActions,
  queueControl,
  stageLabel,
  attentionControl,
  home = false,
  backDisabled = false,
  requestTabs = false,
  showHelpSearch = true,
  identityLeading,
  headerFooter,
  headerDetails,
}: {
  title: string;
  onBack?: () => void;
  backLabel?: string;
  unit?: string;
  actions?: ReactNode;
  titleControl?: ReactNode;
  subtitle?: ReactNode;
  viewControl?: ReactNode;
  queueView?: boolean;
  activeFunction?: string;
  level?: "h1" | "h2";
  navigationActions?: ReactNode;
  queueControl?: ReactNode;
  stageLabel?: string;
  attentionControl?: ReactNode;
  home?: boolean;
  backDisabled?: boolean;
  requestTabs?: boolean;
  showHelpSearch?: boolean;
  identityLeading?: ReactNode;
  headerFooter?: ReactNode;
  headerDetails?: { identity: ReactNode; actions?: ReactNode };
}) {
  const Title = level;
  const [queueViewHost, setQueueViewHost] = useState<HTMLDivElement | null>(
    null,
  );
  const compact = queueView || Boolean(titleControl) || Boolean(viewControl);
  if (queueControl) {
    return (
      <QueueViewHostContext.Provider value={null}>
        <header
          data-operational-page-header
          data-operational-integrated-header
          className="relative z-10 shrink-0 bg-[#515735] text-[#f7c6a8] [--operational-conversation-color:#86efac] dark:bg-[#3d4634]"
        >
          <div className="mx-auto grid w-full max-w-2xl grid-cols-[minmax(0,1fr)_auto] items-start gap-x-1 px-2 py-2">
            <div
              data-operational-header-identity
              className="flex min-w-0 flex-nowrap items-center gap-x-0.5 [&_svg]:size-6!"
            >
              {onBack && (
                <div className="flex h-11 w-11 shrink-0">
                  <HeaderSurfaceBackButton
                    onBack={onBack}
                    ariaLabel={backLabel}
                    home={home}
                    disabled={backDisabled}
                  />
                </div>
              )}
              {subtitle ? (
                <div className="min-w-0 flex-1">
                  <SectorTitle title={title} level={level} />
                  {subtitle}
                </div>
              ) : <SectorTitle title={title} level={level} />}
            </div>
            <div
              data-operational-header-shortcuts
              className="flex shrink-0 items-center [&_svg]:size-6!"
            >
              {actions}
              {showHelpSearch && <OperationalHelpSearch unit={unit} />}
              {navigationActions ?? <OperationalAppearanceMenu unit={unit} />}
            </div>
            {unit && (
              <span className="sr-only">
                Unidade: {operationalUnitLabel(unit)}
              </span>
            )}
            <div
              data-operational-header-context
              className={cn(
                "col-span-2 min-w-0",
                requestTabs
                  ? "mt-1 grid gap-1"
                  : "mt-1 flex flex-wrap items-center gap-x-1",
              )}
            >
              {requestTabs ? (
                <OperationalRequestTabs leading={queueControl} />
              ) : (
                <div className="w-full min-w-0">{queueControl}</div>
              )}
              <div className="ml-auto min-w-0 max-w-full empty:hidden">
                {attentionControl}
              </div>
            </div>
          </div>
        </header>
      </QueueViewHostContext.Provider>
    );
  }
  return (
    <QueueViewHostContext.Provider value={queueViewHost}>
      <header
        data-operational-page-header
        className={cn(
          "relative z-10 shrink-0 border-b border-[#444a2f] bg-[#515735] text-[#f7c6a8] [--operational-conversation-color:#86efac] dark:border-[#444a2f]",
          navigationActions ? "dark:bg-[#3d4634]" : "dark:bg-[#515735]",
        )}
      >
        <div
          className={cn(
            "mx-auto w-full max-w-2xl px-3",
            headerDetails
              ? cn("grid gap-x-2 gap-y-1 py-3 sm:gap-x-3", onBack
                  ? "grid-cols-[auto_minmax(0,1fr)_max-content]"
                  : "grid-cols-[minmax(0,1fr)_max-content]")
              : cn("flex flex-wrap", compact ? "gap-x-2 gap-y-1 py-2" : "gap-2 py-3 sm:gap-3"),
            queueView ? "items-start" : "items-center",
          )}
        >
          {onBack && (
            <div className="-ml-[5px] mr-[5px] flex h-11 w-11 shrink-0 [&_svg]:size-6!">
              <HeaderSurfaceBackButton
                onBack={onBack}
                ariaLabel={backLabel}
                home={home}
                disabled={backDisabled}
              />
            </div>
          )}
          {identityLeading}
          <Title
            aria-label={titleControl || subtitle ? title : undefined}
            className={cn(
              navigationActions
                ? catalogPageTitleClassName
                : catalogPanelTitleClassName,
              titleControl
                ? "flex min-w-0 flex-1 items-center break-normal"
                : subtitle
                  ? "min-w-0 flex-1 break-normal"
                  : "min-w-min flex-1 break-normal",
            )}
          >
            {subtitle ? (
              <span className="block min-w-0 flex-1">
                <span
                  className={
                    titleControl ? "flex min-w-0 items-center" : "block"
                  }
                >
                  {titleControl ?? title}
                </span>
                <span className="mt-1 block min-w-0">{subtitle}</span>
              </span>
            ) : titleControl ? (
              <span className="flex min-w-0 flex-1 items-center">
                {titleControl}
              </span>
            ) : (
              title
            )}
          </Title>
          {unit && (
            <span className="sr-only">
              Unidade: {operationalUnitLabel(unit)}
            </span>
          )}
          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2 [&_svg]:size-6!">
            {actions}
            {showHelpSearch && <OperationalHelpSearch unit={unit} />}
            {navigationActions ?? <OperationalAppearanceMenu unit={unit} />}
          </div>
          {headerDetails && (
            <>
              <div className={cn("col-start-1 row-start-2 min-w-0", onBack &&
                "col-span-2 grid grid-cols-[minmax(0,3.25rem)_max-content] sm:grid-cols-[minmax(0,3.5rem)_max-content]")}>
                <div className={onBack ? "col-start-2" : undefined}>{headerDetails.identity}</div>
              </div>
              <div className={cn("row-start-2 min-w-0 [contain:inline-size]", onBack ? "col-start-3" : "col-start-2")}>
                {headerDetails.actions}
              </div>
            </>
          )}
          {titleControl && (
            <div
              ref={setQueueViewHost}
              data-operational-header-view-host
              className="w-full min-w-0 empty:hidden"
            />
          )}
          {viewControl && (
            <div
              className="flex w-full min-w-0 justify-end"
              data-order-queue-view-row
            >
              {viewControl}
            </div>
          )}
          {requestTabs &&
            (stageLabel ? (
              <div className="basis-full min-w-0">
                <OperationalRequestTabs
                  leading={
                    <OperationalQueueBadge
                      label={stageLabel}
                      className={`${operationalHeaderRowControlClassName} flex border border-white/30 bg-transparent text-center text-current [overflow-wrap:anywhere] dark:bg-transparent dark:text-current`}
                    />
                  }
                />
              </div>
            ) : (
              <OperationalRequestTabs />
            ))}
        </div>
        {headerFooter}
      </header>
    </QueueViewHostContext.Provider>
  );
}
