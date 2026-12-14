import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export function HeaderSurfaceCloseButton({
  onClose,
  ariaLabel = "Fechar painel",
  disabled = false,
}: {
  onClose: () => void;
  ariaLabel?: string;
  disabled?: boolean;
}) {
  return (
    <span className="flex size-11 shrink-0 items-center justify-center">
      <Button
        type="button"
        variant="contextual"
        size="icon"
        onClick={onClose}
        disabled={disabled}
        className="size-11 rounded-full"
        aria-label={ariaLabel}
      >
        <XIcon className="size-5" aria-hidden="true" />
      </Button>
    </span>
  );
}
