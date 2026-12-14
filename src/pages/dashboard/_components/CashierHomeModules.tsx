import { ArrowRight, ChevronRight, Wallet, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CashierHomeModule } from "@/convex/administration/pendingQueue";
import type { ModuleId } from "../_lib/modules";
import type { OperationalAction } from "./OperationalDock";
import { OperationalRequestTabs } from "./OperationalRequestNavigation";
import { OperationalModuleRequests, type CashHandoffRequest } from "./OperationalRequestsFooter";

const requestModuleById: Partial<Record<ModuleId, CashierHomeModule>> = {
  caixa: "Caixa",
  acompanhamento: "Presencial",
  delivery: "Delivery",
  producao: "Produção",
};

type ModuleAction = OperationalAction & { id: ModuleId };

export function CashierHomeModules({
  unit,
  onOpenCash,
  orderActions,
  sectionLabel,
  cashHandoff,
}: {
  unit: string;
  onOpenCash?: () => void;
  orderActions: ModuleAction[];
  sectionLabel: string;
  cashHandoff?: CashHandoffRequest;
}) {
  const actions: ModuleAction[] = onOpenCash
    ? [{ id: "caixa", label: "Caixa", icon: Wallet, onClick: onOpenCash }, ...orderActions]
    : orderActions;

  return (
    <section aria-label={sectionLabel} className="grid gap-2">
      {actions.map(({ id, label, icon: Icon, onClick }) => {
        const cash = id === "caixa";
        const module = requestModuleById[id];
        const leading = cash ? (
          <h2 className="flex min-w-0 items-center gap-1.5 text-base leading-tight font-bold">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-[#e8ecdc] text-[#454d31] max-[359px]:size-6 dark:bg-[#39442e] dark:text-[#dce6cc]">
              <Icon aria-hidden className="size-4" />
            </span>
            {label}
          </h2>
        ) : (
          <Button
            type="button"
            variant="ghost"
            className="h-auto min-h-11 min-w-0 justify-start gap-1.5 px-0 text-left text-sm leading-tight font-semibold whitespace-normal group-has-[button]:max-[359px]:[&_svg]:hidden"
            onClick={onClick}
          >
            <Icon aria-hidden className="size-4 shrink-0 text-[#555f3e] dark:text-[#c5d2b1]" />
            {label}
          </Button>
        );

        return (
          <article
            key={id}
            aria-label={label}
            className={cn(
              "min-w-0 rounded-xl border border-[#dfe1d6] bg-[#fffdf8] px-2 dark:border-[#4b5346] dark:bg-[#282e25]",
              cash && "grid gap-2 border-t-[3px] border-t-[#535c3d] py-2 dark:border-t-[#a1b287]",
            )}
          >
            {module ? (
              <OperationalModuleRequests homeModule={module} unit={unit} cashHandoff={cash ? cashHandoff : undefined}>
                <OperationalRequestTabs leading={leading} homeRow />
              </OperationalModuleRequests>
            ) : leading}
            {cash && (
              <Button
                type="button"
                className="min-h-11 justify-between rounded-lg bg-[#515735] text-[#f7c6a8] hover:bg-[#444a2f] hover:text-[#f7c6a8] dark:bg-[#3d4634]"
                onClick={onClick}
              >
                Abrir
                <ArrowRight aria-hidden className="size-4" />
              </Button>
            )}
          </article>
        );
      })}
    </section>
  );
}

export function CashierHomeShortcut({
  icon: Icon,
  label,
  disabled,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      disabled={disabled}
      onClick={onClick}
      className="h-auto min-h-12 w-full justify-start gap-2 rounded-none px-0 text-left text-sm font-semibold whitespace-normal hover:bg-transparent"
    >
      <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-lg bg-[#e8ecdc] text-[#454d31] dark:bg-[#39442e] dark:text-[#dce6cc]">
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">{label}</span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
    </Button>
  );
}
