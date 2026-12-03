import { useRef, useState, type FormEvent } from "react";
import { useQuery, useMutation } from "convex/react";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import { ConvexError } from "convex/values";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { clientRequestId } from "../clientes/clientRequests";
import { StockCostOriginEditor } from "../price-list/ProductCostOrigin";
import { operationalUnitLabel } from "../dashboard/_lib/unitLabel";
import { resolveProductClass } from "@/convex/catalog/productClassContracts";
import { useCourierMinute } from "../operations/courierPeriodApi";

type Api = ApiFromModules<{ stock: typeof import("@/convex/stock/operations") }>["stock"];
const overview = makeFunctionReference<"query", Api["overview"]["_args"], Api["overview"]["_returnType"]>("stock/operations:overview");
const search = makeFunctionReference<"query", Api["search"]["_args"], Api["search"]["_returnType"]>("stock/operations:search");
const balance = makeFunctionReference<"query", Api["balance"]["_args"], Api["balance"]["_returnType"]>("stock/operations:balance");
const bench = makeFunctionReference<"mutation", Api["recordBench"]["_args"]>("stock/operations:recordBench");
const frequency = makeFunctionReference<"mutation", Api["setFrequency"]["_args"]>("stock/operations:setFrequency");
const submitCount = makeFunctionReference<"mutation", Api["submitInventory"]["_args"]>("stock/operations:submitInventory");
const reviewCount = makeFunctionReference<"mutation", Api["reviewInventory"]["_args"], Api["reviewInventory"]["_returnType"]>("stock/operations:reviewInventory");

type Scope = Pick<Api["overview"]["_args"], "credential" | "unit">;
type Product = Api["search"]["_returnType"][number];
type Data = Api["overview"]["_returnType"];
type Tab = "balances" | "bench" | "inventory";
const tabs: { key: Tab; label: string }[] = [
  { key: "balances", label: "Saldo e compras" },
  { key: "bench", label: "Bancada" },
  { key: "inventory", label: "Inventário" },
];
const number = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 });
const format = (milli: number, measure: Product["measure"]) => `${number.format(milli / 1000)} ${measure === "kg" ? "kg" : "un."}`;
const dateLabel = (iso: string) => iso.split("-").reverse().join("/");

function quantity(value: FormDataEntryValue | string | null, required = false) {
  const raw = String(value ?? "").trim().replace(",", ".");
  if (!raw && !required) return 0;
  if (!/^\d+(\.\d{1,3})?$/.test(raw)) throw new ConvexError("Informe uma quantidade válida.");
  return Math.round(Number(raw) * 1000);
}
function errorText(cause: unknown) {
  return cause instanceof ConvexError && typeof cause.data === "string" ? cause.data : "Não foi possível salvar. Tente novamente.";
}
function useAction() {
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const lock = useRef(false), intent = useRef<{ payload: string; id: string } | null>(null);
  function requestId(data: unknown) {
    const payload = JSON.stringify(data);
    if (intent.current?.payload !== payload) intent.current = { payload, id: clientRequestId() };
    return intent.current.id;
  }
  async function run(write: () => Promise<string>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true); setError(""); setNotice("");
    try {
      setNotice(await write());
      intent.current = null;
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { busy, error, notice, run, requestId };
}

function Feedback({ action }: { action: ReturnType<typeof useAction> }) {
  return <>
    {action.error && <p role="alert" className="text-sm text-destructive">{action.error}</p>}
    {action.notice && <p role="status" className="text-sm font-semibold">{action.notice}</p>}
  </>;
}
function ProductSearch({ scope, onSelect }: { scope: Scope; onSelect: (product: Product) => void }) {
  const [term, setTerm] = useState("");
  const items = useQuery(search, term.trim().length >= 2 ? { ...scope, term } : "skip");
  return <div className="space-y-2">
    <label className="grid gap-1">Buscar item
      <Input type="search" value={term} onChange={event => setTerm(event.target.value)} placeholder="Nome do item" />
    </label>
    {items && !items.length && <p className="text-sm">Nenhum item encontrado.</p>}
    {items?.map(item => <Button key={item.productId} variant="outline" type="button"
      className="flex min-h-11 w-full justify-between whitespace-normal text-left" onClick={() => { onSelect(item); setTerm(""); }}>
      <span>{item.name}</span><span className="shrink-0 tabular-nums">{format(item.quantityMilli, item.measure)}</span>
    </Button>)}
  </div>;
}

export function StockWorkspace({ credential, unit, units, onSelectUnit, manager, initialTab = "balances" }: {
  credential: string; unit: string; units: string[]; onSelectUnit: (unit: string) => void; manager: boolean;
  initialTab?: Tab;
}) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const scope = { credential, unit };
  const data = useQuery(overview, { ...scope, refreshMinute: useCourierMinute() });
  return <section className="space-y-3">
    <div className="space-y-2">
      <h2 className="text-lg font-bold">Estoque físico</h2>
      {units.length > 1 && <label className="grid gap-1 text-sm font-semibold">Unidade
        <select className="min-h-11 rounded-md border border-input bg-background px-2" value={unit} onChange={event => onSelectUnit(event.target.value)}>
          {units.map(value => <option key={value} value={value}>{operationalUnitLabel(value)}</option>)}
        </select>
      </label>}
    </div>
    <nav aria-label="Rotinas do estoque físico" className="grid grid-cols-3 gap-1">
      {tabs.map(entry => <Button key={entry.key} type="button" variant={tab === entry.key ? "default" : "outline"}
        className="min-h-11 px-1 whitespace-normal" aria-pressed={tab === entry.key} onClick={() => setTab(entry.key)}>
        {entry.label}
      </Button>)}
    </nav>
    {!data ? <p role="status">Carregando o estoque…</p> :
      <div key={`${unit}:${tab}`} className="space-y-3">
        {tab === "balances" && <Balances data={data} scope={scope} manager={manager} />}
        {tab === "bench" && <Bench data={data} scope={scope} />}
        {tab === "inventory" && <Inventory data={data} scope={scope} manager={manager} />}
      </div>}
  </section>;
}

