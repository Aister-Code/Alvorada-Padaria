import type { RefObject } from "react";
import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// These fields already provide their own accessible clear action.
export const searchFieldNativeClearClassName =
  "[&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:appearance-none";

export function SearchFieldAction({
  value,
  inputRef,
  onClear,
  onClose,
  closeOnClear = false,
  disabled = false,
  className,
}: {
  value: string;
  inputRef: RefObject<HTMLInputElement | null>;
  onClear: () => void;
  onClose?: () => void;
  closeOnClear?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  const hasText = value.length > 0 && !(closeOnClear && onClose);
  if (!hasText && !onClose) return null;
  const label = hasText ? "Limpar pesquisa" : "Fechar pesquisa";
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cn(
        "absolute right-1 top-1/2 h-11 w-11 -translate-y-1/2 hover:bg-black/5 dark:hover:bg-white/5",
        hasText
          ? "text-accent hover:text-accent dark:hover:text-accent"
          : "text-black hover:text-black dark:text-foreground dark:hover:text-foreground",
        className,
      )}
      onPointerDown={(event) => {
        if (hasText) event.preventDefault();
      }}
      onClick={() => {
        if (hasText) {
          onClear();
          inputRef.current?.focus({ preventScroll: true });
        } else onClose?.();
      }}
    >
      <XIcon aria-hidden="true" className="h-4 w-4" />
    </Button>
  );
}
