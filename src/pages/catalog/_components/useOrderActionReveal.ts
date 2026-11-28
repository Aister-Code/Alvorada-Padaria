import { useCallback, useEffect, useRef } from "react";

const margin = 12;
const primarySelector =
  "[data-order-card-primary-action] button:not(:disabled), button[data-order-card-primary-action]:not(:disabled)";
const visible = (node: HTMLElement) => {
  const rect = node.getBoundingClientRect();
  return (
    rect.height > 0 && rect.width > 0 && !node.closest("[hidden], [inert]")
  );
};
function action(root: HTMLElement) {
  return [...root.querySelectorAll<HTMLElement>(primarySelector)].find(visible);
}
function scrollParents(node: HTMLElement) {
  const parents: HTMLElement[] = [];
  for (let parent = node.parentElement; parent; parent = parent.parentElement) {
    if (
      /auto|scroll|overlay/.test(getComputedStyle(parent).overflowY) &&
      parent.scrollHeight > parent.clientHeight
    )
      parents.push(parent);
  }
  const documentRoot = document.scrollingElement as HTMLElement | null;
  if (
    documentRoot &&
    documentRoot.scrollHeight > documentRoot.clientHeight &&
    !parents.includes(documentRoot)
  )
    parents.push(documentRoot);
  return parents;
}
function bounds(node: HTMLElement, includeLayoutViewport = false) {
  const viewport = window.visualViewport;
  let top = viewport?.offsetTop ?? 0;
  let bottom = top + (viewport?.height ?? window.innerHeight);
  if (includeLayoutViewport) bottom = Math.min(bottom, window.innerHeight);
  const rect = node.getBoundingClientRect();
  for (let parent = node.parentElement; parent; parent = parent.parentElement) {
    if (parent === document.scrollingElement) continue;
    if (
      /auto|scroll|overlay|hidden/.test(getComputedStyle(parent).overflowY) &&
      parent.clientHeight
    ) {
      const area = parent.getBoundingClientRect();
      top = Math.max(top, area.top + parent.clientTop);
      bottom = Math.min(
        bottom,
        area.top + parent.clientTop + parent.clientHeight,
      );
    }
  }
  for (const footer of document.querySelectorAll<HTMLElement>(
    '[data-operational-stage-footer], [data-payment-submit-dock="true"]',
  )) {
    const area = footer.getBoundingClientRect();
    if (
      visible(footer) &&
      area.top > top &&
      area.left < rect.right &&
      area.right > rect.left
    )
      bottom = Math.min(bottom, area.top);
  }
  return { top: top + margin, bottom: bottom - margin };
}

/** A financial field may need room even when its owner could not scroll yet. */
export function paymentFieldScrollOwner(field: HTMLElement) {
  for (let parent = field.parentElement; parent; parent = parent.parentElement)
    if (/auto|scroll|overlay/.test(getComputedStyle(parent).overflowY))
      return parent;
  return null;
}

/** The same clipping, footer and spacing rules, targeting the label and input. */
export function revealPaymentField(field: HTMLInputElement) {
  if (!visible(field) || field.disabled || field.readOnly) return false;
  const label = field.labels?.[0];
  let moved = false;
  for (const parent of scrollParents(field)) {
    const rect = field.getBoundingClientRect(),
      area = bounds(field, true);
    const labelTop = label?.getBoundingClientRect().top ?? rect.top;
    const top =
      rect.bottom - labelTop <= area.bottom - area.top
        ? Math.min(labelTop, rect.top)
        : rect.top;
    const delta =
      rect.bottom > area.bottom
        ? rect.bottom - area.bottom
        : top < area.top
          ? top - area.top
          : 0;
    const next = Math.max(
      0,
      Math.min(
        parent.scrollTop + delta,
        parent.scrollHeight - parent.clientHeight,
      ),
    );
    if (Math.abs(next - parent.scrollTop) > 0.5) {
      parent.scrollBy({ top: next - parent.scrollTop, behavior: "auto" });
      moved = true;
    }
  }
  return moved;
}

