import { OperationalAppearanceMenu } from "@/pages/dashboard/_components/OperationalAppearanceMenu";
import { OperationalMenuGroup, operationalMenuRowClassName } from "@/pages/dashboard/_components/OperationalMenuSection";
import { OrderQueueGrid } from "../catalog/_components/OrderQueueLayout";
import { OrderQueueViewControl } from "../catalog/_components/OrderQueueLayout";
import {
  OrderPaymentDetails,
  PaymentsReport,
} from "../operations/OrderPaymentDetails";
import {
  operationalLegacyViewportClassName,
  operationalViewportClassName,
} from "@/pages/dashboard/_components/OperationalViewport";
import { HeaderSurfaceBackButton } from "@/pages/catalog/_components/HeaderSurfaceBackButton";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { hasOperationalRole } from "@/convex/auth/rolePermissions";
import { storeDay } from "@/convex/operations/deliveryFilterContracts";
import { CatalogReadingSurface } from "../catalog/page";
import { OperationalPageHeader } from "../dashboard/_components/OperationalPageHeader";
import { OperationalSectorContext } from "../dashboard/_components/OperationalSectorSwitcher";
import { HomeSectorCardsContext, OperationalHomeRoutineGrid } from "../dashboard/_components/OperationalHome";
import { TrackingBoundary } from "../catalog/_components/OrderTracking";
import { Button } from "@/components/ui/button";
import { FinanceQueue } from "../operations/FinanceQueue";
import { RefundsPanel } from "../operations/RefundsPanel";
import { OperationalRequestRows } from "../dashboard/_components/OperationalRequestNavigation";
import { OperationalModuleRequests } from "../dashboard/_components/OperationalRequestsFooter";
import { operationalUnitLabel } from "../dashboard/_lib/unitLabel";
import { BusinessProfilePanel } from "../operations/BusinessProfilePanel";
import { ReturnTerminalPanel } from "../operations/TerminalPanel";
import { CashTurnNumerario, EquipmentWorkspace } from "../operations/EquipmentWorkspace";
import { OperationalActionReadBoundary } from "../dashboard/_components/OperationalActionReadBoundary";
import { OrderChangesQueue } from "../operations/OrderChanges";
import { AccountsPanel } from "../operations/AccountsPanel";
import { ReceivableClientsPanel } from "../operations/ReceivableClientsPanel";
import { AccountingReport } from "../operations/AccountingReport";
import { useContext, useEffect, useRef, useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { motion } from "motion/react";
import {
  ArrowLeft, Banknote, Bike, BookOpen, ChartNoAxesColumn, ChevronRight, CircleCheck, ClipboardCheck, Plus,
  CreditCard, FilePenLine, Layers, Printer, ReceiptText, TrendingUp,
  TriangleAlert, Undo2, UsersRound, Wallet,
} from "lucide-react";
import { toast } from "@/components/providers/operationToast";
import type { OperatorSession } from "@/App.tsx";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import FilaPedidoCard from "./_components/FilaPedidoCard.tsx";
import ModalFecharVenda from "./_components/ModalFecharVenda.tsx";
import { CashExpedition } from "./_components/CashExpedition";
import { CashShiftPanel, useCashShiftWorkspace } from "./_components/CashShiftPanel";
import { cashierName, isMarcosCashier } from "./_lib/cashierPresentation";
import { CashManualMovement } from "./_components/CashManualMovement";
import { CashSalesReport } from "./_components/CashSalesReport.tsx";
import { CashSectorSales } from "./_components/CashSectorSales";
import { OperationalOrderSearch } from "../catalog/_components/OperationalOrderSearch";
import { OperationalOrderContact } from "../catalog/_components/OperationalOrderContact";
import { ProductionPrintControl } from "../operations/ProductionPrintControl";
import { ProductionPrintHistory } from "../operations/ProductionPrintHistory";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import type { OrderCardSummary } from "@/convex/operations/orderCardContracts";
import {
  CashWorkspaceContext,
  PaymentCashVisitContext,
  type PaymentCashVisit,
} from "../operations/paymentCashVisit";

type Props = {
  initialHelpView?: import("@/auth/operationalNavigation").CashHelpSection;
  initialHelpUnit?: string;
  initialHandoff?: boolean;
  initialReceivables?: boolean;
  operator: OperatorSession;
  onBack: () => void;
  onOpenCustomers?: () => void;
  onBusyChange?: (busy: boolean) => void;
  initialPaymentVisit?: PaymentCashVisit;
};

const clientViews = [
  ["receivable", "A receber"],
  ["client-receivables", "Contas dos clientes"],
  ["comandas", "Comandas"],
] as const;
const expeditionViews = [
  ["expedition", "Antes da saída"],
  ["settlement", "Prestar contas"],
] as const;
const priorityViews = [
  ["terminals", "Equipamentos do turno", CreditCard],
  ["check", "Conferência de pagamentos", ClipboardCheck],
  ["refunds", "Devoluções", Undo2],
] as const;
const financialMenuViews = [
  ["reports", "Relatórios de vendas", ChartNoAxesColumn],
  ["accounts", "Plano de contas", BookOpen],
  ["financial-accounts", "Contas financeiras", Wallet],
] as const;
const drawerViews = [
  ["shift", "Caixa do dia", Wallet],
  ["statement", "Extrato", ReceiptText],
  ...financialMenuViews,
  ["manual-movement", "Novo lançamento", Plus],
] as const;
const cashAccountViews = [
  ["accounts", "Plano de contas"], ["financial-accounts", "Contas financeiras"], ["manual-movement", "Novo lançamento"],
] as const;
const otherViews = [
  ["receivable", "Clientes", UsersRound],
  ["expedition", "Expedição", Bike],
  ["completion", "Pendências financeiras", TriangleAlert],
  ["changes", "Alterações", FilePenLine],
  ["finalized", "Finalizados", CircleCheck],
  ["business", "Empresa e impressão", Printer],
  ["legacy", "PDV / anteriores", ReceiptText],
] as const;
type CashMenuView = (typeof drawerViews | typeof priorityViews | typeof otherViews)[number];
type CashView = (typeof clientViews | typeof expeditionViews)[number][0] | CashMenuView[0];
const areas = [
  { view: "receivable", label: "Clientes", Icon: UsersRound },
  { view: "expedition", label: "Expedição", Icon: Bike },
] as const;

function formatBRL(val: number) {
  return val.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

type CaixaPedido = {
  _id: Id<"pedidos">;
  numero: string;
  modalidadeAtendimento: string;
  canalOrigem: string;
  dataAbertura: string;
  totalBruto: number;
  cardSummary?: OrderCardSummary;
};

type VendaDoDia = {
  totalLiquido: number;
};

type CashScope = { credential: string; unit: string };
function LegacyCashPage({
  scope,
  onBack,
  onOpenSales,
  onOpenCustomers,
  fromReceivables,
}: {
  scope: CashScope;
  onBack: () => void;
  onOpenSales?: () => void;
  onOpenCustomers?: () => void;
  fromReceivables: boolean;
}) {
  const embedded = useContext(OperationalSectorContext)?.embedded;
  const homeCards = useContext(HomeSectorCardsContext);
  const [pedidoSelecionado, setPedidoSelecionado] = useState<{
    id: Id<"pedidos">;
    numero: string;
    totalBruto: number;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const pedidos = useQuery(api.caixa.vendas.listarPedidosParaPagamento, {
    ...scope,
    ...(search.trim() ? { search } : {}),
  }) as CaixaPedido[] | undefined;
  const vendasDoDia = useQuery(api.caixa.vendas.listarVendasDoDia, scope) as
    VendaDoDia[] | undefined;

  const fecharVenda = useMutation(api.caixa.vendas.fecharVenda);

  // Resumo do dia
  const totalDia = (vendasDoDia ?? []).reduce(
    (acc, v) => acc + v.totalLiquido,
    0,
  );
  const qtdVendas = vendasDoDia?.length ?? 0;

  const handleFechar = async (args: {
    formaPagamento: string;
    desconto: number;
    troco?: number;
  }) => {
    if (!pedidoSelecionado || loading || !mounted.current) return;
    setLoading(true);
    try {
      const res = await fecharVenda({
        ...scope,
        pedidoId: pedidoSelecionado.id,
        formaPagamento: args.formaPagamento,
        desconto: args.desconto > 0 ? args.desconto : undefined,
        troco: args.troco,
      });
      if (!mounted.current) return;
      toast.success(`Venda #${res.numero} registrada com sucesso!`);
      setPedidoSelecionado(null);
    } catch {
      if (mounted.current) toast.error("Erro ao registrar venda");
    } finally {
      if (mounted.current) setLoading(false);
    }
  };

  return (
    <div
      className={`flex flex-col ${operationalLegacyViewportClassName} bg-background`}
    >
      {embedded ? <OperationalPageHeader home={!fromReceivables} inlineHome title={fromReceivables ? "PDV / anteriores" : "Caixa"}
        onBack={fromReceivables ? onBack : undefined} queueControl={!fromReceivables && !homeCards ? (
        <OperationalHomeRoutineGrid label="Rotinas do Caixa" options={[
          { label: "Recebimentos", icon: Banknote, count: pedidos?.length, selected: true, disabled: true, onClick: () => {} },
        ]} />
      ) : undefined} viewControl={<OrderQueueViewControl tone="surface" />} navigationActions={<OperationalAppearanceMenu />} /> :
      <header className="flex items-center gap-3 px-4 py-3 border-b border-border bg-background/95 backdrop-blur sticky top-0 z-10">
        <HeaderSurfaceBackButton
          home
          onBack={onBack}
          ariaLabel="Voltar ao Centro de Operações"
        />
        <div className="flex-1 min-w-0">
          <h1 className="text-base font-bold text-foreground">Caixa</h1>
          <p className="text-xs text-muted-foreground">
            {pedidos === undefined
              ? "Carregando..."
              : `${pedidos.length} pedido${pedidos.length !== 1 ? "s" : ""} aguardando pagamento`}
          </p>
        </div>
        <OrderQueueViewControl tone="surface" />
        <div className="ml-auto">
          <OperationalAppearanceMenu />
        </div>
      </header>}

      {onOpenSales && <div className="flex flex-wrap gap-2 px-3 pt-2">
        <Button type="button" variant="outline" className="min-h-11" onClick={onOpenSales}>Vendas de hoje</Button>
        {onOpenCustomers && <Button type="button" variant="ghost" className="min-h-11" onClick={onOpenCustomers}>Clientes</Button>}
      </div>}
      {/* Resumo do dia */}
      <div className="flex gap-3 px-4 py-3 border-b border-border shrink-0">
        <div className="flex-1 bg-muted/40 rounded-xl px-3 py-2.5">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">
            Vendas hoje
          </p>
          <p className="text-lg font-bold text-foreground">{qtdVendas}</p>
        </div>
        <div className="flex-1 bg-[var(--brand-orange)]/10 rounded-xl px-3 py-2.5">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5 flex items-center gap-1">
            <TrendingUp size={9} /> Total
          </p>
          <p className="text-lg font-bold text-[var(--brand-orange)]">
            {formatBRL(totalDia)}
          </p>
        </div>
      </div>

      {/* Fila de pedidos */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="mb-3">
          <OperationalOrderSearch
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPedidoSelecionado(null);
            }}
          />
        </div>
        {pedidos === undefined ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-36 rounded-2xl bg-muted animate-pulse"
              />
            ))}
          </div>
        ) : pedidos.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 gap-3 text-center">
            <Banknote size={36} className="text-muted-foreground/40" />
            <p className="text-sm font-medium text-muted-foreground">
              Nenhum pedido aguardando pagamento
            </p>
            <p className="text-xs text-muted-foreground/60">
              Pedidos marcados como entregues aparecerão aqui.
            </p>
          </div>
        ) : (
          <OrderQueueGrid>
            {pedidos.map((p, i) => (
              <motion.div
                key={p._id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.2,
                  delay: i * 0.03,
                  ease: "easeOut" as const,
                }}
              >
                <FilaPedidoCard
                  numero={p.numero}
                  modalidade={p.modalidadeAtendimento}
                  canalOrigem={p.canalOrigem}
                  dataAbertura={p.dataAbertura}
                  totalBruto={p.totalBruto}
                  customer={p.cardSummary?.customerName}
                  facts={p.cardSummary}
                  paymentControl={(onBusyChange) => (
                    <OrderPaymentDetails
                      scope={{ ...scope, mode: "caixa" }}
                      order={{ kind: "presencial", pedidoId: p._id }}
                      onBusyChange={onBusyChange}
                    />
                  )}
                  itemSummary={p.cardSummary?.itemSummary}
                  itemCount={p.cardSummary?.itemCount}

                  sections={
                    <InlineOrderSection title="Histórico do pedido">
                      <ProductionPrintHistory
                        credential={scope.credential}
                        unit={scope.unit}
                        order={{ kind: "presencial", pedidoId: p._id }}
                      />
                    </InlineOrderSection>
                  }
                  tools={
                    <>
                      <ProductionPrintControl
                        attendance
                        credential={scope.credential}
                        unit={scope.unit}
                        order={{ kind: "presencial", pedidoId: p._id }}
                      />
                      <OperationalOrderContact
                        credential={scope.credential}
                        unit={scope.unit}
                        order={{ kind: "presencial", pedidoId: p._id }}
                        protocol={p.numero}
                      />
                    </>
                  }
                  contact={
                    <OperationalOrderContact
                      credential={scope.credential}
                      unit={scope.unit}
                      order={{ kind: "presencial", pedidoId: p._id }}
                      protocol={p.numero}
                      presentation="status"
                      expanded
                    />
                  }
                  onClick={() =>
                    setPedidoSelecionado({
                      id: p._id,
                      numero: p.numero,
                      totalBruto: p.totalBruto,
                    })
                  }
                />
              </motion.div>
            ))}
          </OrderQueueGrid>
        )}
      </div>

      {/* Modal de fechamento */}
      {pedidoSelecionado && (
        <ModalFecharVenda
          scope={{ ...scope, mode: "caixa" }}
          pedidoId={pedidoSelecionado.id}
          onRegistered={() => {
            toast.success("Pagamento conferido e venda registrada.");
            setPedidoSelecionado(null);
          }}
          numero={pedidoSelecionado.numero}
          totalBruto={pedidoSelecionado.totalBruto}
          onConfirm={handleFechar}
          onClose={() => setPedidoSelecionado(null)}
          loading={loading}
        />
      )}
    </div>
  );
}

