import { useId, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { sachetKinds } from "@/convex/operations/deliverySachetsContracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CatalogChoiceMarker } from "../catalog/_components/CatalogChoicePrimitives";

const labels = { mayonnaise: "Maionese", ketchup: "Ketchup" };
type Scope = { credential: string; unit: string };
type Sachets = NonNullable<FunctionReturnType<typeof api.operations.dispatch.detail>["sachets"]>;
type Settings = NonNullable<FunctionReturnType<typeof api.operations.deliverySachets.settings>>;

export function SachetSettings({ scope }: { scope: Scope }) {
  const settings = useQuery(api.operations.deliverySachets.settings, scope);
  const movements = useQuery(api.operations.deliverySachets.recentMovements, scope);
  if (settings === undefined) return <p role="status">Carregando sachês…</p>;
  return (
    <>
      <SachetSettingsForm key={JSON.stringify([scope.unit, settings])} scope={scope} settings={settings} />
      {movements && movements.length > 0 && (
        <section className="space-y-2 rounded-xl border bg-card p-3">
          <h2 className="font-bold">Baixas recentes de sachês</h2>
          <ul className="divide-y">
            {movements.map((row) => (
              <li key={row.id} className="flex flex-wrap justify-between gap-x-3 py-2">
                <span>
                  {row.quantity} × {labels[row.kind]}
                  {row.number && <span className="block text-sm text-muted-foreground">Pedido #{row.number} · {row.attributed ? "No item" : "No pedido"}</span>}
                </span>
                <span className="text-right tabular-nums">
                  {sachetMoney.format(row.quantity * row.unitCost / 10_000)}
                  <span className="block text-sm text-muted-foreground">
                    {new Date(row.at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
const sachetMoney = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 4 });

function SachetSettingsForm({ scope, settings }: { scope: Scope; settings: Settings | null }) {
  const save = useMutation(api.operations.deliverySachets.saveSettings);
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const values = (kind: keyof Settings) => ({
      perSnack: Number(form.get(kind + "-quantity")),
      costTenThousandths: Math.round(Number(form.get(kind + "-cost")) * 10_000),
    });
    setBusy(true);
    setMessage("");
    try {
      await save({ ...scope, settings: { mayonnaise: values("mayonnaise"), ketchup: values("ketchup") } });
      setMessage("Cadastro salvo.");
    } catch {
      setMessage("Não foi possível salvar o cadastro.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="space-y-3 rounded-xl border bg-card p-3" onSubmit={submit} aria-labelledby={id}>
      <h2 id={id} className="font-bold">Sachês da unidade</h2>
      <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
        {sachetKinds.map((kind) => (
          <div key={kind} className="space-y-2">
            <h3 className="font-semibold">{labels[kind]}</h3>
            <label className="block">Quantidade padrão por lanche
              <Input type="number" name={kind + "-quantity"} min={0} max={100} step={1} required defaultValue={settings?.[kind].perSnack} />
            </label>
            <label className="block">Custo por sachê (R$)
              <Input type="number" inputMode="decimal" name={kind + "-cost"} min={0} max={1000} step={0.0001} required
                defaultValue={settings ? settings[kind].costTenThousandths / 10_000 : undefined} />
            </label>
          </div>
        ))}
      </fieldset>
      <Button type="submit" disabled={busy}>Salvar cadastro</Button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}

export function SachetDepartureChecklist({
  scope, order, sachets, dispatchVersion, disabled,
}: {
  scope: Scope; order: BasketOrder; sachets: Sachets; dispatchVersion: number; disabled: boolean;
}) {
  const mutate = useMutation(api.operations.deliverySachets.updateChecklist);
  const check = sachets.check;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [counts, setCounts] = useState(() => ({
    mayonnaise: String(check?.counts.mayonnaise ?? sachets.mayonnaise.count),
    ketchup: String(check?.counts.ketchup ?? sachets.ketchup.count),
  }));
  const [refused, setRefused] = useState(() => ({
    mayonnaise: check?.refused.mayonnaise ?? sachets.mayonnaise.refused,
    ketchup: check?.refused.ketchup ?? sachets.ketchup.refused,
  }));
  async function update(action: "prepare" | "confirm" | "adjust") {
    if (busy || disabled) return;
    if (action === "prepare" && sachetKinds.some((kind) =>
      !refused[kind] && (!/^\d+$/.test(counts[kind]) || Number(counts[kind]) > 10_000))) {
      setError("Informe quantidades inteiras de 0 a 10.000.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await mutate({
        ...scope, order, action, dispatchVersion, version: sachets.version,
        ...(action === "prepare" ? {
          refused,
          counts: {
            mayonnaise: refused.mayonnaise ? 0 : Number(counts.mayonnaise),
            ketchup: refused.ketchup ? 0 : Number(counts.ketchup),
          },
        } : {}),
      });
      setEditing(false);
    } catch {
      setError("Não foi possível registrar os sachês. Confira os dados do pedido e tente novamente.");
    } finally {
      setBusy(false);
    }
  }
  const preparing = sachets.canPrepare && (!check || check.adjustment || editing);
  return (
    <section className="space-y-2 rounded-lg border bg-card p-2" aria-label="Sachês na sacola">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <strong>Sachês na sacola</strong>
        <span className="text-sm text-muted-foreground">
          {check?.adjustment ? "Ajuste solicitado" : check?.confirmed ? "Conferido" : check ? "A conferir" : "Aguardando separação"}
        </span>
      </div>
      {check && <p className="text-sm text-muted-foreground">Separado por {check.prepared.actor.name} · Expedição</p>}
      {(check || preparing) && sachetKinds.map((kind) => (
        <div key={kind} className="flex flex-wrap items-center justify-between gap-2 border-t pt-2">
          <div>
            <span>{labels[kind]}</span>
            {(preparing ? refused[kind] : check?.refused[kind]) &&
              <span className="block text-sm text-muted-foreground">Cliente pediu sem</span>}
          </div>
          {preparing ? (
            <div className="flex flex-wrap items-center gap-1">
              <Button type="button" variant="ghost" role="checkbox"
                aria-checked={refused[kind]} aria-label={`Cliente pediu sem ${labels[kind]}`}
                disabled={disabled || busy || sachets[kind].refused}
                onClick={() => setRefused((current) => ({ ...current, [kind]: !current[kind] }))}>
                <CatalogChoiceMarker active={refused[kind]} />
                Sem
              </Button>
              <Input type="number" inputMode="numeric" className="w-24" aria-label={`Quantidade de ${labels[kind]}`}
                min={0} max={10_000} step={1} value={refused[kind] ? "0" : counts[kind]}
                disabled={disabled || busy || refused[kind]}
                onChange={(event) => setCounts((current) => ({ ...current, [kind]: event.target.value }))} />
            </div>
          ) : <strong>{check?.counts[kind]} un.</strong>}
        </div>
      ))}
      {preparing && <Button type="button" disabled={disabled || busy} onClick={() => void update("prepare")}>Registrar separação</Button>}
      {sachets.canPrepare && check && !preparing && (
        <Button type="button" variant="outline" disabled={disabled || busy} onClick={() => setEditing(true)}>Corrigir separação</Button>
      )}
      {sachets.canCheck && !preparing && check && !check.confirmed && !check.adjustment && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={disabled || busy} onClick={() => void update("confirm")}>Confirmar sachês</Button>
          <Button type="button" variant="outline" disabled={disabled || busy} onClick={() => void update("adjust")}>Pedir ajuste</Button>
        </div>
      )}
      {check?.confirmed && <p className="text-sm text-muted-foreground">Conferido por {check.confirmed.actor.name} · Baixa ao registrar a saída</p>}
      {check?.soloShift && <p className="text-sm text-muted-foreground">Conferido em Operação Enxuta</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </section>
  );
}
