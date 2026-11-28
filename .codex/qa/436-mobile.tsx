/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated browser fixture. Every operational write is intercepted below, never sent to the backend. */
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { ConvexProvider, type ConvexReactClient } from "convex/react";
import { getFunctionName } from "convex/server";
import { MemoryRouter } from "react-router-dom";
import "/src/index.css";
import { OperatorContext } from "/src/auth/sessionCredential";
import { OperationalViewport } from "/src/pages/dashboard/_components/OperationalViewport";
import { OperationalReadingSurface } from "/src/pages/dashboard/_components/OperationalReadingSurface";
import { OperationalPageHeader } from "/src/pages/dashboard/_components/OperationalPageHeader";
import { OperationalDialog } from "/src/pages/dashboard/_components/OperationalDialog";
import { OrderItemExchange } from "/src/pages/operations/OrderItemExchange";
import { OrderCorrectionRequest } from "/src/pages/operations/OrderCorrectionRequest";
import { OrderCorrectionTasks } from "/src/pages/operations/OrderCorrectionTasks";
import { OperationalHistorySearch } from "/src/pages/operations/OperationalHistorySearch";
import { Button } from "/src/components/ui/button";
import { catalogContactFieldClassName as field } from "/src/pages/catalog/_components/CatalogContactFields";

const order = { kind: "presencial" as const, pedidoId: "qa436-pedido" as any };
const people = [
  { operatorId: "ana", name: "Ana", role: "atendente", units: ["matriz"] },
  { operatorId: "joao", name: "João", role: "atendente", units: ["matriz"] },
  { operatorId: "bruno", name: "Bruno", role: "producao", units: ["matriz"] },
  { operatorId: "ruth", name: "Ruth", role: "proprietaria", units: ["matriz"] },
];
const fact = (who = actor) => ({
  actor: { operatorId: who.operatorId, name: who.name, role: who.role },
  at: Date.now(),
});
let actor = people[0],
  total = 3000,
  drink = "Coca-Cola";
let tasks: any[] = [],
  events: any[] = [];
const cache = new Map<string, any>(),
  watchers = new Set<() => void>();
const refresh = () => {
  cache.clear();
  watchers.forEach((f) => f());
};
const scope = () => ({
  credential: `qa436-${actor.operatorId}`,
  unit: "matriz",
});
const product = (id: string, name: string, price: number) => ({
  _id: id,
  categoryId: "drinks",
  name,
  description: "Lata · 350 ml",
  price,
  basePrice: price,
  priceStatus: "confirmado",
  origin: "revendido",
  productionSector: "atendimento",
  active: true,
  featured: false,
  options: [],
  hasOptions: false,
  sellable: true,
  priceFrom: price,
  source: "legacy",
});
const products = [
  product("coca", "Coca-Cola", 7),
  product("fanta", "Fanta", 6),
];
const options = people
  .filter((p) => p.role === "atendente")
  .map((p) => ({ id: p.operatorId, name: p.name }));
