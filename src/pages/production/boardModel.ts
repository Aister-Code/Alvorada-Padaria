import type { BoardItem } from "@/convex/production/board";

export function anchoredPage(
  items: BoardItem[],
  anchor: string | null,
  size: 2 | 4,
) {
  const index = Math.max(
    0,
    items.findIndex((item) => item.id === anchor),
  );
  return {
    index,
    items: items.slice(index, index + size),
    previous: items[Math.max(0, index - size)]?.id ?? null,
    next: items[index + size]?.id ?? null,
  };
}
export function customizationPresent(item: BoardItem) {
  return Boolean(
    item.product.note ||
    item.product.border ||
    item.product.size ||
    item.product.sections.length,
  );
}
export function horizontalSwipe(
  start: { x: number; y: number },
  end: { x: number; y: number },
) {
  const dx = end.x - start.x,
    dy = end.y - start.y;
  return Math.abs(dx) >= 60 && Math.abs(dx) > Math.abs(dy) * 1.5
    ? dx < 0
      ? "next"
      : "previous"
    : null;
}
