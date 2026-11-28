/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated QA adapter; all queries and writes remain in memory. */
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { ConvexProvider, type ConvexReactClient } from "convex/react";
import { getFunctionName } from "convex/server";
import { MemoryRouter } from "react-router-dom";
import "/src/index.css";
import PresencialPage from "/src/pages/presencial/page";
import { OperatorContext } from "/src/auth/sessionCredential";
import { OperationalNavigationContext } from "/src/auth/operationalNavigation";
import {
  OperatorAppearanceProvider,
  writeOperatorPreferences,
} from "/src/components/providers/operatorAppearance";
import { CatalogOperationFeedbackProvider } from "/src/components/providers/catalogOperationFeedback";
import { AdministrativeArrivalProvider } from "/src/pages/dashboard/_components/AdministrativeArrivalPlacement";
import { AuthorizationNotice } from "/src/pages/dashboard/_components/AuthorizationNotice";
import { OperationalViewport } from "/src/pages/dashboard/_components/OperationalViewport";
import { NativeChatProvider } from "/src/pages/chat/NativeChatProvider";
import { Button } from "/src/components/ui/button";
import { toast, Toaster } from "sonner";

const credential = "qa452-local-only-" + "0".repeat(48);
const actor = {
  operatorId: "QA452",
  name: "Ana · demonstração",
  role: "gerente",
  units: ["matriz"],
};
const general = {
  _id: "qa452-general",
  name: "Consumidor final",
  code: 1,
  kind: "general",
  complete: true,
  phone: "",
  unit: "matriz",
  version: 1,
  addresses: [],
  cpf: "",
  cpfAuthorized: false,
  ruralCustomer: false,
};
const clients = [
  general,
  {
    ...general,
    _id: "qa452-bruno",
    name: "Bruno",
    code: 2,
    kind: "presencial",
    phone: "69999990001",
  },
  {
    ...general,
    _id: "qa452-ana",
    name: "Ana",
    code: 3,
    kind: "presencial",
    phone: "69999990002",
  },
];
const products = [
  { id: "burger", name: "Alvorada Burguer", price: 24, code: "1001" },
  { id: "coca", name: "Coca-Cola 600 ml", price: 9, code: "1002" },
  { id: "fanta", name: "Fanta 600 ml", price: 8, code: "1003" },
  { id: "milk", name: "Leite de caixinha", price: 5, code: "1004" },
].map((p) => ({
  ...p,
  _id: `qa452-${p.id}`,
  documentalId: p.code,
  active: true,
  sellable: true,
  featured: false,
  categoryId: "qa452-food",
  hasOptions: false,
  options: [],
  source: "legacy",
}));
let sequence = 0,
  settingsVersion = 1;
const account = (
  number: string,
  tableKey: string,
  client: any,
  items: any[],
) => ({
  id: `qa452-account-${number}`,
  pedidoId: `qa452-order-${number}`,
  numero: number,
  tableKey,
  client,
  state: "aberta",
  status: "entregue",
  version: 1,
  round: items.length ? 2 : 1,
  registered: items.length > 0,
  registeredRounds: items.length ? [1] : [],
  items: items.map((p, i) => ({
    ...p,
    id: `qa452-item-${number}-${i}`,
    status: "ativo",
    quantity: 1,
    note: "",
    round: 1,
  })),
  events: [] as any[],
});
const accounts: any[] = [
  account("000008", "salao:13", clients[1], products.slice(0, 2)),
  account("000007", "salao:12", clients[2], [products[0]]),
  account("000009", "salao:12", general, [products[1]]),
];
const keys = [
  "salao:11",
  "salao:12",
  "salao:13",
  "salao:14",
  "salao:15",
  "salao:16",
  "calcada:01",
  "calcada:02",
];
const cache = new Map<string, any>(),
  watchers = new Set<() => void>(),
  replays = new Map<string, any>();
const sum = (a: any) =>
  a.items
    .filter((i: any) => i.status === "ativo")
    .reduce((n: number, i: any) => n + i.price * i.quantity, 0);
const find = (args: any) =>
  accounts.find(
    (a) =>
      a.id === args?.comandaId ||
      a.pedidoId === args?.pedidoId ||
      a.pedidoId === args?.order?.pedidoId,
  ) || accounts[0];
