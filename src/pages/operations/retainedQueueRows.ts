/** Preserve the consultation's place, never its old commercial facts. */
export function retainedQueueRows<T>(
  rows: readonly T[],
  keyOf: (row: T) => string,
  selection?: {
    key: string;
    row: T | null;
    position: number;
    ownsPage: boolean;
    current: T | null | undefined;
  } | null,
): T[] {
  if (!selection) return [...rows];
  const { key, row, position, ownsPage, current } = selection;
  const visible = rows.filter((item) => ownsPage || keyOf(item) !== key);
  if (!ownsPage) return visible;
  if (current === null || (current && keyOf(current) !== key))
    return visible.filter((item) => keyOf(item) !== key);
  const existing = visible.findIndex((item) => keyOf(item) === key);
  const selected = current ?? (existing >= 0 ? visible[existing] : row);
  if (!selected) return visible;
  if (existing >= 0) visible[existing] = selected;
  else
    visible.splice(
      Math.max(0, Math.min(position, visible.length)),
      0,
      selected,
    );
  return visible;
}
