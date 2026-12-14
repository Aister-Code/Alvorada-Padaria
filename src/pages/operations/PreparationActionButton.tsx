import type { ComponentProps } from "react";
import { CircleCheck, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PreparationActionButton({
  phase,
  className,
  children,
  ...props
}: ComponentProps<typeof Button> & { phase: "start" | "complete" }) {
  const Icon = phase === "start" ? Play : CircleCheck;
  return (
    <Button
      {...props}
      data-preparation-phase={phase}
      className={cn(
        "h-auto min-h-11 min-w-0 max-w-full gap-1.5 whitespace-normal rounded-[9px] px-2.5 py-2 font-bold leading-tight has-[>svg]:px-2.5",
        phase === "start"
          ? "bg-[#f24724] text-white hover:bg-[#d93f22] dark:bg-[#ff754f] dark:text-[#20150c] dark:hover:bg-[#ff8968]"
          : "bg-[#237345] text-white hover:bg-[#1c6139] dark:bg-[#67d594] dark:text-[#12291a] dark:hover:bg-[#79dfa3]",
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-5 shrink-0" />
      <span className="min-w-0">{children}</span>
    </Button>
  );
}
