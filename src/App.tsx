import { OperationalNavigationContext, type CashHelpSection } from "./auth/operationalNavigation";
import { ReceivingSettings, type ReceivingSection } from "./pages/dashboard/_components/ReceivingSettings";
import { OperationalPageHeader } from "./pages/dashboard/_components/OperationalPageHeader";
import type { HomeOption, OperationalHomeWorkspace } from "./pages/dashboard/_components/OperationalHome";
import { useIsMobile } from "@/hooks/use-mobile";
import { PaymentsReport } from "./pages/operations/OrderPaymentDetails";
import { CorrectionOrderDestination } from "./pages/operations/CorrectionOrderDestination";
import {
  hasOperationalRole,
  hasSoloShiftAuthorization,
  isManagerRole,
  operationalRoles,
} from "@/convex/auth/rolePermissions";
import { OperatorContext, OperatorDelegationContext, useOperatorAccess } from "./auth/sessionCredential";
import {
  BrowserRouter,
  Route,
  Routes,
  useNavigate,
  useLocation,
} from "react-router-dom";
import {
  Activity,
  useCallback,
  Component,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Dialog } from "radix-ui";
import { toast } from "@/components/providers/operationToast";
import { OperatorSessionProvider } from "./auth/OperatorSessionProvider";
import { DefaultProviders } from "./components/providers/default.tsx";
import AuthCallback from "./pages/auth/Callback.tsx";
import LoginPage from "./pages/login/page.tsx";
import DashboardPage from "./pages/dashboard/page.tsx";
import UsuariosPage from "./pages/dashboard/usuarios/page.tsx";
import VendaPage from "./pages/venda/page.tsx";
import AdminPage from "./pages/admin/page.tsx";
import type { DeploymentShortcut } from "./pages/admin/_components/TechnicalDeployment";
import AcompanhamentoPage from "./pages/acompanhamento/page.tsx";
import NotFound from "./pages/NotFound.tsx";
import CaixaPage from "./pages/caixa/page.tsx";
import WhatsAppReceptionPage from "./pages/whatsapp/page.tsx";
import CatalogPage from "./pages/catalog/page.tsx";
import ClientesPage from "./pages/clientes/page";
import ProductionPage from "./pages/production/page";
import BasketReceivingPage from "./pages/operations/BasketReceivingPage";
import CatalogReceptionPage from "./pages/catalog-reception/page";
import { DispatchPage } from "./pages/operations/DispatchPage";
import { DeliveryPushLanding } from "./pages/operations/DeliveryPushLanding";
import { DeliveryPushDeviceBinding } from "./pages/operations/DeliveryPushSettings";
import { canReceiveCatalog } from "./pages/catalog-reception/access";
import PriceListPage from "./pages/price-list/page";
import PresencialPage from "./pages/presencial/page";
import EstoquePage from "./pages/estoque/page";
import type { PriceSelection } from "./pages/price-list/selection";
import type { OrderDestination } from "./pages/dashboard/_lib/orderNavigation";
import EncomendasPage from "./pages/encomendas/page";
import type { EncomendaStage } from "@/convex/encomendas/contracts";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import AttentionCenterPanel from "./pages/dashboard/_components/AttentionCenterPanel";
import { AdministrativeArrivalNotice } from "./pages/dashboard/_components/AdministrativeArrivalNotice";
import { AdministrativeArrivalProvider } from "./pages/dashboard/_components/AdministrativeArrivalPlacement";
import { OrderCancellationNotice } from "./pages/dashboard/_components/OrderCancellationNotice";
import { OperationalRequestsProvider } from "./pages/dashboard/_components/OperationalRequestsFooter";
import { WorkModeAuthorizations, WorkModeBar, WorkModeContext } from "./pages/dashboard/_components/WorkModeSwitcher";
import { OperationalSectorContext, type SectorSummaries } from "./pages/dashboard/_components/OperationalSectorSwitcher";
import { getQuickSectors, getWorkModes, type QuickSectorPage, type WorkMode } from "./pages/dashboard/_lib/modules";
import {
  OperationalViewport,
  OperationalPortalScope,
  OperationalNoticeSlot,
  useOperationalPersistentNotice,
} from "./pages/dashboard/_components/OperationalViewport";
import { NativeChatProvider } from "./pages/chat/NativeChatProvider";
import { NativeChatAlerts } from "./pages/chat/NativeChatAlerts";
import { OperatorAppearanceProvider } from "./components/providers/operatorAppearance";
import { OperationalGuideProvider } from "./pages/operations/OperationalGuide";
import { DelegationBanner } from "./pages/dashboard/_components/OperatorDelegation";

function InternalChatAlerts() {
  const access = useOperatorAccess();
  const location = useLocation();
  const publicCatalog = ["/cardapio", "/catalogo"].includes(location.pathname);
  const unit = access.operator?.units?.find((item) => item !== "*") ?? "matriz";
  return (
    <NativeChatAlerts
      key={`${access.credential ?? "signed-out"}:${unit}:${publicCatalog}`}
      scope={
        !publicCatalog && access.ready && access.credential && access.operator
          ? { audience: "operator", credential: access.credential, unit }
          : null
      }
    />
  );
}

