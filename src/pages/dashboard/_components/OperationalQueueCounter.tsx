import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export const operationalQueueCounterClassName =
  "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 px-2 font-bold tabular-nums";

/** Shared content for two separate, accessible queue and conversation targets. */
export function OperationalQueueCounter({
  icon: Icon,
  count,
  limited,
  className,
}: {
  icon: LucideIcon;
  count: number | undefined;
  limited?: boolean;
  className?: string;
}) {
  return (
    <span className={cn(operationalQueueCounterClassName, className)}>
      <Icon aria-hidden="true" className="size-[18px] shrink-0" />
      <span>{count === undefined ? "—" : `${count}${limited ? "+" : ""}`}</span>
    </span>
  );
}
