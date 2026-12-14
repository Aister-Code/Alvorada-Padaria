import { useState } from "react";
import { usePaginatedQuery } from "convex/react";
import { Search } from "lucide-react";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PaymentMethodSelect } from "../catalog/_components/PaymentMethodSelect";
import { catalogContactFieldClassName as field } from "../catalog/_components/CatalogContactFields";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { formatCheckoutMoney as money } from "../catalog/_components/checkoutPayment";
import {
  periodBounds,
  type ReceivablePeriod,
} from "@/convex/clients/receivableReportModel";
import {
  receivablesGeneralRef,
  receivableDate,
  type ClientFinanceScope,
} from "./clientFinanceReferences";
import { ClientReceivables } from "./ClientReceivables";
import { ClientReceivableDetails } from "./ClientReceivableDetails";
import { ClientReceivableLookup } from "./ClientReceivableLookup";

export function ReceivableClientsPanel({
  scope,
}: {
  scope: ClientFinanceScope;
}) {
  const [period, setPeriod] = useState<ReceivablePeriod>({ basis: "due" });
  const [draft, setDraft] = useState<ReceivablePeriod>({ basis: "due" });
  const [error, setError] = useState("");
  const [lookup, setLookup] = useState(false);
  const [client, setClient] = useState<Id<"clientRegistrations"> | null>(null);
  const [detail, setDetail] = useState<{
    clientId: Id<"clientRegistrations">;
    key: string;
  } | null>(null);
  const { results, status, loadMore } = usePaginatedQuery(
    receivablesGeneralRef,
    { ...scope, ...period },
    { initialNumItems: 15 },
  );
  const apply = () => {
    try {
      periodBounds(draft);
      setError("");
      setPeriod({
        basis: draft.basis,
        ...(draft.from ? { from: draft.from } : {}),
        ...(draft.through ? { through: draft.through } : {}),
      });
    } catch {
      setError("Confira as datas inicial e final do período.");
    }
  };
  return (
    <section
      className={`space-y-4 p-3 ${catalogReadingTextClassName}`}
      aria-label="Contas a receber por cliente"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">Contas a receber</h1>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 gap-2"
          onClick={() => setLookup(true)}
        >
          <Search className="size-4" aria-hidden="true" />
          Buscar cliente
        </Button>
      </div>
      <div className="space-y-3 rounded-xl border border-border p-3">
        <label className="block">
          Período por
          <PaymentMethodSelect
            value={draft.basis}
            onChange={(e) =>
              setDraft({
                ...draft,
                basis: e.target.value as ReceivablePeriod["basis"],
              })
            }
          >
            <option value="due">Vencimento</option>
            <option value="purchase">Data da compra</option>
          </PaymentMethodSelect>
        </label>
        <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2">
          <label>
            De
            <Input
              type="date"
              className={`${field} min-w-0 max-w-full`}
              value={draft.from ?? ""}
              onChange={(e) => setDraft({ ...draft, from: e.target.value })}
            />
          </label>
          <label>
            Até
            <Input
              type="date"
              className={`${field} min-w-0 max-w-full`}
              value={draft.through ?? ""}
              onChange={(e) => setDraft({ ...draft, through: e.target.value })}
            />
          </label>
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="outline"
            className="h-auto min-h-11 whitespace-normal py-3 leading-snug"
            onClick={() => {
              setDraft({ basis: "due" });
              setPeriod({ basis: "due" });
              setError("");
            }}
          >
            Todos os períodos
          </Button>
          <Button
            className="h-auto min-h-11 whitespace-normal py-3 leading-snug"
            onClick={apply}
          >
            Aplicar período
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          {period.from || period.through
            ? `Por ${period.basis === "due" ? "vencimento" : "compra"}: ${period.from?.split("-").reverse().join("/") ?? "início"} a ${period.through?.split("-").reverse().join("/") ?? "sem limite final"}`
            : "Todos os períodos · Inclui contas sem vencimento iniciado"}
        </p>
      </div>
      {results.map((group) => (
        <article
          key={group.clientId}
          className="rounded-2xl border border-border p-4 space-y-3"
        >
          <header className="space-y-1">
            <h2 className="font-bold">{group.name}</h2>
            <p className="text-sm text-muted-foreground">
              Cliente {group.code}
            </p>
          </header>
          <div className="divide-y divide-border">
            {group.accounts.map((a) => (
              <button
                type="button"
                key={a.key}
                onClick={() =>
                  setDetail({ clientId: group.clientId, key: a.key })
                }
                className="block w-full py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <p className="font-bold">
                  Pedido {a.number}
                  {a.installment ? ` · Parcela ${a.installment}` : ""}
                </p>
                <p>Compra: {receivableDate(a.purchasedAt)}</p>
                <p>
                  {a.dueAt === null
                    ? "Vencimento não iniciado"
                    : `Vencimento: ${receivableDate(a.dueAt)}`}
                </p>
                <p className="flex justify-between gap-3">
                  <span>{a.installment ? "Parcela" : "Valor"}</span>
                  <span>{money(a.amountCents)}</span>
                </p>
                {a.appliedCents > 0 && (
                  <p className="flex justify-between gap-3 text-emerald-800 dark:text-emerald-200">
                    <span>Parcial</span>
                    <span>{money(a.appliedCents)}</span>
                  </p>
                )}
                <p className="flex justify-between gap-3 font-bold">
                  <span>A receber</span>
                  <span>{money(a.balanceCents)}</span>
                </p>
              </button>
            ))}
          </div>
          <div className="border-t border-border pt-3 space-y-2">
            <p className="flex justify-between gap-3 font-bold">
              <span>Saldo do cliente no período</span>
              <span>{money(group.balanceCents)}</span>
            </p>
            {group.overdueCents > 0 && (
              <p className="flex justify-between gap-3 text-red-800 dark:text-red-200">
                <span>Vencido</span>
                <strong>{money(group.overdueCents)}</strong>
              </p>
            )}
          </div>
          <Button
            className="h-auto min-h-11 w-full whitespace-normal py-3 leading-snug"
            variant="outline"
            onClick={() => setClient(group.clientId)}
          >
            Consultar contas, receber ou imprimir
          </Button>
        </article>
      ))}
      {status === "LoadingFirstPage" && (
        <p role="status">Carregando clientes e contas…</p>
      )}
      {!results.length && status === "Exhausted" && (
        <p>Nenhuma conta a receber neste período.</p>
      )}
      {status !== "Exhausted" && status !== "LoadingFirstPage" && (
        <Button
          className="min-h-11 w-full"
          variant="outline"
          disabled={status === "LoadingMore"}
          onClick={() => loadMore(15)}
        >
          {status === "LoadingMore" ? "Carregando…" : "Carregar mais clientes"}
        </Button>
      )}
      {lookup && (
        <ClientReceivableLookup
          scope={scope}
          onlyWithBalance
          onClose={() => setLookup(false)}
        />
      )}
      {client && (
        <ClientReceivables
          scope={scope}
          clientId={client}
          onClose={() => setClient(null)}
        />
      )}
      {detail && (
        <ClientReceivableDetails
          scope={scope}
          clientId={detail.clientId}
          accountKey={detail.key}
          onClose={() => setDetail(null)}
        />
      )}
    </section>
  );
}
