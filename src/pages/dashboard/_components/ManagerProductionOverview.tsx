import { useId, useState } from "react";
import { Bike, ChevronDown, Utensils } from "lucide-react";
import { useQuery } from "convex/react";
import type { FunctionArgs, FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatItemQuantity } from "@/pages/catalog/_components/catalogQuantityPresentation";
import { OrderItemRecipeDetails } from "@/pages/catalog/_components/OrderItemDetailText";
import { usePreparationEmphasis } from "@/pages/catalog/_components/usePreparationEmphasis";
import { AdministrativeReadBoundary } from "./AdministrativeReadBoundary";

type Scope = FunctionArgs<typeof api.dashboard.summary.managerProduction>;
type Overview = FunctionReturnType<
  typeof api.dashboard.summary.managerProduction
>;
type Order = Overview["delivery"]["orders"][number];
type Channel = keyof Overview;
const channels = [
  { id: "delivery", label: "Delivery", icon: Bike },
  { id: "presencial", label: "Presencial", icon: Utensils },
] as const;
const orderTime = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Manaus",
});
const counted = (
  value: number,
  singular: string,
  plural: string,
  limited = false,
) =>
  `${value}${limited ? "+" : ""} ${value === 1 && !limited ? singular : plural}`;
const itemCount = (value: number, limited?: boolean) =>
  counted(value, "item", "itens", limited);

export function ProductionTotal({ value }: { value?: string }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-2 rounded-lg bg-[#edf0e4] px-3 py-2 text-[#465434] dark:bg-[#39432f] dark:text-[#d3e3b5]">
      <span className="font-semibold">Itens em preparo</span>
      <strong className="text-[length:var(--catalog-text-lg,20px)] leading-tight tabular-nums">
        {value ?? "—"}
      </strong>
    </div>
  );
}

