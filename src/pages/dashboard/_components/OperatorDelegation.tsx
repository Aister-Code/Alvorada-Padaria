import { useContext, useId, useState, type FormEvent } from "react";
import { ChevronDown, Undo2, UsersRound } from "lucide-react";
import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import {
  OperatorDelegationContext,
  operatorDelegationApi,
  useOperatorAccess,
} from "@/auth/sessionCredential";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CatalogChoiceMarker } from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { OperationalDialog } from "./OperationalDialog";
import { formatRoleLabel } from "../_lib/roleLabel";
import { operationalUnitLabel } from "../_lib/unitLabel";

type Scope = { credential: string; unit: string };
type Settings = NonNullable<ReturnType<typeof useSettings>>;

function useSettings(scope: Scope, manager: Id<"operators">) {
  return useQuery(operatorDelegationApi.settings, { ...scope, manager });
}

export function DelegationSettings({
  scope,
  manager,
  managerUnits,
  name,
  onClose,
}: {
  scope: Scope;
  manager: Id<"operators">;
  managerUnits: string[];
  name: string;
  onClose: () => void;
}) {
  const { operator } = useOperatorAccess();
  const units = (operator?.units ?? []).filter(
    (unit) =>
      unit !== "*" &&
      (managerUnits.includes(unit) || managerUnits.includes("*")),
  );
  const [selectedUnit, setSelectedUnit] = useState(scope.unit);
  const unit = units.includes(selectedUnit) ? selectedUnit : scope.unit;
  const selectedScope = { ...scope, unit };
  const data = useSettings(selectedScope, manager);
  return data ? (
    <DelegationForm
      key={`${unit}:${data.version}`}
      scope={selectedScope}
      manager={manager}
      name={name}
      data={data}
      units={units}
      onUnitChange={setSelectedUnit}
      onClose={onClose}
    />
  ) : (
    <OperationalDialog
      open
      title="Atuar em nome de colaboradores"
      subtitle={name}
      onClose={onClose}
    >
      <p role="status">Carregando autorizações…</p>
    </OperationalDialog>
  );
}

function Choice({
  checked,
  onChange,
  children,
  disabled,
}: {
  checked: boolean;
  onChange: () => void;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left"
      onClick={onChange}
    >
      <CatalogChoiceMarker active={checked} disabled={disabled} />
      <span>{children}</span>
    </button>
  );
}

function DelegationForm({
  scope,
  manager,
  name,
  data,
  units,
  onUnitChange,
  onClose,
}: {
  scope: Scope;
  manager: Id<"operators">;
  name: string;
  data: Settings;
  units: string[];
  onUnitChange: (unit: string) => void;
  onClose: () => void;
}) {
  const [enabled, setEnabled] = useState(data.enabled);
  const [access, setAccess] = useState(data.access);
  const [targets, setTargets] = useState(
    data.targets.filter((id) => data.people.some((person) => person.id === id)),
  );
  const [search, setSearch] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const save = useMutation(operatorDelegationApi.save);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(false);
    try {
      await save({
        ...scope,
        manager,
        enabled,
        access,
        targets,
        expectedVersion: data.version,
      });
      onClose();
    } catch {
      setError(true);
      setBusy(false);
    }
  };
  const people = data.people.filter((person) => matches(person, search));
  return (
    <OperationalDialog
      open
      title="Atuar em nome de colaboradores"
      subtitle={name + " · " + operationalUnitLabel(scope.unit)}
      onClose={onClose}
      busy={busy}
    >
      <form onSubmit={submit} className="space-y-3">
        {units.length > 1 && (
          <label className="block space-y-1">
            <span>Unidade</span>
            <select
              className="block min-h-11 w-full rounded-md border bg-background px-2"
              value={scope.unit}
              disabled={busy}
              onChange={(event) => onUnitChange(event.target.value)}
            >
              {units.map((unit) => (
                <option key={unit} value={unit}>
                  {operationalUnitLabel(unit)}
                </option>
              ))}
            </select>
          </label>
        )}
        <Choice
          checked={enabled}
          onChange={() => setEnabled(!enabled)}
          disabled={busy}
        >
          Permitir alternar colaborador
        </Choice>
        {enabled && (
          <>
            <label className="block space-y-1">
              <span>Alcance</span>
              <select
                className="block min-h-11 w-full rounded-md border bg-background px-2"
                value={access}
                disabled={busy}
                onChange={(event) =>
                  setAccess(
                    event.target.value === "Operar" ? "Operar" : "Consultar",
                  )
                }
              >
                <option>Consultar</option>
                <option>Operar</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span>Buscar por ID, nome ou função</span>
              <Input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <fieldset>
              <legend className="font-medium">Colaboradores autorizados</legend>
              {people.map((person) => (
                <Choice
                  key={person.id}
                  checked={targets.includes(person.id)}
                  disabled={busy}
                  onChange={() =>
                    setTargets((current) =>
                      current.includes(person.id)
                        ? current.filter((id) => id !== person.id)
                        : [...current, person.id],
                    )
                  }
                >
                  {person.code} · {person.name} · {formatRoleLabel(person.role)}
                </Choice>
              ))}
              {people.length === 0 && (
                <p role="status">Nenhum colaborador encontrado.</p>
              )}
            </fieldset>
          </>
        )}
        {error && (
          <p role="alert">
            Não foi possível salvar as autorizações. Confira os acessos e tente
            novamente.
          </p>
        )}
        <Button
          type="submit"
          disabled={busy || (enabled && targets.length === 0)}
        >
          Salvar autorizações
        </Button>
      </form>
    </OperationalDialog>
  );
}

