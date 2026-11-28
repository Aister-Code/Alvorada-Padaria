import { useId, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { ChevronRight, Plus, SlidersHorizontal, Search } from "lucide-react";
import { toast } from "@/components/providers/operationToast";
import { api } from "@/convex/_generated/api";
import type { AttentionIssue } from "@/convex/catalog/managerIssues";
import {
  attentionAreaLabels,
  attentionPriorityLabels,
  issueOriginLabels,
  attentionStatusLabels,
  attentionError as issueError,
  type AttentionArea,
  type AttentionPriority,
} from "@/convex/catalog/managerIssueContracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { withApprovedCatalogImages } from "@/pages/catalog/_components/catalogProductImages";
import { OperationalDialog } from "./OperationalDialog";
import { ManagerIssueDetail } from "./ManagerIssueDetail";
import {
  ManagerFilterSelect,
  ManagerSectorHeading,
  ManagerStatusNavigation,
  SelectItem,
  type AttentionView,
} from "./ManagerIssuePrimitives";
import type { InterfaceScale } from "./InterfaceScalePopover";

const emptyFilters = {
  area: "all",
  search: "",
  type: "all",
  from: "",
  to: "",
  collaborator: "all",
};
type Filters = typeof emptyFilters;
const typeLabel = (type: string) =>
  issueOriginLabels[type as keyof typeof issueOriginLabels] ??
  (type === "pin"
    ? "Solicitação de PIN"
    : type === "manual"
      ? "Apontamento manual"
      : type);
export function ManagerIssuesPanel({
  open,
  credential,
  unit,
  units,
  onUnitChange,
  onBusyChange,
  scale,
}: {
  open: boolean;
  credential: string;
  unit: string;
  units: string[];
  onUnitChange: (unit: string) => void;
  onBusyChange: (busy: boolean) => void;
  scale?: InterfaceScale;
}) {
  const [view, setView] = useState<AttentionView>("open");
  const [filters, setFilters] = useState(emptyFilters);
  const [filterOpen, setFilterOpen] = useState(false);
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const [selected, setSelected] = useState<AttentionIssue | null>(null);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState({
    title: "",
    note: "",
    area: "catalogo" as AttentionArea,
    priority: "decision" as AttentionPriority,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const formId = useId();
  const create = useMutation(api.catalog.managerIssues.create);
  const invalidPeriod = Boolean(
    filters.from && filters.to && filters.from > filters.to,
  );
  const result = useQuery(
    api.catalog.managerIssues.list,
    open && !invalidPeriod
      ? {
          credential,
          unit,
          paginationOpts: {
            cursor: cursors.at(-1) ?? null,
            numItems: filters.area === "all" ? 3 : 20,
          },
          filters: {
            state: view,
            ...(filters.area !== "all"
              ? { area: filters.area as AttentionArea }
              : {}),
            ...(filters.search ? { search: filters.search } : {}),
            ...(filters.type !== "all" ? { type: filters.type } : {}),
            ...(filters.from ? { from: filters.from } : {}),
            ...(filters.to ? { to: filters.to } : {}),
            ...(filters.collaborator !== "all"
              ? { collaborator: filters.collaborator }
              : {}),
          },
        }
      : "skip",
  );
  const management = useQuery(
    api.catalog.products.listForManagement,
    open && unit === "matriz" ? { credential, unit } : "skip",
  );
  const products = withApprovedCatalogImages(management);
  const categories =
    useQuery(
      api.catalog.list.listCategories,
      open && unit === "matriz" ? {} : "skip",
    ) ?? [];
  const update = (patch: Partial<Filters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setCursors([null]);
  };
  const setSaving = (value: boolean) => {
    setBusy(value);
    onBusyChange(value);
  };
  const areas = Object.keys(attentionAreaLabels) as AttentionArea[];
  async function saveNew(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setSaving(true);
    setError("");
    try {
      await create({ credential, unit, ...draft });
      setCreating(false);
      setDraft({ title: "", note: "", area: "catalogo", priority: "decision" });
      setView("open");
      setCursors([null]);
      toast.success("Pendência registrada.");
    } catch (err) {
      setError(issueError(err));
    } finally {
      setSaving(false);
    }
  }
  return (
    <section aria-label="Pendências por área" className="space-y-4">
      <ManagerStatusNavigation
        value={view}
        counts={result?.counts}
        onChange={(state) => {
          setView(state);
          setCursors([null]);
        }}
      />
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted-foreground"
        />
        <Input
          aria-label="Buscar pendência"
          value={filters.search}
          placeholder="Buscar produto ou problema"
          className="min-h-11 pl-9"
          onChange={(e) => update({ search: e.target.value })}
        />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
        <ManagerFilterSelect
          label="Área"
          value={filters.area}
          onChange={(area) => update({ area })}
        >
          <SelectItem value="all">Todas as áreas</SelectItem>
          {areas.map((area) => (
            <SelectItem key={area} value={area}>
              {attentionAreaLabels[area]}
            </SelectItem>
          ))}
        </ManagerFilterSelect>
        <Button
          variant="outline"
          className="min-h-11"
          aria-expanded={filterOpen}
          aria-controls="attention-filters"
          onClick={() => setFilterOpen(!filterOpen)}
        >
          <SlidersHorizontal className="size-4" />
          Filtros
        </Button>
      </div>
      {filterOpen && (
        <div
          id="attention-filters"
          className="grid grid-cols-1 gap-3 rounded-xl border border-border/60 bg-background p-3 sm:grid-cols-2"
        >
          <ManagerFilterSelect
            label="Tipo de pendência"
            value={filters.type}
            onChange={(type) => update({ type })}
          >
            <SelectItem value="all">Todos os tipos</SelectItem>
            {(result?.types ?? []).map((type) => (
              <SelectItem key={type} value={type}>
                {typeLabel(type)}
              </SelectItem>
            ))}
          </ManagerFilterSelect>
          <ManagerFilterSelect
            label="Colaborador"
            value={filters.collaborator}
            onChange={(collaborator) => update({ collaborator })}
          >
            <SelectItem value="all">Todos os colaboradores</SelectItem>
            {(result?.collaborators ?? []).map((person) => (
              <SelectItem key={person.id} value={person.id}>
                {person.name}
              </SelectItem>
            ))}
          </ManagerFilterSelect>
          <label className="space-y-1 text-sm font-semibold">
            Data inicial
            <Input
              type="date"
              value={filters.from}
              onChange={(e) => update({ from: e.target.value })}
            />
          </label>
          <label className="space-y-1 text-sm font-semibold">
            Data final
            <Input
              type="date"
              value={filters.to}
              onChange={(e) => update({ to: e.target.value })}
            />
          </label>
          <ManagerFilterSelect
            label="Unidade"
            value={unit}
            onChange={(next) => {
              onUnitChange(next);
              setCursors([null]);
            }}
          >
            {units.map((value) => (
              <SelectItem key={value} value={value}>
                {value === "matriz" ? "Matriz" : value}
              </SelectItem>
            ))}
          </ManagerFilterSelect>
          <Button
            variant="ghost"
            className="min-h-11 self-end"
            onClick={() => {
              setFilters(emptyFilters);
              setCursors([null]);
            }}
          >
            Limpar filtros
          </Button>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {result
            ? result.total + (result.total === 1 ? " pendência" : " pendências")
            : "Carregando…"}
        </p>
        <Button
          variant="ghost"
          className="min-h-11"
          onClick={() => {
            setCreating(true);
            setError("");
          }}
        >
          <Plus className="size-4" />
          Nova pendência
        </Button>
      </div>
      {invalidPeriod ? (
        <p role="alert" className="text-sm text-destructive">
          A data final deve ser igual ou posterior à data inicial.
        </p>
      ) : result && result.total === 0 ? (
        <p className="rounded-xl border border-border/50 p-4 text-sm text-muted-foreground">
          Nenhuma pendência nesta situação com os filtros selecionados.
        </p>
      ) : (
        areas.map((area) => {
          const groups =
            result?.page.filter((group) => group.area === area) ?? [];
          if (!groups.length) return null;
          return (
            <section
              key={area}
              aria-label={attentionAreaLabels[area]}
              className="space-y-2"
            >
              <ManagerSectorHeading
                area={area}
                count={
                  result?.areaCounts?.[area] ??
                  groups.reduce(
                    (count, group) => count + group.issues.length,
                    0,
                  )
                }
              />
              {groups.map((group) => (
                <article
                  key={group.key}
                  className="overflow-hidden rounded-[14px] border border-[#e6dfd5] bg-white dark:border-white/10 dark:bg-[#181816]"
                >
                  <h3 className="break-words px-3 pt-3 text-sm font-bold">
                    {group.title}
                  </h3>
                  <div className="divide-y divide-border/40">
                    {group.issues.map((issue) => (
                      <Button
                        key={issue.key + issue.status}
                        variant="ghost"
                        aria-label={"Abrir " + issue.title + ": " + issue.note}
                        className="h-auto min-h-16 w-full justify-between gap-3 whitespace-normal rounded-none px-3 py-3 text-left font-normal"
                        onClick={() => setSelected(issue)}
                      >
                        <span className="min-w-0 space-y-1">
                          <span
                            className={
                              "block text-xs font-semibold " +
                              (issue.priority === "blocking" &&
                              view !== "history"
                                ? "text-[#9c452d] dark:text-[#f3c4a2]"
                                : "text-muted-foreground")
                            }
                          >
                            {view === "history"
                              ? attentionStatusLabels[issue.status]
                              : attentionPriorityLabels[issue.priority]}
                          </span>
                          <span className="block break-words text-sm leading-relaxed">
                            {issue.note}
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {issue.date.split("-").reverse().join("/")} ·{" "}
                            {issue.collaborator}
                          </span>
                        </span>
                        <ChevronRight
                          aria-hidden
                          className="size-4 shrink-0 text-muted-foreground"
                        />
                      </Button>
                    ))}
                  </div>
                </article>
              ))}
              {filters.area === "all" &&
                (result?.areaCounts?.[area] ?? 0) >
                  groups.reduce(
                    (count, group) => count + group.issues.length,
                    0,
                  ) && (
                  <Button
                    variant="ghost"
                    className="min-h-11 w-full"
                    onClick={() => update({ area })}
                  >
                    Ver todas de {attentionAreaLabels[area]}
                    <ChevronRight aria-hidden className="size-4" />
                  </Button>
                )}
            </section>
          );
        })
      )}
      {result &&
        filters.area !== "all" &&
        (cursors.length > 1 || !result.isDone) && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="min-h-11 flex-1"
              disabled={cursors.length === 1}
              onClick={() => setCursors((c) => c.slice(0, -1))}
            >
              Anterior
            </Button>
            <Button
              variant="outline"
              className="min-h-11 flex-1"
              disabled={result.isDone}
              onClick={() => setCursors((c) => [...c, result.continueCursor])}
            >
              Próxima
            </Button>
          </div>
        )}
      {selected && (
        <ManagerIssueDetail
          key={selected.key}
          issue={selected}
          credential={credential}
          unit={unit}
          product={products?.find(
            (product) => product._id === selected.productId,
          )}
          categories={categories}
          onClose={() => setSelected(null)}
          onBusyChange={setSaving}
          scale={scale}
        />
      )}
      <OperationalDialog
        open={creating}
        title="Nova pendência"
        onClose={() => {
          if (!busy) setCreating(false);
        }}
        busy={busy}
        scale={scale}
        footer={
          <Button
            type="submit"
            form={formId}
            disabled={busy || !draft.title.trim() || !draft.note.trim()}
            className="min-h-11 w-full"
          >
            {busy ? "Salvando…" : "Registrar pendência"}
          </Button>
        }
      >
        <form
          id={formId}
          onSubmit={(e) => void saveNew(e)}
          className="space-y-3"
        >
          <ManagerFilterSelect
            label="Área da pendência"
            value={draft.area}
            onChange={(area) =>
              setDraft((d) => ({ ...d, area: area as AttentionArea }))
            }
          >
            {areas.map((area) => (
              <SelectItem key={area} value={area}>
                {attentionAreaLabels[area]}
              </SelectItem>
            ))}
          </ManagerFilterSelect>
          <ManagerFilterSelect
            label="Prioridade"
            value={draft.priority}
            onChange={(priority) =>
              setDraft((d) => ({
                ...d,
                priority: priority as AttentionPriority,
              }))
            }
          >
            {Object.entries(attentionPriorityLabels).map(([key, label]) => (
              <SelectItem key={key} value={key}>
                {label}
              </SelectItem>
            ))}
          </ManagerFilterSelect>
          <label className="block space-y-1 text-sm font-semibold">
            Título
            <Input
              required
              maxLength={200}
              disabled={busy}
              value={draft.title}
              onChange={(e) =>
                setDraft((d) => ({ ...d, title: e.target.value }))
              }
            />
          </label>
          <label className="block space-y-1 text-sm font-semibold">
            Problema
            <Textarea
              required
              maxLength={2000}
              disabled={busy}
              value={draft.note}
              onChange={(e) =>
                setDraft((d) => ({ ...d, note: e.target.value }))
              }
            />
          </label>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </form>
      </OperationalDialog>
    </section>
  );
}
