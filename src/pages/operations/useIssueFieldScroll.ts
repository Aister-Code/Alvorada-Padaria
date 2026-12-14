import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { getCheckoutFieldScrollTop } from "../catalog/_components/useCheckoutFieldScroll";

/** Reveal the reason and its explicit save action above the software keyboard. */
export function useIssueFieldScroll(active: boolean) {
  const formRef = useRef<HTMLDivElement | null>(null);
  const fieldRef = useRef<HTMLTextAreaElement | null>(null);
  const actionRef = useRef<HTMLDivElement | null>(null);
  const frame = useRef<number | null>(null);
  const pendingReveal = useRef(false);
  const pendingSmooth = useRef(false);
  const largestHeight = useRef(window.innerHeight);
  const [keyboardSpace, setKeyboardSpace] = useState(0);
  const [actionStyle, setActionStyle] = useState<CSSProperties>();
  const measure = useCallback(
    (revealField: boolean, smooth = false) => {
      if (!active) return;
      pendingReveal.current ||= revealField;
      pendingSmooth.current ||= smooth;
      if (frame.current !== null) window.cancelAnimationFrame(frame.current);
      frame.current = window.requestAnimationFrame(() => {
        frame.current = null;
        const shouldReveal = pendingReveal.current;
        const shouldSmooth = pendingSmooth.current;
        pendingReveal.current = false;
        pendingSmooth.current = false;
        const field = fieldRef.current,
          form = formRef.current,
          action = actionRef.current;
        if (!field || !form) return;
        largestHeight.current = Math.max(
          largestHeight.current,
          window.innerHeight,
        );
        const visual = window.visualViewport;
        const visibleTop = visual?.offsetTop ?? 0;
        const viewportBottom =
          visibleTop + (visual?.height ?? window.innerHeight);
        const inset = Math.max(0, largestHeight.current - viewportBottom);
        setKeyboardSpace(inset);
        const pin =
          !!action && inset > 80 && form.contains(document.activeElement);
        const actionHeight = action?.getBoundingClientRect().height || 52;
        const actionTop = Math.max(
          visibleTop + 12,
          viewportBottom - actionHeight - 12,
        );
        const bounds = form.getBoundingClientRect();
        setActionStyle((previous) => {
          const next: CSSProperties | undefined = pin
            ? {
                position: "fixed",
                top: actionTop,
                left: bounds.left,
                width: bounds.width,
                zIndex: 70,
              }
            : undefined;
          return previous?.top === next?.top &&
            previous?.left === next?.left &&
            previous?.width === next?.width
            ? previous
            : next;
        });
        if (!shouldReveal) return;
        field.scrollIntoView?.({ block: "nearest", behavior: "auto" });
        const visibleBottom = pin ? actionTop - 12 : viewportBottom;
        const root = document.scrollingElement;
        for (
          let parent = field.parentElement;
          parent;
          parent = parent.parentElement
        ) {
          const isRoot = parent === root;
          if (
            !isRoot &&
            (!/(auto|scroll|overlay)/.test(
              getComputedStyle(parent).overflowY,
            ) ||
              parent.scrollHeight <= parent.clientHeight)
          )
            continue;
          const parentBounds = parent.getBoundingClientRect();
          const fieldBounds = field.getBoundingClientRect();
          const target = getCheckoutFieldScrollTop({
            scrollTop: parent.scrollTop,
            bodyTop: isRoot
              ? visibleTop
              : Math.max(parentBounds.top, visibleTop),
            bodyBottom: isRoot
              ? visibleBottom
              : Math.min(parentBounds.bottom, visibleBottom),
            fieldTop: fieldBounds.top,
            fieldBottom: fieldBounds.bottom,
            nextBottom: pin
              ? undefined
              : action?.getBoundingClientRect().bottom,
          });
          if (target !== null) {
            const behavior =
              shouldSmooth &&
              !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
                ? "smooth"
                : "auto";
            if (isRoot) window.scrollTo({ top: target, behavior });
            else parent.scrollTo({ top: target, behavior });
          }
        }
      });
    },
    [active],
  );
  const reveal = useCallback(() => measure(true), [measure]);
  const onFieldFocus = useCallback(() => measure(true, true), [measure]);
  useEffect(() => {
    if (!active) return;
    largestHeight.current = window.innerHeight;
    const visual = window.visualViewport;
    const refresh = () => measure(document.activeElement === fieldRef.current);
    const reposition = () => measure(false);
    reveal();
    visual?.addEventListener("resize", refresh);
    visual?.addEventListener("scroll", refresh);
    window.addEventListener("resize", refresh);
    window.addEventListener("scroll", reposition, true);
    const observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(reposition);
    if (formRef.current) observer?.observe(formRef.current);
    if (actionRef.current) observer?.observe(actionRef.current);
    return () => {
      visual?.removeEventListener("resize", refresh);
      visual?.removeEventListener("scroll", refresh);
      window.removeEventListener("resize", refresh);
      window.removeEventListener("scroll", reposition, true);
      observer?.disconnect();
      if (frame.current !== null) window.cancelAnimationFrame(frame.current);
      frame.current = null;
      pendingReveal.current = false;
      pendingSmooth.current = false;
      setKeyboardSpace(0);
      setActionStyle(undefined);
    };
  }, [active, measure, reveal]);
  return {
    formRef,
    fieldRef,
    actionRef,
    reveal,
    onFieldFocus,
    keyboardSpace: active ? keyboardSpace : 0,
    actionStyle: active ? actionStyle : undefined,
  };
}
