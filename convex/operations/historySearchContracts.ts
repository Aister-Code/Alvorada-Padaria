import { v } from "convex/values";
import type {
  OrderSearchEntry,
  OrderSearchScope,
} from "./orderSearchContracts";

export const historySources = [
  "created",
  "native",
  "catalog",
  "accepted",
  "preparation",
  "finance",
  "conference",
  "changes",
  "corrections",
  "returns",
  "basket",
  "dispatch",
] as const;
export type HistorySource = (typeof historySources)[number];
export const historySource = v.union(
  ...historySources.map((value) => v.literal(value)),
);
export const historyScope = { credential: v.string(), unit: v.string() };
export const historyFilters = {
  search: v.string(),
  from: v.optional(v.number()),
  to: v.optional(v.number()),
};
export type HistoryFilters = { search: string; from?: number; to?: number };
export type HistorySearchRow = {
  id: string;
  at: number;
  action: string;
  actor: string;
  entry: OrderSearchEntry;
  scope: OrderSearchScope;
  modality: string;
};
export type HistoryPage = {
  page: { rows: HistorySearchRow[]; watermark: number | null }[];
  isDone: boolean;
  continueCursor: string;
};
export type HistoryStream = {
  rows: HistorySearchRow[];
  done: boolean;
  loading: boolean;
  watermark: number | null;
};

/** Only publish rows above every unfinished stream's watermark. Ties must finish first. */
export function mergeHistoryStreams(streams: readonly HistoryStream[]) {
  const floor = Math.max(
    -Infinity,
    ...streams.filter((s) => !s.done).map((s) => s.watermark ?? Infinity),
  );
  const byOrder = new Map<string, HistorySearchRow>();
  for (const row of streams
    .flatMap((s) => s.rows)
    .sort((a, b) => b.at - a.at || a.id.localeCompare(b.id))) {
    if (row.at <= floor || byOrder.has(row.entry.key)) continue;
    byOrder.set(row.entry.key, row);
  }
  return { rows: [...byOrder.values()], floor };
}
