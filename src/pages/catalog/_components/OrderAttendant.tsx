import type { CSSProperties } from "react";
import type { OrderCardSummary } from "@/convex/operations/orderCardContracts";
import { orderAttendantColor } from "./orderAttendantColor";

export function OrderAttendant({
  attendant,
  catalogOrigin,
  compact,
  inline = false,
  className = "",
  label = "Atendente",
  showLabel = false,
}: {
  attendant?: OrderCardSummary["attendant"];
  catalogOrigin?: boolean;
  compact?: boolean;
  inline?: boolean;
  className?: string;
  label?: string;
  showLabel?: boolean;
}) {
  const name = attendant?.name.trim(),
    id = attendant?.id?.trim();
  if (!name && !catalogOrigin) return null;
  const color = orderAttendantColor(id);
  const inlineMetadata = inline && !showLabel;
  const layout = showLabel
    ? "block w-fit max-w-full min-w-0 break-words [overflow-wrap:anywhere]"
    : `flex min-w-0 items-baseline ${inlineMetadata ? "flex-1 gap-1 overflow-hidden whitespace-nowrap" : "gap-1.5"}`;
  const reading = inlineMetadata ? "text-inherit leading-tight"
    : `text-[length:calc(${compact ? "11px" : "13px"}*var(--catalog-text-scale,1))] leading-snug`;
  return (
    <span
      data-order-card-attendant
      data-order-card-attendant-inline={inlineMetadata || undefined}
      aria-label={
        name ? `${label}: ${id ? `${id} | ` : ""}${name}` : "Origem: Catálogo"
      }
      title={name ? `${id ? `${id} | ` : ""}${name}` : undefined}
      className={`${layout} ${reading} font-medium text-[color:var(--order-card-secondary)] ${className}`}
    >
      {name ? (
        <>
          {showLabel && `${label} · `}
          {id && (showLabel ? <span data-order-attendant-id className="tabular-nums">{id} | </span> : (
            <>
              <span data-order-attendant-id className="shrink-0 tabular-nums">
                {id}
              </span>
              <span
                aria-hidden="true"
                className="h-[0.9em] w-px shrink-0 self-center bg-[var(--order-card-divider)]"
              />
            </>
          ))}
          <span
            data-order-attendant-name
            className={`${!showLabel && (compact || inlineMetadata) ? "truncate" : "min-w-0 break-words"} font-semibold ${color ? "text-[color:var(--order-attendant-day)] dark:text-[color:var(--order-attendant-night)]" : ""}`}
            style={
              color
                ? ({
                    "--order-attendant-day": color.light,
                    "--order-attendant-night": color.dark,
                  } as CSSProperties)
                : undefined
            }
          >
            {name}
          </span>
        </>
      ) : (
        "Origem: Catálogo"
      )}
    </span>
  );
}
