/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated QA adapter: real screens, local records, real network writes blocked. */
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { ConvexProvider, type ConvexReactClient } from "convex/react";
import { getFunctionName } from "convex/server";
import { MemoryRouter } from "react-router-dom";
import "/src/index.css";
import VendaPage from "/src/pages/venda/page";
import { TablesPanel } from "/src/pages/presencial/TablesPanel";
import { OperatorContext } from "/src/auth/sessionCredential";
import { NativeChatProvider } from "/src/pages/chat/NativeChatProvider";
import { CatalogOperationFeedbackProvider } from "/src/components/providers/catalogOperationFeedback";
import { OperationalViewport } from "/src/pages/dashboard/_components/OperationalViewport";
import { OperationalReadingSurface } from "/src/pages/dashboard/_components/OperationalReadingSurface";
import { OperationalPageHeader } from "/src/pages/dashboard/_components/OperationalPageHeader";
import { Button } from "/src/components/ui/button";
import { cartItemRevision } from "/convex/venda/cartContracts";
const actor = {
  operatorId: "QA447",
  name: "Ana · teste",
  role: "gerente",
  units: ["matriz"],
};
const scope = {
  credential: "qa447-local-only-" + "0".repeat(48),
  unit: "matriz",
};
const general = {
  _id: "qa447-general",
  name: "Consumidor final",
  code: 1,
  kind: "general",
  complete: true,
};
const products = [
  { id: "bread", name: "Pão francês", price: 1, code: "4001" },
  { id: "coxinha", name: "Coxinha", price: 3.5, code: "4002" },
  { id: "fanta", name: "Fanta 600 ml", price: 8, code: "4003" },
  { id: "milk", name: "Leite de caixinha", price: 4, code: "4004" },
].map((p) => ({
  ...p,
  _id: `qa447-${p.id}`,
  documentalId: p.code,
  categoryId: "qa447-food",
  active: true,
  sellable: true,
  featured: false,
  hasOptions: false,
  options: [],
  source: "legacy",
}));
let mode = "pdv",
  version = 1,
  status = "aberto",
  sequence = 0;
const rows: any[] = [];
const events: any[] = [];
const watchers = new Set<() => void>(),
  cache = new Map<string, any>(),
  replays = new Map<string, any>();
const total = () =>
  rows
    .filter((i) => i.statusEntidade === "ativo")
    .reduce((sum, i) => sum + i.subtotal, 0);
