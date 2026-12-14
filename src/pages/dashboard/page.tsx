import {
  useOperatorAppearance,
  writeOperatorPreferences,
} from "@/components/providers/operatorAppearance";
import {
  operationalStableViewportClassName,
  operationalViewportClassName,
} from "@/pages/dashboard/_components/OperationalViewport";
import {
  isManagerRole,
  isOwnerRole,
  hasOperationalRole,
} from "@/convex/auth/rolePermissions";
import { Activity, useContext, useLayoutEffect, useState, useSyncExternalStore, type ComponentProps } from "react";
import { OperatorDelegationContext, useOperatorAccess } from "@/auth/sessionCredential";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { motion } from "motion/react";
import {
  Wallet,
  Bell,
  Settings,
  Package,
  Receipt,
  Users,
  NotebookPen,
  ListChecks,
  CalendarDays,
  ClipboardList,
  ChartNoAxesColumn,
  House,
  LayoutDashboard,
  Undo2,
} from "lucide-react";
import DashboardHeader from "./_components/DashboardHeader.tsx";
import { TechnicalManagementLink } from "@/pages/admin/page";
import type { ReceivingSection } from "./_components/ReceivingSettings";
import { OwnerFirstSaleSetup, type SetupDestination } from "./_components/OwnerFirstSaleSetup";
import { StockWorkspace } from "../estoque/StockWorkspace";
import { operationalUnitLabel } from "./_lib/unitLabel";
import { EquipmentHolderRequests } from "../operations/EquipmentCustodyControl";
import { CashierHomeModules, CashierHomeShortcut } from "./_components/CashierHomeModules";
import { cashierName, isMarcosCashier, pendingCashHandoff, useCashShiftWorkspace } from "../caixa/_lib/cashierPresentation";
import { ManagerDashboard } from "./_components/ManagerDashboard";
import ManagerSummary from "./_components/ManagerSummary";
import { ManagerSalesPanel } from "./_components/ManagerSalesPanel";
import { EncomendaSummary } from "../encomendas/EncomendaSummary";
import type { EncomendaStage } from "@/convex/encomendas/contracts";
import {
  ManagerPendingPanel,
  ManagerPendingCard,
} from "./_components/ManagerPendingPanel";
import AttentionCenterPanel from "./_components/AttentionCenterPanel";
import { ProductReviewWorkspace } from "./_components/ProductReviewWorkspace";
import { DelegationHistory } from "./_components/OperatorDelegation";
import { OperationalPageHeader } from "./_components/OperationalPageHeader";
import { HomeMenuTargetContext, HomeSearchTargetContext, HomeSectorCardsContext, HomeSectorMenuHostContext, OperationalHomeMenuSlot, OperationalHomeSectorTabs, type HomeMenuTarget, type OperationalHomeWorkspace, type OperationalSectorAccess } from "./_components/OperationalHome";
import { OperationalHomeCards, OperationalSectorPanels } from "./_components/OperationalHomeCards";
import { OperationalReadingSurface } from "./_components/OperationalReadingSurface";
import { agendaRange, readAgendaView } from "./_lib/agenda";
import OperationalDock, {
  OperationalActionBadge,
  type OperationalAction,
} from "./_components/OperationalDock";
import TodayAgendaCard, {
  type TodayAgendaItem,
} from "./_components/TodayAgendaCard.tsx";
import CatalogAttendanceSettings from "./_components/CatalogAttendanceSettings";
import CatalogDeliverySettings from "./_components/CatalogDeliverySettings";
import CatalogMerchandisingSettings from "./_components/CatalogMerchandisingSettings";
import CatalogHighlightsSettings from "./_components/CatalogHighlightsSettings";
import CatalogCampaignSettings from "./_components/CatalogCampaignSettings";
import { HeaderSurfaceBackButton } from "@/pages/catalog/_components/HeaderSurfaceBackButton";
import WidgetConfigPanel from "./_components/WidgetConfigPanel.tsx";
import type { InterfaceScale } from "./_components/InterfaceScalePopover.tsx";
import { getModulesForRole, type ModuleId } from "./_lib/modules.ts";
import { canReceiveCatalog } from "../catalog-reception/access";
import { Button } from "@/components/ui/button";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import {
  buildOperationalHealthInventory,
  getVisibleHealthItems,
} from "./_lib/operationalHealth.ts";
import { cn } from "@/lib/utils.ts";
import type { OrderDestination } from "./_lib/orderNavigation";
import { AdministrativeReadBoundary } from "./_components/AdministrativeReadBoundary";
import { CancellationAccessCard } from "./_components/CancellationAccessCard";
import { refundSnapshotRef } from "../operations/refundReferences";
import { cancellationMineSnapshotRef } from "../operations/cancellationReferences";
import { ClientReceivableLookup } from "../operations/ClientReceivableLookup";
import { clientReceivableScope } from "../operations/clientFinanceReferences";
import {
  DashboardNavigationDock,
  DashboardMenuActions,
  MainOperationalOverview,
} from "./_components/MainOperationalOverview";
import {
  DashboardModuleMenu,
  type DashboardMenuGroup,
} from "./_components/DashboardModuleMenu";
import { OperationalDialog } from "./_components/OperationalDialog";
import { CommissionManagement } from "./_components/CommissionManagement";
import { BusinessResults } from "./_components/BusinessResults";
import { OperationalRequestRows } from "./_components/OperationalRequestNavigation";
import { OperationalMenuGroup, operationalMenuRowClassName } from "./_components/OperationalMenuSection";
import { OperationalPageGuide } from "./_components/OperationalPageGuide";
import { OperationalActionReadBoundary } from "./_components/OperationalActionReadBoundary";
import { TurnChecklistDock, TurnChecklistsDialog } from "./_components/TurnChecklists";
import { ManagerAutomationSettings, ManagerTurnOverview, SectorCells } from "./_components/ManagerTurnOverview";
import CustomerEditor from "../clientes/CustomerEditor";

