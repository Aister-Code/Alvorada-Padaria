import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ChevronRight, FolderOpen, LayoutDashboard, type LucideIcon } from "lucide-react";
import { useQuery } from "convex/react";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { formatCheckoutMoney } from "@/pages/catalog/_components/checkoutPayment";
import { deliveryPendenciesRef } from "@/pages/catalog-reception/DeliveryPendencies";
import { useOperationalQueueNotices } from "../_lib/useOperationalQueueNotices";
import type { QuickSectorPage } from "../_lib/modules";
import { AdministrativeReadBoundary } from "./AdministrativeReadBoundary";
import type { HomeOption, OperationalHomeWorkspace } from "./OperationalHome";
import "./OperationalHomeCards.css";

const deliveryOpen = ["received", "preparing", "ready", "delivery", "returning", "settlement"];
const counterStages = ["balcao", "open", "preparing", "ready", "delivered", "served"];
const tableStages = ["mesa", "open", "preparing", "ready", "delivered", "served"];
const homeOrder = ["delivery", "entregas", "mesas", "presencial", "venda", "caixa", "estoque"] satisfies QuickSectorPage[];

type Scope = { credential: string; unit: string };
type Summary = { label: string; accessibleLabel?: string; count?: number | string | null };
type Choice = Summary & { value: HomeOption; detail?: string };
type Metrics = { novelty: boolean; total?: number; choices: Choice[]; deliverySummary?: Summary[] };

function queueChange(queues: ReturnType<typeof useOperationalQueueNotices>["data"], stages: string[]) {
  return queues?.queues.filter(({ value }) => stages.includes(value));
}

export function OperationalHomeCards({ workspace, scope, deliveryReception = true, management }: {
  workspace: OperationalHomeWorkspace;
  scope: Scope | null;
  deliveryReception?: boolean;
  management?: ReactNode;
}) {
  return <div data-home-sector-cards>
    <div className="mx-auto grid w-full max-w-2xl gap-[9px]">
      {[...workspace.sectors].sort((a, b) => homeOrder.indexOf(a.page) - homeOrder.indexOf(b.page)).map((sector) => (
        <HomeCard key={sector.page} sector={sector} workspace={workspace} scope={scope} deliveryReception={deliveryReception} />
      ))}
      {management}
    </div>
  </div>;
}

type ManagementLink = { label: string; icon: LucideIcon; onClick: () => void };

export function HomeManagementCard({ sales, stock, health, links, onOpen, disabled }: {
  sales?: { scope: Scope; onClick: () => void };
  stock?: () => void;
  health?: { count: number; onClick: () => void };
  links: ManagementLink[];
  onOpen: () => void;
  disabled: boolean;
}) {
  const metricId = useId();
  return <section className="home-sector-card home-management-card" aria-label="Gestão">
    <Button type="button" variant="ghost" className="home-sector-heading" aria-label="Abrir Gestão" disabled={disabled} onClick={onOpen}>
      <span className="home-sector-heading-row">
        <span className="home-sector-glyph"><LayoutDashboard aria-hidden="true" /></span>
        <span>Gestão</span>
        <ChevronRight aria-hidden="true" className="ml-auto shrink-0 text-[#8c422d]" />
      </span>
    </Button>
    {(sales || stock || health) && <div className="home-management-metrics">
      {sales && <Button type="button" variant="ghost" aria-label="Vendas de hoje" aria-describedby={`${metricId}-sales`}
        disabled={disabled} onClick={sales.onClick}>
        <strong id={`${metricId}-sales`} className="tabular-nums">
          <AdministrativeReadBoundary scopeKey={JSON.stringify(sales.scope)} fallback="Indisponível">
            <SalesTotal scope={sales.scope} />
          </AdministrativeReadBoundary>
        </strong>
        <span>Vendas de hoje</span>
      </Button>}
      {stock && <Button type="button" variant="ghost" aria-label="Estoque" disabled={disabled} onClick={stock}>
        <strong>Consultar</strong><span>Estoque</span>
      </Button>}
      {health && <Button type="button" variant="ghost" aria-label="Saúde do sistema" aria-describedby={`${metricId}-health`}
        disabled={disabled} data-alert={health.count > 0 || undefined} onClick={health.onClick}>
        <strong id={`${metricId}-health`}>{health.count === 0 ? "Consultar" : health.count === 1 ? "1 verificação" : `${health.count} verificações`}</strong>
        <span>Saúde do sistema</span>
      </Button>}
    </div>}
    {links.length > 0 && <div className="home-management-links">
      {links.map(({ label, icon: Icon, onClick }) => (
        <Button key={label} type="button" variant="ghost" disabled={disabled} onClick={onClick}>
          <Icon aria-hidden="true" />{label}
        </Button>
      ))}
    </div>}
  </section>;
}

