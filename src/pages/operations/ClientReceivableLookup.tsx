import { useMemo, useState } from "react";
import { useQueries } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ChevronRight, Search } from "lucide-react";
import type { Id } from "@/convex/_generated/dataModel";
import { formatClientCode } from "@/convex/clients/contracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useClientNameSearch } from "../clientes/useClientNameSearch";
import { NameSearchResults } from "../catalog/_components/NameSearchResults";
import { catalogContactFieldClassName } from "../catalog/_components/CatalogContactFields";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { formatCheckoutMoney as money } from "../catalog/_components/checkoutPayment";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { ClientReceivables } from "./ClientReceivables";
import {
  receivablesLookupBalanceRef,
  type ClientFinanceScope,
} from "./clientFinanceReferences";

type LookupBalance =
  FunctionReturnType<typeof receivablesLookupBalanceRef> | Error | undefined;

export function ClientReceivableLookup({
  scope,
  clientId,
  onlyWithBalance = false,
  onClose,
}: {
  scope: ClientFinanceScope;
  clientId?: Id<"clientRegistrations">;
  onlyWithBalance?: boolean;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Id<"clientRegistrations"> | null>(
    null,
  );
  const clients = useClientNameSearch(
    clientId
      ? null
      : { credential: scope.credential, unit: scope.unit, search },
    10,
  );
  const registered = clients.results.filter(
    (client) => client.kind !== "general",
  );
  const ids = registered.map((client) => client._id).join(" ");
  const { credential, unit, mode } = scope;
  // The balance subscriptions depend on the IDs, even when the search returns a fresh array.
  const requests = useMemo(
    () =>
      Object.fromEntries(
        (ids ? ids.split(" ") : []).map((clientId) => [
          clientId,
          {
            query: receivablesLookupBalanceRef,
            args: { credential, unit, mode, clientId },
          },
        ]),
      ),
    [credential, unit, mode, ids],
  );
  const balances: Record<string, LookupBalance> = useQueries(requests);
  const activeClient = clientId ?? selected;
  if (activeClient)
    return (
      <ClientReceivables
        scope={scope}
        clientId={activeClient}
        onClose={clientId ? onClose : () => setSelected(null)}
      />
    );

  const rows = registered.filter((client) => {
    const balance = balances[client._id];
    return (
      balance !== null &&
      (!onlyWithBalance ||
        balance === undefined ||
        balance instanceof Error ||
        balance.balanceCents > 0)
    );
  });
  const loading =
    clients.status === "LoadingFirstPage" ||
    registered.some((client) => balances[client._id] === undefined);
  return (
    <OperationalDialog
      open
      title="Contas a receber"
      navigation={{ backLabel: "Voltar" }}
      onClose={onClose}
    >
      <div className={`min-w-0 space-y-3 ${catalogReadingTextClassName}`}>
        <label className="block">
          Buscar cliente
          <span className="relative mt-1 block">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              className={`${catalogContactFieldClassName} pl-9`}
              type="search"
              placeholder="Código, nome ou telefone"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </span>
        </label>
        <NameSearchResults rows={rows} rank={clients.rank}>
          {(matches) => (
            <ul className="divide-y divide-border rounded-xl border border-border bg-card">
              {matches.map((client) => {
                const balance = balances[client._id];
                return (
                  <li key={client._id}>
                    <Button
                      type="button"
                      variant="ghost"
                      className="grid h-auto min-h-14 w-full grid-cols-[minmax(0,1fr)_fit-content(48%)_auto] gap-2 rounded-none px-3 py-2 text-left whitespace-normal"
                      disabled={!balance || balance instanceof Error}
                      onClick={() => setSelected(client._id)}
                    >
                      <span className="min-w-0 break-words">
                        <strong className="block">{client.name}</strong>
                        <span className="block text-sm text-muted-foreground">
                          Código {formatClientCode(client.code)}
                        </span>
                      </span>
                      <span className="min-w-0 text-right text-sm tabular-nums">
                        {balance instanceof Error ? (
                          "Saldo indisponível"
                        ) : balance === undefined ? (
                          "Carregando saldo…"
                        ) : balance?.balanceCents ? (
                          <>
                            <strong className="block break-words">
                              {money(balance.balanceCents)}
                            </strong>
                            {balance.overdueCents > 0 && (
                              <span className="block break-words text-red-800 dark:text-red-200">
                                {money(balance.overdueCents)} vencidos
                              </span>
                            )}
                          </>
                        ) : (
                          "Sem saldo"
                        )}
                      </span>
                      <ChevronRight
                        className="size-4 shrink-0"
                        aria-hidden="true"
                      />
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </NameSearchResults>
        {clients.status === "LoadingFirstPage" && (
          <p role="status">Carregando clientes…</p>
        )}
        {!loading && rows.length === 0 && (
          <p className="text-muted-foreground">
            {onlyWithBalance
              ? "Nenhum cliente com saldo a receber nesta busca."
              : "Nenhum cliente encontrado."}
          </p>
        )}
        {(clients.status === "CanLoadMore" ||
          clients.status === "LoadingMore") && (
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full"
            disabled={clients.status === "LoadingMore"}
            onClick={() => clients.loadMore(10)}
          >
            {clients.status === "LoadingMore"
              ? "Carregando…"
              : "Ver mais clientes"}
          </Button>
        )}
      </div>
    </OperationalDialog>
  );
}
