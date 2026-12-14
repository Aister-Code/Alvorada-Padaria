import type { ReactNode } from "react";
import {
  ArrowRight,
  Banknote,
  Bike,
  Package,
  ReceiptText,
  Store,
  Tag,
  type LucideIcon,
} from "lucide-react";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatCheckoutMoney } from "@/pages/catalog/_components/checkoutPayment";
import {
  catalogPanelTitleClassName,
  catalogReadingTextClassName,
} from "@/pages/catalog/_components/CatalogChoicePrimitives";
import type { ModuleId } from "../_lib/modules";
import type { OrderDestination } from "../_lib/orderNavigation";
import { AdministrativeReadBoundary } from "./AdministrativeReadBoundary";

type Scope = { credential: string; unit: string };
type Summary = FunctionReturnType<typeof api.dashboard.summary.orders>;
type Route =
  | "delivery"
  | "presencial"
  | "mesas"
  | "caixa"
  | "venda"
  | "estoque"
  | "precos";

function ModuleCard({
  title,
  icon: Icon,
  accent,
  action,
  actionInHeading = false,
  children,
}: {
  title: string;
  icon: LucideIcon;
  accent?: boolean;
  action?: { label: string; onClick: () => void };
  actionInHeading?: boolean;
  children?: ReactNode;
}) {
  const identity = (
    <>
        <span
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#eeefe4] text-[#515735] dark:bg-[#373d2d] dark:text-[#d8dfc0]",
            accent &&
              "bg-[#f5e4d7] text-[#923a24] dark:bg-[#49342d] dark:text-[#f5b8a1]",
          )}
        >
          <Icon aria-hidden="true" className="size-[18px]" />
        </span>
        <span className={cn("min-w-0 break-words font-bold", catalogPanelTitleClassName)}>
          {title}
        </span>
    </>
  );
  return (
    <article
      aria-label={title}
      className={cn(
        "flex min-w-0 flex-col gap-2.5 rounded-[13px] border border-[#e4e2d8] bg-[#fffdf8] px-3 pb-2 pt-3 dark:border-[#43483a] dark:bg-[#2a2e24]",
        accent &&
          "border-t-[3px] border-t-[#a14330] pt-2.5 dark:border-t-[#ed9c82]",
      )}
    >
      <h2>
        {action && actionInHeading ? (
          <Button type="button" variant="ghost" aria-label={action.label} onClick={action.onClick}
            className="h-auto min-h-11 w-full justify-start gap-2.5 whitespace-normal px-0 py-0 text-left hover:bg-transparent hover:text-inherit">
            {identity}
            <ArrowRight aria-hidden="true" className="ml-auto size-4 shrink-0 text-[#923a24] dark:text-[#f5b8a1]" />
          </Button>
        ) : <span className="flex min-w-0 items-center gap-2.5">{identity}</span>}
      </h2>
      {children}
      {action && !actionInHeading && (
        <Button
          type="button"
          variant="ghost"
          className={cn(
            "mt-auto h-auto min-h-11 w-full justify-between gap-2 whitespace-normal rounded-none border-t border-[#e4e2d8] px-0 py-2 text-left font-semibold text-[#923a24] hover:bg-transparent hover:text-[#923a24] hover:underline dark:border-[#43483a] dark:text-[#f5b8a1] dark:hover:text-[#f5b8a1]",
            catalogReadingTextClassName,
          )}
          onClick={action.onClick}
        >
          {action.label}
          <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
        </Button>
      )}
    </article>
  );
}

function MetricValue({ label, value }: { label: string; value?: string }) {
  return (
    <span className="flex min-w-0 flex-col items-start gap-0.5">
      <strong className="min-w-0 break-words text-[length:var(--catalog-text-lg,20px)] leading-tight tabular-nums">
        {value ?? "—"}
      </strong>
      <span className="min-w-0 break-words text-[length:var(--catalog-text-sm,13px)] font-medium text-[#626455] dark:text-[#c3c6b4]">
        {label}
      </span>
    </span>
  );
}

const metricButton =
  "h-auto min-h-11 min-w-0 flex-1 items-start justify-start whitespace-normal px-2 py-1 text-left hover:bg-[#eeefe4] dark:hover:bg-[#373d2d]";
const countLabel = (count?: number, limited?: boolean) =>
  count === undefined ? undefined : `${count}${limited ? "+" : ""}`;

function QueueMetric({
  label,
  count,
  limited,
  onClick,
}: {
  label: string;
  count?: number;
  limited?: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      className={metricButton}
      aria-label={label}
      aria-description={
        count === undefined
          ? "Contagem indisponível"
          : `${count}${limited ? " ou mais" : ""}`
      }
      onClick={onClick}
    >
      <MetricValue label={label} value={countLabel(count, limited)} />
    </Button>
  );
}

function OccupiedTables({
  scope,
  onClick,
}: {
  scope: Scope;
  onClick: () => void;
}) {
  const tables = useQuery(api.venda.mesas.tables, scope);
  const count = tables
    ? new Set(tables.comandas.map((comanda) => comanda.tableKey)).size
    : undefined;
  return <QueueMetric label="Mesas ocupadas" count={count} onClick={onClick} />;
}

