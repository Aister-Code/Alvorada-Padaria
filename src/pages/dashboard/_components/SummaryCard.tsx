import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";
import { catalogProductDescriptionToneClassName } from "@/pages/catalog/_components/CatalogChoicePrimitives";
export default function SummaryCard({
  label,
  value,
  sub,
  icon: Icon,
  alert,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: LucideIcon;
  alert?: boolean;
}) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-[14px] border bg-white p-3 dark:bg-[#181816]",
        alert ? "border-[#f04a2a]/35" : "border-[#e6dfd5] dark:border-white/10",
      )}
    >
      <div className="flex min-h-12 items-start justify-between gap-2">
        <p className="min-w-0 break-words font-semibold">{label}</p>
        <Icon
          aria-hidden="true"
          className="h-4 w-4 shrink-0 text-[#515735] dark:text-[#d8d1c5]"
        />
      </div>
      <p className="mt-1 text-[length:var(--catalog-text-lg)] font-extrabold tabular-nums">
        {value}
      </p>
      {sub && <p className={catalogProductDescriptionToneClassName}>{sub}</p>}
    </div>
  );
}
