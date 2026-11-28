import { isManagerRole } from "@/convex/auth/rolePermissions";
import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useOperatorAccess } from "@/auth/sessionCredential";
import {
  issueOriginLabels,
  type IssueOrigin,
} from "@/convex/catalog/managerIssueContracts";
import {
  catalogSectionTitleClassName,
  catalogProductDescriptionToneClassName,
} from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ProductRowEditor } from "@/pages/price-list/ProductRowEditor";
import { withApprovedCatalogImages } from "@/pages/catalog/_components/catalogProductImages";

type Filters = {
  origin: string;
  from: string;
  to: string;
  collaborator: string;
};
const emptyFilters: Filters = {
  origin: "all",
  from: "",
  to: "",
  collaborator: "all",
};
const displayDate = (date: string) =>
  date ? date.split("-").reverse().join("/") : "Data não informada";
function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { id: string; name: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="min-w-0 space-y-1 text-sm font-semibold">
      {label}
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label={label} className="min-h-11 w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todos</SelectItem>
          {options.map((option) => (
            <SelectItem value={option.id} key={option.id}>
              {option.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  );
}
export function CatalogObservations({ open }: { open: boolean }) {
  const { credential, operator } = useOperatorAccess();
  const authorized =
    isManagerRole(operator?.role) &&
    Boolean(
      operator?.units.includes("matriz") || operator?.units.includes("*"),
    );
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [pagination, setPagination] = useState<{
    owner: string;
    cursors: (string | null)[];
  }>({ owner: "", cursors: [null] });
  const owner = credential + ":" + JSON.stringify(filters);
  const cursors = pagination.owner === owner ? pagination.cursors : [null];
  const invalidPeriod = Boolean(
    filters.from && filters.to && filters.from > filters.to,
  );
  const accessArgs =
    open && authorized && credential ? { credential, unit: "matriz" } : "skip";
  const managed = withApprovedCatalogImages(
    useQuery(api.catalog.products.listForManagement, accessArgs),
  );
  const categories = useQuery(
    api.catalog.list.listCategories,
    accessArgs === "skip" ? "skip" : {},
  );
  const result = useQuery(
    api.catalog.bag.observations,
    accessArgs !== "skip" && !invalidPeriod
      ? {
          ...accessArgs,
          paginationOpts: { cursor: cursors.at(-1) ?? null, numItems: 20 },
          filters: {
            ...(filters.origin !== "all"
              ? { origin: filters.origin as IssueOrigin }
              : {}),
            ...(filters.from ? { from: filters.from } : {}),
            ...(filters.to ? { to: filters.to } : {}),
            ...(filters.collaborator !== "all"
              ? { collaborator: filters.collaborator }
              : {}),
          },
        }
      : "skip",
  );
  const changeFilter = (patch: Partial<Filters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setPagination({ owner: "", cursors: [null] });
  };
  if (!authorized) return null;
  const groups = Object.keys(issueOriginLabels).flatMap((origin) => {
    const blocks = new Map<
      string,
      {
        date: string;
        collaborator: string;
        rows: {
          row: NonNullable<typeof result>["page"][number];
          notes: string[];
        }[];
      }
    >();
    for (const row of result?.page ?? [])
      for (const issue of row.issues.filter(
        (issue) => issue.origin === origin,
      )) {
        const key = issue.date + ":" + issue.collaboratorId;
        const block = blocks.get(key) ?? {
          date: issue.date,
          collaborator: issue.collaborator,
          rows: [],
        };
        const item = block.rows.find(
          (item) => item.row.productKey === row.productKey,
        );
        if (item) item.notes.push(issue.note);
        else block.rows.push({ row, notes: [issue.note] });
        blocks.set(key, block);
      }
    return blocks.size
      ? [
          {
            origin: origin as IssueOrigin,
            blocks: [...blocks].sort(
              (a, b) =>
                b[1].date.localeCompare(a[1].date) ||
                a[1].collaborator.localeCompare(b[1].collaborator, "pt-BR"),
            ),
          },
        ]
      : [];
  });
  return (
    <section aria-label="Observações do cardápio" className="min-w-0">
      <p className={catalogSectionTitleClassName}>Observações do cardápio</p>
      <div className="mt-3 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
        <FilterSelect
          label="Origem da pendência"
          value={filters.origin}
          options={Object.entries(issueOriginLabels).map(([id, name]) => ({
            id,
            name,
          }))}
          onChange={(origin) => changeFilter({ origin })}
        />
        <FilterSelect
          label="Colaborador"
          value={filters.collaborator}
          options={result?.collaborators ?? []}
          onChange={(collaborator) => changeFilter({ collaborator })}
        />
        <label className="min-w-0 space-y-1 text-sm font-semibold">
          De
          <Input
            aria-label="Data inicial"
            type="date"
            className="min-h-11 min-w-0 w-full"
            value={filters.from}
            onChange={(event) => changeFilter({ from: event.target.value })}
          />
        </label>
        <label className="min-w-0 space-y-1 text-sm font-semibold">
          Até
          <Input
            aria-label="Data final"
            type="date"
            className="min-h-11 min-w-0 w-full"
            value={filters.to}
            onChange={(event) => changeFilter({ to: event.target.value })}
          />
        </label>
        <Button
          variant="outline"
          className="min-h-11 sm:col-span-2"
          onClick={() => {
            setFilters(emptyFilters);
            setPagination({ owner: "", cursors: [null] });
          }}
        >
          Limpar filtros
        </Button>
      </div>
      <div className="mt-4 space-y-4">
        {invalidPeriod ? (
          <p role="alert" className="text-sm text-destructive">
            A data final deve ser igual ou posterior à inicial.
          </p>
        ) : result === undefined ? (
          <p className={catalogProductDescriptionToneClassName}>Carregando…</p>
        ) : !result.page.length ? (
          <p className={catalogProductDescriptionToneClassName}>
            Nenhuma pendência com estes filtros.
          </p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              {result.total}{" "}
              {result.total === 1
                ? "produto com pendências"
                : "produtos com pendências"}
            </p>
            {groups.map((group) => (
              <section
                key={group.origin}
                aria-label={"Pendências de " + issueOriginLabels[group.origin]}
                className="space-y-3"
              >
                <h3 className={catalogSectionTitleClassName}>
                  {issueOriginLabels[group.origin]}
                </h3>
                {group.blocks.map(([key, block]) => (
                  <div key={key} className="space-y-2">
                    <p className="text-sm font-semibold text-muted-foreground">
                      {displayDate(block.date)} · {block.collaborator}
                    </p>
                    {block.rows.map(({ row, notes }) => {
                      const product = managed?.find(
                        (product) => product._id === row.productId,
                      );
                      return (
                        <div
                          key={row.productKey}
                          className="min-w-0 rounded-[14px] border border-[#e6dfd5] bg-white px-4 py-3 dark:border-white/10 dark:bg-[#181816]"
                        >
                          <p className="break-words font-bold">{row.name}</p>
                          {notes.map((note) => (
                            <p
                              key={note}
                              className={
                                "break-words " +
                                catalogProductDescriptionToneClassName
                              }
                            >
                              {note}
                            </p>
                          ))}
                          {product && categories && credential && (
                            <div className="mt-3">
                              <ProductRowEditor
                                product={product}
                                categories={categories}
                                credential={credential}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </section>
            ))}
          </>
        )}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="min-h-11 rounded-[12px] font-bold"
            disabled={invalidPeriod || cursors.length < 2 || !result}
            onClick={() =>
              setPagination({ owner, cursors: cursors.slice(0, -1) })
            }
          >
            Anterior
          </Button>
          <Button
            variant="outline"
            className="min-h-11 rounded-[12px] font-bold"
            disabled={invalidPeriod || !result || result.isDone}
            onClick={() => {
              if (result && !result.isDone)
                setPagination({
                  owner,
                  cursors: [...cursors, result.continueCursor],
                });
            }}
          >
            Próxima
          </Button>
        </div>
      </div>
    </section>
  );
}
