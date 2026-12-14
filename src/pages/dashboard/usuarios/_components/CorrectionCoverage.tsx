import { useRef, useState } from "react";
import { useQuery } from "convex/react";
import { toast } from "@/components/providers/operationToast";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  stationNames,
  type ProductionStation,
} from "@/convex/production/contracts";
import {
  useClientRequests,
  clientRequestId,
} from "@/pages/clientes/clientRequests";
import { Button } from "@/components/ui/button";
import {
  CatalogChoiceMarker,
  catalogSectionTitleClassName,
} from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { catalogContactFieldClassName } from "@/pages/catalog/_components/CatalogContactFields";
export function CorrectionCoverage({
  credential,
  unit,
}: {
  credential: string;
  unit: string;
}) {
  const data = useQuery(api.production.stations.correctionCoverage, {
      credential,
      unit,
    }),
    http = useClientRequests();
  const [personId, setPersonId] = useState(""),
    [post, setPost] = useState<ProductionStation | "">("");
  const [draft, setDraft] = useState<{
    version: number;
    available: boolean;
    substituteIds: Id<"operators">[];
  } | null>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const pending = useRef<{ key: string; id: string } | null>(null),
    locked = useRef(false);
  const person = data?.people.find((person) => person.id === personId),
    station = post || person?.stations[0];
  const row = data?.rows.find(
    (row) => row.operatorRef === personId && row.station === station,
  );
  const current =
    draft ??
    (row
      ? {
          version: row.version,
          available: row.available,
          substituteIds: row.substituteIds,
        }
      : null);
  const conflict = !!draft && draft.version !== (row?.version ?? 0);
  const substitutes =
    data?.people.filter(
      (candidate) =>
        candidate.id !== personId &&
        candidate.active &&
        station &&
        candidate.stations.includes(station),
    ) ?? [];
  function edit(next: Partial<NonNullable<typeof draft>>) {
    setDraft({
      ...current,
      version: current?.version ?? 0,
      available: current?.available ?? true,
      substituteIds: current?.substituteIds ?? [],
      ...next,
    });
  }
  async function save() {
    if (!person || !station || !draft || locked.current || conflict) return;
    const payload = {
      credential,
      unit,
      operatorRef: person.id,
      station,
      available: draft.available,
      substituteIds: draft.substituteIds,
      expectedVersion: draft.version,
    };
    const key = JSON.stringify(payload);
    if (pending.current?.key !== key)
      pending.current = { key, id: clientRequestId() };
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      await http.mutation(api.production.stations.saveCorrectionCoverage, {
        ...payload,
        operationId: pending.current.id,
      });
      setDraft(null);
      pending.current = null;
      toast.success("Disponibilidade e substitutos salvos.");
    } catch {
      setError("Não foi possível salvar. Atualize e revise a disponibilidade.");
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return (
    <section
      aria-label="Disponibilidade para correções"
      className="mt-6 space-y-3"
    >
      <h2 className={catalogSectionTitleClassName}>
        Disponibilidade e substituições
      </h2>
      {!data ? (
        <p role="status">Carregando…</p>
      ) : (
        <>
          <label className="block space-y-1 text-sm font-semibold">
            Colaborador
            <select
              aria-label="Colaborador da correção"
              className={catalogContactFieldClassName}
              disabled={busy}
              value={personId}
              onChange={(event) => {
                setPersonId(event.target.value);
                setPost("");
                setDraft(null);
                setError("");
              }}
            >
              <option value="">Selecionar colaborador</option>
              {data.people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                  {!person.active ? " · inativo" : ""}
                </option>
              ))}
            </select>
          </label>
          {person && (
            <>
              <label className="block space-y-1 text-sm font-semibold">
                Posto
                <select
                  aria-label="Posto da correção"
                  className={catalogContactFieldClassName}
                  value={station}
                  disabled={busy}
                  onChange={(event) => {
                    setPost(event.target.value as ProductionStation);
                    setDraft(null);
                    setError("");
                  }}
                >
                  {person.stations.map((station) => (
                    <option key={station} value={station}>
                      {stationNames[station]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1 text-sm font-semibold">
                Disponibilidade
                <select
                  aria-label="Disponibilidade para correção"
                  className={catalogContactFieldClassName}
                  value={current ? (current.available ? "yes" : "no") : ""}
                  disabled={busy || conflict}
                  onChange={(event) =>
                    edit({ available: event.target.value === "yes" })
                  }
                >
                  <option value="" disabled>
                    Definir disponibilidade
                  </option>
                  <option value="yes">Disponível</option>
                  <option value="no">Indisponível</option>
                </select>
              </label>
              {current && !current.available && (
                <div
                  role="group"
                  aria-label="Substitutos do posto"
                  className="space-y-1"
                >
                  <h3 className="font-semibold">Quem está substituindo</h3>
                  {substitutes.length ? (
                    substitutes.map((person) => (
                      <button
                        key={person.id}
                        type="button"
                        role="checkbox"
                        aria-checked={current.substituteIds.includes(person.id)}
                        disabled={busy || conflict}
                        className="flex min-h-12 w-full items-center gap-2 rounded-lg px-2 text-left"
                        onClick={() =>
                          edit({
                            substituteIds: current.substituteIds.includes(
                              person.id,
                            )
                              ? current.substituteIds.filter(
                                  (id) => id !== person.id,
                                )
                              : [...current.substituteIds, person.id],
                          })
                        }
                      >
                        <CatalogChoiceMarker
                          active={current.substituteIds.includes(person.id)}
                          disabled={busy || conflict}
                        />
                        {person.name}
                      </button>
                    ))
                  ) : (
                    <p className="text-sm">
                      Nenhum outro colaborador habilitado neste posto.
                    </p>
                  )}
                </div>
              )}
              {(error || conflict) && (
                <p role="alert" className="text-sm text-destructive">
                  {conflict
                    ? "Cadastro atualizado. Selecione novamente e revise."
                    : error}
                </p>
              )}
              <Button
                className="min-h-12"
                disabled={!draft || busy || conflict}
                onClick={() => void save()}
              >
                {busy ? "Salvando…" : "Salvar"}
              </Button>
            </>
          )}
        </>
      )}
    </section>
  );
}
