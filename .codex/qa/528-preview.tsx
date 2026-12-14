import { OrderConferenceBoard } from "@/pages/operations/OrderConferenceBoard";
import { CashChangeHandoff } from "@/pages/operations/CashChangeHandoff";
import { ConferenceIdentity } from "@/pages/operations/ConferenceIdentity";
import { DispatchControl } from "@/pages/operations/DispatchPanel";
import { OrderFinancialHistory } from "@/pages/operations/OrderFinancialHistory";
import { InlineOrderSection } from "@/pages/catalog/_components/InlineOrderSection";
/// <reference types="vite/client" />
/* eslint-disable @typescript-eslint/no-explicit-any -- Interactive isolated test transport; no connection to real orders. */
import { createRoot } from "react-dom/client";
import { ConvexProvider, type ConvexReactClient } from "convex/react";
import { getFunctionName } from "convex/server";
import { MemoryRouter } from "react-router-dom";

import { ThemeProvider } from "next-themes";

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
const previewOperatorId = `QA528-${params.get("scale") === "large" ? "large" : "normal"}`;
writeOperatorPreferences(previewOperatorId, {
  interfaceScale: params.get("scale") === "large" ? "large" : "normal",
});
async function transport(body: any) {
  const response = await originalFetch("/__qa528", {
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
  group: params.get("group") ?? "principal",
  origin: `${scenario === "catalog" ? "delivery" : scenario}:${params.get("case") ?? "before"}:${params.get("timing") ?? "none"}`,
});
const preview = await transport({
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
const refresh = setInterval(() => {
  void Promise.all(
    [...queries.values()].filter((row) => row.listeners.size > 0).map(load),
  );
}, 5000);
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
const root = createRoot(document.getElementById("root")!);
root.render(
  <MemoryRouter>
    <ConvexProvider client={client}>
      <CatalogOperationFeedbackProvider>
        <OperatorContext.Provider
          value={{
            credential: preview.credential,
            ready: true,
            operator: {
              operatorId: previewOperatorId,
              name: preview.name,
              role: preview.role,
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
                      <main className="mx-auto max-w-2xl space-y-4 p-3">
                        <p className="text-sm text-muted-foreground">
                          Demonstração em memória · {preview.name} ·{" "}
                          {preview.role}
                        </p>
                        {params.get("role") === "cashier" ? (
                          <>
                            <h1 className="text-2xl font-extrabold">
                              Caixa · Troco para entrega
                            </h1>
                            <ConferenceIdentity
                              customer="Ana · Demonstração"
                              number="#000024"
                              reviewer={{ id: "002", name: "Ruth" }}
                            />
                            <CashChangeHandoff
                              credential={preview.credential}
                              unit="matriz"
                              order={preview.order}
                            />
                            <InlineOrderSection title="Histórico">
                              <OrderFinancialHistory
                                scope={{
                                  credential: preview.credential,
                                  unit: "matriz",
                                  mode: "caixa",
                                }}
                                order={preview.order}
                              />
                            </InlineOrderSection>
                          </>
                        ) : params.get("role") === "courier" ? (
                          <>
                            <h1 className="text-2xl font-extrabold">
                              Entregas · Recebimento
                            </h1>
                            <ConferenceIdentity
                              customer="Ana · Demonstração"
                              number="#000024"
                              reviewer={{ id: "002", name: "Ruth" }}
                            />
                            <DispatchControl
                              credential={preview.credential}
                              unit="matriz"
                              order={preview.order}
                              showChanges={false}
                              showProgress={false}
                              showPayment={false}
                            />
                          </>
                        ) : (
                          <>
                            <h1 className="text-2xl font-extrabold">
                              Conferência · Delivery
                            </h1>
                            <OrderConferenceBoard
                              credential={preview.credential}
                              unit="matriz"
                              initialOrder={preview.order}
                            />
                          </>
                        )}
                      </main>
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
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    clearInterval(refresh);
    root.unmount();
  });
