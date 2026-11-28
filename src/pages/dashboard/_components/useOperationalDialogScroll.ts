import { useCallback, useEffect, useRef, type SyntheticEvent } from "react";
import { getCheckoutFieldScrollTop } from "../../catalog/_components/useCheckoutFieldScroll";

/** Follow explicit form progress inside the modal body; never scroll the order behind it. */
export function useOperationalDialogScroll(active: boolean, container: HTMLElement | null) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<HTMLElement | null>(null);
  const frameRef = useRef<number | null>(null);
  const manualRef = useRef(false);
  const reveal = useCallback((target?: HTMLElement) => {
    if (!active) return;
    if (target) targetRef.current = target;
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    // Focus can precede both React layout and the keyboard viewport animation.
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = requestAnimationFrame(() => {
        frameRef.current = null;
        const body = bodyRef.current;
        const focused = document.activeElement;
        const editing = focused instanceof HTMLElement && body?.contains(focused) &&
          focused.matches('textarea, input:not([type="file"]):not([type="hidden"]), select') &&
          !focused.closest("[data-payment-fields]") ? focused : null;
        // "Outro" can refocus an already focused textarea, which emits no focus event.
        const field = editing && (!targetRef.current || targetRef.current.matches('button, [role="checkbox"]'))
          ? editing : targetRef.current;
        if (manualRef.current || !body || !field?.isConnected || !body.contains(field)) return;
        const bounds = body.getBoundingClientRect();
        const fieldBounds = field.getBoundingClientRect();
        if (bounds.height <= 0 || fieldBounds.height <= 0) return;
        const visual = window.visualViewport;
        const visibleTop = visual?.offsetTop ?? 0;
        const visibleBottom = visibleTop + (visual?.height ?? window.innerHeight);
        const footerTop = footerRef.current?.getBoundingClientRect().top ?? visibleBottom;
        const controls = field.matches("input, textarea, select")
          ? Array.from(body.querySelectorAll<HTMLElement>('input:not(:disabled):not([type="hidden"]):not([type="file"]), textarea:not(:disabled), select:not(:disabled), button:not(:disabled)'))
          : [];
        const next = controls.slice(controls.indexOf(field) + 1).find(control => {
          const box = control.getBoundingClientRect();
          return box.height > 0 && box.top >= fieldBounds.bottom && !control.closest("[data-payment-fields]");
        });
        const top = getCheckoutFieldScrollTop({
          scrollTop: body.scrollTop,
          bodyTop: Math.max(bounds.top, visibleTop),
          bodyBottom: Math.min(bounds.bottom, visibleBottom, footerTop),
          fieldTop: fieldBounds.top,
          fieldBottom: fieldBounds.bottom,
          nextBottom: next?.getBoundingClientRect().bottom,
        });
        if (top !== null) body.scrollTo({ top, behavior: "auto" });
      });
    });
  }, [active]);
  const onInteraction = useCallback((event: SyntheticEvent<HTMLDivElement>) => {
    const source = event.target;
    if (!(source instanceof Element)) return;
    const target = source.closest<HTMLElement>("input, textarea, select, button, [role=checkbox]");
    if (!target || !bodyRef.current?.contains(target) || target.closest("[data-payment-fields]")) return;
    if (target instanceof HTMLInputElement && ["hidden", "file"].includes(target.type)) return;
    manualRef.current = false;
    reveal(target);
  }, [reveal]);
  const onActionCapture = useCallback(() => { manualRef.current = false; }, []);
  useEffect(() => {
    const body = bodyRef.current;
    if (!active || !container || !body) return;
    const visual = window.visualViewport;
    const refresh = () => { if (!manualRef.current) reveal(); };
    const manual = () => { manualRef.current = true; };
    const resize = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(refresh);
    resize?.observe(body);
    if (footerRef.current) resize?.observe(footerRef.current);
    const mutation = new MutationObserver(records => {
      if (manualRef.current) return;
      let added: HTMLElement | undefined;
      for (const record of records) for (const node of record.addedNodes) {
        if (!(node instanceof HTMLElement)) continue;
        if (node.matches('[data-operational-reveal], [role="alert"]')) added = node;
        else added = node.querySelector<HTMLElement>('[data-operational-reveal], [role="alert"]') ?? added;
      }
      reveal(added);
    });
    mutation.observe(body, { subtree: true, childList: true });
    visual?.addEventListener("resize", refresh);
    visual?.addEventListener("scroll", refresh);
    window.addEventListener("resize", refresh);
    body.addEventListener("touchmove", manual, { passive: true });
    body.addEventListener("wheel", manual, { passive: true });
    return () => {
      resize?.disconnect();
      mutation.disconnect();
      visual?.removeEventListener("resize", refresh);
      visual?.removeEventListener("scroll", refresh);
      window.removeEventListener("resize", refresh);
      body.removeEventListener("touchmove", manual);
      body.removeEventListener("wheel", manual);
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
      targetRef.current = null;
      manualRef.current = false;
    };
  }, [active, container, reveal]);
  return {
    bodyRef, footerRef,
    onFocusCapture: onInteraction,
    onChangeCapture: onInteraction,
    onInputCapture: onInteraction,
    onClickCapture: onInteraction,
    onActionCapture,
  };
}