function matches(
  person: { code: string; name: string; role: string },
  search: string,
) {
  const normalize = (value: string) =>
    value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");
  const fields = normalize(
    person.code + " " + person.name + " " + formatRoleLabel(person.role),
  );
  return normalize(search.trim())
    .split(/\s+/u)
    .every((term) => fields.includes(term));
}

export function DelegationPicker({
  scope,
  onClose,
}: {
  scope: Scope;
  onClose: () => void;
}) {
  const delegation = useContext(OperatorDelegationContext);
  const candidates = useQuery(operatorDelegationApi.candidates, scope);
  const [search, setSearch] = useState("");
  const [target, setTarget] = useState<Id<"operators"> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const visible = candidates?.filter((person) => matches(person, search));
  const selected = visible?.find((person) => person.id === target);
  const confirm = async () => {
    if (!delegation || !selected) return;
    setBusy(true);
    setError(false);
    try {
      await delegation.start(scope.unit, selected.id);
      onClose();
    } catch {
      setError(true);
      setBusy(false);
    }
  };
  return (
    <OperationalDialog
      open
      title="Escolher colaborador"
      subtitle={operationalUnitLabel(scope.unit)}
      onClose={onClose}
      busy={busy}
    >
      <div className="space-y-3">
        <label className="block space-y-1">
          <span>Buscar por ID, nome ou função</span>
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        {visible?.map((person) => (
          <button
            key={person.id}
            type="button"
            aria-pressed={person.id === target}
            disabled={busy}
            onClick={() => setTarget(person.id)}
            className="flex min-h-11 w-full items-center gap-2 rounded-lg border px-3 text-left"
          >
            <CatalogChoiceMarker
              active={person.id === target}
              disabled={busy}
            />
            <span className="grid">
              <strong>{person.name}</strong>
              <span>
                {person.code} · {formatRoleLabel(person.role)} · {person.access}
              </span>
            </span>
          </button>
        ))}
        {visible?.length === 0 && (
          <p role="status">Nenhum colaborador encontrado.</p>
        )}
        {!visible && <p role="status">Carregando colaboradores…</p>}
        {error && (
          <p role="alert">
            Não foi possível iniciar a representação. Confira a autorização e
            tente novamente.
          </p>
        )}
        <Button
          type="button"
          onClick={() => void confirm()}
          disabled={busy || !selected}
        >
          {selected ? "Atuar em nome de " + selected.name : "Atuar em nome de"}
        </Button>
      </div>
    </OperationalDialog>
  );
}

