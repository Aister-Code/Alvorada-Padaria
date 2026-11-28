import { cn } from "@/lib/utils";
import { operationalQueueLabelClassName } from "./operationalQueuePresentation";
import {
  operationalStageTone,
  type OperationalStage,
} from "./operationalStageTone";

/** The current queue or selection, using its existing label and factual count. */
export function OperationalQueueBadge({
  label,
  count,
  stage,
  className,
  "aria-hidden": ariaHidden,
}: {
  label: string;
  count?: number | null;
  stage?: OperationalStage;
  className?: string;
  "aria-hidden"?: boolean;
}) {
  return (
    <span
      aria-hidden={ariaHidden}
      data-operational-queue-badge="true"
      data-operational-stage={stage}
      className={cn(
        "inline-block max-w-full min-w-0 rounded-lg px-2 py-1 whitespace-normal break-normal",
        operationalQueueLabelClassName,
        stage
          ? operationalStageTone(stage)
          : "bg-[#f7c6a8] text-[#27251f] dark:bg-[#9c452d] dark:text-[#fff1e8]",
        className,
      )}
    >
      {label}
      {count != null && (
        <>
          {" "}
          <span className="whitespace-nowrap font-normal tabular-nums">
            · {count}
          </span>
        </>
      )}
    </span>
  );
}
