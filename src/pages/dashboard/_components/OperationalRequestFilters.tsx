import { useState, type FormEvent, type ReactNode } from "react";
import { useQuery } from "convex/react";
import {
  Building2,
  CalendarDays,
  ChevronDown,
  ListChecks,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  requestStages,
  type RequestTrackingFilters,
} from "@/convex/administration/requestTrackingFilters";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { operationalUnitLabel } from "../_lib/unitLabel";
import {
  pendingPeriod,
  pendingPeriodLabels,
  pendingTypeLabels,
  type PendingFilterSelection,
  type PendingPeriod,
} from "./pendingFilterPresentation";

export type RequestQueueSelection = PendingFilterSelection;
const sectors = [
  "Delivery",
  "Balcão",
  "Mesas",
  "Encomendas",
  "Produção",
  "Caixa",
  "Cadastro",
  "Agenda",
  "Gerência",
];
const inputClass =
  "h-auto min-h-[46px] w-full min-w-0 rounded-lg border border-[#d7ddcd] bg-[#fffefa] px-2 py-2.5 text-base font-normal dark:border-[#566149] dark:bg-[#2a3025]";
function Field({ name, children }: { name: string; children: ReactNode }) {
  return (
    <label className="grid min-w-0 gap-1 text-sm font-medium">
      {name}
      {children}
    </label>
  );
}
function Refinement({
  label,
  value,
  icon: Icon,
  open,
  onToggle,
  children,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  open: boolean;
  onToggle: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <details
      open={open}
      onToggle={(event) => onToggle(event.currentTarget.open)}
      className="min-w-0 border-b border-[#d7ddcd] last:border-b-0 dark:border-[#566149]"
    >
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 py-2 text-sm font-medium [&::-webkit-details-marker]:hidden [&_svg]:shrink-0">
        <Icon className="size-4 text-muted-foreground" aria-hidden />
        <span>{label}</span>
        <span className="ml-auto min-w-0 text-right text-xs font-normal text-muted-foreground">
          {value}
        </span>
        <ChevronDown
          className={`size-3 ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </summary>
      <div className="grid gap-3 pb-3.5 pt-1">{children}</div>
    </details>
  );
}
export function OperationalRequestFilters({
  id,
  credential,
  units,
  moduleSector,
  canSeeSector,
  status,
  selection,
  defaults,
  onApply,
}: {
  id: string;
  credential: string;
  units: string[];
  moduleSector?: string;
  canSeeSector: boolean;
  status: "active" | "closed" | "all";
  selection: RequestQueueSelection;
  defaults: RequestQueueSelection;
  onApply: (selection: RequestQueueSelection) => void;
}) {
  const [draft, setDraft] = useState(selection);
  const [error, setError] = useState("");
  const [sections, setSections] = useState<Record<string, boolean>>({
    dates: pendingPeriod(selection) === "custom",
  });
  const collaborators = useQuery(
    api.administration.central.requestTrackingCollaborators,
    { credential, unit: draft.unit },
  );
  const people = Array.isArray(collaborators) ? collaborators : [];
  const person = people.find((person) => person.id === draft.filters.person);
  const change = (patch: RequestTrackingFilters) => {
    setError("");
    setDraft((previous) => ({
      ...previous,
      filters: { ...previous.filters, ...patch },
    }));
  };
  const group = (key: string) => ({
    open: sections[key] ?? false,
    onToggle: (open: boolean) =>
      setSections((previous) =>
        previous[key] === open ? previous : { ...previous, [key]: open },
      ),
  });
  const period = pendingPeriod(draft);
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      period === "custom" &&
      draft.filters.from &&
      draft.filters.through &&
      draft.filters.from > draft.filters.through
    ) {
      setSections((previous) => ({ ...previous, dates: true }));
      setError("A data final precisa ser igual ou posterior à inicial.");
      return;
    }
    onApply({
      ...draft,
      sector: moduleSector ?? draft.sector,
      view: canSeeSector ? draft.view : "mine",
      personLabel: person?.name ?? draft.personLabel,
    });
  }
  const contextAvailable = units.length > 1 || !moduleSector;
  return (
    <form
      id={id}
      aria-label="Filtros das pendências"
      onSubmit={apply}
      className="min-w-0 overflow-clip rounded-xl border border-[#d7ddcd] bg-[#fffefa] text-[#292d23] dark:border-[#566149] dark:bg-[#2a3025] dark:text-[#f4f0e6]"
    >
      <div className="grid gap-[13px] p-[13px]">
        {canSeeSector && (
          <div
            className="grid grid-cols-2 gap-1 rounded-lg bg-[#eef1e5] p-1 dark:bg-[#35402c]"
            role="group"
            aria-label="Visão das pendências"
          >
            {(
              [
                ["mine", "Minhas"],
                ["sector", "Do setor"],
              ] as const
            ).map(([value, label]) => (
              <Button
                key={value}
                type="button"
                className="min-h-11 text-[15px]"
                variant={draft.view === value ? "contextualSelected" : "ghost"}
                aria-pressed={draft.view === value}
                onClick={() => setDraft({ ...draft, view: value })}
              >
                {label}
              </Button>
            ))}
          </div>
        )}
        <Field name="Tipo">
          <select
            className={inputClass}
            value={draft.type ?? "all"}
            onChange={(event) =>
              setDraft({
                ...draft,
                type: event.target.value as NonNullable<
                  RequestQueueSelection["type"]
                >,
              })
            }
          >
            {Object.entries(pendingTypeLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field name="Etapa do pedido">
          <select
            className={inputClass}
            value={draft.filters.stage ?? ""}
            onChange={(event) =>
              change({ stage: event.target.value || undefined })
            }
          >
            <option value="">Todas as etapas</option>
            {requestStages(moduleSector ?? draft.sector).map((stage) => (
              <option key={stage}>{stage}</option>
            ))}
          </select>
        </Field>
        <Field name="Período">
          <select
            className={inputClass}
            value={period}
            onChange={(event) => {
              const value = event.target.value as PendingPeriod;
              setDraft({ ...draft, period: value });
              setError("");
              if (value === "custom")
                setSections((previous) => ({ ...previous, dates: true }));
            }}
          >
            {Object.entries(pendingPeriodLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <div className="min-w-0 border-t border-[#d7ddcd] dark:border-[#566149]">
          <Refinement
            label="Responsáveis"
            value={
              person?.name ??
              (draft.filters.person
                ? (draft.personLabel ?? "Selecionado")
                : "Todos")
            }
            icon={UsersRound}
            {...group("people")}
          >
            <Field name="Colaborador">
              <select
                className={inputClass}
                value={draft.filters.person ?? ""}
                onChange={(event) =>
                  change({
                    person: (event.target.value || undefined) as
                      Id<"operators"> | undefined,
                    role: event.target.value ? draft.filters.role : undefined,
                  })
                }
              >
                <option value="">Todos</option>
                {people.map(({ id, name, code }) => (
                  <option key={id} value={id}>
                    {name} · {code}
                  </option>
                ))}
              </select>
            </Field>
            {draft.filters.person && (
              <Field name="Participação">
                <select
                  className={inputClass}
                  value={draft.filters.role ?? "requester"}
                  onChange={(event) =>
                    change({
                      role: event.target.value as NonNullable<
                        RequestTrackingFilters["role"]
                      >,
                    })
                  }
                >
                  <option value="requester">Quem solicitou</option>
                  <option value="owner">Quem ficou responsável</option>
                  <option value="decider">Quem decidiu</option>
                </select>
              </Field>
            )}
          </Refinement>
          <Refinement
            label="Datas"
            value={
              draft.filters.date === "updated"
                ? "Última atualização"
                : period === "custom"
                  ? "Personalizado"
                  : "Da solicitação"
            }
            icon={CalendarDays}
            {...group("dates")}
          >
            <Field name="Considerar">
              <select
                className={inputClass}
                value={draft.filters.date ?? "sent"}
                onChange={(event) =>
                  change({
                    date:
                      event.target.value === "updated" ? "updated" : undefined,
                  })
                }
              >
                <option value="sent">Data da solicitação</option>
                <option value="updated">Última atualização</option>
              </select>
            </Field>
            {period === "custom" && (
              <div className="grid min-w-0 grid-cols-2 gap-2">
                <Field name="De">
                  <Input
                    type="date"
                    className={inputClass + " px-1 text-sm"}
                    value={draft.filters.from ?? ""}
                    max={draft.filters.through || undefined}
                    onChange={(event) =>
                      change({ from: event.target.value || undefined })
                    }
                  />
                </Field>
                <Field name="Até">
                  <Input
                    type="date"
                    className={inputClass + " px-1 text-sm"}
                    value={draft.filters.through ?? ""}
                    min={draft.filters.from || undefined}
                    onChange={(event) =>
                      change({ through: event.target.value || undefined })
                    }
                  />
                </Field>
              </div>
            )}
          </Refinement>
          {contextAvailable && (
            <Refinement
              label="Contexto"
              value={operationalUnitLabel(draft.unit)}
              icon={Building2}
              {...group("context")}
            >
              {units.length > 1 && (
                <Field name="Unidade">
                  <select
                    className={inputClass}
                    value={draft.unit}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        unit: event.target.value,
                        personLabel: undefined,
                        filters: {
                          ...draft.filters,
                          person: undefined,
                          role: undefined,
                        },
                      })
                    }
                  >
                    {units.map((unit) => (
                      <option value={unit} key={unit}>
                        {operationalUnitLabel(unit)}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              {!moduleSector ? (
                <Field name="Setor">
                  <select
                    className={inputClass}
                    value={draft.sector ?? ""}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        sector: event.target.value || undefined,
                        filters: { ...draft.filters, stage: undefined },
                      })
                    }
                  >
                    <option value="">Todos os setores</option>
                    {sectors.map((sector) => (
                      <option key={sector}>{sector}</option>
                    ))}
                  </select>
                </Field>
              ) : (
                <p className="flex justify-between gap-2 text-xs text-muted-foreground">
                  <span>Setor</span>
                  <span>{moduleSector}</span>
                </p>
              )}
            </Refinement>
          )}
          {status === "closed" && (
            <Refinement
              label="Resultado"
              value={
                (
                  {
                    applied: "Aplicadas",
                    rejected: "Recusadas",
                    corrected: "Correções concluídas",
                  } as const
                )[draft.filters.result!] ?? "Todos"
              }
              icon={ListChecks}
              {...group("result")}
            >
              <Field name="Resultado">
                <select
                  className={inputClass}
                  value={draft.filters.result ?? ""}
                  onChange={(event) =>
                    change({
                      result: (event.target.value ||
                        undefined) as RequestTrackingFilters["result"],
                    })
                  }
                >
                  <option value="">Todos os resultados</option>
                  <option value="applied">Aplicadas</option>
                  <option value="rejected">Recusadas</option>
                  <option value="corrected">Correções concluídas</option>
                </select>
              </Field>
            </Refinement>
          )}
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
      <footer className="sticky bottom-0 z-10 flex items-center gap-2 border-t border-[#d7ddcd] bg-[#fffefa] px-[13px] py-3 dark:border-[#566149] dark:bg-[#2a3025]">
        <Button
          type="button"
          variant="ghost"
          className="min-h-[46px] text-[15px] text-muted-foreground"
          onClick={() => {
            setDraft({
              ...defaults,
              unit: draft.unit,
              sector: moduleSector ?? draft.sector,
              view: canSeeSector ? draft.view : "mine",
              urgent: false,
              type: "all",
              period: "all",
              filters: {},
            });
            setSections({});
            setError("");
          }}
        >
          Limpar
        </Button>
        <Button
          type="submit"
          className="min-h-[46px] min-w-0 flex-1 text-[15px] font-semibold"
        >
          Aplicar filtros
        </Button>
      </footer>
    </form>
  );
}
