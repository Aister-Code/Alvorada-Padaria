import {
  functionRoles,
  functionNames,
  type FunctionRole,
} from "@/convex/production/functions";
import { useId, useRef, useState, type ReactNode } from "react";
import { useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { toast } from "@/components/providers/operationToast";
import { api } from "@/convex/_generated/api";
import { isManagerRole } from "@/convex/auth/rolePermissions";
import { makeFunctionReference, type ApiFromModules, type FunctionReturnType } from "convex/server";
import type * as Staff from "@/convex/operations/staffPermissions";
import type { Id } from "@/convex/_generated/dataModel";
import {
  allStations,
  stationNames,
  type ProductionStation,
} from "@/convex/production/contracts";
import { useOperatorAccess } from "@/auth/sessionCredential";
import {
  useClientRequests,
  clientRequestId,
} from "@/pages/clientes/clientRequests";
import { Button } from "@/components/ui/button";
import { ChevronDown } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { catalogContactFieldClassName as field } from "@/pages/catalog/_components/CatalogContactFields";
import { CatalogChoiceMarker } from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { contextualActionLabels } from "@/pages/operations/ContextualResolution";
import StaffPermissionBatch from "./StaffPermissionBatch";
import { operationalUnitLabel } from "../../_lib/unitLabel";
import { roleLabel } from "./roleOptions";

type Person = FunctionReturnType<typeof api.production.stations.list>[number];
type StaffApi = ApiFromModules<{ staff: typeof Staff }>["staff"];
const individualExtras = makeFunctionReference<"query", StaffApi["individualExtras"]["_args"], StaffApi["individualExtras"]["_returnType"]>(
  "operations/staffPermissions:individualExtras",
);
const saveIndividual = makeFunctionReference<"mutation", StaffApi["saveIndividual"]["_args"], null>(
  "operations/staffPermissions:saveIndividual",
);
type ExtraDraft = StaffApi["saveIndividual"]["_args"]["extras"][number];
export function ProductionAssignments({ unit, functionSwitch = false, selectedOperator, showScope = false, unitControl }: {
  unit: string; functionSwitch?: boolean; selectedOperator?: Id<"operators">; showScope?: boolean; unitControl?: ReactNode;
}) {
  const { credential } = useOperatorAccess();
  const [selected, setSelected] = useState<string | undefined>(selectedOperator);
  const [scope, setScope] = useState<"person" | "sector" | "all">("person");
  const people = useQuery(
    api.production.stations.list,
    credential ? { credential, unit, ...(functionSwitch ? { functionSwitch } : {}) } : "skip",
  );
  const person = people?.find(entry => entry.id === selected) ?? people?.[0];
  if (functionSwitch) {
    return !people ? <p role="status">Carregando...</p> : !person || !credential ? (
      <p>Nenhum colaborador ativo nesta unidade.</p>
    ) : (
      <div className="grid gap-3">
        <label className="grid gap-1">
          Colaborador
          <select className="min-h-11 w-full rounded-lg border border-input bg-background px-2"
            value={person.id} onChange={(event) => setSelected(event.target.value)}>
            {people.map((entry) => <option key={entry.id} value={entry.id}>{entry.name} · {entry.code}</option>)}
          </select>
        </label>
        <Assignment key={`${person.id}:${unit}`} person={person} credential={credential} unit={unit} functionSwitch />
      </div>
    );
  }
  const scopes = [["person","Uma pessoa"],["sector","Setor"],["all","Toda a unidade"]] as const;
  return <div className="space-y-3">
    <div className={unitControl && scope === "person" ? "grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-2" : undefined}>
      {unitControl}
      {scope === "person" && <label className="block min-w-0 text-sm font-semibold">Colaborador
        <select className={`mt-1 min-w-0 ${field}`} value={person?.id ?? ""} disabled={!person}
          onChange={event => setSelected(event.target.value)}>
          {!person && <option value="">{people ? "Sem colaboradores" : "Carregando…"}</option>}
          {people && groupByRole(people).map(([role, members]) => <optgroup key={role} label={roleLabel(role)}>
            {members.map(member => <option key={member.id} value={member.id}>{member.name} · {member.code}</option>)}
          </optgroup>)}
        </select>
      </label>}
    </div>
    {showScope && <div role="group" aria-label="Abrangência das permissões" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
      {scopes.map(([value,label]) => <Button key={value} type="button" aria-pressed={scope === value}
        variant={scope === value ? "contextualSelected" : "ghost"}
        className="h-auto min-h-11 min-w-0 whitespace-normal px-1 text-xs sm:text-sm" onClick={() => setScope(value)}>
        {label}
      </Button>)}
    </div>}
    <div hidden={scope !== "person"}>
      {!people ? <p role="status">Carregando...</p> : !person || !credential
        ? <p>Nenhum colaborador ativo nesta unidade.</p>
        : <IndividualAssignments key={unit} people={people} credential={credential} unit={unit} selected={person.id} />}
    </div>
    {scope !== "person" && credential && <StaffPermissionBatch key={`${unit}:${scope}`}
      credential={credential} unit={unit} bySector={scope === "sector"} />}
  </div>;
}

function groupByRole(people: Person[]) {
  const groups = new Map<string, Person[]>();
  for (const person of people) {
    const group = groups.get(person.role);
    if (group) group.push(person);
    else groups.set(person.role, [person]);
  }
  return [...groups];
}

function IndividualAssignments({ people, credential, unit, selected }: {
  people: Person[]; credential: string; unit: string; selected: Person["id"];
}) {
  const [opened, setOpened] = useState(() => new Set([selected]));
  if (!opened.has(selected)) setOpened(new Set([...opened, selected]));
  return <>{people.filter(person => person.id === selected || opened.has(person.id)).map(person =>
    <div key={person.id} hidden={person.id !== selected}>
      <Assignment person={person} credential={credential} unit={unit} />
    </div>)}</>;
}

function AssignmentToggle({ label, checked, onChange, disabled, square, description }: {
  label: string; checked: boolean; onChange: (checked: boolean) => void;
  disabled: boolean; square: boolean; description?: string;
}) {
  const id = useId();
  if (square) return <button type="button" role="checkbox" aria-checked={checked} disabled={disabled}
    className="flex min-h-12 items-center gap-2 rounded-lg px-2 text-left font-semibold" onClick={() => onChange(!checked)}>
    <CatalogChoiceMarker active={checked} disabled={disabled} /> {label}
  </button>;
  return <div className="flex min-h-11 items-center justify-between gap-2">
    <div className="min-w-0">
      <label htmlFor={id} className="block text-sm font-semibold">{label}</label>
      {description && <p id={id + "-hint"} className="text-xs text-muted-foreground">{description}</p>}
    </div>
    <Switch id={id} aria-label={label} checked={checked} disabled={disabled} onCheckedChange={onChange}
      aria-describedby={description ? id + "-hint" : undefined} />
  </div>;
}

function Assignment({
  person,
  credential,
  unit,
  functionSwitch = false,
}: {
  person: Person;
  credential: string;
  unit: string;
  functionSwitch?: boolean;
}) {
  const http = useClientRequests();
  const extraScope = { credential, unit, operatorId: person.id };
  const savedExtras = useQuery(individualExtras, functionSwitch ? "skip" : extraScope);
  const [extraDrafts, setExtraDrafts] = useState<ExtraDraft[]>([]);
  const [draft, setDraft] = useState<{
    version: number;
    stations: ProductionStation[];
    functions: FunctionRole[];
    shareCatalog: boolean;
    whatsappAttendance: boolean;
    removeOrderItems: boolean;
    soloShiftAuthorized: boolean;
  } | null>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const intent = useRef<{ fingerprint: string; requestId: string } | null>(
    null,
  );
  const stations = draft?.stations ?? person.stations;
  const snapshot = draft ?? {
    version: person.version,
    stations: person.stations,
    functions: person.functions,
    shareCatalog: person.shareCatalog,
    whatsappAttendance: person.whatsappAttendance,
    removeOrderItems: person.removeOrderItems ?? false,
    soloShiftAuthorized: isManagerRole(person.role) || person.soloShiftAuthorized === true,
  };
  const extraConflict = extraDrafts.some(change => {
    const saved = savedExtras?.find(option => option.action === change.action);
    return saved && saved.revision !== change.expected && saved.enabled !== change.enabled;
  });
  const conflict = (draft !== null && draft.version !== person.version) || extraConflict;
  const hasChanges = !!draft || extraDrafts.length > 0;
  const managerProfile = isManagerRole(person.role);
  async function save() {
    if (!hasChanges || busy || conflict) return;
    const fingerprint = JSON.stringify([draft, extraDrafts]);
    if (intent.current?.fingerprint !== fingerprint)
      intent.current = { fingerprint, requestId: clientRequestId() };
    setBusy(true);
    setError("");
    try {
      const assigned = draft ? {
        stations: draft.stations, functions: draft.functions, expectedVersion: draft.version,
        ...(!isManagerRole(person.role) && draft.soloShiftAuthorized !== Boolean(person.soloShiftAuthorized)
          ? { soloShiftAuthorized: draft.soloShiftAuthorized } : {}),
        shareCatalog: draft.shareCatalog, whatsappAttendance: draft.whatsappAttendance, removeOrderItems: draft.removeOrderItems,
      } : undefined;
      if (extraDrafts.length) {
        await http.mutation(saveIndividual, {
          ...extraScope, extras: extraDrafts, assignment: assigned, requestId: intent.current.requestId,
        });
      } else if (assigned) {
        await http.mutation(api.production.stations.save, {
          credential, unit, operatorRef: person.id,
          stations: assigned.stations, functions: assigned.functions,
          soloShiftAuthorized: assigned.soloShiftAuthorized, expectedVersion: assigned.expectedVersion,
          ...(functionSwitch ? { functionSwitch } : {
            shareCatalog: assigned.shareCatalog, whatsappAttendance: assigned.whatsappAttendance,
            removeOrderItems: assigned.removeOrderItems,
          }),
          requestId: intent.current.requestId,
        });
      }
      setDraft(null);
      setExtraDrafts([]);
      intent.current = null;
      toast.success("Funções e permissões salvas.");
    } catch (e) {
      setError(
        e instanceof ConvexError && e.data === "staff_permissions_changed" ? "Autorizações atualizadas. Revise as permissões."
          : e instanceof ConvexError && e.data === "production_conflict"
          ? "Vínculos atualizados. Revise os postos."
          : "Não foi possível salvar. Tente novamente.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <article aria-label={functionSwitch ? undefined : `Funções de ${person.name}`}
      className="rounded-xl border border-border bg-card p-3">
      <h4 className="font-bold">Funções operacionais</h4>
      <div className={functionSwitch ? "grid grid-cols-1 gap-1 sm:grid-cols-2" : "divide-y divide-border"}>
        {functionRoles.map(role => <AssignmentToggle key={role} label={functionNames[role]}
          square={functionSwitch} checked={snapshot.functions.includes(role)} disabled={busy || conflict}
          onChange={checked => setDraft({
            ...snapshot,
            functions: checked ? [...snapshot.functions, role] : snapshot.functions.filter(item => item !== role),
          })} />)}
      </div>
      <div className={functionSwitch ? undefined : "mt-2 rounded-lg bg-muted px-2 py-1"}>
        <AssignmentToggle label="Operação Enxuta / Turno Sozinho" square={functionSwitch}
          checked={snapshot.soloShiftAuthorized} disabled={busy || conflict || managerProfile}
          description={managerProfile ? "Incluído no perfil" : "Autorização para " + operationalUnitLabel(unit)}
          onChange={checked => setDraft({ ...snapshot, soloShiftAuthorized: checked })} />
        {functionSwitch && snapshot.soloShiftAuthorized && !managerProfile && (
          <p className="px-2 text-sm text-muted-foreground">Os atalhos seguem as funções e os postos autorizados nesta unidade.</p>
        )}
      </div>
      {!functionSwitch && <details className="group mt-3 border-t border-border">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold">
        Outras permissões <ChevronDown size={16} aria-hidden="true" className="group-open:rotate-180" />
      </summary>
      <h4 className="mt-3 font-bold">Postos de produção e conferência</h4>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {allStations.map((station) => (
          <button
            key={station}
            type="button"
            role="checkbox"
            aria-checked={stations.includes(station)}
            disabled={busy || conflict}
            onClick={() =>
              setDraft({
                ...snapshot,
                stations: stations.includes(station)
                  ? stations.filter((s) => s !== station)
                  : [...stations, station],
              })
            }
            className="flex min-h-12 items-center gap-2 rounded-[8px] px-2 text-left font-semibold focus-visible:outline-2 focus-visible:outline-primary"
          >
            <CatalogChoiceMarker
              active={stations.includes(station)}
              disabled={busy || conflict}
            />
            {stationNames[station]}
          </button>
        ))}
      </div>
      <h4 className="mt-3 font-bold">Pedidos</h4>
      <button
        type="button"
        role="checkbox"
        aria-checked={snapshot.removeOrderItems}
        disabled={busy || conflict}
        className="flex min-h-12 items-center gap-2 rounded-lg px-2 text-left font-semibold"
        onClick={() =>
          setDraft({
            ...snapshot,
            removeOrderItems: !snapshot.removeOrderItems,
          })
        }
      >
        <CatalogChoiceMarker
          active={snapshot.removeOrderItems}
          disabled={busy || conflict}
        />
        Excluir itens do pedido
      </button>
      <h4 className="mt-3 font-bold">Comunicação com clientes</h4>
      <div className="grid gap-1">
        {(["shareCatalog", "whatsappAttendance"] as const).map((permission) => (
          <button
            key={permission}
            type="button"
            role="checkbox"
            aria-checked={snapshot[permission]}
            disabled={busy || conflict}
            className="flex min-h-12 items-center gap-2 rounded-lg px-2 text-left font-semibold"
            onClick={() =>
              setDraft({ ...snapshot, [permission]: !snapshot[permission] })
            }
          >
            <CatalogChoiceMarker
              active={snapshot[permission]}
              disabled={busy || conflict}
            />
            {permission === "shareCatalog"
              ? "Compartilhar cardápio"
              : "Atender conversas de clientes"}
          </button>
        ))}
      </div>
      <section aria-label="Autorizações extras" className="mt-3 border-t border-border pt-3">
        <h4 className="font-bold">Autorizações extras</h4>
        {savedExtras === undefined && <p className="mt-1 text-sm text-muted-foreground">Carregando autorizações…</p>}
        {savedExtras?.map(option => {
          const pending = extraDrafts.find(change => change.action === option.action);
          const checked = pending?.enabled ?? option.enabled;
          const label = option.action === "link_delivery_terminal"
            ? "Vincular maquineta ao entregador do pedido" : contextualActionLabels[option.action];
          return <button key={option.action} type="button" role="checkbox" aria-checked={checked}
            disabled={busy || conflict} className="flex min-h-12 items-center gap-2 rounded-lg px-2 text-left font-semibold"
            onClick={() => setExtraDrafts(changes => {
              const rest = changes.filter(change => change.action !== option.action);
              const expected = pending ? pending.expected : option.revision;
              return !checked === option.enabled ? rest : [...rest, { action: option.action, enabled: !checked, expected }];
            })}>
            <CatalogChoiceMarker active={checked} disabled={busy || conflict} />{label}
          </button>;
        })}
      </section>
      </details>}
      {(error || conflict) && (
        <p role="alert" className="mt-2 text-red-700 dark:text-red-300">
          {conflict ? (extraConflict ? "Autorizações atualizadas. Revise as permissões."
            : functionSwitch ? "Autorizações atualizadas. Revise as funções." : "Vínculos atualizados. Revise os postos.") : error}
        </p>
      )}
      <div className="mt-2 flex gap-2">
        <Button
          className={functionSwitch ? "min-h-12" : "min-h-11 flex-1"}
          disabled={!hasChanges || busy || conflict}
          onClick={() => void save()}
        >
          {busy ? "Salvando..." : functionSwitch ? "Salvar autorizações" : "Salvar alterações"}
        </Button>
        {hasChanges && (
          <Button
            variant="outline"
            className="min-h-12"
            disabled={busy}
            onClick={() => {
              setDraft(null);
              setExtraDrafts([]);
              setError("");
              intent.current = null;
            }}
          >
            Revisar
          </Button>
        )}
      </div>
    </article>
  );
}