function SalesTotal({ scope }: { scope: Scope }) {
  const data = useQuery(api.dashboard.managerSales.read, { ...scope, sector: "all", shift: "all" });
  return data ? `${formatCheckoutMoney(data.soldCents)}${data.limited ? " (parcial)" : ""}` : "—";
}

function HomeCard({ sector, workspace, scope, deliveryReception }: {
  sector: OperationalHomeWorkspace["sectors"][number];
  workspace: OperationalHomeWorkspace;
  scope: Scope | null;
  deliveryReception: boolean;
}) {
  const { page, label, icon: Icon } = sector;
  const [metrics, setMetrics] = useState<Metrics>();
  const total = metrics?.total;
  const totalStatus = page === "presencial" ? "em andamento" : "em aberto";
  const novelty = metrics?.novelty;
  const activeSale = page === "venda" && workspace.summaries?.[page] === "Pedido em andamento";
  const summary: Summary[] = page === "delivery" && deliveryReception ? metrics?.deliverySummary ?? [
    { label: "Prontos" }, { label: "Entrega" }, { label: "Acerto" },
  ] : metrics?.choices ?? homeChoices(page, scope?.unit);

  return <>
    {scope && <AdministrativeReadBoundary scopeKey={JSON.stringify([scope, page])} fallback={null}>
      <HomeCardData page={page} visible={workspace.selected === page} scope={scope}
        deliveryReception={deliveryReception} onChange={setMetrics} />
    </AdministrativeReadBoundary>}
    <section className="home-sector-card" aria-label={label} data-novelty={novelty || undefined}>
      <Button type="button" variant="ghost" className="home-sector-heading" aria-label={`Abrir ${label}`}
        disabled={workspace.disabled}
        aria-description={[
          total != null ? `${total} ${total === 1 ? "pedido" : "pedidos"} ${totalStatus}` : "",
          ...summary.map(({ label, accessibleLabel, count }) =>
            count != null ? `${accessibleLabel ?? label} ${count}` : ""),
          activeSale ? "1 atendimento em aberto" : "",
          novelty ? "Há novas atividades para consultar" : "",
        ].filter(Boolean).join(". ") || undefined}
        onClick={() => workspace.onSelect(page)}>
        <span className="home-sector-heading-row">
          <span className="home-sector-glyph"><Icon aria-hidden="true" /></span>
          <span>{label}</span>
          {total != null && <span className="home-sector-total" aria-hidden="true">
            <FolderOpen /> {total > 99 ? "99+" : total}
          </span>}
          <span aria-hidden="true" className="ml-auto flex shrink-0 items-center gap-2">
            {novelty && <span className="home-sector-novelty-dot" />}
            <ChevronRight className="text-[#8c422d]" />
          </span>
        </span>
        {summary.length > 0 && <span aria-hidden="true" className="home-sector-summary"
          style={{ gridTemplateColumns: `repeat(${summary.length}, minmax(0, 1fr))` }}>
          {summary.map(({ label: title, count }) => <span key={title}>
            {count != null && <span className="home-sector-count">{count}</span>}
            {activeSale && <span className="home-sector-count">1</span>}
            <span className="home-sector-label">{title}</span>
          </span>)}
        </span>}
      </Button>
    </section>
  </>;
}

