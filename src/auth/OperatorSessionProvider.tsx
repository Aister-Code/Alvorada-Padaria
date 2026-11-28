import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery } from "convex/react";
import { ConvexHttpClient } from "convex/browser";
import { resolveConvexClientUrl } from "@/components/providers/convexUrl";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  OperatorContext,
  OperatorDelegationContext,
  newOperatorCredential,
  clearDelegatedSelection,
  readDelegatedSelection,
  writeDelegatedSelection,
  type DelegatedSelection,
  operatorDelegationApi,
  operatorSessionStorageKey,
  readOperatorCredential,
  saveOperatorCredential,
} from "./sessionCredential";

export function OperatorSessionProvider({ children }: { children: ReactNode }) {
  const [credential, setCredential] = useState(() =>
    readOperatorCredential(localStorage),
  );
  const currentCredential = useRef(credential);
  currentCredential.current = credential;
  const [client] = useState(
    () =>
      new ConvexHttpClient(
        resolveConvexClientUrl(
          import.meta.env.VITE_CONVEX_URL,
          import.meta.env.DEV,
          window.location.origin,
        ),
        { logger: false },
      ),
  );
  const [selectedUnit, setSelectedUnit] = useState<{
    owner: string;
    unit: string;
  } | null>(null);
  const [delegation, setDelegation] = useState<DelegatedSelection | null>(() => {
    const saved = readDelegatedSelection();
    if (saved && saved.owner === credential) return saved;
    if (saved) clearDelegatedSelection(saved.credential);
    return null;
  });
  const delegatedCredential =
    delegation?.owner === credential ? delegation.credential : null;
  const delegatedSession = useQuery(
    api.auth.sessions.read,
    delegatedCredential && credential
      ? { credential: delegatedCredential, parentCredential: credential }
      : "skip",
  );
  const session = useQuery(
    api.auth.sessions.read,
    credential ? { credential } : "skip",
  );
  const active =
    session && delegatedCredential ? delegatedSession?.delegation : undefined;
  const ownOperator = session?.operator;
  const preferredUnit =
    selectedUnit?.owner === credential ? selectedUnit.unit : undefined;
  const ownUnits = ownOperator?.units;
  const orderedUnits =
    preferredUnit && ownUnits?.includes(preferredUnit)
      ? [preferredUnit, ...ownUnits.filter((unit) => unit !== preferredUnit)]
      : ownUnits;

  useEffect(() => {
    if (delegatedCredential && delegatedSession === null) {
      clearDelegatedSelection(delegatedCredential);
      setDelegation((value) =>
        value?.credential === delegatedCredential ? null : value,
      );
    }
  }, [delegatedCredential, delegatedSession]);

  useEffect(() => {
    if (delegation && delegation.owner !== credential) {
      clearDelegatedSelection(delegation.credential);
      setDelegation((value) => value === delegation ? null : value);
    }
  }, [credential, delegation]);

  useEffect(() => {
    const restore = (event: StorageEvent) => {
      if (event.key === operatorSessionStorageKey || event.key === null) {
        const restored = readOperatorCredential(localStorage);
        currentCredential.current = restored;
        setCredential(restored);
      }
    };
    window.addEventListener("storage", restore);
    return () => window.removeEventListener("storage", restore);
  }, []);

  useEffect(() => {
    if (!credential || session === undefined) return;
    const invalidate = () => {
      // An old response/timer cannot clear a new login from another tab.
      try {
        if (readOperatorCredential(localStorage) === credential)
          localStorage.removeItem(operatorSessionStorageKey);
      } catch {
        /* A denied storage write cannot restore an invalid server session. */
      }
      setCredential((current) => (current === credential ? null : current));
      if (currentCredential.current === credential) currentCredential.current = null;
    };
    if (session === null) {
      invalidate();
      return;
    }
    const timer = window.setTimeout(
      invalidate,
      Math.max(0, session.expiresAt - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [credential, session]);

  const login = (value: string) => {
    saveOperatorCredential(localStorage, value);
    clearDelegatedSelection();
    setDelegation(null);
    currentCredential.current = value;
    setCredential(value);
  };
  const logout = async () => {
    if (!credential) return;
    // Direct HTTP fails on network loss instead of queuing a delayed logout.
    await client.mutation(api.auth.sessions.revoke, { credential });
    try {
      if (readOperatorCredential(localStorage) === credential)
        localStorage.removeItem(operatorSessionStorageKey);
    } catch {
      /* Revocation is already confirmed; clear memory even if storage is blocked. */
    }
    setCredential((current) => (current === credential ? null : current));
    if (currentCredential.current === credential) currentCredential.current = null;
    if (delegatedCredential) clearDelegatedSelection(delegatedCredential);
    setDelegation((value) => value?.owner === credential ? null : value);
  };
  const stop = async () => {
    if (!delegatedCredential) return;
    await client.mutation(api.auth.sessions.revoke, {
      credential: delegatedCredential,
    });
    clearDelegatedSelection(delegatedCredential);
    setDelegation((value) =>
      value?.credential === delegatedCredential ? null : value,
    );
  };
  const start = async (unit: string, target: Id<"operators">) => {
    if (!credential || delegatedCredential) return;
    const token = newOperatorCredential(crypto);
    await client.mutation(operatorDelegationApi.start, {
      credential,
      unit,
      target,
      delegatedCredential: token,
    });
    if (currentCredential.current !== credential) {
      await client.mutation(api.auth.sessions.revoke, { credential: token });
      return;
    }
    const selection = { owner: credential, credential: token };
    writeDelegatedSelection(selection);
    setDelegation(selection);
  };
  const changeUnit = (unit: string) => {
    if (credential && !active && unit !== "*" && ownUnits?.includes(unit))
      setSelectedUnit({ owner: credential, unit });
  };
  return (
    <OperatorDelegationContext.Provider
      value={{ active, changeUnit, start, stop }}
    >
      <OperatorContext.Provider
        value={{
          operator:
            credential && ownOperator
              ? active && delegatedSession
                ? delegatedSession.operator
                : { ...ownOperator, units: orderedUnits ?? ownOperator.units }
              : null,
          credential: active ? delegatedCredential : credential,
          ready:
            (!credential || session !== undefined) &&
            (!delegatedCredential || delegatedSession !== undefined),
          login,
          logout,
        }}
      >
        {children}
      </OperatorContext.Provider>
    </OperatorDelegationContext.Provider>
  );
}
