import { hasOperationalRole, isManagerRole } from "@/convex/auth/rolePermissions";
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
import { formatExistingBrazilianPhone } from "@/lib/brazilianPhone";
import { operationalUnitLabel } from "@/pages/dashboard/_lib/unitLabel";
import { Pencil, ReceiptText, Wallet } from "lucide-react";
import CustomerEditor from "./CustomerEditor";
import ClientOrderHistory from "./ClientOrderHistory";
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
  const recordedUnits = operator.units?.filter(value => value !== "*") ?? [];
  const units = operator.units?.includes("*")
    ? [...new Set(["matriz", "filial-1", ...recordedUnits])]
    : [...new Set(recordedUnits)];
  const [selectedUnit, setSelectedUnit] = useState(units[0] ?? "matriz");
  const unit = units.includes(selectedUnit) ? selectedUnit : units[0] ?? "matriz";
  const multipleUnits = units.length > 1;
  const receivableScope = clientReceivableScope(credential, operator, unit);
  const canViewOrders = Boolean(credential && hasOperationalRole(operator, ["gerente", "atendente", "caixa"], unit));
  const [search, setSearch] = useState("");
  const [receivables, setReceivables] = useState<{
    clientId?: Id<"clientRegistrations">;
  } | null>(null);
  const [editing, setEditing] = useState<
    Id<"clientRegistrations"> | "new" | null
  >(null);
  const [historyClient, setHistoryClient] = useState<{ id: Id<"clientRegistrations">; name: string } | null>(null);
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
          guideId="customers"
          unit={unit}
          onBack={onBack}
          backLabel="Voltar"
        />
        <main className="max-w-2xl w-full mx-auto px-3 md:px-6 py-4 space-y-3">
          <div className="flex items-end gap-2">
            <Input
              type="search"
              className="min-h-11 min-w-0 flex-1"
              aria-label="Buscar clientes"
              placeholder="Código, nome ou telefone"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {multipleUnits ? (
              <label className="grid w-[7.5rem] shrink-0 gap-1 text-xs font-semibold">Unidade
                <select className="min-h-11 w-full rounded-lg border border-input bg-background px-2 text-sm"
                  value={unit} onChange={event => {
                    setSelectedUnit(event.target.value);
                    setEditing(null);
                    setReceivables(null);
                    setHistoryClient(null);
                  }}>
                  {units.map(value => <option key={value} value={value}>{operationalUnitLabel(value)}</option>)}
                </select>
              </label>
            ) : <Button type="button" className="min-h-11" onClick={() => setEditing("new")}>Novo cliente</Button>}
          </div>
          {(multipleUnits || receivableScope) && <div className="flex flex-wrap justify-end gap-2">
            {receivableScope && <Button type="button" variant="outline" className="min-h-11" onClick={() => setReceivables({})}>
              <Wallet aria-hidden="true" /> Contas a receber
            </Button>}
            {multipleUnits && <Button type="button" className="min-h-11" onClick={() => setEditing("new")}>Novo cliente</Button>}
          </div>}
          <NameSearchResults rows={rows} rank={clients.rank}>
            {(matches) => (
              <div className="space-y-2">
                {matches.map((client) => (
                  <article
                    key={client._id}
                      className="space-y-2 rounded-xl border border-border bg-card px-3 py-2"
                  >
                    <h2 className="break-words text-sm font-bold">{formatClientCode(client.code)} · {client.name}</h2>
                    {client.phone && <p className="text-sm text-muted-foreground">{formatExistingBrazilianPhone(client.phone)}</p>}
                    {client.kind !== "general" && <p className="text-xs text-muted-foreground">
                      {client.complete ? "Cadastro completo" : "Cadastro incompleto"}{client.ruralCustomer && " · Zona rural"}
                    </p>}
                    <div className="flex flex-wrap gap-1">
                      {client.kind !== "general" && <Button type="button" variant="outline" className="min-h-11 px-2 text-xs"
                        aria-label={`Editar cliente ${client.name}`} onClick={() => setEditing(client._id)}>
                        <Pencil aria-hidden="true" /> Editar
                      </Button>}
                      {canViewOrders && (client.kind !== "general" || isManagerRole(operator.role)) &&
                        <Button type="button" variant="outline" className="min-h-11 px-2 text-xs"
                          aria-label={`Pedidos de ${client.name}`}
                          onClick={() => setHistoryClient({ id: client._id, name: client.name })}>
                          <ReceiptText aria-hidden="true" /> Pedidos
                        </Button>}
                      {receivableScope && client.kind !== "general" && <Button type="button" variant="outline" className="min-h-11 px-2 text-xs"
                        aria-label={`Contas do cliente ${client.name}`} onClick={() => setReceivables({ clientId: client._id })}>
                        <Wallet aria-hidden="true" /> Contas
                      </Button>}
                      {client.kind === "general" && isManagerRole(operator.role) &&
                        <Button type="button" variant="ghost" className="min-h-11 px-2 text-xs" onClick={() => setEditing(client._id)}>
                          Histórico
                        </Button>}
                    </div>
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
        {historyClient && credential && canViewOrders && <ClientOrderHistory key={unit + ":" + historyClient.id}
          credential={credential} unit={unit} clientId={historyClient.id} name={historyClient.name}
          onClose={() => setHistoryClient(null)} />}
      </div>
    </CatalogReadingSurface>
  );
}
