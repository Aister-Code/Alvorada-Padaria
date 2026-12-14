import { useEffect, useState, type FormEvent } from "react";
import { usePaginatedQuery, useQuery } from "convex/react";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import { api } from "@/convex/_generated/api";
import type * as ShiftModule from "@/convex/operations/cashShift";
import { storeDay } from "@/convex/operations/deliveryFilterContracts";
import { formatPaymentCents as money } from "@/convex/operations/financeContracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cashSalesReport } from "./cashSalesReport";

type Shifts = ApiFromModules<{ shift: typeof ShiftModule }>["shift"]["reportShifts"];
const shiftsRef = makeFunctionReference<"query", Shifts["_args"], Shifts["_returnType"]>("operations/cashShift:reportShifts");
type Scope = { credential: string; unit: string };
type Filters = { from: string; through: string; asOf: number };
const card = "grid gap-3 rounded-xl border bg-card p-3";
const control = "min-h-11 min-w-0 w-full rounded-xl border bg-background px-2";
const headers = { shift: "Vendas por turno", date: "Vendas por data", weekday: "Média de vendas por dia da semana" } as const;

export function CashSalesReport({ scope }: { scope: Scope }) {
  const today = storeDay(Date.now());
  const [mode, setMode] = useState<"day" | "range">("day");
  const [from, setFrom] = useState(today);
  const [through, setThrough] = useState(today);
  const [group, setGroup] = useState<keyof typeof headers>("weekday");
  const [active, setActive] = useState({ from: today, through: today, asOf: Date.now() });
  const [error, setError] = useState("");
  function apply(event: FormEvent) {
    event.preventDefault();
    const end = mode === "day" ? from : through;
    if (!from || !end || from > end || end > today) {
      setError("Confira as datas do relatório.");
      return;
    }
    setError("");
    setActive({ from, through: end, asOf: Date.now() });
  }
  return <section aria-label="Relatórios de vendas" className="mx-auto grid w-full max-w-2xl gap-3 p-3">
    <form className={card} onSubmit={apply}>
      <h2 className="text-base font-bold">Relatórios de vendas</h2>
      <div className="grid grid-cols-2 gap-2">
        <Button variant={mode === "day" ? "default" : "outline"} type="button" aria-pressed={mode === "day"}
          className="min-h-11 whitespace-normal" onClick={() => setMode("day")}>Um dia</Button>
        <Button variant={mode === "range" ? "default" : "outline"} type="button" aria-pressed={mode === "range"}
          className="min-h-11 whitespace-normal" onClick={() => setMode("range")}>Período personalizado</Button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="grid min-w-0 gap-1 text-sm">{mode === "day" ? "Data" : "De"}
          <Input type="date" className={control} value={from} max={today} required onChange={event => setFrom(event.target.value)} />
        </label>
        {mode === "range" && <label className="grid min-w-0 gap-1 text-sm">Até
          <Input type="date" className={control} value={through} min={from} max={today} required onChange={event => setThrough(event.target.value)} />
        </label>}
      </div>
      {mode === "range" && <label className="grid gap-1 text-sm">Comparar
        <select value={group} className={control} onChange={event => setGroup(event.target.value as keyof typeof headers)}>
          <option value="shift">Por turno</option><option value="date">Por data</option><option value="weekday">Por dia da semana · média</option>
        </select>
      </label>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="min-h-11">Atualizar relatório</Button>
    </form>
    <SalesResult key={active.from + ":" + active.through + ":" + active.asOf} scope={scope} filter={active}
      group={mode === "day" ? "shift" : group} today={today} />
  </section>;
}

function useSalesStream(args: Scope & Filters, stream: "entries" | "sales" | "adjustments" | "legacy") {
  const page = usePaginatedQuery(api.operations.accounting.reportPage, { ...args, stream }, { initialNumItems: 100 });
  const { status, loadMore } = page;
  useEffect(() => { if (status === "CanLoadMore") loadMore(100); }, [status, loadMore]);
  return page;
}

function SalesResult({ scope, filter, group, today }: { scope: Scope; filter: Filters; group: keyof typeof headers; today: string }) {
  const args = { ...scope, ...filter };
  const shifts = useQuery(shiftsRef, { ...scope, from: filter.from, through: filter.through });
  const entries = useSalesStream(args, "entries"), sales = useSalesStream(args, "sales");
  const adjustments = useSalesStream(args, "adjustments"), legacy = useSalesStream(args, "legacy");
  const streams = [entries, sales, adjustments, legacy];
  if (!shifts || streams.some(stream => stream.status !== "Exhausted"))
    return <p role="status" className="text-sm">Carregando relatório…</p>;
  const report = cashSalesReport(streams.flatMap(stream => stream.results), shifts, filter.from, filter.through, group);
  const max = Math.max(1, ...report.chart.map(row => Math.abs(row.cents)));
  return <>
    <article className={card} aria-label={headers[group]}>
      <h3 className="font-bold">{headers[group]}</h3>
      <p className="text-sm text-muted-foreground">
        {filter.from.split("-").reverse().join("/")} – {filter.through.split("-").reverse().join("/")}
        {" · "}{money(report.total)} em vendas{filter.through === today && " · Dia atual em andamento"}
      </p>
      {!report.chart.length && <p className="text-sm">Nenhuma venda no período selecionado.</p>}
      <ul className="grid gap-3">
        {report.chart.map(row => <li key={row.label} className="grid gap-1">
          <div className="flex flex-wrap justify-between gap-x-2 text-sm"><span>{row.label}</span><strong className="tabular-nums">{money(row.cents)}</strong></div>
          <span aria-hidden="true" className="block h-2 rounded-full bg-muted">
            <span className={"block h-2 rounded-full " + (row.cents < 0 ? "bg-destructive" : "bg-emerald-700 dark:bg-emerald-400")}
              style={{ width: 100 * Math.abs(row.cents) / max + "%" }} />
          </span>
        </li>)}
      </ul>
    </article>
    {report.cash.length > 0 && <article className={card}>
      <h3 className="font-bold">Movimento líquido da gaveta</h3>
      <dl className="grid gap-2">{report.cash.map(row => <div key={row.label} className="flex justify-between gap-2 text-sm">
        <dt>{row.label}</dt><dd className="tabular-nums">{money(row.cents)}</dd>
      </div>)}</dl>
    </article>}
  </>;
}
