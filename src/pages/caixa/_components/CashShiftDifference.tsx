import { useRef, useState } from "react";
import { useQuery } from "convex/react";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type * as ShiftModule from "@/convex/operations/cashShift";
import { differencePresets, type DifferenceLineInput, type ShiftDifference } from "@/convex/operations/cashShiftContracts";
import { formatPaymentCents as money } from "@/convex/operations/financeContracts";
import type { Id } from "@/convex/_generated/dataModel";
import { CatalogMoneyInput } from "../../catalog/_components/CatalogMoneyInput";
import { parseCheckoutMoney } from "../../catalog/_components/checkoutPayment";

type Options = ApiFromModules<{ shift: typeof ShiftModule }>["shift"]["differenceOptions"];
const query = makeFunctionReference<"query", Options["_args"], Options["_returnType"]>("operations/cashShift:differenceOptions");
type Draft = { key: number; account: string; value: string; employee: string };
type Portion = { line: DifferenceLineInput; name: string };
const field = "grid min-w-0 gap-1 text-sm font-medium";
const control = "min-h-11 min-w-0 w-full rounded-xl border bg-background px-3";
const card = "grid min-w-0 gap-2 rounded-xl border bg-card p-3";
const names = { surplus: "Sobra · Crédito na gaveta", shortage: "Falta · Débito na gaveta" };
const cashCountValue = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

function DifferenceAmount({ delta }: { delta: number }) {
  return <div className={"flex flex-wrap items-baseline justify-between gap-2 rounded-xl p-3 text-sm font-bold " +
    (delta > 0 ? "bg-emerald-50 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100" :
      "bg-red-50 text-red-950 dark:bg-red-950 dark:text-red-100")}>
    <span>{delta > 0 ? names.surplus : names.shortage}</span>
    <span className="ms-auto whitespace-nowrap tabular-nums">{delta > 0 ? "+ " : "− "}{money(Math.abs(delta))}</span>
  </div>;
}

export function DifferenceReviewSummary({ review }: { review: ShiftDifference }) {
  return <div className="grid gap-2">
    <DifferenceAmount delta={review.countedCents - review.expectedCents} />
    <dl className="grid gap-1 text-sm">
      <div className="flex flex-wrap justify-between gap-x-2"><dt>Dinheiro contado</dt><dd>{money(review.countedCents)}</dd></div>
      {review.lines.map((line, index) => <div key={index} className="flex flex-wrap justify-between gap-x-2">
        <dt className="break-words">{line.name}{line.employee && " · " + line.employee.name}</dt>
        <dd className="ms-auto whitespace-nowrap tabular-nums">{money(line.cents)}</dd>
      </div>)}
    </dl>
    <p className="break-words text-sm">Motivo · {review.reason}</p>
    <p className="text-sm text-muted-foreground">
      {review.approved ? "Validado por " + review.approved.actor.name : "Aguardando validação do gerente"}
    </p>
  </div>;
}

