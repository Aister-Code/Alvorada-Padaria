import { EditIconButton } from "@/components/ui/EditIconButton";
import { isManagerRole } from "@/convex/auth/rolePermissions";
import { CatalogReadingSurface } from "@/pages/catalog/page";
import { OperationalPageHeader } from "@/pages/dashboard/_components/OperationalPageHeader";
import { useState } from "react";
import { useQuery } from "convex/react";
import { useClientNameSearch } from "./useClientNameSearch";
import { NameSearchResults } from "../catalog/_components/NameSearchResults";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { OperatorSession } from "@/App";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatClientCode } from "@/convex/clients/contracts";
import { ChevronRight, Wallet } from "lucide-react";
import CustomerEditor from "./CustomerEditor";
import ClientIssues from "./ClientIssues";
import { ClientReceivableLookup } from "../operations/ClientReceivableLookup";
import { clientReceivableScope } from "../operations/clientFinanceReferences";

export default function ClientesPage({
  operator,
  onBack,
}: {
  operator: OperatorSession;
  onBack: () => void;
}) {
  const { credential } = useOperatorAccess();
  const unit = operator.units?.find((value) => value !== "*") ?? "matriz";
  const receivableScope = clientReceivableScope(credential, operator, unit);
  const [search, setSearch] = useState("");
  const [receivables, setReceivables] = useState<{
    clientId?: Id<"clientRegistrations">;
  } | null>(null);
  const [editing, setEditing] = useState<
    Id<"clientRegistrations"> | "new" | null
  >(null);
  const registry = useQuery(
    api.clients.manage.registryState,
    credential ? { credential, unit } : "skip",
  );
  const clients = useClientNameSearch(
    credential ? { credential, unit, search } : null,
    20,
  );
  const general = registry?.general;
  const rows =
    general &&
    (!search.trim() ||
      general.name.toLowerCase().includes(search.trim().toLowerCase()))
      ? [
          general,
          ...clients.results.filter((client) => client._id !== general._id),
        ]
      : clients.results;
  return (
    <CatalogReadingSurface>
      <div className="min-h-screen bg-background flex flex-col">
        <OperationalPageHeader
          home
          title="Clientes"
          unit={unit}
          onBack={onBack}
          backLabel="Voltar"
        />
        <main className="max-w-2xl w-full mx-auto px-4 md:px-6 py-6 space-y-5">
          {receivableScope && (
            <Button
              type="button"
              variant="outline"
              className="h-auto min-h-14 w-full justify-start gap-3 rounded-xl border-emerald-200 bg-emerald-50 px-3 py-2 text-left whitespace-normal text-emerald-950 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/45 dark:text-emerald-100 dark:hover:bg-emerald-950"
              onClick={() => setReceivables({})}
            >
              <Wallet className="size-5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <strong className="block">Contas a receber</strong>
                <span className="block text-sm font-normal">
                  Buscar pelo cliente
                </span>
              </span>
              <ChevronRight className="size-5 shrink-0" aria-hidden="true" />
            </Button>
          )}
          <div className="flex gap-3">
            <Input
              aria-label="Buscar clientes"
              placeholder="Código, nome ou telefone"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <Button onClick={() => setEditing("new")}>Novo cliente</Button>
          </div>
          <NameSearchResults rows={rows} rank={clients.rank}>
            {(matches) => (
              <div className="space-y-2">
                {matches.map((client) => (
                  <article
                    key={client._id}
                    className="space-y-2 rounded-xl border border-border bg-card px-4 py-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium">
                          {formatClientCode(client.code)} · {client.name}
                        </p>
                        {client.phone && (
                          <p className="text-sm text-muted-foreground">
                            {client.phone}
                          </p>
                        )}
                        {client.kind !== "general" && (
                          <p className="text-sm text-muted-foreground">
                            {client.complete
                              ? "Cadastro completo"
                              : "Cadastro incompleto"}
                            {client.ruralCustomer && " · Zona rural"}
                          </p>
                        )}
                      </div>
                      {(client.kind !== "general" ||
                        isManagerRole(operator.role)) &&
                        (client.kind === "general" ? (
                          <Button
                            variant="ghost"
                            onClick={() => setEditing(client._id)}
                          >
                            Histórico
                          </Button>
                        ) : (
                          <EditIconButton
                            label={`Editar cliente ${client.name}`}
                            onClick={() => setEditing(client._id)}
                          />
                        ))}
                    </div>
                    {receivableScope && client.kind !== "general" && (
                      <Button
                        type="button"
                        variant="outline"
                        className="min-h-11"
                        onClick={() => setReceivables({ clientId: client._id })}
                      >
                        Contas do cliente
                      </Button>
                    )}
                  </article>
                ))}
              </div>
            )}
          </NameSearchResults>
          {clients.status === "CanLoadMore" && (
            <Button variant="outline" onClick={() => clients.loadMore(20)}>
              Ver mais clientes
            </Button>
          )}
          {isManagerRole(operator.role) && (
            <ClientIssues unit={unit} onEdit={setEditing} />
          )}
        </main>
        {receivables && receivableScope && (
          <ClientReceivableLookup
            scope={receivableScope}
            clientId={receivables.clientId}
            onClose={() => setReceivables(null)}
          />
        )}
        {editing && (
          <CustomerEditor
            key={editing}
            unit={unit}
            clientId={editing === "new" ? undefined : editing}
            onClose={() => setEditing(null)}
            onSaved={() => undefined}
          />
        )}
      </div>
    </CatalogReadingSurface>
  );
}
