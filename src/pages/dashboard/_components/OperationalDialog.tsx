import { Button } from "@/components/ui/button";
import { Dialog } from "radix-ui";
import {
  ChronologicalHistory,
  isOrderHistoryTitle,
} from "../../operations/OperationalHistory";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { HeaderSurfaceCloseButton } from "@/pages/catalog/page";
import {
  catalogPanelTitleClassName,
  catalogReadingTextClassName,
} from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { HeaderSurfaceBackButton } from "@/pages/catalog/_components/HeaderSurfaceBackButton";
import { OperationalReadingSurface } from "./OperationalReadingSurface";
import type { InterfaceScale } from "./InterfaceScalePopover";
import { useOperationalDialogScroll } from "./useOperationalDialogScroll";
import {
  OperationalNoticeSlot,
  OperationalPortalScope,
  useOperationalPortalContainer,
  useOperationalPersistentNotice,
} from "./OperationalViewport";

const panelClassName =
  "flex max-h-[calc(100dvh-1.3rem-env(safe-area-inset-bottom))] w-[min(32rem,calc(100vw-15.6px))] flex-col overflow-hidden rounded-[16px] border border-[#ded9cf] bg-[#fffdfa] text-[#27251f] shadow-[0_18px_40px_rgba(25,25,20,0.22)] outline-none dark:border-white/12 dark:bg-card dark:text-foreground";

export type OperationalDialogNavigation = {
  backLabel: string;
  identifier?: string;
  subtitle?: string;
  actions?: ReactNode;
};

