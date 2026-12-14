import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CashShiftRow } from "@/convex/operations/cashShiftContracts";
import { formatPaymentCents as money } from "@/convex/operations/financeContracts";
import { catalogSectionTitleClassName } from "../../catalog/_components/CatalogChoicePrimitives";

const methods = {
  pix: { label: "Pix", tone: "text-teal-800 dark:text-teal-300" },
  credit: { label: "Cartão de crédito", tone: "text-indigo-800 dark:text-indigo-300" },
  debit: { label: "Cartão de débito", tone: "text-sky-800 dark:text-sky-300" },
};
type Receipt = CashShiftRow & { method: keyof typeof methods };
type Group = { key: string; label: string; rows: Receipt[] };
const options = [["method", "Forma de pagamento"], ["account", "Por conta de recebimento"]] as const;

const total = (rows: Receipt[]) => rows.reduce((sum, row) => sum + row.cents, 0);
const byMethod = (row: Receipt) => ({ key: row.method, label: methods[row.method].label });
function byAccount(row: Receipt) {
  if (row.account) return { key: row.account.id, label: `${row.account.code} · ${row.account.name}` };
  const label = row.destination ?? (row.terminal ? `Conta a conferir · ${row.terminal}` : "Conta a conferir");
  return { key: `unlinked:${label}`, label };
}

function groupRows(rows: Receipt[], identify: (row: Receipt) => Omit<Group, "rows">) {
  const groups = new Map<string, Group>();
  for (const row of rows) {
    const { key, label } = identify(row);
    const group = groups.get(key);
    if (group) {
      group.label = label;
      group.rows.push(row);
    } else {
      groups.set(key, { key, label, rows: [row] });
    }
  }
  return groups;
}

function ReceiptBreakdown({ group }: { group: Group }) {
  let awaiting = 0;
  const settled = new Map<string, number>();
  for (const row of group.rows) {
    if (row.payout) {
      settled.set(row.payout.destination, (settled.get(row.payout.destination) ?? 0) + row.payout.cents);
    } else if (row.method !== "pix" && row.cents > 0) {
      awaiting += row.cents;
    }
  }
  return <li className="space-y-0.5 py-2 text-xs">
    <div className="flex flex-wrap justify-between gap-x-3">
      <span className="min-w-0 break-words font-semibold">{group.label}</span>
      <strong className="ms-auto whitespace-nowrap tabular-nums">{money(total(group.rows))}</strong>
    </div>
    {awaiting > 0 && <p className="text-amber-800 dark:text-amber-300">Repasse a confirmar · {money(awaiting)}</p>}
    {Array.from(settled, ([account, cents]) => <p key={account} className="text-emerald-800 dark:text-emerald-300">
      Líquido confirmado em {account} · {money(cents)}
    </p>)}
  </li>;
}

export function CashDigitalReceipts({ rows, periodLabel, collapsible = false }: {
  rows: CashShiftRow[]; periodLabel: string; collapsible?: boolean;
}) {
  const [grouping, setGrouping] = useState<(typeof options)[number][0]>(collapsible ? "account" : "method");
  const receipts = rows.filter((row): row is Receipt => row.method === "pix" || row.method === "credit" || row.method === "debit");
  const byPaymentMethod = grouping === "method";
  const grouped = groupRows(receipts, byPaymentMethod ? byMethod : byAccount);
  const groups = byPaymentMethod
    ? Object.entries(methods).map(([key, { label }]) => grouped.get(key) ?? { key, label, rows: [] })
    : [...grouped.values()].sort((a, b) => a.label.localeCompare(b.label, "pt-BR", { numeric: true }));

  const selectors = <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Agrupar recebimentos">
    {options.map(([key, label]) => <Button key={key} type="button" variant="outline" aria-pressed={grouping === key}
      className="min-h-11 min-w-0 whitespace-normal px-1.5 text-xs aria-pressed:border-primary/50 aria-pressed:bg-primary/10"
      onClick={() => setGrouping(key)}>{label}</Button>)}
  </div>;
  const formattedTotal = money(total(receipts));
  const breakdowns = <>
      {selectors}
      {groups.length === 0 && <p className="text-xs text-muted-foreground">Nenhum recebimento digital neste período.</p>}
      <div key={grouping} className={collapsible ? "grid min-w-0 divide-y" : "grid min-w-0 gap-1.5"}>
        {groups.map(group => {
          const tone = byPaymentMethod ? collapsible && group.key === "credit" ? "text-violet-800 dark:text-violet-300" :
            methods[group.key as keyof typeof methods].tone : "";
          const breakdown = groupRows(group.rows, byPaymentMethod ? byAccount : byMethod);
          return <details key={group.key} name="cash-digital-receipt" className={"group/receipt min-w-0 " + (collapsible ? "" : "rounded-lg border bg-background")}>
            <summary className={"flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden " +
              (collapsible ? "px-1 py-1" : "rounded-lg px-2.5 py-1.5")}>
              <span className="min-w-0 flex-1 break-words">
                <strong className={tone}>{group.label}</strong>
                <span className={collapsible ? "sr-only" : "block text-xs text-muted-foreground"}>{group.rows.length} {group.rows.length === 1 ? "registro" : "registros"}</span>
              </span>
              <strong className="shrink-0 whitespace-nowrap tabular-nums">{money(total(group.rows))}</strong>
              <ChevronDown className="size-4 shrink-0 group-open/receipt:rotate-180" aria-hidden="true" />
            </summary>
            <ul className="divide-y border-t px-2.5">
              {breakdown.size === 0
                ? <li className="py-2 text-xs text-muted-foreground">Nenhum registro no período.</li>
                : Array.from(breakdown.values(), detail => <ReceiptBreakdown key={detail.key} group={detail} />)}
            </ul>
          </details>;
        })}
      </div>
  </>;
  return <section className="grid min-w-0 gap-1.5" aria-label="Recebimentos digitais">
    {collapsible ? <details className="group/digital rounded-xl border bg-card">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-2.5 py-1.5 focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        <span className={"min-w-0 flex-1 " + catalogSectionTitleClassName}>Recebimentos digitais</span>
        <strong className="shrink-0 whitespace-nowrap text-sm tabular-nums" aria-live="polite">
          <span className="sr-only">Total digital </span>{formattedTotal}
        </strong>
        <ChevronDown className="size-4 shrink-0 group-open/digital:rotate-180" aria-hidden="true" />
      </summary>
      <div className="grid min-w-0 gap-1 px-2 pb-2">
        <p className="sr-only">{periodLabel}</p>
        {breakdowns}
      </div>
    </details> : <div className="grid min-w-0 gap-2.5 rounded-xl border bg-card p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className={catalogSectionTitleClassName}>Recebimentos digitais</h2>
        <p className="text-xs text-muted-foreground">{periodLabel}</p>
      </div>
      {breakdowns}
      <dl className="border-t pt-2 text-sm font-bold" aria-live="polite">
        <div className="flex justify-between gap-x-3"><dt>Total digital</dt>
          <dd className="ms-auto whitespace-nowrap tabular-nums">{formattedTotal}</dd>
        </div>
      </dl>
    </div>}
  </section>;
}
