import { withApprovedCatalogImages } from "/src/pages/catalog/_components/catalogProductImages";
import { withPizzaKind } from "/src/pages/catalog/_components/catalogPizzaProducts";
import ProductSheet from "/src/pages/catalog/_components/ProductSheet";
import PizzaBuilder from "/src/pages/catalog/_components/PizzaBuilder";
import { OperationalCatalogLayer } from "/src/pages/catalog/_components/OperationalCatalogLayer";
import {
  CatalogActionBar,
  catalogPrimaryActionClassName,
} from "/src/pages/catalog/_components/CatalogActionBar";
import { operationalProduct } from "/src/pages/catalog/_components/operationalProducts";
/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated QA adapter: real screens, local records, real network writes blocked. */
import { useState } from "react";
import ItemLinhaDetalhe from "/src/pages/acompanhamento/_components/ItemLinhaDetalhe";
import PedidoCard from "/src/pages/acompanhamento/_components/PedidoCard";
import Carrinho, { type CartItem } from "/src/pages/venda/_components/Carrinho";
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
  operatorId: "QA466",
  name: "Ana · teste",
  role: "gerente",
  units: ["matriz"],
};
const scope = {
  credential: "qa466-local-only-" + "0".repeat(48),
  unit: "matriz",
};
const general = {
  _id: "qa466-general",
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
    _id: "qa466-ana",
    code: 2,
    kind: "presencial",
    name: "Ana · exemplo",
    phone: "69999990000",
  },
  {
    ...general,
    _id: "qa466-carlos",
    code: 3,
    kind: "presencial",
    name: "Carlos · exemplo",
    phone: "69999991111",
  },
  {
    ...general,
    _id: "qa466-joao",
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
const products = fixture.products.map((product) => ({
  ...operationalProduct(product),
  catalogPizzaKind:
    fixture.configurations[product._id]?.pizzaConfiguration?.pizzaKind,
  hasCustomizations: Boolean(
    fixture.configurations[product._id]?.complementGroups?.length ||
    fixture.configurations[product._id]?.upgrades?.length,
  ),
}));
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
  _id: "qa466-order",
  unit: "matriz",
  numero: "DEMO466",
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
  id: "qa466-comanda",
  tableKey: "salao:12",
  version,
  state: "aberta",
  currentRound: 1,
  pedidoId: "qa466-order",
  numero: "DEMO466",
  cliente: general.name,
  total: total(),
  orderStatus: status,
  cancelled: false,
  released: null,
  paymentReceived: false,
  emptyCloseEligible: !rows.some((i) => i.statusEntidade === "ativo"),
  rounds: [{ id: "qa466-round", number: 1 }],
  items: rows.map((i) => ({
    id: i._id,
    nome: i.nomeProdutoSnapshot,
    quantidade: i.quantidade,
    preco: i.precoProdutoSnapshot,
    subtotal: i.subtotal,
    status: i.statusEntidade,
    roundId: "qa466-round",
    observacao: i.observacaoItem,
    snapshot: { saleUnit: i.configurationSnapshot?.saleUnit },
  })),
});
function projectReviewLine(item: any, input: any) {
  const product = products.find(
    (p) => p._id === input.productKey || p.documentKey === input.productKey,
  )!;
  const resolved = reviewItem(input, product);
  return {
    ...item,
    qaInput: { ...input },
    quantidade: input.quantity,
    observacaoItem: input.note,
    nomeProdutoSnapshot: resolved.name,
    configurationSnapshot: resolved,
    precoProdutoSnapshot: resolved.unitCents / 100,
    subtotal: resolved.totalCents / 100,
  };
}
function read(name: string, args: any): any {
  if (name === "venda/cart:previewEdit") {
    const item = rows.find((i) => i._id === args.itemId);
    if (!item || args.expectedRevision !== cartItemRevision(item))
      throw Error("Item atualizado");
    return {
      item: projectReviewLine(item, args.input),
      revision: cartItemRevision(item),
    };
  }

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
      hash: `qa466-${version}`,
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
          id: "qa466-comanda",
          tableKey: "salao:12",
          state: "aberta",
          pedidoId: "qa466-order",
          numero: "DEMO466",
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
      fingerprint: `qa466-${version}`,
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
// Resolve the local demonstration snapshot for the real read-only review.
// This never writes to the catalog or to an operational order.
function reviewItem(input: any, product: any) {
  const findProduct = (key: string) =>
    products.find((p) => p.documentKey === key || p._id === key);
  const configuration = fixture.configurations[product._id];
  const option = product.options?.find(
    (o: any) => o.documentKey === input.optionKey || o._id === input.optionKey,
  );
  const complements = (input.complements ?? []).flatMap((selection: any) =>
    (configuration?.complementGroups ?? []).flatMap((group: any) =>
      group.items
        .filter(
          (part: any) =>
            part.documentKey === selection.key || part._id === selection.key,
        )
        .map((part: any) => ({
          groupId: group._id,
          groupKey: group.documentKey,
          groupName: group.name,
          itemId: part._id,
          itemKey: part.documentKey,
          name: part.name,
          quantity: selection.quantity,
          scope: "product",
          operation:
            part.metadata?.interactionType === "removal"
              ? "removal"
              : "addition",
          unitCents: Math.round((part.price ?? 0) * 100),
          groupVersion: group.version,
          itemVersion: part.version,
          linkVersion: "qa",
        })),
    ),
  );
  const pizza = input.pizza
    ? {
        size: input.pizza.size,
        kind: configuration?.pizzaConfiguration?.pizzaKind ?? "salgada",
        policy:
          configuration?.pizzaConfiguration?.pricingPolicy ??
          "media_arredondada_050",
        border: null,
        flavors: input.pizza.flavorKeys.map((key: string, index: number) => {
          const flavor = findProduct(key)!;
          const config = fixture.configurations[flavor._id];
          const keys = input.pizza.removed[index === 0 ? "flavor1" : "flavor2"];
          return {
            id: flavor._id,
            key: flavor.documentKey,
            name: flavor.name,
            description: flavor.description,
            unitCents: input.expectedUnitCents,
            productVersion: flavor.version,
            configurationVersion: "qa",
            availabilityVersion: null,
            option: null,
            removals: (config?.complementGroups ?? [])
              .flatMap((group: any) => group.items)
              .filter(
                (part: any) =>
                  keys.includes(part.documentKey) ||
                  keys.includes(part._id) ||
                  keys.some(
                    (key: string) =>
                      normalizeSearchText(key) ===
                      normalizeSearchText(part.name),
                  ),
              )
              .map((part: any) => ({
                id: part._id,
                key: part.documentKey,
                name: part.name,
                version: part.version,
              })),
          };
        }),
      }
    : null;
  return {
    itemKey: input.itemKey,
    productId: product._id,
    productKey: product.documentKey,
    name: pizza
      ? `Pizza ${pizza.size} - ${pizza.flavors.map((f: any) => f.name.replace(/^pizza\s+/i, "")).join(" / ")}`
      : product.name,
    saleUnit: product.saleUnit ?? "unidade",
    description: product.description ?? "",
    categoryId: product.categoryId,
    categoryName:
      fixture.categories.find((c) => c._id === product.categoryId)?.name ?? "",
    productVersion: product.version ?? "qa",
    categoryVersion: "qa",
    origin: product.origin ?? null,
    productionSector: product.productionSector ?? null,
    documentVersion: product.documentVersion ?? null,
    availabilityVersion: null,
    quantity: input.quantity,
    note: input.note ?? "",
    option: option
      ? {
          id: option._id,
          key: option.documentKey,
          label: option.label,
          type: option.optionType,
          metadata: option.metadata ?? null,
          version: option.version,
        }
      : null,
    legacySizeLabel: null,
    baseCents: input.expectedUnitCents,
    unitCents: input.expectedUnitCents,
    totalCents: saleTotalCents(
      input.expectedUnitCents,
      input.quantity,
      product.saleUnit,
    ),
    upgrade: null,
    complements,
    pizza,
  };
}
function write(name: string, args: any): any {
  if (!args?.credential?.startsWith("qa466-local-only-"))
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
      _id: `qa466-client-${++sequence}`,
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
        _id: `qa466-line-${++sequence}`,
        pedidoId: "qa466-order",
        unit: "matriz",
        nomeProdutoSnapshot: item.pizza
          ? `Pizza ${item.pizza.size} - ${item.pizza.flavorKeys.map((key: string) => products.find((flavor) => flavor.documentKey === key || flavor._id === key)?.name?.replace(/^pizza\s+/i, "") ?? "").join(" / ")}`
          : p.name,
        produtoId: p._id,
        quantidade: item.quantity,
        precoProdutoSnapshot: item.expectedUnitCents / 100,
        qaInput: { ...item },
        configurationSnapshot: reviewItem(item, p),
        subtotal:
          saleTotalCents(item.expectedUnitCents, item.quantity, p.saleUnit) /
          100,
        statusEntidade: "ativo",
        observacaoItem: item.note ?? "",
        dataAdicionado: new Date().toISOString(),
      });
    }
  } else if (name === "venda/cart:saveReviewEdits") {
    const active = rows.filter((i) => i.statusEntidade === "ativo");
    if (
      active.length !== args.expectedItems.length ||
      args.expectedItems.some((expected: any) => {
        const item = active.find((i) => i._id === expected.itemId);
        return !item || cartItemRevision(item) !== expected.revision;
      })
    )
      throw Error("Pedido atualizado");
    const updates = args.changes.map((change: any) => {
      const item = active.find((i) => i._id === change.itemId)!;
      if (change.quantity === 0)
        return { ...item, statusEntidade: "cancelado" };
      return projectReviewLine(item, {
        ...(change.input ?? item.qaInput),
        quantity: change.quantity,
        note: change.note,
      });
    });
    for (const item of updates)
      Object.assign(
        rows.find((i) => i._id === item._id)!,
        item,
      );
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
      quantity: input.quantity,
      totalCents: Math.round(item.subtotal * 100),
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
      item.configurationSnapshot = {
        ...item.configurationSnapshot,
        quantity: args.quantity,
        totalCents: Math.round(item.subtotal * 100),
        note: args.note ?? item.configurationSnapshot.note,
      };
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
    text: `Ana · ${mode === "pdv" ? "PDV" : "Mesa 12"} · ${name.endsWith(":save") ? "Cadastrou cliente" : name.endsWith(":selectForOrder") ? "Selecionou cliente " + activeClient.name : name.endsWith(":remove") || args.quantity === 0 ? "Retirou item" : name.endsWith(":saveReviewEdits") ? "Editou pedido" : name.includes("updateLine") ? "Editou quantidade/observação" : name.includes("add") ? "Lançou item" : name.includes("createOrder") ? "Abriu pedido" : "Encaminhou pedido"} · R$ ${before.toFixed(2)} → R$ ${total().toFixed(2)}`,
    at: new Date().toLocaleTimeString("pt-BR"),
  });
  const result =
    name === "venda/cart:saveReviewEdits"
      ? read("venda/cart:review", args)
      : (clientResult ?? {
          pedidoId: "qa466-order",
          numero: "DEMO466",
          comandaId: "qa466-comanda",
          version,
        });
  replays.set(key, { signature, result });
  emit();
  return result;
}
if (new URLSearchParams(location.search).get("sample") === "summary") {
  const first = products.find((p) => /^(Pizza )?Tradicional$/i.test(p.name))!;
  const second = products.find((p) =>
    /^(Pizza )?Moda Alvorada$/i.test(p.name),
  )!;
  const option = first.options.find(
    (o: any) => o.metadata?.size === "M" || o.label === "Média",
  )!;
  write("venda/configuredItems:add", {
    ...scope,
    requestId: "qa466-summary",
    items: [
      {
        itemKey: "qa466-pizza",
        productKey: first.documentKey ?? first._id,
        quantity: 2,
        optionKey: null,
        legacySizeIndex: null,
        complements: [],
        upgradeKey: null,
        note: "Teste",
        expectedUnitCents: Math.round(option.price * 100),
        pizza: {
          mode: "double",
          size: "M",
          flavorKeys: [
            first.documentKey ?? first._id,
            second.documentKey ?? second._id,
          ],
          borderKey: "none",
          removed: { flavor1: [], flavor2: [] },
          previewComplements: [],
        },
      },
    ],
  });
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
  const [audit, setAudit] = useState(
    new URLSearchParams(location.search).get("mode") === "audit",
  );
  const notices: CentralNotification[] = new URLSearchParams(
    location.search,
  ).has("notice")
    ? [
        {
          key: "qa466-notice",
          fingerprint: "1",
          title: "Aviso demonstrativo",
          kind: "request",
          source: "message",
          sender: "Ana",
          area: "pedidos",
          date: "2026-10-26T12:00:00Z",
          acknowledged: false,
          requiresAuthorization: true,
          financialAuthorization: true,
        },
      ]
    : [];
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
      id: "qa466-comanda",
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
            <OperationalReadingSurface
              scale={
                new URLSearchParams(location.search).get("scale") === "large"
                  ? "large"
                  : undefined
              }
            >
              <div className="flex flex-wrap gap-2 p-2">
                <Button
                  variant="contextual"
                  onClick={() => {
                    mode = "pdv";
                    setAudit(false);
                    setTab("pdv");
                  }}
                >
                  PDV
                </Button>
                <Button
                  variant="contextual"
                  onClick={() => {
                    mode = "mesa";
                    setAudit(false);
                    setTab("mesa");
                  }}
                >
                  Mesa 12
                </Button>
                <Button variant="contextual" onClick={() => setAudit(true)}>
                  Verificar padrões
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
                  466 · Rodapé canônico · Teste isolado
                </span>
              </div>
              {new URLSearchParams(location.search).has("demo") ? (
                <FooterSample />
              ) : audit ? (
                <QuantitySamples />
              ) : tab === "pdv" ? (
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
const auditOpenedAt = new Date(Date.now() - 60000).toISOString();
function QuantitySamples() {
  const items = [
    {
      _id: "qa466-old-line",
      nomeProdutoSnapshot: "Pizza Tradicional",
      quantidade: 1,
      precoProdutoSnapshot: 60,
      subtotal: 60,
      catalogSnapshot: {
        complements: [
          {
            groupNameSnapshot: "Adicionais",
            quantity: 2,
            itemNameSnapshot: "Queijo",
          },
        ],
      },
    },
  ] as unknown as CartItem[];
  return (
    <main className="space-y-5 p-3">
      <h1 className="text-xl font-bold">Conferência de quantidades</h1>
      <p className="text-sm text-muted-foreground">
        Dados fictícios · componentes reais · nenhuma gravação externa
      </p>
      <section className="rounded-2xl border border-border bg-card p-3">
        <h2 className="font-bold">01 — Acompanhamento</h2>
        <ItemLinhaDetalhe
          nome="Coca-Cola"
          quantidade={1}
          subtotal={9}
          statusProducao="pronto"
        />
        <ItemLinhaDetalhe
          nome="Leite"
          quantidade={9}
          subtotal={45}
          statusProducao="pronto"
        />
        <ItemLinhaDetalhe
          nome="Pão"
          quantidade={0.25}
          saleUnit="kg"
          subtotal={3}
          statusProducao="pronto"
        />
      </section>
      <section className="space-y-3">
        <h2 className="font-bold">02 — Adicionais de pedido anterior</h2>
        <Carrinho items={items} readOnly embedded totalLiquido={60} />
      </section>
      <section className="space-y-3">
        <h2 className="font-bold">03 — Progresso</h2>
        <PedidoCard
          numero="DEMO466"
          status="em_producao"
          modalidade="mesa"
          canalOrigem="balcao"
          dataAbertura={auditOpenedAt}
          itensAtivos={2}
          itensProntos={1}
          totalLiquido={60}
          onClick={() => {}}
        />
      </section>
    </main>
  );
}

// Real canonical sheets with registered options, in-memory callback and no order submission.
function FooterSample() {
  const params = new URLSearchParams(location.search),
    demo = params.get("demo") ?? "double";
  const [open, setOpen] = useState(false),
    [last, setLast] = useState("");
  const quantity = Math.max(1, Math.min(10000, Number(params.get("qty")) || 1));
  const editing = demo.startsWith("edit-") || demo.startsWith("request-");
  const requesting = demo.startsWith("request-");
  const kind = demo.replace(/^(edit-|request-)/, "");
  const full = withApprovedCatalogImages(
    products.map((p: any) => ({
      ...p,
      fallbackConfiguration: fixture.configurations[p._id],
    })) as any,
  ) as any[];
  const first = full.find((p: any) => /^(Pizza )?Tradicional$/i.test(p.name))!;
  const second = full.find((p: any) =>
    /^(Pizza )?Moda Alvorada$/i.test(p.name),
  )!;
  const flavors = withPizzaKind([first, second] as any);
  const product =
    kind === "drink"
      ? full.find((p: any) => p.name === "Coca-Cola")!
      : kind === "weight"
        ? full.find((p: any) => p.saleUnit === "kg")!
        : full.find((p: any) => /^Misto Quente$/i.test(p.name))!;
  const note = "";
  const closed = () => setOpen(false);
  const saved = (_product: any, count = quantity) => {
    setLast("Conferido localmente · quantidade " + count);
    setOpen(false);
  };
  const initialPizza = {
    mode: kind === "single" ? "single" : "double",
    selectedFlavorKind: "savory",
    selectedSize: "M",
    flavor1Key: first.documentKey ?? first._id,
    flavor2Key: kind === "single" ? null : (second.documentKey ?? second._id),
    borderKey: "none",
    quantity,
    observation: note,
    removedIngredients: { flavor1: [], flavor2: [] },
    selectedComplements: {},
    selectedPreviewComplements: {},
    availableFlavors: flavors,
  };
  const initialProduct = {
    quantity: kind === "weight" ? 0.25 : quantity,
    sizeIdx: 0,
    selectedOptionKey:
      product.options?.[0]?.documentKey ?? product.options?.[0]?._id ?? null,
    selectedComplements: {},
    selectedUpgradeKey: null,
    selectedSecondFlavorKey: null,
    observation: note,
  };
  const sheet = (footerHelp: any) =>
    kind === "checkout" ? (
      <div className="fixed inset-x-0 bottom-0 mx-auto max-w-md bg-card p-3">
        <CatalogActionBar helpControl={footerHelp}>
          <button className={catalogPrimaryActionClassName} onClick={closed}>
            Fechar pedido
          </button>
        </CatalogActionBar>
      </div>
    ) : kind === "single" || kind === "double" ? (
      <PizzaBuilder
        open
        mode={initialPizza.mode as any}
        initialFlavor={flavors[0] as any}
        flavors={flavors as any}
        initialSelection={initialPizza as any}
        footerHelpControl={footerHelp}
        onAdd={saved}
        onSave={editing ? saved : undefined}
        onClose={closed}
        onBackToList={closed}
        editActionLabel={
          requesting ? "Solicitar alteração" : "Salvar alterações"
        }
      />
    ) : (
      <ProductSheet
        product={product as any}
        initialSelection={initialProduct}
        isEditing={editing}
        footerHelpControl={footerHelp}
        onAdd={saved}
        onSave={saved}
        onClose={closed}
        editActionLabel={
          requesting ? "Solicitar alteração" : "Salvar alterações"
        }
      />
    );
  return (
    <section className="space-y-3 p-3">
      <p>
        Rodapé compartilhado · {demo} · dados locais · nenhuma gravação externa
      </p>
      <Button onClick={() => setOpen(true)}>Ver ficha</Button>
      {last && <p role="status">{last}</p>}
      {open && (
        <OperationalCatalogLayer title="Conferir rodapé" onClose={closed}>
          {sheet}
        </OperationalCatalogLayer>
      )}
    </section>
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
  const params = new URLSearchParams(location.search);
  const [width, setWidth] = useState(Number(params.get("width")) || 360);
  const [demo, setDemo] = useState(params.get("demo") ?? "edit-product");
  const [theme, setTheme] = useState(params.get("theme") ?? "day");
  const [scale, setScale] = useState(params.get("scale") ?? "normal");
  const [quantity, setQuantity] = useState(Number(params.get("qty")) || 1);
  const frameUrl =
    "?" +
    new URLSearchParams({
      frame: theme,
      demo,
      scale,
      qty: String(quantity),
      notice: "1",
    }).toString();
  const demos = [
    ["double", "Pizza · 2 sabores"],
    ["single", "Pizza · 1 sabor"],
    ["product", "Produto"],
    ["drink", "Bebida"],
    ["weight", "Peso"],
    ["edit-double", "Editar pizza · 2 sabores"],
    ["edit-single", "Editar pizza · 1 sabor"],
    ["edit-product", "Editar produto"],
    ["request-double", "Solicitar alteração · pizza"],
    ["request-product", "Solicitar alteração · produto"],
    ["checkout", "Sacola / checkout"],
  ];
  return (
    <main
      style={{
        padding: 8,
        fontFamily: "Poppins,sans-serif",
        maxWidth: 920,
        margin: "auto",
      }}
    >
      <p style={{ fontSize: 13, marginBottom: 6 }}>
        466 · Rodapés de inclusão e edição · componentes reais · dados locais
      </p>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: 12 }}>
        <label>
          Largura{" "}
          <select
            aria-label="Largura móvel"
            value={width}
            onChange={(e) => setWidth(Number(e.target.value))}
          >
            {[320, 360, 390, 448].map((n) => (
              <option key={n} value={n}>
                {n}px
              </option>
            ))}
          </select>
        </label>
        <label>
          Ficha{" "}
          <select
            aria-label="Ficha de teste"
            value={demo}
            onChange={(e) => setDemo(e.target.value)}
          >
            {demos.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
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
        <label>
          Leitura{" "}
          <select
            aria-label="Leitura"
            value={scale}
            onChange={(e) => setScale(e.target.value)}
          >
            <option value="normal">Normal</option>
            <option value="large">Ampliada</option>
          </select>
        </label>
        <label>
          Qtd.{" "}
          <input
            type="number"
            min="1"
            max="10000"
            aria-label="Quantidade de teste"
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
            style={{ width: 64 }}
          />
        </label>
      </div>
      <div style={{ display: "flex", justifyContent: "center", marginTop: 8 }}>
        <iframe
          title="Prévia mobile"
          src={frameUrl}
          width={width}
          style={{
            height: "calc(100dvh - 112px)",
            minHeight: 360,
            border: "1px solid #91998d",
            borderRadius: 16,
            display: "block",
          }}
        />
      </div>
    </main>
  );
}
const frame = new URLSearchParams(location.search).get("frame");
if (frame) document.documentElement.classList.toggle("dark", frame === "night");
const root = createRoot(document.getElementById("root")!);
root.render(frame ? <Phone /> : <Preview />);
if (import.meta.hot) import.meta.hot.dispose(() => root.unmount());