/** Operational navigation keeps modal focus and the persistent notice while replacing a full page. */
export function OperationalPageOverlay({
  children,
  title,
  onClose,
}: {
  children: ReactNode;
  title: string;
  onClose: () => void;
}) {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <OperationalReadingSurface>
          <Dialog.Content
            aria-describedby={undefined}
            ref={setContainer}
            className="fixed inset-0 z-[100] flex min-h-0 flex-col bg-background text-foreground outline-none"
          >
            <Dialog.Title className="sr-only">{title}</Dialog.Title>
            <OperationalPortalScope value={container}>
              <OperationalNoticeSlot />
              <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
            </OperationalPortalScope>
          </Dialog.Content>
        </OperationalReadingSurface>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export type InlineCorrectionReview = {
  subtitle: ReactNode;
  onClose: () => void;
  onComplete: () => void;
};

export function OperationalDialog({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
  scale,
  compact = false,
  busy = false,
  navigation,
  abovePage = false,
  headerActions,
  followFormProgress = false,
  placement = "top",
  inline = false,
  inlineReview = false,
}: {
  open: boolean;
  title: string;
  subtitle?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  scale?: InterfaceScale;
  compact?: boolean;
  busy?: boolean;
  navigation?: OperationalDialogNavigation;
  abovePage?: boolean;
  headerActions?: ReactNode;
  followFormProgress?: boolean;
  placement?: "top" | "bottom";
  inline?: boolean;
  inlineReview?: boolean;
}) {
  const parentContainer = useOperationalPortalContainer();
  const [localContainer, setLocalContainer] = useState<HTMLElement | null>(
    null,
  );
  const progressScroll = useOperationalDialogScroll(
    open && followFormProgress,
    localContainer,
  );
  const { notice, height: noticeHeight } = useOperationalPersistentNotice();
  const hasNotice = Boolean(notice);
  const previousFocus = useRef<HTMLElement | null>(null);
  const [viewport, setViewport] = useState<{
    top: number;
    height: number;
  } | null>(null);
  useEffect(() => {
    if (!open) return;
    previousFocus.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const visual = window.visualViewport;
    if (!visual) return;
    const refresh = () =>
      setViewport({ top: visual.offsetTop, height: visual.height });
    refresh();
    visual.addEventListener("resize", refresh);
    visual.addEventListener("scroll", refresh);
    return () => {
      visual.removeEventListener("resize", refresh);
      visual.removeEventListener("scroll", refresh);
    };
  }, [open]);
  if (inline)
    return open ? (
      <section
        aria-label={title}
        className={
          inlineReview
            ? "min-w-0 space-y-2"
            : "space-y-3 rounded-lg bg-secondary/50 p-3"
        }
        ref={setLocalContainer}
      >
        {inlineReview ? (
          <header className="flex min-w-0 items-start justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <h4 className="break-words text-[length:var(--catalog-text-title)] font-bold leading-tight">
                {title}
              </h4>
              {subtitle && (
                <div className="break-words text-[length:var(--catalog-text-sm)] text-muted-foreground">
                  {subtitle}
                </div>
              )}
            </div>
            {headerActions}
          </header>
        ) : (
          <h4 className="font-semibold text-sm">{title}</h4>
        )}
        <div className={inlineReview ? "min-w-0 space-y-2" : "space-y-3"}>
          {children}
        </div>
        {(footer || inlineReview) && (
          <footer
            className={`flex flex-wrap items-center justify-end gap-2 [&>button]:w-auto ${inlineReview ? "" : "[&>button]:flex-1"}`}
          >
            <Button
              type="button"
              variant="ghost"
              className={`min-h-11 px-2 text-sm ${inlineReview ? "text-muted-foreground" : "text-[#a14727] dark:text-[#ffb48b]"}`}
              disabled={busy}
              onClick={onClose}
            >
              {inlineReview ? "Fechar ação" : "Manter"}
            </Button>
            {footer}
          </footer>
        )}
      </section>
    ) : null;
  const visualHeight = viewport?.height ?? window.innerHeight;
  const availableHeight = Math.max(0, visualHeight - noticeHeight - 20);
  const bottom = placement === "bottom";
  return (
    <OperationalPortalScope value={localContainer}>
      <Dialog.Root
        open={open}
        onOpenChange={(next) => {
          if (!next && !busy) onClose();
        }}
      >
        <Dialog.Portal container={parentContainer}>
          <Dialog.Overlay
            style={abovePage ? { zIndex: 109 } : undefined}
            className="fixed inset-0 z-[80] bg-black/35 backdrop-blur-[1px]"
          />
          <OperationalReadingSurface scale={scale}>
            <Dialog.Content
              ref={setLocalContainer}
              aria-describedby={undefined}
              onEscapeKeyDown={(event) => {
                if (busy) event.preventDefault();
              }}
              onPointerDownOutside={(event) => {
                if (busy) event.preventDefault();
              }}
              onPointerDown={(event) => {
                if (hasNotice && event.target === event.currentTarget && !busy)
                  onClose();
              }}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                previousFocus.current?.focus();
              }}
              style={
                hasNotice
                  ? {
                      top: viewport?.top ?? 0,
                      maxHeight: visualHeight,
                      ...(bottom ? { height: visualHeight } : {}),
                      ...(abovePage ? { zIndex: 110 } : {}),
                    }
                  : viewport
                    ? {
                        ...(bottom
                          ? { bottom: Math.max(0, window.innerHeight - viewport.top - viewport.height) + 10 }
                          : { top: viewport.top + 10 }),
                        maxHeight: viewport.height - 20,
                        ...(abovePage ? { zIndex: 110 } : {}),
                      }
                    : abovePage
                      ? { zIndex: 110 }
                      : undefined
              }
              className={
                hasNotice
                  ? "fixed inset-x-0 z-[81] flex flex-col outline-none"
                  : `fixed ${bottom ? "bottom-[max(0.65rem,env(safe-area-inset-bottom))]" : "top-[max(0.65rem,env(safe-area-inset-top))]"} inset-x-0 mx-auto z-[81] ${panelClassName}`
              }
            >
              <OperationalNoticeSlot busy={busy} />
              <div
                data-operational-dialog-panel
                className={
                  hasNotice ? `mx-auto ${bottom ? "mt-auto mb-[10px]" : "mt-[10px]"} ${panelClassName}` : "contents"
                }
                style={hasNotice ? { maxHeight: availableHeight } : undefined}
              >
                {navigation ? (
                  <div className="grid shrink-0 grid-cols-[44px_minmax(0,1fr)_44px] items-start gap-1 px-3 py-2">
                    <fieldset
                      disabled={busy}
                      className="h-11 w-11 min-w-0 border-0 p-0 [&>span]:block disabled:opacity-50"
                    >
                      <HeaderSurfaceBackButton
                        onBack={onClose}
                        ariaLabel={navigation.backLabel}
                      />
                    </fieldset>
                    <div className="min-w-0 py-1">
                      <div className="flex flex-wrap items-baseline gap-x-1">
                        <Dialog.Title className="text-[length:var(--catalog-panel-primary,15px)] font-extrabold leading-tight">
                          {title}
                        </Dialog.Title>
                        {navigation.identifier && (
                          <span className="whitespace-nowrap text-[length:var(--catalog-choice-size-label,12.25px)] font-semibold leading-tight tabular-nums">
                            {navigation.identifier}
                          </span>
                        )}
                      </div>
                      {navigation.subtitle && (
                        <p
                          className={`${catalogReadingTextClassName} mt-1 break-words text-muted-foreground`}
                        >
                          {navigation.subtitle}
                        </p>
                      )}
                    </div>
                    <div
                      className="flex h-11 w-11 items-center justify-center"
                      inert={busy || undefined}
                    >
                      {navigation.actions}
                    </div>
                  </div>
                ) : (
                  <div
                    className={
                      "flex min-h-14 shrink-0 items-center justify-between gap-3 " +
                      (compact ? "px-3 py-2" : "px-4 py-2.5")
                    }
                  >
                    <div className="min-w-0 flex-1">
                      <Dialog.Title className={catalogPanelTitleClassName}>
                        {title}
                      </Dialog.Title>
                      {subtitle && (
                        <p
                          className={`${catalogReadingTextClassName} mt-1 font-semibold tabular-nums`}
                        >
                          {subtitle}
                        </p>
                      )}
                    </div>
                    <div
                      className={
                        headerActions
                          ? "flex shrink-0 items-center justify-center gap-1"
                          : "flex w-11 shrink-0 items-center justify-center"
                      }
                      inert={busy || undefined}
                    >
                      {headerActions}
                      <HeaderSurfaceCloseButton onClose={onClose} />
                    </div>
                  </div>
                )}
                <div
                  ref={progressScroll.bodyRef}
                  data-operational-dialog-body
                  className={
                    "min-h-0 overflow-y-auto overscroll-contain border-t border-[#e6e0d5] dark:border-white/10 " +
                    (compact ? "space-y-3 p-3" : "space-y-4 p-4")
                  }
                  onFocusCapture={(event) => {
                    if (followFormProgress) {
                      progressScroll.onFocusCapture(event);
                      return;
                    }
                    const target = event.target;
                    if (
                      target instanceof HTMLElement &&
                      target.closest("[data-payment-fields]")
                    )
                      return;
                    if (
                      target instanceof HTMLInputElement ||
                      target instanceof HTMLTextAreaElement
                    )
                      requestAnimationFrame(() =>
                        target.scrollIntoView?.({
                          block: "nearest",
                          behavior: "smooth",
                        }),
                      );
                  }}
                  onChangeCapture={
                    followFormProgress
                      ? progressScroll.onChangeCapture
                      : undefined
                  }
                  onInputCapture={
                    followFormProgress
                      ? progressScroll.onInputCapture
                      : undefined
                  }
                  onClickCapture={
                    followFormProgress
                      ? progressScroll.onClickCapture
                      : undefined
                  }
                >
                  {isOrderHistoryTitle(title) ? (
                    <ChronologicalHistory>{children}</ChronologicalHistory>
                  ) : (
                    children
                  )}
                </div>
                {footer && (
                  <div
                    ref={progressScroll.footerRef}
                    data-operational-dialog-footer
                    onClickCapture={
                      followFormProgress
                        ? progressScroll.onActionCapture
                        : undefined
                    }
                    className="shrink-0 border-t border-[#e6e0d5] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-white/10"
                  >
                    {footer}
                  </div>
                )}
              </div>
            </Dialog.Content>
          </OperationalReadingSurface>
        </Dialog.Portal>
      </Dialog.Root>
    </OperationalPortalScope>
  );
}