const view = (row: any) => {
  const self = row.recipient.operatorId === actor.operatorId;
  const sender =
    row.reported.actor.operatorId === actor.operatorId ||
    actor.role === "proprietaria";
  const serving = actor.role !== "producao";
  const allowed = !row.requiresAuthorization || row.authorized;
  return {
    ...row,
    details: [],
    fingerprint: "f".repeat(64),
    status:
      row.state === "pending"
        ? "A corrigir"
        : row.state === "corrected"
          ? "A conferir"
          : row.state === "received"
            ? "A entregar"
            : "Concluída",
    canAuthorize: actor.role === "proprietaria" && !allowed,
    canCorrect: self && row.state === "pending" && !!allowed,
    canReceive: sender && row.state === "corrected",
    canDeliver:
      serving &&
      ((row.state === "received" && (sender || self)) ||
        (self &&
          row.state === "pending" &&
          !!allowed &&
          row.destination === "table")),
    ...(row.exchangeInput && !row.changeId
      ? {
          exchangePreview: {
            fingerprint: "e".repeat(64),
            previousTotalCents: total,
            totalCents: 2900,
            unitCents: 600,
          },
        }
      : {}),
  };
};
function read(name: string, args: any) {
  if (name === "catalog/list:listProducts") return products;
  if (name === "catalog/list:listCategories")
    return [
      {
        _id: "drinks",
        name: "Bebidas",
        slug: "bebidas",
        icon: "cup",
        order: 1,
        active: true,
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
  if (name.endsWith(":exchangeContext"))
    return {
      eligible: actor.role !== "producao",
      actorId: actor.operatorId,
      actorName: actor.name,
      customer: "Aister",
      number: "#000001",
      table: "12",
      productIds: ["fanta"],
      items: [
        {
          key: "drink",
          name: drink,
          quantity: 1,
          unitCents: drink === "Fanta" ? 600 : 700,
          recipients: options,
        },
      ],
    };
  if (name.endsWith(":exchangePreview"))
    return {
      fingerprint: "e".repeat(64),
      itemName: "Fanta",
      quantity: 1,
      previousUnitCents: 700,
      unitCents: 600,
      previousTotalCents: total,
      totalCents: 2900,
    };
  if (name.endsWith(":correctionTaskContext"))
    return {
      actorId: actor.operatorId,
      customer: "Aister",
      number: "#000001",
      table: "12",
      canDeliver: true,
      items: [
        {
          key: "burger",
          name: "Alvorada Burguer",
          quantity: 1,
          station: "tradicionais",
          fingerprint: "f".repeat(64),
          recipientOptions: [
            {
              id: "bruno",
              name: "Bruno",
              role: "producao",
              target: "cozinha",
              station: "tradicionais",
              originalId: "bruno",
              originalName: "Bruno",
              label: "Preparo · Tradicionais",
            },
          ],
        },
      ],
    };
  if (name.endsWith(":correctionTaskList"))
    return {
      page: tasks
        .filter(
          (t) =>
            t.state !== "delivered" &&
            (actor.role === "proprietaria" ||
              [t.recipient.operatorId, t.reported.actor.operatorId].includes(
                actor.operatorId,
              )),
        )
        .map(view),
      limited: false,
    };
  if (name.endsWith(":correctionTaskHistory"))
    return {
      page: [...events]
        .reverse()
        .filter(
          (e) =>
            (!args.collaborator ||
              e.fact.actor.name
                .toLowerCase()
                .includes(args.collaborator.toLowerCase())) &&
            (!args.item ||
              (e.task.itemName + e.task.replacementItemName)
                .toLowerCase()
                .includes(args.item.toLowerCase())) &&
            (!args.number || e.task.number.includes(args.number)) &&
            (!args.from || e.fact.at >= args.from) &&
            (!args.to || e.fact.at <= args.to) &&
            (!args.channel || e.task.channel === args.channel) &&
            (!args.table || e.task.table.includes(args.table)) &&
            (!args.state || e.task.state === args.state) &&
            (!args.kind ||
              (args.kind === "exchange") === !!e.task.exchangeInput),
        )
        .map((e) => ({
          ...e,
          task: tasks.find((t) => t._id === e.task._id) ?? e.task,
        })),
      isDone: true,
      continueCursor: "",
    };
  if (name.includes("reasonMedia") || name.includes("nativeMedia")) return [];
  return null;
}
function saveEvent(row: any, action: string) {
  events.push({
    _id: `event-${events.length}`,
    action,
    fact: fact(),
    note: row.reason,
    task: structuredClone(row),
    snapshot: structuredClone(row),
  });
}
function write(name: string, args: any) {
  if (
    name === "operations/changes:exchange" ||
    name.endsWith(":correctionTaskReport")
  ) {
    const exchange = name.endsWith(":exchange"),
      recipient = people.find((p) => p.operatorId === args.recipientId)!;
    const own = recipient.operatorId === actor.operatorId;
    const row = {
      _id: `task-${tasks.length}`,
      order,
      unit: "matriz",
      version: 1,
      number: "#000001",
      customer: "Aister",
      channel: "Mesas",
      table: "12",
      quantity: 1,
      itemName: exchange ? drink : "Alvorada Burguer",
      itemKey: exchange ? "drink" : "burger",
      station: exchange ? "separacao" : "tradicionais",
      recipient: fact(recipient).actor,
      reported: fact(),
      reason: args.reason,
      state:
        exchange && own ? (args.deliver ? "delivered" : "received") : "pending",
      destination: exchange && own ? "table" : args.destination,
      requiresAuthorization: !exchange,
      ...(exchange
        ? {
            exchangeInput: args.replacement,
            replacementItemName: "Fanta",
            previousTotalCents: total,
            totalCents: 2900,
          }
        : {}),
    };
    if (exchange && own) {
      total = 2900;
      drink = "Fanta";
      Object.assign(row, {
        changeId: "demo-change",
        corrected: fact(),
        received: fact(),
        ...(args.deliver ? { delivered: fact() } : {}),
      });
    }
    tasks.push(row);
    saveEvent(
      row,
      exchange && own
        ? args.deliver
          ? "exchange_delivered"
          : "exchange"
        : "requested",
    );
    refresh();
    return { id: row._id, version: row.version, state: row.state };
  }
  if (name.endsWith(":correctionTaskChange")) {
    const row = tasks.find((t) => t._id === args.id);
    if (!row) throw Error("Missing demo task");
    row.version++;
    if (args.action === "authorize") row.authorized = fact();
    if (args.action === "correct") {
      row.corrected = fact();
      row.state = args.deliver
        ? "delivered"
        : row.destination === "sender"
          ? "corrected"
          : "received";
      if (row.exchangeInput) {
        row.changeId = "demo-change";
        total = 2900;
        drink = "Fanta";
      }
      if (args.deliver) {
        row.received = fact();
        row.delivered = fact();
      }
    }
    if (args.action === "receive") {
      row.state = "received";
      row.received = fact();
    }
    if (args.action === "deliver") {
      row.state = "delivered";
      row.delivered = fact();
    }
    if (args.action === "reopen") {
      row.state = "pending";
      row.reason = args.reason;
      delete row.corrected;
      delete row.received;
    }
    saveEvent(row, args.action);
    refresh();
    return { id: row._id, version: row.version, state: row.state };
  }
  throw Error("Gravação bloqueada nesta demonstração: " + name);
}
// Both the reactive reads and the HTTP writes use this fixture. No operational request leaves this page.
const realFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url =
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : input.url;
  if (url.includes("/api/mutation") || url.includes("/api/action")) {
    const body = JSON.parse(String(init?.body));
    try {
      return new Response(
        JSON.stringify({
          status: "success",
          value: write(body.path, body.args[0]),
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    } catch (e) {
      return new Response(
        JSON.stringify({ status: "error", errorMessage: String(e) }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
  }
  if (init?.method && init.method !== "GET")
    throw Error("Envio bloqueado no QA mobile");
  return realFetch(input, init);
};
const client = {
  watchQuery(ref: any, args: any) {
    const key = JSON.stringify([getFunctionName(ref), args]);
    return {
      localQueryResult: () => {
        if (!cache.has(key)) cache.set(key, read(getFunctionName(ref), args));
        return cache.get(key);
      },
      onUpdate: (f: () => void) => {
        watchers.add(f);
        return () => watchers.delete(f);
      },
      journal: () => undefined,
    };
  },
} as unknown as ConvexReactClient;
function Phone() {
  const [, rerender] = useState(0),
    [panel, setPanel] = useState<"exchange" | "request" | "history" | null>(
      null,
    );
  return (
    <ConvexProvider client={client}>
      <OperatorContext.Provider
        value={{
          credential: scope().credential,
          operator: actor,
          ready: true,
          login: () => {},
          logout: () => {},
        }}
      >
        <MemoryRouter>
          <OperationalViewport notice={null}>
            <OperationalReadingSurface>
              <div className="min-h-dvh bg-[#f8faf4] text-[#22251c] dark:bg-[#171a18] dark:text-[#eef0e9]">
                <OperationalPageHeader title="Mesa 12" />
                <main className="mx-auto max-w-2xl space-y-4 p-3">
                  <p className="text-xs text-muted-foreground">
                    436 · Demonstração · sem gravar pedidos reais
                  </p>
                  <label className="block space-y-1 text-sm">
                    <span>Perfil de teste</span>
                    <select
                      className={field}
                      value={actor.operatorId}
                      onChange={(e) => {
                        actor = people.find(
                          (p) => p.operatorId === e.target.value,
                        )!;
                        refresh();
                        rerender((n) => n + 1);
                      }}
                    >
                      {people.map((p) => (
                        <option key={p.operatorId} value={p.operatorId}>
                          {p.name} · {p.role}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="contextual"
                      onClick={() => setPanel("exchange")}
                    >
                      Trocar item
                    </Button>
                    <Button
                      variant="contextual"
                      onClick={() => setPanel("request")}
                    >
                      Pedir correção
                    </Button>
                    <Button
                      variant="contextual"
                      onClick={() => setPanel("history")}
                    >
                      Histórico
                    </Button>
                  </div>
                  <OrderCorrectionTasks scope={scope()} order={order} />
                  <div className="space-y-3 rounded-2xl border border-[#bec3b4] bg-white p-4 dark:border-[#515752] dark:bg-[#222823]">
                    <p className="font-bold text-xl">
                      Aister <span className="text-sm">#000001</span>
                    </p>
                    <p>1× Alvorada Burguer · R$ 23,00</p>
                    <p>
                      1× {drink} · {drink === "Fanta" ? "R$ 6,00" : "R$ 7,00"}
                    </p>
                    <p className="flex justify-between font-bold">
                      <span>Total do pedido</span>
                      <span>
                        {(total / 100).toLocaleString("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        })}
                      </span>
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    className="w-full"
                    onClick={() => {
                      tasks = [];
                      events = [];
                      total = 3000;
                      drink = "Coca-Cola";
                      refresh();
                      rerender((n) => n + 1);
                    }}
                  >
                    Reiniciar demonstração
                  </Button>
                </main>
                {panel === "exchange" && (
                  <OrderItemExchange
                    scope={scope()}
                    order={order}
                    onClose={() => {
                      setPanel(null);
                      rerender((n) => n + 1);
                    }}
                  />
                )}
                {panel === "request" && (
                  <OrderCorrectionRequest
                    scope={scope()}
                    order={order}
                    onClose={() => setPanel(null)}
                  />
                )}
                {panel === "history" && (
                  <OperationalDialog
                    open
                    title="Histórico"
                    onClose={() => setPanel(null)}
                  >
                    <OperationalHistorySearch scope={scope()} order={order} />
                  </OperationalDialog>
                )}
              </div>
            </OperationalReadingSurface>
          </OperationalViewport>
        </MemoryRouter>
      </OperatorContext.Provider>
    </ConvexProvider>
  );
}
function App() {
  const [width, setWidth] = useState(390);
  return (
    <main style={{ padding: 16, fontFamily: "Poppins,sans-serif" }}>
      <div
        style={{
          display: "flex",
          gap: 20,
          alignItems: "center",
          flexWrap: "wrap",
          marginBottom: 12,
        }}
      >
        <strong>436 · Correção, troca e entrega</strong>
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
      <p style={{ marginBottom: 12 }}>
        Troca própria, envio a João ou preparo com Bruno. Use Ruth para a
        autorização de preparo. Dados demonstrativos.
      </p>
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
              height={760}
              style={{
                display: "block",
                border: "1px solid #91998d",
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
const mode = new URLSearchParams(location.search).get("frame");
if (mode) document.documentElement.classList.toggle("dark", mode === "night");
createRoot(document.getElementById("root")!).render(mode ? <Phone /> : <App />);
