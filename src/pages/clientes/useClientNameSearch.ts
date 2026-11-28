import { usePaginatedQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { normalizeSearchText, rankNameMatch } from "@/convex/textSearch";
import type { ClientSummary } from "./clientRequests";

/** Each confidence band owns a native cursor; weaker matches never skip earlier pages. */
export function useClientNameSearch(
  args: { credential: string; unit: string; search: string } | null,
  initialNumItems: number,
) {
  const names = Boolean(args && /[a-z]/.test(normalizeSearchText(args.search)));
  const direct = usePaginatedQuery(
    api.clients.manage.list,
    args ? { ...args, ...(names ? { match: "direct" as const } : {}) } : "skip",
    { initialNumItems },
  );
  const directDone = direct.status === "Exhausted";
  const similar = usePaginatedQuery(
    api.clients.manage.list,
    args && names && directDone
      ? { ...args, match: "similar" as const }
      : "skip",
    { initialNumItems },
  );
  const similarDone = directDone && (!names || similar.status === "Exhausted");
  const other = usePaginatedQuery(
    api.clients.manage.list,
    args && names && similarDone
      ? { ...args, match: "other" as const }
      : "skip",
    { initialNumItems },
  );
  const current =
    !names || !directDone ? direct : !similarDone ? similar : other;
  const directIds = new Set(direct.results.map((row) => row._id));
  const rank = (row: ClientSummary) => {
    const value = rankNameMatch(row.name, args?.search ?? "");
    return directIds.has(row._id) ? Math.min(value ?? 0, 1) : (value ?? 0);
  };
  const results = [
    ...new Map(
      [
        ...direct.results,
        ...(names && directDone ? similar.results : []),
        ...(names && similarDone ? other.results : []),
      ].map((row) => [row._id, row]),
    ).values(),
  ].sort((a, b) => rank(a) - rank(b) || a.code - b.code);
  return { results, status: current.status, loadMore: current.loadMore, rank };
}
