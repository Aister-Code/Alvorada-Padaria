import {
  cloneElement,
  useState,
  type ButtonHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type MouseEvent,
} from "react";
import { Popover } from "radix-ui";
import { Ellipsis, EllipsisVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";
import { HeaderSurfaceCloseButton } from "@/pages/catalog/page";
import { catalogPanelTitleClassName } from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { OperationalDialog } from "./OperationalDialog";
import { OperationalReadingSurface } from "./OperationalReadingSurface";

/** One contextual menu for order and item tools, including the mobile dialog. */
export function OperationalActionsMenu({
  title,
  label = title,
  children,
  open: controlled,
  onOpenChange,
  trigger,
  closeOnAction = false,
  onCloseAutoFocus,
  orientation = "horizontal",
}: {
  title: string;
  label?: string;
  children: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: ReactElement<ButtonHTMLAttributes<HTMLButtonElement>>;
  closeOnAction?: boolean;
  onCloseAutoFocus?: (event: Event) => void;
  orientation?: "horizontal" | "vertical";
}) {
  const mobile = useIsMobile();
  const [local, setLocal] = useState(false);
  const open = controlled ?? local;
  const change = (next: boolean) => {
    setLocal(next);
    onOpenChange?.(next);
  };
  const opener = trigger ?? (
    <Button
      type="button"
      variant="contextual"
      size="icon"
      className="relative size-11 shrink-0 rounded-xl"
      aria-label={label}
      aria-expanded={open}
    >
      {orientation === "vertical" ? (
        <EllipsisVertical aria-hidden="true" className="size-5" />
      ) : (
        <Ellipsis aria-hidden="true" className="size-5" />
      )}
    </Button>
  );
  const content = (
    <div
      className="space-y-1"
      onClick={(event) => {
        if (
          closeOnAction &&
          event.target instanceof Element &&
          event.target.closest("button:not(:disabled)")
        )
          change(false);
      }}
    >
      {children}
    </div>
  );
  if (mobile)
    return (
      <>
        {cloneElement(opener, {
          "aria-expanded": open,
          onClick: (event: MouseEvent<HTMLButtonElement>) => {
            opener.props.onClick?.(event);
            if (!event.defaultPrevented) change(true);
          },
        })}
        <OperationalDialog
          open={open}
          title={title}
          onClose={() => change(false)}
          compact
        >
          {content}
        </OperationalDialog>
      </>
    );
  return (
    <Popover.Root open={open} onOpenChange={change}>
      <Popover.Trigger asChild>{opener}</Popover.Trigger>
      <Popover.Portal>
        <OperationalReadingSurface>
          <Popover.Content
            aria-label={title}
            align="end"
            sideOffset={8}
            onCloseAutoFocus={onCloseAutoFocus}
            className="z-[81] w-[min(22rem,calc(100vw-16px))] rounded-[16px] bg-white p-3 text-[#26281f] shadow-xl dark:bg-card dark:text-foreground"
          >
            <div className="flex items-center justify-between gap-3 pb-2">
              <p className={catalogPanelTitleClassName}>{title}</p>
              <HeaderSurfaceCloseButton onClose={() => change(false)} />
            </div>
            {content}
          </Popover.Content>
        </OperationalReadingSurface>
      </Popover.Portal>
    </Popover.Root>
  );
}
