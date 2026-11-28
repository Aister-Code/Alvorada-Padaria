import { formatItemQuantity } from "@/pages/catalog/_components/catalogQuantityPresentation";
import { Search } from "lucide-react";
import type { PreparationProduct } from "@/convex/catalog/preparationContracts";
import { formatServiceDuration } from "@/convex/operations/dineInTiming";
import type { BoardItem } from "@/convex/production/board";
import { stationNames } from "@/convex/production/contracts";
import { Button } from "@/components/ui/button";
import { PreparationActionButton } from "../operations/PreparationActionButton";
import { OrderItemCard } from "../catalog/_components/OrderItemCard";
import {
  OrderItemComposition,
  OrderItemRecipeDetails,
} from "../catalog/_components/OrderItemDetailText";
import { customizationPresent } from "./boardModel";
import { OperationalOrderContact } from "../catalog/_components/OperationalOrderContact";
import { EncomendaProductionReference } from "../encomendas/EncomendaProductionReference";

const consumerName = "Consumidor final";
const pizzaSizes: Readonly<Record<string, string>> = {
  p: "pequena",
  m: "média",
  g: "grande",
};

function ExpandedPreparationDetails({
  product,
}: {
  product: PreparationProduct;
}) {
  const pizzaSize =
    /^pizza\s+(p(?:equena)?|m(?:édia)?|g(?:rande)?)(?=\s|[-–—]|$)/i
      .exec(product.name.trim())?.[1][0]
      .toLowerCase();
  const sizeInTitle =
    pizzaSize &&
    product.sizeLabel === "Tamanho" &&
    product.size?.trim().toLowerCase() === pizzaSizes[pizzaSize];
  const recipe = {
    ...product,
    size: sizeInTitle ? null : product.size,
    sections: product.sections.filter(
      (section) => section.removals.length || section.additions.length,
    ),
  };
  return (
    <>
      {(recipe.size ||
        recipe.border ||
        recipe.sections.length > 0 ||
        recipe.note) && (
        <div
          role="group"
          aria-label="Detalhes do preparo"
          className="rounded-lg border-s-[3px] border-[#a53d20] bg-[#f7eee6] px-2.5 py-2 text-sm dark:border-[#ffb08a] dark:bg-[#43342b]"
        >
          <OrderItemRecipeDetails details={[]} recipe={recipe} showOptions />
        </div>
      )}
      <OrderItemComposition
        composition={product.compositions}
        sections={product.sections}
        className="text-sm"
      />
    </>
  );
}