const projection = (a: any) => ({
  itemCount: a.items
    .filter((i: any) => i.status === "ativo")
    .reduce((n: number, i: any) => n + i.quantity, 0),
  itemSummary: "",
  basketNumbers: [],
  customerName: a.client.name,
  productionForwarded: a.registered,
  submittedAt: Date.now(),
  payment: {
    method: "cash",
    cashChange: "exact",
    cashTenderCents: null,
    changeCents: null,
    receivedCents: 0,
    balanceCents: Math.round(sum(a) * 100),
  },
});
const rawItems = (a: any) =>
  a.items
    .filter((i: any) => i.status === "ativo")
    .map((i: any) => ({
      id: i.id,
      nome: i.name,
      quantidade: i.quantity,
      preco: i.price,
      subtotal: i.price * i.quantity,
      observacao: i.note,
      status: "ativo",
      roundId: `${a.id}-round-${i.round ?? 1}`,
      snapshot: {
        productDescriptionSnapshot: i.id.includes("-0")
          ? "Pão brioche, hambúrguer artesanal, cheddar, bacon, alface e tomate."
          : "Bebida refrigerada.",
        saleUnit: "unidade",
      },
    }));
function read(name: string, args: any): any {
  const a = find(args),
    totalCents = Math.round(sum(a) * 100);
  if (name === "venda/mesas:tables")
    return {
      version: settingsVersion,
      tableKeys: keys,
      activeKeys: keys,
      groups: [],
      comandas: accounts
        .filter(
          (a) =>
            a.state !== "cancelada" &&
            (!args.search ||
              `${a.client.name} ${a.numero}`
                .toLowerCase()
                .includes(args.search.toLowerCase())),
        )
        .map((a) => ({
          id: a.id,
          tableKey: a.tableKey,
          pedidoId: a.pedidoId,
          numero: a.numero,
          cliente: a.client.name,
          state: a.state,
          total: sum(a),
          cardSummary: projection(a),
        })),
    };
  if (name === "venda/mesas:detail")
    return {
      id: a.id,
      version: a.version,
      pedidoId: a.pedidoId,
      numero: a.numero,
      tableKey: a.tableKey,
      cliente: a.client.name,
      total: sum(a),
      state: a.state,
      currentRound: a.round,
      orderStatus: a.status,
      cancelled: a.state === "cancelada",
      released: null,
      paymentReceived: false,
      emptyCloseEligible: !a.items.some((i: any) => i.status === "ativo"),
      rounds: Array.from({ length: a.round }, (_, i) => ({
        id: `${a.id}-round-${i + 1}`,
        number: i + 1,
        ...(a.registeredRounds.includes(i + 1) ? { registeredAt: 1 } : {}),
      })),
      items: rawItems(a),
    };
  if (name === "venda/presencial:list")
    return {
      page:
        args.view === "served"
          ? accounts
              .filter((a) => a.status === "entregue" && a.state !== "cancelada")
              .map((a) => ({
                id: a.pedidoId,
                numero: a.numero,
                status: a.status,
                modalidade: "mesa",
                mesaNumero: Number(a.tableKey.split(":")[1]),
                mesaArea: a.tableKey.split(":")[0],
                cliente: a.client.name,
                total: sum(a),
                abertura: new Date().toISOString(),
                cardSummary: projection(a),
              }))
          : [],
      isDone: true,
      continueCursor: "",
    };
  if (name === "venda/presencial:detail")
    return {
      id: a.pedidoId,
      numero: a.numero,
      cliente: a.client.name,
      status: a.status,
      total: sum(a),
      modalidade: "mesa",
      mesaNumero: Number(a.tableKey.split(":")[1]),
      mesaArea: "salao",
      observacoes:
        "[TESTE DEC437] Atendimento demonstrativo. Sem movimentação real.",
      itens: rawItems(a),
    };
  if (name === "venda/presencial:events")
    return { page: a.events, isDone: true, continueCursor: "" };
  if (name === "clients/manage:registryState") return { general };
  if (name === "clients/manage:list")
    return {
      page: clients.filter(
        (c) =>
          !args.search ||
          c.name.toLowerCase().includes(args.search.toLowerCase()),
      ),
      isDone: true,
      continueCursor: "",
    };
  if (
    name === "clients/manage:get" ||
    name === "clients/manage:deliveryContact"
  )
    return clients.find((c) => c._id === args.clientId);
  if (name === "catalog/list:listProducts") return products;
  if (name === "catalog/list:listCategories") return [];
  if (name === "catalog/customizations:getProductConfiguration")
    return {
      complementGroups: [],
      upgrades: [],
      pizzaConfiguration: null,
      pizzaFlavors: [],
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
          value === "served"
            ? accounts.length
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
  if (name === "operations/manualOrderContacts:inbox") return { orders: [] };
  if (name === "chat/native:context") return { available: true, orders: [] };
  if (name === "administration/central:notificationSnapshot") return [];
  if (name === "operations/returns:availability")
    return {
      canApply: false,
      targets: [],
      stage: "Servidos",
      fingerprint: `qa452-${a.version}`,
      items: [],
    };
  if (name === "operations/orderPrints:history") return [];
  if (
    name === "operations/fulfillment:correctionTaskList" ||
    name === "operations/fulfillment:correctionTaskReport" ||
    name === "operations/fulfillment:correctionTaskHistory"
  )
    return { page: [], isDone: true, continueCursor: "" };
  if (name === "operations/fulfillment:detail")
    return {
      state: "released",
      cancelled: false,
      changed: false,
      items: rawItems(a).map((i: any) => ({
        key: i.id,
        name: i.nome,
        quantity: i.quantidade,
        prepared: true,
        details: [],
      })),
      checkedKeys: rawItems(a).map((i: any) => i.id),
      numbers: [],
      basketIssue: "",
      impediment: "",
      sender: { actor: { name: "João · Preparo" }, at: Date.now() - 1800000 },
      owner: { actor: { name: "Ana · Garçom" }, at: Date.now() - 900000 },
      released: { actor: { name: "Ana · Garçom" }, at: Date.now() - 600000 },
      service: { actor: { name: "Ana · Garçom" }, at: Date.now() - 300000 },
      destination: "table",
      events: [],
      canAct: false,
      canServe: false,
    };
  if (name === "operations/changes:detail")
    return {
      number: `#${a.numero}`,
      customer: a.client.name,
      totalCents,
      deliveryCents: 0,
      discountCents: 0,
      fingerprint: `qa452-${a.version}`,
      changes: [],
      cancelled: a.state === "cancelada",
      items: rawItems(a).map((i: any) => ({
        key: i.id,
        name: i.nome,
        quantity: i.quantidade,
        unitCents: Math.round(i.preco * 100),
        note: i.observacao,
      })),
      canAuthorize: false,
      canSaveDirect: true,
      canRemoveItems: true,
      canCancelDirect: true,
      automaticPrices: true,
      financeAvailable: false,
    };
  if (name === "operations/orderPayment:detail")
    return {
      order: args.order,
      number: `#${a.numero}`,
      customer: a.client.name,
      totalCents,
      totalBrutoCents: totalCents,
      discountCents: 0,
      receivedCents: 0,
      cancelled: false,
      closed: false,
      canEdit: false,
      canReceive: totalCents > 0,
      collectionAt: "counter",
      fulfillment: "counter",
      preference: {
        method: "cash",
        cashChange: "exact",
        cashTenderCents: null,
      },
      fingerprint: `qa452-${a.version}`,
    };
  if (name === "operations/finance:detail")
    return {
      order: args.order,
      number: `#${a.numero}`,
      customer: a.client.name,
      totalCents,
      preference: "cash",
      delivery: false,
      ready: true,
      record: null,
      expectedCashCents: 0,
      settlementRequired: false,
      assignedName: null,
      dispatchState: null,
      physicalConfirmed: true,
      basketPending: false,
      dispatchIssue: null,
      balanceCents: totalCents,
    };
  if (name === "operations/fulfillment:serviceDeliveryContext")
    return { items: [], fingerprint: `qa452-${a.version}` };
  if (
    name.endsWith(":events") ||
    name.endsWith(":history") ||
    name.endsWith(":list") ||
    name.endsWith(":search")
  )
    return { page: [], isDone: true, continueCursor: "" };
  return undefined;
}
function emit() {
  cache.clear();
  watchers.forEach((fn) => fn());
}
function write(name: string, args: any): any {
  if (args?.credential !== credential) throw Error("Gravação real bloqueada");
  const replayKey = name + (args.requestId ?? args.operationId ?? "");
  const fingerprint = JSON.stringify(args),
    previous = replays.get(replayKey);
  if (previous) {
    if (previous.fingerprint !== fingerprint) throw Error("Conflito no teste");
    return previous.result;
  }
  let a = find(args);
  if (name === "venda/mesas:openComanda") {
    if (args.expectedVersion !== settingsVersion)
      throw Error("Mesas atualizadas");
    const c = clients.find((c) => c._id === args.clientId);
    if (!c) throw Error("Cliente inválido");
    a = account(`DEMO${++sequence}`, args.tableKey, c, []);
    a.status = "aberto";
    a.registered = false;
    accounts.push(a);
    settingsVersion++;
  } else if (name === "venda/mesas:addConfiguredItems") {
    if (args.expectedVersion !== a.version) throw Error("Conta atualizada");
    for (const item of args.items) {
      const p = products.find((p) => p._id === item.productKey);
      if (!p || !Number.isInteger(item.quantity) || item.quantity <= 0)
        throw Error("Quantidade inválida");
      a.items.push({
        ...p,
        id: `qa452-new-${++sequence}`,
        quantity: item.quantity,
        status: "ativo",
        note: item.note ?? "",
        round: a.round,
      });
    }
  } else if (name === "venda/mesas:updateLine") {
    if (args.expectedVersion !== a.version) throw Error("Conta atualizada");
    const i = a.items.find((i: any) => i.id === args.itemId);
    if (!i) throw Error("Item indisponível");
    if (args.quantity === 0) i.status = "cancelado";
    else {
      i.quantity = args.quantity;
      i.note = args.note;
    }
  } else if (name === "venda/mesas:registerRound") {
    a.registered = true;
    a.registeredRounds.push(a.round);
    a.round++;
    a.status = "em_producao";
  } else if (name === "venda/mesas:changeState") {
    if (args.expectedVersion !== a.version) throw Error("Conta atualizada");
    a.state = args.state;
  } else if (name === "operations/changes:save") {
    if (args.expectedFingerprint !== `qa452-${a.version}`)
      throw Error("Conta atualizada");
    for (const line of args.input.lines) {
      const item = a.items.find((i: any) => i.id === line.key);
      if (item) {
        item.quantity = line.quantity;
        item.note = line.note;
        if (!line.quantity) item.status = "cancelado";
      }
    }
  } else
    throw Error(
      "Ação fora das etapas 01 e 02 neste teste. Nenhum registro real foi alterado.",
    );
  a.version++;
  a.events.unshift({
    id: `event-${++sequence}`,
    tipo: "pedido_alterado",
    horario: new Date().toISOString(),
    colaborador: actor.name,
    summary: name,
  });
  const result = {
    comandaId: a.id,
    pedidoId: a.pedidoId,
    numero: a.numero,
    version: a.version,
    state: "approved",
  };
  replays.set(replayKey, { fingerprint, result });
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
      onUpdate: (fn: () => void) => {
        watchers.add(fn);
        return () => watchers.delete(fn);
      },
      journal: () => undefined,
    };
  },
  mutation: async () => {
    throw Error("Gravação externa bloqueada");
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
    } catch (e) {
      return new Response(
        JSON.stringify({ status: "error", errorMessage: String(e) }),
        { headers: { "Content-Type": "application/json" } },
      );
    }
  }
  if (url.includes("/api/action") || (init?.method ?? "GET") !== "GET")
    throw Error("Gravação externa bloqueada");
  return realFetch(input, init);
};
function Phone() {
  const [night, setNight] = useState(
    new URLSearchParams(location.search).get("frame") === "night",
  );
  return (
    <ConvexProvider client={client}>
      <OperatorContext.Provider
        value={{
          credential,
          ready: true,
          operator: actor,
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
                openHistory: () => toast.info("Histórico no menu da conta"),
              }}
            >
              <CatalogOperationFeedbackProvider>
                <AdministrativeArrivalProvider>
                  <NativeChatProvider>
                    <OperationalViewport
                      notice={
                        <AuthorizationNotice entries={[]} onOpen={() => {}} />
                      }
                    >
                      <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                        <span>452 · Teste isolado · Etapas 01 e 02</span>
                        <Button
                          variant="contextual"
                          className="min-h-9"
                          onClick={() => {
                            document.documentElement.classList.toggle(
                              "dark",
                              !night,
                            );
                            setNight(!night);
                          }}
                        >
                          {night ? "Dia" : "Noite"}
                        </Button>
                      </div>
                      <PresencialPage
                        initialView="mesa"
                        onBack={() => toast.info("Voltar a Pedidos")}
                        onStartSale={() =>
                          toast.info(
                            "PDV existente · fora deste teste de Mesas",
                          )
                        }
                      />
                    </OperationalViewport>
                  </NativeChatProvider>
                </AdministrativeArrivalProvider>
                <Toaster />
              </CatalogOperationFeedbackProvider>
            </OperationalNavigationContext.Provider>
          </OperatorAppearanceProvider>
        </MemoryRouter>
      </OperatorContext.Provider>
    </ConvexProvider>
  );
}
function Preview() {
  const [width, setWidth] = useState(390);
  return (
    <main style={{ padding: 16, fontFamily: "Poppins,sans-serif" }}>
      <p>
        452 · Mesas e fichas e Conta aberta · Componentes reais, dados
        demonstrativos. Mesa 13: uma ficha; Mesa 12: duas. Gravações externas
        bloqueadas.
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
      <iframe
        title="Prévia mobile"
        src="?frame=day"
        width={width}
        height={900}
        style={{
          display: "block",
          marginTop: 12,
          border: "1px solid #91998d",
          borderRadius: 16,
        }}
      />
    </main>
  );
}

const frame = new URLSearchParams(location.search).get("frame");
if (frame) {
  document.documentElement.classList.toggle("dark", frame === "night");
  writeOperatorPreferences("QA452", { interfaceScale: "normal" });
}
const root = createRoot(document.getElementById("root")!);
root.render(frame ? <Phone /> : <Preview />);
if (import.meta.hot) import.meta.hot.dispose(() => root.unmount());
