/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated interactive QA: canonical components with local data, every real write blocked. */
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { ConvexProvider, type ConvexReactClient, useQuery } from "convex/react";
import { getFunctionName } from "convex/server";
import { MemoryRouter } from "react-router-dom";
import "/src/index.css";
import { api } from "/convex/_generated/api";
import { OperatorContext } from "/src/auth/sessionCredential";
import { CatalogOperationFeedbackProvider } from "/src/components/providers/catalogOperationFeedback";
import { OperationalViewport } from "/src/pages/dashboard/_components/OperationalViewport";
import { OperationalReadingSurface } from "/src/pages/dashboard/_components/OperationalReadingSurface";
import { OperationalPageHeader } from "/src/pages/dashboard/_components/OperationalPageHeader";
import { OrderChanges } from "/src/pages/operations/OrderChanges";
import { OrderActivityTimeline } from "/src/pages/presencial/OrderActivityTimeline";
import {
  OrderPreparationControl,
  OrderPreparationFeedbackBoundary,
} from "/src/pages/operations/OrderPreparationControl";
import { PaymentControl } from "/src/pages/operations/PaymentControl";
import { OrderItemCard } from "/src/pages/catalog/_components/OrderItemCard";
import { Button } from "/src/components/ui/button";
import { catalogContactFieldClassName as field } from "/src/pages/catalog/_components/CatalogContactFields";
const order = { kind: "presencial" as const, pedidoId: "qa444-order" as any };
const people = [
  {
    operatorId: "ana",
    name: "Ana · teste",
    role: "atendente",
    units: ["matriz"],
  },
  {
    operatorId: "bruno",
    name: "Bruno · teste",
    role: "producao",
    units: ["matriz"],
  },
  {
    operatorId: "clara",
    name: "Clara · teste",
    role: "caixa",
    units: ["matriz"],
  },
];
let actor = people[0],
  version = 1,
  registered = false,
  started = false,
  paid = false,
  served = false,
  released = false,
  closing = false;
let financial: any = null;
const watchers = new Set<() => void>(),
  cache = new Map<string, any>(),
  replays = new Map<string, any>();
const products = [
  { id: "burger", name: "X-salada", price: 15, food: true },
  { id: "coca", name: "Coca-Cola 600 ml", price: 9 },
  { id: "fanta", name: "Fanta 600 ml", price: 8 },
  { id: "milk", name: "Leite de caixinha", price: 4 },
].map((p) => ({
  _id: `qa444-${p.id}`,
  name: p.name,
  categoryId: p.food ? "qa444-food" : "qa444-drinks",
  description: p.food
    ? "Hambúrguer, presunto, mucarela, milho, tomate, alface e orégano."
    : p.name,
  price: p.price,
  basePrice: p.price,
  priceFrom: p.price,
  priceStatus: "confirmado",
  origin: p.food ? "produzido" : "revendido",
  productionSector: p.food ? "cozinha" : "atendimento",
  active: true,
  sellable: true,
  featured: false,
  hasOptions: false,
  options: [],
  source: "legacy",
  food: !!p.food,
}));
let items: any[] = products
  .filter((p) => !p.name.startsWith("Fanta"))
  .map((p) => ({
    key: `line-${p._id}`,
    productId: p._id,
    name: p.name,
    quantity: 1,
    unitCents: p.price * 100,
    note: "",
    prepared: !p.food,
    delivered: false,
  }));
const events: any[] = [];
const total = () =>
  items.reduce((sum, item) => sum + item.quantity * item.unitCents, 0);
const scope = () => ({
  credential: `qa444-${actor.operatorId}`,
  unit: "matriz" as const,
  mode: actor.role === "caixa" ? ("caixa" as const) : ("atendimento" as const),
});
const fact = () => ({
  actor: { operatorId: actor.operatorId, name: actor.name, role: actor.role },
  at: Date.now(),
});
const append = (
  tipo: string,
  resumo: string,
  tela: string,
  valorAntes: number | null = null,
  valorDepois: number | null = null,
) =>
  events.push({
    id: `qa444-event-${events.length}`,
    tipo,
    resumo,
    tela,
    valorAntes,
    valorDepois,
    colaborador: actor.name,
    horario: new Date().toISOString(),
  });
