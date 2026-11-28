import type { ReactNode, Ref } from "react";
import { HeaderSurfaceBackButton } from "./HeaderSurfaceBackButton";
import { catalogPanelTitleClassName } from "./CatalogChoicePrimitives";

export function CatalogPanelHeader({
  title,
  subtitle,
  titleId,
  titleRef,
  onBack,
  backLabel,
  actions,
  safeArea = true,
  backDisabled = false,
}: {
  title: string;
  subtitle?: ReactNode;
  titleId?: string;
  titleRef?: Ref<HTMLHeadingElement>;
  onBack: () => void;
  backLabel: string;
  actions?: ReactNode;
  safeArea?: boolean;
  backDisabled?: boolean;
}) {
  return (
    <header
      className={`grid shrink-0 grid-cols-[44px_minmax(0,1fr)_44px] items-center gap-3 border-b border-[#e6dfd5] px-3 pb-3 dark:border-border/50 ${safeArea ? "pt-[calc(env(safe-area-inset-top)+0.75rem)]" : "pt-3"}`}
    >
      <fieldset
        disabled={backDisabled}
        className="h-11 w-11 min-w-0 border-0 p-0 [&>span]:block disabled:opacity-50"
      >
        <HeaderSurfaceBackButton onBack={onBack} ariaLabel={backLabel} />
      </fieldset>
      <div className="min-w-0">
        <h2
          id={titleId}
          ref={titleRef}
          tabIndex={-1}
          className={`min-w-0 ${catalogPanelTitleClassName}`}
        >
          {title}
        </h2>
        {subtitle && (
          <p className="mt-1 text-[length:var(--catalog-text-sm,15px)] font-semibold tabular-nums">
            {subtitle}
          </p>
        )}
      </div>
      <div className="flex h-11 w-11 items-center justify-center">
        {actions}
      </div>
    </header>
  );
}
