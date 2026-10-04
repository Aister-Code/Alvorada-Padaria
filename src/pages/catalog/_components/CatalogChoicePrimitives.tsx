import { CheckIcon } from "lucide-react";
import type { ReactNode } from "react";

export const catalogDockDividerClassName = "border-l border-white/45";
export const catalogDockDividerFillClassName = "bg-white/45";
export const catalogHeaderDividerClassName = "bg-[#f7c6a8]/45";
export const catalogPanelActionDividerClassName =
  "bg-[#77705f]/40 dark:bg-white/35";

export const catalogChoiceRowClassName =
  "min-h-11 rounded-[8px] px-0.5 py-1.5 text-left";

export const catalogSheetTitleClassName =
  "break-words text-[length:var(--catalog-sheet-title)] font-extrabold leading-[var(--catalog-sheet-title-leading)] text-[#17140f] dark:text-[#f7f2ec]";

export const catalogPanelTitleClassName =
  "break-words text-[length:var(--catalog-text-lg)] font-extrabold leading-tight";

export const catalogReadingTextClassName =
  "text-[length:var(--catalog-reading-text)] leading-[var(--catalog-reading-leading)]";

export const catalogSectionTitleClassName =
  "text-[length:var(--catalog-text-title)] font-extrabold leading-tight text-[#191815] dark:text-[#f7f2ec]";

export const catalogSectionHintClassName =
  "shrink-0 text-[length:var(--catalog-text-sm)] font-medium leading-none text-[#716c60] dark:text-[#c9c1b4]";

export const catalogProductDescriptionToneClassName =
  "text-[#4f534a] dark:text-[#d8d1c5]";

export function CatalogChoiceMarker({
  active,
  disabled = false,
}: {
  active: boolean;
  disabled?: boolean;
}) {
  return (
    <span
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border transition-colors ${
        disabled
          ? "border-[#ddd6ca] bg-[#f4f1eb] text-[#9b9488] dark:border-[#3a342c] dark:bg-[#141410] dark:text-[#7f786c]"
          : active
            ? "border-[#f04a2a] bg-[#f04a2a] text-white"
            : "border-[#d8d0c2] bg-white text-[#716c60] dark:border-[#5a5548] dark:bg-[#171713] dark:text-[#c9c1b4]"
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
      className={`min-w-0 line-clamp-2 font-semibold leading-[var(--catalog-choice-leading)] text-[#191815] dark:text-[#f7f2ec] ${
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
      className={`shrink-0 whitespace-nowrap text-right text-[length:var(--catalog-choice-price)] font-extrabold leading-[var(--catalog-choice-leading)] text-[#191815] dark:text-[#f4eadb] ${className}`}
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
