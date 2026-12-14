import type { Id } from "../_generated/dataModel";
import { groupPendingEntries, pendingClosed, type PendingEntry } from "./pendingQueue";

export const attentionGroups = ["orders", "delivery", "cash", "team", "catalog"] as const;
export type AttentionGroup = typeof attentionGroups[number];
export type AttentionFilter = "open" | "urgent" | "waiting";

export type AttentionEntry = PendingEntry & {
  waiting?: boolean;
  action?:
    | { kind: "courier"; id: Id<"operators">; version: number }
    | { kind: "route" }
    | { kind: "terminal"; id: Id<"paymentTerminals"> }
    | { kind: "printer"; pendingJobs: number }
    | { kind: "difference"; shiftId: Id<"cashShifts">; differenceId: string; expected: number; counted: number; lines: { label: string; cents: number }[] }
    | { kind: "cashTransfer"; shiftId: Id<"cashShifts">; destination: "handoff" | "safe"; cents: number }
    | { kind: "receivable"; clientId: Id<"clientRegistrations">; accountKey: string; cents: number };
};

export function isShiftAttention(entry: PendingEntry) {
  return !(entry.source === "catalog" && entry.area === "catalogo") &&
    (entry.kind !== "notice" && entry.kind !== "result" || Boolean(entry.conferenceDifference));
}

export function attentionGroup(entry: AttentionEntry): AttentionGroup {
  if (entry.source === "delivery_pending") return "delivery";
  if (entry.source === "refund" || entry.area === "financeiro" || entry.financialAuthorization) return "cash";
  if (entry.taskId || entry.resetId || ["agenda", "return", "pin"].includes(entry.source)) return "team";
  if (entry.order || ["correction", "fulfillment", "cancellation", "authorization"].includes(entry.source)) return "orders";
  if (entry.source === "catalog" || entry.area === "catalogo" || entry.responsibleSectorLabel === "Estoque") return "catalog";
  if (entry.area === "pedidos" || (entry.area === "producao" && entry.kind === "issue")) return "orders";
  return entry.area === "acessos" && entry.kind === "issue" ? "catalog" : "team";
}

export function projectAttention(
  rows: AttentionEntry[],
  group: AttentionGroup | undefined,
  filter: AttentionFilter,
  limit: number,
  offset = 0,
  shiftOnly = false,
) {
  const ordered = [...new Map(rows.map(row => [row.key, row])).values()]
    .sort((a, b) => a.priority - b.priority || b.date.localeCompare(a.date) || a.key.localeCompare(b.key));
  const open = ordered.filter(row => !pendingClosed(row));
  const grouped: AttentionEntry[] = groupPendingEntries(open, ordered);
  const visible = grouped.filter(row =>
    filter === "open" || (filter === "urgent" ? row.priority === 0 : row.waiting ?? !row.canAct));
  const counts = { orders: 0, delivery: 0, cash: 0, team: 0, catalog: 0 };
  const visibleGroup = (row: AttentionEntry) => {
    const area = attentionGroup(row);
    return shiftOnly && area === "catalog" ? "team" : area;
  };
  for (const row of visible) counts[visibleGroup(row)]++;
  const selected = group ? visible.filter(row => visibleGroup(row) === group) : [];
  const first = Math.min(offset, Math.floor(Math.max(0, selected.length - 1) / limit) * limit);
  return { total: grouped.length, filtered: visible.length, counts,
    page: selected.slice(first, first + limit), offset: first, hasMore: selected.length > first + limit };
}
