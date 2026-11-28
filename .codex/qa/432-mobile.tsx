import React, { useEffect, useState } from "react";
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
    total: 11,
    limited: false,
    tokens: [{ key: "order:qa432", revision }],
  },
  agenda: {
    total: 4,
    limited: false,
    tokens: [{ key: "agenda:qa432", revision }],
  },
};
const operator = {
  operatorId: "QA-432",
  name: "Ruth",
  role: "proprietaria",
  units: ["matriz"],
};
const noPage = { page: [], isDone: true, continueCursor: "" };
const chat = {
  available: true,
  unreadCount: 2,
  orders: [],
  arrivals: [
    {
      threadId: "thread-qa432",
      name: "Aister · #000002",
      preview: "Pode confirmar a correção?",
      pending: true,
      target: {
        kind: "order",
        order: { kind: "catalog", requestId: "qa432-two" },
      },
      status: "pending",
      lastIncomingSeq: 1,
      lastReadSeq: 0,
      unreadCount: 1,
      at: 1792667400000,
    },
    {
      threadId: "thread-qa432-six",
      name: "Lia · #000006",
      preview: "Enviei o complemento.",
      pending: true,
      target: {
        kind: "order",
        order: { kind: "catalog", requestId: "qa432-six" },
      },
      status: "pending",
      lastIncomingSeq: 1,
      lastReadSeq: 0,
      unreadCount: 1,
      at: 1792667400000,
    },
  ],
};
const notices = [
  {
    key: "auth:qa432",
    fingerprint: "1",
    kind: "request",
    source: "message",
    title: "Mesa 04 · Desconto de R$ 12,00",
    sender: "Marina",
    area: "pedidos",
    date: "2026-10-22T12:00:00Z",
    acknowledged: false,
    requiresAuthorization: true,
    customerName: "Carla",
    orderNumber: "#000008",
  },
  ...[
    ["two", "Aister", "#000002", "Separação", "Item sem identificação"],
    ["six", "Lia", "#000006", "Atendimento", "Endereço incompleto"],
  ].map(([id, name, number, sector, note]) => ({
    key: `correction:qa432:${id}`,
    fingerprint: "1",
    kind: "task",
    source: "correction",
    title: note,
    note,
    sender: "Rafael",
    area: "pedidos",
    date: "2026-10-22T12:00:00Z",
    acknowledged: false,
    requiresAuthorization: false,
    customerName: name,
    orderNumber: number,
    orderSectorLabel: "Delivery",
    responsibleSectorLabel: sector,
    order: { kind: "catalog", requestId: `qa432-${id}` },
  })),
];
const source = {
  "dashboard/summary:orders": {
    catalog: {
      recebido: 0,
      aceito: 0,
      emPreparo: 2,
      pronto: 3,
      entrega: 1,
      concluido: 0,
      available: true,
      limited: false,
    },
    presencial: {
      aberto: 3,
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
      aberto: 2,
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
      scheduled: 2,
      preparing: 0,
      ready: 0,
      completed: 0,
      cancelled: 0,
    },
    today: 1,
    tomorrow: 1,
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
    throw Error("QA432 blocks all writes");
  },
} as unknown as ConvexReactClient;
function Screen({ night }: { night: boolean }) {
  const [action, setAction] = useState("");
  return (
    <section>
      <h2 style={{ margin: "8px 0", fontWeight: 700 }}>
        {night ? "Noite" : "Dia"}
      </h2>
      <div
        data-qa-screen
        className={night ? "dark" : ""}
        style={{
          width: "var(--qa-width)",
          maxWidth: "100%",
          height: 640,
          transform: "translateZ(0)",
          overflow: "hidden",
          border: "1px solid #8d9688",
          borderRadius: 16,
        }}
      >
        <ConvexProvider client={client}>
          <OperatorContext.Provider
            value={{
              credential: "qa432-read-only",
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
                          setAction(
                            "Analisar: acesso à decisão canônica. Nenhuma decisão real foi enviada.",
                          )
                        }
                      />
                    }
                  >
                    <DashboardPage
                      operator={operator}
                      onLogout={() => setAction("Saída — demonstração")}
                      onNavigate={(page) => setAction(`Destino: ${page}`)}
                      onOpenAdministrative={() =>
                        setAction("Histórico e central — acesso preservado")
                      }
                      onOpenEncomendas={(stage) =>
                        setAction(`Encomendas: ${stage ?? "todas"}`)
                      }
                      onOpenOrders={(destination) =>
                        setAction(
                          `Pedido: ${destination.origin} · ${destination.stage}`,
                        )
                      }
                    />
                  </OperationalViewport>
                </AdministrativeArrivalProvider>
              </NativeChatProvider>
            </MemoryRouter>
          </OperatorContext.Provider>
        </ConvexProvider>
      </div>
      <p
        style={{ maxWidth: 390, fontSize: 12, marginTop: 6 }}
        aria-live="polite"
      >
        {action}
      </p>
    </section>
  );
}
function App() {
  const [width, setWidth] = useState(390);
  useEffect(() => {
    localStorage.removeItem("alvorada_operator_preferences_QA-432");
  }, []);
  return (
    <div
      style={
        {
          padding: 12,
          fontFamily: "Poppins,sans-serif",
          "--qa-width": `${width}px`,
        } as React.CSSProperties
      }
    >
      <div
        style={{
          display: "flex",
          gap: 12,
          alignItems: "center",
          flexWrap: "wrap",
          marginBottom: 8,
        }}
      >
        <strong>432.01–03 · Tela principal</strong>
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
        <button
          onClick={() => {
            revision = String(Number(revision) + 1);
            metadata.orders = {
              ...metadata.orders,
              tokens: [{ key: "order:qa432", revision }],
            };
            metadata.agenda = {
              ...metadata.agenda,
              tokens: [{ key: "agenda:qa432", revision }],
            };
            for (const callback of watchers) callback();
          }}
        >
          Simular novidade
        </button>
      </div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 20,
          alignItems: "start",
        }}
      >
        <Screen night={false} />
        <Screen night />
      </div>
      <style>{`[data-qa-screen] [class*="100svh"] { height:calc(640px - var(--operational-notice-height,0px)) !important; } [data-qa-screen] [data-slot="dialog-content"] { max-height:600px; }`}</style>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
