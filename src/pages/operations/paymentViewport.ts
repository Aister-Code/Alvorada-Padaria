import { revealSearchedOrderCard } from "../catalog/_components/useOrderActionReveal";

/** Follow keyboard viewport changes only for this confirmed receipt, without focusing its next input. */
export function revealPaymentStart(node: HTMLElement) {
  const active = document.activeElement;
  if (
    active instanceof HTMLElement &&
    (node.closest('[role="dialog"]') ?? node.parentElement)?.contains(active)
  )
    active.blur();
  const layer = node.closest<HTMLElement>("[data-payment-page]");
  const dialog = node.closest<HTMLElement>('[role="dialog"]');
  const align = () => {
    if (!node.isConnected) return;
    if (layer || dialog) {
      for (
        let parent = node.parentElement;
        parent;
        parent = parent.parentElement
      ) {
        if (/auto|scroll|overlay/.test(getComputedStyle(parent).overflowY))
          parent.scrollTop = 0;
        if (parent === (layer ?? dialog)) break;
      }
      const outer = layer ?? dialog;
      if (outer) outer.scrollTop = 0;
    } else if (node.parentElement) {
      revealSearchedOrderCard(
        node.closest<HTMLElement>('section[aria-label="Pagamento"]') ??
          node.parentElement,
      );
    }
  };
  let first = 0,
    second = 0;
  first = requestAnimationFrame(() => {
    first = 0;
    second = requestAnimationFrame(align);
  });
  const visual = window.visualViewport;
  const resize = () => {
    cancelAnimationFrame(second);
    second = requestAnimationFrame(align);
  };
  visual?.addEventListener("resize", resize);
  visual?.addEventListener("scroll", resize);
  const timer = window.setTimeout(cleanup, 900);
  function cleanup() {
    cancelAnimationFrame(first);
    cancelAnimationFrame(second);
    visual?.removeEventListener("resize", resize);
    visual?.removeEventListener("scroll", resize);
    window.clearTimeout(timer);
  }
  return cleanup;
}
