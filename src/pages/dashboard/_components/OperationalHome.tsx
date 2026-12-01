import { createContext, useCallback, useLayoutEffect, useRef, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { getQuickSectors, QuickSectorPage } from "../_lib/modules";

type HomeSector = ReturnType<typeof getQuickSectors>[number];

export type OperationalSectorAccess = {
  sectors: HomeSector[];
  selected?: QuickSectorPage;
  disabled: boolean;
  onSelect: (sector: QuickSectorPage) => void;
};
export type HomeOption = "all" | "preparing" | "ready" | "receivable" | "shift" | "new";
export type OperationalHomeWorkspace = OperationalSectorAccess & {
  content?: ReactNode;
  panels?: Partial<Record<QuickSectorPage, ReactNode>>;
  summaries?: Partial<Record<QuickSectorPage, string>>;
  onOpenOption?: (sector: QuickSectorPage, option: HomeOption) => void;
  onBack?: () => void;
};

export type HomeMenuTarget = { node: HTMLDivElement; close: () => void };

// eslint-disable-next-line react-refresh/only-export-components -- The shared menu hosts each active sector's contextual actions.
export const HomeMenuTargetContext = createContext<HomeMenuTarget | null>(null);
// eslint-disable-next-line react-refresh/only-export-components -- Opt-in for the header actions of the embedded sector only.
export const HomeSectionMenuContext = createContext(false);
// eslint-disable-next-line react-refresh/only-export-components -- Use the current operation's search in the Home header.
export const HomeSearchTargetContext = createContext<HTMLElement | null>(null);
// eslint-disable-next-line react-refresh/only-export-components -- Embedded pages can share the Home's routine selectors.
export const HomeSectorCardsContext = createContext(false);
// eslint-disable-next-line react-refresh/only-export-components -- Dedicated sector pages place the contextual menu next to their filters.
export const HomeSectorMenuHostContext = createContext<((node: HTMLDivElement | null) => void) | null>(null);

export function OperationalHomeMenuSlot({ close, onTarget }: {
  close: () => void;
  onTarget: (target: HomeMenuTarget | null) => void;
}) {
  const closeRef = useRef(close);
  useLayoutEffect(() => { closeRef.current = close; }, [close]);
  const mount = useCallback((node: HTMLDivElement | null) => {
    onTarget(node ? { node, close: () => closeRef.current() } : null);
  }, [onTarget]);
  return <div ref={mount} className="empty:hidden" data-home-sector-menu />;
}

const choiceClassName = "min-h-11 min-w-0 whitespace-normal rounded-[8px] border border-white/35 bg-white/5 px-1 py-1 text-inherit hover:bg-white/10 hover:text-inherit aria-pressed:border-[#f7c6a8] aria-pressed:bg-[#f7c6a8] aria-pressed:text-[#33261e] dark:aria-pressed:text-[#33261e]";

export function OperationalHomeSectorTabs({ sectors, selected, disabled, onSelect, embedded }: OperationalSectorAccess & { embedded?: boolean }) {
  return (
    <nav aria-label="Setores do Início" className="shrink-0 bg-[#515735] px-2 pt-1 text-[#fff8e9] dark:bg-[#3d4634]">
      <div className={cn("mx-auto grid max-w-2xl gap-1 pb-2", sectors.length > 1 ? "grid-cols-3" : "grid-cols-1")}>
        {sectors.map(({ page, label }) => (
          <Button key={page} type="button" variant="ghost" aria-pressed={page === selected}
            aria-controls={embedded ? "operational-home-routine" : undefined} disabled={disabled || sectors.length === 1 && page === selected}
            className={cn(choiceClassName, "text-[length:calc(13px*var(--catalog-text-scale,1))] font-bold")}
            onClick={() => onSelect(page)}>
            {label}
          </Button>
        ))}
      </div>
    </nav>
  );
}

export function OperationalHomeRoutineGrid({ label, options }: {
  label: string;
  options: readonly {
    label: string;
    icon: LucideIcon;
    selected: boolean;
    onClick: () => void;
    count?: number | null;
    disabled?: boolean;
  }[];
}) {
  return (
    <nav aria-label={label} className="mx-auto grid w-full max-w-2xl grid-flow-col auto-cols-fr gap-1">
      {options.map(({ label, icon: Icon, selected, count, onClick, disabled }) => (
        <Button type="button" variant="ghost" key={label} aria-pressed={selected} disabled={disabled}
          className={cn(choiceClassName, "grid h-auto min-h-[58px] content-center justify-items-center gap-1 text-center text-[length:calc(11px*var(--catalog-text-scale,1))] font-bold")}
          onClick={onClick}>
          <span>{label}</span>
          {count != null ? <strong className="text-2xl leading-none tabular-nums">{count}</strong> : <Icon aria-hidden="true" className="size-4" />}
        </Button>
      ))}
    </nav>
  );
}
