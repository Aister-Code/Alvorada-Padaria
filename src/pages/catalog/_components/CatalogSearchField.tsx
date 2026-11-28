import { useCallback, useRef, type Ref } from "react";
import { SearchIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { SearchFieldAction } from "./SearchFieldAction";

export function CatalogSearchField({
  value,
  onValueChange,
  inputRef,
  onActivate,
  highlighted = false,
  onClose,
  onClear,
  ariaLabel = "Buscar produto ou sabor",
  placeholder = "Buscar produto ou sabor...",
  fullWidth = false,
  disabled = false,
}: {
  value: string;
  onValueChange: (value: string) => void;
  inputRef?: Ref<HTMLInputElement>;
  onActivate?: () => void;
  highlighted?: boolean;
  onClose?: () => void;
  onClear?: () => void;
  ariaLabel?: string;
  placeholder?: string;
  fullWidth?: boolean;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const attachInput = useCallback(
    (node: HTMLInputElement | null) => {
      input.current = node;
      if (typeof inputRef === "function") {
        const cleanup = inputRef(node);
        if (cleanup)
          return () => {
            input.current = null;
            cleanup();
          };
      } else if (inputRef) inputRef.current = node;
    },
    [inputRef],
  );
  return (
    <div
      className={cn(
        "relative mx-auto mb-1.5 mt-1.5 flex h-11 w-full max-w-[352px] items-center px-1",
        fullWidth && "max-w-none",
      )}
    >
      <SearchIcon className="absolute left-4 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-[#8a9299]" />
      <Input
        ref={attachInput}
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        onPointerDown={onActivate}
        onClick={onActivate}
        disabled={disabled}
        className={`h-10 rounded-[14px] border bg-white pl-10 pr-11 text-[length:var(--catalog-text-title)] font-medium text-[#202020] shadow-none transition-[border-color,box-shadow] duration-300 placeholder:text-[#8e969d] focus-visible:border-[#b7c3b3] focus-visible:ring-1 focus-visible:ring-[#0fae79]/25 motion-reduce:transition-none dark:bg-card dark:text-foreground ${
          highlighted
            ? "border-[#f04a2a] ring-2 ring-[#f04a2a]/20 focus-visible:border-[#f04a2a] focus-visible:ring-[#f04a2a]/20 dark:border-[#f04a2a] dark:ring-[#f04a2a]/20 dark:focus-visible:border-[#f04a2a]"
            : "border-[#e1e2de] dark:border-border/50"
        }`}
      />
      <SearchFieldAction
        value={value}
        inputRef={input}
        onClear={onClear ?? (() => onValueChange(""))}
        onClose={onClose}
        disabled={disabled}
        className="right-1.5 h-10 w-10 rounded-full transition-colors hover:bg-[#e8e2d2]/55 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 dark:hover:bg-white/[0.06]"
      />
    </div>
  );
}
