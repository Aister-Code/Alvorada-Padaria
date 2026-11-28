import { CircleAlert, CircleCheck } from "lucide-react";

/** Shared factual payment marker; warning states never inherit the paid color. */
export function OperationalFinancialBadge({
  text,
  warning = false,
  status,
  compact = false,
}: {
  text: string;
  warning?: boolean;
  status?: "paid" | "pending" | "partial" | "attention";
  compact?: boolean;
}) {
  const tone = warning || status === "attention" ? "warning" : status ?? "paid";
  const Icon = tone === "paid" ? CircleCheck : CircleAlert;
  const compactColors = {
    paid: "bg-[#e6f6ef] text-[#12604c] dark:bg-[#214536] dark:text-[#a8ead2]",
    pending: "bg-[#f3ead7] text-[#76511d] dark:bg-[#4b422e] dark:text-[#f7dda8]",
    partial: "bg-[#f3ead7] text-[#76511d] dark:bg-[#4b422e] dark:text-[#f7dda8]",
    warning: "bg-[#f9e5d6] text-[#8e3e1f] dark:bg-[#573a2c] dark:text-[#ffc8a9]",
  };
  return (
    <span
      data-counter-payment-status
      data-financial-tone={tone}
      className={compact
        ? `inline-flex min-w-0 max-w-full items-center rounded-md px-1.5 py-0.5 text-[length:calc(11px*var(--catalog-text-scale,1))] font-semibold leading-tight ${compactColors[tone]}`
        : `inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-lg border px-2 py-1 text-[length:var(--catalog-text-sm,15px)] font-bold leading-tight ${tone === "paid"
          ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
          : "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200"}`}
    >
      {!compact && <Icon className="size-4 shrink-0" aria-hidden="true" />}
      <span className="min-w-0 break-words">{text}</span>
    </span>
  );
}
