import { useId, useState, type ReactNode } from "react";
import { contextualControlClassName } from "@/components/ui/buttonVariants";
import { ChevronDown } from "lucide-react";
import {
  catalogProductDescriptionToneClassName,
  catalogReadingTextClassName,
} from "./CatalogChoicePrimitives";
import { useOrderCardControls, useOrderProtocol } from "./OrderSummaryCard";
import {
  ChronologicalHistory,
  HistoryPortalHost,
  HistoryReadBoundary,
  isOrderHistoryTitle,
} from "../../operations/OperationalHistory";

/** Internal order sections mount private queries only after explicit expansion. */
export function InlineOrderSection({
  title,
  summary,
  children,
  defaultOpen = false,
  open: controlledOpen,
  onOpenChange,
  actions,
  headerDetails,
  chevronOnly = false,
  titleContent,
  expandable = true,
  compact = false,
  keepSummaryTogether = false,
  insideMenu = false,
}: {
  title: string;
  summary?: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  actions?: ReactNode;
  headerDetails?: ReactNode;
  chevronOnly?: boolean;
  titleContent?: ReactNode;
  expandable?: boolean;
  compact?: boolean;
  keepSummaryTogether?: boolean;
  insideMenu?: boolean;
}) {
  const [localOpen, setLocalOpen] = useState(defaultOpen);
  const requestedOpen = controlledOpen ?? localOpen;
  const contentId = useId();
  const protocol = useOrderProtocol();
  const cardControls = useOrderCardControls();
  const card = insideMenu ? null : cardControls;
  // Delivery destination is already visible below contact in the expanded header.
  if (title === "Entrega" && card?.deliveryAddressProvided) return null;
  if ((card?.cleanCounter || (card?.deliveryFocus && !card.deferDeliveryItems)) && title === "Pedido")
    return (
      <section
        aria-label="Itens do pedido"
        className={card.deliveryFocus ? "min-w-0 space-y-2" : "min-w-0 border-t border-border"}
      >
        {children}
      </section>
    );
  if (card?.accountOpen && title === "Pedido")
    return (
      <section
        aria-label="Itens da conta"
        className="mt-4 min-w-0 border-t border-border"
      >
        {children}
      </section>
    );
  const cleanOrder = Boolean(
    (card?.cleanReception || card?.cleanTable) && title === "Pedido",
  );
  const open = cleanOrder ? card?.detailsOpen === true : requestedOpen;
  const canExpand = expandable && !cleanOrder;
  const label =
    title === "Pedido" && protocol && !cleanOrder
      ? `${title} #${protocol}`
      : title;
  const accessibleLabel = `${label}${typeof summary === "string" ? `${title === "Pedido" && protocol ? " · " : " "}${summary}` : ""}`;
  const toggle = () => {
    const next = !open;
    if (next) card?.retainDetails();
    if (controlledOpen === undefined) setLocalOpen(next);
    onOpenChange?.(next);
  };
  const readingText = compact
    ? "text-[length:var(--catalog-text-sm,13px)]"
    : catalogReadingTextClassName;
  const caption = (
    <span
      className={`min-w-0 flex-1 break-words ${keepSummaryTogether ? "flex flex-wrap items-baseline gap-x-2" : ""}`}
    >
      <span className={`${title === "Pedido" ? "block " : ""}${compact ? "font-semibold" : "font-bold"}`}>
        {titleContent ?? label}
      </span>
      {summary &&
        !cleanOrder &&
        (title === "Pedido" ? (
          <span
            className={`block whitespace-nowrap ${catalogProductDescriptionToneClassName}`}
          >
            {summary}
          </span>
        ) : (
          <>
            {" "}
            <span
              className={`${keepSummaryTogether ? "min-w-0 max-w-full basis-auto" : "ml-2"} ${catalogProductDescriptionToneClassName}`}
            >
              {summary}
            </span>
          </>
        ))}
    </span>
  );
  const chevron = compact ? (
    <ChevronDown
      aria-hidden="true"
      className={`size-4 shrink-0 text-muted-foreground ${open ? "rotate-180" : ""}`}
    />
  ) : (
    <span
      className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${contextualControlClassName}`}
    >
      <ChevronDown
        aria-hidden="true"
        className={`size-5 ${open ? "rotate-180" : ""}`}
      />
    </span>
  );
  return (
    <section
      data-order-section-open={open || undefined}
      className={`min-w-0 ${compact ? "" : "mt-2"} ${open && !cleanOrder && !compact ? "rounded-xl border border-muted-foreground/40 bg-card px-2 text-card-foreground" : ""}`}
    >
      {actions || chevronOnly || !canExpand ? (
        <div
          className={`flex min-h-11 min-w-0 items-center gap-1 py-2 ${readingText}`}
        >
          {caption}
          {actions && (
            <div className="flex shrink-0 items-center">{actions}</div>
          )}
          {canExpand && (
            <button
              type="button"
              aria-label={accessibleLabel}
              aria-expanded={open}
              aria-controls={contentId}
              onClick={toggle}
              className="flex size-11 shrink-0 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
            >
              {chevron}
            </button>
          )}
        </div>
      ) : (
        <button
          type="button"
          aria-label={
            title === "Pedido" && typeof summary === "string"
              ? accessibleLabel
              : undefined
          }
          aria-expanded={open}
          aria-controls={contentId}
          onClick={toggle}
          className={`flex min-h-11 w-full min-w-0 items-center gap-2 py-2 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 ${readingText}`}
        >
          {caption}
          {chevron}
        </button>
      )}
      {headerDetails && <div className="pb-2">{headerDetails}</div>}
      {(expandable || cleanOrder) && (
        <div
          id={contentId}
          hidden={!open}
          className={`min-w-0 pb-3 ${cleanOrder ? "space-y-5" : "space-y-3"}`}
        >
          {open ? (
            <>
              {isOrderHistoryTitle(title) ? (
                <HistoryReadBoundary>
                  <ChronologicalHistory>
                    {children}
                    {card && title !== "Histórico financeiro" && (
                      <HistoryPortalHost onHost={card.setHistoryHost} />
                    )}
                  </ChronologicalHistory>
                </HistoryReadBoundary>
              ) : (
                children
              )}
            </>
          ) : null}
        </div>
      )}
    </section>
  );
}
