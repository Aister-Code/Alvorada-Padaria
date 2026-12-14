import { useEffect, useMemo, useRef, useState } from "react";
import { readLocalDraft, removeLocalDraft, writeLocalDraft, type LocalDraft, type LocalDraftScope } from "@/lib/localDrafts";

type State<T> = {
  key: string;
  ready: boolean;
  record?: LocalDraft<T>;
  status: "empty" | "saving" | "saved" | "unavailable";
};

export function useOperationalDraft<T>(unit: string, operatorId: string, context: LocalDraftScope["context"], target: string) {
  const scope = useMemo<LocalDraftScope>(
    () => ({ unit, operatorId, context, target }),
    [unit, operatorId, context, target],
  );
  const key = JSON.stringify(scope);
  const available = Boolean(operatorId && target) && typeof indexedDB !== "undefined";
  const empty: State<T> = { key, ready: !available, status: "empty" };
  const [state, setState] = useState<State<T>>(empty);
  const activeKey = useRef(key);
  const inMemory = useRef(new Map<string, LocalDraft<T>>());
  const writes = useRef(new Map<string, Promise<boolean>>());
  const current = state.key === key ? state : empty;

  useEffect(() => {
    activeKey.current = key;
    if (!available) return;
    let active = true;
    void readLocalDraft<T>(scope).then((loaded) => {
      if (!active || writes.current.has(key)) return;
      if (loaded) inMemory.current.set(key, loaded);
      setState({ key, ready: true, record: loaded, status: loaded ? "saved" : "empty" });
    }, () => {
      if (active) setState({ key, ready: true, status: "unavailable" });
    });
    return () => { active = false; };
  }, [available, key, scope]);

  function save(value: T, originVersion: string, id: string = Array.from(
    globalThis.crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0"),
  ).join("")) {
    const record = { id, originVersion, value };
    if (!available) return { id, saved: Promise.resolve(false) };
    inMemory.current.set(key, record);
    setState({ key, ready: true, record, status: "saving" });
    const saved = (writes.current.get(key) ?? Promise.resolve(true))
      .then(() => writeLocalDraft(scope, record))
      .then(() => true, () => false);
    writes.current.set(key, saved);
    void saved.then((ok) => {
      if (writes.current.get(key) === saved) writes.current.delete(key);
      if (activeKey.current === key && inMemory.current.get(key)?.id === id) {
        setState({ key, ready: true, record, status: ok ? "saved" : "unavailable" });
      }
    });
    return { id, saved };
  }

  async function clear(id = inMemory.current.get(key)?.id) {
    if (!id || !available) return;
    await writes.current.get(key);
    try {
      await removeLocalDraft(scope, id);
    } catch {
      if (activeKey.current === key) {
        setState({ key, ready: true, record: inMemory.current.get(key), status: "unavailable" });
      }
      return;
    }
    if (inMemory.current.get(key)?.id === id) {
      inMemory.current.delete(key);
      if (activeKey.current === key) setState({ key, ready: true, status: "empty" });
    }
  }

  return { ...current, save, clear };
}

export function useSaleDraft<T>(unit: string, operatorId: string, target: string) {
  return useOperationalDraft<T>(unit, operatorId, "pedido", target);
}
