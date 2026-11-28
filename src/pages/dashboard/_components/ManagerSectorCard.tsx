import { useId, type ReactNode } from "react";
import { ChevronDown, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { contextualControlClassName } from "@/components/ui/buttonVariants";
import { cn } from "@/lib/utils";
import { catalogPanelTitleClassName } from "@/pages/catalog/_components/CatalogChoicePrimitives";

const tones = {
  preorders: "text-[#986026] dark:text-[#edc38a]",
  delivery: "text-[#b63922] dark:text-[#ffa38b]",
  counter: "text-[#536235] dark:text-[#c4d49a]",
  tables: "text-[#226983] dark:text-[#91cde5]",
  attention: "text-[#72518c] dark:text-[#d0b2ef]",
};

/** Shared sector boundary and independent conversation/expansion controls. */
export function ManagerSectorCard({
  title,
  icon: Icon,
  tone,
  count,
  limited = false,
  expanded,
  onToggle,
  view,
  children,
  conversation,
  conversationPending = false,
}: {
  title: string;
  icon: LucideIcon;
  tone: keyof typeof tones;
  count?: number | null;
  limited?: boolean;
  expanded: boolean;
  onToggle: () => void;
  view: "grid" | "list";
  children: ReactNode;
  conversation?: ReactNode;
  conversationPending?: boolean;
}) {
  const id = useId();
  const compact = view === "grid" && !expanded;
  const headingColumns = compact
    ? conversation
      ? "grid-cols-[minmax(0,1fr)_44px_44px]"
      : "grid-cols-[minmax(0,1fr)_44px]"
    : conversation
      ? "grid-cols-[24px_minmax(0,1fr)_auto_44px_44px]"
      : "grid-cols-[24px_minmax(0,1fr)_auto_44px]";
  const total = count !== null && (
    <span
      data-manager-sector-total
      className={cn(
        "shrink-0 justify-self-end px-1 font-bold tabular-nums text-foreground",
        compact ? "ml-auto" : "col-start-3 row-start-1",
      )}
    >
      {count === undefined ? "—" : `${count}${limited ? "+" : ""}`}
    </span>
  );
  return (
    <section
      aria-label={title}
      data-manager-sector={tone}
      data-manager-sector-expanded={expanded || undefined}
      data-manager-sector-view={view}
      className={cn(
        "relative min-w-0 border-[#d9d1c4] text-foreground dark:border-[var(--catalog-control-border)]",
        view === "grid"
          ? "rounded-2xl border-[1.5px] px-2 py-2"
          : "py-1 before:pointer-events-none before:absolute before:top-0 before:right-0 before:left-8 before:border-t-[1.5px] before:border-inherit before:content-[''] first:before:hidden",
        expanded && "col-span-full",
      )}
    >
      <div
        className={cn(
          "relative grid min-w-0 items-center gap-x-1",
          headingColumns,
          !compact && "px-1",
        )}
      >
        <Button
          type="button"
          variant="ghost"
          aria-label={`${expanded ? "Recolher" : "Expandir"} ${title}`}
          aria-expanded={expanded}
          aria-controls={id}
          onClick={onToggle}
          className={cn(
            "col-span-full row-start-1 grid h-auto w-full min-w-0 items-center justify-start gap-x-1 whitespace-normal px-0 text-left hover:bg-transparent hover:text-inherit has-[>svg]:px-0",
            view === "list" ? "min-h-14 py-1.5" : "min-h-16 py-2",
            catalogPanelTitleClassName,
            headingColumns,
            compact && "gap-y-1",
          )}
        >
          <Icon
            aria-hidden="true"
            className={cn(
              "col-start-1 row-start-1 size-6 shrink-0 stroke-[1.8]",
              tones[tone],
            )}
          />
          <span
            className={cn(
              "min-w-0 break-words font-extrabold",
              tones[tone],
              compact
                ? "col-span-full col-start-1 row-start-2 flex flex-wrap items-start justify-between gap-1"
                : "col-start-2 row-start-1",
            )}
          >
            <span
              className={cn(
                "min-w-0 break-words",
                compact && "max-w-full shrink-0",
              )}
            >
              {title}
            </span>
            {compact && total}
          </span>
          {!compact && total}
          <span
            className={cn(
              "col-start-[-2] row-start-1 flex size-11 shrink-0 items-center justify-center justify-self-end rounded-xl",
              contextualControlClassName,
            )}
          >
            <ChevronDown
              aria-hidden="true"
              className={cn(
                "size-5 transition-transform motion-reduce:transition-none",
                expanded && "rotate-180",
              )}
            />
          </span>
        </Button>
        {conversation && (
          <div
            className={cn(
              "z-10 col-start-[-3] row-start-1",
              compact ? "self-start pt-2" : "self-center",
            )}
          >
            {conversation}
          </div>
        )}
      </div>
      {conversationPending && (
        <span
          role="status"
          aria-label={`Conversa em aberto em ${title}`}
          className="sr-only"
        />
      )}
      <div id={id} hidden={!expanded} className="min-w-0 pb-2">
        {expanded ? children : null}
      </div>
    </section>
  );
}
