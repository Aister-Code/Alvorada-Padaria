import {
  functionRoles,
  functionNames,
  type FunctionRole,
} from "@/convex/production/functions";
import { useId, useRef, useState } from "react";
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
import { Banknote, Bike, ChefHat, ClipboardCheck, Package, Store, UsersRound, Wallet } from "lucide-react";
import { CatalogChoiceMarker } from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { OperationalMenuChevron } from "../../_components/OperationalMenuSection";
import { contextualActionLabels } from "@/pages/operations/ContextualResolution";
import StaffPermissionBatch from "./StaffPermissionBatch";

type Person = FunctionReturnType<typeof api.production.stations.list>[number];
type StaffApi = ApiFromModules<{ staff: typeof Staff }>["staff"];
const individualExtras = makeFunctionReference<"query", StaffApi["individualExtras"]["_args"], StaffApi["individualExtras"]["_returnType"]>(
  "operations/staffPermissions:individualExtras",
);
const saveIndividual = makeFunctionReference<"mutation", StaffApi["saveIndividual"]["_args"], null>(
  "operations/staffPermissions:saveIndividual",
);
type ExtraDraft = StaffApi["saveIndividual"]["_args"]["extras"][number];
const sectorIcons = {
  atendente: Store,
  caixa: Wallet,
  producao: ChefHat,
  separacao: ClipboardCheck,
  delivery: Bike,
  estoque: Package,
};
const sectors = [
  ...functionRoles.map(role => ({ role, label: functionNames[role], Icon: sectorIcons[role] })),
  { role: "financeiro", label: "Financeiro", Icon: Banknote },
  { role: "outros", label: "Outros cargos", Icon: UsersRound },
] as const;

