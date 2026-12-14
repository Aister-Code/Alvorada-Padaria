import { useState, type ReactNode } from "react";
import { OperationalNavigationContext } from "@/auth/operationalNavigation";
import { CorrectionOrderDestination } from "@/pages/operations/CorrectionOrderDestination";
import AttentionCenterPanel from "@/pages/dashboard/_components/AttentionCenterPanel";
import type { BasketOrder } from "@/convex/operations/basketContracts";
/// <reference types="vite/client" />
/* eslint-disable @typescript-eslint/no-explicit-any -- Interactive isolated test transport; no connection to real orders. */
import { createRoot } from "react-dom/client";
import { ConvexProvider, type ConvexReactClient } from "convex/react";
import { getFunctionName } from "convex/server";
import { MemoryRouter } from "react-router-dom";
import { DineInAdministration } from "@/pages/operations/DineInAdministration";
import CatalogPage from "@/pages/catalog/page";
import { ThemeProvider } from "next-themes";
import PresencialPage from "@/pages/presencial/page";
import { DispatchPage } from "@/pages/operations/DispatchPage";
import CatalogReceptionPage from "@/pages/catalog-reception/page";
import EncomendasPage from "@/pages/encomendas/page";
import { OperatorContext } from "@/auth/sessionCredential";
import { NativeChatProvider } from "@/pages/chat/NativeChatProvider";
import { CatalogOperationFeedbackProvider } from "@/components/providers/catalogOperationFeedback";
import { AdministrativeArrivalProvider } from "@/pages/dashboard/_components/AdministrativeArrivalPlacement";
import { OperationalViewport } from "@/pages/dashboard/_components/OperationalViewport";
import { OperationalReadingSurface } from "@/pages/dashboard/_components/OperationalReadingSurface";
import {
  OperatorAppearanceProvider,
  writeOperatorPreferences,
} from "@/components/providers/operatorAppearance";
import "/src/index.css";
const originalFetch = window.fetch.bind(window);
const params = new URLSearchParams(location.search);
const scenario = params.get("section") ?? "balcao";
localStorage.setItem(
  "alvorada_order_queue_view",
  params.get("view") === "list" ? "list" : "grid",
);
const previewOperatorId = `QA533-${params.get("scale") === "large" ? "large" : "normal"}`;
writeOperatorPreferences(previewOperatorId, {
  interfaceScale: params.get("scale") === "large" ? "large" : "normal",
});
async function transport(body: any) {
  const response = await originalFetch("/__qa533", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!result.ok) throw new Error(result.message);
  return result.value;
}
const session = await transport({
  kind: "start",
  origin: `${scenario === "catalog" ? "delivery" : scenario}:${params.get("case") ?? "before"}:${params.get("city") ?? "local"}`,
});
const meta533 = await transport({
  session,
  kind: "query",
  name: "__meta",
  args: { role: params.get("role") ?? "conference" },
});
if (scenario === "guest") {
  const url = new URL(location.href);
  url.searchParams.set("local", "a".repeat(64));
  history.replaceState(null, "", url);
  localStorage.setItem(
    "alvorada:consumo:v1:" + "a".repeat(64),
    (params.get("phone") === "2" ? "c" : "b").repeat(64),
  );
}
const queries = new Map<string, any>();
async function load(row: any) {
  if (row.loading) return;
  row.loading = true;
  try {
    row.value = await transport({
      session,
      kind: "query",
      name: row.name,
      args: row.args,
    });
    row.error = undefined;
  } catch (error) {
    row.error = error;
  } finally {
    row.loading = false;
    row.listeners.forEach((fn: () => void) => fn());
  }
}
async function mutation(name: string, args: any) {
  const value = await transport({ session, kind: "mutation", name, args });
  await Promise.all([...queries.values()].map(load));
  return value;
}
const client = {
  url: location.origin,
  watchQuery(ref: any, args: any) {
    const name = getFunctionName(ref),
      key = JSON.stringify([name, args]);
    let row = queries.get(key);
    if (!row) {
      row = {
        name,
        args,
        listeners: new Set(),
        value: undefined,
        error: undefined,
        loading: false,
      };
      queries.set(key, row);
      void load(row);
    }
    return {
      localQueryResult: () => {
        if (row.error) throw row.error;
        return row.value;
      },
      onUpdate: (fn: () => void) => {
        row.listeners.add(fn);
        return () => row.listeners.delete(fn);
      },
      journal: () => undefined,
    };
  },
  mutation: (ref: any, args: any) => mutation(getFunctionName(ref), args),
} as unknown as ConvexReactClient;
window.fetch = async (input, init) => {
  const url =
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : input.url;
  if (
    typeof init?.body === "string" &&
    (url.includes("/api/query") || url.includes("/api/mutation"))
  ) {
    const request = JSON.parse(init.body),
      args = request.args?.[0] ?? request.args;
    try {
      const value = url.includes("/api/mutation")
        ? await mutation(request.path, args)
        : await transport({ session, kind: "query", name: request.path, args });
      return new Response(
        JSON.stringify({
          status: "success",
          value: value ?? null,
          logLines: [],
        }),
        { headers: { "Content-Type": "application/json" } },
      );
    } catch (error) {
      return new Response(
        JSON.stringify({ status: "error", errorMessage: String(error) }),
        { headers: { "Content-Type": "application/json" } },
      );
    }
  }
  if ((init?.method ?? "GET") !== "GET")
    throw Error("Escrita real bloqueada na demonstração");
  return originalFetch(input, init);
};
document.documentElement.classList.toggle(
  "dark",
  params.get("theme") === "night",
);
function PreviewNavigation533({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<{
    unit: string;
    order: BasketOrder;
  } | null>(null);
  return (
    <OperationalNavigationContext.Provider
      value={{
        page: scenario,
        navigate: () => {},
        openCorrectedOrder: (unit, order) => setTarget({ unit, order }),
      }}
    >
      <div hidden={!!target} inert={!!target || undefined}>
        {children}
      </div>
      {target && (
        <CorrectionOrderDestination
          credential={meta533.credential}
          {...target}
          onBack={() => setTarget(null)}
        />
      )}
    </OperationalNavigationContext.Provider>
  );
}
const root = createRoot(document.getElementById("root")!);
root.render(
  <MemoryRouter>
    <ConvexProvider client={client}>
      <CatalogOperationFeedbackProvider>
        <OperatorContext.Provider
          value={{
            credential: meta533.credential,
            ready: true,
            operator: {
              operatorId: previewOperatorId,
              name: meta533.name,
              role: meta533.role,
              units: ["matriz"],
            },
            login: () => {},
            logout: async () => {},
          }}
        >
          <ThemeProvider
            attribute="class"
            forcedTheme={params.get("theme") === "night" ? "dark" : "light"}
          >
            <OperatorAppearanceProvider>
              <AdministrativeArrivalProvider>
                <NativeChatProvider>
                  <OperationalViewport notice={null}>
                    <OperationalReadingSurface
                      scale={
                        params.get("scale") === "large" ? "large" : undefined
                      }
                    >
                      <PreviewNavigation533>
                        {params.get("screen") === "corrections" ? (
                          <AttentionCenterPanel
                            open
                            onClose={() => {
                              location.href = location.href.replace(
                                "screen=corrections",
                                "screen=order",
                              );
                            }}
                            initialKey="correction:533"
                            initialUnit="matriz"
                            initialConferenceOrder={meta533.order}
                          />
                        ) : scenario === "guest" ? (
                          <CatalogPage />
                        ) : scenario === "settings" ? (
                          <DineInAdministration />
                        ) : scenario === "catalog" ||
                          scenario === "delivery" ? (
                          <CatalogReceptionPage
                            onBack={() => {}}
                            initialStage={
                              [
                                "ready",
                                "legacy",
                                "review",
                                "correction",
                                "issue",
                                "paper",
                                "pending",
                                "assigned",
                              ].includes(params.get("case") ?? "")
                                ? "ready"
                                : params.get("case") === "preparing"
                                  ? "preparing"
                                  : "received"
                            }
                          />
                        ) : scenario === "dispatch" ? (
                          <DispatchPage
                            onBack={() => {}}
                            mode={
                              params.get("role") === "courier"
                                ? "delivery"
                                : "atendimento"
                            }
                          />
                        ) : scenario === "encomenda" ? (
                          <EncomendasPage
                            onBack={() => {}}
                            initialStage={
                              params.get("case") === "preparing"
                                ? "preparing"
                                : "confirm"
                            }
                          />
                        ) : (
                          <PresencialPage
                            onBack={() => {}}
                            onStartSale={() => {}}
                            initialStage={
                              params.get("case") === "preparing"
                                ? "preparing"
                                : [
                                      "ready",
                                      "legacy",
                                      "review",
                                      "correction",
                                    ].includes(params.get("case") ?? "")
                                  ? "ready"
                                  : "open"
                            }
                            initialSection={
                              scenario === "mesa" ? "mesa" : "balcao"
                            }
                          />
                        )}
                      </PreviewNavigation533>
                    </OperationalReadingSurface>
                  </OperationalViewport>
                </NativeChatProvider>
              </AdministrativeArrivalProvider>
            </OperatorAppearanceProvider>
          </ThemeProvider>
        </OperatorContext.Provider>
      </CatalogOperationFeedbackProvider>
    </ConvexProvider>
  </MemoryRouter>,
);
if (import.meta.hot) import.meta.hot.dispose(() => root.unmount());
