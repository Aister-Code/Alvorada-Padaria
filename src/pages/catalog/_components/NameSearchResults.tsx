import type { ReactNode } from "react";
import { nameSearchGroups } from "@/convex/textSearch";
import { catalogSectionTitleClassName } from "./CatalogChoicePrimitives";

/** All name searches reuse their original rows and the same weaker-match heading. */
export function NameSearchResults<T>({
  rows,
  rank,
  children,
}: {
  rows: readonly T[];
  rank: (row: T) => number | null;
  children: (rows: T[]) => ReactNode;
}) {
  const groups = nameSearchGroups(rows, rank);
  const primary = groups
    .filter((group) => group.phase !== "other")
    .flatMap((group) => group.rows);
  const other = groups.find((group) => group.phase === "other")?.rows ?? [];
  return (
    <>
      {primary.length > 0 && children(primary)}
      {other.length > 0 && (
        <section aria-label="Outras aproximações" className="space-y-2">
          <h2 className={catalogSectionTitleClassName}>Outras aproximações</h2>
          {children(other)}
        </section>
      )}
    </>
  );
}
