import type { ComponentProps, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const tones = {
  conference:
    "!bg-[#515f37] !text-white dark:!bg-[#b7c99c] dark:!text-[#203015]",
  receive: "!bg-[#c93c1f] !text-white dark:!bg-[#ff7955] dark:!text-[#24170e]",
  depart: "!bg-[#28618d] !text-white dark:!bg-[#94bdeb] dark:!text-[#172b3d]",
  deliver: "!bg-[#176967] !text-white dark:!bg-[#79cdc2] dark:!text-[#153b37]",
  payment: "!bg-[#946112] !text-white dark:!bg-[#efc36e] dark:!text-[#382509]",
  return: "!bg-[#74528c] !text-white dark:!bg-[#c3a5dd] dark:!text-[#30203e]",
  completed:
    "!bg-[#247044] !text-white dark:!bg-[#67d594] dark:!text-[#143421]",
} as const;

/** One canonical delivery action for summaries, details and financial dialogs. */
export function DeliveryActionButton({
  tone,
  icon,
  className,
  children,
  ...props
}: ComponentProps<typeof Button> & {
  tone: keyof typeof tones;
  icon?: ReactNode;
}) {
  return (
    <Button
      type="button"
      {...props}
      className={cn(
        "h-auto min-h-[52px] w-full min-w-0 gap-2 whitespace-normal rounded-[10px] px-2 py-2 text-center text-[length:var(--catalog-text-sm,15px)] leading-tight font-bold shadow-none hover:brightness-95 disabled:opacity-100 [&_svg]:size-5 [&_svg]:shrink-0",
        tones[tone],
        className,
      )}
    >
      {icon}
      <span className="min-w-0">{children}</span>
    </Button>
  );
}