export function AdministrativeLayer({
  children,
  busy,
  onClose,
  contextual = false,
}: {
  children: ReactNode;
  busy: boolean;
  onClose: () => void;
  contextual?: boolean;
}) {
  const { height } = useOperationalPersistentNotice();
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const [previousOrigin] = useState(() => {
    const focus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    return { focus, dialog: focus?.closest<HTMLElement>('[role="dialog"]') };
  });
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay
          data-administrative-contextual={contextual || undefined}
          className={`fixed inset-0 z-[129] ${contextual ? "bg-transparent" : "bg-background"}`}
        />
        <Dialog.Content
          ref={setContainer}
          aria-describedby={undefined}
          data-administrative-contextual={contextual || undefined}
          className={`fixed inset-0 z-[130] flex flex-col overflow-hidden ${contextual ? "bg-transparent" : "bg-background"} outline-none`}
          style={
            { "--operational-notice-height": `${height}px` } as CSSProperties
          }
          onEscapeKeyDown={(event) => {
            if (busy) event.preventDefault();
          }}
          onPointerDownOutside={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (previousOrigin.focus?.isConnected)
              previousOrigin.focus.focus({ preventScroll: true });
            else if (previousOrigin.dialog?.isConnected) {
              const target = previousOrigin.dialog.querySelector<HTMLElement>(
                'input:not([disabled]), textarea:not([disabled]), button:not([disabled]), [tabindex="0"]',
              );
              (target ?? previousOrigin.dialog).focus({ preventScroll: true });
            }
          }}
        >
          <Dialog.Title asChild>
            <span className="sr-only">Central Administrativa</span>
          </Dialog.Title>
          <OperationalPortalScope value={container}>
            <OperationalNoticeSlot busy={busy} />
            {children}
          </OperationalPortalScope>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export type OperatorSession = {
  operatorId: string;
  name: string;
  role: string;
  units?: string[];
  functionsByUnit?: import("@/convex/production/functions").UnitFunctions[];
};

export type AppPage =
  | "encomendas"
  | "recebimentos"
  | "financeiro"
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
  | "whatsapp";

type AppNavigation = {
  credential: string | null;
  page: AppPage;
  workMode?: WorkMode["id"];
  selection?: PriceSelection;
  saleUnit?: string;
  returnPage?: "estoque";
  orders?: OrderDestination;
  visitRevision?: number;
  cashFromSector?: boolean;
  stockSachets?: boolean;
  newSaleRequest?: number;
  encomendaStage?: EncomendaStage;
  agenda?: boolean;
  receiving?: { unit: string; section?: ReceivingSection };
  team?: { unit: string; tab: "people" | "schedule" | "permissions"; revision: number };
  cashHelp?: { unit: string; section?: CashHelpSection; receiveHandoff?: boolean; revision: number };
};

// Production is a separate authorized operational mode; legacy orders remain intact.
const requestSectors: Partial<Record<AppPage, string>> = {
  delivery: "Delivery",
  entregas: "Delivery",
  presencial: "Balcão",
  mesas: "Mesas",
  encomendas: "Encomendas",
  producao: "Produção",
  separacao: "Produção",
  caixa: "Caixa",
};

function CatalogRoute() {
  const { operator, ready, credential } = useOperatorAccess();
  const navigate = useNavigate();
  const staff =
    ready &&
    credential &&
    operator &&
    hasOperationalRole(operator, ["atendente", "gerente"]);
  return (
    <CatalogPage onBackToSystem={staff ? () => navigate("/") : undefined} />
  );
}

