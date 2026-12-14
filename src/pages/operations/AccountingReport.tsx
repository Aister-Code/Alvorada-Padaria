import { useEffect, useState } from "react";
import { usePaginatedQuery } from "convex/react";
import { BarChart3 } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { summarizeAccounting } from "@/convex/operations/accountingContracts";
import { storeDay } from "@/convex/operations/deliveryFilterContracts";
import { CATALOG_STORE_TIME_ZONE } from "@/convex/catalog/merchandisingUtils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  catalogReadingTextClassName as reading,
  catalogSectionTitleClassName as title,
} from "../catalog/_components/CatalogChoicePrimitives";
type Scope = { credential: string; unit: string };
const origins = {
  delivery: "Delivery",
  counter: "Balcão",
  table: "Mesas",
  unknown: "Origem não identificada",
};
const units = { matriz: "Matriz", "filial-1": "Filial" };
const panel =
  "space-y-3 rounded-[14px] border border-[#e6dfd5] bg-white p-3 dark:border-border/50 dark:bg-card";
const field = `mt-2 min-h-11 w-full rounded-[10px] border border-[#ded9cf] bg-background px-3 py-2 ${reading}`;
const money = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export function AccountingReport({
  scope,
  allowedUnits,
}: {
  scope: Scope;
  allowedUnits: string[];
}) {
  const available = Object.entries(units).filter(
    ([unit]) => allowedUnits.includes(unit) || allowedUnits.includes("*"),
  );
  const [unit, setUnit] = useState(scope.unit),
    [from, setFrom] = useState(storeDay(Date.now())),
    [through, setThrough] = useState(storeDay(Date.now()));
  const [filter, setFilter] = useState({
      ...scope,
      from,
      through,
      asOf: Date.now(),
    }),
    [error, setError] = useState("");
  return (
    <section className="space-y-3 p-3" aria-label="Relatórios">
      <h2 className={`flex items-center gap-2 ${title}`}>
        <BarChart3 className="h-5 w-5 text-[#596442] dark:text-[#d6dfbd]" />
        Relatórios
      </h2>
      <form
        className={panel}
        onSubmit={(e) => {
          e.preventDefault();
          if (!from || !through || from > through) {
            setError("Confira o período.");
            return;
          }
          setError("");
          setFilter({
            credential: scope.credential,
            unit,
            from,
            through,
            asOf: Date.now(),
          });
        }}
      >
        <label className={`block ${reading}`}>
          Unidade
          <select
            className={field}
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
          >
            {available.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className={`block min-w-0 ${reading}`}>
            De
            <Input
              type="date"
              className={field}
              required
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label className={`block min-w-0 ${reading}`}>
            Até
            <Input
              type="date"
              className={field}
              required
              value={through}
              onChange={(e) => setThrough(e.target.value)}
            />
          </label>
        </div>
        {error && (
          <p role="alert" className={reading}>
            {error}
          </p>
        )}
        <Button className="min-h-11" type="submit">
          Atualizar relatório
        </Button>
      </form>
      <ReportData
        key={`${filter.unit}:${filter.from}:${filter.through}:${filter.asOf}`}
        args={filter}
      />
      <article className={panel}>
        <h3 className={title}>Conciliação preparada</h3>
        <p className={reading}>Taxas e crédito bancário: não conciliados.</p>
      </article>
    </section>
  );
}
type Args = Scope & { from: string; through: string; asOf: number };
function useReportStream(
  args: Args,
  stream: "entries" | "sales" | "adjustments" | "legacy",
) {
  const page = usePaginatedQuery(
    api.operations.accounting.reportPage,
    { ...args, stream },
    { initialNumItems: 100 },
  );
  const { status, loadMore } = page;
  useEffect(() => {
    if (status === "CanLoadMore") loadMore(100);
  }, [status, loadMore]);
  return page;
}
function ReportData({ args }: { args: Args }) {
  const entries = useReportStream(args, "entries"),
    sales = useReportStream(args, "sales"),
    adjustments = useReportStream(args, "adjustments"),
    legacy = useReportStream(args, "legacy");
  const [origin, setOrigin] = useState("all"),
    [category, setCategory] = useState("all");
  const complete = [entries, sales, adjustments, legacy].every(
    (p) => p.status === "Exhausted",
  );
  if (!complete)
    return (
      <p role="status" className={reading}>
        Calculando relatório...
      </p>
    );
  const rows = [
    ...entries.results,
    ...sales.results,
    ...adjustments.results,
    ...legacy.results,
  ];
  const categories = new Map(
    rows.flatMap((row) =>
      row.lines.map((line) => [line.key, line.category] as const),
    ),
  );
  const summary = summarizeAccounting(rows, origin, category);
  const pending = rows.some(
    (row) => !row.classified || row.lines.some((line) => !line.account) ||
      row.destinations?.some(destination => !destination.account),
  );
  const visible = rows.filter(
    (row) =>
      (origin === "all" || row.origin === origin) &&
      (category === "all" || row.lines.some((line) => line.key === category)),
  );
  return (
    <div className="space-y-3">
      <article className={panel}>
        <p className={reading}>
          {units[args.unit as keyof typeof units]} ·{" "}
          {args.from.split("-").reverse().join("/")} a{" "}
          {args.through.split("-").reverse().join("/")}
        </p>
        <label className={`block ${reading}`}>
          Origem
          <select
            className={field}
            value={origin}
            onChange={(e) => setOrigin(e.target.value)}
          >
            <option value="all">Todas</option>
            {Object.entries(origins).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className={`block ${reading}`}>
          Categoria
          <select
            className={field}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="all">Todas</option>
            {[...categories].map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <p className={title}>Vendas e ajustes · {money(summary.total)}</p>
        {pending && (
          <p className={reading}>Há lançamentos com classificação pendente.</p>
        )}
        {!rows.length && (
          <p className={reading}>Nenhum lançamento no período.</p>
        )}
        {summary.categories.map((group, index) => (
          <div className={`flex justify-between gap-3 ${reading}`} key={index}>
            <span className="min-w-0 break-words">{group.name}</span>
            <span className="shrink-0 font-semibold tabular-nums">
              {money(group.cents)}
            </span>
          </div>
        ))}
      </article>
      <h3 className={title}>Lançamentos</h3>
      {visible.map((row) => (
        <article key={row.key} className={panel}>
          <p className={title}>
            {row.kind === "sale" || row.kind === "legacy"
              ? "Venda"
              : row.kind === "adjustment"
                ? "Ajuste"
                : "Reclassificação"}{" "}
            · {origins[row.origin]}
          </p>
          <p className={reading}>
            {new Date(row.at).toLocaleString("pt-BR", {
              timeZone: CATALOG_STORE_TIME_ZONE,
            })}{" "}
            · {money(row.cents)}
          </p>
          {row.lines.map((line, index) => (
            <p className={`break-words ${reading}`} key={index}>
              {line.category} · {money(line.cents)}
              <br />
              {line.account
                ? `${line.account.code} · ${line.account.name} · v${line.account.version}`
                : "Conta pendente"}
            </p>
          ))}
          {Boolean(row.destinations?.length) && (
            <div className={`space-y-2 border-t pt-2 ${reading}`}>
              <p>Contas de recebimento registradas</p>
              {row.destinations?.map(destination => (
                <p key={destination.sourceKey}>
                  {destination.direction === "out" ? "Devolução" : "Recebimento"} · {({ cash: "Dinheiro", pix: "Pix", credit: "Crédito", debit: "Débito" } as Record<string, string>)[destination.method] ?? destination.method} · {money(destination.amountCents)}
                  <br />
                  {destination.account ? `${destination.account.code} · ${destination.account.name} · v${destination.account.version}` : "Conta de movimentação pendente"}
                </p>
              ))}
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
