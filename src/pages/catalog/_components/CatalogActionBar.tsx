import { Fragment, type CSSProperties, type ReactNode } from "react";

export const catalogPrimaryActionClassName =
  "flex h-auto min-h-[var(--catalog-item-action-height,52px)] min-w-min flex-1 items-center justify-center whitespace-normal rounded-[14px] bg-[#f04a2a] px-1 max-[340px]:px-0 py-2 text-center text-[length:var(--catalog-text-title)] leading-snug font-extrabold text-white transition-colors hover:bg-[#e13f22] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/80 disabled:cursor-not-allowed disabled:bg-[#d9b6aa] disabled:text-white/80";

export const catalogPricedActionLabelClassName =
  "text-[length:calc(14px*var(--catalog-text-scale,1))] leading-[calc(18px*var(--catalog-text-scale,1))]";

export const catalogPricedActionContentClassName = `flex min-w-0 flex-col items-center justify-center gap-[calc(4px*var(--catalog-text-scale,1))] text-center ${catalogPricedActionLabelClassName}`;

export const catalogItemDockClassName =
  "shrink-0 border-t border-[#e5e6df] bg-[#fdfef8] px-[13px] max-[340px]:px-1.5 pt-[9px] pb-[calc(env(safe-area-inset-bottom)+10px)] text-foreground dark:border-white/10 dark:bg-[#171711]";

/** Full operational labels share the same line breaks as the approved print. */
export function CatalogActionLabel({ label }: { label: string }) {
  const lines =
    label === "Salvar alterações"
      ? ["Salvar", "alterações"]
      : label === "Solicitar alteração"
        ? ["Solicitar", "alteração"]
        : [label];
  return (
    <span
      data-catalog-action-label
      className={`flex max-w-full flex-col items-center text-center ${catalogPricedActionLabelClassName}`}
    >
      {lines.map((line, index) => (
        <Fragment key={line}>
          {index > 0 && " "}
          <span className="whitespace-nowrap">{line}</span>
        </Fragment>
      ))}
    </span>
  );
}

export function CatalogActionBar({
  quantity,
  helpControl,
  children,
}: {
  quantity?: ReactNode;
  helpControl?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      data-catalog-dock-action-group
      data-catalog-item-action-bar={quantity ? "" : undefined}
      className={`flex min-w-0 flex-wrap ${quantity ? "items-stretch gap-[11px] max-[340px]:gap-1" : "items-center gap-2 max-[340px]:gap-1.5"}`}
      style={
        quantity
          ? ({
              "--catalog-item-action-height":
                "calc(84px * var(--catalog-text-scale,1))",
              "--catalog-item-quantity-height":
                "var(--catalog-item-action-height)",
              "--catalog-item-quantity-min-width": "121px",
              "--catalog-item-quantity-surface": "#f1f2ec",
            } as CSSProperties)
          : undefined
      }
    >
      {quantity && (
        <div
          data-catalog-dock-quantity
          className="flex shrink-0 items-stretch [&>[data-catalog-unit-quantity]]:gap-0 [&>[data-catalog-unit-quantity]]:px-0"
        >
          {quantity}
        </div>
      )}
      {helpControl ? (
        <div
          data-catalog-integrated-action
          className="flex min-w-min flex-1 items-stretch overflow-hidden rounded-[14px] bg-[#f04a2a] [&>button]:rounded-none [&>div>button]:rounded-none"
        >
          {children}
          {helpControl}
        </div>
      ) : (
        children
      )}
    </div>
  );
}