export function CashShiftDifference({ scope, shiftId, delta, countedCents, initialReview, busy, onRequest }: {
  scope: { credential: string; unit: string }; shiftId: Id<"cashShifts">; delta: number; countedCents: number;
  initialReview?: ShiftDifference; busy: boolean; onRequest: (lines: DifferenceLineInput[], reason: string) => void;
}) {
  const options = useQuery(query, { ...scope, shiftId });
  const preset = delta > 0 ? "surplus" : "shortage";
  const nextKey = useRef(initialReview?.lines.length ?? 1);
  const [rows, setRows] = useState<Draft[]>(() => initialReview ? initialReview.lines.map((line, key) => ({
    key, account: line.preset ?? line.account?.id ?? preset, value: cashCountValue(line.cents), employee: line.employee?.operatorId ?? "",
  })) : [{ key: 0, account: preset, value: cashCountValue(Math.abs(delta)), employee: "" }]);
  const [reason, setReason] = useState(initialReview?.reason ?? "");
  const [preview, setPreview] = useState(false);
  const accounts = options?.accounts.filter(account => account.kind === differencePresets[preset].kind) ?? [];
  const total = rows.reduce((sum, row) => sum + (parseCheckoutMoney(row.value) ?? 0), 0);
  const remaining = Math.abs(delta) - total;
  const portions = rows.flatMap((row): Portion[] => {
    const cents = parseCheckoutMoney(row.value);
    if (!cents) return [];
    if (row.account === preset) return [{ name: differencePresets[preset].name, line: { preset, cents } }];
    if (delta < 0 && row.account === "employee") {
      const employee = options?.employees.find(person => person.id === row.employee);
      return employee ? [{
        name: differencePresets.employee.name + " · " + employee.name,
        line: { preset: "employee", employeeId: employee.id, cents },
      }] : [];
    }
    const account = accounts.find(item => item.id === row.account);
    return account ? [{ name: account.name, line: { accountId: account.id, accountVersion: account.version, cents } }] : [];
  });
  const complete = Boolean(reason.trim()) && remaining === 0 && portions.length === rows.length;
  const update = (key: number, patch: Partial<Draft>) => setRows(current =>
    current.map(row => row.key === key ? { ...row, ...patch } : row));

  if (preview && complete) return <section className={card} aria-label="Revisão do rateio">
    <h4 className="font-bold">Revisar ajuste do turno</h4>
    <DifferenceAmount delta={delta} />
    <dl className="grid gap-1 text-sm">{portions.map(({ line, name }, index) => <div key={rows[index].key} className="flex flex-wrap justify-between gap-x-2">
      <dt>{name}</dt><dd className="ms-auto whitespace-nowrap tabular-nums">{money(line.cents)}</dd>
    </div>)}</dl>
    <p className="break-words text-sm">Motivo · {reason.trim()}</p>
    <div className="flex flex-wrap justify-between gap-x-2 rounded-lg bg-[#eaf6f8] p-2 font-bold dark:bg-[#203740]">
      <span>Dinheiro a destinar</span><span className="ms-auto tabular-nums">{money(countedCents)}</span>
    </div>
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" className="min-h-11" onClick={() => setPreview(false)}>Voltar ao rateio</Button>
      <Button type="button" className="min-h-11" disabled={busy} onClick={() => onRequest(portions.map(item => item.line), reason.trim())}>Solicitar validação</Button>
    </div>
  </section>;

  return <section className={card} aria-label="Rateio da diferença">
    <DifferenceAmount delta={delta} />
    <label className={field}>Motivo após recontagem
      <Textarea rows={2} maxLength={120} className={control} placeholder="Ex. Troco devolvido a menor" value={reason} onChange={event => setReason(event.target.value)} />
    </label>
    <h4 className="font-bold">Rateio por conta</h4>
    {rows.map((row, index) => <div key={row.key} className="grid min-w-0 gap-2 border-t pt-2">
      <label className={field}>Conta {index + 1}<select className={control} value={row.account}
        onChange={event => update(row.key, { account: event.target.value, employee: "" })}>
        <option value={preset}>{differencePresets[preset].name}</option>
        {delta < 0 && <option value="employee">{differencePresets.employee.name} · colaborador</option>}
        {accounts.filter(account => account.name !== differencePresets[preset].name || account.id === row.account)
          .map(account => <option key={account.id} value={account.id}>{account.code} · {account.name}</option>)}
      </select></label>
      {row.account === "employee" && <label className={field}>Colaborador
        <select className={control} value={row.employee} onChange={event => update(row.key, { employee: event.target.value })}>
          <option value="">Selecione</option>
          {options?.employees.map(person => <option key={person.id} value={person.id}>{person.name} · {person.code}</option>)}
        </select>
      </label>}
      <div className="flex items-end gap-2">
        <label className={field + " flex-1"}>Valor da conta {index + 1}<CatalogMoneyInput className={control} value={row.value}
          onValueChange={value => update(row.key, { value })} /></label>
        {rows.length > 1 && <Button type="button" variant="outline" className="size-11 shrink-0"
          aria-label={"Remover conta " + (index + 1)} onClick={() => setRows(current => current.filter(item => item.key !== row.key))}><Trash2 /></Button>}
      </div>
    </div>)}
    <Button type="button" variant="outline" className="min-h-11 justify-self-start" disabled={rows.length >= 50}
      onClick={() => {
        const key = nextKey.current++;
        setRows(current => [...current, { key, account: preset, value: remaining > 0 ? cashCountValue(remaining) : "", employee: "" }]);
      }}><Plus />Adicionar conta</Button>
    <p role="status" className="text-sm font-medium">{remaining === 0 ? "Diferença totalmente rateada" :
      remaining > 0 ? "Falta ratear " + money(remaining) : "Rateio excede em " + money(-remaining)}</p>
    <Button type="button" className="min-h-11" disabled={!complete || busy} onClick={() => setPreview(true)}>Revisar ajuste</Button>
  </section>;
}
