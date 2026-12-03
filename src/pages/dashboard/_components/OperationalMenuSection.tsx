import { useState, type ReactNode, type ElementType } from "react";
import { Collapsible } from "radix-ui";
import { ChevronDown, LogOut, SunMoon, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { HeaderSurfaceCloseButton } from "@/pages/catalog/_components/HeaderSurfaceCloseButton";
import {
  catalogReadingTextClassName,
  catalogSectionTitleClassName,
} from "@/pages/catalog/_components/CatalogChoicePrimitives";

export const operationalMenuSurfaceClassName =
  "w-[min(27rem,calc(100vw-16px))] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto overscroll-contain rounded-[18px] border border-[#ded9cf] bg-[#fffdfa] text-[#27251f] shadow-[0_18px_40px_rgba(25,25,20,0.22)] outline-none dark:border-white/12 dark:bg-[#171712] dark:text-[#f4eee4]";

export const operationalMenuRowClassName = cn(
  "h-auto min-h-11 w-full justify-start gap-2 whitespace-normal rounded-[10px] px-3 py-2 text-left font-medium",
  catalogReadingTextClassName,
);

export function OperationalMenuHeader({
  title,
  context,
  onClose,
}: {
  title: string;
  context?: string;
  onClose: () => void;
}) {
  return (
    <div className="sticky top-0 z-10 flex items-start justify-between gap-2 border-b border-[#e6e0d5] bg-[#fffdfa] px-4 py-3 dark:border-white/10 dark:bg-[#171712]">
      <div className="min-w-0">
        <h2 className={`break-words ${catalogSectionTitleClassName}`}>{title}</h2>
        {context && (
          <p className="mt-0.5 text-[length:var(--catalog-text-sm,13px)] text-muted-foreground">
            {context}
          </p>
        )}
      </div>
      <HeaderSurfaceCloseButton onClose={onClose} />
    </div>
  );
}

/** One hierarchy for guides, expandable queues and menu preferences. */
export function OperationalMenuChevron({ expanded }: { expanded: boolean }) {
  return (
    <ChevronDown
      aria-hidden="true"
      data-operational-menu-chevron
      className={cn(
        "size-5 shrink-0 stroke-[2.35] transition-transform",
        expanded && "rotate-180",
      )}
    />
  );
}

export function OperationalMenuSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      data-operational-menu-section
      className="min-w-0 border-t border-border/60 px-1 py-2 first:border-t-0"
    >
      <h2
        className="px-3 pb-1 pt-1.5 text-[length:var(--catalog-text-sm,13px)] font-bold uppercase leading-snug tracking-wide text-[#515735] dark:text-[#d5e6c7]"
      >
        {title}
      </h2>
      <div className="min-w-0 space-y-1 [&_svg.lucide-chevron-down]:size-5! [&_svg.lucide-chevron-down]:stroke-[2.35]!">
        {children}
      </div>
    </section>
  );
}

export function OperationalMenuPreferences({ appearance, children }: {
  appearance?: ReactNode;
  children: ReactNode;
}) {
  return <OperationalMenuSection title="Preferências">
    {appearance && <OperationalMenuGroup title="Aparência e zoom" icon={SunMoon}>{appearance}</OperationalMenuGroup>}
    {children}
  </OperationalMenuSection>;
}

export function OperationalMenuAccount({ onLogout }: { onLogout: () => void }) {
  return <OperationalMenuSection title="Conta">
    <Button type="button" variant="ghost" className={operationalMenuRowClassName} onClick={onLogout}>
      <LogOut aria-hidden="true" className="size-5 shrink-0" />
      <span>Sair</span>
    </Button>
  </OperationalMenuSection>;
}

export function OperationalMenuGroup({
  title,
  children,
  icon: Icon,
  summary,
  guide = false,
  open,
  onOpenChange,
  defaultOpen = false,
}: {
  title: string;
  children: ReactNode;
  icon?: LucideIcon;
  summary?: ReactNode;
  guide?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  defaultOpen?: boolean;
}) {
  const [localOpen, setLocalOpen] = useState(defaultOpen);
  const expanded = open ?? localOpen;
  const Heading: ElementType = guide ? "h2" : "h3";
  return (
    <Collapsible.Root
      open={expanded}
      onOpenChange={(next) => {
        if (open === undefined) setLocalOpen(next);
        onOpenChange?.(next);
      }}
      asChild
    >
      <section
        aria-label={title}
        className={cn(
          "min-w-0",
          guide && "border-t border-border/60 px-1 py-2",
        )}
      >
        <Heading className="m-0">
          <Collapsible.Trigger asChild>
            <Button
              type="button"
              variant="ghost"
              aria-label={title}
              aria-description={
                typeof summary === "string" || typeof summary === "number"
                  ? String(summary)
                  : undefined
              }
              className={cn(
                operationalMenuRowClassName,
                "font-semibold",
                guide && catalogSectionTitleClassName,
                guide && "px-2 font-bold text-[#515735] dark:text-[#d5e6c7]",
              )}
            >
              {Icon && (
                <Icon
                  aria-hidden="true"
                  className="size-5 shrink-0 stroke-[1.8]"
                />
              )}
              <span className="min-w-0 flex-1 break-words">{title}</span>
              {summary && (
                <span className="shrink-0 font-semibold tabular-nums">
                  {summary}
                </span>
              )}
              <OperationalMenuChevron expanded={expanded} />
            </Button>
          </Collapsible.Trigger>
        </Heading>
        <Collapsible.Content className="min-w-0 space-y-1 px-2 pb-2">
          {children}
        </Collapsible.Content>
      </section>
    </Collapsible.Root>
  );
}