function Balances({ data, scope, manager }: { data: Data; scope: Scope; manager: boolean }) {
  const [product, setProduct] = useState<Product>();
  const [source, setSource] = useState<"recipe" | "purchase">();
  const current = useQuery(balance, product ? { ...scope, productId: product.productId, measure: product.measure } : "skip");
  return <div className="space-y-3">
    {data.openedAt === null && <p className="rounded-lg border bg-card p-3 text-sm">Aguardando aprovação da contagem inicial para começar a baixa por venda.</p>}
    <ProductSearch scope={scope} onSelect={setProduct} />
    {product && (
      <div className="space-y-2 rounded-lg border bg-card p-3">
        <h3 className="font-semibold">{product.name}</h3>
        <p>Saldo físico <strong>{format(current ?? product.quantityMilli, product.measure)}</strong></p>
        {manager && <div className="flex flex-wrap gap-2">
          <Button onClick={() => setSource("purchase")}>Entrada de compra</Button>
          {resolveProductClass(product) === "own" && <Button variant="outline" onClick={() => setSource("recipe")}>Ficha técnica</Button>}
        </div>}
      </div>
    )}
    {!!data.negative.length && <section className="space-y-2 rounded-lg border bg-card p-3">
      <h3 className="font-semibold">Saldos negativos para conferir</h3>
      <ul>{data.negative.map(row => <li className="flex justify-between gap-2" key={row._id}>
        <span>{row.name}</span><strong className="shrink-0 tabular-nums">{format(row.quantityMilli, row.measure)}</strong>
      </li>)}</ul>
      {data.moreNegative && <p className="text-sm text-muted-foreground">Há mais itens com saldo negativo. Encontre-os pela busca.</p>}
    </section>}
    {!!data.reviews.length && <section className="space-y-2 rounded-lg border bg-card p-3">
      <h3 className="font-semibold">Cadastros a conferir nas vendas recentes</h3>
      <ul className="space-y-1 text-sm">{data.reviews.flatMap(row => row.issues.map(issue => <li key={`${row.id}:${issue}`}>{issue}</li>))}</ul>
    </section>}
    {product && source && <StockCostOriginEditor scope={{ ...scope, productId: product.productId, measure: product.measure }}
      source={source} onClose={() => setSource(undefined)} />}
  </div>;
}

function Bench({ data, scope }: { data: Data; scope: Scope }) {
  const [product, setProduct] = useState<Product>();
  const write = useMutation(bench);
  const action = useAction();
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!product) return;
    const fields = new FormData(event.currentTarget);
    const form = event.currentTarget;
    void action.run(async () => {
      const payload = { productId: product.productId, measure: product.measure, usableMilli: quantity(fields.get("usable")),
        discardedMilli: quantity(fields.get("discard")), destination: String(fields.get("destination") ?? ""), reason: String(fields.get("reason") ?? "") };
      await write({ ...scope, ...payload, requestId: action.requestId(payload) });
      form.reset();
      setProduct(undefined);
      return "Conferência de bancada registrada.";
    });
  }
  return <div className="space-y-3">
    <h3 className="font-semibold">Fechamento da bancada · {dateLabel(data.today)}</h3>
    <ProductSearch scope={scope} onSelect={setProduct} />
    {product && <form key={product.productId} onSubmit={save} className="space-y-2 rounded-lg border bg-card p-3">
      <p className="font-semibold">{product.name} ({product.measure === "kg" ? "kg" : "un."})</p>
      <label className="grid gap-1">Sobra aproveitável<Input name="usable" inputMode="decimal" /></label>
      <label className="grid gap-1">Destino da sobra<Input name="destination" placeholder="Ex. câmara fria para amanhã" /></label>
      <label className="grid gap-1">Descarte ou perda<Input name="discard" inputMode="decimal" /></label>
      <label className="grid gap-1">Motivo do descarte<Input name="reason" /></label>
      <Button type="submit" disabled={action.busy}>Registrar bancada</Button>
    </form>}
    <Feedback action={action} />
    {!!data.bench.length && <ul className="space-y-2">{data.bench.map(row => <li key={row._id} className="rounded-lg border bg-card p-3">
      <h4 className="font-semibold">{row.name}</h4>
      {row.usableMilli > 0 && <p>Sobra {format(row.usableMilli, row.measure)} · {row.destination}</p>}
      {row.discardedMilli > 0 && <p>Descarte {format(row.discardedMilli, row.measure)} · {row.reason}</p>}
    </li>)}</ul>}
  </div>;
}

