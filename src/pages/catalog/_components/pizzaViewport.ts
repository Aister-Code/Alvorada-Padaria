// Use the actual scroll surface, visual viewport and dock (including safe area).
export function pizzaVisibleBounds(
  container: HTMLElement,
  dock?: Element | null,
  bottomInset = 16,
) {
  const rect = container.getBoundingClientRect();
  const viewport = window.visualViewport;
  const top = Math.max(rect.top, viewport?.offsetTop ?? 0);
  let bottom = Math.min(
    rect.bottom,
    (viewport?.offsetTop ?? 0) + (viewport?.height ?? window.innerHeight),
  );
  const dockRect = dock?.getBoundingClientRect();
  if (dockRect && dockRect.height > 0 && dockRect.bottom > top)
    bottom = Math.min(bottom, dockRect.top);
  return { top: top + 12, bottom: bottom - bottomInset };
}

export function revealPizzaTarget(
  container: HTMLElement,
  target: HTMLElement,
  dock?: Element | null,
  behavior: ScrollBehavior = "smooth",
  align: "nearest" | "start" | "center" | "end" = "nearest",
  bottomInset?: number,
) {
  const bounds = pizzaVisibleBounds(container, dock, bottomInset);
  const rect = target.getBoundingClientRect();
  let delta = 0;
  if (align === "start") delta = rect.top - bounds.top;
  else if (align === "end") delta = rect.bottom - bounds.bottom;
  else if (align === "center" && rect.height <= bounds.bottom - bounds.top)
    delta = (rect.top + rect.bottom - bounds.top - bounds.bottom) / 2;
  else if (rect.bottom > bounds.bottom) delta = rect.bottom - bounds.bottom;
  else if (rect.top < bounds.top) delta = rect.top - bounds.top;
  const top = Math.max(
    0,
    Math.min(
      container.scrollHeight - container.clientHeight,
      container.scrollTop + delta,
    ),
  );
  container.scrollTo({ top, behavior });
}

// Start guidance only after the revealed field stops moving and is visible.
export function afterPizzaScrollSettles(
  container: HTMLElement,
  target: HTMLElement,
  dock: Element | null,
  onVisible: () => void,
  bottomInset?: number,
) {
  let frame = 0,
    previousTop: number | undefined,
    stable = 0,
    attempts = 0;
  const check = () => {
    const rect = target.getBoundingClientRect();
    const bounds = pizzaVisibleBounds(container, dock, bottomInset);
    stable =
      previousTop !== undefined && Math.abs(rect.top - previousTop) < 0.5
        ? stable + 1
        : 0;
    previousTop = rect.top;
    if (
      stable >= 4 &&
      rect.top >= bounds.top - 1 &&
      rect.bottom <= bounds.bottom + 1
    ) {
      onVisible();
      return;
    }
    if (++attempts < 120) frame = window.requestAnimationFrame(check);
  };
  frame = window.requestAnimationFrame(check);
  return () => window.cancelAnimationFrame(frame);
}
