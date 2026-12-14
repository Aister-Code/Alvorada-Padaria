type ItemSection = {
  label?: string | null;
  removals: readonly string[];
  additions: readonly string[];
};

/** Presentation metadata only; the persisted/editable note remains plain text. */
export type OrderItemNotePart = {
  text: string;
  label?: string;
  context?: string;
};

export function orderItemNotePartText(part: OrderItemNotePart) {
  return `${part.context ? `${part.context} · ` : ""}${part.label ? `${part.label} ` : ""}${part.text}`;
}

export function orderItemNotePresentation(
  parts: readonly (OrderItemNotePart | string | null | undefined)[],
) {
  const seen = new Set<string>();
  const noteParts: OrderItemNotePart[] = [];
  for (const part of parts) {
    if (!part) continue;
    const detail = typeof part === "string" ? { text: part } : part;
    const text = orderItemNotePartText(detail);
    if (!text || seen.has(text)) continue;
    seen.add(text);
    noteParts.push(detail);
  }
  return { note: [...seen].join(" · "), noteParts };
}

/** A generic category is already named by its choices; keep actual group/half names. */
export function orderItemSectionHeading(section: ItemSection) {
  const label = section.label?.trim() ?? "";
  const normalized = label
    .replace(/:\s*$/, "")
    .trim()
    .toLocaleLowerCase("pt-BR");
  if (
    (section.removals.length > 0 && normalized === "retiradas") ||
    (section.additions.length > 0 && normalized === "adicionais")
  )
    return null;
  return label || null;
}

/** The same semantic headings are used by flat receipts and detailed cards. */
export function orderItemSectionParts(
  section: ItemSection,
): OrderItemNotePart[] {
  const heading = orderItemSectionHeading(section);
  const context = heading ?? undefined;
  return [
    section.removals.length
      ? { context, label: "Retiradas:", text: section.removals.join(", ") }
      : null,
    section.additions.length
      ? { context, label: "Adicionais:", text: section.additions.join(", ") }
      : null,
  ].filter((part) => part !== null);
}

export function orderItemSectionLines(section: ItemSection) {
  return orderItemSectionParts(section).map(orderItemNotePartText);
}
