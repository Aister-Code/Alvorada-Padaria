import { EditIconButton } from "@/components/ui/EditIconButton";
import { useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import { useQuery } from "convex/react";
import { useClientNameSearch } from "./useClientNameSearch";
import { NameSearchResults } from "../catalog/_components/NameSearchResults";
import { api } from "@/convex/_generated/api";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  CatalogChoiceMarker,
  catalogSectionTitleClassName,
  catalogReadingTextClassName,
  catalogProductDescriptionToneClassName,
} from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { catalogContactFieldClassName } from "@/pages/catalog/_components/CatalogContactFields";
import { formatClientCode } from "@/convex/clients/contracts";
import CustomerEditor from "./CustomerEditor";
import { CustomerRegistrationInfo } from "./CustomerRegistrationInfo";
import type { ClientSummary } from "./clientRequests";

type Props = {
  unit: string;
  delivery: boolean;
  value: ClientSummary | null;
  onChange: (client: ClientSummary) => void;
  disabled?: boolean;
  showHeading?: boolean;
  selectAfterCreate?: boolean;
};
export default function CustomerPicker({
  unit,
  delivery,
  value,
  onChange,
  disabled = false,
  showHeading = true,
  selectAfterCreate = false,
}: Props) {
  const { credential } = useOperatorAccess();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<"new" | ClientSummary | null>(null);
  const registry = useQuery(
    api.clients.manage.registryState,
    credential ? { credential, unit } : "skip",
  );
  const clients = useClientNameSearch(
    credential ? { credential, unit, search } : null,
    10,
  );
  const clientCount = clients.results.length,
    clientStatus = clients.status,
    loadMoreClients = clients.loadMore;
  useEffect(() => {
    if (
      !disabled &&
      !editing &&
      /[a-zÀ-ÿ]/i.test(search) &&
      clientStatus === "CanLoadMore" &&
      clientCount < 10
    )
      loadMoreClients(100);
  }, [search, disabled, editing, clientStatus, clientCount, loadMoreClients]);
  return (
    <section
      className={`space-y-3 mb-4 ${catalogReadingTextClassName}`}
      aria-label="Seleção de cliente"
    >
      {showHeading && <h3 className={catalogSectionTitleClassName}>Cliente</h3>}
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-3.5 size-5 text-muted-foreground"
        />
        <Input
          aria-label="Buscar cliente"
          placeholder="Código, nome ou telefone"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className={`${catalogContactFieldClassName} min-h-12 pl-10`}
          disabled={disabled}
        />
      </div>
      {!delivery && registry?.general && (
        <Button
          type="button"
          variant="ghost"
          className="min-h-14 h-auto w-full justify-start whitespace-normal px-0 py-3 text-left text-inherit"
          aria-pressed={value?._id === registry.general._id}
          aria-label={`${formatClientCode(registry.general.code)} · ${registry.general.name}`}
          disabled={disabled}
          onClick={() => onChange(registry.general!)}
        >
          <CatalogChoiceMarker active={value?._id === registry.general._id} />
          <span className="min-w-0 break-words">
            <span className="block font-semibold">{registry.general.name}</span>
            <span className={catalogProductDescriptionToneClassName}>
              {formatClientCode(registry.general.code)}
            </span>
          </span>
        </Button>
      )}
      {(clients.status === "LoadingFirstPage" ||
        (clients.status === "LoadingMore" && !clients.results.length)) && (
        <p role="status">Carregando...</p>
      )}
      <NameSearchResults
        rows={clients.results.filter(
          (client) =>
            client.kind !== "general" || (!delivery && !registry?.general),
        )}
        rank={clients.rank}
      >
        {(matches) => (
          <div className="divide-y divide-border">
            {matches.map((client) => (
              <button
                key={client._id}
                type="button"
                onClick={() => onChange(client)}
                disabled={disabled}
                aria-pressed={value?._id === client._id}
                aria-label={`${formatClientCode(client.code)} · ${client.name}`}
                className="flex min-h-14 w-full items-center gap-3 py-3 text-left focus-visible:ring-2 focus-visible:ring-primary/25 disabled:opacity-45"
              >
                <CatalogChoiceMarker active={value?._id === client._id} />
                <span className="min-w-0 break-words">
                  <span className="block font-semibold">{client.name}</span>
                  <span className={catalogProductDescriptionToneClassName}>
                    {formatClientCode(client.code)} · {client.phone}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
      </NameSearchResults>
      {clients.status === "CanLoadMore" && (
        <Button
          type="button"
          variant="ghost"
          onClick={() => clients.loadMore(10)}
          disabled={disabled}
          className="min-h-11 text-inherit"
        >
          Ver mais
        </Button>
      )}
      <div className="flex gap-2">
        <Button
          type="button"
          variant="contextual"
          onClick={() => setEditing("new")}
          disabled={disabled}
          className="min-h-12 flex-1 font-semibold"
        >
          <Plus className="size-5" aria-hidden="true" /> Novo cliente
        </Button>
        {value && value.kind !== "general" && (
          <EditIconButton
            label={`Editar cliente ${value.name}`}
            onClick={() => setEditing(value)}
            disabled={disabled}
          />
        )}
        {value && !value.complete && (
          <CustomerRegistrationInfo disabled={disabled} />
        )}
      </div>
      {showHeading && value && (
        <p className="font-semibold" role="status">
          {formatClientCode(value.code)} · {value.name}
        </p>
      )}
      {editing && (
        <CustomerEditor
          key={editing === "new" ? "new" : editing._id}
          unit={unit}
          clientId={editing === "new" ? undefined : editing._id}
          onClose={() => setEditing(null)}
          onSaved={onChange}
          saveLabel={
            selectAfterCreate && editing === "new"
              ? "Cadastrar e selecionar"
              : undefined
          }
        />
      )}
    </section>
  );
}
