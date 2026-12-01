import { createContext, useContext, useMemo, useState } from "react";
import { useQueries } from "convex/react";
import { Check, ChevronDown, ChevronRight, ClipboardList, ShieldCheck } from "lucide-react";
import { Popover } from "radix-ui";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { WorkMode } from "../_lib/modules";
import { operationalUnitLabel } from "../_lib/unitLabel";
import { ProductionAssignments } from "../usuarios/_components/ProductionAssignments";
import { OperationalDialog } from "./OperationalDialog";
import {
  OperationalMenuHeader,
  OperationalMenuSection,
  operationalMenuRowClassName,
  operationalMenuSurfaceClassName,
} from "./OperationalMenuSection";
import { OperationalRequestsIcon } from "./OperationalRequestNavigation";
import { OperationalReadingSurface } from "./OperationalReadingSurface";
import type { OperationalSectorAccess } from "./OperationalHome";

type WorkSwitch = {
  credential: string;
  name: string;
  unit: string;
  modes: WorkMode[];
  active?: WorkMode;
  page: string;
  canManage: boolean;
  disabled: boolean;
  select: (mode: WorkMode["id"], alternate?: boolean) => void;
  openAuthorizations: () => void;
  quickAccess?: OperationalSectorAccess;
};

export const WorkModeContext = createContext<WorkSwitch | null>(null);

export function SoloShiftBadge({ active = true, inHome = false }: { active?: boolean; inHome?: boolean } = {}) {
  return (
    <span className={cn(
      "inline-block max-w-full rounded-full px-1.5 text-[10px] font-semibold leading-4",
      inHome ? "shrink-0 border whitespace-nowrap" : "whitespace-normal",
      active ? "border-transparent bg-[#ebefd8] text-[#3b4526]" : "border-[#e9e8d9]/45 bg-white/5 text-[#e5e3d6]",
    )} data-solo-shift={active ? "active" : "inactive"}>
      {inHome ? <>
        <span aria-hidden="true">Multitarefas</span>
        <span className="sr-only">{active ? "Multitarefas ativa" : "Multitarefas inativa"}</span>
      </> : "Multitarefa Ativa"}
    </span>
  );
}

export function WorkModeRows({ close }: { close: () => void }) {
  const work = useContext(WorkModeContext);
  const credential = work?.credential;
  const unit = work?.unit;
  const modes = work?.modes;
  const requests = useMemo(() => {
    if (!credential || !unit || !modes) return {};
    return Object.fromEntries(modes.flatMap(({ id, queue }) => queue ? [[id, {
      query: api.administration.central.pendingQueue,
      args: { credential, unit, homeModule: queue, view: "mine" as const, filters: { status: "active" as const } },
    }]] : []));
  }, [credential, unit, modes]);
  const summaries = useQueries(requests);
  if (!work) return null;
  const quickAccess = work.quickAccess;

  return (
    <>
    {quickAccess && quickAccess.sectors.length > 0 && (
      <OperationalMenuSection title="Acesso rápido">
        {quickAccess.sectors.map(({ page, label, icon: Icon }) => (
          <Button key={page} type="button" variant="ghost" disabled={work.disabled}
            aria-current={quickAccess.selected === page ? "page" : undefined}
            className={operationalMenuRowClassName}
            onClick={() => { quickAccess.onSelect(page); close(); }}>
            <Icon aria-hidden="true" className="size-5 shrink-0" />
            {label}
          </Button>
        ))}
      </OperationalMenuSection>
    )}
    <OperationalMenuSection title="Trocar função">
      {work.modes.map(({ id, label, description, icon: Icon, page, alternate }) => {
        const current = work.active?.id === id || (!work.active && page === "dashboard");
        const result = summaries[id];
        const count: number = result instanceof Error ? 0 : result?.openCount ?? 0;
        return (
          <div key={id}>
            <Button type="button" variant="ghost" disabled={work.disabled}
              aria-pressed={current}
              className={cn(operationalMenuRowClassName, "min-h-12", current && "bg-[#e7ebda] text-[#414829] dark:bg-[#39452f] dark:text-[#e3ebd5]")}
              onClick={() => { work.select(id); close(); }}>
              <Icon aria-hidden="true" className="size-5 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{label}</span>
                {description && <span className="block text-xs text-muted-foreground">{description}</span>}
              </span>
              {count > 0 && <span className="shrink-0 rounded-md bg-[#f3e6d5] px-2 py-0.5 text-xs font-bold tabular-nums text-[#78432b] dark:bg-[#493829] dark:text-[#ffcfad]" aria-label={count + (count === 1 ? " pendência" : " pendências")}>{count}</span>}
              {current && <><span className="sr-only">Atual</span><Check aria-hidden="true" className="size-4 shrink-0" /></>}
            </Button>
            {current && alternate && alternate.page !== work.page && (
              <Button type="button" variant="ghost" disabled={work.disabled}
                className={cn(operationalMenuRowClassName, "text-xs")}
                onClick={() => { work.select(id, true); close(); }}>
                <ClipboardList aria-hidden="true" className="size-4 shrink-0" />
                {alternate.label}
              </Button>
            )}
          </div>
        );
      })}
      {work.canManage && (
        <Button type="button" variant="ghost" disabled={work.disabled} className={operationalMenuRowClassName}
          onClick={() => { close(); work.openAuthorizations(); }}>
          <ShieldCheck aria-hidden="true" className="size-5 shrink-0" />
          <span className="min-w-0 flex-1">Gerenciar autorizações</span>
          <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
        </Button>
      )}
    </OperationalMenuSection>
    </>
  );
}

