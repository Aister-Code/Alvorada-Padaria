import {
  CatalogChoiceMarker,
  catalogConferenceCheckedClassName,
  catalogConferenceRecipeClassName,
  catalogChoiceRowClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
import {
  OrderItemComposition,
  OrderItemRecipeDetails,
} from "../catalog/_components/OrderItemDetailText";
import { formatItemQuantity } from "../catalog/_components/catalogQuantityPresentation";
import type { SaleUnit } from "@/convex/catalog/saleQuantity";
import type { ConferenceItemRecipe } from "@/convex/operations/fulfillment";

export type ConferenceCheckItem = {
  key: string;
  name: string;
  quantity: number;
  saleUnit?: SaleUnit;
  details: string[];
  recipe?: ConferenceItemRecipe;
};

/** The same square and quantities used by the paper preparation checklist. */
export function OrderConferenceChecklist({
  items,
  checked,
  onChange,
  disabled = false,
  affectedKeys = [],
  showAffectedLabel = true,
}: {
  items: readonly ConferenceCheckItem[];
  checked: readonly string[];
  onChange: (keys: string[]) => void;
  disabled?: boolean;
  affectedKeys?: readonly string[];
  showAffectedLabel?: boolean;
}) {
  return (
    <section
      aria-label="Itens para conferir"
      className="min-w-0 divide-y divide-border"
    >
      {items.map((item) => (
        <div
          key={item.key}
          data-correction-affected={
            affectedKeys.includes(item.key) || undefined
          }
          className={`min-w-0 space-y-1 py-3 first:pt-0 last:pb-0 ${checked.includes(item.key) ? catalogConferenceCheckedClassName : ""}`}
        >
          {showAffectedLabel && affectedKeys.includes(item.key) && (
            <p className="font-semibold text-amber-800 dark:text-amber-200">
              Item da correção
            </p>
          )}
          <button
            type="button"
            role="checkbox"
            aria-checked={checked.includes(item.key)}
            data-operational-guide-step={!checked.includes(item.key) ? 10 : undefined}
            aria-label={`Conferir ${item.name}`}
            disabled={disabled}
            onClick={() =>
              onChange(
                checked.includes(item.key)
                  ? checked.filter((key) => key !== item.key)
                  : [...checked, item.key],
              )
            }
            className={`flex w-full min-w-0 items-start gap-3 ${catalogChoiceRowClassName}`}
          >
            <CatalogChoiceMarker
              active={checked.includes(item.key)}
              disabled={disabled}
              emphasis
            />
            <span className="min-w-0 text-left">
              <span className="block font-bold">
                <strong className="font-extrabold tabular-nums">
                  {formatItemQuantity(item.quantity, item.saleUnit)}
                </strong>{" "}
                {item.name}
              </span>
              <span
                data-conference-item-recipe
                className={catalogConferenceRecipeClassName}
              >
                <OrderItemRecipeDetails
                  details={item.details.filter(
                    (detail, index, all) =>
                      index === 0 || detail !== all[index - 1],
                  )}
                  recipe={item.recipe}
                  showOptions
                />
              </span>
            </span>
          </button>
          {item.recipe && (
            <OrderItemComposition
              className="ml-9"
              composition={item.recipe.compositions}
              sections={item.recipe.sections}
            />
          )}
        </div>
      ))}
    </section>
  );
}
