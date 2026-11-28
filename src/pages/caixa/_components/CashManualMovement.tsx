import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import { ConvexError } from "convex/values";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/providers/operationToast";
import { cashPlanGroupKeys, cashPlanGroups } from "@/convex/operations/accountingContracts";
import { formatPaymentCents as money } from "@/convex/operations/financeContracts";
import type * as Cash from "@/convex/operations/cashShift";
import { clientRequestId } from "../../clientes/clientRequests";
import { CatalogMoneyInput } from "../../catalog/_components/CatalogMoneyInput";
import { parseCheckoutMoney } from "../../catalog/_components/checkoutPayment";
import { catalogSectionTitleClassName } from "../../catalog/_components/CatalogChoicePrimitives";

type API = ApiFromModules<{ cash: typeof Cash }>["cash"];
type Options = API["manualMovementOptions"];
type RecordMovement = API["recordManualMovement"];
type Operation = RecordMovement["_args"]["operation"];
const optionsRef = makeFunctionReference<"query", Options["_args"], Options["_returnType"]>("operations/cashShift:manualMovementOptions");
const recordRef = makeFunctionReference<"mutation", RecordMovement["_args"], RecordMovement["_returnType"]>("operations/cashShift:recordManualMovement");
const names: Record<Operation, string> = { out: "Saída", in: "Entrada", transfer: "Transferência" };
const field = "grid min-w-0 gap-1 text-sm font-medium";
const control = "min-h-11 min-w-0 w-full rounded-xl border bg-background px-3";
const errors: Record<string, string> = {
  client_forbidden: "Este perfil só pode movimentar a gaveta que está sob sua responsabilidade.",
  cash_shift_conflict: "O turno mudou. Abra Novo lançamento novamente para conferir os dados.",
  cash_movement_accounts: "Confira as contas. Use contas ativas e uma classificação compatível com o lançamento.",
  cash_movement_balance: "O valor informado excede o saldo esperado na gaveta.",
};

export function CashManualMovement({ scope, onSaved, onBack }: { scope: Options["_args"]; onSaved: () => void; onBack?: () => void }) {
  const data = useQuery(optionsRef, scope);
  const record = useMutation(recordRef);
  const [operation, setOperation] = useState<Operation>("out");
  const [primary, setPrimary] = useState("");
  const [target, setTarget] = useState("");
  const [classification, setClassification] = useState("");
  const [value, setValue] = useState("");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef<{ signature: string; operationId: string } | null>(null);
  const saving = useRef(false);
  const incoming = operation === "in";
  const transferring = operation === "transfer";
  const main = data?.financial.find(row => row.id === primary);
  const secondary = transferring ? data?.financial.find(row => row.id === target && row.id !== primary) : undefined;
  const available = data?.classifications.filter(row => incoming ? row.incoming : row.outgoing) ?? [];
  const category = transferring ? undefined : available.find(row => row.id === classification);
  const cents = parseCheckoutMoney(value);
  const complete = !!data?.shiftId && !!main && (transferring ? !!secondary : !!category) && !!cents;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!data?.shiftId || !main || !cents || !complete || saving.current) return;
    const address = (row: typeof main) => ({ id: row.id, version: row.version });
    const payload = { ...scope, operation, cents, shiftId: data.shiftId, reference: reference.trim(),
      ...(incoming ? { to: address(main) } : { from: address(main) }),
      ...(secondary ? { to: address(secondary) } : {}),
      ...(category ? { classification: address(category) } : {}),
    };
    const signature = JSON.stringify(payload);
    if (pending.current?.signature !== signature) pending.current = { signature, operationId: clientRequestId() };
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      await record({ ...payload, operationId: pending.current.operationId });
      toast.success("Lançamento registrado.");
      onSaved();
    } catch (problem) {
      const key = problem instanceof ConvexError ? String(problem.data) : "";
      setError(errors[key] ?? "Não foi possível registrar. Confira os dados e tente novamente.");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  const submitButton = <Button type="submit" className={onBack ? "min-h-11 flex-1" : "min-h-11"} disabled={busy || !complete}>
    {busy ? "Registrando…" : "Registrar lançamento"}
  </Button>;
  return <section className="mx-auto grid w-full max-w-2xl gap-3 p-3" aria-label="Novo lançamento">
    <h2 className={catalogSectionTitleClassName}>Novo lançamento</h2>
    {onBack && !data?.shiftId && <Button type="button" variant="outline" className="min-h-11 justify-self-start" onClick={onBack}>Voltar</Button>}
    {!data ? <p role="status">Carregando contas…</p> : !data.shiftId ? <p role="status" className="text-sm text-muted-foreground">É preciso ter um turno aberto disponível para registrar lançamentos.</p> :
      <form className="grid gap-3" onSubmit={event => void submit(event)}>
        <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Tipo de lançamento">
          {(Object.keys(names) as Operation[]).map(key => <Button key={key} type="button" variant="outline" disabled={busy} aria-pressed={operation === key}
            className="min-h-11 min-w-0 whitespace-normal px-1.5 text-xs aria-pressed:bg-primary/10" onClick={() => {
              setOperation(key); setClassification(""); setTarget(""); setError("");
            }}>{names[key]}</Button>)}
        </div>
        <label className={field}>{incoming ? "Onde entra o dinheiro" : "De onde sai o dinheiro"}
          <select className={control} required disabled={busy} value={primary} onChange={event => {
            setPrimary(event.target.value); if (event.target.value === target) setTarget("");
          }}>
            <option value="">Selecione a conta financeira</option>
            {data.financial.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select>
        </label>
        {transferring ? <label className={field}>Destino do dinheiro
          <select className={control} required disabled={busy} value={target} onChange={event => setTarget(event.target.value)}>
            <option value="">Selecione a conta financeira</option>
            {data.financial.filter(row => row.id !== primary).map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select>
        </label> : <label className={field}>Conta do plano
          <select className={control} required disabled={busy} value={classification} onChange={event => setClassification(event.target.value)}>
            <option value="">Selecione a classificação</option>
            {cashPlanGroupKeys.map(key => {
              const rows = available.filter(row => row.group === key);
              return rows.length > 0 && <optgroup key={key} label={cashPlanGroups[key].label}>
                {rows.map(row => <option key={row.id} value={row.id}>{row.code} · {row.name}</option>)}
              </optgroup>;
            })}
          </select>
        </label>}
        <label className={field}>Valor (R$)<CatalogMoneyInput className={control} required disabled={busy} value={value} onValueChange={setValue} /></label>
        <label className={field}>Descrição ou referência (opcional)<Input className={control} maxLength={120} disabled={busy} value={reference} onChange={event => setReference(event.target.value)} /></label>
        <dl className="grid gap-1 rounded-xl bg-[#eaf6f8] p-3 text-sm dark:bg-[#203740]" aria-live="polite">
          <div className="flex flex-wrap justify-between gap-x-2 font-bold"><dt>{names[operation]}</dt><dd>{cents ? money(cents) : "—"}</dd></div>
          <div className="flex flex-wrap justify-between gap-x-2"><dt>{incoming ? "Destino" : "Origem"}</dt><dd>{main?.name ?? "—"}</dd></div>
          <div className="flex flex-wrap justify-between gap-x-2"><dt>{transferring ? "Destino" : "Classificação"}</dt><dd>{(transferring ? secondary : category)?.name ?? "—"}</dd></div>
        </dl>
        {error && <p role="alert" className="text-sm text-red-800 dark:text-red-300">{error}</p>}
        {onBack ? <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={onBack}>Voltar</Button>
          {submitButton}
        </div> : submitButton}
      </form>}
  </section>;
}
