import { formatItemQuantity } from "@/pages/catalog/_components/catalogQuantityPresentation";
import { type SaleUnit } from "@/convex/catalog/saleQuantity";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { useOrderCardControls } from "./OrderSummaryCard";
import { OperationalActionsMenu } from "@/pages/dashboard/_components/OperationalActionsMenu";
import {
  catalogSectionTitleClassName,
  catalogReadingTextClassName,
  catalogProductDescriptionToneClassName,
} from "./CatalogChoicePrimitives";
import { formatCheckoutMoney } from "./checkoutPayment";
import { orderItemSectionHeading } from "./orderItemSectionPresentation";
import { usePreparationEmphasis } from "./usePreparationEmphasis";
import {
  OrderItemComposition,
  OrderItemDetailLabel,
  OrderItemSectionText,
} from "./OrderItemDetailText";

// Shared approved receipt markup. Operational callers omit commercial information.
export function OrderItemCard({
  name,
  itemKey,
  quantity,
  saleUnit,
  photo,
  unitCents,
  totalCents,
  note,
  composition,
  sizeLabel,
  size,
  border,
  sections,
  children,
  embedded = false,
  review = false,
  preparationEmphasis = false,
  actions,
  onEdit,
}: {
  name: string;
  itemKey?: string;
  quantity: number;
  saleUnit?: SaleUnit;
  photo?: string;
  unitCents?: number;
  totalCents?: number;
  note: string;
  composition: { description: string }[];
  sizeLabel?: string;
  size?: string | null;
  border?: string | null;
  sections: {
    label: string;
    description?: string | null;
    additions: string[];
    removals: string[];
  }[];
  children?: ReactNode;
  embedded?: boolean;
  review?: boolean;
  preparationEmphasis?: boolean;
  actions?: ReactNode;
  onEdit?: () => void;
}) {
  const preparation = usePreparationEmphasis<HTMLElement>(preparationEmphasis);
  const itemHeading = onEdit ? (
    <button
      type="button"
      aria-label={`Editar ${name}`}
      onClick={onEdit}
      className="flex min-h-11 w-full items-center justify-between gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
    >
      <span className="min-w-0 break-words">{name}</span>
      <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
    </button>
  ) : (
    name
  );
  const cleanReception =
    useOrderCardControls()?.cleanReception === true && !embedded && !review;
  if (cleanReception)
    return (
      <article
        ref={preparation}
        data-order-item-key={itemKey}
        data-reception-order-item
        className={`min-w-0 ${catalogReadingTextClassName}`}
      >
        <div className="flex min-w-0 items-start gap-3">
          {photo && (
            <img
              src={photo}
              alt=""
              className="h-12 w-12 shrink-0 rounded-lg object-cover"
            />
          )}
          <div className="min-w-0 flex-1">
            <h4 className={`${catalogSectionTitleClassName} break-words`}>
              {itemHeading}
            </h4>
            <p className={`mt-1 ${catalogProductDescriptionToneClassName}`}>
              {formatItemQuantity(quantity, saleUnit)}
              {totalCents !== undefined || unitCents === undefined
                ? ""
                : ` · ${formatCheckoutMoney(unitCents)}${saleUnit === "kg" ? "/kg" : " · unitário"}`}
            </p>
          </div>
          {totalCents !== undefined && (
            <strong
              className="shrink-0 tabular-nums"
              aria-label="Subtotal do item"
            >
              {formatCheckoutMoney(totalCents)}
            </strong>
          )}
          {actions && (
            <OperationalActionsMenu
              title={`Ações de ${name}`}
              label={`Ações de ${name}`}
              closeOnAction
            >
              {actions}
            </OperationalActionsMenu>
          )}
        </div>
        <div className="mt-2 space-y-2">
          {size && (
            <p className={catalogProductDescriptionToneClassName}>
              <OrderItemDetailLabel>
                {sizeLabel ?? "Tamanho"}:
              </OrderItemDetailLabel>{" "}
              {size}
            </p>
          )}
          {border && (
            <p>
              <OrderItemDetailLabel>Borda:</OrderItemDetailLabel> {border}
            </p>
          )}
          {sections.map((section, index) =>
            section.label ||
            section.removals.length ||
            section.additions.length ? (
              <section key={index} className="space-y-1 pt-1">
                {orderItemSectionHeading(section) && (
                  <h5 className="font-semibold">
                    <OrderItemSectionText
                      text={orderItemSectionHeading(section) ?? ""}
                    />
                  </h5>
                )}
                {section.removals.length > 0 && (
                  <p>
                    <OrderItemDetailLabel>Retiradas:</OrderItemDetailLabel>{" "}
                    {section.removals.join(", ")}
                  </p>
                )}
                {section.additions.length > 0 && (
                  <p>
                    <OrderItemDetailLabel>Adicionais:</OrderItemDetailLabel>{" "}
                    {section.additions.join(", ")}
                  </p>
                )}
              </section>
            ) : null,
          )}
          {note && (
            <p>
              <OrderItemDetailLabel>Observação:</OrderItemDetailLabel> {note}
            </p>
          )}
          <OrderItemComposition composition={composition} sections={sections} />
        </div>
        {children}
      </article>
    );
  return (
    <article
      ref={preparation}
      data-order-item-key={itemKey}
      className={
        embedded
          ? ""
          : "rounded-[14px] border border-[#e6dfd5] bg-white p-3 dark:border-border/50 dark:bg-card"
      }
    >
      {!embedded && (
        <div className="flex items-center gap-3">
          {photo && (
            <img
              src={photo}
              alt=""
              className="h-20 w-20 shrink-0 rounded-[11px] object-cover"
            />
          )}
          {review && (
            <strong
              data-order-review-quantity
              className={`shrink-0 whitespace-nowrap tabular-nums ${catalogReadingTextClassName}`}
            >
              {formatItemQuantity(quantity, saleUnit)}
            </strong>
          )}
          <div className="min-w-0 flex-1">
            <h4 className={catalogSectionTitleClassName}>{itemHeading}</h4>
            {!review && (
              <p className={catalogReadingTextClassName}>
                {formatItemQuantity(quantity, saleUnit)}
                {totalCents !== undefined || unitCents === undefined
                  ? ""
                  : ` · ${formatCheckoutMoney(unitCents)}${saleUnit === "kg" ? "/kg" : ""}`}
              </p>
            )}
          </div>
          {totalCents !== undefined && (
            <strong
              className={`shrink-0 tabular-nums ${catalogReadingTextClassName}`}
              aria-label="Subtotal do item"
            >
              {formatCheckoutMoney(totalCents)}
            </strong>
          )}
          {actions && <div className="shrink-0 self-start">{actions}</div>}
        </div>
      )}
      <div
        className={`${embedded ? "" : "mt-2"} space-y-2 ${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName}`}
      >
        {composition.map((part, index) => (
          <p key={index}>{part.description}</p>
        ))}
        {size && (
          <p>
            <OrderItemDetailLabel>
              {sizeLabel ?? "Tamanho"}:
            </OrderItemDetailLabel>{" "}
            {size}
          </p>
        )}
        {border && (
          <p>
            <OrderItemDetailLabel>Borda:</OrderItemDetailLabel> {border}
          </p>
        )}
        {sections.map((section, index) => (
          <section
            key={index}
            className={
              embedded && index === 0
                ? ""
                : "border-t border-[#f0ebe3] pt-2 dark:border-border/35"
            }
          >
            {orderItemSectionHeading(section) && (
              <h5 className="font-bold text-[#30352d] dark:text-foreground">
                <OrderItemSectionText
                  text={orderItemSectionHeading(section) ?? ""}
                />
              </h5>
            )}
            {section.description && (
              <p>
                <strong>Composição original:</strong> {section.description}
              </p>
            )}
            {section.removals.length > 0 && (
              <p>
                <OrderItemDetailLabel>Retiradas:</OrderItemDetailLabel>{" "}
                {section.removals.join(", ")}
              </p>
            )}
            {section.additions.length > 0 && (
              <p>
                <OrderItemDetailLabel>Adicionais:</OrderItemDetailLabel>{" "}
                {section.additions.join(", ")}
              </p>
            )}
          </section>
        ))}
        {note && (
          <p>
            <OrderItemDetailLabel>Observação:</OrderItemDetailLabel> {note}
          </p>
        )}
      </div>
      {children}
    </article>
  );
}