function targetTop(
  root: HTMLElement,
  button: DOMRect,
  available: { top: number; bottom: number },
) {
  const total = [
    ...root.querySelectorAll<HTMLElement>("[data-order-card-total]"),
  ]
    .filter(visible)
    .map((node) => node.getBoundingClientRect())
    .filter((rect) => rect.bottom <= button.top)
    .sort((a, b) => b.top - a.top)[0];
  return total && button.bottom - total.top <= available.bottom - available.top
    ? total.top
    : button.top;
}

/** Scroll only the remaining distance, within the real clipping/viewport bounds. */
export function revealOrderPrimaryAction(root: HTMLElement) {
  const button = action(root);
  if (!button) return false;
  const initial = button.getBoundingClientRect(),
    area = bounds(button);
  if (
    targetTop(root, initial, area) >= area.top &&
    initial.bottom <= area.bottom
  )
    return false;
  let moved = false;
  for (const parent of scrollParents(button)) {
    const rect = button.getBoundingClientRect(),
      available = bounds(button);
    const top = targetTop(root, rect, available);
    const delta =
      rect.bottom > available.bottom
        ? rect.bottom - available.bottom
        : top < available.top
          ? top - available.top
          : 0;
    const next = Math.max(
      0,
      Math.min(
        parent.scrollTop + delta,
        parent.scrollHeight - parent.clientHeight,
      ),
    );
    if (Math.abs(next - parent.scrollTop) > 0.5) {
      parent.scrollBy({ top: next - parent.scrollTop, behavior: "auto" });
      moved = true;
    }
  }
  return moved;
}

/** Start an opened card at its customer heading, including cards taller than the viewport. */
export function revealSearchedOrderCard(root: HTMLElement) {
  let moved = false;
  for (const parent of scrollParents(root)) {
    const rect = root.getBoundingClientRect(),
      available = bounds(root);
    const delta = rect.top - available.top;
    const next = Math.max(
      0,
      Math.min(
        parent.scrollTop + delta,
        parent.scrollHeight - parent.clientHeight,
      ),
    );
    if (Math.abs(next - parent.scrollTop) > 0.5) {
      parent.scrollBy({ top: next - parent.scrollTop, behavior: "auto" });
      moved = true;
    }
  }
  return moved;
}

const itemNode = (root: HTMLElement, key: string) =>
  [...root.querySelectorAll<HTMLElement>("[data-order-item-key]")].find(
    (node) =>
      node.dataset.orderItemKey === key &&
      node.getBoundingClientRect().height > 0,
  );

/** Capture before staging; run only after a confirmed save and the dialog has closed. */
export function captureOrderItemRemoval(
  root: HTMLElement,
  key: string,
  remaining: string[],
) {
  const rows = [
    ...root.querySelectorAll<HTMLElement>("[data-order-item-key]"),
  ].filter((node) => node.getBoundingClientRect().height > 0);
  const index = rows.findIndex((node) => node.dataset.orderItemKey === key);
  if (index < 0) return null;
  const survives = (node: HTMLElement) =>
    remaining.includes(node.dataset.orderItemKey ?? "");
  const next = rows.slice(index + 1).find(survives);
  const previous = rows.slice(0, index).reverse().find(survives);
  const target = next ?? previous;
  if (!target) return null;
  return {
    itemKey: target.dataset.orderItemKey!,
    top: (next ? rows[index] : target).getBoundingClientRect().top,
  };
}

function revealOrderItem(
  root: HTMLElement,
  target: { itemKey: string; top: number },
) {
  const node = itemNode(root, target.itemKey);
  if (!node) return false;
  let moved = false;
  for (const parent of scrollParents(node)) {
    const rect = node.getBoundingClientRect(),
      area = bounds(node);
    const wanted = Math.max(
      area.top,
      Math.min(
        target.top,
        area.bottom - Math.min(rect.height, area.bottom - area.top),
      ),
    );
    const next = Math.max(
      0,
      Math.min(
        parent.scrollTop + rect.top - wanted,
        parent.scrollHeight - parent.clientHeight,
      ),
    );
    if (Math.abs(next - parent.scrollTop) > 0.5) {
      parent.scrollBy({ top: next - parent.scrollTop, behavior: "auto" });
      moved = true;
    }
  }
  return moved;
}

