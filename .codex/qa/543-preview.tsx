/// <reference types="vite/client" />
/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated test transport, never connected to store records. */
import { createRoot } from "react-dom/client";
import { ConvexProvider, type ConvexReactClient } from "convex/react";
import { getFunctionName } from "convex/server";
import { MemoryRouter } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import PresencialPage from "@/pages/presencial/page";
import CatalogReceptionPage from "@/pages/catalog-reception/page";
import { OperatorContext } from "@/auth/sessionCredential";
import { NativeChatProvider } from "@/pages/chat/NativeChatProvider";
import { CatalogOperationFeedbackProvider } from "@/components/providers/catalogOperationFeedback";
import { AdministrativeArrivalProvider } from "@/pages/dashboard/_components/AdministrativeArrivalPlacement";
import { OperationalViewport } from "@/pages/dashboard/_components/OperationalViewport";
import {
  OperatorAppearanceProvider,
  writeOperatorPreferences,
} from "@/components/providers/operatorAppearance";
import "/src/index.css";
const originalFetch = window.fetch.bind(window);
const params = new URLSearchParams(location.search);
const scenario = params.get("section") ?? "delivery";
localStorage.setItem(
  "alvorada_order_queue_view",
  params.get("view") === "list" ? "list" : "grid",
);
const previewOperatorId = `QA543-${params.get("scale") === "large" ? "large" : "normal"}`;
writeOperatorPreferences(previewOperatorId, {
  interfaceScale: params.get("scale") === "large" ? "large" : "normal",
});
async function transport(body: any) {
  const response = await originalFetch("/__qa542", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!result.ok) throw new Error(result.message);
  return result.value;
}
document.getElementById("root")!.textContent =
  "Preparando dados da conferência…";
const session = await transport({
  kind: "start",
  origin: `${scenario === "catalog" ? "delivery" : scenario}:${params.get("case") ?? "before"}:${params.get("city") ?? "local"}`,
});
document.getElementById("root")!.textContent = "Abrindo conferência…";
const meta535 = await transport({
  session,
  kind: "query",
  name: "__meta",
  args: { role: params.get("role") ?? "conference" },
});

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

const operator = {
  operatorId: previewOperatorId,
  name: meta535.name,
  role: meta535.role,
  units: ["matriz"],
};

const root = createRoot(document.getElementById("root")!);
root.render(
  <MemoryRouter>
    <ConvexProvider client={client}>
      <CatalogOperationFeedbackProvider>
        <OperatorContext.Provider
          value={{
            credential: meta535.credential,
            ready: true,
            operator,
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
                    {scenario === "balcao" ? (
                      <PresencialPage
                        onBack={() => {}}
                        onStartSale={() => {}}
                        initialSection="balcao"
                        initialStage="open"
                      />
                    ) : (
                      <CatalogReceptionPage
                        onBack={() => {}}
                        initialQueue={
                          params.get("stage") === "received"
                            ? "received"
                            : params.get("stage") === "ready"
                              ? "ready"
                              : "delivery"
                        }
                      />
                    )}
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