function SalesMetrics({
  values,
  onClick,
}: {
  values?: Pick<
    FunctionReturnType<typeof api.dashboard.managerSales.read>,
    "count" | "soldCents" | "limited"
  >;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      aria-label="Vendas de hoje"
      onClick={onClick}
      className={cn(
        metricButton,
        "grid w-full grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-2",
      )}
    >
      <MetricValue
        label="Vendas hoje"
        value={countLabel(values?.count, values?.limited)}
      />
      <MetricValue
        label={values?.limited ? "Total parcial" : "Total de vendas"}
        value={values ? formatCheckoutMoney(values.soldCents) : undefined}
      />
    </Button>
  );
}

function DailySales({ scope, onClick }: { scope: Scope; onClick: () => void }) {
  const values = useQuery(api.dashboard.managerSales.read, {
    ...scope,
    sector: "all",
    shift: "all",
  });
  return <SalesMetrics values={values} onClick={onClick} />;
}

export function ManagerDashboard({
  unit,
  scope,
  summary,
  hasModule,
  onNavigate,
  onOpenOrders,
  onOpenSales,
}: {
  unit: string;
  scope?: Scope;
  summary?: Summary;
  hasModule: (id: ModuleId) => boolean;
  onNavigate: (route: Route) => void;
  onOpenOrders: (destination: OrderDestination) => void;
  onOpenSales: () => void;
}) {
  const delivery = summary?.catalog;
  const deliveryAvailable = unit === "matriz" && delivery?.available !== false;
  const openTables = () => onNavigate("mesas");

  return (
    <section
      className="min-w-0 space-y-4"
      aria-labelledby="manager-dashboard-title"
      data-manager-dashboard
    >
      <h1 id="manager-dashboard-title" className="sr-only">
        Painel do gerente
      </h1>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {hasModule("delivery") && (
          <ModuleCard
            title="Delivery"
            icon={Bike}
            accent
            actionInHeading
            action={
              deliveryAvailable
                ? {
                    label: "Abrir Delivery",
                    onClick: () => onNavigate("delivery"),
                  }
                : undefined
            }
          >
            {deliveryAvailable ? (
              <div className="flex min-w-0 flex-wrap gap-0.5">
                {(
                  [
                    ["Prontos", "ready", delivery?.pronto],
                    ["Entrega", "delivery", delivery?.entrega],
                    [
                      "Acerto",
                      "settlement",
                      delivery && delivery.voltaLoja + delivery.acerto,
                    ],
                  ] as const
                ).map(([label, stage, count]) => (
                  <QueueMetric
                    key={stage}
                    label={label}
                    count={count}
                    limited={delivery?.limited}
                    onClick={() => onOpenOrders({ origin: "catalog", stage })}
                  />
                ))}
              </div>
            ) : (
              <p
                className={cn(
                  "py-2 text-muted-foreground",
                  catalogReadingTextClassName,
                )}
              >
                Pedidos online disponíveis na Matriz.
              </p>
            )}
          </ModuleCard>
        )}

        {hasModule("acompanhamento") && (
          <ModuleCard
            title="Presencial"
            icon={Store}
            action={{
              label: "Abrir Presencial",
              onClick: () => onNavigate("presencial"),
            }}
          >
            <div className="flex min-w-0 flex-wrap gap-1">
              <QueueMetric
                label="Abertos no balcão"
                count={summary?.balcao.aberto}
                limited={summary?.balcao.limited}
                onClick={() =>
                  onOpenOrders({
                    origin: "presencial",
                    stage: "open",
                    section: "balcao",
                  })
                }
              />
              {hasModule("mesas") && (
                <AdministrativeReadBoundary
                  scopeKey={JSON.stringify([scope, "dashboard-tables"])}
                  fallback={
                    <QueueMetric label="Mesas ocupadas" onClick={openTables} />
                  }
                >
                  {scope ? (
                    <OccupiedTables scope={scope} onClick={openTables} />
                  ) : (
                    <QueueMetric label="Mesas ocupadas" onClick={openTables} />
                  )}
                </AdministrativeReadBoundary>
              )}
            </div>
          </ModuleCard>
        )}

        {hasModule("caixa") && (
          <ModuleCard
            title="Caixa"
            icon={Banknote}
            action={{
              label: "Abrir Caixa",
              onClick: () => onNavigate("caixa"),
            }}
          >
            {scope && (
              <AdministrativeReadBoundary
                scopeKey={JSON.stringify([scope, "dashboard-daily-sales"])}
                fallback={<SalesMetrics onClick={onOpenSales} />}
              >
                <DailySales scope={scope} onClick={onOpenSales} />
              </AdministrativeReadBoundary>
            )}
          </ModuleCard>
        )}

        {hasModule("pdv") && (
          <ModuleCard
            title="PDV"
            icon={ReceiptText}
            action={{
              label: "Novo pedido",
              onClick: () => onNavigate("venda"),
            }}
          />
        )}

        {hasModule("estoque") && (
          <ModuleCard
            title="Estoque"
            icon={Package}
            action={{
              label: "Abrir Estoque",
              onClick: () => onNavigate("estoque"),
            }}
          >
            <div>
              <Button
                type="button"
                variant="ghost"
                className="min-h-11 gap-2 px-2"
                onClick={() => onNavigate("precos")}
              >
                <Tag aria-hidden="true" className="size-4" />
                Lista de preços
              </Button>
            </div>
          </ModuleCard>
        )}
      </div>
    </section>
  );
}
