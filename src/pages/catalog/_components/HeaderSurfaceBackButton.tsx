import { ChevronLeftIcon } from "lucide-react";

export function HeaderSurfaceBackButton({
  onBack,
  ariaLabel,
  compactVisual = false,
}: {
  onBack: () => void;
  ariaLabel: string;
  compactVisual?: boolean;
}) {
  return (
    <span className="relative h-11 w-11 shrink-0">
      <button
        type="button"
        onClick={onBack}
        className="group absolute inset-0 flex h-11 w-11 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#596044]/35"
        aria-label={ariaLabel}
      >
        <span
          className={`flex items-center justify-center rounded-full border border-[#cbd3ba] bg-[#eef1e7] text-[#4f642e] shadow-[0_2px_6px_rgba(45,55,30,0.10)] transition-[background-color,border-color,color,transform] group-hover:border-[#b8c39f] group-hover:bg-[#e5eadb] group-active:scale-[0.96] dark:border-white/15 dark:bg-white/[0.08] dark:text-[#f1e8da] dark:shadow-none dark:group-hover:border-white/25 dark:group-hover:bg-white/[0.13] ${
            compactVisual ? "h-[34px] w-[34px]" : "h-11 w-11"
          }`}
          aria-hidden="true"
        >
          <ChevronLeftIcon
            className={
              compactVisual
                ? "h-[18px] w-[18px] stroke-[2.35]"
                : "h-5 w-5 stroke-[2.35]"
            }
          />
        </span>
      </button>
    </span>
  );
}