export function WorkModeBar({ showPending, onReceive }: { showPending: boolean; onReceive?: () => void }) {
  const work = useContext(WorkModeContext);
  const [open, setOpen] = useState(false);
  if (!work?.active) return null;
  return (
    <OperationalReadingSurface>
      <div className="border-b border-black/15 bg-[#515735] text-[#f7c6a8] dark:bg-[#3d4634]">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-3">
          <Popover.Root open={open && !work.disabled} onOpenChange={setOpen}>
            <Popover.Trigger asChild>
              <Button type="button" variant="ghost" disabled={work.disabled}
                aria-label={`Trocar função · ${work.name}`} className="h-auto min-h-12 min-w-0 gap-2 px-1 text-left text-current hover:bg-white/10 hover:text-current">
                <span className="min-w-0">
                  <strong className="block truncate text-sm">{work.name}</strong>
                  <span className="block truncate text-xs">{work.active.label} · {operationalUnitLabel(work.unit)}</span>
                  {work.quickAccess && <SoloShiftBadge />}
                </span>
                <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
              </Button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content align="start" sideOffset={4} collisionPadding={8}
                className={cn("z-[180]", operationalMenuSurfaceClassName)} aria-label="Trocar função">
                <OperationalReadingSurface>
                  <OperationalMenuHeader title={work.name} context={operationalUnitLabel(work.unit)} onClose={() => setOpen(false)} />
                  <div className="p-2"><WorkModeRows close={() => setOpen(false)} /></div>
                </OperationalReadingSurface>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          {(onReceive || showPending) && (
            <div className="flex shrink-0 items-center gap-1">
              {onReceive && <Button type="button" variant="ghost" aria-label="Receber pedidos"
                disabled={work.disabled} onClick={onReceive}
                className="min-h-11 px-2 text-xs text-current hover:bg-white/10 hover:text-current">
                Receber
              </Button>}
              {showPending && <OperationalRequestsIcon />}
            </div>
          )}
        </div>
      </div>
    </OperationalReadingSurface>
  );
}

export function WorkModeAuthorizations({ close }: { close: () => void }) {
  const work = useContext(WorkModeContext);
  if (!work?.canManage) return null;
  return (
    <OperationalDialog open title="Autorizações por função" onClose={close}>
      <div className="grid gap-2">
        <p className="text-sm text-muted-foreground">{operationalUnitLabel(work.unit)}</p>
        <ProductionAssignments key={work.unit} unit={work.unit} functionSwitch />
      </div>
    </OperationalDialog>
  );
}
