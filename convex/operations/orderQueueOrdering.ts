import type { PaginationOptions } from "convex/server";
import { ConvexError, v } from "convex/values";
import type { Doc } from "../_generated/dataModel";

export const queueOrder = v.union(v.literal("arrival"), v.literal("number"));
export const deliveryQueueOrder = v.union(queueOrder, v.literal("distance"));

export type QueueKey = { sort: number; arrived: number; id: string };

export function pdvArrival(row: Doc<"pedidos">) {
  const opened = Date.parse(row.dataAbertura);
  return Number.isFinite(opened) ? opened : row._creationTime;
}

export function queueKey(id: string, arrived: number, number: unknown, byNumber: boolean): QueueKey {
  const numeric = Number(number);
  return {
    id,
    arrived,
    sort: byNumber ? (Number.isFinite(numeric) ? numeric : Number.MAX_SAFE_INTEGER) : arrived,
  };
}

function compare(a: QueueKey, b: QueueKey) {
  return a.sort - b.sort || a.arrived - b.arrived || a.id.localeCompare(b.id);
}

function readCursor(cursor?: string | null): QueueKey | null {
  if (!cursor) return null;
  try {
    const key = JSON.parse(cursor) as QueueKey;
    if (Number.isFinite(key.sort) && Number.isFinite(key.arrived) && typeof key.id === "string")
      return key;
  } catch {
    // Reject malformed cursors from a different queue or order.
  }
  throw new ConvexError("tracking_invalid_pagination");
}

export function orderedQueuePage<T extends QueueKey>(ranked: T[], options: PaginationOptions) {
  const { cursor, endCursor, numItems } = options;
  if (!Number.isSafeInteger(numItems) || numItems < 1 || numItems > 100)
    throw new ConvexError("tracking_invalid_pagination");
  const after = readCursor(cursor);
  const end = readCursor(endCursor);
  const remaining = ranked.sort(compare).filter(key => !after || compare(key, after) > 0);
  const page = end ? remaining.filter(key => compare(key, end) <= 0) : remaining.slice(0, numItems);
  const last = page.at(-1);
  return {
    page,
    isDone: remaining.length === page.length,
    continueCursor: endCursor ?? (last ? JSON.stringify({ id: last.id, arrived: last.arrived, sort: last.sort }) : ""),
  };
}
