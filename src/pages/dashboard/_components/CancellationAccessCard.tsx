import { ChevronRight } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { catalogReadingTextClassName } from "@/pages/catalog/_components/CatalogChoicePrimitives";

/** A shared entry point; authorization and the factual count belong to its reader. */
export function CancellationAccessCard({
  pendingCount,
  onOpen,
  mine = false,
  label,
  ariaLabel,
}: {
  pendingCount?: number | null;
  onOpen: () => void;
  mine?: boolean;
  label?: string;
  ariaLabel?: string;
}) {
  const descriptionId = useId();
  return (
    <div className="min-w-0">
      <Button
        type="button"
        variant="ghost"
        aria-label={
          ariaLabel ??
          (mine
            ? "Abrir minhas solicitações de cancelamento"
            : "Abrir cancelamentos")
        }
        aria-describedby={descriptionId}
        className={`flex h-auto min-h-[62px] w-full min-w-0 justify-between gap-2 px-3 py-2 text-left font-semibold ${catalogReadingTextClassName}`}
        onClick={onOpen}
      >
        <span className="min-w-0">
          {label ?? (mine ? "Minhas solicitações" : "Cancelamentos")}
          <span id={descriptionId} className="sr-only">
            {pendingCount == null
              ? "Contagem carregando."
              : label
                ? `${pendingCount} devoluções aguardando conferência.`
                : mine
                  ? `${pendingCount} solicitações aguardando sua atenção.`
                  : `${pendingCount} ${pendingCount === 1 ? "solicitação pendente" : "solicitações pendentes"}.`}
          </span>
        </span>
        <span className="ml-auto px-2 font-bold tabular-nums">
          {pendingCount ?? "—"}
        </span>
        <ChevronRight
          aria-hidden="true"
          className="h-5 w-5 shrink-0 text-[#596442] dark:text-[#c5cbc9]"
        />
      </Button>
    </div>
  );
}