function Inventory({ data, scope, manager }: { data: Data; scope: Scope; manager: boolean }) {
  const [lines, setLines] = useState<(Product & { counted: string })[]>([]), [reason, setReason] = useState("");
  const setPeriod = useMutation(frequency), submit = useMutation(submitCount), review = useMutation(reviewCount);
  const action = useAction();
  const opening = data.openedAt === null;
  const pending = data.pending;
  function saveCount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void action.run(async () => {
      const count = lines.map(({ productId, measure, revision, counted }) => ({ productId, measure, revision, countedMilli: quantity(counted, true) }));
      const payload = { opening, lines: count };
      await submit({ ...scope, ...payload, requestId: action.requestId(payload) });
      setLines([]);
      return "Contagem enviada para aprovação.";
    });
  }
  function decide(approve: boolean) {
    if (!pending) return;
    void action.run(async () => {
      const state = await review({ ...scope, inventoryId: pending._id, approve, note: reason });
      setReason("");
      return state === "approved" ? opening ? "Contagem inicial aprovada. Baixa automática ativa." :
        "Contagem aprovada e saldo atualizado." : "Contagem encaminhada para recontagem.";
    });
  }
  return <div className="space-y-3">
    <h3 className="font-semibold">{opening ? "Contagem inicial" : "Inventário periódico"}</h3>
    <p className="text-sm">{data.suggestedDay
      ? `Próxima contagem sugerida para ${dateLabel(data.suggestedDay)}${data.today >= data.suggestedDay ? " · contagem devida" : ""}.`
      : "Conte os itens antes de ativar a baixa por venda nesta unidade."}</p>
    {manager && <form key={data.frequencyDays} className="flex flex-wrap items-end gap-2" onSubmit={event => {
      event.preventDefault();
      const days = Number(new FormData(event.currentTarget).get("days"));
      void action.run(async () => { await setPeriod({ ...scope, days }); return "Frequência atualizada."; });
    }}>
      <label className="grid flex-1 gap-1 text-sm">Frequência sugerida em dias
        <Input type="number" name="days" defaultValue={data.frequencyDays} min={1} max={365} required />
      </label>
      <Button type="submit" variant="outline" disabled={action.busy}>Salvar frequência</Button>
    </form>}
    {pending ? <div className="space-y-2 rounded-lg border bg-card p-3">
      <h4 className="font-semibold">Aguardando aprovação · {pending.submitted.actor.name}</h4>
      <ul className="space-y-2">{pending.lines.map(line => <li key={line.productId} className="border-b pb-2">
        <strong>{line.name}</strong>
        <p className="text-sm">Referência {format(line.expectedMilli, line.measure)} · contado {format(line.countedMilli, line.measure)}</p>
        <p className="text-sm">Diferença {format(line.countedMilli - line.expectedMilli, line.measure)}</p>
      </li>)}</ul>
      {manager && <>
        <Button disabled={action.busy} onClick={() => decide(true)}>{pending.opening ? "Aprovar e ativar baixa" : "Aprovar divergências"}</Button>
        <label className="grid gap-1 text-sm">Motivo para recontagem<Input value={reason} onChange={event => setReason(event.target.value)} /></label>
        <Button disabled={action.busy || reason.trim().length < 3} variant="outline" onClick={() => decide(false)}>Solicitar recontagem</Button>
      </>}
    </div> : <>
      {data.recount?.note && <p className="rounded-lg border bg-card p-3 text-sm">Recontagem · {data.recount.note}</p>}
      <ProductSearch scope={scope} onSelect={item => setLines(current =>
        current.some(row => row.productId === item.productId) ? current : [...current, { ...item, counted: "" }])} />
      {!!lines.length && <form onSubmit={saveCount} className="space-y-2">
        {lines.map(line => <div key={line.productId} className="flex items-end gap-2 rounded-lg border bg-card p-3">
          <label className="grid flex-1 gap-1">
            {line.name} · {line.measure === "kg" ? "kg" : "un."}
            <span className="text-xs text-muted-foreground">Referência {format(line.quantityMilli, line.measure)}</span>
            <Input inputMode="decimal" required value={line.counted} onChange={event =>
              setLines(current => current.map(row => row.productId === line.productId ? { ...row, counted: event.target.value } : row))} />
          </label>
          <Button type="button" variant="outline" onClick={() => setLines(current => current.filter(row => row.productId !== line.productId))}>Retirar</Button>
        </div>)}
        <Button type="submit" disabled={action.busy}>Enviar contagem</Button>
      </form>}
    </>}
    <Feedback action={action} />
  </div>;
}
