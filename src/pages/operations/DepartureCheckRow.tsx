import { useId } from "react";
import { CatalogChoiceMarker } from "../catalog/_components/CatalogChoicePrimitives";

export function DepartureCheckRow({
  label,
  checked = false,
  status,
  compactStatus = false,
  onCheck,
}: {
  label: string;
  checked?: boolean;
  status?: string;
  compactStatus?: boolean;
  onCheck?: () => void;
}) {
  const actionable = Boolean(onCheck && !checked);
  const statusId = useId();
  return (
    <button
      type="button"
      role="checkbox"
      aria-label={label}
      aria-describedby={status ? statusId : undefined}
      aria-checked={checked}
      disabled={!actionable}
      onClick={onCheck}
      className={`flex min-h-11 w-full items-center gap-2 border-b border-border px-1.5 py-1.5 text-left leading-tight ${actionable && !compactStatus ? "rounded-md bg-[#eaf5f7] dark:bg-[#263e48]" : ""}`}
    >
      <CatalogChoiceMarker active={checked} disabled={!checked && !onCheck} />
      <span className={compactStatus ? "flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-2 gap-y-0.5" : "grid min-w-0 flex-1 gap-y-0.5"}>
        <strong className="text-[length:var(--catalog-text-sm,14px)]">
          {label}
        </strong>
        {status && (
          <span id={statusId} data-departure-compact-status={compactStatus || undefined} className={`text-[length:var(--catalog-text-sm,13px)] font-medium ${checked ? "text-emerald-800 dark:text-emerald-200" : actionable ? "text-foreground" : "text-amber-800 dark:text-amber-200"}`}>
            {status}
          </span>
        )}
      </span>
    </button>
  );
}