export default function CaixaPage(props: Props) {
  return (
    <CashWorkspaceContext.Provider value={true}>
      <PaymentCashVisitContext.Provider
        value={props.initialPaymentVisit ?? null}
      >
        <CashPageContent {...props} />
      </PaymentCashVisitContext.Provider>
    </CashWorkspaceContext.Provider>
  );
}
function CashPageContent({ onBack, onOpenCustomers, onBusyChange, initialPaymentVisit, initialHelpView, initialHelpUnit, initialHandoff, initialReceivables }: Props) {
  const access = useOperatorAccess();
  const [refundBusy, setRefundBusy] = useState(false);
  const [view, setView] = useState<CashView>(
    initialPaymentVisit?.view ?? initialHelpView ?? (initialReceivables && !initialHandoff ? "receivable" : "shift"),
  );
  const [drawerPeriod, setDrawerPeriod] = useState<"day" | "shift">("day");
  const [receivingHandoff, setReceivingHandoff] = useState(false);
  const [showAccounting, setShowAccounting] = useState(false);
  const refundUnit =
    initialPaymentVisit?.unit ?? initialHelpUnit ??
    access.operator?.units.find((value) => value !== "*") ??
    "matriz";
  const allowedInUnit =
    (access.operator?.units.includes(refundUnit) || access.operator?.units.includes("*")) &&
    hasOperationalRole(access.operator, ["gerente", "caixa"], refundUnit);
  const sector = useContext(OperationalSectorContext);
  const homeCards = useContext(HomeSectorCardsContext);
  const onSummaryChange = sector?.onSummaryChange;
  const viewLabel = [...clientViews, ...expeditionViews, ...drawerViews, ...priorityViews, ...otherViews]
    .find(([value]) => value === view)?.[1];
  const currentTabLabel = refundUnit !== "matriz" ? "PDV / anteriores" :
    view === "shift" ? "Turno" : view === "receivable" ? "Recebimentos" : viewLabel;
  useEffect(() => {
    if (access.ready && allowedInUnit && !initialPaymentVisit && currentTabLabel) {
      onSummaryChange?.("caixa", currentTabLabel);
    }
  }, [access.ready, allowedInUnit, initialPaymentVisit, currentTabLabel, onSummaryChange]);
  const workspace = useCashShiftWorkspace(
    access.ready && access.credential && allowedInUnit && (refundUnit === "matriz" || initialPaymentVisit) &&
      (view === "shift" || view === "statement")
      ? { credential: access.credential, unit: refundUnit }
      : "skip",
  );
  if (!access.ready) return <p role="status">Carregando...</p>;
  if (!access.credential || !access.operator || !allowedInUnit)
    return <p role="alert">Acesso não autorizado. Faça login novamente.</p>;
  const unit = refundUnit;
  if (view === "legacy" || (unit !== "matriz" && !initialPaymentVisit && view !== "reports"))
    return (
      <CatalogReadingSurface>
        <TrackingBoundary
          key={`${access.credential}:${unit}`}
          audience="operator"
          className="contents"
        >
          <LegacyCashPage
            scope={{ credential: access.credential, unit }}
            onBack={view === "legacy" ? () => setView("receivable") : onBack}
            onOpenSales={() => setView("reports")}
            onOpenCustomers={onOpenCustomers}
            fromReceivables={view === "legacy" && unit === "matriz"}
          />
        </TrackingBoundary>
      </CatalogReadingSurface>
    );
  const expedition = expeditionViews.some(([value]) => value === view);
  const drawerView = drawerViews.some(([value]) => value === view);
  const cashAccountView = cashAccountViews.some(([value]) => value === view);
  const cashHeader = view === "shift";
  const salesUnits = [...new Set([unit, ...access.operator.units])]
    .filter(value => value !== "*" && hasOperationalRole(access.operator, ["gerente", "caixa"], value));
  const marcosCashier = isMarcosCashier(access.operator, unit);
  const focusedHandoff = cashHeader && marcosCashier && receivingHandoff;
  const cashierHomeScope = marcosCashier ||
    (access.operator.operatorId === "008" && access.operator.role === "caixa" && unit === "matriz");
  const cashDay = storeDay(Date.now());
  const otherShiftOwner = workspace?.otherShiftOwner;
  const views = expedition ? expeditionViews : clientViews;
  const showFormat = ["receivable", "comandas", "check", "completion", "finalized", "settlement"].includes(view);
  const menuRow = ([value, label, Icon]: CashMenuView) => (
    <Button
      key={value}
      type="button"
      variant="ghost"
      className={operationalMenuRowClassName}
      aria-pressed={view === value}
      onClick={() => setView(value)}
    >
      <Icon aria-hidden="true" className="size-5 shrink-0" />
      <span className="min-w-0 flex-1">{label}</span>
      <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
    </Button>
  );
  return (
    <CatalogReadingSurface>
      <main
        className={`flex ${operationalViewportClassName} flex-col overflow-hidden bg-[#fbfaf7] text-[#171717] dark:bg-background dark:text-foreground`}
      >
        <div inert={refundBusy || undefined}>
          <OperationalPageHeader
            inlineHome={!initialPaymentVisit}
            home={!initialPaymentVisit}
            title="Caixa"
            subtitle={cashHeader ? <span className="block text-xs font-medium">
              {operationalUnitLabel(unit)} · <strong>{marcosCashier ? cashierName(access.operator.name) : access.operator.name}</strong>
            </span> : <span className="block text-sm font-medium">{operationalUnitLabel(unit)}</span>}
            headerDetails={cashHeader ? {
              identity: <time dateTime={cashDay} className="block whitespace-nowrap text-xs font-medium tabular-nums">{cashDay.split("-").reverse().join("/")}</time>,
              actions: !focusedHandoff && otherShiftOwner && <span className="block truncate text-xs font-medium" title={`Turno com ${otherShiftOwner}`}>
                Turno com {otherShiftOwner}
              </span>,
            } : undefined}
            showHelpSearch={view !== "shift"}
            onBack={focusedHandoff ? undefined : onBack}
            backLabel={initialPaymentVisit ? "Voltar ao pagamento" : undefined}
            navigationActions={focusedHandoff ? <></> :
              <OperationalModuleRequests
                unit={unit}
                homeModule={cashierHomeScope ? "Caixa" : undefined}
                backLabel="Voltar ao Caixa"
              >
                <OperationalAppearanceMenu
                  title="Mais do Caixa"
                  context={[drawerView || view === "terminals" ? undefined : expedition ? "Expedição" : "Clientes", viewLabel].filter(Boolean).join(" · ")}
                  related={
                    <div className="border-t border-border/60 px-1 py-2">
                      <OperationalMenuGroup title="Rotinas relacionadas" icon={Layers}>
                        {otherViews.map(menuRow)}
                      </OperationalMenuGroup>
                    </div>
                  }
                >
                  {view !== "shift" && (
                    <Button type="button" variant="ghost" className={operationalMenuRowClassName} onClick={() => setView("shift")}>
                      <ArrowLeft aria-hidden="true" className="size-5 shrink-0" />
                      <span className="min-w-0 flex-1">Voltar aos lançamentos</span>
                    </Button>
                  )}
                  <OperationalRequestRows sector="Caixa" compact />
                  {priorityViews.map(menuRow)}
                  <OperationalMenuGroup title="Gestão financeira" icon={Wallet}>
                    {financialMenuViews.map(menuRow)}
                  </OperationalMenuGroup>
                  {showFormat && <OrderQueueViewControl presentation="menu" />}
                </OperationalAppearanceMenu>
              </OperationalModuleRequests>
            }
            actions={cashHeader && !focusedHandoff && <div role="group" aria-label="Período dos lançamentos" className="flex items-center gap-0.5">
              {([["day", "Dia inteiro"], ["shift", "Turno atual"]] as const).map(([key, label]) => (
                <Button key={key} type="button" variant="ghost" aria-pressed={drawerPeriod === key} onClick={() => setDrawerPeriod(key)}
                  className="min-h-11 px-1.5 text-[length:var(--catalog-text-xs,11px)] text-current hover:bg-white/10 hover:text-current aria-pressed:bg-[#f7c6a8] aria-pressed:text-[#303720]">
                  {label}
                </Button>
              ))}
            </div>}
            queueControl={view === "terminals" || (drawerView && (!sector?.embedded || initialPaymentVisit || focusedHandoff)) ? undefined : <>
              {sector?.embedded && !homeCards && !initialPaymentVisit && !focusedHandoff && (
                <OperationalHomeRoutineGrid label="Rotinas do Caixa" options={[
                  { label: "Recebimentos", icon: Banknote, selected: !drawerView,
                    onClick: () => setView("receivable") },
                  { label: "Turno", icon: Wallet, selected: drawerView, onClick: () => setView("shift") },
                ]} />
              )}
              {cashAccountView ? <nav aria-label="Plano e movimentações do Caixa" className="grid w-full grid-cols-3 gap-1.5">
                {cashAccountViews.map(([value, label]) => <Button key={value} type="button" variant="outline"
                  aria-pressed={view === value} onClick={() => setView(value)}
                  className="min-h-11 min-w-0 whitespace-normal border-white/30 bg-transparent px-1.5 text-xs text-current hover:bg-white/10 hover:text-current aria-pressed:bg-[#f7c6a8] aria-pressed:text-[#303720] dark:bg-transparent dark:text-current">
                  {label}
                </Button>)}
              </nav> : drawerView ? undefined :
              <nav aria-label="Caixa" className="grid w-full grid-cols-2 gap-2">
                {areas.map(({ view: entry, label, Icon }) => (
                  <Button
                    key={entry}
                    type="button"
                    variant="outline"
                    aria-pressed={expedition === (entry === "expedition")}
                    onClick={() => setView(entry)}
                    className="min-h-11 min-w-0 border-white/30 bg-transparent text-current hover:bg-white/10 hover:text-current aria-pressed:border-[#f7c6a8] aria-pressed:bg-[#f7c6a8] aria-pressed:text-[#303720] dark:bg-transparent dark:text-current"
                  >
                    <Icon aria-hidden="true" /> {label}
                  </Button>
                ))}
              </nav>
              }
            </>}
          />
        </div>
        {!initialPaymentVisit && !focusedHandoff && (view === "shift" || view === "reports" || view === "receivable") && (
          <div className="mx-auto grid w-full max-w-2xl shrink-0 gap-2 px-3 pt-2">
            <nav aria-label="Visões do Caixa" className="grid grid-cols-2 gap-2">
              {([["shift", "Turno"], ["reports", "Vendas de hoje"]] as const).map(([value, label]) =>
                <Button key={value} type="button" variant={view === value ? "contextualSelected" : "outline"}
                  className="min-h-11" aria-pressed={view === value} onClick={() => setView(value)}>{label}</Button>
              )}
            </nav>
            <div className="flex flex-wrap gap-2">
              {onOpenCustomers && <Button type="button" variant="ghost" className="min-h-11" onClick={onOpenCustomers}>
                <UsersRound aria-hidden="true" />Clientes
              </Button>}
              {unit === "matriz" && <Button type="button" variant="ghost" className="min-h-11" onClick={() => setView("terminals")}>
                <CreditCard aria-hidden="true" />Equipamentos
              </Button>}
            </div>
          </div>
        )}
        {!drawerView && <nav
          inert={refundBusy || undefined}
          aria-label={expedition ? "Filas de Expedição" : "Filas de Clientes"}
          className="mx-auto flex w-full max-w-2xl shrink-0 flex-wrap gap-2 px-3 pt-3"
        >
          {views.map(([value, label]) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant={view === value ? "default" : "outline"}
              className="min-h-11 min-w-0 whitespace-normal px-2 text-[length:var(--catalog-text-sm,13px)]"
              aria-pressed={view === value}
              onClick={() => setView(value)}
            >
              {label}
            </Button>
          ))}
        </nav>}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <TrackingBoundary key={view} audience="operator">
            {view === "expedition" ? (
              <CashExpedition scope={{ credential: access.credential, unit }} />
            ) : view === "client-receivables" ? (
              <ReceivableClientsPanel
                scope={{ credential: access.credential, unit, mode: "caixa" }}
              />
            ) : view === "refunds" ? (
              <RefundsPanel
                credential={access.credential}
                unit={unit}
                onBusyChange={(value) => {
                  setRefundBusy(value);
                  onBusyChange?.(value);
                }}
              />
            ) : view === "business" ? (
              <BusinessProfilePanel
                scope={{ credential: access.credential, unit }}
              />
            ) : view === "shift" || view === "statement" ? (
              <>
              {view === "shift" && unit === "matriz" && !focusedHandoff && !initialPaymentVisit && (
                <div className="mx-auto w-full max-w-2xl px-3 pt-3">
                  <OperationalActionReadBoundary fallback={<p role="alert">Não foi possível consultar o numerário do turno.</p>}>
                    <CashTurnNumerario scope={{ credential: access.credential, unit }} />
                  </OperationalActionReadBoundary>
                </div>
              )}
              <CashShiftPanel key={`${access.credential}:${unit}:${view}`} scope={{ credential: access.credential, unit }}
                workspace={workspace} period={drawerPeriod} statement={view === "statement"}
                compactHandoff={marcosCashier} initialHandoff={initialHandoff}
                onReceiptFocusChange={setReceivingHandoff}
                onOpenStatement={() => setView("statement")} />
              </>
            ) : view === "accounts" || view === "financial-accounts" ? (
              <AccountsPanel
                key={`${access.credential}:${unit}:${view}`}
                cashView={view === "accounts" ? "plan" : "financial"}
                scope={{ credential: access.credential, unit }}
              />
            ) : view === "manual-movement" ? (
              <CashManualMovement scope={{ credential: access.credential, unit }} onSaved={() => { setDrawerPeriod("shift"); setView("shift"); }} />
            ) : view === "reports" ? (
              <>
                <CashSectorSales key={`sales:${access.credential}:${unit}`}
                  scope={{ credential: access.credential, unit }} units={salesUnits} />
                <details className="mx-3 mb-3 rounded-xl border bg-card px-3" open={showAccounting}
                  onToggle={event => setShowAccounting(event.currentTarget.open)}>
                  <summary className="min-h-11 cursor-pointer py-3 font-medium">Relatórios contábeis e pagamentos</summary>
                  {showAccounting && <>
                    <CashSalesReport scope={{ credential: access.credential, unit }} />
                    <AccountingReport scope={{ credential: access.credential, unit }} allowedUnits={access.operator.units} />
                    <PaymentsReport scope={{ credential: access.credential, unit }} allowedUnits={access.operator.units} />
                  </>}
                </details>
              </>
            ) : view === "changes" ? (
              <OrderChangesQueue
                scope={{ credential: access.credential, unit, mode: "caixa" }}
              />
            ) : view === "terminals" ? (
              <EquipmentWorkspace scope={{ credential: access.credential, unit }}
                onOpenReturn={() => setView("settlement")} />
            ) : (
              <>
                <FinanceQueue
                  key={view}
                  scope={{ credential: access.credential, unit, mode: "caixa" }}
                  view={view}
                  cashPage
                />
                {view === "settlement" && (
                  <ReturnTerminalPanel scope={{ credential: access.credential, unit }} />
                )}
              </>
            )}
          </TrackingBoundary>
        </div>
      </main>
    </CatalogReadingSurface>
  );
}