/** Run after an explicit action, once close/focus/keyboard/layout have settled. */
export function scheduleOrderActionReveal(
  root: () => HTMLElement | null,
  referenceHeight = 0,
  options: {
    target?: "card" | { itemKey: string; top: number };
    onAligned?: () => void;
  } = {},
) {
  const started = performance.now();
  let frame = 0,
    stopped = false,
    stableSince = started,
    previous = "",
    aligned = false;
  const cancel = () => {
    stopped = true;
    cancelAnimationFrame(frame);
    for (const type of ["wheel", "touchstart", "keydown", "pointerdown"])
      window.removeEventListener(type, cancel, true);
  };
  const check = () => {
    if (stopped) return;
    const now = performance.now(),
      card = root(),
      button =
        card &&
        (options.target === "card"
          ? card
          : typeof options.target === "object"
            ? itemNode(card, options.target.itemKey)
            : action(card));
    if (
      now - started > (options.target === "card" ? 5000 : 3000) ||
      !card?.isConnected
    ) {
      cancel();
      return;
    }
    const dialog = [
      ...document.querySelectorAll<HTMLElement>('[role="dialog"]'),
    ].some((node) => visible(node) && !node.contains(card));
    const height = window.visualViewport?.height ?? window.innerHeight;
    const keyboardClosing =
      referenceHeight - height > 80 && now - started < 1200;
    const editable =
      document.activeElement instanceof HTMLElement &&
      visible(document.activeElement) &&
      document.activeElement.matches(
        "input, textarea, select, [contenteditable=true]",
      );
    const loading =
      options.target === "card" &&
      [
        ...card.querySelectorAll<HTMLElement>(
          '[aria-busy="true"], [role="status"]',
        ),
      ].some(visible);
    if (!button || dialog || keyboardClosing || editable || loading) {
      stableSince = now;
      previous = "";
    } else {
      const rect = button.getBoundingClientRect(),
        area = bounds(button);
      const signature = [
        rect.top,
        rect.bottom,
        area.top,
        area.bottom,
        height,
      ].join(":");
      if (signature !== previous) stableSince = now;
      previous = signature;
      if (now - stableSince >= 250) {
        const moved =
          options.target === "card"
            ? revealSearchedOrderCard(card)
            : typeof options.target === "object"
              ? revealOrderItem(card, options.target)
              : revealOrderPrimaryAction(card);
        if (!moved && !aligned) {
          aligned = true;
          options.onAligned?.();
        }
        // HTTP persistence and reactive queries can settle in separate frames.
        stableSince = now;
      }
    }
    frame = requestAnimationFrame(check);
  };
  for (const type of ["wheel", "touchstart", "keydown", "pointerdown"])
    window.addEventListener(type, cancel, true);
  frame = requestAnimationFrame(check);
  return cancel;
}

export function useOrderActionReveal() {
  const rootRef = useRef<HTMLElement | null>(null);
  const pending = useRef<(() => void) | null>(null);
  const viewport = useRef({ width: 0, height: 0 });
  useEffect(() => {
    const measure = () => {
      const width = window.innerWidth,
        height = window.visualViewport?.height ?? window.innerHeight;
      viewport.current = {
        width,
        height:
          width === viewport.current.width
            ? Math.max(height, viewport.current.height)
            : height,
      };
    };
    measure();
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    return () => {
      pending.current?.();
      window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
    };
  }, []);
  const cancelReveal = useCallback(() => {
    pending.current?.();
    pending.current = null;
  }, []);
  const revealPrimaryAction = useCallback(() => {
    cancelReveal();
    pending.current = scheduleOrderActionReveal(
      () => rootRef.current,
      viewport.current.height,
    );
  }, [cancelReveal]);
  const revealHeading = useCallback(() => {
    cancelReveal();
    pending.current = scheduleOrderActionReveal(
      () => rootRef.current,
      viewport.current.height,
      { target: "card" },
    );
  }, [cancelReveal]);
  const captureItemRemoval = useCallback(
    (key: string, remaining: string[]) => {
      const target =
        rootRef.current &&
        captureOrderItemRemoval(rootRef.current, key, remaining);
      return () => {
        cancelReveal();
        if (target)
          pending.current = scheduleOrderActionReveal(
            () => rootRef.current,
            viewport.current.height,
            { target },
          );
      };
    },
    [cancelReveal],
  );
  return {
    rootRef,
    revealPrimaryAction,
    revealHeading,
    captureItemRemoval,
    cancelReveal,
  };
}
