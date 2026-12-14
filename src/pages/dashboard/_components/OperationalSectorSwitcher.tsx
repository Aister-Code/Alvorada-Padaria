import { createContext, useContext, useId, useState, type ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Popover } from "radix-ui";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { catalogReadingTextClassName } from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { type getQuickSectors, type QuickSectorPage } from "../_lib/modules";
import {
  OperationalMenuHeader,
  operationalMenuRowClassName,
  operationalMenuSurfaceClassName,
} from "./OperationalMenuSection";
import { OperationalReadingSurface } from "./OperationalReadingSurface";

type Sector = ReturnType<typeof getQuickSectors>[number];
export type SectorSummaries = Partial<Record<QuickSectorPage, string>>;

const sectorDescriptions: Record<QuickSectorPage, string> = {
  delivery: "Pedidos para entrega",
  presencial: "Balcão",
  mesas: "Mapa de mesas",
  caixa: "Recebimentos",
  venda: "Novo pedido",
  estoque: "Lista de preços",
  entregas: "Entregas do turno",
};

// eslint-disable-next-line react-refresh/only-export-components -- The header and switcher share this navigation context.
export const OperationalSectorContext = createContext<{
  sectors: Sector[];
  active: QuickSectorPage;
  disabled: boolean;
  select: (page: QuickSectorPage) => void;
  summaries?: SectorSummaries;
  onSummaryChange?: (page: QuickSectorPage, summary: string) => void;
  embedded?: boolean;
} | null>(null);

function OperationalSectorBlock({ sector, summary, onSelect, current = false }: {
  sector: Sector;
  summary?: string;
  onSelect: () => void;
  current?: boolean;
}) {
  const { page, label, icon: Icon } = sector;
  const descriptionId = useId();
  return (
    <Button type="button" variant="ghost" aria-label={label} aria-describedby={descriptionId}
      aria-current={current ? "page" : undefined}
      className={cn(
        operationalMenuRowClassName,
        "gap-1.5 rounded-[9px] border border-border bg-[#fffdfa] px-2 dark:bg-[#252a21]",
        current && "border-[#a14330]/40 bg-[#f5e4d7] text-[#923a24] dark:bg-[#49342d] dark:text-[#f5b8a1]",
      )}
      onClick={onSelect}>
      <span className="grid size-[30px] shrink-0 place-items-center rounded-[7px] bg-[#e7ebdd] text-[#454d31] dark:bg-[#39442e] dark:text-[#dce6cc]">
        <Icon aria-hidden="true" className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block break-words font-bold", catalogReadingTextClassName)}>{label}</span>
        <span id={descriptionId} className="block break-words text-[length:calc(11px*var(--catalog-text-scale,1))] leading-tight text-muted-foreground">
          {summary ?? sectorDescriptions[page]}
        </span>
      </span>
      {current && <Check aria-hidden="true" className="size-4 shrink-0" />}
    </Button>
  );
}

export function OperationalSectorSwitcher({ title, children }: {
  title: string;
  children: ReactNode;
}) {
  const navigation = useContext(OperationalSectorContext);
  const [open, setOpen] = useState(false);
  if (!navigation || navigation.sectors.length < 2) return children;

  return (
    <Popover.Root open={open && !navigation.disabled} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          className="inline-flex min-h-11 max-w-full cursor-pointer items-center gap-1 rounded-md text-left text-inherit focus-visible:outline-2 focus-visible:outline-offset-1 disabled:cursor-default disabled:opacity-65"
          aria-label={`${title} · Trocar setor`}
          disabled={navigation.disabled}
        >
          {children}
          <ChevronDown aria-hidden="true" className="size-4! shrink-0" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content side="bottom" align="start" sideOffset={6} collisionPadding={8}
          className={cn("z-[180]", operationalMenuSurfaceClassName)} aria-label="Setores">
          <OperationalReadingSurface>
            <OperationalMenuHeader title="Setores" onClose={() => setOpen(false)} />
            <div className="grid grid-cols-2 gap-2 p-2">
              {navigation.sectors.map(sector => (
                <OperationalSectorBlock key={sector.page} sector={sector}
                  current={sector.page === navigation.active} summary={navigation.summaries?.[sector.page]}
                  onSelect={() => {
                    setOpen(false);
                    if (sector.page !== navigation.active) navigation.select(sector.page);
                  }} />
              ))}
            </div>
          </OperationalReadingSurface>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
