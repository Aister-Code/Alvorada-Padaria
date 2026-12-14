import type { ComponentProps } from "react";
import { Pencil } from "lucide-react";
import { Button } from "./button";
import { cn } from "@/lib/utils";

/** Shared contextual editor trigger, matching the order-section pencil. */
export function EditIconButton({
  label,
  appearance = "contextual",
  className,
  title,
  ...props
}: Omit<
  ComponentProps<typeof Button>,
  "children" | "variant" | "size" | "asChild" | "aria-label"
> & { label: string; appearance?: "contextual" | "plain" }) {
  return (
    <Button
      {...props}
      type={props.type ?? "button"}
      variant={appearance === "plain" ? "ghost" : "contextual"}
      size="icon"
      className={cn("size-11 shrink-0 rounded-full", className)}
      aria-label={label}
      title={title ?? label}
    >
      <Pencil className="size-5" aria-hidden="true" />
    </Button>
  );
}
