import { useId, useState } from "react";
import { useQuery } from "convex/react";
import { makeFunctionReference, type ApiFromModules, type FunctionArgs, type FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import type * as Costs from "@/convex/catalog/unitProductCosts";
import { productCostSourceLabels } from "@/convex/catalog/productReviewContracts";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { operationalUnitLabel } from "../dashboard/_lib/unitLabel";
import { parseCheckoutMoney } from "../catalog/_components/checkoutPayment";
import { useClientRequests } from "../clientes/clientRequests";

type CostApi = ApiFromModules<{ costs: typeof Costs }>["costs"];
const lookup = makeFunctionReference<"query", FunctionArgs<CostApi["read"]>, FunctionReturnType<CostApi["read"]>>("catalog/unitProductCosts:read");
const components = makeFunctionReference<"query", FunctionArgs<CostApi["components"]>, FunctionReturnType<CostApi["components"]>>("catalog/unitProductCosts:components");
const saveOrigin = makeFunctionReference<"mutation", FunctionArgs<CostApi["saveOrigin"]>, null>("catalog/unitProductCosts:saveOrigin");
const chooseSource = makeFunctionReference<"mutation", FunctionArgs<CostApi["chooseSource"]>, null>("catalog/unitProductCosts:chooseSource");
type Scope = FunctionArgs<typeof lookup>;
type Origins = FunctionReturnType<typeof lookup>["sources"];
export type CostSource = keyof Origins;
type Line = FunctionReturnType<typeof components>[number] & { quantity: string; usable?: string; packaging?: boolean };
const readOnlyField = "min-h-11 border-[#a6a997] bg-background dark:border-[#79836d] dark:bg-background";
const quantityLabel = (measure: Scope["measure"]) => measure === "kg" ? "kg" : "un.";
const decimal = (value: number | undefined, scale: number) => value === undefined ? "" : String(value / scale).replace(".", ",");
const money = (cents: number | undefined) => cents === undefined ? "" : (cents / 100).toFixed(2).replace(".", ",");
function milli(value: string) {
  if (!/^\d+(?:[,.]\d{1,3})?$/.test(value.trim())) return 0;
  return Math.round(Number(value.replace(",", ".")) * 1000);
}

export function useProductCostOrigins(scope: Scope, enabled = true) {
  return useQuery(lookup, enabled ? scope : "skip");
}

export function UnitCostSettings({ scope, title, onClose }: { scope: Scope; title: string; onClose: () => void }) {
  const id = useId();
  const origins = useProductCostOrigins(scope);
  const client = useClientRequests();
  const [selection, setSelection] = useState<CostSource>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const source = selection ?? origins?.source;
  async function save() {
    if (busy || !source) return;
    setBusy(true);
    setError("");
    try {
      await client.mutation(chooseSource, { ...scope, source });
      onClose();
    } catch (cause) {
      setError(cause instanceof ConvexError && typeof cause.data === "string" ? cause.data : "Não foi possível salvar a fonte do custo.");
    } finally {
      setBusy(false);
    }
  }
  return <OperationalDialog open compact title="Custo do produto" subtitle={`${operationalUnitLabel(scope.unit)} · ${title}`} busy={busy} onClose={onClose}
    footer={<Button type="button" className="min-h-11 w-full" disabled={!source || busy || !origins} onClick={() => void save()}>Salvar fonte do custo</Button>}>
    <label className="grid gap-1" htmlFor={`${id}-source`}>Fonte do custo
      <select id={`${id}-source`} className={`w-full rounded-md border px-2 ${readOnlyField}`} value={source ?? ""} disabled={busy}
        onChange={event => setSelection(event.target.value as CostSource)}>
        <option value="" disabled>Selecionar</option>
        {Object.entries(productCostSourceLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label>
    <div className="grid gap-1">
      <label htmlFor={`${id}-cost`}>Preço de custo (R$/{quantityLabel(scope.measure)})</label>
      <ProductCostValue id={`${id}-cost`} scope={scope} source={source} origins={origins?.sources} disabled={busy} />
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </OperationalDialog>;
}

export function ProductCostValue({ id, scope, source, origins, disabled, invalid, className }: {
  id: string; scope: Scope; source: CostSource | undefined; origins: Origins | undefined;
  disabled?: boolean; invalid?: boolean; className?: string;
}) {
  const [editing, setEditing] = useState<CostSource>();
  const value = source && origins?.[source];
  return <div className="grid gap-1.5">
    <Input id={id} className={className ?? readOnlyField} value={money(value ? value.cents : undefined)}
      readOnly aria-invalid={invalid || undefined} />
    {source && !origins && <p role="status" className="text-xs text-muted-foreground">Consultando custo da unidade…</p>}
    {source && origins && value?.cents === undefined && <p className="text-xs text-muted-foreground">Sem valor nessa fonte para esta unidade.</p>}
    {source && origins && <Button type="button" variant="outline" className="h-auto min-h-11 justify-self-start whitespace-normal"
      disabled={disabled} onClick={() => setEditing(source)}>Editar custo originário</Button>}
    {editing && origins && <OriginEditor key={`${scope.unit}:${scope.productId}:${scope.measure}:${editing}`}
      scope={scope} source={editing} origins={origins} onClose={() => setEditing(undefined)} />}
  </div>;
}

export function StockCostOriginEditor({ scope, source, onClose }: { scope: Scope; source: "recipe" | "purchase"; onClose: () => void }) {
  const data = useProductCostOrigins(scope);
  if (data) return <OriginEditor scope={scope} source={source} origins={data.sources} onClose={onClose} />;
  return <OperationalDialog open title={source === "recipe" ? "Ficha técnica" : "Entrada de compra"} onClose={onClose}>
    <p role="status">Carregando dados da unidade…</p>
  </OperationalDialog>;
}

function OriginEditor({ scope, source, origins, onClose }: { scope: Scope; source: CostSource; origins: Origins; onClose: () => void }) {
  const ids = useId();
  const client = useClientRequests();
  const [revision] = useState(origins[source].revision);
  const [quantity, setQuantity] = useState(decimal(origins.purchase.entry?.quantityMilli, 1000));
  const [purchaseTotal, setPurchaseTotal] = useState(money(origins.purchase.entry?.totalCents));
  const [newEntry, setNewEntry] = useState(!origins.purchase.entry);
  const [yieldValue, setYield] = useState(decimal(origins.recipe.yieldMilli, 1000));
  const [lines, setLines] = useState<Line[]>(() => origins.recipe.components.map(row => ({
    ...row, quantity: decimal(row.quantityMilli, 1000), usable: decimal(row.usableMilli, 1000),
  })));
  const [reference, setReference] = useState(money(origins.reference.cents));
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const choices = useQuery(components, source === "recipe" && search.trim().length >= 2
    ? { credential: scope.credential, unit: scope.unit, search } : "skip");
  const measure = quantityLabel(scope.measure);

  async function save() {
    if (busy) return;
    setBusy(true);
    setError("");
    const origin: FunctionArgs<typeof saveOrigin>["origin"] = source === "purchase"
      ? { kind: "purchase", quantityMilli: milli(quantity), totalCents: parseCheckoutMoney(purchaseTotal) ?? 0, newEntry }
      : source === "recipe"
        ? { kind: "recipe", yieldMilli: milli(yieldValue), components: lines.map(({ productId, measure, quantity, usable, packaging }) => ({
            productId, measure, quantityMilli: milli(quantity),
            ...(packaging ? { packaging: true as const } : usable?.trim() ? { usableMilli: milli(usable) } : {}),
          })) }
        : { kind: "reference", cents: parseCheckoutMoney(reference) ?? 0 };
    try {
      await client.mutation(saveOrigin, { ...scope, expectedRevision: revision, origin });
      onClose();
    } catch (cause) {
      setError(cause instanceof ConvexError && typeof cause.data === "string" ? cause.data : "Não foi possível salvar a fonte de custo.");
    } finally {
      setBusy(false);
    }
  }
  const stale = revision !== origins[source].revision;
  const title = source === "purchase" ? "Entrada de compra" : productCostSourceLabels[source];
  return <OperationalDialog open compact title={title} subtitle={operationalUnitLabel(scope.unit)} busy={busy} onClose={onClose}
    footer={<Button type="button" className="min-h-11 w-full" disabled={busy || stale} onClick={() => void save()}>Salvar {source === "purchase" ? "entrada" : "fonte"}</Button>}>
    {stale && <p role="alert">A fonte mudou. Feche e reabra para conferir os dados atuais.</p>}
    <fieldset disabled={busy || stale} className="grid min-w-0 gap-3">
      {source === "purchase" && <>
        {origins.purchase.entry && <Button type="button" variant="outline" className="min-h-11 justify-self-start" onClick={() => {
          const next = !newEntry;
          setNewEntry(next);
          setQuantity(next ? "" : decimal(origins.purchase.entry?.quantityMilli, 1000));
          setPurchaseTotal(next ? "" : money(origins.purchase.entry?.totalCents));
        }}>{newEntry ? "Voltar à última entrada" : "Nova entrada"}</Button>}
        <label className="grid gap-1" htmlFor={`${ids}-qty`}>Quantidade recebida ({measure})
          <Input id={`${ids}-qty`} className={readOnlyField} inputMode="decimal" value={quantity} onChange={event => setQuantity(event.target.value)} />
        </label>
        <label className="grid gap-1" htmlFor={`${ids}-total`}>Valor total da entrada (R$)
          <Input id={`${ids}-total`} className={readOnlyField} inputMode="decimal" value={purchaseTotal} onChange={event => setPurchaseTotal(event.target.value)} />
        </label>
      </>}
      {source === "reference" && <label className="grid gap-1" htmlFor={`${ids}-reference`}>Valor de referência (R$/{measure})
        <Input id={`${ids}-reference`} className={readOnlyField} inputMode="decimal" value={reference} onChange={event => setReference(event.target.value)} />
      </label>}
      {source === "recipe" && <>
        <label className="grid gap-1" htmlFor={`${ids}-yield`}>Rendimento da receita ({measure})
          <Input id={`${ids}-yield`} className={readOnlyField} inputMode="decimal" value={yieldValue} onChange={event => setYield(event.target.value)} />
        </label>
        <label className="grid gap-1" htmlFor={`${ids}-search`}>Buscar componente
          <Input id={`${ids}-search`} className={readOnlyField} type="search" value={search} onChange={event => setSearch(event.target.value)} />
        </label>
        {choices?.filter(row => row.productId !== scope.productId && !lines.some(line => line.productId === row.productId)).map(row =>
          <Button type="button" key={row.productId} variant="outline" className="h-auto min-h-11 justify-start whitespace-normal text-left"
            onClick={() => { setLines(current => [...current, { ...row, quantity: "" }]); setSearch(""); }}>{row.name}</Button>)}
        {lines.map(row => <div key={row.productId} className="grid gap-2 rounded-lg border border-border p-2">
          <strong>{row.name}</strong>
          <label className="grid gap-1">{row.packaging ? "Quantidade de" : "Quantidade bruta de"} {row.name} ({quantityLabel(row.measure)})
            <Input className={readOnlyField} inputMode="decimal" value={row.quantity} onChange={event =>
              setLines(items => items.map(item => item.productId === row.productId ? { ...item, quantity: event.target.value } : item))} />
          </label>
          {row.measure === "unidade" && <label className="flex min-h-11 items-center gap-3">
            <Switch checked={Boolean(row.packaging)} onCheckedChange={packaging =>
              setLines(items => items.map(item => item.productId === row.productId ? { ...item, packaging } : item))} />
            Sachê ou embalagem para conferir em Prontos
          </label>}
          {!row.packaging && <label className="grid gap-1">Quantidade aproveitável ({quantityLabel(row.measure)}, opcional)
            <Input className={readOnlyField} inputMode="decimal" value={row.usable ?? ""} onChange={event =>
              setLines(items => items.map(item => item.productId === row.productId ? { ...item, usable: event.target.value } : item))} />
          </label>}
          {origins.recipe.components.find(item => item.productId === row.productId)?.hasCost === false &&
            <p className="text-xs text-muted-foreground">Componente sem entrada de compra nesta unidade.</p>}
          <Button type="button" variant="ghost" className="min-h-11 justify-self-start"
            onClick={() => setLines(items => items.filter(item => item.productId !== row.productId))}>Remover componente</Button>
        </div>)}
      </>}
    </fieldset>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </OperationalDialog>;
}
