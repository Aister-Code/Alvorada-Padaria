import { Fragment, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import type { PreparationProduct } from "@/convex/catalog/preparationContracts";
import { catalogProductDescriptionToneClassName } from "./CatalogChoicePrimitives";
import {
  orderItemNotePartText,
  orderItemSectionHeading,
  type OrderItemNotePart,
} from "./orderItemSectionPresentation";

// The existing theme accent supplies the approved olive tone in day and night.
export const orderItemDetailLabelClassName = "font-semibold text-accent";

/** Keep a structured half label readable without changing its text or styling. */
export function OrderItemSectionText({ text }: { text: string }) {
  return (
    <>
      {text
        .split(/(\b(?:[12]ª metade|[Mm]etade [12])\b)/g)
        .map((part, index) =>
          index % 2 ? (
            <span
              key={index}
              data-order-item-half
              className="whitespace-nowrap"
            >
              {part}
            </span>
          ) : (
            part
          ),
        )}
    </>
  );
}

export function OrderItemDetailLabel({
  children,
  emphasis = false,
}: {
  children: ReactNode;
  emphasis?: boolean;
}) {
  return (
    <strong
      data-preparation-recipe-label
      className={
        emphasis
          ? "font-bold text-[#a53d20] dark:text-[#ffb08a]"
          : orderItemDetailLabelClassName
      }
    >
      {typeof children === "string" ? (
        <OrderItemSectionText text={children} />
      ) : (
        children
      )}
    </strong>
  );
}

/** Emphasize explicit recipe labels without interpreting or changing free text. */
export function OrderItemConferenceLine({ text }: { text: string }) {
  const label = text.match(/^(Retiradas|Adicionais|Observação|Tamanho):\s*/i);
  return label ? (
    <>
      <OrderItemDetailLabel emphasis>
        {text.slice(0, text.indexOf(":") + 1)}
      </OrderItemDetailLabel>{" "}
      <OrderItemSectionText text={text.slice(label[0].length)} />
    </>
  ) : (
    <OrderItemSectionText text={text} />
  );
}

export function OrderItemRecipeDetails({
  details,
  recipe,
  note,
  showOptions = false,
}: {
  details: readonly string[];
  recipe?: Pick<
    PreparationProduct,
    "size" | "sizeLabel" | "border" | "sections" | "note"
  > | null;
  note?: string | null;
  showOptions?: boolean;
}) {
  if (!recipe)
    return details.map((detail, index) => (
      <span key={index} className="block break-words">
        <OrderItemConferenceLine text={detail} />
      </span>
    ));

  const observation = note ?? recipe.note;
  return (
    <span className="block space-y-1 break-words">
      {showOptions && recipe.size && (
        <span className="block">
          <OrderItemDetailLabel emphasis>
            {recipe.sizeLabel}:
          </OrderItemDetailLabel>{" "}
          {recipe.size}
        </span>
      )}
      {showOptions && recipe.border && (
        <span className="block">
          <OrderItemDetailLabel emphasis>Borda:</OrderItemDetailLabel>{" "}
          {recipe.border}
        </span>
      )}
      {recipe.sections.map((section, index) => {
        const heading = orderItemSectionHeading(section);
        if (!heading && !section.removals.length && !section.additions.length)
          return null;
        return (
          <span key={index} className="block space-y-1">
            {heading && (
              <span className="block">
                <OrderItemSectionText text={heading} />
              </span>
            )}
            {section.removals.length > 0 && (
              <span className="block">
                <OrderItemDetailLabel emphasis>Retiradas:</OrderItemDetailLabel>{" "}
                {section.removals.join(", ")}
              </span>
            )}
            {section.additions.length > 0 && (
              <span className="block">
                <OrderItemDetailLabel emphasis>
                  Adicionais:
                </OrderItemDetailLabel>{" "}
                {section.additions.join(", ")}
              </span>
            )}
          </span>
        );
      })}
      {observation && (
        <span className="block">
          <OrderItemDetailLabel emphasis>Observação:</OrderItemDetailLabel>{" "}
          {observation}
        </span>
      )}
    </span>
  );
}

export function OrderItemComposition({
  composition,
  sections,
  className = "",
}: {
  composition: readonly { description: string; label?: string | null }[];
  sections: readonly { description?: string | null; label: string }[];
  className?: string;
}) {
  const parts = [...composition, ...sections].filter(
    (part) => part.description,
  );
  if (!parts.length) return null;
  return (
    <details
      className={`group ${catalogProductDescriptionToneClassName} ${className}`}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 [&::-webkit-details-marker]:hidden">
        Composição original
        <ChevronDown
          aria-hidden="true"
          className="size-5 shrink-0 group-open:rotate-180"
        />
      </summary>
      <div className="space-y-2 pb-1">
        {parts.map((part, index) => (
          <p key={index} className="break-words">
            {part.label && (
              <strong>
                <OrderItemSectionText text={part.label} />:{" "}
              </strong>
            )}
            {part.description}
          </p>
        ))}
      </div>
    </details>
  );
}

function notePartsContent(
  parts: readonly OrderItemNotePart[],
  showContext = true,
) {
  return parts.map((part, index) => (
    <Fragment key={index}>
      {index > 0 && (part.label || parts[index - 1].label ? "\n" : " · ")}
      {showContext && part.context && (
        <>
          <span
            data-order-item-detail-context
            className={part.label ? "block" : undefined}
          >
            <OrderItemSectionText text={part.context} />
          </span>
          {part.label ? "\n" : " · "}
        </>
      )}
      {part.label ? (
        <span data-order-item-detail-row className="block">
          <OrderItemDetailLabel>{part.label}</OrderItemDetailLabel> {part.text}
        </span>
      ) : (
        part.text
      )}
    </Fragment>
  ));
}

/** Never interpret free-form notes or render presentation metadata for stale text. */
export function OrderItemDetailText({
  text,
  parts,
}: {
  text: string;
  parts?: readonly OrderItemNotePart[];
}) {
  if (!parts || parts.map(orderItemNotePartText).join(" · ") !== text)
    return text;
  const general: OrderItemNotePart[] = [];
  const halves = new Map<
    string,
    { number: number; parts: OrderItemNotePart[] }
  >();
  for (const part of parts) {
    const half = part.context
      ?.trimStart()
      .match(/^(?:([12])ª metade|[Mm]etade ([12]))(?=$|[\s·:])/u);
    if (!half || !part.context) {
      general.push(part);
      continue;
    }
    let group = halves.get(part.context);
    if (!group) {
      group = { number: Number(half[1] ?? half[2]), parts: [] };
      halves.set(part.context, group);
    }
    group.parts.push(part);
  }
  if (!halves.size) return notePartsContent(parts);
  const blocks = [
    ...(general.length ? [{ context: undefined, parts: general }] : []),
    ...[...halves.entries()]
      .sort((a, b) => a[1].number - b[1].number)
      .map(([context, group]) => ({ context, parts: group.parts })),
  ];
  return (
    <>
      {blocks.map((block, index) => (
        <Fragment key={index}>
          {index > 0 && "\n"}
          <span
            data-order-item-detail-block={block.context ? "half" : "general"}
            className="block"
          >
            {block.context && (
              <>
                <span data-order-item-detail-context className="block">
                  <OrderItemSectionText text={block.context} />
                </span>
                {"\n"}
              </>
            )}
            {notePartsContent(block.parts, !block.context)}
          </span>
        </Fragment>
      ))}
    </>
  );
}