const order = () => ({
  _id: "qa447-order",
  unit: "matriz",
  numero: "DEMO447",
  status,
  statusEntidade: "ativo",
  totalLiquido: total(),
  totalBruto: total(),
  modalidadeAtendimento: "consumo_local",
  canalOrigem: "balcao",
  clienteNomeSnapshot: general.name,
});
const detail = () => ({
  id: "qa447-comanda",
  tableKey: "salao:12",
  version,
  state: "aberta",
  currentRound: 1,
  pedidoId: "qa447-order",
  numero: "DEMO447",
  cliente: general.name,
  total: total(),
  orderStatus: status,
  cancelled: false,
  released: null,
  paymentReceived: false,
  emptyCloseEligible: !rows.some((i) => i.statusEntidade === "ativo"),
  rounds: [{ id: "qa447-round", number: 1 }],
  items: rows.map((i) => ({
    id: i._id,
    nome: i.nomeProdutoSnapshot,
    quantidade: i.quantidade,
    preco: i.precoProdutoSnapshot,
    subtotal: i.subtotal,
    status: i.statusEntidade,
    roundId: "qa447-round",
    observacao: i.observacaoItem,
  })),
});
function read(name: string, args: any): any {
  if (name === "catalog/list:listProducts") return products;
  if (name === "catalog/list:listCategories") return [];
  if (name === "catalog/customizations:getProductConfiguration")
    return {
      complementGroups: [],
      upgrades: [],
      pizzaConfiguration: null,
      pizzaFlavors: [],
    };
  if (name === "clients/manage:registryState") return { general };
  if (name === "clients/manage:list")
    return { page: [], isDone: true, continueCursor: "" };
  if (name === "venda/cart:detail")
    return {
      pedido: order(),
      itens: rows.filter((i) => i.statusEntidade === "ativo"),
    };
  if (name === "venda/cart:review")
    return {
      ...read("venda/cart:detail", args),
      hash: `qa447-${version}`,
      issues: [],
    };
  if (name === "venda/mesas:detail") return detail();
  if (name === "venda/mesas:tables")
    return {
      version: 1,
      tableKeys: ["salao:12"],
      activeKeys: ["salao:12"],
      groups: [],
      comandas: [
        {
          id: "qa447-comanda",
          tableKey: "salao:12",
          state: "aberta",
          pedidoId: "qa447-order",
          numero: "DEMO447",
          cliente: general.name,
          total: total(),
          cardSummary: {
            itemCount: rows.filter((i) => i.statusEntidade === "ativo").length,
            itemSummary: "",
            basketNumbers: [],
            customerName: general.name,
            submittedAt: Date.now(),
          },
        },
      ],
    };
  if (name === "operations/changes:detail")
    return {
      items: rows
        .filter((i) => i.statusEntidade === "ativo")
        .map((i) => ({
          key: i._id,
          name: i.nomeProdutoSnapshot,
          quantity: i.quantidade,
          unitCents: i.precoProdutoSnapshot * 100,
          note: i.observacaoItem ?? "",
        })),
      changes: [],
      cancelled: false,
      canAuthorize: true,
      canSaveDirect: true,
      canRemoveItems: true,
      canCancelDirect: true,
      totalCents: Math.round(total() * 100),
      discountCents: 0,
      deliveryCents: 0,
      fingerprint: `qa447-${version}`,
    };
  if (
    name.endsWith(":events") ||
    name.endsWith(":history") ||
    name.endsWith(":list")
  )
    return { page: [], isDone: true, continueCursor: "" };
  return undefined;
}
function emit() {
  cache.clear();
  for (const fn of watchers) fn();
}
function write(name: string, args: any): any {
  if (!args?.credential?.startsWith("qa447-local-only-"))
    throw Error("Escrita real bloqueada");
  const id = args.requestId ?? args.operationId,
    key = name + id,
    signature = JSON.stringify(args);
  if (replays.has(key)) {
    const replay = replays.get(key);
    if (replay.signature !== signature) throw Error("Conflito na demonstração");
    return replay.result;
  }
  const before = total();
  if (name === "clients/manage:createOrder" && !args.items) {
    // The isolated order is represented by the synthetic return value below.
  } else if (
    name === "clients/manage:createOrder" ||
    name === "venda/configuredItems:add" ||
    name === "venda/mesas:addConfiguredItems"
  ) {
    for (const item of args.items) {
      const p = products.find((p) => p._id === item.productKey)!;
      if (!p || !Number.isSafeInteger(item.quantity) || item.quantity <= 0)
        throw Error("Confira a quantidade");
      rows.push({
        _id: `qa447-line-${++sequence}`,
        pedidoId: "qa447-order",
        unit: "matriz",
        nomeProdutoSnapshot: p.name,
        produtoId: p._id,
        quantidade: item.quantity,
        precoProdutoSnapshot: p.price,
        subtotal: Math.round(p.price * 100 * item.quantity) / 100,
        statusEntidade: "ativo",
        observacaoItem: item.note ?? "",
        dataAdicionado: new Date().toISOString(),
      });
    }
  } else if (
    name === "venda/cart:updateLine" ||
    name === "venda/cart:remove" ||
    name === "venda/mesas:updateLine"
  ) {
    const item = rows.find((i) => i._id === args.itemId);
    if (!item) throw Error("Item indisponível");
    if (
      args.expectedRevision &&
      args.expectedRevision !== cartItemRevision(item)
    )
      throw Error("Item atualizado");
    if (args.expectedVersion !== undefined && args.expectedVersion !== version)
      throw Error("Comanda atualizada");
    if (name.endsWith(":remove") || args.quantity === 0)
      item.statusEntidade = "cancelado";
    else {
      item.quantidade = args.quantity;
      item.subtotal =
        Math.round(item.precoProdutoSnapshot * 100 * args.quantity) / 100;
      item.observacaoItem = args.note;
    }
  } else if (
    name === "venda/cart:confirm" ||
    name === "venda/mesas:registerRound"
  ) {
    status = "em_producao";
  } else throw Error("Ação fora deste teste");
  version++;
  events.unshift({
    id: version,
    text: `Ana · ${mode === "pdv" ? "PDV" : "Mesa 12"} · ${name.endsWith(":remove") || args.quantity === 0 ? "Retirou item" : name.includes("updateLine") ? "Editou quantidade/observação" : name.includes("add") ? "Lançou item" : name.includes("createOrder") ? "Abriu pedido" : "Encaminhou pedido"} · R$ ${before.toFixed(2)} → R$ ${total().toFixed(2)}`,
    at: new Date().toLocaleTimeString("pt-BR"),
  });
  const result = {
    pedidoId: "qa447-order",
    numero: "DEMO447",
    comandaId: "qa447-comanda",
    version,
  };
  replays.set(key, { signature, result });
  emit();
  return result;
}
const client = {
  watchQuery(ref: any, args: any) {
    const name = getFunctionName(ref),
      key = JSON.stringify([name, args]);
    return {
      localQueryResult: () => {
        if (!cache.has(key)) cache.set(key, read(name, args));
        return cache.get(key);
      },
      onUpdate: (callback: () => void) => {
        watchers.add(callback);
        return () => watchers.delete(callback);
      },
      journal: () => undefined,
    };
  },
  mutation: async () => {
    throw Error("Escrita real bloqueada");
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
    (url.includes("/api/mutation") || url.includes("/api/query")) &&
    typeof init?.body === "string"
  ) {
    const body = JSON.parse(init.body);
    try {
      return new Response(
        JSON.stringify({
          status: "success",
          value: url.includes("/api/query")
            ? read(body.path, body.args?.[0])
            : write(body.path, body.args?.[0]),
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
  if ((init?.method ?? "GET") !== "GET") throw Error("Escrita real bloqueada");
  return realFetch(input, init);
};
function Scenario() {
  const [night, setNight] = useState(
    document.documentElement.classList.contains("dark"),
  );
  const [tab, setTab] = useState("pdv"),
    [tick, setTick] = useState(0),
    [screen, setScreen] = useState<any>({
      kind: "comanda",
      key: "salao:12",
      id: "qa447-comanda",
    });
  return (
    <OperatorContext.Provider
      value={{
        credential: scope.credential,
        ready: true,
        operator: actor,
        login: () => {},
        logout: () => {},
      }}
    >
      <NativeChatProvider>
        <OperationalViewport>
          <OperationalReadingSurface>
            <div className="flex flex-wrap gap-2 p-2">
              <Button
                variant="contextual"
                onClick={() => {
                  mode = "pdv";
                  setTab("pdv");
                }}
              >
                PDV
              </Button>
              <Button
                variant="contextual"
                onClick={() => {
                  mode = "mesa";
                  setTab("mesa");
                }}
              >
                Mesa 12
              </Button>
              <Button
                variant="contextual"
                onClick={() => {
                  document.documentElement.classList.toggle("dark", !night);
                  setNight(!night);
                }}
              >
                {night ? "Dia" : "Noite"}
              </Button>
              <span className="text-xs">
                Teste isolado · dados demonstrativos
              </span>
            </div>
            {tab === "pdv" ? (
              <div className="h-[740px]">
                <VendaPage operator={actor} onBack={() => {}} />
              </div>
            ) : (
              <>
                <OperationalPageHeader title="Mesa 12" />
                <main className="space-y-4 p-3">
                  <TablesPanel
                    scope={scope}
                    manager
                    screen={screen}
                    navigate={setScreen}
                    renderEvents={() => null}
                  />
                </main>
              </>
            )}
            <details className="p-3" onToggle={() => setTick(tick + 1)}>
              <summary>Histórico de teste</summary>
              <ol className="space-y-2">
                {events.map((event) => (
                  <li key={event.id} className="text-sm">
                    {event.at} · {event.text}
                  </li>
                ))}
              </ol>
            </details>
          </OperationalReadingSurface>
        </OperationalViewport>
      </NativeChatProvider>
    </OperatorContext.Provider>
  );
}
function Phone() {
  return (
    <ConvexProvider client={client}>
      <MemoryRouter>
        <CatalogOperationFeedbackProvider>
          <Scenario />
        </CatalogOperationFeedbackProvider>
      </MemoryRouter>
    </ConvexProvider>
  );
}
function Preview() {
  const [width, setWidth] = useState(390);
  return (
    <main style={{ padding: 16, fontFamily: "Poppins,sans-serif" }}>
      <p>
        447 · PDV e Mesas · Telas reais com dados locais. Pesquise Pão ou código
        interno 4001 diretamente: o primeiro Adicionar abre o pedido com
        Consumidor final. Escolha o produto, digite 15 e toque em Adicionar.
        Toque na linha para editar ou retirar. Nenhum atendimento real é
        alterado.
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
              {n}px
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
              src={`?frame=${night ? "night" : "day"}`}
              width={width}
              height={1000}
              style={{
                border: "1px solid #91998d",
                borderRadius: 16,
                display: "block",
              }}
            />
          </section>
        ))}
      </div>
    </main>
  );
}
const frame = new URLSearchParams(location.search).get("frame");
if (frame) document.documentElement.classList.toggle("dark", frame === "night");
const root = createRoot(document.getElementById("root")!);
root.render(frame ? <Phone /> : <Preview />);
if (import.meta.hot) import.meta.hot.dispose(() => root.unmount());