export function DelegationBanner({ inline = false, compact = false }: { inline?: boolean; compact?: boolean } = {}) {
  const delegation = useContext(OperatorDelegationContext);
  const { operator } = useOperatorAccess();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailsId = useId();
  if (!delegation?.active || !operator) return null;
  const stop = async () => {
    setBusy(true);
    setError(false);
    try {
      await delegation.stop();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };
  if (inline) return (
    <aside aria-label="Representação ativa" className="shrink-0 border-b border-[#f2dec8]/20 bg-[#454b2f] text-[#f2dec8] dark:bg-[#31392a]">
      <div className="mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 px-3">
        <p className="flex min-w-0 items-center gap-1.5 py-1 text-xs leading-snug">
          <UsersRound aria-hidden="true" className="size-4 shrink-0 text-[#f7c6a8]" />
          <span className="min-w-0 break-words">
            <strong>{delegation.active.actorName}</strong> em nome de <strong>{operator.name}</strong>
            <span className="whitespace-nowrap"> · {delegation.active.access}</span>
          </span>
        </p>
        <Button type="button" variant="ghost" disabled={busy}
          aria-label={`Voltar ao perfil de ${delegation.active.actorName}`}
          className="min-h-11 gap-1 px-1 text-xs font-semibold text-[#f7c6a8] hover:bg-white/10 hover:text-[#f7c6a8] has-[>svg]:px-1"
          onClick={() => void stop()}>
          <Undo2 aria-hidden="true" className="size-4" /> Voltar
        </Button>
        {error && <p role="alert" className="col-span-full pb-2 text-xs">Não foi possível encerrar a representação. Tente novamente.</p>}
      </div>
    </aside>
  );
  if (compact) return (
    <aside aria-label="Representação ativa" className="shrink-0 border-t border-white/25 bg-[#515735] text-[#fff1de] dark:bg-[#3d4634]">
      <div className="mx-auto max-w-2xl px-3">
        <div className="flex flex-wrap items-center justify-between gap-x-1">
          <Button type="button" variant="ghost" aria-expanded={detailsOpen} aria-controls={detailsId}
            className="min-h-11 min-w-0 gap-1 px-0 text-left text-xs text-current hover:bg-white/10 hover:text-current"
            onClick={() => setDetailsOpen((open) => !open)}>
            <UsersRound aria-hidden="true" /> Representação ativa
            <ChevronDown aria-hidden="true" className={detailsOpen ? "rotate-180" : undefined} />
          </Button>
          <Button type="button" variant="ghost" disabled={busy}
            className="min-h-11 px-0 text-xs text-current underline underline-offset-2 hover:bg-white/10 hover:text-current"
            onClick={() => void stop()}>Voltar ao meu perfil</Button>
        </div>
        <dl id={detailsId} hidden={!detailsOpen} className="grid gap-1 pb-2 text-sm">
          <div><dt className="inline font-semibold">Sessão de</dt><dd className="inline"> · {delegation.active.actorName}</dd></div>
          <div><dt className="inline font-semibold">Perfil em uso</dt><dd className="inline"> · {operator.name}</dd></div>
          <div><dt className="inline font-semibold">Unidade e acesso</dt><dd className="inline"> · {operationalUnitLabel(delegation.active.unit)} · {delegation.active.access}</dd></div>
        </dl>
        {error && <p role="alert" className="pb-2 text-sm">Não foi possível encerrar a representação. Tente novamente.</p>}
      </div>
    </aside>
  );
  return (
    <aside
      aria-label="Representação ativa"
      className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 border-b bg-accent px-3 py-1 text-accent-foreground"
    >
      <div>
        <strong>Atuando em nome de {operator.name}</strong>
        <p>
          {operationalUnitLabel(delegation.active.unit)} ·{" "}
          {delegation.active.access} · {delegation.active.actorName}
        </p>
        {error && (
          <p role="alert">
            Não foi possível encerrar a representação. Tente novamente.
          </p>
        )}
      </div>
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={() => void stop()}
      >
        Voltar ao meu perfil
      </Button>
    </aside>
  );
}

export function DelegationHistory({
  scope,
  onClose,
}: {
  scope: Scope;
  onClose: () => void;
}) {
  const { results, status, loadMore } = usePaginatedQuery(
    operatorDelegationApi.history,
    scope,
    { initialNumItems: 25 },
  );
  return (
    <OperationalDialog
      open
      title="Histórico de representação"
      subtitle={operationalUnitLabel(scope.unit)}
      onClose={onClose}
    >
      <ul className="divide-y">
        {results.map((event) => (
          <li key={event._id} className="space-y-1 py-3">
            <time dateTime={new Date(event.timestamp).toISOString()}>
              {new Date(event.timestamp).toLocaleString("pt-BR")}
            </time>
            <p>
              <strong>{event.actorName}</strong> executou em nome de{" "}
              <strong>{event.targetName}</strong>
            </p>
            <p className="break-all text-sm text-muted-foreground">
              {event.action}
            </p>
          </li>
        ))}
      </ul>
      {status === "Exhausted" && results.length === 0 && (
        <p>Nenhuma ação registrada.</p>
      )}
      {status === "CanLoadMore" && (
        <Button onClick={() => loadMore(25)}>Carregar mais</Button>
      )}
      {status.startsWith("Loading") && (
        <p role="status">Carregando histórico…</p>
      )}
    </OperationalDialog>
  );
}