function HomeCardData({ scope, page, visible, deliveryReception, sectorPage = false, onChange }: {
  scope: Scope;
  page: QuickSectorPage;
  visible: boolean;
  deliveryReception: boolean;
  sectorPage?: boolean;
  onChange: (metrics: Metrics | undefined) => void;
}) {
  const delivery = page === "delivery" && deliveryReception && scope.unit === "matriz" ? scope : null;
  const presencial = page === "presencial" || page === "mesas";
  const { data } = useOperationalQueueNotices(delivery
    ? { ...delivery, context: "delivery", mode: "atendimento" }
    : scope && presencial
      ? { ...scope, context: "presencial", section: page === "mesas" ? "mesa" : "balcao" }
      : null);
  const tracking = useQuery(api.catalog.tracking.operatorDashboard, delivery
    ? { credential: delivery.credential, unit: "matriz", mode: "atendimento" }
    : "skip");
  const pendencies = useQuery(deliveryPendenciesRef, delivery ?? "skip");
  const dispatch = useQuery(api.venda.delivery.listarFilaDelivery, page === "delivery" && !delivery ? scope : "skip");
  const tables = useQuery(api.venda.mesas.tables, scope && page === "mesas" ? scope : "skip");
  const receivables = useQuery(api.operations.finance.queue, scope && page === "caixa" && scope.unit === "matriz"
    ? { ...scope, mode: "caixa", view: "receivable", paginationOpts: { numItems: 20, cursor: null } }
    : "skip");
  const legacyReceivables = useQuery(api.caixa.vendas.listarPedidosParaPagamento,
    page === "caixa" && scope.unit !== "matriz" ? scope : "skip");
  const occupied = tables && new Set(tables.comandas.map(({ tableKey }) => tableKey)).size;
  const receivableCount = legacyReceivables ? legacyReceivables.length
    : receivables && (receivables.isDone ? receivables.page.length
      : receivables.page.length > 0 ? `${receivables.page.length}+` : undefined);
  const buckets = queueChange(data, delivery ? deliveryOpen : page === "mesas" ? tableStages : counterStages);
  const counts = new Map(buckets?.map(({ value, count }) => [value, count]));
  const openCounts = [tracking?.received, tracking?.preparing, tracking?.ready, ...deliveryOpen.slice(3).map((value) => counts.get(value))];
  const deliveryTotal = delivery && openCounts.every((value) => typeof value === "number")
    ? openCounts.reduce<number>((sum, value) => sum + (value ?? 0), 0)
    : dispatch?.length;
  const counterTotal = counts.get("balcao");
  const total = page === "presencial" ? counterTotal : deliveryTotal;
  const open = counts.get("open");
  const choices = homeChoices(page, scope.unit, sectorPage).map((choice): Choice => {
    if (page === "mesas" && choice.value === "all") return { ...choice, count: occupied };
    if (page === "presencial" && choice.value === "all") {
      return sectorPage
        ? { ...choice, count: counterTotal, detail: open != null ? `${open} aguardando preparo` : undefined }
        : { ...choice, count: open };
    }
    if (presencial) return { ...choice, count: counts.get(choice.value) };
    if (choice.value === "receivable") return { ...choice, count: receivableCount };
    return choice;
  });
  const pendingEntries = pendencies?.byStage.map(({ entry, stage }) => [stage, entry.key, entry.date, entry.status]);
  const signature = JSON.stringify([
    buckets?.map(({ value, count, revision }) => [value, count, revision]).sort(),
    pendingEntries?.sort(),
    tables?.comandas.map(({ tableKey, id, state, total }) => [tableKey, id, state, total]).sort(),
    receivables?.page.map(({ noticeToken }) => [noticeToken.key, noticeToken.revision]).sort(),
    dispatch?.map(({ _id, status }) => [_id, status]).sort(),
    legacyReceivables?.map(({ _id, totalBruto }) => [_id, totalBruto]).sort(),
  ]);
  const additionalWork = Boolean(occupied || receivables?.page.length || dispatch?.length || legacyReceivables?.length);
  const ready = Boolean(buckets || pendencies || tables || receivables || dispatch || legacyReceivables);
  const openWork = Boolean(buckets?.some(({ count }) => count) || pendingEntries?.length || additionalWork);
  const [seen, setSeen] = useState<string>();
  useEffect(() => {
    if (ready && (visible || (!openWork && seen === undefined))) setSeen(signature);
  }, [ready, visible, signature, seen, openWork]);
  const novelty = !visible && openWork && (seen === undefined
    ? Boolean(buckets?.some(({ unread }) => unread) || pendingEntries?.length || additionalWork)
    : seen !== signature);

  const returns = counts.get("returning");
  const settlements = counts.get("settlement");
  const deliverySummary = delivery ? [
    { label: "Prontos", count: tracking?.ready },
    { label: "Entrega", count: counts.get("delivery") },
    { label: "Acerto", count: returns != null && settlements != null ? returns + settlements : undefined },
  ] : undefined;
  const metrics = JSON.stringify({ total, choices, novelty, deliverySummary });
  useEffect(() => { onChange(JSON.parse(metrics) as Metrics); }, [metrics, onChange]);
  useEffect(() => () => onChange(undefined), [onChange]);
  return null;
}