function OrderItems({ scope, order }: { scope: Scope; order: Order["order"] }) {
  const preparation = usePreparationEmphasis<HTMLUListElement>(true, "li[data-preparation-pending] [data-preparation-recipe-label]");
  const items = useQuery(api.dashboard.summary.managerProductionOrder, {
    ...scope,
    order,
  });
  if (items === undefined)
    return (
      <p className="py-2 text-muted-foreground" role="status">
        Carregando itens…
      </p>
    );
  if (items === null)
    return (
      <p className="py-2 text-muted-foreground" role="status">
        Pedido fora da fila de preparo.
      </p>
    );
  return (
    <ul
      ref={preparation}
      className="divide-y border-t pb-1"
      aria-label="Itens do pedido na cozinha"
    >
      {items.map((item) => (
        <li
          key={item.key}
          data-preparation-pending={!item.ready || undefined}
          className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 py-2"
        >
          <span className="font-semibold tabular-nums">
            {formatItemQuantity(item.quantity, item.saleUnit ?? undefined)}
          </span>
          <div className="min-w-0 break-words">
            <div className="flex flex-wrap items-center gap-x-2">
              <strong>{item.name}</strong>
              {item.ready && (
                <span className="rounded bg-[#e2f2e8] px-1.5 py-0.5 text-xs font-semibold text-[#216450] dark:bg-[#2a4b3c] dark:text-[#a4e3c6]">
                  Pronto
                </span>
              )}
            </div>
            <div className="text-muted-foreground">
              <OrderItemRecipeDetails
                details={[]}
                recipe={item.recipe}
                showOptions
              />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function ProductionOrder({
  scope,
  entry,
  expanded,
  onToggle,
}: {
  scope: Scope;
  entry: Order;
  expanded: boolean;
  onToggle: () => void;
}) {
  const detailsId = useId();
  const preparation = usePreparationEmphasis<HTMLButtonElement>();
  const description = [entry.place, orderTime.format(entry.time)]
    .filter(Boolean)
    .join(" · ");
  const pending = `${itemCount(entry.items, entry.limited)} em preparo`;
  return (
    <div>
      <Button
        ref={preparation}
        type="button"
        variant="ghost"
        aria-label={`Pedido ${entry.number} · ${description} · ${pending}`}
        aria-expanded={expanded}
        aria-controls={detailsId}
        onClick={onToggle}
        className="grid h-auto min-h-11 w-full min-w-0 grid-cols-[minmax(0,1fr)_auto_16px] items-center gap-2 whitespace-normal px-0 py-2 text-left"
      >
        <span className="min-w-0">
          <strong className="block break-words">Pedido {entry.number}</strong>
          <small className="block text-muted-foreground">{description}</small>
        </span>
        <span className="max-w-28 text-right text-xs font-medium text-muted-foreground">
          <span data-preparation-emphasis-text>{pending}</span>
        </span>
        <ChevronDown
          aria-hidden
          className={cn(
            "size-4 text-muted-foreground",
            expanded && "rotate-180",
          )}
        />
      </Button>
      <div id={detailsId} hidden={!expanded}>
        {expanded && (
          <AdministrativeReadBoundary
            scopeKey={JSON.stringify([
              scope,
              entry.order,
              "dashboard-production-order",
            ])}
            fallback={
              <p className="py-2 text-muted-foreground">Itens indisponíveis.</p>
            }
          >
            <OrderItems scope={scope} order={entry.order} />
          </AdministrativeReadBoundary>
        )}
      </div>
    </div>
  );
}

export function ManagerProductionOverview({ scope }: { scope: Scope }) {
  const data = useQuery(api.dashboard.summary.managerProduction, scope);
  const [channel, select] = useState<Channel | null>(null);
  const [openOrder, setOpenOrder] = useState<string | null>(null);
  const queueId = useId();
  const titleId = useId();
  if (!data) return <ProductionTotal />;
  const limited = data.delivery.limited || data.presencial.limited;
  const active = channel ? data[channel] : null;
  return (
    <div className="min-w-0 space-y-1">
      <ProductionTotal
        value={`${data.delivery.items + data.presencial.items}${limited ? "+" : ""}`}
      />
      {limited && (
        <p className="text-xs text-muted-foreground">Contagem parcial</p>
      )}
      <div
        className="grid grid-cols-2 gap-2 pt-0.5 pb-1"
        role="group"
        aria-label="Canais de produção"
      >
        {channels.map(({ id, label, icon: Icon }) => {
          const expanded = channel === id;
          const { items, orders, limited } = data[id];
          const units = itemCount(items, limited);
          const ordersLabel = counted(
            orders.length,
            "pedido",
            "pedidos",
            limited,
          );
          return (
            <Button
              key={id}
              type="button"
              variant={expanded ? "contextual" : "orderOutline"}
              aria-label={`${label} ${units} · ${ordersLabel}`}
              aria-expanded={expanded}
              aria-controls={queueId}
              onClick={() => {
                select(expanded ? null : id);
                setOpenOrder(null);
              }}
              className={cn(
                "grid h-auto min-h-[76px] w-full min-w-0 grid-cols-[15px_minmax(0,1fr)_14px] content-start items-center gap-x-1.5 gap-y-1 rounded-[9px] whitespace-normal px-2 py-2 text-left has-[>svg]:px-2",
                expanded &&
                  "border border-[#465434] bg-[#edf0e4] text-[#465434] dark:border-[#a1b18b] dark:bg-[#39432f] dark:text-[#d3e3b5]",
              )}
            >
              <Icon aria-hidden className="size-[15px] text-muted-foreground" />
              <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">
                {label}
              </span>
              <ChevronDown
                aria-hidden
                className={cn(
                  "size-3.5 text-muted-foreground",
                  expanded && "rotate-180",
                )}
              />
              <span className="col-span-full grid text-left tabular-nums">
                <strong>{units}</strong>
                <small className="text-muted-foreground">{ordersLabel}</small>
              </span>
            </Button>
          );
        })}
      </div>
      <section id={queueId} aria-labelledby={titleId} hidden={!active}>
        {active && (
          <>
            <header className="flex flex-wrap items-baseline justify-between gap-x-2 rounded-md bg-[#edf0e4] px-2 py-1.5 text-[#465434] dark:bg-[#39432f] dark:text-[#d3e3b5]">
              <h3 className="font-bold" id={titleId}>
                {channels.find(({ id }) => id === channel)?.label}
              </h3>
              <span className="text-xs tabular-nums">
                {itemCount(active.items, active.limited)} em preparo
              </span>
            </header>
            {!active.orders.length && !active.limited && (
              <p className="px-1 py-2 text-sm text-muted-foreground">
                Nenhum item desta fila em preparo.
              </p>
            )}
            <div className="divide-y">
              {active.orders.map((entry) => (
                <ProductionOrder
                  key={entry.order.id}
                  scope={scope}
                  entry={entry}
                  expanded={openOrder === entry.order.id}
                  onToggle={() =>
                    setOpenOrder(
                      openOrder === entry.order.id ? null : entry.order.id,
                    )
                  }
                />
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
