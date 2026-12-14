/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated QA adapter: real screens, local records, real network writes blocked. */
import { useState } from "react";
import {
  isValidSaleQuantity,
  saleTotalCents,
} from "/convex/catalog/saleQuantity";
import snapshot from "./453-catalog.json";
import { AdministrativeArrivalProvider } from "/src/pages/dashboard/_components/AdministrativeArrivalPlacement";
import { AuthorizationNotice } from "/src/pages/dashboard/_components/AuthorizationNotice";
import { OperationalDialog } from "/src/pages/dashboard/_components/OperationalDialog";
import type { CentralNotification } from "/convex/administration/contracts";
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
import { isValidCpf } from "/convex/clients/contracts";
import { normalizeSearchText, rankNameMatch } from "/convex/textSearch";
const actor = {
  operatorId: "QA456",
  name: "Ana · teste",
  role: "gerente",
  units: ["matriz"],
};
const scope = {
  credential: "qa456-local-only-" + "0".repeat(48),
  unit: "matriz",
};
const general = {
  _id: "qa456-general",
  name: "Consumidor final",
  code: 1,
  kind: "general",
  complete: true,
  unit: "matriz",
  phone: "",
  addresses: [],
  cpf: "",
  cpfAuthorized: false,
  ruralCustomer: false,
  version: 1,
};
const clients: any[] = [
  general,
  {
    ...general,
    _id: "qa456-ana",
    code: 2,
    kind: "presencial",
    name: "Ana · exemplo",
    phone: "69999990000",
  },
  {
    ...general,
    _id: "qa456-carlos",
    code: 3,
    kind: "presencial",
    name: "Carlos · exemplo",
    phone: "69999991111",
  },
  {
    ...general,
    _id: "qa456-joao",
    code: 4,
    kind: "presencial",
    name: "João Silva · exemplo",
    phone: "69999992222",
  },
];
let activeClient: any = general;
const fixture = snapshot as unknown as {
  products: any[];
  categories: any[];
  configurations: Record<string, any>;
};
const products = fixture.products;
let mode =
    new URLSearchParams(location.search).get("mode") === "mesa"
      ? "mesa"
      : "pdv",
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
  _id: "qa456-order",
  unit: "matriz",
  numero: "DEMO456",
  status,
  statusEntidade: "ativo",
  totalLiquido: total(),
  totalBruto: total(),
  modalidadeAtendimento: "consumo_local",
  canalOrigem: "balcao",
  clienteNomeSnapshot: activeClient.name,
  clienteTelefoneSnapshot: activeClient.phone,
  clientRegistrationId: activeClient._id,
});
const detail = () => ({
  id: "qa456-comanda",
  tableKey: "salao:12",
  version,
  state: "aberta",
  currentRound: 1,
  pedidoId: "qa456-order",
  numero: "DEMO456",
  cliente: general.name,
  total: total(),
  orderStatus: status,
  cancelled: false,
  released: null,
  paymentReceived: false,
  emptyCloseEligible: !rows.some((i) => i.statusEntidade === "ativo"),
  rounds: [{ id: "qa456-round", number: 1 }],
  items: rows.map((i) => ({
    id: i._id,
    nome: i.nomeProdutoSnapshot,
    quantidade: i.quantidade,
    preco: i.precoProdutoSnapshot,
    subtotal: i.subtotal,
    status: i.statusEntidade,
    roundId: "qa456-round",
    observacao: i.observacaoItem,
    snapshot: { saleUnit: i.configurationSnapshot?.saleUnit },
  })),
});
function read(name: string, args: any): any {
  if (name === "catalog/list:listProducts") return products;
  if (name === "catalog/list:listCategories") return fixture.categories;
  if (name === "catalog/customizations:getProductConfiguration")
    return fixture.configurations[args.productId];
  if (name === "venda/cart:draft") {
    const item = rows.find((i) => i._id === args.itemId);
    if (!item) throw Error("Item indisponível");
    return {
      item,
      revision: cartItemRevision(item),
      input: {
        ...item.qaInput,
        quantity: item.quantidade,
        note: item.observacaoItem,
      },
    };
  }
  if (name === "clients/manage:registryState") return { general };
  if (name === "clients/manage:list")
    return {
      page: clients.filter((c) => {
        const term = normalizeSearchText(args?.search ?? "");
        return (
          !term ||
          (/^\d+$/.test(term)
            ? Number(term) === c.code || c.phone.includes(term)
            : rankNameMatch(c.name, term) !== null)
        );
      }),
      isDone: true,
      continueCursor: "",
    };
  if (
    name === "clients/manage:deliveryContact" ||
    name === "clients/manage:get"
  )
    return clients.find((c) => c._id === args.clientId);
  if (name === "venda/cart:detail")
    return {
      pedido: order(),
      itens: rows.filter((i) => i.statusEntidade === "ativo"),
    };
  if (name === "venda/cart:review")
    return {
      ...read("venda/cart:detail", args),
      hash: `qa456-${version}`,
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
          id: "qa456-comanda",
          tableKey: "salao:12",
          state: "aberta",
          pedidoId: "qa456-order",
          numero: "DEMO456",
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
      fingerprint: `qa456-${version}`,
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
  if (!args?.credential?.startsWith("qa456-local-only-"))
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
  let clientResult: any;
  if (name === "clients/manage:createOrder")
    activeClient = clients.find((c) => c._id === args.clientId) ?? general;
  if (name === "clients/manage:save") {
    if (!args.profile.name.trim() || !args.profile.phone.trim())
      throw Error("Confira os dados obrigatórios");
    if (args.cpf && !isValidCpf(args.cpf)) throw Error("CPF inválido");
    if (
      args.profile.addresses.some(
        (a: any) =>
          !a.logradouro.trim() || !a.numero.trim() || !a.bairro.trim(),
      )
    )
      throw Error("Confira o endereço");
    clientResult = {
      ...general,
      ...args.profile,
      _id: `qa456-client-${++sequence}`,
      code: clients.length + 1,
      kind: "presencial",
      cpf: args.cpf,
      complete: Boolean(args.cpf || args.authorizeWithoutCpf),
      cpfAuthorized: Boolean(args.authorizeWithoutCpf),
      version: 1,
    };
    clients.push(clientResult);
  } else if (name === "clients/manage:selectForOrder") {
    if (args.expectedClientId !== activeClient._id)
      throw Error("Cliente atualizado");
    activeClient = clients.find((c) => c._id === args.clientId);
    clientResult = { clientId: activeClient._id };
  } else if (name === "clients/manage:createOrder" && !args.items) {
    // The isolated order is represented by the synthetic return value below.
  } else if (
    name === "clients/manage:createOrder" ||
    name === "venda/configuredItems:add" ||
    name === "venda/mesas:addConfiguredItems"
  ) {
    for (const item of args.items) {
      const p = products.find(
        (p) => p._id === item.productKey || p.documentKey === item.productKey,
      )!;
      if (!p || !isValidSaleQuantity(item.quantity, p.saleUnit))
        throw Error("Confira a quantidade");
      rows.push({
        _id: `qa456-line-${++sequence}`,
        pedidoId: "qa456-order",
        unit: "matriz",
        nomeProdutoSnapshot: item.pizza
          ? `Pizza ${item.pizza.size} - ${item.pizza.flavorKeys.map((key: string) => products.find((flavor) => flavor.documentKey === key || flavor._id === key)?.name?.replace(/^pizza\s+/i, "") ?? "").join(" / ")}`
          : p.name,
        produtoId: p._id,
        quantidade: item.quantity,
        precoProdutoSnapshot: item.expectedUnitCents / 100,
        qaInput: { ...item },
        configurationSnapshot: {
          unitCents: item.expectedUnitCents,
          note: item.note ?? "",
          saleUnit: p.saleUnit ?? "unidade",
          productKey: p.documentKey,
          pizza: item.pizza ? { kind: "salgada" } : undefined,
        },
        subtotal:
          saleTotalCents(item.expectedUnitCents, item.quantity, p.saleUnit) /
          100,
        statusEntidade: "ativo",
        observacaoItem: item.note ?? "",
        dataAdicionado: new Date().toISOString(),
      });
    }
  } else if (name === "venda/cart:edit") {
    const item = rows.find((i) => i._id === args.itemId);
    if (!item || args.expectedRevision !== cartItemRevision(item))
      throw Error("Item atualizado");
    const input = args.input;
    if (
      !Number.isSafeInteger(input.expectedUnitCents) ||
      input.expectedUnitCents < 0 ||
      !isValidSaleQuantity(input.quantity, item.configurationSnapshot?.saleUnit)
    )
      throw Error("Confira a quantidade e o valor");
    item.qaInput = { ...input };
    item.quantidade = input.quantity;
    item.precoProdutoSnapshot = input.expectedUnitCents / 100;
    item.subtotal =
      saleTotalCents(
        input.expectedUnitCents,
        input.quantity,
        item.configurationSnapshot?.saleUnit,
      ) / 100;
    item.observacaoItem = input.note ?? "";
    item.configurationSnapshot = {
      ...item.configurationSnapshot,
      unitCents: input.expectedUnitCents,
      note: input.note ?? "",
    };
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
        saleTotalCents(
          Math.round(item.precoProdutoSnapshot * 100),
          args.quantity,
          item.configurationSnapshot?.saleUnit,
        ) / 100;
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
    text: `Ana · ${mode === "pdv" ? "PDV" : "Mesa 12"} · ${name.endsWith(":save") ? "Cadastrou cliente" : name.endsWith(":selectForOrder") ? "Selecionou cliente " + activeClient.name : name.endsWith(":remove") || args.quantity === 0 ? "Retirou item" : name.includes("updateLine") ? "Editou quantidade/observação" : name.includes("add") ? "Lançou item" : name.includes("createOrder") ? "Abriu pedido" : "Encaminhou pedido"} · R$ ${before.toFixed(2)} → R$ ${total().toFixed(2)}`,
    at: new Date().toLocaleTimeString("pt-BR"),
  });
  const result = clientResult ?? {
    pedidoId: "qa456-order",
    numero: "DEMO456",
    comandaId: "qa456-comanda",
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
  const notices: CentralNotification[] = [];
  const [openedNotice, setOpenedNotice] = useState<CentralNotification | null>(
    null,
  );
  const [night, setNight] = useState(
    document.documentElement.classList.contains("dark"),
  );
  const [tab, setTab] = useState(
      new URLSearchParams(location.search).get("mode") === "mesa"
        ? "mesa"
        : "pdv",
    ),
    [tick, setTick] = useState(0),
    [screen, setScreen] = useState<any>({
      kind: "comanda",
      key: "salao:12",
      id: "qa456-comanda",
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
      <AdministrativeArrivalProvider>
        <NativeChatProvider>
          <OperationalViewport
            notice={
              <AuthorizationNotice entries={notices} onOpen={setOpenedNotice} />
            }
          >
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
                  456 · Incluir direto · Teste isolado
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
                      pageHeadingProvided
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
            <OperationalDialog
              open={Boolean(openedNotice)}
              title={openedNotice?.title ?? "Aviso de teste"}
              onClose={() => setOpenedNotice(null)}
            >
              <p>
                Dados demonstrativos · nenhuma decisão financeira real é
                executada neste preview.
              </p>
              <p>
                {openedNotice?.customerName} {openedNotice?.orderNumber}
              </p>
            </OperationalDialog>
          </OperationalViewport>
        </NativeChatProvider>
      </AdministrativeArrivalProvider>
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
        456 · Busque por pizza, tradicional ou pizza tradicional no PDV e na
        Mesa 12. Fotos, opções e preços do catálogo público; atendimento
        demonstrativo em memória. Gravações externas bloqueadas.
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
        <iframe
          title="Prévia mobile"
          src="?frame=day"
          width={width}
          height={900}
          style={{
            border: "1px solid #91998d",
            borderRadius: 16,
            display: "block",
          }}
        />{" "}
      </div>
    </main>
  );
}
const frame = new URLSearchParams(location.search).get("frame");
if (frame) document.documentElement.classList.toggle("dark", frame === "night");
const root = createRoot(document.getElementById("root")!);
root.render(frame ? <Phone /> : <Preview />);
if (import.meta.hot) import.meta.hot.dispose(() => root.unmount());
