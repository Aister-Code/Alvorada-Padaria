import { useEffect, useId, useState } from "react";
import { ChevronDown, FolderOpen } from "lucide-react";
import { useQuery } from "convex/react";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { deliveryPendenciesRef } from "@/pages/catalog-reception/DeliveryPendencies";
import { useOperationalQueueNotices } from "../_lib/useOperationalQueueNotices";
import type { QuickSectorPage } from "../_lib/modules";
import { AdministrativeReadBoundary } from "./AdministrativeReadBoundary";
import { HomeRoutineVisibleContext, type HomeOption, type OperationalHomeWorkspace } from "./OperationalHome";
import "./OperationalHomeCards.css";

const deliveryOpen = ["received", "preparing", "ready", "delivery", "returning", "settlement"];
const counterStages = ["balcao", "open", "preparing", "ready", "delivered", "served"];
const tableStages = ["mesa", "open", "preparing", "ready", "delivered", "served"];

type Scope = { credential: string; unit: string };
type Choice = { value: HomeOption; label: string; count?: number | string | null; detail?: string };
type Metrics = { novelty: boolean; total?: number; choices: Choice[] };

function queueChange(queues: ReturnType<typeof useOperationalQueueNotices>["data"], stages: string[]) {
  return queues?.queues.filter(({ value }) => stages.includes(value));
}

export function OperationalHomeCards({ workspace, scope, deliveryReception = true, deliveryCollapsed, toggleDelivery }: {
  workspace: OperationalHomeWorkspace;
  scope: Scope | null;
  deliveryReception?: boolean;
  deliveryCollapsed: boolean;
  toggleDelivery: () => void;
}) {
  return <div data-home-sector-cards>
    <div className="mx-auto grid w-full max-w-2xl gap-[9px]">
      {workspace.sectors.map((sector) => (
        <HomeCard key={sector.page} sector={sector} workspace={workspace} scope={scope} deliveryReception={deliveryReception}
          expanded={sector.page === "delivery" ? workspace.selected === "delivery" && !deliveryCollapsed
            : sector.page !== "entregas" && sector.page !== "estoque" || workspace.selected === sector.page}
          toggleDelivery={toggleDelivery} />
      ))}
    </div>
  </div>;
}

function HomeCard({ sector, workspace, scope, deliveryReception, expanded, toggleDelivery }: {
  sector: OperationalHomeWorkspace["sectors"][number];
  workspace: OperationalHomeWorkspace;
  scope: Scope | null;
  deliveryReception: boolean;
  expanded: boolean;
  toggleDelivery: () => void;
}) {
  const { page, label, icon: Icon } = sector;
  const active = workspace.selected === page;
  const visible = active && expanded;
  const regionId = useId();
  const headingId = useId();
  const [metrics, setMetrics] = useState<Metrics>();

  return <>
    {scope && <AdministrativeReadBoundary scopeKey={JSON.stringify([scope, page])} fallback={null}>
      <HomeCardData {...{ page, visible, scope, deliveryReception }} onChange={setMetrics} />
    </AdministrativeReadBoundary>}
    <HomeCardView {...{ workspace, page, label, Icon, active, visible, expanded, regionId, headingId, toggleDelivery }}
      choices={homeChoices(page, scope?.unit)} {...metrics} />
  </>;
}

type CardViewProps = {
  workspace: OperationalHomeWorkspace;
  page: QuickSectorPage;
  label: string;
  Icon: OperationalHomeWorkspace["sectors"][number]["icon"];
  active: boolean;
  visible: boolean;
  expanded: boolean;
  regionId: string;
  headingId: string;
  toggleDelivery: () => void;
  novelty?: boolean;
  total?: number;
  choices?: Choice[];
};

