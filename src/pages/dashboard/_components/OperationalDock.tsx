import { useId, useLayoutEffect, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { toast } from "@/components/providers/operationToast";
import { cn } from "@/lib/utils";
import type { AttentionPriority } from "./DashboardHeader";
import type { InterfaceScale } from "./InterfaceScalePopover";
export type OperationalAction = {
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
  onClick?: () => void;
  badge?: { count: number; priority: AttentionPriority };
  active?: boolean;
  attention?: boolean;
  counter?: {
    count: number | undefined;
    newCount: number;
    limited?: boolean;
    description: string;
  };
};
const badgeClasses: Record<AttentionPriority, string> = {
  info: "bg-emerald-500 text-white",
  attention: "bg-amber-400 text-[#685c20]",
  important: "bg-[#f04a2a] text-white",
  critical: "bg-red-700 text-white",
};
export function OperationalActionBadge({
  badge,
  className,
}: {
  badge: NonNullable<OperationalAction["badge"]>;
  className?: string;
}) {
  if (badge.count <= 0) return null;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex min-h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-bold tabular-nums",
        badgeClasses[badge.priority],
        className,
      )}
    >
      {badge.count > 99 ? "99+" : badge.count}
    </span>
  );
}
function DockActionButton({
  label,
  shortLabel,
  icon: Icon,
  onClick,
  active,
  counter,
  inline = false,
  compact = false,
}: OperationalAction & { inline?: boolean; compact?: boolean }) {
  const description = useId();
  const eligible = label === "Pedidos" || label === "Agenda" || label === "Checklists";
  const visible = eligible ? counter : undefined;
  const compactCounter = compact && visible &&
    ((visible.count ?? 0) > 0 || visible.newCount > 0 || (label === "Checklists" && visible.count !== undefined)) ? visible : undefined;
  return (
    <button
      type="button"
      aria-label={label}
      aria-current={active ? "page" : undefined}
      aria-describedby={visible ? description : undefined}
      onClick={onClick ?? (() => toast.info(`${label} - em breve`))}
      className={cn(
        "relative flex shrink-0 items-center gap-2 rounded-[10px] focus-visible:ring-2 focus-visible:ring-primary/30",
        compact
          ? "min-h-[58px] w-full min-w-0 flex-col justify-center gap-0.5 px-0.5 py-1"
          : inline
          ? "min-h-11 px-2.5 py-1.5 text-left hover:bg-[#eeefe4] dark:hover:bg-[#373d2d]"
          : "min-h-[74px] min-w-[52px] flex-1 flex-col justify-center px-1 py-2",
        active && compact
          ? "bg-[#e8ecd9] dark:bg-[#404a32]"
          : active
          ? "text-[#b63922] dark:text-[#ffa38b]"
          : "text-[#24261f] dark:text-[#f1f3ec]",
      )}
    >
      <span className={cn("relative", compact && "grid h-6 place-items-center")}>
        <Icon aria-hidden="true" className={cn("stroke-[1.75]", compactCounter
          ? "mt-2 size-[17px]"
          : compact ? "size-[21px]" : inline ? "size-[18px]" : "size-6")} />
        {compactCounter && (
          <span aria-hidden="true" className="absolute -top-1.5 left-1/2 flex -translate-x-1/2 gap-0.5 whitespace-nowrap text-[11px] font-bold leading-[13px] tabular-nums">
            {compactCounter.count !== undefined && (
              <span className="rounded-md bg-[#e9ecdd] px-[3px] text-[#515735] dark:bg-[#353a38] dark:text-[#e0e5df]">
                {compactCounter.count}{compactCounter.limited ? "+" : ""}
              </span>
            )}
            {compactCounter.newCount > 0 && (
              <span className="rounded-md bg-[#f3e6cc] px-[3px] text-[#58401c] dark:bg-[#5b482b] dark:text-[#ffdf9c]">
                +{compactCounter.newCount}
              </span>
            )}
          </span>
        )}
        {visible && !inline && !compact && (
          <span
            aria-hidden="true"
            className="absolute -right-3 -top-2 flex min-h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#e9ecdd] px-1 text-[11px] font-bold leading-[18px] text-[#515735] dark:bg-[#353a38] dark:text-[#e0e5df]"
          >
            {visible.count === undefined
              ? "—"
              : `${visible.count}${visible.limited ? "+" : ""}`}
          </span>
        )}
        {visible && visible.newCount > 0 && !inline && !compact && (
          <span
            aria-hidden="true"
            className="absolute -left-4 -top-2 flex min-h-[18px] min-w-[22px] items-center justify-center rounded-full bg-[#e7f0f5] px-1 text-[11px] font-bold leading-[18px] text-[#226983] motion-safe:animate-pulse dark:bg-[#25383f] dark:text-[#91cde5]"
          >
            +{visible.newCount}
          </span>
        )}
      </span>
      <span className={cn("relative font-semibold leading-tight", compact
        ? "whitespace-nowrap text-[length:var(--catalog-text-sm,13px)]"
        : inline
        ? "text-[length:var(--catalog-text-sm,13px)]"
        : "whitespace-nowrap text-[length:calc(11px*var(--catalog-text-scale,1))]")}>
        {compact ? shortLabel ?? label : label}
        {active && !inline && !compact && (
          <span
            aria-hidden="true"
            className="absolute -bottom-[6px] left-1/4 h-[3px] w-1/2 rounded-full bg-current"
          />
        )}
      </span>
      {visible && inline && (
        <span aria-hidden="true" className="rounded-full bg-[#e9ecdd] px-1.5 text-xs font-bold tabular-nums text-[#515735] dark:bg-[#353a38] dark:text-[#e0e5df]">
          {visible.count === undefined ? "—" : `${visible.count}${visible.limited ? "+" : ""}`}
          {visible.newCount > 0 && <span className="ml-1 text-[#b63922] dark:text-[#ffa38b]">+{visible.newCount}</span>}
        </span>
      )}
      {visible && (
        <span id={description} className="sr-only">
          {visible.count === undefined
            ? "Contagem indisponível"
            : `${visible.count}${visible.limited ? " ou mais" : ""} ${visible.description}`}
          {visible.newCount > 0
            ? `; ${visible.newCount} ${visible.newCount === 1 ? "novidade" : "novidades"}`
            : ""}
        </span>
      )}
    </button>
  );
}
export default function OperationalDock({
  primaryActions,
  scale = "normal",
  inline = false,
  compact,
  label,
}: {
  primaryActions: OperationalAction[];
  scale?: InterfaceScale;
  inline?: boolean;
  compact?: "inline" | "fixed";
  label?: string;
}) {
  const navRef = useRef<HTMLElement>(null);
  const [reservedHeight, setReservedHeight] = useState(91);
  useLayoutEffect(() => {
    if (inline || compact === "inline") return;
    const update = () => {
      if (navRef.current)
        setReservedHeight(
          Math.max(compact ? 68 : 82, navRef.current.getBoundingClientRect().height),
        );
    };
    update();
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    if (navRef.current) observer?.observe(navRef.current);
    window.addEventListener("resize", update);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [inline, compact]);
  if (compact) {
    const dock = (
      <nav
        ref={navRef}
        aria-label={label ?? "Atalhos do rodapé"}
        data-scale={scale}
        className={cn(
          "border-t border-[#e4e2d8] bg-[#fffefa] px-1 pt-1 dark:border-[#43483a] dark:bg-[#202622]",
          compact === "fixed" && "fixed inset-x-0 bottom-0 z-30 pb-[max(0.25rem,env(safe-area-inset-bottom))]",
        )}
      >
        <ul className="mx-auto grid max-w-3xl auto-cols-fr grid-flow-col">
          {primaryActions.map((action) => (
            <li key={action.label} className="min-w-0"><DockActionButton {...action} compact /></li>
          ))}
        </ul>
      </nav>
    );
    return compact === "fixed"
      ? <div className="shrink-0" style={{ height: reservedHeight }}>{dock}</div>
      : dock;
  }
  if (inline) {
    return (
      <nav aria-label="Módulos gerais" data-scale={scale} className="flex flex-wrap gap-x-1 gap-y-0.5 border-t border-[#e4e2d8] pt-1.5 dark:border-[#43483a]">
        {primaryActions.map((action) => <DockActionButton key={action.label} {...action} inline />)}
      </nav>
    );
  }
  return (
    <div className="shrink-0" style={{ height: reservedHeight }}>
      <nav
        ref={navRef}
        aria-label="Módulos gerais"
        data-scale={scale}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#deded9] bg-[#fffefa] px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] dark:border-[#303733] dark:bg-[#202622]"
      >
        <div className="scrollbar-hide mx-auto flex w-full max-w-3xl items-stretch overflow-x-auto overscroll-x-contain px-1 pt-2">
          {primaryActions.map((action) => (
            <DockActionButton key={action.label} {...action} />
          ))}
        </div>
      </nav>
    </div>
  );
}