const refresh = () => {
  cache.clear();
  watchers.forEach((callback) => callback());
};
const eligible = () => registered && !paid && !closing;
const ready = () =>
  eligible()
    ? items.filter(
        (item) =>
          !item.delivered &&
          (item.prepared ||
            !products.find((p) => p._id === item.productId)?.food),
      )
    : [];
const labels = (rows: any[]) =>
  rows.map((item) => `${item.quantity}× ${item.name}`).join(" · ");
const detail = () => ({
  number: "#DEMO444",
  customer: "Atendimento de teste · Mesa 12",
  totalCents: total(),
  deliveryCents: 0,
  discountCents: 0,
  cancelled: false,
  fingerprint: `qa444-${version}`,
  items: items.map((i) => ({ ...i })),
  changes: [],
  canAuthorize: false,
  canRemoveItems: eligible(),
  canRemoveDirect: eligible(),
  canSaveDirect: eligible(),
  automaticPrices: eligible(),
  canCancelDirect: eligible(),
  financeAvailable: true,
  canChangeFulfillment: false,
});
function read(name: string): any {
  if (name === "operations/changes:detail") return detail();
  if (name === "operations/fulfillment:serviceDeliveryContext")
    return ready().length
      ? {
          fingerprint: `qa444-${version}`,
          items: ready(),
          summary: labels(ready()),
          number: "#DEMO444",
        }
      : null;
  if (name === "operations/cardPreparation:action")
    return registered && !items.find((i) => i.name === "X-salada")?.prepared
      ? {
          action: started ? "complete" : "start",
          partial: false,
          fingerprint: `qa444-${version}`,
        }
      : null;
  if (name === "venda/presencial:events")
    return { page: events, isDone: true, continueCursor: "" };
  if (name === "catalog/list:listProducts") return products;
  if (name === "catalog/list:listCategories")
    return [
      {
        _id: "qa444-food",
        name: "Lanches",
        slug: "lanches",
        icon: "",
        active: true,
        order: 1,
      },
      {
        _id: "qa444-drinks",
        name: "Bebidas",
        slug: "bebidas",
        icon: "",
        active: true,
        order: 2,
      },
    ];
  if (name.includes("getProductConfiguration"))
    return {
      options: [],
      complementGroups: [],
      upgrades: [],
      pizzaConfiguration: null,
      pizzaFlavors: [],
    };
  if (name === "operations/finance:detail")
    return {
      order,
      totalCents: total(),
      balanceCents: paid ? 0 : total(),
      record: financial,
      preference: "cash",
      ready: served,
      table: true,
      delivery: false,
      cancelled: false,
      physicalConfirmed: served,
      expectedCashCents: total(),
      settlementRequired: false,
      returnRequired: false,
      comanda: {
        id: "qa444-comanda",
        tableKey: "salao:12",
        state: closing ? "fechamento" : "aberta",
        version,
        released: released ? fact() : null,
      },
      equipment: { configured: false, rows: [] },
      completion: { completed: released },
      paymentPlan: null,
      splitProgress: null,
      refundStatus: null,
    };
  if (name === "operations/finance:events")
    return { page: [], isDone: true, continueCursor: "" };
  if (name === "operations/changes:configurationDraft") return null;
  if (name === "operations/manualChannels:read") return { share: false };
  if (
    name.includes("reasonMedia") ||
    name.includes("Media") ||
    name.includes("help")
  )
    return null;
  return null;
}
function write(name: string, args: any): any {
  if (
    !String(args.credential ?? "").startsWith("qa444-") ||
    args.unit !== "matriz"
  )
    throw Error("Somente cenário local");
  const replayKey = args.operationId ?? args.requestId;
  const signature = JSON.stringify([name, args]);
  if (replayKey && replays.has(replayKey)) {
    const previous = replays.get(replayKey);
    if (previous.signature !== signature) throw Error("Revisão necessária");
    return previous.result;
  }
  if (name === "operations/cardPreparation:advance") {
    if (actor.operatorId !== "bruno" || args.fingerprint !== `qa444-${version}`)
      throw Error("Revise o preparo");
    if (!started) {
      started = true;
      append(
        "item_preparo_iniciado",
        "Iniciou o X-salada",
        "Produção · Preparo",
      );
    } else {
      items.find((i) => i.name === "X-salada")!.prepared = true;
      append(
        "item_preparo_concluido",
        `Concluiu X-salada${items.find((i) => i.name === "X-salada")?.note ? " · " + items.find((i) => i.name === "X-salada")?.note : ""}`,
        "Produção · Preparo",
      );
    }
  } else if (name === "operations/changes:save") {
    if (
      !eligible() ||
      actor.role !== "atendente" ||
      args.expectedFingerprint !== `qa444-${version}`
    )
      throw Error("Revisão necessária");
    const before = total(),
      notes: string[] = [];
    for (const line of args.input.lines) {
      const original = items.find((item) => item.key === line.key);
      if (!original || line.unitCents !== original.unitCents)
        throw Error("Preço manual exige fluxo financeiro");
      if (line.quantity !== original.quantity)
        notes.push(`${original.name}: ${original.quantity} → ${line.quantity}`);
      if (line.note !== original.note)
        notes.push(`${original.name}: ${line.note || "observação removida"}`);
      original.quantity = line.quantity;
      original.note = line.note;
    }
    items = items.filter((item) => item.quantity > 0);
    for (const addition of args.input.additions) {
      const product = products.find((p) => p._id === addition.productKey)!;
      if (
        !product ||
        args.input.additionPrices.find((p: any) => p.key === addition.itemKey)
          ?.unitCents !==
          product.price * 100
      )
        throw Error("Preço de teste inválido");
      items.push({
        key: addition.itemKey,
        productId: product._id,
        name: product.name,
        quantity: addition.quantity,
        unitCents: product.price * 100,
        note: addition.note,
        prepared: !product.food,
        delivered: false,
      });
      notes.push(`${addition.quantity}× ${product.name} adicionado`);
    }
    append(
      "pedido_alterado",
      notes.join(" · "),
      "Mesas · Pedido",
      before,
      total(),
    );
  } else if (name === "operations/fulfillment:deliverServiceItems") {
    if (
      args.expectedFingerprint !== `qa444-${version}` ||
      actor.role !== "atendente" ||
      !eligible() ||
      args.keys.some((key: string) => !ready().some((item) => item.key === key))
    )
      throw Error("Confira os itens");
    const chosen = items.filter((item) => args.keys.includes(item.key));
    chosen.forEach((item) => {
      item.prepared = true;
      item.delivered = true;
    });
    served = items.every((item) => item.delivered);
    append("itens_servidos", `Entregou ${labels(chosen)}`, "Mesas · Pedido");
  } else if (name === "venda/mesas:changeState") {
    if (!served || paid || closing)
      throw Error("Conclua a entrega antes de fechar");
    closing = true;
    append(
      "comanda_fechamento_solicitado",
      "Solicitou a conta",
      "Mesas · Pedido",
    );
  } else if (name === "operations/finance:change") {
    if (args.action === "receive") {
      if (
        actor.role !== "caixa" ||
        !closing ||
        paid ||
        args.payment.tenderCents - args.payment.changeCents !== total()
      )
        throw Error("Confira valor e fechamento");
      paid = true;
      financial = {
        version: 1,
        state: "pending",
        receipt: {
          method: "cash",
          amountCents: total(),
          tenderCents: args.payment.tenderCents,
          changeCents: args.payment.changeCents,
          terminal: null,
          reference: null,
          fact: fact(),
        },
        served: fact(),
      };
      append(
        "pagamento_recebido",
        `Recebeu ${(total() / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`,
        "Caixa · Mesa 12",
      );
    } else if (args.action === "check") {
      if (actor.role !== "caixa" || !paid || args.cashCents !== total())
        throw Error("Confira o pagamento");
      financial = {
        ...financial,
        version: financial.version + 1,
        state: "settled",
        saleId: "qa444-sale",
        checked: { cashCents: total(), differenceCents: 0, fact: fact() },
      };
      append("venda_fechada", "Conferiu o pagamento", "Caixa · Mesa 12");
    } else if (args.action === "release_table") {
      if (!financial?.saleId || !served || actor.role !== "atendente")
        throw Error("Confirme pagamento e entrega");
      released = true;
      financial = {
        ...financial,
        version: financial.version + 1,
        state: "finalized",
      };
      append(
        "comanda_mesa_liberada",
        "Confirmou a saída · comanda encerrada",
        "Mesas · Mesa 12",
      );
    } else throw Error("Ação não disponível no cenário");
  } else throw Error("Escrita real bloqueada: " + name);
  version++;
  refresh();
  const result =
    name === "operations/changes:save"
      ? { id: "qa444-change", version, state: "approved" }
      : { version };
  if (replayKey) replays.set(replayKey, { signature, result });
  return result;
}
const client = {
  watchQuery(ref: any, args: any) {
    const name = getFunctionName(ref),
      key = JSON.stringify([name, args]);
    return {
      localQueryResult: () => {
        if (!cache.has(key)) cache.set(key, read(name));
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
    throw Error("Use somente a demonstração HTTP local");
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
  const method =
    init?.method ?? (input instanceof Request ? input.method : "GET");
  if (url.includes("/api/mutation") && typeof init?.body === "string") {
    const body = JSON.parse(init.body);
    try {
      return new Response(
        JSON.stringify({
          status: "success",
          value: write(body.path, body.args?.[0]),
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
  if (method !== "GET" || url.includes("/api/action"))
    throw Error("Requisição operacional bloqueada na demonstração");
  return realFetch(input, init);
};
const steps = [
  ["01 · PDV · Ana", "Confira os três itens e inicie o atendimento de teste."],
  [
    "02 · Preparo · Bruno",
    "Toque em Iniciar preparo. O pedido continua disponível para alteração.",
  ],
  [
    "03 · Mesas · Ana",
    "Editar pedido → observação do X-salada: Sem alface → Salvar alterações.",
  ],
  [
    "04 · Mesas · Ana",
    "Editar pedido → Coca: quantidade 0; leite: quantidade 2; Adicionar produto → Fanta → Salvar alterações.",
  ],
  [
    "05 · Mesas · Ana",
    "Confira Fanta e dois leites em A entregar. Toque em Concluir e entregar.",
  ],
  ["06 · Preparo · Bruno", "Confira Sem alface e toque em Preparo concluído."],
  [
    "07 · Mesas · Ana",
    "Concluir e entregar registra somente o X-salada restante.",
  ],
  [
    "08 · Conta e Caixa · Clara",
    "Solicite o fechamento; confirme recebimento e confira no Caixa pelo total atualizado.",
  ],
  [
    "09 · Saída · Ana",
    "Após o pagamento conferido, confirme a saída e consulte o histórico.",
  ],
];
function Scenario() {
  const [step, setStep] = useState(0),
    [history, setHistory] = useState(false),
    [tick, setTick] = useState(0);
  actor = people[[1, 5].includes(step) ? 1 : step === 7 ? 2 : 0];
  const data = useQuery(api.operations.changes.detail, {
    ...scope(),
    mode: "atendimento",
    order,
  });
  const screen = [1, 5].includes(step)
    ? "Produção · Preparo"
    : step === 7
      ? "Caixa"
      : step === 0
        ? "PDV"
        : "Mesas";
  return (
    <OperatorContext.Provider
      value={{
        credential: scope().credential,
        operator: actor,
        ready: true,
        login: () => {},
        logout: () => {},
      }}
    >
      <aside
        aria-label="Roteiro do teste"
        className="space-y-2 bg-muted p-3 text-sm"
      >
        <strong>444 · Roteiro de teste · dados e preços demonstrativos</strong>
        <select
          className={field}
          aria-label="Etapa do teste"
          value={step}
          onChange={(event) => {
            setHistory(false);
            setStep(Number(event.target.value));
            refresh();
          }}
        >
          {steps.map(([label], index) => (
            <option key={label} value={index}>
              {label}
            </option>
          ))}
        </select>
        <p>{steps[step][1]}</p>
        <div className="flex gap-2">
          <Button
            variant="contextual"
            className="min-h-11"
            onClick={() => setHistory((value) => !value)}
          >
            Histórico
          </Button>
          <Button
            variant="ghost"
            className="min-h-11"
            onClick={() => location.reload()}
          >
            Reiniciar teste
          </Button>
        </div>
      </aside>
      <OperationalViewport notice={null}>
        <OperationalReadingSurface>
          <OperationalPageHeader title={screen} />
          <main className="space-y-4 p-3" key={tick}>
            <h2 className="text-[length:calc(22px*var(--catalog-text-scale,1))] font-extrabold">
              Mesa 12 <span className="text-sm font-medium">#DEMO444</span>
            </h2>
            {history ? (
              <OrderActivityTimeline
                scope={{ credential: scope().credential, unit: "matriz" }}
                pedidoId={order.pedidoId}
              />
            ) : (
              <>
                {items
                  .filter(
                    (item) =>
                      ![1, 5].includes(step) || item.name === "X-salada",
                  )
                  .map((item) => (
                    <OrderItemCard
                      key={item.key}
                      name={item.name}
                      quantity={item.quantity}
                      unitCents={item.unitCents}
                      note={item.note}
                      composition={[]}
                      sections={[]}
                    />
                  ))}
                <p className="flex justify-between text-xl font-extrabold">
                  <span>Total</span>
                  <span>
                    {(data.totalCents / 100).toLocaleString("pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    })}
                  </span>
                </p>
                {step === 0 && !registered && (
                  <Button
                    className="min-h-11 w-full font-bold"
                    onClick={() => {
                      registered = true;
                      append(
                        "pedido_criado",
                        "Abriu pedido: X-salada, Coca-Cola 600 ml e leite de caixinha",
                        "PDV · Mesa 12",
                      );
                      refresh();
                      setTick((value) => value + 1);
                    }}
                  >
                    Iniciar atendimento de teste
                  </Button>
                )}
                {[1, 5].includes(step) && (
                  <OrderPreparationFeedbackBoundary
                    credential={scope().credential}
                  >
                    <OrderPreparationControl
                      credential={scope().credential}
                      unit="matriz"
                      order={order}
                    />
                  </OrderPreparationFeedbackBoundary>
                )}
                {[2, 3, 4, 6].includes(step) && (
                  <OrderChanges
                    scope={{ ...scope(), mode: "atendimento" }}
                    order={order}
                  />
                )}
                {step === 7 && !closing && (
                  <Button
                    className="min-h-11 w-full"
                    disabled={!served}
                    onClick={() => {
                      const previous = actor;
                      actor = people[0];
                      write("venda/mesas:changeState", {
                        credential: "qa444-ana",
                        unit: "matriz",
                        state: "fechamento",
                      });
                      actor = previous;
                      setTick((value) => value + 1);
                    }}
                  >
                    Solicitar fechamento
                  </Button>
                )}
                {((step === 7 && closing) || step === 8) && (
                  <PaymentControl
                    scope={{
                      ...scope(),
                      mode: step === 7 ? "caixa" : "atendimento",
                    }}
                    order={order}
                    showProgress={false}
                    showHistory={false}
                  />
                )}
                {released && (
                  <p
                    role="status"
                    className="font-bold text-green-700 dark:text-green-300"
                  >
                    Comanda encerrada · Mesa 12 livre neste cenário.
                  </p>
                )}
              </>
            )}
            <div className="flex gap-2 pt-3">
              <Button
                variant="contextual"
                className="min-h-11 flex-1"
                disabled={step === 0}
                onClick={() => setStep((value) => value - 1)}
              >
                Anterior
              </Button>
              <Button
                variant="contextual"
                className="min-h-11 flex-1"
                disabled={step === 8 || (!registered && step === 0)}
                onClick={() => setStep((value) => value + 1)}
              >
                Próxima etapa
              </Button>
            </div>
          </main>
        </OperationalReadingSurface>
      </OperationalViewport>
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
        444 · Atendimento direto Balcão/Mesas · Componentes reais e gravações
        simuladas. Cada tema tem seu próprio teste; nenhuma conta real será
        alterada.
      </p>
      <label>
        Largura{" "}
        <select
          aria-label="Largura móvel"
          value={width}
          onChange={(event) => setWidth(Number(event.target.value))}
        >
          {[320, 360, 390].map((n) => (
            <option key={n} value={n}>
              {n} px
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
              height={900}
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
const mode = new URLSearchParams(location.search).get("frame");
if (mode) document.documentElement.classList.toggle("dark", mode === "night");
const root = createRoot(document.getElementById("root")!);
root.render(mode ? <Phone /> : <Preview />);
if (import.meta.hot) import.meta.hot.dispose(() => root.unmount());