export function ProductionAssignments({ unit, functionSwitch = false, selectedOperator, showScope = false }: {
  unit: string; functionSwitch?: boolean; selectedOperator?: Id<"operators">; showScope?: boolean;
}) {
  const { credential } = useOperatorAccess();
  const [selected, setSelected] = useState<string>();
  const [scope, setScope] = useState<"person" | "sector" | "all">("person");
  const people = useQuery(
    api.production.stations.list,
    credential ? { credential, unit, ...(functionSwitch ? { functionSwitch } : {}) } : "skip",
  );
  if (functionSwitch) {
    const person = people?.find((entry) => entry.id === selected) ?? people?.[0];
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
    {showScope && <div role="group" aria-label="Abrangência das permissões" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
      {scopes.map(([value,label]) => <Button key={value} type="button" aria-pressed={scope === value}
        variant={scope === value ? "contextualSelected" : "ghost"}
        className="h-auto min-h-11 min-w-0 whitespace-normal px-1 text-xs sm:text-sm" onClick={() => setScope(value)}>
        {label}
      </Button>)}
    </div>}
    <div hidden={scope !== "person"}>
      {!people ? <p role="status">Carregando...</p> : !people.length || !credential
        ? <p>Nenhum colaborador ativo nesta unidade.</p>
        : <SectorAssignments key={unit} people={people} credential={credential} unit={unit} selectedOperator={selectedOperator} />}
    </div>
    {scope !== "person" && credential && <StaffPermissionBatch key={`${unit}:${scope}`}
      credential={credential} unit={unit} bySector={scope === "sector"} />}
  </div>;
}

function SectorAssignments({ people, credential, unit, selectedOperator }: {
  people: Person[]; credential: string; unit: string; selectedOperator?: Id<"operators">;
}) {
  const panelId = useId();
  const initial = people.find(person => person.id === selectedOperator);
  const [sectorOpen, setSectorOpen] = useState<string | null>(() => initial
    ? sectors.find(sector => sector.role === initial.role)?.role ?? "outros" : null);
  const [personOpen, setPersonOpen] = useState<Person["id"] | null>(initial?.id ?? null);
  const [opened, setOpened] = useState<ReadonlySet<Person["id"]>>(() => new Set(initial ? [initial.id] : []));
  const bySector = new Map<string, Person[]>(sectors.map(({ role }) => [role, []]));
  const otherPeople = bySector.get("outros")!;
  for (const person of people) {
    (bySector.get(person.role) ?? otherPeople).push(person);
  }

  return (
    <div className="space-y-2">
      {sectors.map(({ role, label, Icon }) => {
        const members = bySector.get(role) ?? [];
        if (!members.length) return null;
        const sectorId = `${panelId}-${role}`;
        const expanded = sectorOpen === role;
        return (
          <section key={role} className="rounded-xl border border-border bg-card">
            <Button type="button" variant={expanded ? "contextual" : "ghost"} aria-expanded={expanded}
              aria-controls={sectorId} onClick={() => {
                setSectorOpen(expanded ? null : role);
                setPersonOpen(null);
              }}
              className="grid min-h-12 h-auto w-full grid-cols-[auto_minmax(0,1fr)_auto_auto] gap-2 rounded-xl px-2 py-2 text-left whitespace-normal">
              <span className="grid size-8 place-items-center rounded-lg bg-muted"><Icon aria-hidden="true" /></span>
              <span className="font-semibold">{label}</span>
              <span className="rounded-md bg-muted px-2 py-0.5 text-xs tabular-nums"
                aria-label={members.length === 1 ? "1 colaborador" : `${members.length} colaboradores`}>{members.length}</span>
              <OperationalMenuChevron expanded={expanded} />
            </Button>
            <div id={sectorId} hidden={!expanded} className="divide-y divide-border px-2">
              {members.map(person => {
                const editorId = `${sectorId}-${person.id}`;
                const editing = personOpen === person.id;
                return (
                  <div key={person.id}>
                    <Button type="button" variant="ghost" aria-expanded={editing} aria-controls={editorId}
                      onClick={() => {
                        setPersonOpen(editing ? null : person.id);
                        if (!opened.has(person.id)) setOpened(new Set([...opened, person.id]));
                      }}
                      className="h-auto min-h-11 w-full justify-start gap-2 px-2 py-2 text-left whitespace-normal">
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{person.code}</span>
                      <span className="min-w-0 flex-1 break-words">{person.name}</span>
                      <OperationalMenuChevron expanded={editing} />
                    </Button>
                    <div id={editorId} hidden={!editing} className="pb-2">
                      {opened.has(person.id) && <Assignment person={person} credential={credential} unit={unit} />}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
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
      className="rounded-[14px] border border-[#e6dfd5] bg-white p-3 dark:border-border/50 dark:bg-card">
      <h4 className="font-bold">Funções operacionais</h4>
      <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
        {functionRoles.map((role) => (
          <button
            key={role}
            type="button"
            role="checkbox"
            aria-checked={snapshot.functions.includes(role)}
            disabled={busy || conflict}
            className="flex min-h-12 items-center gap-2 rounded-lg px-2 text-left font-semibold"
            onClick={() =>
              setDraft({
                ...snapshot,
                functions: snapshot.functions.includes(role)
                  ? snapshot.functions.filter((f) => f !== role)
                  : [...snapshot.functions, role],
              })
            }
          >
            <CatalogChoiceMarker
              active={snapshot.functions.includes(role)}
              disabled={busy || conflict}
            />
            {functionNames[role]}
          </button>
        ))}
      </div>
      <button type="button" role="checkbox" aria-checked={snapshot.soloShiftAuthorized}
        disabled={busy || conflict || isManagerRole(person.role)}
        className="flex min-h-12 items-center gap-2 rounded-lg px-2 text-left font-semibold"
        onClick={() => setDraft({ ...snapshot, soloShiftAuthorized: !snapshot.soloShiftAuthorized })}>
        <CatalogChoiceMarker active={snapshot.soloShiftAuthorized} disabled={busy || conflict || isManagerRole(person.role)} />
        Operação Enxuta / Turno Sozinho
      </button>
      {snapshot.soloShiftAuthorized && !isManagerRole(person.role) && (
        <p className="px-2 text-sm text-muted-foreground">Os atalhos seguem as funções e os postos autorizados nesta unidade.</p>
      )}
      {!functionSwitch && <>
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
      </>}
      {!functionSwitch && <section aria-label="Autorizações extras" className="mt-3 border-t border-border pt-3">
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
      </section>}
      {(error || conflict) && (
        <p role="alert" className="mt-2 text-red-700 dark:text-red-300">
          {conflict ? (extraConflict ? "Autorizações atualizadas. Revise as permissões."
            : functionSwitch ? "Autorizações atualizadas. Revise as funções." : "Vínculos atualizados. Revise os postos.") : error}
        </p>
      )}
      <div className="mt-2 flex gap-2">
        <Button
          className="min-h-12"
          disabled={!hasChanges || busy || conflict}
          onClick={() => void save()}
        >
          {busy ? "Salvando..." : functionSwitch ? "Salvar autorizações" : "Salvar"}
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
