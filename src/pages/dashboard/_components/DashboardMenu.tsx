import { AppearanceControls } from "./AppearanceControls";
import { DeliveryPushSettings } from "@/pages/operations/DeliveryPushSettings";
import { GuideMenu } from "@/pages/operations/OperationalGuide";
import { PageGuidePreference } from "./OperationalPageGuide";
import { AuthorizationAlertSettings } from "./AuthorizationAlertSettings";
import {
  OperationalMenuSection,
  OperationalMenuChevron,
  OperationalMenuGroup,
  OperationalMenuHeader,
  operationalMenuRowClassName,
  operationalMenuSurfaceClassName,
} from "./OperationalMenuSection";
import {
  Activity,
  Bell,
  History,
  FileText,
  HelpCircle,
  LogOut,
  Menu,
  Repeat2,
  Settings,
  SunMoon,
  User,
  UsersRound,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { Popover } from "radix-ui";
import { Button } from "@/components/ui/button";
import { HeaderSurfaceCloseButton } from "@/pages/catalog/_components/HeaderSurfaceCloseButton";
import {
  CatalogChoiceMarker,
  catalogReadingTextClassName,
  catalogProductDescriptionToneClassName,
} from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { cn } from "@/lib/utils";
import { OperationalReadingSurface } from "./OperationalReadingSurface";
import {
  calculateOperationalHealthScore,
  getOperationalHealthLevel,
  type HealthItem,
  type HealthLevel,
  type HealthStatus,
} from "../_lib/operationalHealth";
import type { InterfaceScale } from "./InterfaceScalePopover";
import {
  OperationalAttentionMenu,
  OperationalAttentionSignal,
  useOperationalAttentionLevel,
} from "./OperationalAttention";

export type DeliveryMenuPendencies = {
  count: number;
  unseen: boolean;
  presentation?: "menu" | "shortcut";
  content: (close: () => void) => ReactNode;
};

type Props = {
  onSwitchCollaborator?: () => void;
  hideSwitchUnit?: boolean;
  contextualItems?: string[];
  healthItems?: HealthItem[];
  availableOperationalModes?: string[];
  currentOperationalMode?: string;
  onOperationalModeChange?: (mode: string) => void;
  interfaceScale?: InterfaceScale;
  onInterfaceScaleChange?: (value: InterfaceScale) => void;
  onHelp: () => void;
  onLogout: () => void;
  onFutureAction: (label: string) => void;
  compact?: boolean;
  variant?: "full" | "profile" | "system";
  trigger?: ReactElement;
  profileContent?: (close: () => void) => ReactNode;
  onOpenHistory?: () => void;
  contextualContent?: (close: () => void) => ReactNode;
  relatedContent?: (close: () => void) => ReactNode;
  supportContent?: (close: () => void) => ReactNode;
  menuTitle?: string;
  menuContext?: string;
  guideUnit?: string;
  deliveryPendencies?: DeliveryMenuPendencies;
  contextOnly?: boolean;
  preferencesOnly?: boolean;
  hideProfileLogout?: boolean;
  showProfilePreferences?: boolean;
};
export default function DashboardMenu({
  onSwitchCollaborator,
  hideSwitchUnit = false,
  contextualItems,
  healthItems = [],
  availableOperationalModes,
  currentOperationalMode,
  onOperationalModeChange,
  interfaceScale,
  onInterfaceScaleChange,
  onHelp,
  onLogout,
  onFutureAction,
  variant = "full",
  trigger,
  profileContent,
  onOpenHistory,
  contextualContent,
  relatedContent,
  supportContent,
  menuTitle,
  menuContext,
  guideUnit,
  deliveryPendencies,
  contextOnly = false,
  preferencesOnly = false,
  hideProfileLogout = false,
  showProfilePreferences = true,
}: Props) {
  const [open, setOpen] = useState(false);
  const [modeOpen, setModeOpen] = useState(false);
  const [healthOpen, setHealthOpen] = useState(false);
  const [introPulse, setIntroPulse] = useState(false);
  const attention = useOperationalAttentionLevel();
  const isDeliveryMenu = Boolean(deliveryPendencies);
  const menuPendencies = deliveryPendencies?.presentation === "shortcut" ? undefined : deliveryPendencies;
  const modeId = useId();
  const healthId = useId();
  const changeOpen = (next: boolean) => {
    setOpen(next);
    setHealthOpen(false);
  };
  const closeBeforeAction = useCallback(() => {
    // O painel do Início pode ficar montado enquanto o destino assume a tela.
    flushSync(() => {
      setOpen(false);
      setModeOpen(false);
      setHealthOpen(false);
    });
  }, []);
  useEffect(() => {
    if (preferencesOnly || contextOnly || isDeliveryMenu || healthItems.length === 0 || typeof window === "undefined") return;
    const key = "rvl-health-intro-seen";
    if (window.sessionStorage.getItem(key)) return;
    window.sessionStorage.setItem(key, "true");
    setIntroPulse(true);
    const timer = window.setTimeout(() => setIntroPulse(false), 4800);
    return () => window.clearTimeout(timer);
  }, [preferencesOnly, contextOnly, isDeliveryMenu, healthItems.length]);
  const runAndClose = (action: () => void) => {
    closeBeforeAction();
    action();
  };
  const hasOperationalModes = Boolean(
    availableOperationalModes?.length && onOperationalModeChange,
  );
  const hasContextualHelp = contextualItems?.some(
    (item) => item.toLowerCase() === "ajuda",
  );
  const healthScore =
    healthItems.length > 0
      ? calculateOperationalHealthScore(healthItems)
      : null;
  const healthLevel =
    healthScore === null ? "green" : getOperationalHealthLevel(healthScore);
  const hasHealthAlert = healthItems.length > 0 && healthLevel !== "green";
  const healthAttentionItems = healthItems.filter(
    (item) => item.status !== "online",
  );
  const shouldSignalMenu = hasHealthAlert || introPulse;
  const contextualMenu = variant === "system" && Boolean(menuTitle);
  const contextualActions = (contextualContent || Boolean(contextualItems?.length)) && (
    <>
      {contextualContent?.(closeBeforeAction)}
      {contextualItems?.map((item) => (
        <MenuItem
          key={item}
          icon={Settings}
          label={item}
          onClick={() =>
            runAndClose(() =>
              item === "Ajuda" ? onHelp() : onFutureAction(item),
            )
          }
        />
      ))}
    </>
  );
  const contextualSection = contextualActions && (
    <OperationalMenuSection title="Nesta tela">{contextualActions}</OperationalMenuSection>
  );
  const personalControls = (
    <>
      {variant !== "system" && (!hideSwitchUnit || onSwitchCollaborator || variant === "full") && (
        <MenuCard plain={variant !== "profile"}>
          {onSwitchCollaborator && (
            <MenuItem icon={UsersRound} label="Alternar colaborador"
              onClick={() => runAndClose(onSwitchCollaborator)} />
          )}
          {!hideSwitchUnit && <MenuItem
            icon={Warehouse}
            label="Trocar unidade"
            onClick={() => runAndClose(() => onFutureAction("Trocar unidade"))}
          />}
          {variant === "full" && (
            <MenuItem
              icon={Repeat2}
              label="Trocar modo operacional"
              expanded={hasOperationalModes ? modeOpen : undefined}
              controls={hasOperationalModes ? modeId : undefined}
              onClick={() => {
                if (!hasOperationalModes) {
                  runAndClose(() => onFutureAction("Trocar modo operacional"));
                  return;
                }
                setModeOpen((value) => !value);
              }}
            >
              {hasOperationalModes && <ExpansionIcon expanded={modeOpen} />}
            </MenuItem>
          )}
          {modeOpen && hasOperationalModes && (
            <div
              id={modeId}
              className="space-y-1 border-t border-[#e6e0d5] p-2 dark:border-white/10"
            >
              {availableOperationalModes!.map((mode) => (
                <Button
                  key={mode}
                  type="button"
                  variant="ghost"
                  aria-pressed={mode === currentOperationalMode}
                  className={cn(
                    "min-h-11 w-full justify-start gap-2",
                    catalogReadingTextClassName,
                  )}
                  onClick={() =>
                    runAndClose(() => onOperationalModeChange!(mode))
                  }
                >
                  <CatalogChoiceMarker
                    active={mode === currentOperationalMode}
                  />
                  <span>{mode}</span>
                </Button>
              ))}
            </div>
          )}
        </MenuCard>
      )}
      {variant !== "system" && (variant !== "profile" || showProfilePreferences) && (
        <MenuCard plain={variant !== "profile"}>
          <AppearanceControls
            interfaceScale={interfaceScale}
            onInterfaceScaleChange={onInterfaceScaleChange}
          />
        </MenuCard>
      )}
      {variant !== "system" && !hideProfileLogout && (
        <div className="border-t border-[#e6e0d5] pt-2 dark:border-white/10">
          <MenuItem
            icon={LogOut}
            label="Sair"
            onClick={() => runAndClose(onLogout)}
          />
        </div>
      )}
    </>
  );
  const menuButton = trigger ?? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Menu"
            aria-description={menuPendencies?.count ?
              `${menuPendencies.count} ${menuPendencies.count === 1 ? "pendência" : "pendências"} de outros setores` : undefined}
            data-operational-menu-trigger
            className={cn(
              "relative h-11 w-11 rounded-full text-current hover:bg-white/10 hover:text-current",
              !preferencesOnly && !contextOnly && !isDeliveryMenu && introPulse && "animate-pulse",
              deliveryPendencies && "rounded-[7px] aria-expanded:bg-white/10",
            )}
          >
            <Menu className="h-5 w-5 stroke-[1.8]" aria-hidden="true" />
            {deliveryPendencies ? (menuPendencies && menuPendencies.count > 0 && (
              <span aria-hidden="true" data-delivery-menu-bell data-unseen={menuPendencies.unseen || undefined}
                className="absolute right-0 top-px isolate grid size-[19px] place-items-center rounded-full bg-[#ffdd9d] text-[#4b3012] [&>svg.lucide]:size-3!">
                {menuPendencies.unseen && <span className="absolute inset-0 -z-10 rounded-full bg-[#ffdd9d] motion-safe:animate-[delivery-correction-pulse_2.6s_ease-in-out_infinite] motion-reduce:hidden" />}
                <Bell strokeWidth={2} />
              </span>
            )) : !preferencesOnly && !contextOnly && <OperationalAttentionSignal level={variant !== "profile" ? attention : undefined} />}
            {!preferencesOnly && !contextOnly && !deliveryPendencies && shouldSignalMenu && !attention && (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute right-1 top-1 h-1.5 w-1.5 rounded-full",
                  introPulse && !hasHealthAlert
                    ? "bg-emerald-500"
                    : healthLevelDotClasses[healthLevel],
                )}
              />
            )}
          </Button>
  );
  const menuContent = (
          <OperationalReadingSurface scale={interfaceScale}>
            {contextualMenu ? (
              <OperationalMenuHeader
                title={`Menu · ${menuTitle}`}
                context={menuContext}
                onClose={() => setOpen(false)}
              />
            ) : (
              <div
                className={cn(
                  "sticky top-0 z-10 flex items-center gap-2 border-b border-[#e6e0d5] bg-[#fffdfa] p-2 dark:border-white/10 dark:bg-[#171712]",
                  contextualContent &&
                    "border-transparent bg-white dark:border-transparent dark:bg-[#222925]",
                )}
              >
                <div className="min-w-0 flex-1">
                  {variant === "system" || hideSwitchUnit ? (
                    <p className="px-3 py-2 font-bold">Menu</p>
                  ) : (
                    <MenuItem
                      icon={User}
                      label="Meu perfil"
                      onClick={() =>
                        runAndClose(() => onFutureAction("Meu perfil"))
                      }
                    />
                  )}
                </div>
                <div className="flex h-11 w-11 shrink-0 items-center justify-center">
                  <HeaderSurfaceCloseButton onClose={() => setOpen(false)} />
                </div>
              </div>
            )}
            <div className="space-y-2 p-2">
              {menuPendencies?.content(closeBeforeAction)}
              {variant === "profile" ? (
                <>
                  {profileContent?.(closeBeforeAction)}
                  {!hideSwitchUnit && <DeliveryPushSettings />}
                  {!hideSwitchUnit && showProfilePreferences && <AuthorizationAlertSettings />}
                  {personalControls}
                </>
              ) : preferencesOnly ? (
                <>
                  <OperationalMenuSection title="Conta">
                    <MenuItem icon={LogOut} label="Sair" onClick={() => runAndClose(onLogout)} />
                  </OperationalMenuSection>
                  <OperationalMenuSection title="Preferências">
                    <OperationalMenuGroup title="Aparência e zoom" icon={SunMoon}>
                      <AppearanceControls interfaceScale={interfaceScale} onInterfaceScaleChange={onInterfaceScaleChange} />
                    </OperationalMenuGroup>
                    <PageGuidePreference />
                    <AuthorizationAlertSettings guide={false} />
                  </OperationalMenuSection>
                </>
              ) : contextOnly ? contextualActions : (
                <>
                  {contextualMenu && contextualSection}
                  {contextualMenu && relatedContent && (
                    <OperationalMenuSection title="Rotinas relacionadas">
                      {relatedContent(closeBeforeAction)}
                    </OperationalMenuSection>
                  )}
                  {supportContent && (
                    <OperationalMenuSection title="Suporte">
                      {supportContent(closeBeforeAction)}
                    </OperationalMenuSection>
                  )}
                  <OperationalMenuSection title="Geral">
                    <GuideMenu unit={guideUnit} />
                    {!deliveryPendencies && <OperationalAttentionMenu onSelect={closeBeforeAction} />}
                    {onOpenHistory && (
                      <MenuCard plain>
                        <MenuItem
                          icon={History}
                          label="Histórico e central"
                          onClick={() => runAndClose(onOpenHistory)}
                        />
                      </MenuCard>
                    )}
                    {healthItems.length > 0 && (
                      <MenuCard plain>
                        <MenuItem
                          icon={Activity}
                          label="Saúde do sistema"
                          expanded={healthOpen}
                          controls={healthId}
                          onClick={() => setHealthOpen((value) => !value)}
                        >
                          <span
                            className={cn(
                              "text-[length:var(--catalog-text-sm)] group-hover:text-inherit",
                              catalogProductDescriptionToneClassName,
                            )}
                          >
                            ISO {healthScore}%
                          </span>
                          <span
                            aria-hidden="true"
                            className={cn(
                              "h-2 w-2 shrink-0 rounded-full",
                              healthLevelDotClasses[healthLevel],
                            )}
                          />
                          <ExpansionIcon expanded={healthOpen} />
                        </MenuItem>
                        {healthOpen && (
                          <div
                            id={healthId}
                            className="space-y-2 border-t border-[#e6e0d5] p-3 dark:border-white/10"
                          >
                            {(healthAttentionItems.length > 0
                              ? healthAttentionItems
                              : healthItems
                            )
                              .slice(0, 4)
                              .map((item) => (
                                <div
                                  key={item.id}
                                  className={cn(
                                    "flex justify-between gap-2",
                                    catalogReadingTextClassName,
                                  )}
                                >
                                  <span className="min-w-0 break-words">
                                    {item.label}
                                  </span>
                                  <span
                                    className={cn(
                                      "shrink-0",
                                      catalogProductDescriptionToneClassName,
                                    )}
                                  >
                                    {healthStatusLabels[item.status]}
                                  </span>
                                </div>
                              ))}
                            <MenuItem
                              icon={FileText}
                              label="Relatórios de saúde"
                              onClick={() =>
                                runAndClose(() =>
                                  onFutureAction("Relatórios de saúde"),
                                )
                              }
                            />
                          </div>
                        )}
                      </MenuCard>
                    )}
                    {personalControls}
                    {variant === "full" && <DeliveryPushSettings />}
                    {
                      <MenuCard plain>
                        {!hasContextualHelp && (
                          <MenuItem
                            icon={HelpCircle}
                            label="Ajuda"
                            onClick={() => runAndClose(onHelp)}
                          />
                        )}
                        {variant === "full" && (
                          <MenuItem
                            icon={Settings}
                            label="Configurações"
                            onClick={() =>
                              runAndClose(() => onFutureAction("Configurações"))
                            }
                          />
                        )}
                      </MenuCard>
                    }
                  </OperationalMenuSection>
                  {!contextualMenu && contextualSection}
                  {contextualMenu ? (
                    <OperationalMenuSection title="Preferências">
                      <PageGuidePreference />
                      {interfaceScale && onInterfaceScaleChange && (
                        <OperationalMenuGroup title="Aparência e zoom" icon={SunMoon}>
                          <AppearanceControls
                            interfaceScale={interfaceScale}
                            onInterfaceScaleChange={onInterfaceScaleChange}
                          />
                        </OperationalMenuGroup>
                      )}
                      <AuthorizationAlertSettings guide={false} />
                    </OperationalMenuSection>
                  ) : (
                    <>
                      <OperationalMenuSection title="Preferências"><PageGuidePreference /></OperationalMenuSection>
                      <AuthorizationAlertSettings />
                    </>
                  )}
                </>
              )}
            </div>
          </OperationalReadingSurface>
  );
  return (
    <Popover.Root open={open} onOpenChange={changeOpen}>
      <Popover.Trigger asChild>{menuButton}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content side="bottom" align="end" sideOffset={8} collisionPadding={8}
          aria-label="Menu de operações"
          className={cn("z-50", operationalMenuSurfaceClassName,
            !contextualMenu && contextualContent &&
              "border-[#d5d9ce] bg-white text-[#22251c] dark:border-[#444c46] dark:bg-[#222925] dark:text-[#f0f2ed]")}>
          {menuContent}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
const healthLevelDotClasses: Record<HealthLevel, string> = {
  green: "bg-emerald-500",
  yellow: "bg-amber-400",
  orange: "bg-orange-500",
  red: "bg-red-600",
};
const healthStatusLabels: Record<HealthStatus, string> = {
  online: "Online",
  warning: "Atenção",
  offline: "Offline",
  pending: "Pendente",
};
function MenuCard({
  children,
  plain = false,
}: {
  children: React.ReactNode;
  plain?: boolean;
}) {
  return (
    <section
      className={
        plain
          ? ""
          : "overflow-hidden rounded-[14px] border border-[#e6dfd5] bg-white dark:border-border/50 dark:bg-card"
      }
    >
      {children}
    </section>
  );
}
function ExpansionIcon({ expanded }: { expanded: boolean }) {
  return <OperationalMenuChevron expanded={expanded} />;
}

function MenuItem({
  icon: Icon,
  label,
  onClick,
  expanded,
  controls,
  children,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  expanded?: boolean;
  controls?: string;
  children?: React.ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      onClick={onClick}
      aria-label={label}
      aria-expanded={expanded}
      aria-controls={controls}
      className={cn(
        "group",
        operationalMenuRowClassName,
        expanded !== undefined && "font-semibold",
      )}
    >
      <Icon aria-hidden="true" className="h-5 w-5 shrink-0 stroke-[1.8]" />
      <span className="min-w-0 flex-1">{label}</span>
      {children}
    </Button>
  );
}
