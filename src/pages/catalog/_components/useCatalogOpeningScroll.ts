import { useLayoutEffect, type RefObject } from "react";

/** The catalog owns its initial position instead of restoring a previous visit. */
export function useCatalogOpeningScroll(
  scrollRef: RefObject<HTMLDivElement | null>,
) {
  useLayoutEffect(() => {
    const previousRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    let frame: number | null = null;

    const cancelPendingReset = () => {
      if (frame !== null) window.cancelAnimationFrame(frame);
      frame = null;
    };
    const resetScroll = () => {
      const catalogScroll = scrollRef.current;
      if (catalogScroll) {
        catalogScroll.scrollTop = 0;
        catalogScroll.scrollTo?.({ top: 0, left: 0, behavior: "auto" });
      }
      document.scrollingElement?.scrollTo?.({
        top: 0,
        left: 0,
        behavior: "auto",
      });
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    };
    const openAtTop = () => {
      cancelPendingReset();
      resetScroll();
      frame = window.requestAnimationFrame(() => {
        frame = null;
        resetScroll();
      });
    };

    openAtTop();
    window.addEventListener("pageshow", openAtTop);
    const interactionEvents = ["pointerdown", "touchstart", "wheel", "keydown"];
    for (const event of interactionEvents) {
      window.addEventListener(event, cancelPendingReset, { passive: true });
    }
    return () => {
      cancelPendingReset();
      window.removeEventListener("pageshow", openAtTop);
      for (const event of interactionEvents) {
        window.removeEventListener(event, cancelPendingReset);
      }
      window.history.scrollRestoration = previousRestoration;
    };
  }, [scrollRef]);
}
