import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { OperationalQueueGroup } from "./OperationalQueuePicker";

export function OperationalStageFooter({
  options,
  value,
  onChange,
}: {
  options: OperationalQueueGroup["options"];
  value: string;
  onChange: (value: string) => void;
}) {
  const position = options.findIndex((option) => option.value === value);
  if (position < 0 || options.length < 2) return null;
  const previous = options[position - 1],
    next = options[position + 1];
  const destination = (
    option: OperationalQueueGroup["options"][number],
    direction: "previous" | "next",
  ) => {
    const Icon = direction === "previous" ? ChevronLeft : ChevronRight;
    return (
      <Button
        type="button"
        variant="ghost"
        aria-label={`Ir para ${option.label}`}
        className={`h-auto min-h-14 min-w-0 gap-1.5 whitespace-normal rounded-[10px] px-1 py-2 text-[#44463d] hover:bg-[#f4f4ed] dark:text-[#e0dacd] dark:hover:bg-[#25291f] ${direction === "previous" ? "justify-start text-left" : "justify-end text-right"}`}
        onClick={() => onChange(option.value)}
      >
        {direction === "previous" && (
          <Icon aria-hidden="true" className="size-5 shrink-0" />
        )}
        <span className="min-w-0">
          <span className="block text-[length:var(--catalog-text-sm,13px)] font-medium">
            {direction === "previous" ? "Anterior" : "Próxima"}
          </span>
          <span className="block break-words text-[length:var(--catalog-text-sm,15px)] font-bold text-[#26281f] dark:text-[#f7f2ec]">
            {option.label}
            {typeof option.count === "number" && (
              <>
                {" "}
                · <span className="tabular-nums">{option.count}</span>
              </>
            )}
          </span>
        </span>
        {direction === "next" && (
          <Icon aria-hidden="true" className="size-5 shrink-0" />
        )}
      </Button>
    );
  };
  return (
    <footer
      data-operational-stage-footer
      className="shrink-0 border-t border-[#b9b6a7] bg-white px-3 pt-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))] dark:border-[#777465] dark:bg-card"
    >
      <nav
        aria-label="Navegar entre etapas"
        className="mx-auto grid w-full max-w-2xl grid-cols-2 gap-2"
      >
        {previous ? (
          destination(previous, "previous")
        ) : (
          <span aria-hidden="true" />
        )}
        {next ? destination(next, "next") : <span aria-hidden="true" />}
      </nav>
    </footer>
  );
}
