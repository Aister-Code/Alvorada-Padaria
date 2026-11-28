import {
  useCallback,
  useLayoutEffect,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type RefObject,
  type UIEvent,
} from "react";

export const catalogCategoryPrimaryRailClassName =
  "-my-0.5 flex min-w-0 items-center justify-between gap-x-1 overflow-x-auto overscroll-x-contain py-0.5 scrollbar-hide [&>button]:shrink-0";
export const catalogCategorySecondaryRailClassName =
  "-my-0.5 flex min-w-0 items-center justify-between gap-x-2 overflow-x-auto overscroll-x-contain py-0.5 scrollbar-hide [&>button]:shrink-0";

type CategoryRailEdges = { start: boolean; end: boolean };

function categoryRailMask(edges: CategoryRailEdges) {
  if (!edges.start && !edges.end) return undefined;
  return `linear-gradient(to right, ${
    edges.start ? "transparent 0px, black 12px" : "black 0px"
  }, ${edges.end ? "black calc(100% - 12px), transparent 100%" : "black 100%"})`;
}

function revealCategoryButton(rail: HTMLDivElement, button: HTMLButtonElement) {
  if (rail.clientWidth <= 0) return;
  const maximum = Math.max(0, rail.scrollWidth - rail.clientWidth);
  if (!maximum) return;
  const viewport = rail.getBoundingClientRect();
  const bounds = button.getBoundingClientRect();
  const leftEdge = viewport.left + (rail.scrollLeft > 1 ? 12 : 0);
  const rightEdge = viewport.right - (rail.scrollLeft < maximum - 1 ? 12 : 0);
  const offset =
    bounds.left < leftEdge
      ? bounds.left - leftEdge
      : bounds.right > rightEdge
        ? bounds.right - rightEdge
        : 0;
  const left = Math.min(maximum, Math.max(0, rail.scrollLeft + offset));
  if (Math.abs(left - rail.scrollLeft) > 0.5)
    rail.scrollTo({ left, behavior: "auto" });
}

function navigateCategoryRail(event: KeyboardEvent<HTMLDivElement>) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  const rail = event.currentTarget;
  const buttons = Array.from(
    rail.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"),
  );
  const index = buttons.indexOf(event.target as HTMLButtonElement);
  if (index < 0) return;
  event.preventDefault();
  const next =
    event.key === "Home"
      ? 0
      : event.key === "End"
        ? buttons.length - 1
        : Math.max(
            0,
            Math.min(
              buttons.length - 1,
              index + (event.key === "ArrowRight" ? 1 : -1),
            ),
          );
  buttons[next]?.focus({ preventScroll: true });
  if (buttons[next]) revealCategoryButton(rail, buttons[next]);
}

/** Shared presentation only: category selection and page scrolling stay with callers. */
export function useCatalogCategoryRail({
  railRef,
  activeKey,
  expanded,
  visible,
  items,
}: {
  railRef: RefObject<HTMLDivElement | null>;
  activeKey: string;
  expanded: boolean;
  visible: boolean;
  items: readonly unknown[];
}) {
  const [edges, setEdges] = useState<CategoryRailEdges>({
    start: false,
    end: false,
  });
  const updateEdges = useCallback((rail: HTMLDivElement) => {
    const next = {
      start: rail.scrollLeft > 1,
      end: rail.scrollWidth - rail.clientWidth - rail.scrollLeft > 1,
    };
    setEdges((previous) =>
      previous.start === next.start && previous.end === next.end
        ? previous
        : next,
    );
  }, []);
  useLayoutEffect(() => {
    if (!visible) return;
    const rail = railRef.current;
    if (!rail) return;
    const refresh = () => {
      const active = rail.querySelector<HTMLButtonElement>(
        '[aria-pressed="true"]',
      );
      if (active) revealCategoryButton(rail, active);
      updateEdges(rail);
    };
    refresh();
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(refresh);
    observer?.observe(rail);
    window.addEventListener("resize", refresh);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", refresh);
    };
  }, [railRef, activeKey, expanded, visible, items, updateEdges]);

  return {
    style: { maskImage: categoryRailMask(edges) },
    onScroll: (event: UIEvent<HTMLDivElement>) =>
      updateEdges(event.currentTarget),
    onFocusCapture: (event: FocusEvent<HTMLDivElement>) => {
      if (event.target instanceof HTMLButtonElement)
        revealCategoryButton(event.currentTarget, event.target);
    },
    onKeyDown: navigateCategoryRail,
  };
}
