/* eslint-disable @typescript-eslint/no-explicit-any -- QA isolated transport: real components and results from convex-test, no real writes. */
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { ConvexProvider, type ConvexReactClient } from "convex/react";
import { getFunctionName } from "convex/server";
import { MemoryRouter } from "react-router-dom";
import PresencialPage from "/src/pages/presencial/page";
import { OperatorContext } from "/src/auth/sessionCredential";
import { NativeChatProvider } from "/src/pages/chat/NativeChatProvider";
import { CatalogOperationFeedbackProvider } from "/src/components/providers/catalogOperationFeedback";
import { AdministrativeArrivalProvider } from "/src/pages/dashboard/_components/AdministrativeArrivalPlacement";
import { OperationalViewport } from "/src/pages/dashboard/_components/OperationalViewport";
import { OperationalReadingSurface } from "/src/pages/dashboard/_components/OperationalReadingSurface";
import source from "./468-data.json";
import "/src/index.css";

const data = source as any;
const params = new URLSearchParams(location.search);
const emptyPage = { page: [], isDone: true, continueCursor: "" };
const cache = new Map<string, any>();
function read(name: string, args: any) {
  if (name === "venda/presencial:list") {
    const page = data.lists[args.view] ?? emptyPage;
    if (!args.search?.trim()) return page;
    const term = args.search.trim().toLocaleLowerCase("pt-BR");
    return {
      ...page,
      page: page.page.filter((p: any) =>
        `${p.cliente} ${p.numero}`.toLocaleLowerCase("pt-BR").includes(term),
      ),
    };
  }
  if (name === "venda/presencial:detail")
    return data.detailsById[args.pedidoId];
  if (name === "venda/presencial:events")
    return args.pedidoId === data.draft.id ? data.events : emptyPage;
  if (name === "dashboard/summary:orders") return data.summary;
  if (name === "operations/queueNotices:snapshot") return data.notices;
  if (name === "operations/changes:detail")
    return { changes: [], cancelled: false, items: [], canAuthorize: false };
  if (name === "operations/orderPrints:preview") return { available: false };
  if (name === "operations/orderPrints:history") return [];
  if (name === "operations/fulfillment:correctionTaskHistory") return emptyPage;
  if (name.includes("Context") || name.endsWith(":context"))
    return { available: true, orders: [] };
  if (
    name.endsWith(":history") ||
    name.endsWith(":events") ||
    name.endsWith(":page")
  )
    return emptyPage;
  return undefined;
}
const client = {
  url: location.origin,
  watchQuery(ref: any, args: any) {
    const name = getFunctionName(ref),
      key = JSON.stringify([name, args]);
    return {
      localQueryResult: () => {
        if (!cache.has(key)) cache.set(key, read(name, args));
        return cache.get(key);
      },
      onUpdate: () => () => {},
      journal: () => undefined,
    };
  },
  mutation: async () => {
    throw Error("Escrita real bloqueada na prévia");
  },
} as unknown as ConvexReactClient;
const originalFetch = window.fetch.bind(window);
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
    if (
      url.includes("/api/mutation") &&
      request.path !== "operations/queueNotices:markViewed"
    )
      throw Error("Escrita real bloqueada na prévia");
    const value = url.includes("/api/mutation")
      ? { marked: args.observed?.length ?? 0 }
      : read(request.path, args);
    return new Response(
      JSON.stringify({ status: "success", value: value ?? null, logLines: [] }),
      { headers: { "Content-Type": "application/json" } },
    );
  }
  if ((init?.method ?? "GET") !== "GET")
    throw Error("Escrita real bloqueada na prévia");
  return originalFetch(input, init);
};
function Phone() {
  return (
    <OperatorContext.Provider
      value={{
        credential: data.credential,
        ready: true,
        operator: {
          operatorId: "QA468",
          name: "Equipe de teste",
          role: "gerente",
          units: ["matriz"],
        },
        login: () => {},
        logout: () => {},
      }}
    >
      <AdministrativeArrivalProvider>
        <NativeChatProvider>
          <OperationalViewport>
            <OperationalReadingSurface
              scale={params.get("scale") === "large" ? "large" : undefined}
            >
              <PresencialPage
                onBack={() => {}}
                onStartSale={() => {}}
                initialView={
                  params.get("view") === "history" ? "history" : "balcao"
                }
                initialStage={
                  params.get("view") === "open" ? "open" : undefined
                }
                initialSection={
                  params.get("view") === "open" ? "balcao" : undefined
                }
              />
            </OperationalReadingSurface>
          </OperationalViewport>
        </NativeChatProvider>
      </AdministrativeArrivalProvider>
    </OperatorContext.Provider>
  );
}
function Preview() {
  const [view, setView] = useState(params.get("view") ?? "balcao");
  const [theme, setTheme] = useState(params.get("theme") ?? "day");
  const width = Math.max(
    320,
    Math.min(448, Number(params.get("width")) || 360),
  );
  return (
    <main
      style={{
        fontFamily: "Poppins,sans-serif",
        padding: 8,
        maxWidth: 920,
        margin: "auto",
      }}
    >
      <p style={{ fontSize: 13, marginBottom: 8 }}>
        468 · Componentes reais · consultas isoladas · nenhuma gravação externa
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, fontSize: 13 }}>
        <label>
          Consulta{" "}
          <select
            aria-label="Consulta"
            value={view}
            onChange={(e) => setView(e.target.value)}
          >
            <option value="balcao">Todos do balcão</option>
            <option value="open">Abertos</option>
            <option value="history">Histórico / rascunho</option>
          </select>
        </label>
        <label>
          Tema{" "}
          <select
            aria-label="Tema"
            value={theme}
            onChange={(e) => setTheme(e.target.value)}
          >
            <option value="day">Claro</option>
            <option value="night">Escuro</option>
          </select>
        </label>
      </div>
      <iframe
        title="Prévia mobile"
        src={`?frame=${theme}&view=${view}&scale=${params.get("scale") ?? "normal"}`}
        width={width}
        style={{
          height: "calc(100dvh - 100px)",
          minHeight: 440,
          display: "block",
          margin: "10px auto 0",
          border: "1px solid #91998d",
          borderRadius: 16,
        }}
      />
    </main>
  );
}
const frame = params.get("frame");
document.documentElement.classList.toggle("dark", frame === "night");
const root = createRoot(document.getElementById("root")!);
root.render(
  <MemoryRouter>
    <ConvexProvider client={client}>
      <CatalogOperationFeedbackProvider>
        {frame ? <Phone /> : <Preview />}
      </CatalogOperationFeedbackProvider>
    </ConvexProvider>
  </MemoryRouter>,
);
if (import.meta.hot) import.meta.hot.dispose(() => root.unmount());
