import {
  functionRoles,
  functionNames,
  type FunctionRole,
} from "@/convex/production/functions";
import { useRef, useState } from "react";
import { useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { toast } from "@/components/providers/operationToast";
import { api } from "@/convex/_generated/api";
import { isManagerRole } from "@/convex/auth/rolePermissions";
import type { FunctionReturnType } from "convex/server";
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
import {
  CatalogChoiceMarker,
  catalogSectionTitleClassName,
} from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { CorrectionCoverage } from "./CorrectionCoverage";

type Person = FunctionReturnType<typeof api.production.stations.list>[number];
export function ProductionAssignments({ unit, functionSwitch = false }: { unit: string; functionSwitch?: boolean }) {
  const { credential } = useOperatorAccess();
  const [coverageOpen, setCoverageOpen] = useState(false);
  const [selected, setSelected] = useState<string>();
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
  return (
    <>
      <section aria-label="Funções e permissões" className="mt-6 space-y-3">
        <h2 className={catalogSectionTitleClassName}>Funções e permissões</h2>
        <p className="text-[#4f534a] dark:text-[#d8d1c5]">
          Um único login pode acumular funções. Compartilhar o cardápio e
          acompanhar o WhatsApp são permissões independentes.
        </p>
        {people === undefined ? (
          <p role="status">Carregando...</p>
        ) : people.length === 0 ? (
          <p>Nenhum colaborador ativo nesta unidade.</p>
        ) : (
          people.map((person) => (
            <Assignment
              key={`${person.id}:${unit}`}
              person={person}
              credential={credential!}
              unit={unit}
            />
          ))
        )}
      </section>
      {credential && (
        <div className="mt-4">
          <Button
            variant="contextual"
            className="min-h-12"
            aria-expanded={coverageOpen}
            onClick={() => setCoverageOpen((value) => !value)}
          >
            Disponibilidade e substituições
          </Button>
          {coverageOpen && (
            <CorrectionCoverage credential={credential} unit={unit} />
          )}
        </div>
      )}
    </>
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
  const conflict = draft !== null && draft.version !== person.version;
  async function save() {
    if (!draft || busy || conflict) return;
    const fingerprint = JSON.stringify(draft);
    if (intent.current?.fingerprint !== fingerprint)
      intent.current = { fingerprint, requestId: clientRequestId() };
    setBusy(true);
    setError("");
    try {
      await http.mutation(api.production.stations.save, {
        credential,
        unit,
        operatorRef: person.id,
        stations: draft.stations,
        functions: draft.functions,
        ...(!isManagerRole(person.role) && draft.soloShiftAuthorized !== Boolean(person.soloShiftAuthorized)
          ? { soloShiftAuthorized: draft.soloShiftAuthorized } : {}),
        ...(functionSwitch ? { functionSwitch } : {
          shareCatalog: draft.shareCatalog,
          whatsappAttendance: draft.whatsappAttendance,
          removeOrderItems: draft.removeOrderItems,
        }),
        expectedVersion: draft.version,
        requestId: intent.current.requestId,
      });
      setDraft(null);
      intent.current = null;
      toast.success("Funções e permissões salvas.");
    } catch (e) {
      setError(
        e instanceof ConvexError && e.data === "production_conflict"
          ? "Vínculos atualizados. Revise os postos."
          : "Não foi possível salvar. Tente novamente.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="rounded-[14px] border border-[#e6dfd5] bg-white p-3 dark:border-border/50 dark:bg-card">
      {!functionSwitch && <h3 className="font-extrabold">
        {person.code} · {person.name}
      </h3>}
      <h4 className={functionSwitch ? "font-bold" : "mt-3 font-bold"}>Funções operacionais</h4>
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
      {(error || conflict) && (
        <p role="alert" className="mt-2 text-red-700 dark:text-red-300">
          {conflict ? (functionSwitch ? "Autorizações atualizadas. Revise as funções." : "Vínculos atualizados. Revise os postos.") : error}
        </p>
      )}
      <div className="mt-2 flex gap-2">
        <Button
          className="min-h-12"
          disabled={!draft || busy || conflict}
          onClick={() => void save()}
        >
          {busy ? "Salvando..." : functionSwitch ? "Salvar autorizações" : "Salvar"}
        </Button>
        {draft && (
          <Button
            variant="outline"
            className="min-h-12"
            disabled={busy}
            onClick={() => {
              setDraft(null);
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
