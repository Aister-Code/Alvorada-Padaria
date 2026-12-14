import { createContext, useContext } from "react";
import { anyApi, type ApiFromModules } from "convex/server";

type Operator = {
  operatorId: string;
  name: string;
  role: string;
  units: string[];
  functionsByUnit?: import("@/convex/production/functions").UnitFunctions[];
};
type Access = {
  operator: Operator | null;
  credential: string | null;
  ready: boolean;
  login: (credential: string) => void;
  logout: () => Promise<void>;
};
export const OperatorContext = createContext<Access | null>(null);

export const operatorDelegationApi = (
  anyApi as unknown as ApiFromModules<{
    "auth/delegation": typeof import("@/convex/auth/delegation");
  }>
).auth.delegation;

export const OperatorDelegationContext = createContext<{
  active?: { actorName: string; unit: string; access: "Consultar" | "Operar" };
  changeUnit: (unit: string) => void;
  start: (
    unit: string,
    target: import("@/convex/_generated/dataModel").Id<"operators">,
  ) => Promise<void>;
  stop: () => Promise<void>;
} | null>(null);

export const operatorSessionStorageKey = "alvorada_operator_session";
export const operatorDelegationStorageKey = "alvorada_operator_delegation";
export type DelegatedSelection = { owner: string; credential: string };

export function readDelegatedSelection(): DelegatedSelection | null {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(operatorDelegationStorageKey) ?? "null");
    if (saved?.version === 1 && typeof saved.owner === "string" &&
        typeof saved.credential === "string" && /^[a-f0-9]{64}$/.test(saved.owner) &&
        /^[a-f0-9]{64}$/.test(saved.credential))
      return { owner: saved.owner, credential: saved.credential };
  } catch { /* Storage may be disabled for this tab. */ }
  return null;
}

export function writeDelegatedSelection(value: DelegatedSelection) {
  try {
    window.sessionStorage.setItem(operatorDelegationStorageKey, JSON.stringify({ version: 1, ...value }));
  } catch { /* The active selection remains available in memory. */ }
}

export function clearDelegatedSelection(credential?: string) {
  try {
    if (credential === undefined || readDelegatedSelection()?.credential === credential)
      window.sessionStorage.removeItem(operatorDelegationStorageKey);
  } catch { /* Revocation and in-memory cleanup still apply. */ }
}

export function newOperatorCredential(
  random: Pick<Crypto, "getRandomValues">,
): string {
  return Array.from(random.getRandomValues(new Uint8Array(32)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export function readOperatorCredential(
  storage: Pick<Storage, "getItem">,
): string | null {
  try {
    const saved = JSON.parse(
      storage.getItem(operatorSessionStorageKey) ?? "null",
    );
    return saved?.version === 1 &&
      typeof saved.credential === "string" &&
      /^[a-f0-9]{64}$/.test(saved.credential)
      ? saved.credential
      : null;
  } catch {
    return null;
  }
}

export function saveOperatorCredential(
  storage: Pick<Storage, "setItem">,
  credential: string,
) {
  if (!/^[a-f0-9]{64}$/.test(credential))
    throw new Error("invalid_operator_credential");
  storage.setItem(
    operatorSessionStorageKey,
    JSON.stringify({ version: 1, credential }),
  );
}

export function useOperatorAccess(): Access {
  const access = useContext(OperatorContext);
  if (!access) throw new Error("operator_provider_required");
  return access;
}
