/* eslint-disable react-refresh/only-export-components -- Shared appearance context and storage adapter. */
import {
  createContext,
  useContext,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import { useLocation } from "react-router-dom";
import { useOperatorAccess } from "@/auth/sessionCredential";
import type { InterfaceScale } from "@/pages/dashboard/_components/InterfaceScalePopover";

const preferenceEvent = "alvorada-preferences-changed";
export const interfaceScaleFactors = {
  small: "0.94",
  normal: "1",
  large: "1.08",
} as const;
export const operatorPreferencesKey = (id: string) =>
  `alvorada_operator_preferences_${id}`;
export function writeOperatorPreferences(id: string, patch: object) {
  const key = operatorPreferencesKey(id);
  let previous: Record<string, unknown> = {};
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "{}");
    if (value && typeof value === "object" && !Array.isArray(value))
      previous = value;
  } catch {
    /* A malformed preference must not block the controls. */
  }
  localStorage.setItem(key, JSON.stringify({ ...previous, ...patch }));
  window.dispatchEvent(new Event(preferenceEvent));
}
function readScale(id: string): InterfaceScale {
  try {
    const value = JSON.parse(
      localStorage.getItem(operatorPreferencesKey(id)) ?? "{}",
    ).interfaceScale;
    return value === "small" || value === "large" ? value : "normal";
  } catch {
    return "normal";
  }
}
function subscribe(listener: () => void) {
  window.addEventListener(preferenceEvent, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(preferenceEvent, listener);
    window.removeEventListener("storage", listener);
  };
}
type Appearance = {
  scale: InterfaceScale;
  setScale: (scale: InterfaceScale) => void;
  showPageGuide: boolean;
  setPageGuide: (visible: boolean) => void;
};
const AppearanceContext = createContext<Appearance | null>(null);
export const useOperatorAppearance = () => useContext(AppearanceContext);
export function OperatorAppearanceProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { operator } = useOperatorAccess();
  const { pathname } = useLocation();
  const id = operator?.operatorId ?? "guest";
  const scale = useSyncExternalStore(
    subscribe,
    () => readScale(id),
    () => "normal" as const,
  );
  const showPageGuide = useSyncExternalStore(subscribe, () => {
    try {
      return JSON.parse(localStorage.getItem(operatorPreferencesKey(id)) ?? "{}")?.showPageGuide !== false;
    } catch {
      return true;
    }
  }, () => true);
  const publicCatalog = ["/cardapio", "/catalogo"].includes(
    pathname.replace(/\/+$/, ""),
  );
  const value = publicCatalog
    ? null
    : {
        scale,
        showPageGuide,
        setPageGuide: (visible: boolean) =>
          writeOperatorPreferences(id, { showPageGuide: visible }),
        setScale: (next: InterfaceScale) =>
          writeOperatorPreferences(id, { interfaceScale: next }),
      };
  return (
    <AppearanceContext.Provider value={value}>
      <div
        style={
          value
            ? ({
                "--rvl-font-scale": interfaceScaleFactors[scale],
                "--rvl-card-scale": scale === "small" ? "0.92" : "1",
                "--rvl-space-scale":
                  scale === "small" ? "0.92" : scale === "large" ? "0.9" : "1",
              } as CSSProperties)
            : undefined
        }
      >
        {children}
      </div>
    </AppearanceContext.Provider>
  );
}
