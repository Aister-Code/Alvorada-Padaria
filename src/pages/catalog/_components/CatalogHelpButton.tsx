import { CircleHelpIcon } from "lucide-react";

export function CatalogHelpButton({
  onOpen,
}: {
  onOpen: (trigger: HTMLButtonElement) => void;
}) {
  return (
    <button
      type="button"
      aria-label="Ajuda"
      onClick={(event) => onOpen(event.currentTarget)}
      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-current transition-colors hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:bg-white/10"
    >
      <CircleHelpIcon className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}
