/** Shared matching for operational names. Never rewrite identifiers or stored text. */
export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .trim()
    .replace(/\s+/g, " ");
}

function wordDistance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i),
    earlier: number[] = [];
  for (let i = 1; i <= a.length; i++) {
    const current = new Array<number>(b.length + 1).fill(limit + 1);
    current[0] = i;
    for (
      let j = Math.max(1, i - limit);
      j <= Math.min(b.length, i + limit);
      j++
    ) {
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        current[j] = Math.min(current[j], earlier[j - 2] + 1);
    }
    earlier = previous;
    previous = current;
  }
  return previous[b.length];
}

export const OTHER_NAME_MATCH_RANK = 100;
export type NameSearchPhase = "direct" | "similar" | "other";

export function nameSearchPhase(rank: number): NameSearchPhase {
  return rank <= 1
    ? "direct"
    : rank >= OTHER_NAME_MATCH_RANK
      ? "other"
      : "similar";
}

/** A short, imperfect formation may resemble a window inside a longer name. */
function nameFragmentMatch(term: string, word: string) {
  if (
    term.length < 3 ||
    word.length < 4 ||
    word.length > 64 ||
    /\d/.test(term + word)
  )
    return null;
  let best: { edits: number; similarity: number; score: number } | null = null;
  for (let start = 0; start < word.length - 1; start++) {
    for (
      let length = Math.max(2, term.length - 1);
      length <= term.length + 1 && start + length <= word.length;
      length++
    ) {
      const edits = wordDistance(term, word.slice(start, start + length), 2);
      const similarity = 1 - edits / Math.max(term.length, length);
      if (edits > 2 || similarity < 0.5) continue;
      const score = edits + (1 - similarity) / 4;
      if (!best || score < best.score) best = { edits, similarity, score };
    }
  }
  return best;
}

/** Lower ranks are more direct; null means unrelated. Numeric tokens are never fuzzy. */
export function rankNameMatch(name: string, query: string): number | null {
  const text = normalizeSearchText(name),
    needle = normalizeSearchText(query);
  if (!needle) return null;
  if (text.includes(needle)) return text.startsWith(needle) ? 0 : 1;
  const words = text.split(/[^a-z0-9]+/).filter(Boolean),
    terms = needle.split(/[^a-z0-9]+/).filter(Boolean);
  if (!terms.length || terms.length > 8 || terms.some((t) => t.length > 64))
    return null;
  const used = new Set<number>();
  let editsTotal = 0,
    similarityTotal = 0,
    other = false,
    fragment = false;
  for (const term of terms) {
    let best = Infinity,
      index = -1,
      bestEdits = 0,
      bestSimilarity = 1,
      bestOther = false,
      bestFragment = false;
    for (let i = 0; i < words.length; i++) {
      if (used.has(i)) continue;
      const word = words[i];
      let distance = Infinity;
      let similarity = 1;
      let weaker = false;
      let partial = false;
      if (word.includes(term)) distance = 0;
      else if (
        term.length >= 4 &&
        word.length <= 64 &&
        !/\d/.test(term + word)
      ) {
        const limit = term.length >= 5 ? 3 : 2;
        const edits = wordDistance(term, word, limit);
        similarity = 1 - edits / Math.max(term.length, word.length);
        if (edits <= 2 && similarity >= 0.6) distance = edits;
        else if (term.length >= 5 && edits <= 3 && similarity >= 0.5) {
          distance = edits;
          weaker = true;
        }
      }
      if (!Number.isFinite(distance)) {
        const match = nameFragmentMatch(term, word);
        if (match) {
          distance = match.edits;
          similarity = match.similarity;
          weaker = true;
          partial = true;
        }
      }
      const score =
        (weaker ? OTHER_NAME_MATCH_RANK : 0) +
        (partial ? 50 : 0) +
        distance +
        (1 - similarity) / 4;
      if (score < best) {
        best = score;
        index = i;
        bestEdits = distance;
        bestSimilarity = similarity;
        bestOther = weaker;
        bestFragment = partial;
      }
    }
    if (index < 0) return null;
    used.add(index);
    editsTotal += bestEdits;
    similarityTotal += bestSimilarity;
    other ||= bestOther;
    fragment ||= bestFragment;
  }
  return (
    (other ? OTHER_NAME_MATCH_RANK : 0) +
    (fragment ? 50 : 0) +
    2 +
    editsTotal +
    (1 - similarityTotal / terms.length) / 4
  );
}

/** Existing descriptions/categories stay literal; spelling tolerance applies to the name only. */
export function rankNameOrLiteralMatch(
  name: string,
  query: string,
  literalText = "",
): number | null {
  const needle = normalizeSearchText(query);
  if (!needle) return 0;
  const rank = rankNameMatch(name, query);
  return normalizeSearchText(literalText).includes(needle)
    ? Math.min(rank ?? 1, 1)
    : rank;
}

/** Stable order within the loaded candidates; callers retain their own pagination. */
export function nameSearchGroups<T>(
  rows: readonly T[],
  rank: (row: T) => number | null,
) {
  const ranked = rows
    .map((row, index) => ({ row, index, rank: rank(row) ?? 0 }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index);
  return (["direct", "similar", "other"] as const)
    .map((phase) => ({
      phase,
      rows: ranked
        .filter((entry) => nameSearchPhase(entry.rank) === phase)
        .map((entry) => entry.row),
    }))
    .filter((group) => group.rows.length > 0);
}
