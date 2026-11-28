import { CheckIcon } from "lucide-react";
import type { ReactNode } from "react";

export const catalogDockDividerClassName = "border-l border-white/45";
export const catalogDockDividerFillClassName = "bg-white/45";
export const catalogHeaderDividerClassName = "bg-[#f7c6a8]/45";
export const catalogPanelActionDividerClassName =
  "bg-[#77705f]/40 dark:bg-white/35";

export const catalogChoiceRowClassName =
  "min-h-11 rounded-[8px] px-0.5 py-1.5 text-left";

export const catalogConferenceCheckedClassName =
  "rounded-[8px] bg-[#fff1e9] dark:bg-[#3c2e26]";

export const catalogConferenceRecipeClassName =
  "mt-1 block min-w-0 space-y-1 text-left font-normal";

export const catalogConferencePreparerClassName =
  "h-auto min-h-11 max-w-full justify-start whitespace-normal bg-muted/20 text-left text-[length:var(--catalog-text-sm,15px)] font-normal text-muted-foreground shadow-none";

export const catalogSheetTitleClassName =
  "break-words text-[length:var(--catalog-sheet-title)] font-extrabold leading-[var(--catalog-sheet-title-leading)] text-[#17140f] dark:text-foreground";

export const catalogPanelTitleClassName =
  "break-words text-[length:var(--catalog-text-lg)] font-extrabold leading-tight";

export const catalogPageTitleClassName =
  "break-words text-[length:calc(22px*var(--catalog-text-scale,1))] font-extrabold leading-tight";

export const catalogPageDividerClassName =
  "mt-[12px] mb-[8px] bg-[#deded9] dark:bg-[#303733]";

export const catalogReadingTextClassName =
  "text-[length:var(--catalog-reading-text)] leading-[var(--catalog-reading-leading)]";

export const catalogMoneyTextClassName =
  "break-words tabular-nums text-[length:var(--catalog-money-text,16px)] leading-snug";
export const catalogTotalMoneyClassName =
  "break-words tabular-nums text-[length:var(--catalog-total-money,22px)] font-extrabold leading-snug";
export const catalogActionMoneyClassName =
  "whitespace-nowrap tabular-nums text-[length:var(--catalog-action-money,20px)] font-extrabold leading-snug";
export const catalogOrderMoneyClassName =
  "break-words tabular-nums text-[length:var(--catalog-order-money,18px)] font-extrabold leading-snug";

export const catalogSectionTitleClassName =
  "text-[length:var(--catalog-text-title)] font-extrabold leading-tight text-[#191815] dark:text-foreground";

export const catalogSectionHintClassName =
  "shrink-0 text-[length:var(--catalog-text-sm)] font-medium leading-none text-[#716c60] dark:text-muted-foreground";

export const catalogProductDescriptionToneClassName =
  "text-[color:var(--order-card-secondary,#4f534a)] dark:text-[color:var(--order-card-secondary,var(--muted-foreground))]";

export function CatalogChoiceMarker({
  active,
  disabled = false,
  emphasis = false,
}: {
  active: boolean;
  disabled?: boolean;
  emphasis?: boolean;
}) {
  return (
    <span
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border transition-colors ${
        disabled
          ? "border-[#ddd6ca] bg-[#f4f1eb] text-[#9b9488] dark:border-border dark:bg-background dark:text-muted-foreground"
          : active
            ? "border-[#f04a2a] bg-[#f04a2a] text-white"
            : emphasis
              ? "border-[1.5px] border-[#b74323] bg-white text-[#b74323] dark:border-[#ffab86] dark:bg-[var(--catalog-control-surface)] dark:text-[#ffab86]"
              : "border-[#d8d0c2] bg-white text-[#716c60] dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)] dark:text-muted-foreground"
      }`}
      aria-hidden="true"
    >
      {active && <CheckIcon className="h-3 w-3" />}
    </span>
  );
}

export function CatalogChoiceLabel({
  children,
  sizeCard = false,
  className = "",
}: {
  children: ReactNode;
  sizeCard?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`min-w-0 line-clamp-2 font-semibold leading-[var(--catalog-choice-leading)] text-[#191815] dark:text-foreground ${
        sizeCard
          ? "text-[length:var(--catalog-choice-size-label)] font-extrabold"
          : "text-[length:var(--catalog-choice-label)]"
      } ${className}`}
    >
      {children}
    </span>
  );
}

export function CatalogChoiceSupport({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`text-[length:var(--catalog-choice-support)] font-semibold leading-[var(--catalog-choice-leading)] ${catalogProductDescriptionToneClassName} ${className}`}
    >
      {children}
    </span>
  );
}

export function CatalogChoicePrice({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`shrink-0 whitespace-nowrap text-right text-[length:var(--catalog-choice-price)] font-extrabold leading-[var(--catalog-choice-leading)] text-[#191815] dark:text-foreground ${className}`}
    >
      {children}
    </span>
  );
}

export function CatalogChoiceQuantity({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span className={`shrink-0 ${className}`} data-catalog-choice-quantity>
      {children}
    </span>
  );
}
