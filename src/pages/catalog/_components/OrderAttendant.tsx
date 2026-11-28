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
}: {
  attendant?: OrderCardSummary["attendant"];
  catalogOrigin?: boolean;
  compact?: boolean;
  inline?: boolean;
  className?: string;
  label?: string;
}) {
  const name = attendant?.name.trim(),
    id = attendant?.id?.trim();
  if (!name && !catalogOrigin) return null;
  const color = orderAttendantColor(id);
  return (
    <span
      data-order-card-attendant
      data-order-card-attendant-inline={inline || undefined}
      aria-label={
        name ? `${label}: ${id ? `${id} | ` : ""}${name}` : "Origem: Catálogo"
      }
      title={name ? `${id ? `${id} | ` : ""}${name}` : undefined}
      className={`flex min-w-0 items-baseline ${inline ? "gap-1" : "gap-1.5"} ${inline ? "flex-1 overflow-hidden whitespace-nowrap text-inherit leading-tight" : `text-[length:calc(${compact ? "11px" : "13px"}*var(--catalog-text-scale,1))] leading-snug`} font-medium text-[color:var(--order-card-secondary)] ${className}`}
    >
      {name ? (
        <>
          {id && (
            <>
              <span data-order-attendant-id className="shrink-0 tabular-nums">
                {id}
              </span>
              <span
                aria-hidden="true"
                className="h-[0.9em] w-px shrink-0 self-center bg-[var(--order-card-divider)]"
              />
            </>
          )}
          <span
            data-order-attendant-name
            className={`${compact || inline ? "truncate" : "min-w-0 break-words"} font-semibold ${color ? "text-[color:var(--order-attendant-day)] dark:text-[color:var(--order-attendant-night)]" : ""}`}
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
