import { StaffActions } from "./StaffActions";
import { formatRoleLabel } from "../_lib/roleLabel";
import { useContext, useState, type ReactNode } from "react";
import AlvoradaLogo from "@/components/branding/AlvoradaLogo";
import type { HealthItem } from "../_lib/operationalHealth";
import DashboardMenu from "./DashboardMenu";
import DashboardHelpPanel from "./DashboardHelpPanel";
import type { InterfaceScale } from "./InterfaceScalePopover";
import { operationalUnitLabel } from "../_lib/unitLabel";
import { OperationalReadingSurface } from "./OperationalReadingSurface";
import { catalogReadingTextClassName } from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { cn } from "@/lib/utils";
import { toast } from "@/components/providers/operationToast";
import { ChevronDown, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { hasOperationalRole, isManagerRole } from "@/convex/auth/rolePermissions";
import { OperationalRequestTabs } from "./OperationalRequestNavigation";
import {
  OperatorContext,
  OperatorDelegationContext,
  operatorDelegationApi,
} from "@/auth/sessionCredential";
import { useQuery } from "convex/react";
import { makeFunctionReference } from "convex/server";
import { DelegationPicker } from "./OperatorDelegation";
import { OperationalDialog } from "./OperationalDialog";
import { CollaboratorArea } from "./CollaboratorArea";
import { OperationalHelpSearch } from "./OperationalHelpSearch";
import { SoloShiftBadge, WorkModeContext, WorkModeRows } from "./WorkModeSwitcher";
import { AdministrativeReadBoundary } from "./AdministrativeReadBoundary";
import { operationalMenuRowClassName } from "./OperationalMenuSection";
import { OperationalPageGuide } from "./OperationalPageGuide";
import { GeneralHistorySearch } from "@/pages/operations/GeneralHistorySearch";

type CashHeaderScope = { credential: string; unit: string };
const shiftOwnerRef = makeFunctionReference<"query", CashHeaderScope, string | null>("operations/cashShift:headerShiftOwner");
const profileContextClassName = "block truncate text-[length:var(--catalog-text-sm)] font-medium leading-tight text-[#f7c6a8]/80";

function HomeShiftContext({ scope, unitLabel, fallback, keepUnit = false }: { scope: CashHeaderScope; unitLabel: string; fallback: ReactNode; keepUnit?: boolean }) {
  const owner = useQuery(shiftOwnerRef, scope);
  if (!owner) return fallback;
  return (
    <span title={`${unitLabel} · Turno com ${owner}`} className={cn(profileContextClassName, keepUnit && "whitespace-normal")}>
      <span className={keepUnit ? undefined : "max-[379px]:hidden"}>{unitLabel} · </span>
      <strong className="font-semibold text-[#f7c6a8]">Turno com {owner}</strong>
    </span>
  );
}

export type AttentionPriority = "info" | "attention" | "important" | "critical";
type Props = {
  operatorName: string;
  role: string;
  unit: string;
  showUnit?: boolean;
  healthItems?: HealthItem[];
  interfaceScale: InterfaceScale;
  onInterfaceScaleChange: (value: InterfaceScale) => void;
  onLogout: () => void;
  onOpenAgenda?: () => void;
  onOpenAttention?: () => void;
  hasAttention?: boolean;
  attentionCount?: number | null;
  compactMargins?: boolean;
  inlineWorkspace?: boolean;
  hideRequestTabs?: boolean;
  menuContent?: (close: () => void) => ReactNode;
  homeCards?: { sector?: string; searchTarget: (node: HTMLDivElement | null) => void; onSearch: () => void };
};
export default function DashboardHeader({
  operatorName,
  role,
  unit,
  healthItems = [],
  interfaceScale,
  onInterfaceScaleChange,
  onLogout,
  onOpenAttention,
  compactMargins = false,
  inlineWorkspace = false,
  hideRequestTabs = false,
  menuContent,
  homeCards,
}: Props) {
  const [showHelp, setShowHelp] = useState(false);
  const [helpSearchOpen, setHelpSearchOpen] = useState(false);
  const [areaOpen, setAreaOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [unitsOpen, setUnitsOpen] = useState(false);
  const access = useContext(OperatorContext);
  const delegation = useContext(OperatorDelegationContext);
  const work = useContext(WorkModeContext);
  const roleLabel = work?.modes.find((mode) => mode.page === "dashboard")?.label ?? formatRoleLabel(role);
  const unitLabel = operationalUnitLabel(unit);
  const scope = access?.credential ? { credential: access.credential, unit } : null;
  const shiftScope = scope && access?.ready && unit === "matriz" &&
    (access.operator?.units.includes(unit) || access.operator?.units.includes("*")) &&
    hasOperationalRole(access.operator, ["gerente", "caixa"], unit) ? scope : null;
  const profileContext = <span className={profileContextClassName} title={`${roleLabel} · ${unitLabel}`}>
    {roleLabel} · {unitLabel}
  </span>;
  const candidates = useQuery(operatorDelegationApi.candidates,
    scope && delegation && !delegation.active && isManagerRole(role) ? scope : "skip");
  const units = [...new Set([unit, ...(access?.operator?.units.filter((value) => value !== "*") ?? [])])];
  const onMenuAction = (label: string) => {
    if (label === "Meu perfil" && access?.credential) setAreaOpen(true);
    else if (label === "Trocar unidade" && delegation && !delegation.active) setUnitsOpen(true);
    else toast.info(label + " - em breve");
  };
  return (
    <OperationalReadingSurface scale={interfaceScale}>
      <header
        className={cn(
          "sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2 border-b border-[#444a2f] bg-[#515735] py-2.5 text-[#f7c6a8] dark:border-[#444a2f] dark:bg-[#3d4634]",
          inlineWorkspace || compactMargins ? "px-[7.8px] md:px-[7.8px]" : "px-4 md:px-6",
        )}
      >
        {inlineWorkspace && <h1 className="sr-only">Início</h1>}
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <AlvoradaLogo variant="icon" size={homeCards ? "sm" : "md"} surface="olive" className="max-[340px]:w-8" />
          <DashboardMenu
            variant="profile"
            profileContent={work || inlineWorkspace ? (close) => <>
              {inlineWorkspace && access?.credential && <Button type="button" variant="ghost" className={operationalMenuRowClassName}
                onClick={() => { close(); setAreaOpen(true); }}>Meu perfil</Button>}
              {work && <WorkModeRows close={close} />}
            </> : undefined}
            hideSwitchUnit={Boolean(delegation?.active)}
            onSwitchCollaborator={candidates?.length ? () => setPickerOpen(true) : undefined}
            interfaceScale={interfaceScale}
            onInterfaceScaleChange={onInterfaceScaleChange}
            onHelp={() => setShowHelp(true)}
            onLogout={onLogout}
            onFutureAction={onMenuAction}
            trigger={
              <Button
                type="button"
                variant="ghost"
                aria-label={`Opções de ${operatorName}`}
                className="h-auto min-h-11 min-w-0 flex-1 justify-start gap-1 px-0 text-left text-current hover:bg-white/10 hover:text-current"
              >
                <span className="min-w-0 max-w-full">
                  <span className="flex min-w-0 items-center gap-1">
                    <span
                      title={operatorName}
                      className={cn(
                        "block truncate font-bold",
                        isManagerRole(role) ? "text-[length:var(--catalog-text-title)] leading-tight" : catalogReadingTextClassName,
                      )}
                    >
                      {operatorName}
                    </span>
                    <ChevronDown aria-hidden="true" className="size-4! shrink-0" />
                  </span>
                  {shiftScope ? (
                    <AdministrativeReadBoundary scopeKey={JSON.stringify([shiftScope.credential, unit, "home-cash-shift"])} fallback={profileContext}>
                      <HomeShiftContext scope={shiftScope} unitLabel={unitLabel} fallback={profileContext} keepUnit={inlineWorkspace} />
                    </AdministrativeReadBoundary>
                  ) : profileContext}
                  {work?.quickAccess && <SoloShiftBadge />}
                </span>
              </Button>
            }
          />
        </div>
        <div className="ml-auto flex shrink-0 items-center sm:gap-1 [&_svg]:size-6!">
          <StaffActions
            unit={unit}
            catalogOnly
            catalogViewHref={isManagerRole(role) && unit === "matriz" ? "/cardapio" : undefined}
          />
          {homeCards ? <>
            <OperationalPageGuide title="Início" sector={homeCards.sector} />
            <div ref={homeCards.searchTarget} data-home-order-search className="empty:hidden" onClickCapture={homeCards.onSearch} />
            {scope && <div data-home-search-fallback className="empty:hidden"><GeneralHistorySearch scope={scope} shortcut /></div>}
          </> : <OperationalHelpSearch unit={unit} />}
          <DashboardMenu
            variant="system"
            hideSwitchUnit={!delegation || Boolean(delegation.active)}
            onOpenHistory={menuContent ? undefined : onOpenAttention}
            contextualContent={menuContent}
            supportContent={homeCards ? (close) => (
              <Button variant="ghost" type="button" className={operationalMenuRowClassName}
                onClick={() => { close(); setHelpSearchOpen(true); }}>
                <Search aria-hidden="true" /> Buscar opções do sistema
              </Button>
            ) : undefined}
            menuTitle={inlineWorkspace ? "Início" : menuContent ? "Pedidos" : undefined}
            menuContext={inlineWorkspace ? unitLabel : menuContent ? "Visão geral" : undefined}
            healthItems={healthItems}
            interfaceScale={interfaceScale}
            onInterfaceScaleChange={onInterfaceScaleChange}
            onHelp={() => setShowHelp(true)}
            onLogout={onLogout}
            onFutureAction={(label) => toast.info(label + " - em breve")}
            compact={compactMargins}
          />
        </div>
        {!isManagerRole(role) && !hideRequestTabs && (
          <div className="basis-full empty:hidden">
            <OperationalRequestTabs />
          </div>
        )}
      </header>
      {pickerOpen && scope && !delegation?.active && (
        <DelegationPicker scope={scope} onClose={() => setPickerOpen(false)} />
      )}
      {unitsOpen && delegation && !delegation.active && (
        <OperationalDialog open title="Trocar unidade" onClose={() => setUnitsOpen(false)}>
          <div className="grid gap-2">
            {units.map((value) => (
              <Button key={value} type="button" variant={value === unit ? "default" : "outline"}
                aria-pressed={value === unit} onClick={() => {
                  delegation.changeUnit(value);
                  setUnitsOpen(false);
                }}>
                {operationalUnitLabel(value)}
              </Button>
            ))}
          </div>
        </OperationalDialog>
      )}
      <DashboardHelpPanel
        open={showHelp}
        role={role}
        interfaceScale={interfaceScale}
        onClose={() => setShowHelp(false)}
      />
      {homeCards && <OperationalHelpSearch unit={unit} title="Buscar opções do sistema"
        fromMenu={{ open: helpSearchOpen, onClose: () => setHelpSearchOpen(false) }} />}
      {areaOpen && access?.credential && (
        <CollaboratorArea
          scope={{ credential: access.credential, unit }}
          units={access.operator?.units ?? [unit]}
          onClose={() => setAreaOpen(false)}
        />
      )}
    </OperationalReadingSurface>
  );
}