function HomeCardData({ scope, page, visible, deliveryReception, onChange }: {
  scope: Scope;
  page: QuickSectorPage;
  visible: boolean;
  deliveryReception: boolean;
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
  const total = delivery && openCounts.every((value) => typeof value === "number")
    ? openCounts.reduce<number>((sum, value) => sum + (value ?? 0), 0)
    : dispatch?.length;
  const open = counts.get("open");
  const choices = homeChoices(page, scope.unit).map((choice): Choice => {
    if (page === "mesas" && choice.value === "all") return { ...choice, count: occupied };
    if (page === "presencial" && choice.value === "all") return {
      ...choice, count: counts.get("balcao"), detail: open ? `${open} ${open === 1 ? "aberto" : "abertos"}` : undefined,
    };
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

  const metrics = JSON.stringify({ total, choices, novelty });
  useEffect(() => { onChange(JSON.parse(metrics) as Metrics); }, [metrics, onChange]);
  useEffect(() => () => onChange(undefined), [onChange]);
  return null;
}

function homeChoices(page: QuickSectorPage, unit = "matriz"): Choice[] {
  if (page === "presencial" || page === "mesas") return [
    { value: "all", label: page === "mesas" ? "Mapa de mesas" : "Todos do balcão" },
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

function HomeCardView({ workspace, page, label, Icon, active, visible, expanded, regionId, headingId,
  toggleDelivery, novelty, total, choices = homeChoices(page) }: CardViewProps) {
  const delivery = page === "delivery";
  const selected = workspace.summaries?.[page];
  const activeSale = page === "venda" && selected === "Pedido em andamento";
  const activeChoice = selected === "Balcão" || selected === "Mesas" ? "all" : selected === "Turno" ? "shift"
    : selected === "PDV / anteriores" ? "receivable"
    : choices.find(({ label: optionLabel }) => selected === optionLabel)?.value ??
      (!selected ? (page === "caixa" ? "receivable" : "all") : undefined);
  return (
    <section className="home-sector-card" aria-labelledby={headingId}
      data-active={active || undefined} data-expanded={expanded || undefined} data-novelty={novelty || undefined}>
      <h2 id={headingId}>
        <Button type="button" variant="ghost" className="home-sector-heading" aria-pressed={active}
          aria-controls={regionId} disabled={workspace.disabled}
          aria-description={[
            total != null ? `${total} ${total === 1 ? "pedido em aberto" : "pedidos em aberto"}` : "",
            novelty ? "Há novas atividades para consultar" : "",
          ].filter(Boolean).join(". ") || undefined}
          onClick={delivery && active && !visible ? toggleDelivery : () => workspace.onSelect(page)}>
          <span className="home-sector-glyph"><Icon aria-hidden="true" /></span>
          <span>{label}</span>
          {total != null && <span className="home-sector-total" aria-hidden="true">
            <FolderOpen /> {total > 99 ? "99+" : total}
          </span>}
        </Button>
      </h2>
      {delivery && <Button type="button" variant="ghost" className="home-sector-chevron"
        aria-expanded={visible} aria-controls={regionId} aria-label={visible ? "Recolher Delivery" : "Expandir Delivery"}
        disabled={workspace.disabled} onClick={active ? toggleDelivery : () => workspace.onSelect(page)}>
        <ChevronDown aria-hidden="true" />
      </Button>}
      <div id={regionId} hidden={!expanded}>
        {choices.length > 0 && <nav aria-label={`Opções de ${label}`} className="home-sector-options"
          style={{ gridTemplateColumns: `repeat(${choices.length}, minmax(0, 1fr))` }}>
          {choices.map(({ value, label: optionLabel, count, detail }) => (
            <Button key={value} type="button" variant="ghost" className="home-sector-option"
              aria-label={optionLabel}
              aria-description={activeSale ? "1 atendimento em aberto"
                : count != null ? [String(count), detail].filter(Boolean).join(", ") : undefined}
              aria-pressed={active && activeChoice === value}
              disabled={workspace.disabled} onClick={() => workspace.onOpenOption?.(page, value)}>
              {count != null && <span className="home-sector-count">{count}{detail && <small>{detail}</small>}</span>}
              {activeSale && <span className="home-sector-count">1</span>}
              <span className="home-sector-label">{optionLabel}</span>
            </Button>
          ))}
        </nav>}
        <div hidden={!visible} className="home-sector-work">
          <HomeRoutineVisibleContext.Provider value={visible}>
            {workspace.panels?.[page]}
          </HomeRoutineVisibleContext.Provider>
        </div>
      </div>
    </section>
  );
}
