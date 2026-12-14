import { isManagerRole } from "@/convex/auth/rolePermissions";
import { Dialog } from "radix-ui";
import { useEffect, useState } from "react";
import {
  HeaderSurfaceCloseButton,
  CatalogReadingSurface,
} from "@/pages/catalog/page";
import {
  catalogPanelTitleClassName,
  catalogReadingTextClassName,
  catalogSectionTitleClassName,
  catalogProductDescriptionToneClassName,
} from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { OperationalReadingSurface } from "./OperationalReadingSurface";
import type { InterfaceScale } from "./InterfaceScalePopover";
import { cn } from "@/lib/utils";
import {
  OperationalNoticeSlot,
  OperationalPortalScope,
  useOperationalPersistentNotice,
  useOperationalPortalContainer,
} from "./OperationalViewport";

const panelClassName =
  "flex max-h-[calc(100dvh-1.3rem-env(safe-area-inset-bottom))] w-[min(27rem,calc(100vw-15.6px))] flex-col overflow-hidden rounded-[16px] border border-[#ded9cf] bg-[#fffdfa] text-[#27251f] shadow-[0_18px_40px_rgba(25,25,20,0.22)] outline-none dark:border-white/12 dark:bg-[#171712] dark:text-[#f4eee4]";

type Props = {
  open: boolean;
  role: string;
  onClose: () => void;
  interfaceScale?: InterfaceScale;
  returnFocusTo?: () => HTMLElement | null;
  readingScaleFactor?: string;
  isDark?: boolean;
};
export default function DashboardHelpPanel({
  open,
  role,
  onClose,
  interfaceScale,
  returnFocusTo,
  readingScaleFactor,
  isDark,
}: Props) {
  const parentContainer = useOperationalPortalContainer();
  const [localContainer, setLocalContainer] = useState<HTMLElement | null>(
    null,
  );
  const { notice, height: noticeHeight } = useOperationalPersistentNotice();
  const hasNotice = Boolean(notice);
  const [viewport, setViewport] = useState<{
    top: number;
    height: number;
  } | null>(null);
  useEffect(() => {
    if (!open) return;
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
  const visualHeight = viewport?.height ?? window.innerHeight;
  const canContactManager =
    Boolean(role) && !isManagerRole(role) && role !== "superadmin";
  const Reading = readingScaleFactor
    ? CatalogReadingSurface
    : OperationalReadingSurface;
  return (
    <OperationalPortalScope value={localContainer}>
      <Dialog.Root
        open={open}
        onOpenChange={(next) => {
          if (!next) onClose();
        }}
      >
        <Dialog.Portal container={parentContainer}>
          <Dialog.Overlay className="fixed inset-0 z-[80] bg-black/35 backdrop-blur-[1px]" />
          <Reading scale={interfaceScale} scaleFactor={readingScaleFactor}>
            <div className={isDark ? "dark" : undefined}>
              <Dialog.Content
                ref={setLocalContainer}
                aria-describedby="operational-help-description"
                onPointerDown={(event) => {
                  if (hasNotice && event.target === event.currentTarget)
                    onClose();
                }}
                onCloseAutoFocus={(event) => {
                  event.preventDefault();
                  const supplied = returnFocusTo?.();
                  (supplied?.isConnected
                    ? supplied
                    : document.querySelector<HTMLButtonElement>(
                        "[data-operational-menu-trigger]",
                      )
                  )?.focus();
                }}
                style={
                  hasNotice
                    ? { top: viewport?.top ?? 0, height: visualHeight }
                    : undefined
                }
                className={
                  hasNotice
                    ? "fixed inset-x-0 z-[81] outline-none"
                    : `fixed bottom-[calc(env(safe-area-inset-bottom)+0.65rem)] inset-x-0 mx-auto z-[81] ${panelClassName}`
                }
              >
                {notice && (
                  <div
                    data-operational-help-notice
                    className="absolute inset-x-0 top-0 z-[90]"
                  >
                    <OperationalNoticeSlot />
                  </div>
                )}
                <div
                  data-operational-help-panel
                  className={
                    hasNotice
                      ? `absolute bottom-[calc(env(safe-area-inset-bottom)+0.65rem)] inset-x-0 mx-auto ${panelClassName}`
                      : "contents"
                  }
                  style={
                    hasNotice
                      ? {
                          maxHeight: `max(0px,calc(${visualHeight}px - ${noticeHeight}px - 1.3rem - env(safe-area-inset-bottom)))`,
                        }
                      : undefined
                  }
                >
                  <div className="flex min-h-14 shrink-0 items-center justify-between gap-3 px-4 py-2.5">
                    <Dialog.Title asChild>
                      <h2 className={catalogPanelTitleClassName}>Ajuda</h2>
                    </Dialog.Title>
                    <HeaderSurfaceCloseButton onClose={onClose} />
                  </div>
                  <div className="min-h-0 overflow-y-auto overscroll-contain space-y-3 border-t border-[#e6e0d5] p-4 dark:border-white/10">
                    <Dialog.Description
                      id="operational-help-description"
                      className={cn(
                        catalogReadingTextClassName,
                        catalogProductDescriptionToneClassName,
                      )}
                    >
                      Apoio operacional
                    </Dialog.Description>
                    <HelpItem
                      title="Manual rápido"
                      description="Resumo do Centro de Operações."
                    />
                    <HelpItem
                      title="Atalhos"
                      description="Ações rápidas por perfil."
                    />
                    <HelpItem
                      title="Perguntas frequentes"
                      description="Dúvidas comuns da operação."
                    />
                    {canContactManager && (
                      <HelpItem
                        title="Contatar gerente"
                        description="Solicitar apoio interno."
                      />
                    )}
                    <HelpItem
                      title="Suporte RondonIA Apps"
                      description="Suporte assistido futuro."
                    />
                  </div>
                </div>
              </Dialog.Content>
            </div>
          </Reading>
        </Dialog.Portal>
      </Dialog.Root>
    </OperationalPortalScope>
  );
}
function HelpItem({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-[14px] border border-[#e6dfd5] bg-white px-4 py-3 dark:border-border/50 dark:bg-card">
      <p className={catalogSectionTitleClassName}>{title}</p>
      <p
        className={cn(
          "mt-1",
          catalogReadingTextClassName,
          catalogProductDescriptionToneClassName,
        )}
      >
        {description}
      </p>
    </div>
  );
}
