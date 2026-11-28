import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { getCheckoutFieldScrollTop } from "../catalog/_components/useCheckoutFieldScroll";

type KeyboardViewport = {
  top: number;
  height: number;
  field: HTMLInputElement | null;
};

/** Keep branding and credentials together above the keyboard, without moving focus. */
export function useLoginKeyboardViewport(enabled: boolean) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const wasOpen = useRef(false);
  const previousField = useRef<HTMLInputElement | null>(null);
  const manualScroll = useRef(false);
  const closedWindow = useRef<{ width: number; height: number } | null>(null);
  const [viewport, setViewport] = useState<KeyboardViewport | null>(null);

  useEffect(() => {
    if (!enabled) {
      setViewport(null);
      return;
    }
    const visual = window.visualViewport;
    let width = window.innerWidth;
    let closedHeight =
      closedWindow.current?.width === width
        ? Math.max(closedWindow.current.height, window.innerHeight)
        : window.innerHeight;
    let engaged = false;
    let frame: number | null = null;
    const refresh = () => {
      if (frame !== null) window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        frame = null;
        if (width !== window.innerWidth) {
          width = window.innerWidth;
          closedHeight = window.innerHeight;
        }
        closedHeight = Math.max(closedHeight, window.innerHeight);
        closedWindow.current = { width, height: closedHeight };
        const height = visual?.height ?? window.innerHeight;
        const target = document.activeElement;
        const field =
          target instanceof HTMLInputElement &&
          formRef.current?.contains(target)
            ? target
            : null;
        engaged =
          closedHeight - height > 120 &&
          (visual?.scale ?? 1) <= 1.05 &&
          Boolean(field || engaged);
        const next = engaged
          ? { top: visual?.offsetTop ?? 0, height, field }
          : null;
        setViewport((previous) =>
          previous?.top === next?.top &&
          previous?.height === next?.height &&
          previous?.field === next?.field
            ? previous
            : next,
        );
      });
    };
    refresh();
    visual?.addEventListener("resize", refresh);
    visual?.addEventListener("scroll", refresh);
    window.addEventListener("resize", refresh);
    document.addEventListener("focusin", refresh);
    document.addEventListener("focusout", refresh);
    return () => {
      visual?.removeEventListener("resize", refresh);
      visual?.removeEventListener("scroll", refresh);
      window.removeEventListener("resize", refresh);
      document.removeEventListener("focusin", refresh);
      document.removeEventListener("focusout", refresh);
      if (frame !== null) window.cancelAnimationFrame(frame);
    };
  }, [enabled]);

  const visible = enabled ? viewport : null;
  useLayoutEffect(() => {
    const body = scrollRef.current;
    if (!body) return;
    const field = visible?.field;
    if (!visible || !wasOpen.current || field !== previousField.current) {
      body.scrollTop = 0;
      manualScroll.current = false;
    }
    wasOpen.current = Boolean(visible);
    previousField.current = field ?? null;
    if (!field) return;
    // Native focus scrolling can arrive after resize/layout. Recover the brand
    // only while the operator has not intentionally scrolled this field.
    const restoreBrand = () => {
      if (manualScroll.current || body.scrollTop === 0) return;
      const bounds = body.getBoundingClientRect();
      const fieldBounds = field.getBoundingClientRect();
      const bottomAtStart = fieldBounds.bottom - bounds.top + body.scrollTop;
      if (bottomAtStart <= bounds.height) body.scrollTop = 0;
    };
    const markManualScroll = () => {
      manualScroll.current = true;
    };
    const markKeyboardScroll = (event: KeyboardEvent) => {
      if (
        ["PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown"].includes(
          event.key,
        )
      )
        markManualScroll();
    };
    body.addEventListener("scroll", restoreBrand, { passive: true });
    body.addEventListener("touchmove", markManualScroll, { passive: true });
    body.addEventListener("wheel", markManualScroll, { passive: true });
    body.addEventListener("keydown", markKeyboardScroll);
    restoreBrand();
    const bounds = body.getBoundingClientRect();
    const fieldBounds = field.getBoundingClientRect();
    // The wrapper already provides a safe margin. Avoid hiding any of the logo
    // when both the brand and the focused field fit without scrolling.
    if (fieldBounds.top < bounds.top || fieldBounds.bottom > bounds.bottom) {
      const target = getCheckoutFieldScrollTop({
        scrollTop: body.scrollTop,
        bodyTop: bounds.top,
        bodyBottom: bounds.bottom,
        fieldTop: fieldBounds.top,
        fieldBottom: fieldBounds.bottom,
      });
      if (target !== null) body.scrollTo({ top: target, behavior: "auto" });
    }
    return () => {
      body.removeEventListener("scroll", restoreBrand);
      body.removeEventListener("touchmove", markManualScroll);
      body.removeEventListener("wheel", markManualScroll);
      body.removeEventListener("keydown", markKeyboardScroll);
    };
  }, [visible]);

  return {
    scrollRef,
    formRef,
    keyboardOpen: Boolean(visible),
    scrollStyle: visible
      ? {
          position: "fixed" as const,
          top: visible.top + 12,
          maxHeight: Math.max(0, visible.height - 24),
          left: 24,
          right: 24,
          width: "auto",
          overflowY: "auto" as const,
          overflowAnchor: "none" as const,
          overscrollBehavior: "contain" as const,
        }
      : undefined,
  };
}
