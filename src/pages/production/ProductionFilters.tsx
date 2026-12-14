import { useState } from "react";
import { Popover } from "radix-ui";
import { SlidersHorizontal } from "lucide-react";
import type { ProductionStation } from "@/convex/production/contracts";
import { stationNames } from "@/convex/production/contracts";
import type {
  ProductionOrigin,
  ProductionViewStation,
} from "@/convex/production/board";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { HeaderSurfaceCloseButton } from "../catalog/_components/HeaderSurfaceCloseButton";
import { catalogContactFieldClassName } from "../catalog/_components/CatalogContactFields";

export type ProductionFilterValue = {
  station: ProductionViewStation;
  origin: ProductionOrigin | "all";
  state: "pending" | "in_progress" | "all";
};
const productionOriginNames = {
  all: "Todas as origens",
  delivery: "Delivery",
  counter: "Balcão",
  table: "Mesas",
};
const productionStateNames = {
  all: "Todas as situações",
  pending: "Aguardando início",
  in_progress: "Em preparo",
};

export function ProductionFilterSummary({
  value,
}: {
  value: ProductionFilterValue;
}) {
  if (
    value.station === "all" &&
    value.origin === "all" &&
    value.state === "all"
  )
    return null;
  return (
    <p
      role="status"
      className="text-sm font-semibold text-[#515735] dark:text-[#c6cf9a]"
    >
      {[
        value.station !== "all" ? stationNames[value.station] : null,
        value.origin !== "all" ? productionOriginNames[value.origin] : null,
        value.state !== "all" ? productionStateNames[value.state] : null,
      ]
        .filter(Boolean)
        .join(" · ")}
    </p>
  );
}

export function ProductionFilters({
  value,
  stations,
  onChange,
  disabled = false,
  triggerClassName,
}: {
  value: ProductionFilterValue;
  stations: ProductionStation[];
  onChange: (value: ProductionFilterValue) => void;
  disabled?: boolean;
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const count =
    Number(value.station !== "all") +
    Number(value.origin !== "all") +
    Number(value.state !== "all");
  const fieldClassName = `${catalogContactFieldClassName} min-h-12 w-full min-w-0 pr-8 font-semibold`;
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button
          variant="outline"
          disabled={disabled}
          className={cn(
            "relative h-12 w-12 shrink-0 rounded-[14px] px-0",
            triggerClassName,
          )}
          aria-label={
            count
              ? `Filtrar produção · ${count} filtros ativos`
              : "Filtrar produção"
          }
        >
          <SlidersHorizontal aria-hidden="true" className="size-5" />
          {count > 0 && (
            <span
              aria-hidden="true"
              className="absolute -right-1 -top-1 flex min-h-5 min-w-5 items-center justify-center rounded-full bg-[#f04a2a] px-1 text-xs font-bold text-white"
            >
              {count}
            </span>
          )}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          aria-label="Filtros de produção"
          className="z-[70] max-h-[var(--radix-popover-content-available-height)] w-[min(24rem,calc(100vw-24px))] overflow-y-auto rounded-2xl border border-[#ded9cf] bg-[#fffdfa] p-3 text-[#27251f] shadow-xl dark:border-white/15 dark:bg-[#171712] dark:text-[#f4eee4]"
        >
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-border pb-2">
            <h2 className="text-lg font-extrabold">Filtrar produção</h2>
            <HeaderSurfaceCloseButton onClose={() => setOpen(false)} />
          </div>
          <div className="space-y-3">
            <label className="block space-y-1 font-semibold">
              <span>Posto</span>
              <select
                aria-label="Posto de produção"
                value={value.station}
                className={fieldClassName}
                onChange={(e) =>
                  onChange({
                    ...value,
                    station: e.target.value as ProductionViewStation,
                  })
                }
              >
                <option value="all">Todos os postos</option>
                {stations
                  .filter((s) => s !== "separacao")
                  .map((s) => (
                    <option key={s} value={s}>
                      {stationNames[s]}
                    </option>
                  ))}
              </select>
            </label>
            <label className="block space-y-1 font-semibold">
              <span>Origem</span>
              <select
                aria-label="Origem do pedido"
                value={value.origin}
                className={fieldClassName}
                onChange={(e) =>
                  onChange({
                    ...value,
                    origin: e.target.value as ProductionFilterValue["origin"],
                  })
                }
              >
                {Object.entries(productionOriginNames).map(([key, name]) => (
                  <option key={key} value={key}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 font-semibold">
              <span>Situação</span>
              <select
                aria-label="Situação do preparo"
                value={value.state}
                className={fieldClassName}
                onChange={(e) =>
                  onChange({
                    ...value,
                    state: e.target.value as ProductionFilterValue["state"],
                  })
                }
              >
                {Object.entries(productionStateNames).map(([key, name]) => (
                  <option key={key} value={key}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-wrap gap-2 border-t border-border pt-3">
              <Button
                variant="outline"
                className="min-h-12 flex-1"
                disabled={!count}
                onClick={() =>
                  onChange({ station: "all", origin: "all", state: "all" })
                }
              >
                Limpar filtros
              </Button>
              <Button
                className="min-h-12 flex-1"
                onClick={() => setOpen(false)}
              >
                Ver produção
              </Button>
            </div>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
