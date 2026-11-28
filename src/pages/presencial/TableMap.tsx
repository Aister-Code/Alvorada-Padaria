/* eslint-disable react-refresh/only-export-components -- The table map and its detail heading share the same group identity. */
import { Button } from "@/components/ui/button";
import type { OrderQueueView } from "../catalog/_components/OrderQueueLayout";
import { catalogProductDescriptionToneClassName } from "../catalog/_components/CatalogChoicePrimitives";
import type { OrderCardSummary } from "@/convex/operations/orderCardContracts";
import { formatCheckoutMoney } from "../catalog/_components/checkoutPayment";

type Account = {
  tableKey: string;
  total?: number;
  cardSummary?: Pick<OrderCardSummary, "payment">;
};
const areaLabel = (key: string) =>
  key.startsWith("salao:") ? "Salão" : "Calçada";
export function tableGroupLabel(keys: string[]) {
  return keys
    .map((key) => `Mesa ${key.split(":")[1]} · ${areaLabel(key)}`)
    .join(" + ");
}

/** One map of physical tables. Filtering never changes the occupancy source. */
export function TableMap({
  groups,
  accounts,
  matchingKeys,
  search = "",
  layout = "grid",
  onSelect,
  selection,
  onSelectionChange,
}: {
  groups: string[][];
  accounts: readonly Account[];
  matchingKeys?: string[];
  search?: string;
  layout?: OrderQueueView;
  onSelect: (key: string) => void;
  selection: { area: string; filter: string };
  onSelectionChange: (selection: { area: string; filter: string }) => void;
}) {
  const { area: chosenArea, filter } = selection;
  const areas = ["salao", "calcada"].filter((area) =>
    groups.some((keys) => keys.some((key) => key.startsWith(`${area}:`))),
  );
  const area = areas.includes(chosenArea) ? chosenArea : areas[0];
  const term = search
    .trim()
    .toLocaleLowerCase("pt-BR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  const numeric = /^(?:mesa\s*)?0*(\d+)$/.exec(term)?.[1];
  const rows = groups.flatMap((keys) => {
    if (!keys.some((key) => key.startsWith(`${area}:`))) return [];
    const tableAccounts = accounts.filter((account) =>
      keys.includes(account.tableKey),
    );
    const count = tableAccounts.length;
    const amounts = tableAccounts.map(
      (account) =>
        account.cardSummary?.payment?.balanceCents ??
        (account.total === undefined
          ? undefined
          : Math.round(account.total * 100)),
    );
    const balance = amounts.every((amount) => amount !== undefined)
      ? amounts.reduce<number>((sum, amount) => sum + (amount ?? 0), 0)
      : undefined;
    if (
      (filter === "free" && count > 0) ||
      (filter === "occupied" && count === 0)
    )
      return [];
    if (
      term &&
      !keys.some(
        (key) =>
          matchingKeys?.includes(key) ||
          (numeric !== undefined &&
            Number(key.split(":")[1]) === Number(numeric)),
      )
    )
      return [];
    return [{ keys, count, balance }];
  });
  if (!groups.length)
    return (
      <p className={catalogProductDescriptionToneClassName}>
        Nenhuma mesa ativa. O gerente pode ativar e agrupar as mesas.
      </p>
    );
  return (
    <section aria-label="Mapa de mesas" className="min-w-0 space-y-4">
      <div
        className="flex flex-wrap items-center gap-5"
        role="group"
        aria-label="Área das mesas"
      >
        {areas.map((value) => (
          <Button
            key={value}
            type="button"
            variant={area === value ? "contextual" : "ghost"}
            aria-pressed={area === value}
            onClick={() => onSelectionChange({ ...selection, area: value })}
            className="min-h-11 rounded-xl px-3 text-[length:calc(13px*var(--catalog-text-scale,1))] font-medium"
          >
            {value === "salao" ? "Salão" : "Calçada"}
          </Button>
        ))}
      </div>
      <div
        className="flex flex-wrap gap-1.5"
        role="group"
        aria-label="Situação das mesas"
      >
        {[
          ["all", "Todas"],
          ["free", "Livres"],
          ["occupied", "Ocupadas"],
        ].map(([value, label]) => (
          <Button
            key={value}
            type="button"
            variant={filter === value ? "contextual" : "ghost"}
            aria-pressed={filter === value}
            onClick={() => onSelectionChange({ ...selection, filter: value })}
            className="min-h-11 rounded-xl px-3 text-[length:calc(13px*var(--catalog-text-scale,1))] font-medium"
          >
            {label}
          </Button>
        ))}
      </div>
      <div
        data-table-map-grid
        className={`grid min-w-0 gap-3 ${layout === "grid" ? "grid-cols-2" : "grid-cols-1"}`}
      >
        {rows.map(({ keys, count, balance }) => (
          <Button
            key={keys.join("+")}
            type="button"
            variant="ghost"
            data-table-map-status={count ? "occupied" : "free"}
            aria-label={`${tableGroupLabel(keys)}, ${count ? `ocupada, ${count} ${count === 1 ? "conta" : "contas"}` : "livre"}`}
            onClick={() => onSelect(keys[0])}
            className={`h-auto min-w-0 items-start gap-1.5 whitespace-normal rounded-[16px] border-[1.5px] border-[#c8d0c1] p-4 text-left dark:border-[#48534b] ${count ? "bg-[#e9edde] dark:bg-[#353e39]" : "bg-card"} ${layout === "grid" ? "min-h-[113px] flex-col" : "min-h-[80px] flex-row items-center gap-4"}`}
          >
            <strong className="block min-w-0 break-words text-[length:calc(22px*var(--catalog-text-scale,1))] leading-tight font-extrabold tabular-nums">
              {keys.length > 1 ? "Mesas" : "Mesa"}{" "}
              {keys.map((key) => Number(key.split(":")[1])).join(" + ")}
            </strong>
            <span
              className={`block min-w-0 ${layout === "list" ? "ml-auto" : ""}`}
            >
              <span
                className={`block text-[length:calc(13px*var(--catalog-text-scale,1))] font-medium ${count ? catalogProductDescriptionToneClassName : "text-[#35563b] dark:text-[#c1dfc0]"}`}
              >
                {count ? "Ocupada" : "Livre"}
                {count > 0 && (
                  <>
                    {" "}
                    · {count} {count === 1 ? "ficha" : "fichas"}
                  </>
                )}
              </span>
              {count > 0 && balance !== undefined && (
                <span
                  className={`mt-1 block text-[length:calc(13px*var(--catalog-text-scale,1))] font-medium tabular-nums ${catalogProductDescriptionToneClassName}`}
                >
                  {formatCheckoutMoney(balance)}
                </span>
              )}
              {keys.some((key) => !key.startsWith(`${area}:`)) && (
                <span className="block text-sm text-muted-foreground">
                  Salão + Calçada
                </span>
              )}
            </span>
          </Button>
        ))}
      </div>
      {rows.length === 0 && (
        <p role="status" className={catalogProductDescriptionToneClassName}>
          {search && matchingKeys === undefined && numeric === undefined
            ? "Pesquisando mesas..."
            : "Nenhuma mesa nesta seleção."}
        </p>
      )}
    </section>
  );
}
