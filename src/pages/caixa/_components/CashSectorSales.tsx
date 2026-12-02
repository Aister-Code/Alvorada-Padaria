import { useState } from "react";
import { useQueries } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { nextDate } from "@/convex/dashboard/managerSalesModel";
import { storeDay } from "@/convex/operations/deliveryFilterContracts";
import { formatCheckoutMoney } from "@/pages/catalog/_components/checkoutPayment";
import { operationalUnitLabel } from "@/pages/dashboard/_lib/unitLabel";
import { useCourierMinute } from "@/pages/operations/courierPeriodApi";

const sectors = {
  padaria: "Padaria",
  lanchonete: "Lanchonete",
  pizzaria: "Pizzaria",
  conveniencia: "Conveniência",
  sem_setor: "Sem setor identificado",
};
const field = "mt-1 min-h-11 w-full min-w-0 rounded-lg border bg-background p-2 text-base";
type Result = FunctionReturnType<typeof api.dashboard.managerSales.cashSectors>;
type Sector = keyof typeof sectors;

export function CashSectorSales({ scope, units }: {
  scope: { credential: string; unit: string }; units: string[];
}) {
  const [period, setPeriod] = useState("today");
  const [unit, setUnit] = useState(scope.unit);
  const [sector, setSector] = useState<Sector | "all">("all");
  const now = useCourierMinute() * 60_000;
  const through = storeDay(now);
  const from = period === "week" ? nextDate(through, -6) : period === "month" ? through.slice(0, 8) + "01" : through;
  const selected = unit === "all" ? units : units.includes(unit) ? [unit] : [scope.unit];
  const results = Object.values(useQueries(Object.fromEntries(selected.map(value => [
    value, { query: api.dashboard.managerSales.cashSectors, args: { credential: scope.credential, unit: value, from, through } },
  ])))) as (Result | Error | undefined)[];
  const error = results.some(value => value instanceof Error);
  const pending = results.some(value => value === undefined);
  const ready = results.filter((value): value is Result => Boolean(value && !(value instanceof Error)));
  const rows = Object.entries(sectors).flatMap(([id, label]) => {
    if (sector !== "all" && sector !== id) return [];
    const sum = ready.flatMap(value => value.totals).filter(entry => entry.sector === id)
      .reduce((total, entry) => ({ cents: total.cents + entry.cents, count: total.count + entry.count }), { cents: 0, count: 0 });
    return id === "sem_setor" && !sum.count ? [] : [{ id, label, ...sum }];
  });
  const cents = rows.reduce((total, row) => total + row.cents, 0);
  const count = sector === "all" ? ready.reduce((total, row) => total + row.count, 0) : rows[0]?.count ?? 0;
  return <section className="mx-auto grid w-full max-w-2xl gap-3 p-3" aria-label="Vendas por setor">
    <label>Período<select className={field} value={period} onChange={event => setPeriod(event.target.value)}>
      <option value="today">Hoje · {through.slice(8)}/{through.slice(5, 7)}</option>
      <option value="week">Últimos 7 dias</option>
      <option value="month">Este mês</option>
    </select></label>
    <div className="grid grid-cols-2 gap-2">
      <label className="min-w-0">Unidade<select className={field} value={unit} onChange={event => setUnit(event.target.value)}>
        {units.map(value => <option key={value} value={value}>{operationalUnitLabel(value)}</option>)}
        {units.length > 1 && <option value="all">Todas autorizadas</option>}
      </select></label>
      <label className="min-w-0">Setor<select className={field} value={sector} onChange={event => setSector(event.target.value as Sector | "all")}>
        <option value="all">Todos os setores</option>
        {Object.entries(sectors).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
    </div>
    <article className="grid gap-3 rounded-xl border bg-card p-3" aria-live="polite">
      <h2 className="font-bold">{period === "today" ? "Vendas de hoje" : "Vendas do período"}</h2>
      {error ? <p role="alert">Não foi possível consultar as vendas das unidades selecionadas.</p> : pending ? <p role="status">Carregando vendas…</p> : <>
        <dl className="grid grid-cols-2 gap-2">
          <div><dt>Total vendido</dt><dd className="text-lg font-bold tabular-nums">{formatCheckoutMoney(cents)}</dd></div>
          <div><dt>Vendas confirmadas</dt><dd className="text-lg font-bold tabular-nums">{count}</dd></div>
        </dl>
        {ready.some(value => value.limited) && <p className="text-sm text-muted-foreground">Resultado parcial. Escolha um período menor para conferir o total.</p>}
        <details open>
          <summary className="min-h-11 py-2 font-semibold">Detalhamento por setor</summary>
          <ul className="divide-y">{rows.map(row => <li key={row.id} className="flex items-center justify-between gap-2 py-2">
            <span>{row.label}</span><strong className="tabular-nums">{formatCheckoutMoney(row.cents)}</strong>
          </li>)}</ul>
        </details>
      </>}
    </article>
  </section>;
}