function subscribeConnectionChange(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

type OperatorSession = {
  operatorId: string;
  name: string;
  role: string;
  units?: string[];
};

type Props = {
  onOpenReceivingSettings?: (unit: string, section?: ReceivingSection) => void;
  onOpenStockSachets?: () => void;
  onOpenAdministrative?: () => void;
  onOpenCancellations?: () => void;
  onOpenMyCancellations?: () => void;
  onOpenRefunds?: () => void;
  onReceiveCashHandoff?: (unit: string) => void;
  onOpenCashSales?: (unit: string) => void;
  onOpenTeamSchedule?: (unit: string) => void;
  initialAgendaOpen?: boolean;
  onCloseInitialAgenda?: () => void;
  operator: OperatorSession;
  onLogout: () => void;
  onOpenOrders?: (destination: OrderDestination) => void;
  onOpenEncomendas?: (stage?: EncomendaStage) => void;
  workspace?: OperationalHomeWorkspace;
  quickAccess?: OperationalSectorAccess;
  onNavigate: (
    page:
      | "dashboard"
      | "usuarios"
      | "clientes"
      | "venda"
      | "acompanhamento"
      | "caixa"
      | "delivery"
      | "entregas"
      | "producao"
      | "separacao"
      | "catalogo"
      | "precos"
      | "estoque"
      | "presencial"
      | "mesas"
      | "whatsapp"
      | "financeiro",
  ) => void;
};

type OperatorPreferences = {
  theme?: string;
  interfaceScale: InterfaceScale;
  favoriteModules: string[];
  widgetConfig: Record<string, unknown>;
};

const defaultPreferences: OperatorPreferences = {
  interfaceScale: "normal",
  favoriteModules: [],
  widgetConfig: {},
};

const interfaceScaleClasses: Record<InterfaceScale, string> = {
  small:
    "[--rvl-card-scale:0.92] [--rvl-font-scale:0.94] [--rvl-space-scale:0.92]",
  normal: "[--rvl-card-scale:1] [--rvl-font-scale:1] [--rvl-space-scale:1]",
  large: "[--rvl-card-scale:1] [--rvl-font-scale:1.08] [--rvl-space-scale:0.9]",
};

function preferencesKey(operatorId: string): string {
  return `alvorada_operator_preferences_${operatorId}`;
}

function loadOperatorPreferences(operatorId: string): OperatorPreferences {
  try {
    const raw = localStorage.getItem(preferencesKey(operatorId));
    if (!raw) return defaultPreferences;
    return { ...defaultPreferences, ...JSON.parse(raw) };
  } catch {
    return defaultPreferences;
  }
}

function saveOperatorPreferences(
  operatorId: string,
  preferences: Partial<OperatorPreferences>,
) {
  writeOperatorPreferences(operatorId, preferences);
}

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

function todayLabel(): string {
  return new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "short",
  }).format(new Date());
}

