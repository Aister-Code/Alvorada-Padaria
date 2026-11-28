import { useEffect, useRef } from "react";
import {
  paymentFieldScrollOwner,
  revealPaymentField,
} from "./useOrderActionReveal";

/** Reframe on focus/viewport changes, never on keystrokes or a manual gesture. */
export function usePaymentFieldReveal<T extends HTMLElement>() {
  const root = useRef<T>(null);
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const visual = window.visualViewport;
    let active: HTMLInputElement | null = null,
      frame = 0,
      interrupted = false;
    let reserve: {
      owner: HTMLElement;
      value: string;
      priority: string;
      base: number;
    } | null = null;
    const editable = (target: EventTarget | null): target is HTMLInputElement =>
      target instanceof HTMLInputElement &&
      target.closest("[data-payment-fields]") === node &&
      !target.disabled &&
      !target.readOnly &&
      ["numeric", "decimal"].includes(target.inputMode);
    const restore = () => {
      if (!reserve) return;
      if (reserve.value)
        reserve.owner.style.setProperty(
          "padding-bottom",
          reserve.value,
          reserve.priority,
        );
      else reserve.owner.style.removeProperty("padding-bottom");
      reserve = null;
    };
    const align = () => {
      if (
        interrupted ||
        !active ||
        document.activeElement !== active ||
        !editable(active) ||
        active.closest("[inert], [hidden]")
      )
        return;
      const owner = paymentFieldScrollOwner(active);
      if (reserve?.owner !== owner) restore();
      if (owner && visual) {
        const ownerBottom = owner.getBoundingClientRect().bottom;
        const hidden = Math.max(
          0,
          ownerBottom -
            Math.min(visual.offsetTop + visual.height, window.innerHeight),
        );
        if (hidden > 0) {
          reserve ??= {
            owner,
            value: owner.style.getPropertyValue("padding-bottom"),
            priority: owner.style.getPropertyPriority("padding-bottom"),
            base: parseFloat(getComputedStyle(owner).paddingBottom) || 0,
          };
          const padding = `${reserve.base + hidden + 12}px`;
          if (owner.style.paddingBottom !== padding)
            owner.style.paddingBottom = padding;
          // A content-sized ancestor must not grow recursively with the reserve.
          if (owner.getBoundingClientRect().bottom > ownerBottom + 1) restore();
        } else restore();
      }
      revealPaymentField(active);
    };
    const schedule = () => {
      if (!active || interrupted) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        align();
        frame = requestAnimationFrame(align);
      });
    };
    const focus = (event: FocusEvent) => {
      if (!editable(event.target)) return;
      active = event.target;
      interrupted = false;
      schedule();
    };
    const blur = (event: FocusEvent) => {
      if (editable(event.relatedTarget)) return;
      active = null;
      cancelAnimationFrame(frame);
      restore();
    };
    const manual = () => {
      interrupted = true;
      cancelAnimationFrame(frame);
    };
    node.addEventListener("focusin", focus);
    node.addEventListener("focusout", blur);
    visual?.addEventListener("resize", schedule);
    visual?.addEventListener("scroll", schedule);
    window.addEventListener("resize", schedule);
    for (const type of ["wheel", "touchstart", "pointerdown"])
      window.addEventListener(type, manual, { capture: true, passive: true });
    return () => {
      cancelAnimationFrame(frame);
      restore();
      node.removeEventListener("focusin", focus);
      node.removeEventListener("focusout", blur);
      visual?.removeEventListener("resize", schedule);
      visual?.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      for (const type of ["wheel", "touchstart", "pointerdown"])
        window.removeEventListener(type, manual, true);
    };
  }, []);
  return root;
}