function homeChoices(page: QuickSectorPage, unit = "matriz", sectorPage = false): Choice[] {
  if (page === "presencial" || page === "mesas") return [
    { value: "all", label: page === "mesas" ? "Mapa de mesas" : sectorPage ? "Em andamento" : "Aguardando",
      accessibleLabel: page === "presencial" && !sectorPage ? "Aguardando preparo" : undefined },
    { value: "preparing", label: "Em preparo" },
    { value: "ready", label: "Prontos" },
  ];
  if (page === "caixa") return [
    { value: "receivable", label: "Recebimentos" },
    ...(unit === "matriz" ? [{ value: "shift", label: "Turno do caixa" } as const] : []),
  ];
  if (page === "venda") return [{ value: "new", label: "Novo pedido" }];
  return [];
}

function SectorOptions({ workspace, page, label, scope }: {
  workspace: OperationalHomeWorkspace;
  page: QuickSectorPage;
  label: string;
  scope: Scope | null;
}) {
  const [metrics, setMetrics] = useState<Metrics>();
  const choices = metrics?.choices ?? homeChoices(page, scope?.unit, true);
  if (!choices.length) return null;
  const selected = workspace.summaries?.[page];
  const activeSale = page === "venda" && selected === "Pedido em andamento";
  const activeChoice = selected === "Balcão" || selected === "Mesas" ? "all" : selected === "Turno" ? "shift"
    : selected === "PDV / anteriores" ? "receivable"
    : choices.find(({ label: optionLabel }) => selected === optionLabel)?.value ??
      (!selected ? (page === "caixa" ? "receivable" : "all") : undefined);
  return <>
    {scope && <AdministrativeReadBoundary scopeKey={JSON.stringify([scope, page, "sector-options"])} fallback={null}>
      <HomeCardData page={page} visible scope={scope} deliveryReception={false} sectorPage onChange={setMetrics} />
    </AdministrativeReadBoundary>}
    <nav aria-label={`Opções de ${label}`} className="home-sector-options mx-auto w-full max-w-2xl shrink-0"
      style={{ gridTemplateColumns: `repeat(${choices.length}, minmax(0, 1fr))` }}>
      {choices.map(({ value, label: optionLabel, count, detail }) => (
        <Button key={value} type="button" variant="ghost" className="home-sector-option"
          aria-label={optionLabel}
          aria-description={activeSale ? "1 atendimento em aberto"
            : count != null ? [String(count), detail].filter(Boolean).join(", ") : undefined}
          aria-pressed={activeChoice === value}
          disabled={workspace.disabled} onClick={() => {
            if (value === "new" || activeChoice !== value) workspace.onOpenOption?.(page, value);
          }}>
          {count != null && <span className="home-sector-count">{count}</span>}
          {activeSale && <span className="home-sector-count">1</span>}
          <span className="home-sector-label">{optionLabel}</span>
          {count != null && detail && <small className="home-sector-option-detail">{detail}</small>}
        </Button>
      ))}
    </nav>
  </>;
}

function SectorPanel({ active, children }: { active: boolean; children: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const positions = useRef(new Map<HTMLElement, number>());
  useLayoutEffect(() => {
    if (!active) return;
    for (const [node, top] of positions.current) {
      if (host.current?.contains(node)) node.scrollTop = top;
      else positions.current.delete(node);
    }
  }, [active]);
  return <div ref={host} hidden={!active} className="h-full min-h-0"
    onScrollCapture={(event) => {
      const node = event.target;
      if (active && node instanceof HTMLElement && host.current?.contains(node))
        positions.current.set(node, node.scrollTop);
    }}>
    {children}
  </div>;
}

export function OperationalSectorPanels({ workspace, scope, visible }: {
  workspace: OperationalHomeWorkspace;
  scope: Scope | null;
  visible: boolean;
}) {
  const active = visible && workspace.sectors.find(({ page }) => page === workspace.selected);
  return <div data-operational-sector-page hidden={!active} className="flex min-h-0 flex-1 flex-col">
    {active && <SectorOptions key={active.page} workspace={workspace} scope={scope} page={active.page} label={active.label} />}
    <div className="min-h-0 flex-1 overflow-hidden [--operational-embedded-height:100cqh] [container-type:size]">
      {workspace.sectors.map(({ page }) => (
        <SectorPanel key={page} active={Boolean(active && active.page === page)}>
          {workspace.panels?.[page]}
        </SectorPanel>
      ))}
    </div>
  </div>;
}
