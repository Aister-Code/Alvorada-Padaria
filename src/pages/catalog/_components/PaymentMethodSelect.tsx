import { Children, createContext, isValidElement, useContext, type ComponentProps } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { catalogContactFieldClassName } from "./CatalogContactFields";
import { orderCardIconStrokeWidth } from "./orderCardIconControl";

// The allocation editor uses this same control for every portion.
// eslint-disable-next-line react-refresh/only-export-components
export const CheckoutMethodAvailability = createContext<readonly string[] | undefined>(undefined);

/** The native field remains the whole touch target, including its chevron. */
export function PaymentMethodSelect({
  className,
  containerClassName,
  children,
  ...props
}: ComponentProps<"select"> & { containerClassName?: string }) {
  const available = useContext(CheckoutMethodAvailability);
  return (
    <span className={cn("relative block min-w-0", containerClassName)}>
      <select
        {...props}
        className={cn(
          catalogContactFieldClassName,
          className,
          "m-0 min-h-11 appearance-none pr-14 disabled:opacity-50",
        )}
      >
        {available ? Children.toArray(children).filter((child) =>
          !isValidElement<{ value?: string }>(child) || !child.props.value ||
          available.includes(child.props.value)) : children}
      </select>
      <span className="pointer-events-none absolute inset-y-0 right-1 flex w-11 items-center justify-center text-[#414829] dark:text-[var(--control-contextual-foreground)]">
        <ChevronDown
          aria-hidden="true"
          className="size-5"
          strokeWidth={orderCardIconStrokeWidth}
        />
      </span>
    </span>
  );
}
