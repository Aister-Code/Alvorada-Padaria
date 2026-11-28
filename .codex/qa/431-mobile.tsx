import React from "react";
import { createRoot } from "react-dom/client";
import { ConvexProvider, type ConvexReactClient } from "convex/react";
import { getFunctionName } from "convex/server";
import "/src/index.css";
import { CatalogReadingSurface } from "/src/pages/catalog/page";
import ManagerSummary from "/src/pages/dashboard/_components/ManagerSummary";
import { EncomendaSummary } from "/src/pages/encomendas/EncomendaSummary";
import DashboardHeader from "/src/pages/dashboard/_components/DashboardHeader";
import { ManagerPendingCard } from "/src/pages/dashboard/_components/ManagerPendingPanel";
import { OperatorContext } from "/src/auth/sessionCredential";

// Presentation-only query double: no connection, credential, write or real customer.
const context = {
  available: true,
  orders: [
    { orderKey: "catalog:qa431", deliveryQueue: "received", status: "pending" },
  ],
};
const emptyPage = { page: [], isDone: true, continueCursor: "" };
const preorder = {
  today: 1,
  tomorrow: 0,
  upcoming: 0,
  limited: false,
  orders: [],
  counts: { confirm: 1, scheduled: 0, preparing: 0, ready: 0, completed: 0 },
};
const client = {
  watchQuery(ref: Parameters<typeof getFunctionName>[0]) {
    const name = getFunctionName(ref);
    const value =
      name === "chat/native:context"
        ? context
        : name === "operations/stageConversations:available"
          ? true
          : name === "operations/stageConversations:page"
            ? emptyPage
            : name === "encomendas/orders:summary"
              ? preorder
              : name === "operations/manualChannels:read"
                ? {
                    share: true,
                    catalogUrl: "https://example.invalid/catalogo",
                  }
                : name === "production/stations:access"
                  ? { manager: true, stations: ["separacao"] }
                  : undefined;
    return {
      localQueryResult: () => value,
      onUpdate: () => () => {},
      journal: () => undefined,
    };
  },
  mutation: () => {
    throw new Error("Writes are disabled in QA431");
  },
} as unknown as ConvexReactClient;
const result = {
  catalog: {
    recebido: 2,
    aceito: 0,
    emPreparo: 1,
    pronto: 2,
    entrega: 1,
    concluido: 0,
    limited: false,
    available: true,
  },
  presencial: {
    aberto: 1,
    emPreparo: 0,
    pronto: 0,
    entregue: 0,
    concluido: 0,
    limited: false,
  },
  balcao: {
    aberto: 1,
    emPreparo: 0,
    pronto: 0,
    entregue: 0,
    concluido: 0,
    limited: false,
  },
  mesas: {
    aberto: 1,
    emPreparo: 0,
    pronto: 0,
    entregue: 0,
    concluido: 0,
    limited: false,
  },
};
const params = new URLSearchParams(location.search);
const night = params.get("night") === "1";
const scale = params.get("scale") ?? "1";
const operatorName = params.get("name") ?? "Ruth";
const interfaceScale =
  scale === "1.08" ? "large" : scale === "0.94" ? "small" : "normal";
document.documentElement.classList.toggle("dark", night);
function Fixture() {
  return (
    <ConvexProvider client={client}>
      <OperatorContext.Provider
        value={{
          operator: {
            operatorId: "qa431-illustrative",
            name: operatorName,
            role: "proprietaria",
            units: ["matriz"],
          },
          credential: "qa431-no-session",
          ready: true,
          login: () => {},
          logout: async () => {},
        }}
      >
        <CatalogReadingSurface scaleFactor={scale}>
          <div className="min-h-screen bg-[#f9faf6] text-[#24261f] dark:bg-[#161a18] dark:text-[#f1f3ec]">
            <DashboardHeader
              operatorName={operatorName}
              role="proprietaria"
              unit="matriz"
              compactMargins
              interfaceScale={interfaceScale}
              onInterfaceScaleChange={() => {}}
              onLogout={() => {}}
              onOpenAgenda={() => {}}
              onOpenAttention={() => {}}
              attentionCount={0}
            />
            <main className="p-3">
              <ManagerSummary
                result={result}
                onOpenOrders={() => {}}
                conversationScope={{
                  credential: "qa431-no-session",
                  unit: "matriz",
                }}
                encomendas={(props) => (
                  <EncomendaSummary
                    {...props}
                    credential="qa431-no-session"
                    unit="matriz"
                    onOpen={() => {}}
                  />
                )}
                pending={(props) => (
                  <ManagerPendingCard
                    {...props}
                    unit="matriz"
                    data={{
                      count: 3,
                      administrativeCount: 1,
                      first: null,
                      groups: { cancellations: 1, refunds: 1, other: 1 },
                    }}
                    onOpenCancellations={() => {}}
                    onOpenRefunds={() => {}}
                    onOpenOther={() => {}}
                  />
                )}
              />
              <p className="mt-4 text-xs text-muted-foreground">
                Dados ilustrativos · componentes reais ·{" "}
                {night ? "Noite" : "Dia"}
              </p>
            </main>
          </div>
        </CatalogReadingSurface>
      </OperatorContext.Provider>
    </ConvexProvider>
  );
}
function Comparison() {
  return (
    <main
      style={{
        display: "flex",
        gap: 18,
        padding: 14,
        background: "#101613",
        color: "white",
        minHeight: "100vh",
      }}
    >
      {[0, 1].map((n) => (
        <section key={n}>
          <h2 style={{ font: "600 18px sans-serif", margin: "0 0 10px" }}>
            {n ? "Noite" : "Dia"} · {params.get("width") || "360"} px
          </h2>
          <iframe
            title={n ? "Setores noite" : "Setores dia"}
            src={`431-mobile.html?frame=1&night=${n}&scale=${params.get("scale") ?? "1"}&name=${encodeURIComponent(operatorName)}`}
            style={{
              width: [320, 360, 393].includes(Number(params.get("width")))
                ? Number(params.get("width"))
                : 360,
              height: 680,
              border: 0,
              borderRadius: 16,
            }}
          />
        </section>
      ))}
    </main>
  );
}
const root = createRoot(document.getElementById("root")!);
root.render(params.has("frame") ? <Fixture /> : <Comparison />);
if (import.meta.hot) import.meta.hot.dispose(() => root.unmount());
