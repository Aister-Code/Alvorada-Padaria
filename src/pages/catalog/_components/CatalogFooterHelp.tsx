import { HelpCircleIcon } from "lucide-react";

/** The approved dock/dockIcon control, shared by public and operational sheets. */
export function CatalogFooterHelp({
  placement = "dockIcon",
  onOpen,
}: {
  placement?: "dock" | "dockIcon";
  onOpen: (trigger: HTMLButtonElement) => void;
}) {
  const compact = placement === "dockIcon";
  return (
    <button
      type="button"
      data-catalog-help-trigger={placement}
      onClick={(event) => onOpen(event.currentTarget)}
      className={
        compact
          ? "relative z-10 flex min-h-11 w-[calc(78px*var(--catalog-text-scale,1)_-_1px)] max-[340px]:max-w-[77px] shrink-0 self-stretch flex-row items-center justify-center gap-[calc(4px*var(--catalog-text-scale,1))] px-1 text-white transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/60"
          : "relative z-10 flex min-h-11 w-[92px] shrink-0 self-stretch items-center justify-center gap-1 px-2 text-white transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/60"
      }
      aria-label="Abrir ajuda"
    >
      <HelpCircleIcon
        aria-hidden="true"
        className="h-[calc(16px*var(--catalog-text-scale,1))] w-[calc(16px*var(--catalog-text-scale,1))] shrink-0 stroke-[2]"
      />
      <span className="text-[length:calc(14px*var(--catalog-text-scale,1))] font-bold leading-[calc(20px*var(--catalog-text-scale,1))]">
        Ajuda
      </span>
    </button>
  );
}
