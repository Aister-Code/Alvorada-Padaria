import { OperationalNavigationContext } from "@/auth/operationalNavigation";
import { OperationalAttentionSource } from "@/pages/dashboard/_components/OperationalAttention";
import { OperationalDialog } from "@/pages/dashboard/_components/OperationalDialog";
import AttentionCenterPanel from "@/pages/dashboard/_components/AttentionCenterPanel";
/// <reference types="vite/client" />
/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated test transport, never connected to store records. */
import { useState, useMemo } from "react";
import { createRoot } from "react-dom/client";
import { ConvexProvider, type ConvexReactClient } from "convex/react";
import { getFunctionName } from "convex/server";
import { MemoryRouter } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import DashboardPage from "@/pages/dashboard/page";
import CatalogReceptionPage from "@/pages/catalog-reception/page";
import PresencialPage from "@/pages/presencial/page";
import EncomendasPage from "@/pages/encomendas/page";
import ClientesPage from "@/pages/clientes/page";
import UsuariosPage from "@/pages/dashboard/usuarios/page";
import VendaPage from "@/pages/venda/page";
import CaixaPage from "@/pages/caixa/page";
import PriceListPage from "@/pages/price-list/page";
import type { PriceSelection } from "@/pages/price-list/selection";
import type { OrderDestination } from "@/pages/dashboard/_lib/orderNavigation";
import type { EncomendaStage } from "@/convex/encomendas/contracts";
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
const scenario = "manager";
localStorage.setItem(
  "alvorada_order_queue_view",
  params.get("view") === "list" ? "list" : "grid",
);
const previewOperatorId = `QA537-${params.get("scale") === "large" ? "large" : "normal"}`;
writeOperatorPreferences(previewOperatorId, {
  interfaceScale: params.get("scale") === "large" ? "large" : "normal",
});
async function transport(body: any) {
  const response = await originalFetch("/__qa537", {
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
function ManagerPreview() {
  const [page, setPage] = useState(
    (
      {
        delivery: "delivery",
        balcao: "presencial",
        mesa: "mesas",
        encomenda: "encomendas",
      } as Record<string, string>
    )[params.get("section") ?? ""] ?? "dashboard",
  );
  const [destination, setDestination] = useState<OrderDestination | null>(null);
  const [encomendaStage, setEncomendaStage] =
    useState<EncomendaStage>("confirm");
  const [priceSelection, setPriceSelection] = useState<PriceSelection>();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [selected, setSelected] = useState("");
  const back = () => setPage("dashboard");
  const navigate = (next: string) => {
    setHistoryOpen(false);
    setDestination(null);
    setPage(next);
  };
  const startSale = (selection?: PriceSelection) => {
    setPriceSelection(selection);
    setPage("venda");
  };
  const notices = useMemo(
    () => [
      ...[
        "Autorizar alteração do pedido #000025",
        "Conferir solicitação do pedido #000026",
      ].map((title, index) => ({
        key: "qa536-urgent-" + index,
        fingerprint: "1",
        level: "urgent" as const,
        title,
        foreground: false,
        open: () => setSelected(title),
      })),
      {
        key: "qa536-correction",
        fingerprint: "1",
        level: "pending" as const,
        group: "correction" as const,
        count: 3,
        title: "3 pedidos",
        foreground: false,
        open: () => setSelected("A corrigir · 3 pedidos"),
      },
      ...[
        "Conferir item do pedido #000024",
        "Conferir recebimento do pedido #000028",
      ].map((title, index) => ({
        key: "qa536-pending-" + index,
        fingerprint: "1",
        level: "pending" as const,
        title,
        foreground: false,
        open: () => setSelected(title),
      })),
      {
        key: "qa536-info",
        fingerprint: "1",
        level: "informative" as const,
        title: "Resultado recebido",
        foreground: false,
        open: () => setSelected("Resultado recebido"),
      },
    ],
    [],
  );
  return (
    <OperationalNavigationContext.Provider
      value={{ page, navigate, openHistory: () => setHistoryOpen(true) }}
    >
      <div className="h-full">
        <OperationalAttentionSource items={notices} />
        {historyOpen ? (
          <AttentionCenterPanel
            open
            initialUnit="matriz"
            onClose={() => setHistoryOpen(false)}
          />
        ) : (
          <>
            {page === "dashboard" && (
              <DashboardPage
                operator={operator}
                onLogout={() => location.reload()}
                onNavigate={navigate}
                onOpenOrders={(next) => {
                  setDestination(next);
                  setPage(
                    next.origin === "catalog" ? "delivery" : "presencial",
                  );
                }}
                onOpenEncomendas={(next) => {
                  setEncomendaStage(next ?? "confirm");
                  setPage("encomendas");
                }}
              />
            )}
            {page === "delivery" && (
              <CatalogReceptionPage
                key={JSON.stringify(destination)}
                onBack={back}
                initialStage={
                  destination?.origin === "catalog"
                    ? destination.stage
                    : "received"
                }
              />
            )}
            {(page === "presencial" || page === "mesas") && (
              <PresencialPage
                key={JSON.stringify([page, destination])}
                onBack={back}
                onStartSale={() => startSale()}
                initialView={page === "mesas" ? "mesa" : "balcao"}
                initialStage={
                  destination?.origin === "presencial"
                    ? destination.stage
                    : undefined
                }
                initialSection={
                  destination?.origin === "presencial"
                    ? destination.section
                    : undefined
                }
              />
            )}
            {page === "encomendas" && (
              <EncomendasPage onBack={back} initialStage={encomendaStage} />
            )}
            {page === "clientes" && (
              <ClientesPage operator={operator} onBack={back} />
            )}
            {page === "usuarios" && (
              <UsuariosPage operator={operator} onBack={back} />
            )}
            {page === "venda" && (
              <VendaPage
                operator={operator}
                onBack={back}
                initialSelection={priceSelection}
              />
            )}
            {page === "caixa" && (
              <CaixaPage operator={operator} onBack={back} />
            )}
            {page === "precos" && (
              <PriceListPage onBack={back} onStartSale={startSale} />
            )}
          </>
        )}
        {selected && (
          <OperationalDialog
            open
            title="Ocorrência da demonstração"
            onClose={() => setSelected("")}
          >
            <p>{selected}</p>
          </OperationalDialog>
        )}
      </div>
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
                    <ManagerPreview />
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