export default function DashboardPage({
  operator,
  onLogout,
  onNavigate,
  onOpenReceivingSettings,
  onOpenStockSachets,
  onOpenOrders,
  onOpenEncomendas,
  workspace,
  quickAccess,
  onOpenAdministrative,
  onOpenCancellations,
  onOpenMyCancellations,
  onOpenRefunds,
  onReceiveCashHandoff,
  onOpenCashSales,
  onOpenTeamSchedule,
  initialAgendaOpen = false,
  onCloseInitialAgenda,
}: Props) {
  const [homeMenuTarget, setHomeMenuTarget] = useState<HomeMenuTarget | null>(null);
  const [homeSearchTarget, setHomeSearchTarget] = useState<HTMLDivElement | null>(null);
  const [sectorMenuHost, setSectorMenuHost] = useState<HTMLDivElement | null>(null);
  const [attendanceSettingsOpen, setAttendanceSettingsOpen] = useState(false);
  const [newClientOpen, setNewClientOpen] = useState(false);
  const [receivablesOpen, setReceivablesOpen] = useState(false);
  const [managerPendingOpen, setManagerPendingOpen] = useState(false);
  const [productReviewsOpen, setProductReviewsOpen] = useState(false);
  const [delegationHistoryOpen, setDelegationHistoryOpen] = useState(false);
  const [commissionsOpen, setCommissionsOpen] = useState(false);
  const [resultsMode, setResultsMode] = useState<"result" | "fixed">();
  const [configPanel, setConfigPanel] = useState<"journey" | null>(null);
  const [activeWidgetView, setActiveWidgetView] = useState<
    "journey" | "sales" | null
  >(initialAgendaOpen ? "journey" : null);
  const selectedSectorPage = workspace?.onBack ? workspace.selected : undefined;
  useLayoutEffect(() => {
    if (selectedSectorPage) setActiveWidgetView(null);
  }, [selectedSectorPage]);
  const [preferences, setPreferences] = useState<OperatorPreferences>(() =>
    loadOperatorPreferences(operator.operatorId),
  );

  const sharedAppearance = useOperatorAppearance();
  const interfaceScale = sharedAppearance?.scale ?? preferences.interfaceScale;

  const updatePreferences = (patch: Partial<OperatorPreferences>) => {
    const next = { ...preferences, ...patch };
    saveOperatorPreferences(operator.operatorId, patch);
    setPreferences(next);
  };

  const { credential, operator: liveOperator } = useOperatorAccess();
  const catalogAvailable = canReceiveCatalog(operator);
  const unit = operator.units?.find((value) => value !== "*") ?? "matriz";
  const marcosCashier = isMarcosCashier(operator, unit);
  const cashierHome = marcosCashier ||
    (operator.operatorId === "008" && operator.role === "caixa" && unit === "matriz");
  const cashierLabel = marcosCashier ? cashierName(operator.name) : "Caixa 01";
  const cashierPossessive = marcosCashier ? "de " + cashierLabel : "do Caixa 01";
  const handoff = pendingCashHandoff(useCashShiftWorkspace(
    marcosCashier && credential ? { credential, unit } : "skip",
  ));
  const canOpenRefunds = unit === "matriz" &&
    hasOperationalRole(liveOperator ?? operator, ["caixa", "gerente"], unit);
  const receivableScope = clientReceivableScope(credential, operator, unit);
  const pendingResets = useQuery(
    api.auth.pinReset.listPending,
    isManagerRole(operator.role) && credential ? { credential, unit } : "skip",
  );
  const productionAccess = useQuery(
    api.production.stations.access,
    credential ? { credential, unit } : "skip",
  );
  const modules = getModulesForRole(operator, {
    unit,
    separation: productionAccess?.stations.includes("separacao"),
    production: Boolean(
      productionAccess?.stations.some((s) => s !== "separacao"),
    ),
  }).filter(
    (module) =>
      module.id !== "delivery" ||
      operator.role !== "atendente" ||
      catalogAvailable,
  );

  const isManager = isManagerRole(operator.role);
  const delegation = useContext(OperatorDelegationContext);
  const ownerSetup = isOwnerRole((liveOperator ?? operator).role) && !delegation?.active;
  const canOpenHomeManagement = isManager && Boolean(credential);
  const showSales =
    activeWidgetView === "sales" && isManager && Boolean(credential);
  const canDelegateAgenda = hasOperationalRole(operator, [
    "gerente",
    "admin",
    "superadmin",
  ]);
  const [attentionOpen, setAttentionOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [checklistsOpen, setChecklistsOpen] = useState(false);
  const [managementOpen, setManagementOpen] = useState(false);
  const [managementSection, setManagementSection] = useState<"health" | "automations" | "sectors" | "first-sale" | "inventory">();
  const [setupUnit, setSetupUnit] = useState<string>();
  const [setupFinanceUnit, setSetupFinanceUnit] = useState<string>();
  const setupUnits = [...new Set((operator.units ?? [unit]).flatMap(option =>
    option === "*" ? ["matriz", "filial-1"] : [option]))];
  const selectedSetupUnit = setupUnit && setupUnits.includes(setupUnit) ? setupUnit : unit;
  const homeCards = Boolean(workspace?.panels);
  const [attentionInitialKey, setAttentionInitialKey] = useState<string>();
  const view = readAgendaView(
    preferences.widgetConfig.journey,
    canDelegateAgenda,
  );
  const range = agendaRange(view);
  const [agendaPagination, setAgendaPagination] = useState<{
    owner: string;
    cursors: (string | null)[];
  }>({ owner: "", cursors: [null] });
  const agendaOwner = JSON.stringify({ credential, unit, view, range });
  const cursors =
    agendaPagination.owner === agendaOwner ? agendaPagination.cursors : [null];
  const resumo = useQuery(
    api.dashboard.summary.orders,
    credential && isManager ? { credential, unit } : "skip",
  );
  const collaborators = useQuery(
    api.agenda.operational.collaborators,
    credential ? { credential, unit } : "skip",
  );
  const currentOperatorId = collaborators?.find(
    (person) => person.operatorId === operator.operatorId,
  )?._id;
  const agendaTasks = useQuery(
    api.agenda.operational.list,
    credential
      ? {
          credential,
          unit,
          ...range,
          scope: view.scope,
          paginationOpts: { cursor: cursors.at(-1) ?? null, numItems: 50 },
        }
      : "skip",
  );
  const todayItems: TodayAgendaItem[] = agendaTasks?.page ?? [];
  const createAgenda = useMutation(api.agenda.operational.create);
  const updateAgenda = useMutation(api.agenda.operational.update);
  const completeAgenda = useMutation(api.agenda.operational.complete);
  const showHeaderUnit = (operator.units?.length ?? 0) > 1;

  const online = useSyncExternalStore(subscribeConnectionChange, () => navigator.onLine, () => true);
  const healthItems = buildOperationalHealthInventory({ role: operator.role });
  const visibleHealthItems = getVisibleHealthItems(
    healthItems,
    operator.role,
  ).map((item) =>
    item.id === "catalogo" ? { ...item, label: "Cardápio" } :
      item.id === "internet" ? { ...item, status: online ? "online" as const : "offline" as const } : item,
  );

  const moduleRoutes: Partial<
    Record<ModuleId, Parameters<Props["onNavigate"]>[0]>
  > = {
    clientes: "clientes",
    usuarios: "usuarios",
    mesas: "mesas",
    pdv: "venda",
    acompanhamento: "presencial",
    producao: "producao",
    separacao: "separacao",
    caixa: "caixa",
    delivery: "delivery",
    estoque: "estoque",
    cardapio: "precos",
  };
  const hasModule = (id: ModuleId) =>
    modules.some((module) => module.id === id);
  const openAdministrative =
    onOpenAdministrative ??
    (() => {
      setAttentionInitialKey(undefined);
      setAttentionOpen(true);
    });
  const openOrders = onOpenOrders ?? ((destination: OrderDestination) =>
    onNavigate(destination.origin === "catalog"
      ? "delivery"
      : destination.section === "mesa" ? "mesas" : "presencial"));
  const openMyCancellations = onOpenMyCancellations ?? (() => {
    setAttentionInitialKey("cancellation-mine");
    setAttentionOpen(true);
  });
  const openRefunds = onOpenRefunds ?? (() => {
    setAttentionInitialKey("refunds");
    setAttentionOpen(true);
  });
  const hasOrderShortcut = !workspace || cashierHome || isManager ||
    workspace.sectors.some(({ page }) => page === "delivery" || page === "presencial");
  const primaryDockActions: OperationalAction[] = homeCards ? [
    { label: "Início", icon: House, active: !selectedSectorPage && !activeWidgetView, onClick: () => {
      setActiveWidgetView(null);
      workspace?.onBack?.();
    } },
    { label: "Checklists", icon: ListChecks, onClick: () => setChecklistsOpen(true) },
    { label: "Centro de Atenção", shortLabel: "Atenção", icon: Bell, onClick: openAdministrative },
    ...(canOpenHomeManagement ? [{ label: "Gestão", icon: LayoutDashboard, onClick: openManagement }] : []),
  ] : [
    ...(hasOrderShortcut ? [{
      label: cashierHome ? "Início" : "Pedidos",
      icon: cashierHome ? House : NotebookPen,
      active: !isManager,
      onClick: () => {
        setActiveWidgetView(null);
        if (isManager || (workspace && !cashierHome)) setOrdersOpen(true);
      },
    }] : []),
    ...(!workspace && !isManager && hasModule("pdv")
      ? [
          {
            label: "PDV",
            icon: Receipt,
            onClick: () => onNavigate("venda"),
          },
        ]
      : []),
    ...(!workspace && !isManager && hasModule("caixa")
      ? [{ label: "Caixa", icon: Wallet, onClick: () => onNavigate("caixa") }]
      : []),
    {
      label: "Agenda",
      icon: CalendarDays,
      onClick: () => {
        setActiveWidgetView("journey");
      },
    },
    ...(isManager ? [
      { label: "Centro de Atenção", shortLabel: "Atenção", icon: Bell, onClick: openAdministrative },
    ] : []),
    ...(hasModule("clientes") && (workspace || isManager)
      ? [{ label: "Clientes", icon: Users, onClick: () => onNavigate("clientes") }]
      : []),
    ...(!workspace && isManager ? [
      ...(hasModule("usuarios") ? [{ label: "Usuários e acessos", icon: Users, onClick: () => onNavigate("usuarios") }] : []),
      { label: "Gestão", icon: Settings, onClick: () => setManagementOpen(true) },
    ] : []),
    ...(!workspace && !isManager && hasModule("estoque")
      ? [
          {
            label: "Estoque",
            icon: Package,
            onClick: () => onNavigate("estoque"),
          },
        ]
      : []),
    ...(!workspace && !isManager && hasModule("clientes")
      ? [
          {
            label: "Clientes",
            icon: Users,
            onClick: () => onNavigate("clientes"),
          },
        ]
      : []),
  ];
  const bodyOrderActions: (OperationalAction & { id: ModuleId })[] = isManager
    ? []
    : modules
        .filter((module) =>
          ["delivery", "acompanhamento", "producao"].includes(module.id) ||
          (!cashierHome && module.id === "separacao"),
        )
        .map((module) => ({
          id: module.id,
          label: module.label,
          icon: module.icon,
          onClick: () => {
            const route = moduleRoutes[module.id];
            if (route) onNavigate(route);
          },
        }));
  const homeMenuActions: OperationalAction[] = [
    ...(handoff && onReceiveCashHandoff ? [{ label: "Receber turno do Caixa", icon: Wallet, onClick: () => onReceiveCashHandoff(unit) }] : []),
    ...bodyOrderActions.filter(({ id }) => !workspace?.sectors.some(({ page }) => page === moduleRoutes[id])),
    ...(!homeCards && isManager && credential && hasModule("caixa")
      ? [{ label: "Vendas de hoje", icon: Wallet, onClick: () => setActiveWidgetView("sales") }] : []),
    ...(!isManager && credential && (cashierHome || unit === "matriz")
      ? [{ label: "Meus cancelamentos", icon: ClipboardList, onClick: openMyCancellations }] : []),
    ...(!isManager && credential && canOpenRefunds
      ? [{ label: "Devoluções", icon: Undo2, onClick: openRefunds }] : []),
  ];
  const managerMenuGroups: DashboardMenuGroup[] = [
    ...(isManager
      ? [
          {
            label: "Gestão" as const,
            actions: [
              ...(onOpenReceivingSettings
                ? [
                    {
                      label: "Empresa e recebimentos",
                      onClick: () => onOpenReceivingSettings(unit),
                    },
                    ...(unit === "matriz" ? [{
                      label: "Catálogo Online e APIs",
                      onClick: () => onOpenReceivingSettings(unit, "catalogo"),
                    }, {
                      label: "Equipamentos do turno",
                      onClick: () => { setManagementOpen(false); onOpenReceivingSettings(unit, "equipamentos"); },
                    }] : []),
                  ]
                : []),
              {
                label: "Usuários e acessos",
                onClick: () => onNavigate("usuarios"),
              },
              ...(credential
                ? [
                    {
                      label: "Comissões",
                      onClick: () => setCommissionsOpen(true),
                    },
                  ]
                : []),
              ...(unit === "matriz"
                ? [
                    {
                      label: "Configuração do cardápio",
                      onClick: () => setAttendanceSettingsOpen(true),
                    },
                  ]
                : []),
              {
                label: "Pendências administrativas",
                onClick: () => setManagerPendingOpen(true),
              },
              { label: "Histórico e central", onClick: openAdministrative },
            ],
          },
        ]
      : []),
    ...(operator.role === "financeiro"
      ? [
          {
            label: "Gestão" as const,
            actions: [
              {
                label: "Conciliação e repasses",
                onClick: () => onNavigate("financeiro"),
              },
            ],
          },
        ]
      : []),
    ...(hasModule("clientes")
      ? [
          {
            label: "Clientes" as const,
            actions: [
              {
                label: "Clientes cadastrados",
                onClick: () => onNavigate("clientes"),
              },
              { label: "Novo cliente", onClick: () => setNewClientOpen(true) },
              ...(receivableScope
                ? [
                    {
                      label: "Contas a receber",
                      onClick: () => setReceivablesOpen(true),
                    },
                  ]
                : []),
            ],
          },
        ]
      : []),
    ...(hasModule("estoque")
      ? [
          {
            label: "Estoque" as const,
            actions: [
              { label: "Lista de preços", onClick: () => onNavigate("precos") },
              ...(workspace?.panels && isManager && onOpenStockSachets
                ? [{ label: "Conferência de sachês", onClick: onOpenStockSachets }] : []),
            ],
          },
        ]
      : []),
  ];
  const stockGroup = managerMenuGroups.find(({ label }) => label === "Estoque");
  const salesScope = isManager && credential && hasModule("caixa") ? { credential, unit } : undefined;
  const canManagePeople = isManager && hasModule("usuarios");
  function openManagement(section?: "first-sale") {
    setManagementSection(section === "first-sale" && ownerSetup ? section : undefined);
    setManagementOpen(true);
  }
  function openSetupDestination(target: SetupDestination) {
    if (target === "inventory") {
      setManagementSection("inventory");
      return;
    }
    setManagementOpen(false);
    switch (target) {
      case "company": onOpenReceivingSettings?.(selectedSetupUnit, "empresa"); break;
      case "catalog": onOpenReceivingSettings?.(selectedSetupUnit, "catalogo"); break;
      case "payments": onOpenReceivingSettings?.(selectedSetupUnit, "formas"); break;
      case "equipment": onOpenReceivingSettings?.(selectedSetupUnit, "equipamentos"); break;
      case "people": onNavigate("usuarios"); break;
      case "schedule":
        if (onOpenTeamSchedule) onOpenTeamSchedule(selectedSetupUnit);
        else onNavigate("usuarios");
        break;
      case "stock": onNavigate("estoque"); break;
      case "prices": onNavigate("precos"); break;
      case "costs": setSetupFinanceUnit(selectedSetupUnit); setResultsMode("fixed"); break;
      case "commissions": setSetupFinanceUnit(selectedSetupUnit); setCommissionsOpen(true); break;
    }
  }
  function openHomeSales() {
    setManagementOpen(false);
    if (onOpenCashSales) onOpenCashSales(unit);
    else onNavigate("caixa");
  }
  function openTeam() {
    setManagementOpen(false);
    onNavigate("usuarios");
  }
  function managementLink(label: string, action: () => void) {
    return <Button type="button" variant="ghost" className={operationalMenuRowClassName}
      onClick={() => { setManagementOpen(false); action(); }}>{label}</Button>;
  }
  const healthLabels = { online: "Online", warning: "Atenção", offline: "Offline", pending: "A verificar" } as const;

  if (attentionOpen) {
    return (
      <AttentionCenterPanel
        key={String(credential) + unit}
        open
        initialKey={attentionInitialKey}
        initialUnit={unit}
        onClose={() => setAttentionOpen(false)}
        pendingResets={pendingResets ?? []}
        scale={interfaceScale}
        onOpenAgenda={() => {
          setAttentionOpen(false);
          setActiveWidgetView("journey");
        }}
      />
    );
  }

  if (isManager && attendanceSettingsOpen) {
    return (
      <div
        className={cn(
          "flex flex-col overflow-hidden bg-background",
          operationalViewportClassName,
          interfaceScaleClasses[interfaceScale],
        )}
      >
        <header className="flex shrink-0 items-center gap-2 border-b bg-[#515735] px-3 py-2 text-[#f7c6a8] dark:bg-[#3d4634]">
          <HeaderSurfaceBackButton
            home
            onBack={() => setAttendanceSettingsOpen(false)}
            ariaLabel="Voltar ao Centro de Operações"
          />
          <h1 className="min-w-0 flex-1 text-lg font-semibold">Cardápio</h1>
          <Button
            asChild
            variant="ghost"
            size="lg"
            className="min-h-11 whitespace-nowrap px-2 font-bold text-inherit hover:text-inherit"
          >
            <a href="/cardapio" target="_blank" rel="noopener noreferrer">
              Ver cardápio
            </a>
          </Button>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-py-3 [overflow-anchor:none]">
          <div className="mx-auto w-full max-w-2xl space-y-2 p-3">
            <CatalogAttendanceSettings operatorId={operator.operatorId} collapsible />
            <CatalogMerchandisingSettings operatorId={operator.operatorId} collapsible />
            <CatalogHighlightsSettings operatorId={operator.operatorId} collapsible />
            <CatalogDeliverySettings collapsible />
            {credential && <CatalogCampaignSettings credential={credential} />}
          </div>
        </main>
      </div>
    );
  }

  const renderAdministrativePending: ComponentProps<
    typeof ManagerSummary
  >["pending"] = credential
    ? ({ expanded, onToggle, view }) => {
        const props = {
          unit,
          expanded,
          onToggle,
          view,
          onOpenCancellations: () => {
            if (onOpenCancellations) onOpenCancellations();
            else {
              setAttentionInitialKey("cancellations");
              setAttentionOpen(true);
            }
          },
          onOpenRefunds: () => {
            if (onOpenRefunds) onOpenRefunds();
            else {
              setAttentionInitialKey("refunds");
              setAttentionOpen(true);
            }
          },
          onOpenOther: () => {
            setAttentionInitialKey("pending-other");
            setAttentionOpen(true);
          },
          ownRequests:
            unit === "matriz" ? (
              <MyCancellationSummaryCard
                credential={credential}
                onOpen={() => {
                  if (onOpenMyCancellations) onOpenMyCancellations();
                  else {
                    setAttentionInitialKey("cancellation-mine");
                    setAttentionOpen(true);
                  }
                }}
              />
            ) : undefined,
        };
        return (
          <AdministrativeReadBoundary
            scopeKey={JSON.stringify([credential, unit, "manager-pending"])}
            fallback={<ManagerPendingCard {...props} />}
          >
            <ManagerPendingPanel credential={credential} {...props} />
          </AdministrativeReadBoundary>
        );
      }
    : undefined;

  const agenda = (
    <TodayAgendaCard
      key={String(credential) + unit}
      items={todayItems}
      unit={unit}
      view={view}
      loading={agendaTasks === undefined}
      collaborators={collaborators}
      currentOperatorId={currentOperatorId}
      currentOperatorName={operator.name}
      canCreateForOthers={canDelegateAgenda}
      scale={interfaceScale}
      full={activeWidgetView === "journey"}
      onConfigure={() => setConfigPanel("journey")}
      onViewFullAgenda={() => setActiveWidgetView("journey")}
      onCreateAgenda={async (input) => {
        if (!credential) throw Error("Não autenticado");
        await createAgenda({ ...input, credential, unit });
      }}
      onUpdateAgenda={async (input) => {
        if (!credential) throw Error("Não autenticado");
        await updateAgenda({ ...input, credential, unit });
      }}
      onCompleteAgenda={async (input) => {
        if (!credential) throw Error("Não autenticado");
        await completeAgenda({ ...input, credential, unit });
      }}
      hasPrevious={cursors.length > 1}
      hasNext={agendaTasks !== undefined && !agendaTasks.isDone}
      onPrevious={() =>
        setAgendaPagination({
          owner: agendaOwner,
          cursors: cursors.slice(0, -1),
        })
      }
      onNext={() => {
        if (agendaTasks && !agendaTasks.isDone)
          setAgendaPagination({
            owner: agendaOwner,
            cursors: [...cursors, agendaTasks.continueCursor],
          });
      }}
    />
  );
  const configuration =
    configPanel === "journey" ? (
      <WidgetConfigPanel
        key={agendaOwner}
        open
        value={view}
        manager={canDelegateAgenda}
        scale={interfaceScale}
        onClose={() => setConfigPanel(null)}
        onSave={(next) =>
          updatePreferences({
            widgetConfig: { ...preferences.widgetConfig, journey: next },
          })
        }
      />
    ) : null;
  if (activeWidgetView === "journey" && !workspace)
    return (
      <OperationalReadingSurface scale={interfaceScale}>
        <div
          className={`flex ${operationalStableViewportClassName} flex-col overflow-hidden bg-[#fbfaf7] text-[#27251f] dark:bg-[#0b0b0a] dark:text-[#f4eee4]`}
        >
          <OperationalPageHeader
            requestTabs
            home
            title="Agenda"
            guideId="agenda"
            unit={unit}
            onBack={onCloseInitialAgenda ?? (() => setActiveWidgetView(null))}
            backLabel={onCloseInitialAgenda ? "Voltar às entregas" : "Voltar ao Centro de Operações"}
          />
          <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
            <div className="mx-auto max-w-3xl">{agenda}</div>
          </main>
          {configuration}
        </div>
      </OperationalReadingSurface>
    );
  const navigationFallback = (
    <OperationalDock primaryActions={primaryDockActions} scale={interfaceScale} inline={isManager && !workspace} compact={workspace ? "inline" : undefined} />
  );
  const navigationDock = credential && homeCards ? (
    <OperationalActionReadBoundary key={`${credential}:${unit}`} fallback={navigationFallback}>
      <TurnChecklistDock scope={{ credential, unit }} primaryActions={primaryDockActions} scale={interfaceScale} compact="inline" />
    </OperationalActionReadBoundary>
  ) : credential ? (
    <AdministrativeReadBoundary
      scopeKey={JSON.stringify([credential, unit, "navigation-counters"])}
      fallback={navigationFallback}
    >
      <DashboardNavigationDock
        actions={primaryDockActions}
        credential={credential}
        operatorId={operator.operatorId}
        unit={unit}
        view={view}
        scale={interfaceScale}
        inline={isManager && !workspace}
        compact={workspace ? "inline" : undefined}
      />
    </AdministrativeReadBoundary>
  ) : navigationFallback;

  const Body = workspace ? "div" : "main";
  const openHomeRoutine = Boolean(workspace) && !showSales && activeWidgetView !== "journey";
  const sectorPage = homeCards && openHomeRoutine && workspace?.onBack
    ? workspace.sectors.find(({ page }) => page === workspace.selected)
    : undefined;
  const deliveryPage = sectorPage?.page === "delivery";
  const menuBelowStages = Boolean(sectorPage && !deliveryPage && sectorPage.page !== "presencial");
  const otherSectors = sectorPage && workspace ? workspace.sectors
    .filter(({ page }) => page !== sectorPage.page)
    .map(({ page, label, icon }) => ({ label, icon, onClick: () => workspace.onSelect(page) })) : [];
  return (
    <OperationalReadingSurface scale={interfaceScale}>
      <div
        className={cn(
          `flex ${operationalStableViewportClassName} flex-col overflow-hidden text-[#24261f] dark:text-[#f1f3ec]`,
          workspace ? "bg-[#f8f7f1] dark:bg-[#22261e]" :
            isManager ? "bg-[#f7f5ee] dark:bg-[#1e2119]" : "bg-[#f9faf6] dark:bg-[#161a18]",
          interfaceScaleClasses[interfaceScale],
        )}
      >
        <DashboardHeader
          operatorName={marcosCashier ? cashierLabel : operator.name}
          role={operator.role}
          unit={unit}
          showUnit={showHeaderUnit}
          healthItems={visibleHealthItems}
          interfaceScale={interfaceScale}
          onInterfaceScaleChange={(interfaceScale) =>
            updatePreferences({ interfaceScale })
          }
          onLogout={onLogout}
          onOpenAgenda={() => setActiveWidgetView("journey")}
          onOpenAttention={openAdministrative}
          compactMargins={isManager}
          inlineWorkspace={Boolean(workspace)}
          homeCards={homeCards ? { searchTarget: setHomeSearchTarget, sectors: workspace?.sectors,
            onOpenManagement: canOpenHomeManagement && !workspace?.disabled ? openManagement : undefined } : undefined}
          sector={sectorPage && workspace?.onBack ? {
            label: sectorPage.label, onBack: workspace.onBack, disabled: workspace.disabled,
            menuHost: menuBelowStages ? sectorMenuHost : undefined,
            contextOnly: true,
          } : undefined}
          hideRequestTabs={cashierHome || Boolean(workspace)}
          menuContent={
            workspace ? (close) => (
              <>
                <OperationalHomeMenuSlot close={close} onTarget={setHomeMenuTarget} />
                {!homeCards && <>
                  <DashboardMenuActions actions={homeMenuActions} close={close} />
                  {!isManager && <OperationalRequestRows sector="Início" />}
                  <DashboardModuleMenu groups={managerMenuGroups} onClose={close} />
                </>}
              </>
            ) : isManager || operator.role === "financeiro"
              ? (close) => (
                  <DashboardModuleMenu
                    groups={managerMenuGroups}
                    onClose={close}
                  />
                )
              : undefined
          }
        />
        {workspace && !homeCards ? <OperationalHomeSectorTabs embedded sectors={workspace.sectors} selected={openHomeRoutine ? workspace.selected : undefined}
          disabled={workspace.disabled} onSelect={(sector) => { setActiveWidgetView(null); workspace.onSelect(sector); }} /> :
          !workspace && quickAccess && quickAccess.sectors.length > 0 && <OperationalHomeSectorTabs {...quickAccess} />}
        <Body className={cn("min-h-0 flex-1 overscroll-contain",
          openHomeRoutine && (sectorPage || !homeCards) ? "overflow-hidden" : "overflow-y-auto",
          sectorPage && "flex flex-col")}>
          {credential && unit === "matriz" && !sectorPage && (
            <AdministrativeReadBoundary scopeKey={JSON.stringify([credential, unit, "equipment-requests"])}>
              <EquipmentHolderRequests scope={{ credential, unit }} />
            </AdministrativeReadBoundary>
          )}
          {workspace && (
            <Activity mode={openHomeRoutine ? "visible" : "hidden"}>
              <HomeMenuTargetContext.Provider value={homeMenuTarget}>
                {homeCards ? <>
                  <div hidden={Boolean(sectorPage)}>
                    <OperationalHomeCards key={JSON.stringify([credential, unit])} scope={credential ? { credential, unit } : null}
                      deliveryReception={catalogAvailable} workspace={workspace} />
                    {!isManager && homeMenuActions.length > 0 && (
                      <section aria-label="Outras rotinas" className="mx-auto w-full max-w-2xl p-2">
                        <DashboardMenuActions close={() => {}} actions={homeMenuActions} />
                      </section>
                    )}
                  </div>
                  <HomeSectorCardsContext.Provider value={true}>
                    <HomeSearchTargetContext.Provider value={sectorPage ? homeSearchTarget : null}>
                      <HomeSectorMenuHostContext.Provider value={menuBelowStages ? setSectorMenuHost : null}>
                        <OperationalSectorPanels key={JSON.stringify([credential, unit])} workspace={workspace}
                          scope={credential ? { credential, unit } : null} visible={Boolean(sectorPage)} />
                      </HomeSectorMenuHostContext.Provider>
                    </HomeSearchTargetContext.Provider>
                  </HomeSectorCardsContext.Provider>
                </> : <div id="operational-home-routine" className="h-full min-h-0 [--operational-embedded-height:100cqh] [container-type:size]">
                  {workspace.content}
                </div>}
              </HomeMenuTargetContext.Provider>
            </Activity>
          )}
          {workspace && activeWidgetView === "journey" ? (
            <section aria-label="Agenda" className="mx-auto max-w-3xl space-y-2 p-3">
              <HeaderSurfaceBackButton onBack={() => setActiveWidgetView(null)} ariaLabel="Voltar ao Centro de Operações" />
              {agenda}
            </section>
          ) : showSales && credential ? (
            <div className="mx-auto max-w-3xl space-y-3 p-3 md:p-4">
              <HeaderSurfaceBackButton
                onBack={() => {
                  setActiveWidgetView(null);
                  if (homeCards) openManagement();
                }}
                ariaLabel={homeCards ? "Voltar à Gestão" : "Voltar ao painel do gerente"}
              />
              <AdministrativeReadBoundary
                scopeKey={JSON.stringify([credential, unit, "manager-sales"])}
                fallback={
                  <p role="status">Vendas e margem indisponíveis agora.</p>
                }
              >
                <ManagerSalesPanel
                  key={JSON.stringify([credential, unit])}
                  credential={credential}
                  unit={unit}
                />
              </AdministrativeReadBoundary>
            </div>
          ) : workspace ? null : (
            <div className="mx-auto max-w-5xl space-y-4 p-3 md:p-4">
              {!isManager && (
                <div>
                  {!cashierHome && (
                    <p className="text-lg font-bold">
                      {greeting()}, {operator.name.split(" ")[0]}.
                    </p>
                  )}
                  <p className="capitalize text-[#4f534a] dark:text-[#d8d1c5]">
                    {todayLabel()}
                  </p>
                </div>
              )}
              {cashierHome && (
                  <CashierHomeModules
                    unit={unit}
                    sectionLabel={"Módulos " + cashierPossessive}
                    orderActions={bodyOrderActions}
                    onOpenCash={hasModule("caixa") ? () => onNavigate("caixa") : undefined}
                    cashHandoff={handoff && onReceiveCashHandoff ? {
                      source: cashierName(handoff.shift.owner.name),
                      amountCents: handoff.transfer.amountCents,
                      onReceive: () => onReceiveCashHandoff(unit),
                    } : undefined}
                  />
              )}
              {cashierHome && credential && (
                <section
                  aria-label={"Acompanhamento " + cashierPossessive}
                  className="divide-y divide-[#dfe1d6] rounded-xl border border-[#dfe1d6] bg-[#fffdf8] px-2 dark:divide-[#4b5346] dark:border-[#4b5346] dark:bg-[#282e25]"
                >
                  <CashierHomeShortcut label="Meus cancelamentos" icon={ClipboardList} onClick={openMyCancellations} />
                  {canOpenRefunds && (
                    <CashierHomeShortcut label="Devoluções" icon={Undo2} onClick={openRefunds} />
                  )}
                  <MainOperationalOverview credential={credential} unit={unit} presentation="shortcut" />
                </section>
              )}
              {isManager && (
                <>
                    <ManagerDashboard
                      unit={unit}
                      scope={credential ? { credential, unit } : undefined}
                      summary={resumo}
                      hasModule={hasModule}
                      onNavigate={onNavigate}
                      onOpenOrders={openOrders}
                      onOpenSales={() => setActiveWidgetView("sales")}
                    />
                  {navigationDock}
                </>
              )}
              {!isManager && !cashierHome && credential && unit === "matriz" && (
                <AdministrativeReadBoundary
                  scopeKey={JSON.stringify([
                    credential,
                    unit,
                    "cancellation-mine",
                  ])}
                  fallback={
                    <CancellationAccessCard
                      mine
                      onOpen={openMyCancellations}
                    />
                  }
                >
                  <MyCancellationSummaryCard
                    credential={credential}
                    onOpen={openMyCancellations}
                  />
                </AdministrativeReadBoundary>
              )}
              {!isManager &&
                !cashierHome &&
                credential &&
                canOpenRefunds && (
                  <AdministrativeReadBoundary
                    scopeKey={JSON.stringify([credential, unit, "refunds"])}
                    fallback={
                      <CancellationAccessCard
                        label="Devoluções"
                        ariaLabel="Abrir devoluções"
                        onOpen={openRefunds}
                      />
                    }
                  >
                    <RefundSummaryCard
                      credential={credential}
                      onOpen={openRefunds}
                    />
                  </AdministrativeReadBoundary>
                )}
              {!isManager && !cashierHome && credential && (
                <MainOperationalOverview credential={credential} unit={unit} />
              )}
              {!cashierHome && bodyOrderActions.length > 0 && (
                <section
                  aria-label="Pedidos"
                  className="grid grid-cols-2 gap-3"
                >
                  {bodyOrderActions.map(
                    ({ label, icon: Icon, onClick, badge }) => (
                      <Button
                        key={label}
                        type="button"
                        variant="outline"
                        size="lg"
                        aria-label={label}
                        className={`min-h-16 gap-2 font-semibold ${catalogReadingTextClassName}`}
                        onClick={onClick}
                      >
                        <Icon aria-hidden="true" className="size-5 shrink-0" />
                        {label}
                        {badge && <OperationalActionBadge badge={badge} />}
                      </Button>
                    ),
                  )}
                </section>
              )}
              {!isManager && modules.length === 0 && (
                <p>Nenhum módulo disponível. Fale com o gerente da unidade.</p>
              )}
            </div>
          )}
        </Body>
        {workspace && (!sectorPage || otherSectors.length > 0) && <footer inert={workspace.disabled || undefined}
          className="mx-auto w-full max-w-2xl shrink-0 px-2.5 pb-[max(0.25rem,env(safe-area-inset-bottom))]">
          {sectorPage ? <OperationalDock primaryActions={otherSectors} scale={interfaceScale} compact="inline" label="Ir para outro setor" /> : navigationDock}
        </footer>}
        {!workspace && !isManager && <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className="shrink-0"
        >
          {navigationDock}
        </motion.div>}
        {homeCards && credential && checklistsOpen && (
          <TurnChecklistsDialog key={unit} scope={{ credential, unit }} onClose={() => setChecklistsOpen(false)} />
        )}
        {(isManager || workspace && (homeCards || !cashierHome)) && ordersOpen && (
          <OperationalDialog open title="Pedidos" onClose={() => setOrdersOpen(false)}>
            {isManager ? <ManagerSummary
              result={resumo}
              overview={credential ? <MainOperationalOverview credential={credential} unit={unit} presentation="contents" /> : undefined}
              encomendas={credential && onOpenEncomendas ? (props) => (
                <AdministrativeReadBoundary scopeKey={JSON.stringify([credential, unit, "encomendas-summary"])}>
                  <EncomendaSummary {...props} credential={credential} unit={unit} onOpen={(stage) => {
                    if (workspace) setOrdersOpen(false);
                    onOpenEncomendas(stage);
                  }} />
                </AdministrativeReadBoundary>
              ) : undefined}
              conversationScope={credential ? { credential, unit } : undefined}
              onOpenTables={() => { if (workspace) setOrdersOpen(false); onNavigate("mesas"); }}
              onOpenOrders={(destination) => { if (workspace) setOrdersOpen(false); openOrders(destination); }}
            /> : workspace && (workspace.sectors.some(({ page }) => ["delivery", "entregas", "presencial", "mesas", "caixa"].includes(page))
              ? <DashboardMenuActions close={() => setOrdersOpen(false)} actions={workspace.sectors.flatMap(({ page, label, icon }) =>
                  ["delivery", "entregas", "presencial", "mesas", "caixa"].includes(page)
                    ? [{ label, icon, onClick: () => workspace.onSelect(page) }] : [])} />
              : <p className="p-3 text-sm text-muted-foreground">Nenhuma fila de pedidos disponível para este perfil.</p>)}
          </OperationalDialog>
        )}
        {(homeCards || managementSection === "first-sale" || managementSection === "inventory") && canOpenHomeManagement && managementOpen && credential && (
          <OperationalDialog open title={managementSection ? { health: "Saúde do sistema", automations: "Automações e aprovações", sectors: "Células setoriais",
            "first-sale": "Configuração Inicial · Passo a Passo até a Primeira Venda", inventory: "Inventário inicial" }[managementSection] : "Gestão"} onClose={() => setManagementOpen(false)}
            headerActions={<OperationalPageGuide title="Gestão" guideId="management" unit={unit} />}
            footer={managementSection && <Button type="button" variant="outline" onClick={() => setManagementSection(managementSection === "inventory" ? "first-sale" : undefined)}>
              {managementSection === "inventory" ? "Voltar à configuração inicial" : "Voltar à Gestão"}
            </Button>}>
            {managementSection === "first-sale" && ownerSetup ? (
              <div className="grid gap-2">
                {setupUnits.length > 1 && <label className="grid gap-1 text-sm font-semibold">Unidade
                  <select className="min-h-11 rounded-lg border bg-background px-3" value={selectedSetupUnit}
                    onChange={event => setSetupUnit(event.target.value)}>
                    {setupUnits.map(option => <option key={option} value={option}>{operationalUnitLabel(option)}</option>)}
                  </select>
                </label>}
                <OperationalActionReadBoundary key={selectedSetupUnit} fallback={<p role="alert">Não foi possível consultar a configuração desta unidade.</p>}>
                  <OwnerFirstSaleSetup scope={{ credential, unit: selectedSetupUnit }} openDestination={openSetupDestination} />
                </OperationalActionReadBoundary>
              </div>
            ) : managementSection === "inventory" && ownerSetup ? (
              <StockWorkspace key={selectedSetupUnit} credential={credential} unit={selectedSetupUnit}
                units={setupUnits} onSelectUnit={setSetupUnit} manager initialTab="inventory" />
            ) : managementSection === "automations" ? (
              <OperationalActionReadBoundary fallback={<p role="alert">Não foi possível consultar as automações.</p>}>
                <ManagerAutomationSettings scope={{ credential, unit }} onEquipment={unit === "matriz" && onOpenReceivingSettings ? () => {
                  setManagementOpen(false);
                  onOpenReceivingSettings(unit, "equipamentos");
                } : undefined} />
              </OperationalActionReadBoundary>
            ) : managementSection === "sectors" ? (
              <OperationalActionReadBoundary fallback={<p role="alert">Não foi possível consultar as células setoriais.</p>}>
                <SectorCells key={unit} scope={{ credential, unit }} />
              </OperationalActionReadBoundary>
            ) : managementSection === "health" ? (
              <ul className="divide-y divide-border">
                {visibleHealthItems.map(({ id, label, status, icon: Icon }) => (
                  <li key={id} className="flex min-h-11 items-center gap-2 py-2">
                    <Icon aria-hidden="true" className="size-5 shrink-0" />
                    <span className="flex-1">{label}</span><strong>{healthLabels[status]}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="grid gap-2">
                {ownerSetup && <Button type="button" variant="outline" className={operationalMenuRowClassName}
                  onClick={() => setManagementSection("first-sale")}>
                  <ClipboardList aria-hidden="true" />Configuração Inicial · Passo a Passo até a Primeira Venda
                </Button>}
                <OperationalActionReadBoundary fallback={<p role="alert">Não foi possível consultar o resumo do turno.</p>}>
                  <ManagerTurnOverview scope={{ credential, unit }} onSales={salesScope ? openHomeSales : undefined}
                    onCash={hasModule("caixa") ? () => { setManagementOpen(false); onNavigate("caixa"); } : undefined}
                    onCancellations={unit === "matriz" ? () => { setManagementOpen(false); setAttentionInitialKey("cancellations"); setAttentionOpen(true); } : undefined}
                    onRefunds={canOpenRefunds ? () => { setManagementOpen(false); openRefunds(); } : undefined}
                    onEquipment={unit === "matriz" && onOpenReceivingSettings ? () => { setManagementOpen(false); onOpenReceivingSettings(unit, "equipamentos"); } : undefined}
                    onAgenda={() => { setManagementOpen(false); setActiveWidgetView("journey"); }} />
                </OperationalActionReadBoundary>
                {isManager && <OperationalMenuGroup title="Equipe & Operação" icon={Users} defaultOpen>
                  {canManagePeople && managementLink("Usuários e Permissões", openTeam)}
                  {canManagePeople && managementLink("Escala de Trabalho", () => onOpenTeamSchedule ? onOpenTeamSchedule(unit) : onNavigate("usuarios"))}
                  {managementLink("Agenda de Tarefas", () => setActiveWidgetView("journey"))}
                  {credential && managementLink("Comissionamento", () => setCommissionsOpen(true))}
                  {credential && managementLink("Histórico de representação", () => setDelegationHistoryOpen(true))}
                </OperationalMenuGroup>}
                {(stockGroup || isManager) && <OperationalMenuGroup title="Produtos, Estoque & Custos" icon={Package}>
                  <Button variant="ghost" className={operationalMenuRowClassName} onClick={() => setManagementSection("sectors")}>Células setoriais</Button>
                  {managementLink("Catálogo e Lista de Preços", () => onNavigate("precos"))}
                  {isManager && credential && unit === "matriz" && managementLink("Revisões de cadastro", () => setProductReviewsOpen(true))}
                  {stockGroup && managementLink("Estoque e Inventário", () => onNavigate("estoque"))}
                  {stockGroup && workspace?.panels && isManager && onOpenStockSachets && managementLink("Conferência de sachês", onOpenStockSachets)}
                  {isManager && credential && managementLink("Custos fixos e margem mínima", () => setResultsMode("fixed"))}
                </OperationalMenuGroup>}
                {(isManager || salesScope || receivableScope || hasModule("clientes")) &&
                  <OperationalMenuGroup title="Financeiro & Resultados" icon={ChartNoAxesColumn}>
                    {salesScope && managementLink("Vendas e Faturamento por Setor", openHomeSales)}
                    {isManager && credential && managementLink("Lucro líquido por setor e comparativo", () => setResultsMode("result"))}
                    {receivableScope && managementLink("Contas a Receber", () => setReceivablesOpen(true))}
                    {isManager && unit === "matriz" && managementLink("Cancelamentos", () => {
                      setAttentionInitialKey("cancellations");
                      setAttentionOpen(true);
                    })}
                    {canOpenRefunds && managementLink("Devoluções", openRefunds)}
                    {isManager && <p className="px-3 py-2 text-sm text-muted-foreground">Contas a Pagar · Planejado</p>}
                    {hasModule("clientes") && managementLink("Clientes", () => onNavigate("clientes"))}
                  </OperationalMenuGroup>}
                {isManager && <OperationalMenuGroup title="Canais & Estrutura" icon={Settings}>
                  <Button variant="ghost" className={operationalMenuRowClassName} onClick={() => setManagementSection("automations")}>Automações e aprovações</Button>
                  {onOpenReceivingSettings && managementLink("Empresa e Recebimentos", () => onOpenReceivingSettings(unit))}
                  {unit === "matriz" && onOpenReceivingSettings && <>
                    {managementLink("Catálogo Online e APIs", () => onOpenReceivingSettings(unit, "catalogo"))}
                    {managementLink("Equipamentos do turno", () => onOpenReceivingSettings(unit, "equipamentos"))}
                  </>}
                  {unit === "matriz" && managementLink("Configuração do cardápio", () => setAttendanceSettingsOpen(true))}
                  {managementLink("Pendências administrativas", () => setManagerPendingOpen(true))}
                  {visibleHealthItems.length > 0 && <Button variant="ghost" className={operationalMenuRowClassName}
                    onClick={() => setManagementSection("health")}>Saúde do sistema</Button>}
                  <TechnicalManagementLink />
                </OperationalMenuGroup>}
              </div>
            )}
          </OperationalDialog>
        )}
        {!homeCards && isManager && managementOpen && managementSection !== "first-sale" && managementSection !== "inventory" && (
          <OperationalDialog open title="Gestão" onClose={() => setManagementOpen(false)}>
            {ownerSetup && <Button type="button" variant="outline" className={operationalMenuRowClassName}
              onClick={() => setManagementSection("first-sale")}>
              <ClipboardList aria-hidden="true" />Configuração Inicial · Passo a Passo até a Primeira Venda
            </Button>}
            <DashboardModuleMenu
              groups={managerMenuGroups.filter((group) => group.label === "Gestão")}
              initialGroup="Gestão"
              onClose={() => setManagementOpen(false)}
            />
            <TechnicalManagementLink />
          </OperationalDialog>
        )}
        {configuration}
        {isManager && credential && unit === "matriz" && productReviewsOpen && (
          <ProductReviewWorkspace scope={{ credential, unit }} onClose={() => setProductReviewsOpen(false)} />
        )}
        {isManager && credential && delegationHistoryOpen && (
          <DelegationHistory key={unit} scope={{ credential, unit }} onClose={() => setDelegationHistoryOpen(false)} />
        )}
        {isManager && credential && commissionsOpen && (
          <CommissionManagement
            scope={{ credential, unit: setupFinanceUnit ?? unit }}
            units={operator.units ?? [unit]}
            onClose={() => { setSetupFinanceUnit(undefined); setCommissionsOpen(false); }}
          />
        )}
        {isManager && credential && resultsMode && (
          <BusinessResults key={resultsMode} scope={{ credential, unit: setupFinanceUnit ?? unit }} units={operator.units ?? [unit]}
            owner={isOwnerRole(operator.role)} mode={resultsMode} onClose={() => { setSetupFinanceUnit(undefined); setResultsMode(undefined); }} />
        )}
        {isManager && managerPendingOpen && (
          <OperationalDialog
            open
            title="Pendências administrativas"
            onClose={() => setManagerPendingOpen(false)}
          >
            {renderAdministrativePending?.({
              expanded: true,
              onToggle: () => setManagerPendingOpen(false),
              view: "list",
            })}
          </OperationalDialog>
        )}
        {isManager && newClientOpen && (
          <CustomerEditor
            unit={unit}
            onClose={() => setNewClientOpen(false)}
            onSaved={() => undefined}
          />
        )}
        {receivablesOpen && receivableScope && (
          <ClientReceivableLookup
            scope={receivableScope}
            onClose={() => setReceivablesOpen(false)}
          />
        )}
      </div>
    </OperationalReadingSurface>
  );
}

function MyCancellationSummaryCard({
  credential,
  onOpen,
}: {
  credential: string;
  onOpen: () => void;
}) {
  const data = useQuery(cancellationMineSnapshotRef, {
    credential,
    unit: "matriz",
  });
  return (
    <CancellationAccessCard
      mine
      pendingCount={data ? data.pending + data.unread : undefined}
      onOpen={onOpen}
    />
  );
}

function RefundSummaryCard({
  credential,
  onOpen,
}: {
  credential: string;
  onOpen: () => void;
}) {
  const snapshot = useQuery(refundSnapshotRef, { credential, unit: "matriz" });
  return (
    <CancellationAccessCard
      label="Devoluções"
      ariaLabel="Abrir devoluções"
      pendingCount={snapshot?.count}
      onOpen={onOpen}
    />
  );
}
