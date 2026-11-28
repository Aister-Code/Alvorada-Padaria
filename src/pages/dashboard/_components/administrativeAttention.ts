import type { CentralNotification } from "@/convex/administration/contracts";
import { operationalReasonLabel } from "@/convex/operations/reasonMediaContracts";

export function notificationOrderKey(entry: CentralNotification) {
  const order = entry.order;
  return order?.kind === "catalog"
    ? `catalog:${order.requestId}`
    : order?.kind === "presencial"
      ? `presencial:${order.pedidoId}`
      : null;
}

export function routineInformation(entry: CentralNotification) {
  return (
    (entry.kind === "notice" || entry.kind === "result") &&
    !entry.conferenceDifference &&
    !entry.requiresAuthorization
  );
}

/** Mirrors remain available in order history, not as a second action in the list. */
export function attentionWithoutMirrors(entries: CentralNotification[]) {
  const correctionOrders = new Set(
    entries
      .filter((e) => e.source === "correction")
      .map(notificationOrderKey)
      .filter(Boolean),
  );
  const taskOrders = new Set(
    entries
      .filter((e) => e.source === "correction" || e.source === "fulfillment")
      .map(notificationOrderKey)
      .filter(Boolean),
  );
  return entries.filter((entry) => {
    const order = notificationOrderKey(entry);
    if (
      order &&
      entry.source === "fulfillment" &&
      entry.status === "correction_pending" &&
      correctionOrders.has(order)
    )
      return false;
    if (
      order &&
      entry.source === "result" &&
      entry.key.startsWith("fulfillment-result:") &&
      taskOrders.has(order)
    )
      return false;
    return true;
  });
}

/** Presentation only. Every original correction and its authorization remains in the source. */
export function summarizeAttention(entries: CentralNotification[]) {
  const seen = new Set<string>();
  return attentionWithoutMirrors(entries).filter((entry) => {
    const order = notificationOrderKey(entry);
    if (entry.source !== "correction" || !order) return true;
    // Identical copy is one access to the canonical queue, not one resolved issue.
    // Awaiting authorization and actionable correction are different next steps.
    const reason = operationalReasonLabel(
      entry.correctionReason?.trim() || entry.note?.trim() || entry.title,
    )
      .trim()
      .replace(/\s+/g, " ")
      .toLocaleLowerCase("pt-BR");
    const key = JSON.stringify([
      order,
      reason,
      entry.status ?? "",
      Boolean(entry.requiresAuthorization),
      entry.responsibleSectorLabel ?? "",
    ]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export type AttentionPresentationRow = {
  entry: CentralNotification;
  members: CentralNotification[];
};

/** DEC435: one order-level action, with every original occurrence kept for tracking. */
export function groupCorrectionPresentation(entries: CentralNotification[]) {
  const rows: AttentionPresentationRow[] = [];
  const sameAction = new Map<string, AttentionPresentationRow>();
  for (const entry of attentionWithoutMirrors(entries)) {
    const order = notificationOrderKey(entry);
    if (entry.source !== "correction" || !order) {
      rows.push({ entry, members: [entry] });
      continue;
    }
    const reason = operationalReasonLabel(
      entry.correctionReason?.trim() || entry.note?.trim() || entry.title,
    )
      .trim()
      .replace(/\s+/g, " ")
      .toLocaleLowerCase("pt-BR");
    const key = JSON.stringify([
      order,
      reason,
      "open-correction",
      entry.status ?? "",
      Boolean(entry.requiresAuthorization),
    ]);
    const current = sameAction.get(key);
    if (current) current.members.push(entry);
    else {
      const row = { entry, members: [entry] };
      rows.push(row);
      sameAction.set(key, row);
    }
  }
  return rows;
}

export function authorizationQueue(entries: CentralNotification[]) {
  return entries
    .filter((e) => e.requiresAuthorization)
    .sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key));
}
