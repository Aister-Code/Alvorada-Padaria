import { Banknote, CreditCard } from "lucide-react";
import { usePaginatedQuery, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { FunctionReturnType } from "convex/server";
import { Button } from "@/components/ui/button";
import { CashChangeHandoff } from "../../operations/CashChangeHandoff";
import { DepartureTerminalControl } from "../../operations/TerminalPanel";
import {
  catalogReadingTextClassName,
  catalogSectionTitleClassName,
} from "../../catalog/_components/CatalogChoicePrimitives";
import { formatCheckoutMoney } from "../../catalog/_components/checkoutPayment";

type Row = FunctionReturnType<
  typeof api.operations.dispatch.cashDepartureQueue
>["page"][number];
const methods = {
  cash: "Dinheiro",
  credit: "Crédito",
  debit: "Débito",
  pix: "Pix",
};

export function CashExpedition({
  scope,
}: {
  scope: { credential: string; unit: string };
}) {
  const { results, status, loadMore } = usePaginatedQuery(
    api.operations.dispatch.cashDepartureQueue,
    scope,
    { initialNumItems: 12 },
  );
  const terminals = useQuery(
    api.operations.terminals.list,
    results.some((order) => order.terminalRequired) ? scope : "skip",
  );
  const couriers = new Map<Row["courierId"], Row[]>();
  for (const order of results) {
    const group = couriers.get(order.courierId);
    if (group) group.push(order);
    else couriers.set(order.courierId, [order]);
  }
  return (
    <section
      className={`mx-auto w-full max-w-2xl space-y-3 p-3 ${catalogReadingTextClassName}`}
      aria-label="Antes da saída"
    >
      {status === "LoadingFirstPage" && (
        <p role="status">Carregando saídas...</p>
      )}
      {status === "Exhausted" && !results.length && (
        <p>Nenhuma saída com maquineta ou troco nesta etapa.</p>
      )}
      {[...couriers].map(([courierId, orders]) => {
        const needsTerminal = orders.some((order) => order.terminalRequired);
        const terminalPending = orders.some((order) => order.terminalPending);
        const pending =
          Number(terminalPending) +
          orders.filter((order) => order.cashPending).length;
        return (
          <article
            key={courierId}
            className="space-y-3 rounded-[14px] border border-border bg-card p-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-muted-foreground">Entregador</p>
                <h2 className={catalogSectionTitleClassName}>
                  {orders[0].courierName}
                </h2>
              </div>
              {(!needsTerminal || terminals) && (
                <span
                  className={`rounded-md px-2 py-1 text-sm font-semibold ${pending ? "bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200" : "bg-muted text-emerald-800 dark:text-emerald-200"}`}
                >
                  {pending === 0
                    ? "Saída conferida"
                    : pending === 1
                      ? "1 pendência de saída"
                      : `${pending} pendências de saída`}
                </span>
              )}
            </div>
            {needsTerminal && (
              <div className="space-y-2 border-t border-border pt-3">
                <h3 className="flex items-center gap-2 font-bold">
                  <CreditCard className="size-5" aria-hidden="true" /> Maquineta
                </h3>
                <DepartureTerminalControl
                  scope={scope}
                  courierId={courierId}
                  data={terminals}
                />
                {orders.some((order) => order.pixOnTerminal && order.terminalPending) && (
                  <p className="text-muted-foreground">Vincule uma maquineta integrada ao Pix para esta saída.</p>
                )}
              </div>
            )}
            {orders.map((order) => (
              <div
                key={JSON.stringify(order.order)}
                className="space-y-2 border-t border-border pt-3"
              >
                <div className="space-y-1 rounded-lg bg-muted px-3 py-2">
                  <h3 className="font-bold">
                    {order.number}
                    {order.customer ? ` · ${order.customer}` : ""}
                  </h3>
                  {order.paymentParts.length > 0 && (
                    <p className="text-muted-foreground">
                      {order.paymentParts
                        .map(
                          ({ method, amountCents }) =>
                            `${methods[method]} ${formatCheckoutMoney(amountCents)}`,
                        )
                        .join(" · ")}
                    </p>
                  )}
                </div>
                {order.cashRequired && (
                  <div className="space-y-1">
                    <p className="flex items-center gap-2 font-bold">
                      <Banknote className="size-5" aria-hidden="true" />{" "}
                      {order.customer
                        ? `Troco para ${order.customer}`
                        : "Troco"}
                    </p>
                    <CashChangeHandoff
                      {...scope}
                      order={order.order}
                      expedition
                    />
                  </div>
                )}
              </div>
            ))}
          </article>
        );
      })}
      {(status === "CanLoadMore" || status === "LoadingMore") && (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full"
          onClick={() => loadMore(12)}
          disabled={status === "LoadingMore"}
        >
          {status === "LoadingMore" ? "Carregando..." : "Carregar mais"}
        </Button>
      )}
    </section>
  );
}
