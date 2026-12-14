/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated UI fixture: only local simulated writes, no operational session. */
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
import { CatalogOperationFeedbackProvider } from "/src/components/providers/catalogOperationFeedback";

const cache = new Map<string, any>();
const listeners = new Set<() => void>();
const closed = new Set<string>();
const demoEvents: any[] = [];
const requests = new Map<string, any>();
const operator = {
  operatorId: "QA443",
  name: "Operador de teste",
  role: "gerente",
  units: ["matriz"],
};
const rows = [11, 12, 12].map((table, i) => ({
  id: `qa443-order-${i}`,
  numero: `DEMO0${i + 1}`,
  unit: "matriz",
  status: i === 2 ? "entregue" : "aberto",
  modalidade: "mesa",
  mesaNumero: table,
  mesaArea: "salao",
  cliente: i === 2 ? "Outra conta · demonstração" : "Teste sem consumo",
  total: i === 2 ? 33 : 0,
  abertura: "2026-10-23T16:00:00Z",
  cardSummary: {
    itemCount: i === 2 ? 2 : 0,
    itemSummary: i === 2 ? "Alvorada Burguer e Coca-Cola 600 ml" : "",
    basketNumbers: [],
    productionForwarded: i === 2,
  },
}));
function read(name: string, args: any): any {
  if (name === "operations/orderPrints:history") return [];
  if (name === "operations/fulfillment:detail") return null;
  if (name === "operations/fulfillment:correctionTaskHistory")
    return { page: [], isDone: true, continueCursor: "" };
  if (name === "venda/mesas:detail") {
    const row = rows.find(
      (item) => `qa443-account-${item.id}` === args.comandaId,
    );
    if (!row) return undefined;
    const empty = row.cardSummary.itemCount === 0;
    const isClosed = closed.has(row.id);
    return {
      id: args.comandaId,
      version: isClosed ? 2 : 1,
      pedidoId: row.id,
      numero: row.numero,
      cliente: row.cliente,
      tableKey: `salao:${row.mesaNumero}`,
      currentRound: 1,
      state: isClosed ? "cancelada" : "aberta",
      orderStatus: isClosed ? "cancelado" : row.status,
      paymentReceived: false,
      emptyCloseEligible: empty && !isClosed,
      cancelled: isClosed,
      released: null,
      total: row.total,
      rounds: [{ id: `qa443-round-${row.id}`, number: 1 }],
      items: empty
        ? []
        : [
            {
              id: "qa443-item",
              nome: "Alvorada Burguer",
              quantidade: 1,
              preco: 24,
              subtotal: 24,
              status: "ativo",
              roundId: `qa443-round-${row.id}`,
            },
          ],
    };
  }
  if (name === "venda/presencial:events")
    return {
      page: demoEvents.filter((event) => event.pedidoId === args.pedidoId),
      isDone: true,
      continueCursor: "",
    };
  if (name === "venda/presencial:detail") {
    const row = rows.find((item) => item.id === args.pedidoId);
    return row ? { ...row, itens: [], observacoes: "" } : undefined;
  }
  if (name === "venda/presencial:list")
    return {
      page:
        args.view === "history"
          ? rows
              .filter((row) => closed.has(row.id))
              .map((row) => ({ ...row, status: "cancelado" }))
          : [],
      isDone: true,
      continueCursor: "",
    };
  if (name === "catalog/list:listProducts") return [];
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
  if (name === "administration/central:notificationSnapshot") return [];
  if (name === "operations/changes:detail")
    return {
      number: "#000007",
      customer: "Teste troca",
      totalCents: 3300,
      deliveryCents: 0,
      discountCents: 0,
      fingerprint: "qa443-isolated",
      changes: [],
      cancelled: false,
      items: [],
      canAuthorize: false,
      financeAvailable: false,
    };
  if (name === "chat/native:context") return { available: true, orders: [] };
  if (name === "venda/mesas:tables")
    return {
      version: 1,
      tableKeys: [
        "salao:11",
        "salao:12",
        "salao:13",
        "salao:14",
        "salao:15",
        "salao:16",
        "calcada:01",
        "calcada:02",
      ],
      comandas: rows
        .filter((row) => !closed.has(row.id))
        .filter(
          (row) =>
            !args.search ||
            `${row.cliente} ${row.numero}`
              .toLocaleLowerCase("pt-BR")
              .includes(args.search.toLocaleLowerCase("pt-BR")),
        )
        .map((row) => ({
          id: `qa443-account-${row.id}`,
          pedidoId: row.id,
          tableKey: `salao:${row.mesaNumero}`,
          numero: row.numero,
          cliente: row.cliente,
          state: "aberta",
          total: row.total,
          cardSummary: row.cardSummary,
        })),
      groups: [],
      activeKeys: [
        "salao:11",
        "salao:12",
        "salao:13",
        "salao:14",
        "salao:15",
        "salao:16",
        "calcada:01",
        "calcada:02",
      ],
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
      onUpdate: (callback: () => void) => {
        listeners.add(callback);
        return () => {
          listeners.delete(callback);
        };
      },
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
  if (url.includes("/api/mutation") && typeof init?.body === "string") {
    const body = JSON.parse(init.body);
    const args = body.args?.[0];
    const row = rows.find(
      (item) => `qa443-account-${item.id}` === args?.comandaId,
    );
    if (
      body.path === "venda/mesas:changeState" &&
      args?.credential === "qa443-isolated" &&
      args.unit === "matriz" &&
      row &&
      row.cardSummary.itemCount === 0 &&
      args.state === "cancelada"
    ) {
      let result = requests.get(args.requestId);
      if (!result) {
        if (args.expectedVersion !== 1 || closed.has(row.id))
          throw Error("Conflito na demonstração local");
        closed.add(row.id);
        demoEvents.unshift({
          id: `qa443-event-${row.id}`,
          pedidoId: row.id,
          tipo: "comanda_fechada_sem_consumo",
          colaborador: operator.name,
          horario: new Date().toISOString(),
        });
        result = { version: 2, comandaId: args.comandaId };
        requests.set(args.requestId, result);
        cache.clear();
        listeners.forEach((callback) => callback());
      }
      return new Response(
        JSON.stringify({ status: "success", value: result, logLines: [] }),
        { headers: { "Content-Type": "application/json" } },
      );
    }
  }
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
          credential: "qa443-isolated",
          operator,
          ready: true,
          login: () => {},
          logout: async () => {},
        }}
      >
        <MemoryRouter>
          <OperatorAppearanceProvider>
            <CatalogOperationFeedbackProvider>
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
                        initialView="mesa"
                        onBack={() => toast.info("Voltar a Pedidos")}
                        onStartSale={() =>
                          toast.info("Novo atendimento no PDV")
                        }
                      />
                    </NativeChatProvider>
                  </OperationalViewport>
                </AdministrativeArrivalProvider>
                <Toaster />
              </OperationalNavigationContext.Provider>
            </CatalogOperationFeedbackProvider>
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
        443 · Comanda sem consumo · Componentes reais · Demonstração local. Abra
        Mesa 11 para fechar a única conta. Mesa 12 tem outra conta de R$ 33,00.
        Fechamentos simulados; nenhuma escrita real. Recarregue para reiniciar.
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
  document.documentElement.dataset.qa443Scale =
    scale === "small" || scale === "large" ? scale : "normal";
  writeOperatorPreferences("QA443", {
    interfaceScale: scale === "small" || scale === "large" ? scale : "normal",
  });
}
const previewRoot = createRoot(document.getElementById("root")!);
previewRoot.render(mode ? <Phone /> : <Preview />);
if (import.meta.hot) import.meta.hot.dispose(() => previewRoot.unmount());
