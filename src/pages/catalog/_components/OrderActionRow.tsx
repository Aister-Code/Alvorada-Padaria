import type { ReactNode, Ref } from "react";

/** Shared operational actions: secondary and primary keep equal proportions. */
export function OrderActionRow({
  expanded = true,
  secondary,
  correction,
  primary,
  secondaryHost,
  nativePrimaryHost,
  releaseSupportHost,
}: {
  expanded?: boolean;
  secondary?: ReactNode;
  correction?: ReactNode;
  primary: ReactNode;
  secondaryHost?: Ref<HTMLDivElement>;
  nativePrimaryHost?: Ref<HTMLDivElement>;
  releaseSupportHost?: Ref<HTMLDivElement>;
}) {
  return (
    <>
    <div
      data-order-card-action-row
      data-ready-delivery-actions={expanded && Boolean(releaseSupportHost) || undefined}
      className={
        expanded
          ? "mx-0 grid min-w-0 w-full flex-1 basis-full grid-cols-1 items-stretch gap-2 px-0 [&:not(:has(button))]:hidden [&:has([data-order-card-add-items]>button):has([data-order-card-primary-action]_button)]:grid-cols-2 [&_button]:h-auto [&_button]:min-h-11 [&_button]:min-w-0 [&_button]:w-full [&_button]:whitespace-normal [&_button]:gap-1 [&_button]:px-2 [&_button]:py-2.5 [&_button]:leading-snug [&_button]:text-[length:var(--catalog-choice-label,14px)] [&_button_svg]:size-4 [&_button_svg]:shrink-0 max-[359px]:[&_button]:gap-0.5 max-[359px]:[&_button_svg]:size-3.5"
          : "min-w-0 flex-1 [&_button]:w-full"
      }
    >
      <div
        ref={secondaryHost}
        data-order-card-add-items
        hidden={!expanded}
        className="grid min-w-0 [&:not(:has(button))]:hidden"
      >
        {secondary}
      </div>
      {expanded && correction && <div data-order-card-inline-correction className="grid min-w-0">{correction}</div>}
      <div
        data-order-card-primary-action
        className="grid min-w-0 [&:not(:has(button))]:hidden [&:has([data-order-card-native-primary]_button)>[data-order-card-default-primary]]:hidden"
      >
        <div
          ref={nativePrimaryHost}
          data-order-card-native-primary
          className="grid min-w-0 [&:not(:has(button))]:hidden"
        />
        <div
          data-order-card-default-primary
          className="grid min-w-0 [&:not(:has(button))]:hidden"
        >
          {primary}
        </div>
      </div>
    </div>
    {releaseSupportHost && <div ref={releaseSupportHost} data-ready-delivery-release-support hidden={!expanded} className="grid w-full min-w-0 basis-full gap-1.5 empty:hidden" />}
    </>
  );
}