function AppRoutes() {
  const location = useLocation();
  const navigateRoute = useNavigate();
  const mobile = useIsMobile();
  useEffect(() => {
    const catalog =
      location.pathname === "/catalogo" || location.pathname === "/cardapio";
    let manifest = document.head.querySelector<HTMLLinkElement>(
      'link[rel="manifest"]',
    );
    if (!manifest) {
      manifest = document.createElement("link");
      manifest.rel = "manifest";
      document.head.appendChild(manifest);
    }
    manifest.href = catalog
      ? "/manifest.webmanifest"
      : "/operational.webmanifest";
  }, [location.pathname]);
  const access = useOperatorAccess();
  const { operator, ready, login, logout, credential } = access;
  const delegation = useContext(OperatorDelegationContext);
  const [navigation, setNavigation] = useState<AppNavigation>({ credential, page: "dashboard" });
  const destinationRevision = useRef(0);
  const [workAuthorization, setWorkAuthorization] = useState<{ credential: string; unit: string } | null>(null);
  const [administrativeCredential, setAdministrativeCredential] = useState<
    string | null
  >(null);
  const [administrativeTarget, setAdministrativeTarget] = useState<{
    credential: string;
    key: string;
    unit: string;
    order?: BasketOrder;
  } | null>(null);
  const [administrativeRevision, setAdministrativeRevision] = useState(0);
  const [correctedOrder, setCorrectedOrder] = useState<{
    credential: string;
    unit: string;
    order: BasketOrder;
  } | null>(null);
  const [administrativeBusy, setAdministrativeBusy] = useState<{
    owner: string;
    value: boolean;
  }>({ owner: "", value: false });
  const activeDecisionOwner = JSON.stringify([
    credential,
    administrativeRevision,
  ]);
  const decisionBusy =
    administrativeBusy.owner === activeDecisionOwner &&
    administrativeBusy.value;
  const currentDecisionOwner = useRef(activeDecisionOwner);
  currentDecisionOwner.current = activeDecisionOwner;
  const administrativeOpen = Boolean(
    credential && administrativeCredential === credential,
  );
  const workUnit = operator?.units.find((value) => value !== "*") ?? "matriz";
  const soloShift = ready && Boolean(credential && !delegation?.active && hasSoloShiftAuthorization(operator, workUnit));
  const workModes = useMemo(() => ready && credential && operator && !delegation?.active
    ? getWorkModes(operator, workUnit)
    : [], [ready, credential, operator, delegation?.active, workUnit]);
  const ownNavigation = navigation.credential === credential ? navigation : null;
  const workMode = workModes.find((mode) => mode.id === ownNavigation?.workMode);
  const currentNavigation = ownNavigation?.workMode && !workMode ? null : ownNavigation;
  useEffect(() => {
    if (ready && ownNavigation?.workMode && !workMode)
      setNavigation((current) => current === ownNavigation ? { credential, page: "dashboard" } : current);
  }, [ready, ownNavigation, workMode, credential]);
  const courierWorkspace = operator?.role === "delivery" && (!soloShift || !canReceiveCatalog(operator));
  const courierHome = courierWorkspace &&
    (!currentNavigation || currentNavigation.page === "dashboard" || currentNavigation.page === "entregas") &&
    !currentNavigation?.agenda;
  const requestedPage = courierHome ? "entregas" : currentNavigation?.page ?? "dashboard";
  const quickSectors = ready && credential && operator && !delegation?.active
    ? getQuickSectors(operator, workUnit, canReceiveCatalog(operator), soloShift, mobile && !courierWorkspace) : [];
  const quickSectorForPage = (page: AppPage) =>
    page === "mesas" && !quickSectors.some(sector => sector.page === "mesas") ? "presencial" : page;
  const sessionScope = JSON.stringify([
    credential, operator?.operatorId, operator?.role, workUnit, operator?.units,
    operator?.functionsByUnit, Boolean(delegation?.active),
  ]);
  const [summarySession, setSummarySession] = useState<{ scope: string; summaries: SectorSummaries }>();
  const sectorSummaries = summarySession?.scope === sessionScope ? summarySession.summaries : undefined;
  const rememberSectorSummary = useCallback((page: QuickSectorPage, text: string) => {
    setSummarySession(previous => {
      const summaries = previous?.scope === sessionScope ? previous.summaries : undefined;
      return summaries?.[page] === text ? previous : { scope: sessionScope, summaries: { ...summaries, [page]: text } };
    });
  }, [sessionScope]);
  const [sectorSession, setSectorSession] = useState<{
    scope: string;
    visits: Partial<Record<QuickSectorPage, AppNavigation>>;
  }>({ scope: sessionScope, visits: {} });
  let sectorVisits = sectorSession.scope === sessionScope ? sectorSession.visits : {};
  const hubEnabled = mobile && !courierWorkspace && quickSectors.length > 0;
  const homeRequested = hubEnabled && requestedPage === "dashboard" && !currentNavigation?.agenda;
  const courierNavigation = useMemo<AppNavigation>(() => ({ credential, page: "entregas" }), [credential]);
  const sectorNavigation = courierHome && currentNavigation?.page !== "entregas" ? courierNavigation : currentNavigation;
  const currentPage = requestedPage;
  const activeSector = quickSectors.find(({ page }) => page === quickSectorForPage(currentPage))?.page;
  const inlineHome = hubEnabled && Boolean(activeSector);
  if (activeSector && sectorNavigation && sectorVisits[activeSector] !== sectorNavigation) {
    sectorVisits = { ...sectorVisits, [activeSector]: sectorNavigation };
    setSectorSession({ scope: sessionScope, visits: sectorVisits });
  } else if (sectorSession.scope !== sessionScope) {
    setSectorSession({ scope: sessionScope, visits: {} });
  }
  const rememberedSector = (page: AppPage) => {
    const sector = quickSectors.find(item => item.page === quickSectorForPage(page));
    const lastVisit = sector && sectorVisits[sector.page];
    return lastVisit?.page === page ? lastVisit : undefined;
  };
  const requestSector = requestSectors[currentPage];
  const requestUnits = operator?.units.filter((unit) => unit !== "*") ?? [];
  if (operator?.units.includes("*") && !requestUnits.includes("matriz"))
    requestUnits.push("matriz");
  const hasRequestAccess = Boolean(
    ready &&
    credential &&
    operator &&
    (operationalRoles as readonly string[]).includes(operator.role) &&
    requestUnits.length &&
    location.pathname === "/",
  );
  const hasRequestFooter = hasRequestAccess && Boolean(requestSector || currentPage === "dashboard");
  const [cashBusyState, setCashBusyState] = useState({
    owner: "",
    value: false,
  });
  const activeCashOwner = JSON.stringify([credential, currentPage]);
  const currentCashOwner = useRef(activeCashOwner);
  currentCashOwner.current = activeCashOwner;
  const cashBusy =
    (currentPage === "caixa" || currentPage === "venda") &&
    cashBusyState.owner === activeCashOwner &&
    cashBusyState.value;
  const cashBusyGuard = useRef(cashBusy);
  cashBusyGuard.current = cashBusy;
  const handleWorkBusyChange = useCallback((value: boolean) => {
    if (currentCashOwner.current === activeCashOwner)
      setCashBusyState((previous) => previous.owner === activeCashOwner && previous.value === value
        ? previous : { owner: activeCashOwner, value });
  }, [activeCashOwner]);

  const openAdministrative = useCallback(
    (key?: string, unit?: string, order?: BasketOrder) => {
      if (cashBusyGuard.current) return;
      setAdministrativeTarget(
        credential && key && unit ? { credential, key, unit, order } : null,
      );
      setAdministrativeCredential(credential);
      setAdministrativeRevision((value) => value + 1);
    },
    [credential],
  );
  const openCancellations = useCallback(
    (unit: string) => {
      if (!decisionBusy) openAdministrative("cancellations", unit);
    },
    [decisionBusy, openAdministrative],
  );

  const handleLogin = (credential: string) => {
    login(credential);
  };

  const handleLogout = () => {
    void logout().catch(() =>
      toast.error("Erro ao conectar. Tente novamente."),
    );
  };

  const navigate = (
    page: AppPage,
    selection?: PriceSelection,
    returnPage?: "estoque",
    saleUnit?: string,
  ) => {
    if (cashBusyGuard.current) return;
    const workModeId = workMode && (!saleUnit || saleUnit === workUnit) &&
      (workMode.page === page || workMode.alternate?.page === page) ? workMode.id : undefined;
    const previous = !selection && !returnPage && !saleUnit ? rememberedSector(page) : undefined;
    setNavigation({ ...previous, credential, page, workMode: workModeId,
      ...(selection && { selection }),
      ...(saleUnit && { saleUnit }),
      ...((selection || saleUnit) && { visitRevision: ++destinationRevision.current }),
      ...(returnPage && { returnPage }),
    });
  };
  const openReceivingSettings = (unit: string, section?: ReceivingSection) => {
    if (cashBusyGuard.current || !isManagerRole(operator?.role) || !requestUnits.includes(unit)) return;
    setNavigation({ credential, page: "recebimentos", receiving: { unit, section } });
  };
  const openStockSachets = () => {
    if (cashBusyGuard.current || !isManagerRole(operator?.role)) return;
    setNavigation({ credential, page: "estoque", stockSachets: true, visitRevision: ++destinationRevision.current });
  };
  const openCashSection = (unit: string, section: CashHelpSection | "handoff") => {
    if (cashBusyGuard.current || !requestUnits.includes(unit) ||
        !hasOperationalRole(operator, ["gerente", "caixa"], unit)) return;
    setNavigation({
      credential, page: "caixa",
      workMode: unit === workUnit && workMode?.alternate?.page === "caixa" ? workMode.id : undefined,
      cashHelp: {
        unit,
        ...(section === "handoff" ? { receiveHandoff: true } : { section }),
        revision: ++destinationRevision.current,
      },
    });
  };
  const canOpenTechnicalShortcut = (target: DeploymentShortcut, unit: string) =>
    ready && Boolean(credential && !delegation?.active && !workDisabled && requestUnits.includes(unit) &&
      isManagerRole(operator?.role) && (target !== "catalog" || unit === "matriz"));
  const openTeam = (unit: string, tab: "people" | "schedule" | "permissions") => {
    if (cashBusyGuard.current || delegation?.active || !isManagerRole(operator?.role) || !requestUnits.includes(unit)) return;
    setNavigation({ credential, page: "usuarios", team: { unit, tab, revision: ++destinationRevision.current } });
  };
  const openTechnicalShortcut = (target: DeploymentShortcut, unit: string) => {
    if (!canOpenTechnicalShortcut(target, unit) || cashBusyGuard.current) return;
    if (target === "team") openTeam(unit, "schedule");
    else if (target === "catalog") openReceivingSettings(unit, "catalogo");
    else openReceivingSettings(unit, "fiscal");
    navigateRoute("/");
  };
  const canManageWork = Boolean(operator && isManagerRole(operator.role) && workModes.length);
  const workDisabled = cashBusy || decisionBusy || administrativeOpen || Boolean(correctedOrder);
  const switchWork = (id: WorkMode["id"], alternate = false) => {
    if (workDisabled || cashBusyGuard.current || !credential) return;
    const destination = workModes.find((mode) => mode.id === id);
    const page = alternate ? destination?.alternate?.page : destination?.page;
    if (!destination || !page) return;
    setNavigation({ ...rememberedSector(page), credential, page, workMode: page === "dashboard" ? undefined : id });
  };
  const selectSector = (page: QuickSectorPage) => {
    if (workDisabled || cashBusyGuard.current || !quickSectors.some(sector => sector.page === page)) return;
    const previous = sectorVisits[page];
    setNavigation(previous &&
      (!previous.workMode || workModes.some(mode => mode.id === previous.workMode))
      ? previous : { credential, page, cashFromSector: page === "caixa" });
  };
  const openHomeOption = (page: QuickSectorPage, option: HomeOption) => {
    if (workDisabled || cashBusyGuard.current || !quickSectors.some(sector => sector.page === page)) return;
    if (page === "presencial" || page === "mesas") {
      if (option !== "all" && option !== "preparing" && option !== "ready") return;
      const section = page === "mesas" ? "mesa" : "balcao";
      setNavigation({
        credential, page, visitRevision: ++destinationRevision.current,
        orders: option === "all" ? undefined : { origin: "presencial", stage: option, section },
      });
    } else if (page === "caixa" && (option === "receivable" || option === "shift")) {
      setNavigation({ credential, page, cashFromSector: option === "receivable", visitRevision: ++destinationRevision.current });
    } else if (page === "venda" && option === "new") {
      setNavigation({ ...sectorVisits[page], credential, page, newSaleRequest: ++destinationRevision.current });
    }
  };
  const showWorkAuthorization = canManageWork && workAuthorization?.credential === credential &&
    workAuthorization?.unit === workUnit && location.pathname === "/";
  const quickAccess = soloShift ? {
    sectors: quickSectors.filter(sector => sector.page !== "estoque"),
    selected: activeSector,
    disabled: workDisabled,
    onSelect: selectSector,
  } : undefined;
  const workContext = credential && operator && (workModes.length > 1 || canManageWork || soloShift) ? {
    credential, name: operator.name, unit: workUnit, modes: workModes,
    active: workMode, page: currentPage, canManage: canManageWork, disabled: workDisabled,
    quickAccess,
    select: switchWork,
    openAuthorizations: () => {
      if (canManageWork && !workDisabled && !cashBusyGuard.current)
        setWorkAuthorization({ credential, unit: workUnit });
    },
  } : null;
  const workPending = workMode?.queue && currentPage === "venda" && workContext ? {
    credential: workContext.credential, units: [workUnit], homeModule: workMode.queue,
    compactQueue: true, backLabel: "Voltar ao PDV",
    manager: isManagerRole(operator?.role), disabled: workDisabled, onOpen: openAdministrative,
  } : null;
  const routeAccess = workMode && operator?.units.includes("*") && !operator.units.includes(workUnit)
    ? { ...access, operator: { ...operator, units: [workUnit, ...operator.units] } }
    : access;

  const renderPage = (currentPage: AppPage, navigation: AppNavigation, workspace?: OperationalHomeWorkspace) => {
    const sector = requestSectors[currentPage];
    const needsRequests = hasRequestAccess && credential && (sector || currentPage === "dashboard");
    return (
      <OperationalRequestsProvider
        scope={needsRequests ? {
          credential,
          units: requestUnits,
          sector,
          manager: isManagerRole(operator?.role),
          disabled: workDisabled,
          onOpen: openAdministrative,
          onOpenAgenda: () => {
            if (!cashBusyGuard.current) setNavigation({ credential, page: "dashboard", agenda: true });
          },
        } : null}
      >
        {!ready ? null : operator ? (
          currentPage === "recebimentos" && credential && navigation.receiving &&
          isManagerRole(operator.role) && requestUnits.includes(navigation.receiving.unit) ? (
            <ReceivingSettings key={`${navigation.receiving.unit}:${navigation.receiving.section}`}
              scope={{ credential, unit: navigation.receiving.unit }}
              initialSection={navigation.receiving.section}
              onBack={() => navigate("dashboard")}
              openReport={() => openCashSection(navigation.receiving!.unit, "reports")} />
          ) : currentPage === "financeiro" && credential && requestUnits.length &&
          hasOperationalRole(operator, ["financeiro", "gerente", "caixa"], requestUnits[0]) ? (
            <div className="flex min-h-0 flex-1 flex-col bg-background">
              <OperationalPageHeader title="Conciliação e repasses" unit={requestUnits[0]} onBack={() => navigate("dashboard")} />
              <div className="min-h-0 flex-1 overflow-y-auto">
                <PaymentsReport scope={{ credential, unit: requestUnits[0] }} allowedUnits={requestUnits} />
              </div>
            </div>
          ) : currentPage === "usuarios" && isManagerRole(operator.role) ? (
            <UsuariosPage
              key={`${operator.operatorId}:${navigation.team?.revision ?? 0}`}
              operator={operator}
              initial={navigation.team}
              onBack={() => navigate("dashboard")}
            />
          ) : currentPage === "clientes" ? (
            <ClientesPage
              key={operator.operatorId}
              operator={operator}
              onBack={() => navigate("dashboard")}
            />
          ) : currentPage === "presencial" ||
            currentPage === "mesas" ? (
            <PresencialPage
              key={navigation.visitRevision}
              initialView={
                currentPage === "mesas" ? "mesa" : "balcao"
              }
              initialStage={
                navigation.orders?.origin === "presencial"
                  ? navigation.orders.stage
                  : undefined
              }
              initialSection={
                navigation.orders?.origin === "presencial"
                  ? navigation.orders.section
                  : undefined
              }
              onBack={() => navigate("dashboard")}
              onStartSale={() => navigate("venda")}
            />
          ) : currentPage === "encomendas" ? (
            <EncomendasPage
              initialStage={navigation.encomendaStage}
              onBack={() => navigate("dashboard")}
            />
          ) : currentPage === "entregas" ? (
            <DispatchPage
              mode="delivery"
              courierHome={courierHome}
              onOpenAgenda={courierHome ? () =>
                setNavigation({ credential, page: "dashboard", agenda: true }) : undefined}
              onBack={() => navigate("dashboard")}
            />
          ) : currentPage === "delivery" &&
            hasOperationalRole(
              operator,
              ["delivery"],
              operator.units.find((u) => u !== "*") ?? "matriz",
            ) &&
            !canReceiveCatalog(operator) ? (
            <DispatchPage onBack={() => navigate("dashboard")} />
          ) : currentPage === "delivery" &&
            canReceiveCatalog(operator) ? (
            <CatalogReceptionPage
              key={navigation.visitRevision}
              initialStage={
                navigation.orders?.origin === "catalog"
                  ? navigation.orders.stage
                  : undefined
              }
              onBack={() => navigate("dashboard")}
            />
          ) : currentPage === "estoque" ? (
            <EstoquePage
              key={navigation.visitRevision}
              initialSachets={navigation.stockSachets}
              onBack={() => navigate("dashboard")}
              homePrices={hubEnabled ? <PriceListPage inlineHome onBack={() => navigate("estoque")} onStartSale={(selection, unit) => navigate("venda", selection, undefined, unit)} /> : undefined}
              onOpenPrices={() =>
                navigate("precos", undefined, "estoque")
              }
            />
          ) : currentPage === "precos" ||
            currentPage === "catalogo" ? (
            <PriceListPage
              onBack={() =>
                navigate(navigation.returnPage ?? "dashboard")
              }
              backLabel={
                navigation.returnPage === "estoque"
                  ? "Voltar ao Estoque"
                  : undefined
              }
              onStartSale={(selection, unit) =>
                navigate("venda", selection, undefined, unit)
              }
            />
          ) : currentPage === "separacao" ? (
            <BasketReceivingPage
              onBack={() => navigate("dashboard")}
            />
          ) : currentPage === "producao" ? (
            <ProductionPage onBack={() => navigate("dashboard")} />
          ) : currentPage === "venda" ? (
            <VendaPage
              key={`${operator.operatorId}:${navigation.visitRevision ?? ""}`}
              operator={operator}
              initialSelection={navigation.selection}
              initialUnit={navigation.saleUnit}
              homeNewSaleRequest={navigation.newSaleRequest}
              onBack={() => navigate("dashboard")}
              onBusyChange={handleWorkBusyChange}
            />
          ) : currentPage === "acompanhamento" ||
            currentPage === "delivery" ? (
            <AcompanhamentoPage
              key={operator.operatorId}
              operator={operator}
              onBack={() => navigate("dashboard")}
              initialAba={
                currentPage === "delivery" ? "delivery" : "pedidos"
              }
            />
          ) : currentPage === "caixa" ? (
            <CaixaPage
              key={operator.operatorId + (navigation.cashHelp?.revision ?? navigation.visitRevision ?? "")}
              initialHelpView={navigation.cashHelp?.section}
              initialHelpUnit={navigation.cashHelp?.unit}
              initialHandoff={navigation.cashHelp?.receiveHandoff}
              initialReceivables={navigation.cashFromSector && workUnit === "matriz"}
              operator={operator}
              onBack={() => navigate("dashboard")}
              onOpenCustomers={() => navigate("clientes")}
              onBusyChange={(value) => {
                if (currentCashOwner.current === activeCashOwner)
                  setCashBusyState({
                    owner: activeCashOwner,
                    value,
                  });
              }}
            />
          ) : currentPage === "whatsapp" ? (
            <WhatsAppReceptionPage
              key={operator.operatorId}
              operator={operator}
              onBack={() => navigate("dashboard")}
              onLogout={handleLogout}
              onStartOrder={() => navigate("venda")}
            />
          ) : (
            <DashboardPage
              key={operator.operatorId + String(navigation.agenda)}
              operator={operator}
              onLogout={handleLogout}
              workspace={workspace}
              quickAccess={workspace ? undefined : quickAccess}
              onNavigate={navigate}
              onOpenReceivingSettings={openReceivingSettings}
              onOpenStockSachets={openStockSachets}
              initialAgendaOpen={navigation.agenda}
              onCloseInitialAgenda={operator.role === "delivery" && navigation.agenda
                ? () => navigate("entregas") : undefined}
              onOpenAdministrative={() => openAdministrative()}
              onOpenCancellations={() =>
                openAdministrative("cancellations", "matriz")
              }
              onOpenMyCancellations={() =>
                openAdministrative("cancellation-mine", "matriz")
              }
              onOpenRefunds={() =>
                openAdministrative("refunds", "matriz")
              }
              onReceiveCashHandoff={(unit) => openCashSection(unit, "handoff")}
              onOpenCashSales={(unit) => openCashSection(unit, "reports")}
              onOpenTeamSchedule={(unit) => openTeam(unit, "schedule")}
              onOpenOrders={(orders) =>
                setNavigation({
                  credential,
                  page:
                    orders.origin === "catalog"
                      ? "delivery"
                      : "presencial",
                  orders,
                  visitRevision: ++destinationRevision.current,
                })
              }
              onOpenEncomendas={(encomendaStage) =>
                setNavigation({
                  credential,
                  page: "encomendas",
                  encomendaStage,
                })
              }
            />
          )
        ) : (
          <LoginPage onOperatorLogin={handleLogin} />
        )}
      </OperationalRequestsProvider>
    );
  };

  const operationalPanels = Object.fromEntries(quickSectors.map(sector => {
        const visit = sectorVisits[sector.page];
        if (!visit) return [sector.page, null];
        const active = sector.page === activeSector;
        return [sector.page, (
          <Activity key={JSON.stringify([sessionScope, sector.page])} mode={active ? "visible" : "hidden"}>
            <OperationalSectorContext.Provider value={active ? {
              sectors: quickSectors, active: sector.page, disabled: workDisabled, select: selectSector,
              summaries: sectorSummaries,
              onSummaryChange: rememberSectorSummary,
              embedded: inlineHome,
            } : null}>
              {renderPage(visit.page, visit)}
            </OperationalSectorContext.Provider>
          </Activity>
        )];
      })) as NonNullable<OperationalHomeWorkspace["panels"]>;
  const renderWorkspace = () => (
    <>
      {hubEnabled ? (
        <Activity mode={inlineHome || homeRequested ? "visible" : "hidden"}>
          {renderPage("dashboard", { credential, page: "dashboard" }, {
            sectors: quickSectors, selected: activeSector, disabled: workDisabled,
            onSelect: selectSector, panels: operationalPanels, onOpenOption: openHomeOption,
            summaries: sectorSummaries, onBack: () => navigate("dashboard"),
          })}
        </Activity>
      ) : Object.values(operationalPanels)}
      {!activeSector && !homeRequested && (
        <div key={currentPage} className="contents">
          {renderPage(currentPage, currentNavigation ?? { credential, page: currentPage })}
        </div>
      )}
    </>
  );

  if (location.pathname.replace(/\/+$/, "") === "/admin") {
    return <OperatorContext.Provider value={routeAccess}>
      <AdminPage canOpenShortcut={canOpenTechnicalShortcut} onOpenShortcut={openTechnicalShortcut} />
    </OperatorContext.Provider>;
  }

  return (
    <AdministrativeArrivalProvider
      key={credential ?? "anonymous"}
      urgentInFooter={hasRequestFooter}
    >
      <OperationalNavigationContext.Provider
        value={{
          page: currentPage,
          navigate,
          openReceivingSettings,
          openCashSection,
          openTeam,
          openHistory: () => openAdministrative(),
          openCorrectedOrder: (unit, order) => {
            if (!credential) return;
            setAdministrativeCredential(null);
            setCorrectedOrder({ credential, unit, order });
          },
        }}
      >
        <DeliveryPushDeviceBinding
          credential={ready && operator && !delegation?.active ? credential : null}
        />
        <WorkModeContext.Provider value={workContext}>
        <OperationalViewport
          notice={
            <>
              {workMode && !inlineHome && location.pathname === "/" && (
                <OperationalRequestsProvider scope={workPending}>
                  <WorkModeBar showPending={Boolean(workPending)}
                    onReceive={currentPage === "venda" && workMode.id === "caixa"
                      ? () => openCashSection(workUnit, "check") : undefined} />
                </OperationalRequestsProvider>
              )}
              {location.pathname === "/" && !courierHome && (
                <DelegationBanner
                  inline={currentPage === "caixa" || currentPage === "dashboard"}
                  compact={operator?.role === "delivery"}
                />
              )}
              <OrderCancellationNotice
                onOpen={openCancellations}
                onOpenMine={(changeId, unit) => {
                  if (!decisionBusy)
                    openAdministrative(`cancellation-mine:${changeId}`, unit);
                }}
                disabled={decisionBusy || cashBusy}
                onOpenRefunds={(unit, recordId) => {
                  if (!decisionBusy)
                    openAdministrative(
                      recordId ? `refund:${recordId}` : "refunds",
                      unit,
                    );
                }}
                onOpenRefundResult={(changeId, unit) => {
                  if (!decisionBusy)
                    openAdministrative(`refund-result:${changeId}`, unit);
                }}
              />
              <AdministrativeArrivalNotice
                hidden={administrativeOpen}
                disabled={decisionBusy || cashBusy}
                onOpen={openAdministrative}
              />
            </>
          }
        >
          <OperationalGuideProvider scopeKey={`${credential}:${currentPage}:${workUnit}`} unit={workMode ? workUnit : undefined}>
          <div inert={administrativeOpen || undefined}>
            <OperatorContext.Provider value={routeAccess}>
              <Routes>
                <Route
                  path="/"
                  element={renderWorkspace()}
                />
                <Route path="/auth/callback" element={<AuthCallback />} />
                <Route
                  path="/entregas/aviso/:alertId"
                  element={<DeliveryPushLanding />}
                />
                <Route path="/cardapio" element={<CatalogRoute />} />
                <Route path="/catalogo" element={<CatalogRoute />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </OperatorContext.Provider>
          </div>
          {showWorkAuthorization && <WorkModeAuthorizations close={() => setWorkAuthorization(null)} />}
          {correctedOrder?.credential === credential && credential && (
            <AdministrativeLayer
              busy={false}
              onClose={() => setCorrectedOrder(null)}
            >
              <CorrectionOrderDestination
                {...correctedOrder}
                onBack={() => setCorrectedOrder(null)}
              />
            </AdministrativeLayer>
          )}
          {administrativeOpen && (
            <AdministrativeLayer
              contextual={
                administrativeTarget?.credential === credential &&
                Boolean(administrativeTarget?.key)
              }
              busy={decisionBusy}
              onClose={() => setAdministrativeCredential(null)}
            >
              <AttentionCenterPanel
                key={activeDecisionOwner}
                open
                returnToOrigin={
                  administrativeTarget?.credential === credential &&
                  Boolean(administrativeTarget?.key)
                }
                initialKey={
                  administrativeTarget?.credential === credential
                    ? administrativeTarget.key
                    : undefined
                }
                initialUnit={
                  administrativeTarget?.credential === credential
                    ? administrativeTarget.unit
                    : undefined
                }
                initialConferenceOrder={
                  administrativeTarget?.credential === credential
                    ? administrativeTarget.order
                    : undefined
                }
                onClose={() => setAdministrativeCredential(null)}
                onBusyChange={(value) =>
                  currentDecisionOwner.current === activeDecisionOwner &&
                  setAdministrativeBusy({ owner: activeDecisionOwner, value })
                }
                onOpenAgenda={() => {
                  setAdministrativeCredential(null);
                  setNavigation({
                    credential,
                    page: "dashboard",
                    agenda: true,
                  });
                }}
              />
            </AdministrativeLayer>
          )}
          </OperationalGuideProvider>
        </OperationalViewport>
        </WorkModeContext.Provider>
        <InternalChatAlerts />
      </OperationalNavigationContext.Provider>
    </AdministrativeArrivalProvider>
  );
}

class DelegatedRouteBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed ? (
      <>
        <DelegationBanner />
        <p role="alert" className="p-3">Não foi possível carregar o painel durante a representação.</p>
      </>
    ) : this.props.children;
  }
}

function OperationalRoutes() {
  const { operator, credential } = useOperatorAccess();
  const delegation = useContext(OperatorDelegationContext);
  const unit = operator?.units.find((value) => value !== "*");
  const key = JSON.stringify([credential, unit]);
  return delegation?.active
    ? <DelegatedRouteBoundary key={key}><AppRoutes /></DelegatedRouteBoundary>
    : <AppRoutes key={key} />;
}

export default function App() {
  return (
    <DefaultProviders>
      <OperatorSessionProvider>
        <BrowserRouter>
          <OperatorAppearanceProvider>
            <NativeChatProvider>
              <OperationalRoutes />
            </NativeChatProvider>
          </OperatorAppearanceProvider>
        </BrowserRouter>
      </OperatorSessionProvider>
    </DefaultProviders>
  );
}
