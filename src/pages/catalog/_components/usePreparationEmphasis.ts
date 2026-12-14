import { useLayoutEffect, useRef } from "react";
import "./orderCardSurfaces.css";

const targetSelector = "[data-preparation-emphasis-text], [data-preparation-recipe-label]";

function textRows(element: HTMLElement) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const rows: number[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim()) continue;
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) {
      const center = rect.top + rect.height / 2;
      if (rect.width && !rows.some(row => Math.abs(row - center) < 3)) rows.push(center);
    }
  }
  return rows.length;
}

function measure(element: HTMLElement) {
  const { width, height } = element.getBoundingClientRect();
  return { width, height, rows: textRows(element), overflow: element.scrollWidth > element.clientWidth + 1 };
}

/** Increase the size inside the existing line box, with a fallback for narrow labels. */
export function usePreparationEmphasis<T extends HTMLElement>(enabled = true, selector = targetSelector) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const root = ref.current;
    if (!enabled || !root) return;
    const targets = Array.from(root.querySelectorAll<HTMLElement>(selector));
    if (!targets.length) return;
    const clear = () => {
      for (const target of targets) {
        delete target.dataset.preparationEmphasis;
        target.style.removeProperty("--preparation-emphasis-size");
        target.style.removeProperty("--preparation-emphasis-line-height");
      }
    };
    const apply = () => {
      clear();
      if (!root.getClientRects().length || !document.createRange().getClientRects) return;
      const rows = [...new Set(targets.map(target => {
        let row = target.parentElement ?? root;
        while (row !== root && getComputedStyle(row).display === "inline") row = row.parentElement ?? root;
        return row;
      }))];
      const baseline = rows.map(measure);
      const height = root.getBoundingClientRect().height;
      for (const target of targets) {
        const style = getComputedStyle(target);
        target.style.setProperty("--preparation-emphasis-size", `${parseFloat(style.fontSize) + 1}px`);
        target.style.setProperty("--preparation-emphasis-line-height", style.lineHeight);
        for (const effort of ["size", "weight", "tone"]) {
          target.dataset.preparationEmphasis = effort;
          if (root.getBoundingClientRect().height === height && rows.every((row, index) => {
            const next = measure(row);
            const before = baseline[index];
            return next.rows === before.rows && next.width === before.width &&
              next.height === before.height && (!next.overflow || before.overflow);
          })) break;
        }
      }
    };
    apply();
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(apply);
    observer?.observe(root);
    document.fonts?.addEventListener("loadingdone", apply);
    return () => {
      observer?.disconnect();
      document.fonts?.removeEventListener("loadingdone", apply);
      clear();
    };
  });
  return ref;
}
