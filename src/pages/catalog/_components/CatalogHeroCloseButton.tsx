import type { ReactNode } from "react";
import { XIcon } from "lucide-react";

type CatalogHeroCloseButtonProps = {
  onClose: () => void;
  ariaLabel: string;
  helpControl?: ReactNode;
};

export function CatalogHeroCloseButton({
  onClose,
  ariaLabel,
  helpControl,
}: CatalogHeroCloseButtonProps) {
  return (
    <div className="absolute right-3 top-[calc(env(safe-area-inset-top)+0.75rem)] z-20 flex items-center gap-2">
      {helpControl && (
        <div className="rounded-full border border-white/30 bg-[#4f642e]/95 text-white shadow-md">
          {helpControl}
        </div>
      )}
      <button
        type="button"
        onClick={onClose}
        className="flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-[#4f642e]/95 text-white shadow-[0_5px_14px_rgba(35,46,20,0.28)] backdrop-blur-[1px] transition-[background-color,transform] hover:bg-[#425426] active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#4f642e] motion-reduce:transition-none"
        aria-label={ariaLabel}
      >
        <XIcon aria-hidden="true" className="h-5 w-5 stroke-[2.2]" />
      </button>
    </div>
  );
}
