import type { ReactNode } from "react";
import type { BagResolvedItem } from "@/convex/catalog/bagContracts";
import { recipe } from "@/convex/catalog/preparationRecipe";
import { OrderItemCard } from "./OrderItemCard";

// Reuse the approved preparation projection, including each half and its choices.
export function OperationalItemCard({
  item,
  showPrice = false,
  review = false,
  children,
  actions,
  photo,
  onEdit,
}: {
  item: BagResolvedItem;
  showPrice?: boolean;
  review?: boolean;
  children?: ReactNode;
  actions?: ReactNode;
  photo?: string;
  onEdit?: () => void;
}) {
  const product = recipe(item);
  return (
    <OrderItemCard
      review={review}
      itemKey={item.itemKey}
      name={product.name}
      photo={photo}
      quantity={product.quantity}
      saleUnit={item.saleUnit}
      totalCents={showPrice ? item.totalCents : undefined}
      note={product.note}
      composition={product.compositions}
      size={product.size}
      sizeLabel={product.sizeLabel}
      border={product.border}
      sections={product.sections}
      actions={actions}
      onEdit={onEdit}
    >
      {children}
    </OrderItemCard>
  );
}
