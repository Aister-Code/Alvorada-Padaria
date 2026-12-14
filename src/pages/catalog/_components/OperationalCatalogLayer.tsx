import { Dialog } from "radix-ui";
import {
  Fragment,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { OperatorContext } from "@/auth/sessionCredential";
import DashboardHelpPanel from "@/pages/dashboard/_components/DashboardHelpPanel";
import { CatalogReadingSurface } from "../page";
import { catalogDockDividerClassName } from "./CatalogChoicePrimitives";
import { CatalogFooterHelp } from "./CatalogFooterHelp";
import {
  OperationalNoticeSlot,
  OperationalPortalScope,
  useOperationalPortalContainer,
  useOperationalPersistentNotice,
} from "@/pages/dashboard/_components/OperationalViewport";

/** A sheet owns its viewport and focus while the originating draft stays mounted. */
export function OperationalCatalogLayer({
  title,
  onClose,
  busy = false,
  delegateEscape = false,
  returnFocusTo,
  children,
}: {
  title: string;
  onClose: () => void;
  busy?: boolean;
  delegateEscape?: boolean;
  returnFocusTo?: () => HTMLElement | null;
  children: (footerHelp: ReactNode) => ReactNode;
}) {
  const parentContainer = useOperationalPortalContainer();
  const [localContainer, setLocalContainer] = useState<HTMLElement | null>(
    null,
  );
  const { notice, height: noticeHeight } = useOperationalPersistentNotice();
  const access = useContext(OperatorContext);
  const [origin] = useState(() => {
    const focus =
      returnFocusTo?.() ??
      (document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null);
    return {
      focus,
      scale: focus
        ? getComputedStyle(focus)
            .getPropertyValue("--catalog-text-scale")
            .trim() || "1"
        : "1",
      dark: Boolean(focus?.closest(".dark")),
    };
  });
  const helpTrigger = useRef<HTMLButtonElement | null>(null);
  const [help, setHelp] = useState(false);
  const [viewport, setViewport] = useState(() => ({
    top: window.visualViewport?.offsetTop ?? 0,
    height: window.visualViewport?.height ?? window.innerHeight,
  }));
  const largestViewport = useRef(Math.max(viewport.height, window.innerHeight));
  useEffect(() => {
    const visual = window.visualViewport;
    if (!visual) return;
    const refresh = () => {
      largestViewport.current = Math.max(
        largestViewport.current,
        visual.height,
        window.innerHeight,
      );
      setViewport({ top: visual.offsetTop, height: visual.height });
    };
    refresh();
    visual.addEventListener("resize", refresh);
    visual.addEventListener("scroll", refresh);
    return () => {
      visual.removeEventListener("resize", refresh);
      visual.removeEventListener("scroll", refresh);
    };
  }, []);
  const editorTop = viewport.top + noticeHeight;
  const editorHeight = Math.max(0, viewport.height - noticeHeight);
  const footerHelp = (
    <div
      className={`flex shrink-0 self-stretch ${catalogDockDividerClassName}`}
    >
      <CatalogFooterHelp
        onOpen={(trigger) => {
          if (busy) return;
          helpTrigger.current = trigger;
          setHelp(true);
        }}
      />
    </div>
  );
  return (
    <OperationalPortalScope value={localContainer}>
      <Dialog.Root
        open
        onOpenChange={(next) => {
          if (!next && !busy) onClose();
        }}
      >
        <Dialog.Portal container={parentContainer}>
          <Dialog.Overlay
            data-operational-editor-overlay
            className="fixed inset-0 z-[80] bg-transparent"
          />
          <CatalogReadingSurface scaleFactor={origin.scale}>
            <Dialog.Content
              ref={setLocalContainer}
              data-operational-editor-layer
              aria-describedby={undefined}
              aria-busy={busy}
              className={`fixed inset-0 z-[81] outline-none ${origin.dark ? "dark" : ""}`}
              style={
                {
                  top: editorTop,
                  height: editorHeight,
                  bottom: "auto",
                  "--operational-editor-height": `${editorHeight}px`,
                  "--operational-editor-top": `${editorTop}px`,
                  ...(viewport.height < largestViewport.current * 0.75
                    ? { "--operational-editor-hero-height": "114px" }
                    : {}),
                } as CSSProperties
              }
              onEscapeKeyDown={(event) => {
                event.preventDefault();
                if (!busy && !delegateEscape) onClose();
              }}
              onPointerDownOutside={(event) => event.preventDefault()}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                if (origin.focus?.isConnected) origin.focus.focus();
              }}
            >
              <Dialog.Title className="sr-only">{title}</Dialog.Title>
              {notice && (
                <div
                  key="persistent-notice"
                  data-operational-editor-notice
                  className="fixed inset-x-0 z-[90]"
                  style={{ top: viewport.top }}
                >
                  <OperationalNoticeSlot busy={busy} />
                </div>
              )}
              <Fragment key="editor-content">{children(footerHelp)}</Fragment>
            </Dialog.Content>
          </CatalogReadingSurface>
        </Dialog.Portal>
      </Dialog.Root>
      <DashboardHelpPanel
        open={help}
        role={access?.operator?.role ?? ""}
        onClose={() => setHelp(false)}
        returnFocusTo={() => helpTrigger.current}
        readingScaleFactor={origin.scale}
        isDark={origin.dark}
      />
    </OperationalPortalScope>
  );
}
