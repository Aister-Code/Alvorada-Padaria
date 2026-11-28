/** DEC523: stable identity accents, independent of list order, status or logged-in operator. */
export const orderAttendantPalette = [
  { light: "#1d4ed8", dark: "#93c5fd" },
  { light: "#6d28d9", dark: "#c4b5fd" },
  { light: "#0f766e", dark: "#5eead4" },
  { light: "#92400e", dark: "#fcd34d" },
  { light: "#a21caf", dark: "#f0abfc" },
  { light: "#4338ca", dark: "#a5b4fc" },
  { light: "#9f1239", dark: "#fda4af" },
  { light: "#334155", dark: "#cbd5e1" },
] as const;

export function orderAttendantColor(id?: string) {
  const key = id?.trim();
  if (!key) return undefined;
  let hash = 0;
  for (const character of key)
    hash = (Math.imul(hash, 31) + character.charCodeAt(0)) >>> 0;
  return orderAttendantPalette[hash % orderAttendantPalette.length];
}
