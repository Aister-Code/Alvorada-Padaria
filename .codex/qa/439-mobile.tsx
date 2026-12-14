/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated UI fixture: no session or operational writes. */
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { ConvexProvider, type ConvexReactClient } from "convex/react";
import { getFunctionName } from "convex/server";
import { MemoryRouter } from "react-router-dom";
import "/src/index.css";
import { OperatorContext } from "/src/auth/sessionCredential";
import { OperationalNavigationContext } from "/src/auth/operationalNavigation";
import {
  OperatorAppearanceProvider,
  writeOperatorPreferences,
} from "/src/components/providers/operatorAppearance";
import { OperationalViewport } from "/src/pages/dashboard/_components/OperationalViewport";
import { AdministrativeArrivalProvider } from "/src/pages/dashboard/_components/AdministrativeArrivalPlacement";
import { AdministrativeArrivalNotice } from "/src/pages/dashboard/_components/AdministrativeArrivalNotice";
import { NativeChatProvider } from "/src/pages/chat/NativeChatProvider";
import PresencialPage from "/src/pages/presencial/page";
import { toast, Toaster } from "sonner";

const cache = new Map<string, any>();
const operator = {
  operatorId: "QA439",
  name: "Operador de teste",
  role: "gerente",
  units: ["matriz"],
};
const rows = ["Noite", "Dia"].map((label, i) => ({
  id: `qa439-order-${i}`,
  numero: i ? "000007" : "000008",
  unit: "matriz",
  status: "entregue",
  modalidade: "mesa",
  mesaNumero: i ? 12 : 13,
  mesaArea: "salao",
  cliente: `Teste troca · ${label}`,
  total: 33,
  abertura: "2026-10-22T20:39:00Z",
  cardSummary: {
    itemCount: 2,
    itemSummary: "Alvorada Burguer e Coca-Cola 600 ml",
    basketNumbers: [],
    productionForwarded: true,
  },
}));
const notice = (sector: string, id: string) => ({
  key: `correction:${id}`,
  fingerprint: id,
  kind: "task",
  area: "pedidos",
  source: "correction",
  title: "Correção",
  note: "Conferir bebida",
  date: "2026-10-22T20:40:00Z",
  sender: "Operador de teste",
  acknowledged: false,
  order: { kind: "presencial", pedidoId: id },
  orderNumber:
    id === "qa439-table"
      ? "000007"
      : id === "qa439-table-2"
        ? "000008"
        : "000099",
  customerName: "Cliente de demonstração",
  orderSectorLabel: sector,
  correctionReason: "Conferir bebida",
  status: "correction_working",
});
function read(name: string, args: any): any {
  if (name === "venda/presencial:list")
    return {
      page: args.view === "served" ? rows : [],
      isDone: true,
      continueCursor: "",
    };
  if (name === "operations/queueNotices:snapshot")
    return {
      queues: [
        "balcao",
        "mesa",
        "open",
        "preparing",
        "ready",
        "served",
        "completed",
        "history",
      ].map((value) => ({
        value,
        count:
          value === "served" || value === "mesa"
            ? 2
            : value === "completed" || value === "history"
              ? null
              : 0,
        unread: false,
      })),
    };
  if (name === "operations/stageConversations:available") return true;
  if (name === "operations/stageConversations:page")
    return { page: [], isDone: true, continueCursor: "" };
  if (name === "operations/manualChannels:read")
    return { share: true, catalogUrl: "https://padaria.local:5173/cardapio" };
  if (name === "administration/central:notificationSnapshot")
    return [
      notice("Mesas", "qa439-table"),
      notice("Mesas", "qa439-table-2"),
      notice("Delivery", "qa439-delivery"),
    ];
  if (name === "chat/native:context") return { available: true, orders: [] };
  if (name === "venda/mesas:tables")
    return {
      areas: [],
      tables: [],
      comandas: [],
      groups: [],
      activeKeys: [],
      canManage: false,
    };
  return undefined;
}
const client = {
  url: "http://127.0.0.1:3210",
  watchQuery(ref: any, args: any) {
    const key = JSON.stringify([getFunctionName(ref), args]);
    return {
      localQueryResult: () => {
        if (!cache.has(key)) cache.set(key, read(getFunctionName(ref), args));
        return cache.get(key);
      },
      onUpdate: () => () => {},
      journal: () => undefined,
    };
  },
  mutation: async () => {
    throw Error("Gravação bloqueada nesta prévia");
  },
} as unknown as ConvexReactClient;
const realFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url =
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : input.url;
  if (
    url.includes("/api/mutation") ||
    url.includes("/api/action") ||
    (init?.method && init.method !== "GET")
  )
    throw Error("Gravação bloqueada nesta prévia");
  return realFetch(input, init);
};
function Phone() {
  return (
    <ConvexProvider client={client}>
      <OperatorContext.Provider
        value={{
          credential: "qa439-isolated",
          operator,
          ready: true,
          login: () => {},
          logout: async () => {},
        }}
      >
        <MemoryRouter>
          <OperatorAppearanceProvider>
            <OperationalNavigationContext.Provider
              value={{
                page: "presencial",
                navigate: () => toast.info("Navegação demonstrativa"),
                openHistory: () =>
                  toast.info("Histórico e central existentes no ERP"),
              }}
            >
              <AdministrativeArrivalProvider>
                <OperationalViewport
                  notice={
                    <AdministrativeArrivalNotice
                      onOpen={() => toast.info("Pendência demonstrativa")}
                    />
                  }
                >
                  <NativeChatProvider>
                    <PresencialPage
                      initialStage="served"
                      initialSection="mesa"
                      onBack={() => toast.info("Voltar a Pedidos")}
                      onStartSale={() => toast.info("Novo atendimento no PDV")}
                    />
                  </NativeChatProvider>
                </OperationalViewport>
              </AdministrativeArrivalProvider>
              <Toaster />
            </OperationalNavigationContext.Provider>
          </OperatorAppearanceProvider>
        </MemoryRouter>
      </OperatorContext.Provider>
    </ConvexProvider>
  );
}
function Preview() {
  const [width, setWidth] = useState(390);
  const [scale, setScale] = useState("normal");
  return (
    <main style={{ padding: 16, fontFamily: "Poppins,sans-serif" }}>
      <p style={{ marginBottom: 12 }}>
        439 · Componentes reais · Dados ilustrativos · Escritas bloqueadas
      </p>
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
      <label>
        {" "}
        Leitura{" "}
        <select
          aria-label="Escala de leitura"
          value={scale}
          onChange={(e) => setScale(e.target.value)}
        >
          {["small", "normal", "large"].map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </label>
      <div
        style={{ display: "flex", gap: 20, flexWrap: "wrap", marginTop: 12 }}
      >
        {[false, true].map((night) => (
          <section key={String(night)}>
            <h2>{night ? "Noite" : "Dia"}</h2>
            <iframe
              title={night ? "Prévia noite" : "Prévia dia"}
              src={`?frame=${night ? "night" : "day"}&scale=${scale}`}
              width={width}
              height={780}
              style={{
                display: "block",
                border: "1px solid #91998d",
                borderRadius: 16,
                minWidth: width,
              }}
            />
          </section>
        ))}
      </div>
    </main>
  );
}
const mode = new URLSearchParams(location.search).get("frame");
if (mode) {
  document.documentElement.classList.toggle("dark", mode === "night");
  const scale = new URLSearchParams(location.search).get("scale");
  document.documentElement.dataset.qa439Scale =
    scale === "small" || scale === "large" ? scale : "normal";
  writeOperatorPreferences("QA439", {
    interfaceScale: scale === "small" || scale === "large" ? scale : "normal",
  });
}
createRoot(document.getElementById("root")!).render(
  mode ? <Phone /> : <Preview />,
);