export function ProductionItemCard({
  item,
  compact,
  expanded = false,
  now,
  disabled,
  busy,
  onZoom,
  onAction,
  credential,
  showStation = false,
}: {
  item: BoardItem;
  compact: boolean;
  expanded?: boolean;
  now: number;
  disabled: boolean;
  busy: boolean;
  onZoom?: (button: HTMLButtonElement) => void;
  onAction: (source: HTMLElement) => void;
  credential?: string;
  showStation?: boolean;
}) {
  const product = item.product;
  const fullName = item.customer.trim() || consumerName;
  const displayName =
    expanded || /^consumidor\s+final$/i.test(fullName)
      ? fullName
      : fullName.split(/\s+/)[0];
  const quantity = formatItemQuantity(product.quantity, product.saleUnit);
  const elapsed = formatServiceDuration((now - item.enteredAt) / 60_000);
  const separation = item.station === "separacao";
  const action =
    item.state === "pending"
      ? separation
        ? "Iniciar separação"
        : "Iniciar preparo"
      : separation
        ? "Concluir separação"
        : "Concluir preparo";
  return (
    <article
      data-order-feedback-card={`production:${item.id}`}
      data-operational-guide-scope data-operational-guide-active={expanded || undefined} data-operational-guide-unit="matriz"
      data-order-feedback-order-key={
        item.order?.kind === "catalog"
          ? `catalog:${item.order.requestId}`
          : item.order?.kind === "presencial"
            ? `presencial:${item.order.pedidoId}`
            : undefined
      }
      data-production-feedback-card
      aria-label={`${quantity} ${product.name} · ${displayName}`}
      className="flex min-h-0 flex-col overflow-hidden rounded-[14px] border border-[#e6dfd5] bg-white dark:border-border/50 dark:bg-card"
    >
      <header className="shrink-0 px-3 pt-3">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h2
              className={`${compact ? "text-base line-clamp-2" : "text-xl"} break-words font-extrabold leading-tight`}
            >
              {quantity} {product.name}
            </h2>
            <p
              className={`${compact ? "text-base truncate" : "text-lg"} mt-1 break-words font-bold text-[#515735] dark:text-[#c6cf9a]`}
            >
              {displayName}
            </p>
          </div>
          {credential && item.order && (
            <OperationalOrderContact
              credential={credential}
              unit="matriz"
              order={item.order}
              protocol={item.orderNumber}
            />
          )}
          {onZoom && !compact && (
            <Button
              variant="ghost"
              className="h-12 w-12 shrink-0 px-0"
              id={`production-zoom-${encodeURIComponent(item.id)}`}
              aria-label={`Ampliar ${item.product.name}`}
              onClick={(event) => onZoom(event.currentTarget)}
            >
              <Search className="size-6" />
            </Button>
          )}
        </div>
        <p
          className={`mt-1 ${compact ? "text-xs leading-4" : "text-sm"} text-[#4f534a] dark:text-[#d8d1c5]`}
        >
          <span data-order-feedback-number>
            #{item.orderNumber.replace(/^#+/, "")}
          </span>{" "}
          · {item.origin}
          {showStation && ` · ${stationNames[item.station]}`}
          {!compact && (
            <>
              {" "}
              · {elapsed} · {item.state === "pending" ? "Aceito" : "Em preparo"}
            </>
          )}
        </p>
        {compact && (
          <p className="pb-1 text-xs leading-4 font-semibold">
            {elapsed} ·{" "}
            {customizationPresent(item) ? "Personalizado" : "Receita padrão"}
          </p>
        )}
      </header>
      <div
        tabIndex={0}
        aria-label={`Receita de ${item.product.name}`}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-2 focus-visible:outline-2 focus-visible:outline-primary"
      >
        {expanded && <ExpandedPreparationDetails product={product} />}
        {!expanded && !compact && (
          <OrderItemCard
            embedded
            name={product.name}
            quantity={product.quantity}
            saleUnit={product.saleUnit}
            composition={customizationPresent(item) ? [] : product.compositions}
            size={product.size}
            sizeLabel={product.sizeLabel}
            border={product.border}
            sections={product.sections.map((section) => ({
              ...section,
              description: null,
            }))}
            note={product.note}
          />
        )}
      </div>
      <footer className="shrink-0 space-y-2 border-t border-[#e6dfd5] p-2 dark:border-border/50">
        {credential &&
          item.order?.kind === "presencial" &&
          item.encomendaDueAt !== undefined && (
            <EncomendaProductionReference
              credential={credential}
              unit="matriz"
              pedidoId={item.order.pedidoId}
              dueAt={item.encomendaDueAt}
            />
          )}
        {expanded && (
          <p
            role="status"
            className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 rounded-lg bg-[#ebeee2] px-2.5 py-2 text-sm font-semibold text-[#515735] dark:bg-[#383f30] dark:text-[#d2dcb0]"
          >
            <span>Progresso do pedido</span>
            <span className="tabular-nums">
              {item.progress.complete} de {item.progress.total}{" "}
              {item.progress.total === 1
                ? "item concluído"
                : "itens concluídos"}
            </span>
          </p>
        )}
        <div className="flex items-center gap-2">
          <PreparationActionButton
            data-operational-guide-step={10}
            phase={item.state === "pending" ? "start" : "complete"}
            className={`min-h-12 min-w-0 flex-1 whitespace-normal ${compact ? "px-2 text-sm" : "text-base"}`}
            disabled={disabled || busy}
            onClick={(event) => onAction(event.currentTarget)}
          >
            {busy ? "Salvando..." : action}
          </PreparationActionButton>
          {compact && onZoom && (
            <Button
              variant="ghost"
              className="h-12 w-12 shrink-0 px-0"
              id={`production-zoom-${encodeURIComponent(item.id)}`}
              aria-label={`Ampliar ${item.product.name}`}
              onClick={(event) => onZoom(event.currentTarget)}
            >
              <Search className="size-6" />
            </Button>
          )}
        </div>
      </footer>
    </article>
  );
}
