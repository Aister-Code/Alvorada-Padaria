import { useCallback, useEffect, useState } from "react";
import type { ModuleSnapshot } from "./navigationApi";
type Revisions = Record<string, string>;
const eventName = "alvorada-module-viewed";
function load(key: string): Revisions | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    if (!value || typeof value !== "object" || Array.isArray(value))
      return null;
    return Object.fromEntries(
      Object.entries(value).filter(
        ([id, revision]) => id.length < 200 && typeof revision === "string",
      ),
    );
  } catch {
    return null;
  }
}
function save(key: string, revisions: Revisions) {
  try {
    localStorage.setItem(key, JSON.stringify(revisions));
  } catch {
    /* Persistence is optional; the current session still works. */
  }
  window.dispatchEvent(
    new CustomEvent(eventName, { detail: { key, revisions } }),
  );
}
export function countModuleNovelty(
  snapshot: ModuleSnapshot | undefined,
  seen: Revisions | null,
) {
  return !snapshot || seen === null
    ? 0
    : snapshot.tokens.filter((token) => seen[token.key] !== token.revision)
        .length;
}
/** Local novelty is separate from native task completion, read receipts and authorizations. */
export function useModuleNovelty(
  owner: string,
  snapshot: ModuleSnapshot | undefined,
) {
  const key = `alvorada_module_viewed_v1:${owner}`;
  const [record, setRecord] = useState<{ key: string; seen: Revisions | null }>(
    () => ({ key, seen: load(key) }),
  );
  const seen = record.key === key ? record.seen : load(key);
  const encoded = snapshot ? JSON.stringify(snapshot.tokens) : null;
  useEffect(() => {
    if (!encoded || load(key) !== null) return;
    // Establish history once; an initial subscription is not a burst of arrivals.
    const initial = Object.fromEntries(
      (JSON.parse(encoded) as ModuleSnapshot["tokens"]).map((token) => [
        token.key,
        token.revision,
      ]),
    );
    save(key, initial);
    setRecord({ key, seen: initial });
  }, [key, encoded]);
  useEffect(() => {
    const refresh = () => setRecord({ key, seen: load(key) });
    const local = (event: Event) => {
      if ((event as CustomEvent<{ key: string }>).detail?.key === key)
        refresh();
    };
    const storage = (event: StorageEvent) => {
      if (event.key === key || event.key === null) refresh();
    };
    window.addEventListener(eventName, local);
    window.addEventListener("storage", storage);
    return () => {
      window.removeEventListener(eventName, local);
      window.removeEventListener("storage", storage);
    };
  }, [key]);
  const observe = useCallback(() => {
    if (!encoded) return;
    // The click captures only these revisions; a later subscription stays new.
    const revisions = Object.fromEntries(
      (JSON.parse(encoded) as ModuleSnapshot["tokens"]).map((token) => [
        token.key,
        token.revision,
      ]),
    );
    save(key, revisions);
    setRecord({ key, seen: revisions });
  }, [encoded, key]);
  return { newCount: countModuleNovelty(snapshot, seen), observe };
}
