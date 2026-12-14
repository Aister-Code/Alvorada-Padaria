import { ChevronLeftIcon, House } from "lucide-react";
import { useContext } from "react";
import { OperationalNavigationContext } from "@/auth/operationalNavigation";
import { contextualControlClassName } from "@/components/ui/buttonVariants";

export function HeaderSurfaceBackButton({
  onBack,
  ariaLabel,
  compactVisual = true,
  home = false,
  disabled = false,
}: {
  onBack: () => void;
  ariaLabel: string;
  compactVisual?: boolean;
  home?: boolean;
  disabled?: boolean;
}) {
  const navigation = useContext(OperationalNavigationContext);
  const Icon = home ? House : ChevronLeftIcon;
  return (
    <span className="relative h-11 w-11 shrink-0">
      <button
        type="button"
        disabled={disabled}
        data-operational-home={home || undefined}
        title={home ? "Pedidos · Delivery" : undefined}
        onClick={() => {
          onBack();
          if (home && navigation && navigation.page !== "dashboard")
            navigation.navigate("dashboard");
        }}
        className="group absolute inset-0 flex h-11 w-11 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#596044]/35"
        aria-label={ariaLabel}
      >
        <span
          className={`flex items-center justify-center rounded-full transition-[background-color,color,transform] group-active:scale-[0.96] ${contextualControlClassName} ${
            compactVisual ? "h-[34px] w-[34px]" : "h-11 w-11"
          }`}
          aria-hidden="true"
        >
          <Icon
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
