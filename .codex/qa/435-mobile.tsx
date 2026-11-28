import { useState } from "react";
import { createRoot } from "react-dom/client";
import { ConvexProvider, type ConvexReactClient } from "convex/react";
import { MemoryRouter } from "react-router-dom";
import { getFunctionName } from "convex/server";
import "/src/index.css";
import { OperatorContext } from "/src/auth/sessionCredential";
import DashboardPage from "/src/pages/dashboard/page";
import { NativeChatProvider } from "/src/pages/chat/NativeChatProvider";
import { AdministrativeArrivalProvider } from "/src/pages/dashboard/_components/AdministrativeArrivalPlacement";
import { AdministrativeArrivalNotice } from "/src/pages/dashboard/_components/AdministrativeArrivalNotice";
import { OperationalViewport } from "/src/pages/dashboard/_components/OperationalViewport";

const watchers = new Set<() => void>();
let revision = "1";
const metadata = {
  orders: {
    total: 7,
    limited: false,
    tokens: [{ key: "order:qa435", revision }],
  },
  agenda: {
    total: 0,
    limited: false,
    tokens: [{ key: "agenda:qa435", revision }],
  },
};
const operator = {
  operatorId: "QA-435",
  name: "Ruth",
  role: "proprietaria",
  units: ["matriz"],
};
const noPage = { page: [], isDone: true, continueCursor: "" };
const chat = { available: true, unreadCount: 0, orders: [], arrivals: [] };
const notices = [
  ["one", "Aister", "#000001", "Separação dos itens · Separação"],
  ["one-embalo", "Aister", "#000001", "Separação/embalo"],
  ["two", "Aister", "#000002", "Separação dos itens · Separação"],
].map(([id, name, number, sector]) => ({
  key: `correction:qa435:${id}`,
  fingerprint: "1",
  kind: "task",
  source: "correction",
  title: "Teste",
  note: "Teste",
  correctionReason: "Teste",
  sender: "Operador de teste",
  area: "pedidos",
  date: "2026-10-22T12:00:00Z",
  acknowledged: false,
  requiresAuthorization: false,
  customerName: name,
  orderNumber: number,
  orderSectorLabel: "Delivery",
  responsibleSectorLabel: sector,
  status: "correction_working",
  order: {
    kind: "catalog",
    requestId: number === "#000001" ? "qa435-one" : "qa435-two",
  },
}));
const source = {
  "dashboard/summary:orders": {
    catalog: {
      recebido: 1,
      aceito: 0,
      emPreparo: 2,
      pronto: 3,
      entrega: 1,
      concluido: 0,
      available: true,
      limited: false,
    },
    presencial: {
      aberto: 0,
      emPreparo: 0,
      pronto: 0,
      entregue: 0,
      concluido: 0,
      limited: false,
    },
    balcao: {
      aberto: 0,
      emPreparo: 0,
      pronto: 0,
      entregue: 0,
      concluido: 0,
      limited: false,
    },
    mesas: {
      aberto: 0,
      emPreparo: 0,
      pronto: 0,
      entregue: 0,
      concluido: 0,
      limited: false,
    },
  },
  "production/stations:access": { manager: true, stations: ["separacao"] },
  "operations/manualChannels:read": {
    share: true,
    manager: true,
    attend: true,
    catalogUrl: "https://example.invalid/cardapio",
    numbers: [],
    activeId: null,
  },
  "chat/native:context": chat,
  "administration/central:notificationSnapshot": notices,
  "auth/pinReset:listPending": [],
  "agenda/operational:collaborators": [],
  "agenda/operational:list": noPage,
  "encomendas/orders:summary": {
    counts: {
      confirm: 0,
      scheduled: 0,
      preparing: 0,
      ready: 0,
      completed: 0,
      cancelled: 0,
    },
    today: 0,
    tomorrow: 0,
    upcoming: 0,
    orders: [],
    limited: false,
  },
  "operations/stageConversations:available": true,
  "operations/stageConversations:page": noPage,
  "administration/central:summary": {
    count: 3,
    administrativeCount: 2,
    groups: { cancellations: 1, refunds: 0, other: 2 },
  },
} as Record<string, unknown>;
const client = {
  watchQuery(ref: Parameters<typeof getFunctionName>[0]) {
    const name = getFunctionName(ref);
    return {
      localQueryResult: () =>
        name === "dashboard/navigation:orders"
          ? metadata.orders
          : name === "dashboard/navigation:agenda"
            ? metadata.agenda
            : source[name],
      onUpdate: (callback: () => void) => {
        watchers.add(callback);
        return () => watchers.delete(callback);
      },
      journal: () => undefined,
    };
  },
  mutation: () => {
    throw Error("QA435 blocks all writes");
  },
} as unknown as ConvexReactClient;
function FrameScreen() {
  const [action, setAction] = useState("");
  return (
    <ConvexProvider client={client}>
      <OperatorContext.Provider
        value={{
          credential: "qa435-read-only",
          operator,
          ready: true,
          login: () => {},
          logout: () => {},
        }}
      >
        <MemoryRouter>
          <NativeChatProvider>
            <AdministrativeArrivalProvider>
              <OperationalViewport
                notice={
                  <AdministrativeArrivalNotice
                    onOpen={() =>
                      setAction("Acesso canônico — demonstração sem gravação")
                    }
                  />
                }
              >
                <DashboardPage
                  operator={operator}
                  onLogout={() => {}}
                  onNavigate={() => {}}
                  onOpenAdministrative={() => {}}
                  onOpenOrders={() => {}}
                />
              </OperationalViewport>
            </AdministrativeArrivalProvider>
          </NativeChatProvider>
        </MemoryRouter>
      </OperatorContext.Provider>
      {action && <p role="status">{action}</p>}
    </ConvexProvider>
  );
}
function App() {
  const [width, setWidth] = useState(390);
  return (
    <main style={{ padding: 12, fontFamily: "Poppins,sans-serif" }}>
      <div
        style={{
          display: "flex",
          gap: 12,
          alignItems: "center",
          flexWrap: "wrap",
          marginBottom: 12,
        }}
      >
        <strong>435.01–02 · A corrigir · dados demonstrativos</strong>
        <label>
          Largura{" "}
          <select
            aria-label="Largura móvel"
            value={width}
            onChange={(e) => setWidth(Number(e.target.value))}
          >
            {[320, 360, 390].map((n) => (
              <option key={n} value={n}>
                {n} px
              </option>
            ))}
          </select>
        </label>
      </div>
      <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
        {[false, true].map((night) => (
          <section key={String(night)}>
            <h2 style={{ fontWeight: 700, marginBottom: 8 }}>
              {night ? "Noite" : "Dia"}
            </h2>
            <iframe
              title={night ? "Prévia noite" : "Prévia dia"}
              src={`?frame=${night ? "night" : "day"}`}
              width={width}
              height={620}
              style={{
                display: "block",
                border: "1px solid #8d9688",
                borderRadius: 16,
                maxWidth: "100%",
              }}
            />
          </section>
        ))}
      </div>
    </main>
  );
}
const mode = new URLSearchParams(window.location.search).get("frame");
if (mode) document.documentElement.classList.toggle("dark", mode === "night");
createRoot(document.getElementById("root")!).render(
  mode ? <FrameScreen /> : <App />,
);
