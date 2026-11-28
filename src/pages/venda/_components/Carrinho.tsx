import { OrderFinancialBreakdown } from "@/pages/catalog/_components/OrderFinancialBreakdown";
import type { OrderCharges } from "@/convex/operations/orderDeliveryFees";
import { formatSaleQuantity } from "@/convex/catalog/saleQuantity";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { ShoppingBag } from "lucide-react";
import { OperationalSaleReceipt } from "@/pages/catalog/_components/OperationalSaleReceipt";
import { Button } from "@/components/ui/button";
import { OperationalItemCard } from "@/pages/catalog/_components/OperationalItemCard";
import { OrderItemCard } from "@/pages/catalog/_components/OrderItemCard";
import {
  CatalogItemQuantity,
  CatalogItemRemove,
  CatalogItemEdit,
} from "@/pages/catalog/_components/CatalogItemActions";
import {
  catalogPanelTitleClassName,
  catalogReadingTextClassName,
} from "@/pages/catalog/_components/CatalogChoicePrimitives";
export type CartItem = Doc<"itensPedido">;
type Props = {
  items: CartItem[];
  onQuantity?: (item: CartItem, quantity: number) => void;
  onRemove?: (item: CartItem) => void;
  onEdit?: (id: Id<"itensPedido">) => void;
  onConfirm?: () => void;
  onCancel?: () => void;
  cancelLabel?: string;
  confirmLabel?: string;
  loading?: boolean;
  pendingEntry?: boolean;
  hasOrder?: boolean;
  readOnly?: boolean;
  embedded?: boolean;
  presentation?: "receipt" | "catalog";
  showOrderActions?: boolean;
  productImages?: ReadonlyMap<string, string>;
  onQuantityValidityChange?: (item: CartItem, valid: boolean) => void;
  numero?: string | null;
  totalLiquido: number;
  charges?: OrderCharges;
};
const formatBRL = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export default function Carrinho({
  items,
  onQuantity,
  onRemove,
  onEdit,
  onConfirm,
  onCancel,
  cancelLabel = "Cancelar pedido",
  confirmLabel = "Confirmar pedido",
  loading = false,
  pendingEntry = false,
  hasOrder = true,
  readOnly = false,
  embedded = false,
  presentation = "receipt",
  showOrderActions = true,
  productImages,
  onQuantityValidityChange,
  numero,
  totalLiquido,
  charges,
}: Props) {
  if (!readOnly && presentation === "receipt")
    return (
      <div className="min-w-0 space-y-3">
        <OperationalSaleReceipt
          showEmptyMessage={hasOrder}
          disabled={loading}
          totalCents={
            charges?.delivery ? undefined : Math.round(totalLiquido * 100)
          }
          lines={items.map((item) => ({
            key: item._id,
            name: item.nomeProdutoSnapshot,
            quantity: item.quantidade,
            saleUnit:
              item.configurationSnapshot?.saleUnit ??
              item.catalogSnapshot?.saleUnit,
            unitCents: Math.round(item.precoProdutoSnapshot * 100),
            totalCents: Math.round(item.subtotal * 100),
            note:
              item.observacaoItem ??
              item.configurationSnapshot?.note ??
              item.catalogSnapshot?.customerNote,
          }))}
          onEdit={(line) => onEdit?.(line.key as Id<"itensPedido">)}
        />
        {charges?.delivery && (
          <div className={catalogReadingTextClassName}>
            <OrderFinancialBreakdown charges={charges} />
            <div className="flex items-baseline justify-between gap-3 font-extrabold">
              <span>Total</span>
              <span>{formatBRL(totalLiquido)}</span>
            </div>
          </div>
        )}
        {hasOrder && (
          <Button
            className="min-h-11 w-full font-bold"
            disabled={loading || pendingEntry || !items.length}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        )}
        {hasOrder && (
          <Button
            variant="ghost"
            className="min-h-11 w-full"
            disabled={loading}
            onClick={onCancel}
          >
            {cancelLabel}
          </Button>
        )}
      </div>
    );
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {!embedded && (
        <div className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-3">
          <ShoppingBag className="h-6 w-6 text-primary" />
          <h2 className={catalogPanelTitleClassName}>
            Sacola {numero ? "#" + numero : ""}
          </h2>
        </div>
      )}
      <div
        className={
          "min-h-0 space-y-3 " + (embedded ? "" : "flex-1 overflow-y-auto p-4")
        }
      >
        {!items.length && (
          <p className={catalogReadingTextClassName}>Nenhum item adicionado</p>
        )}
        {items.map((item) => {
          const actions = !readOnly && (
            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between gap-3">
                {onEdit && (
                  <CatalogItemEdit
                    name={item.nomeProdutoSnapshot}
                    locked={loading}
                    onEdit={() => onEdit?.(item._id)}
                  />
                )}
              </div>
              <div className="flex items-center justify-between gap-2">
                <CatalogItemQuantity
                  name={item.nomeProdutoSnapshot}
                  quantity={item.quantidade}
                  saleUnit={
                    item.configurationSnapshot?.saleUnit ??
                    item.catalogSnapshot?.saleUnit
                  }
                  commitOnBlur={presentation !== "catalog"}
                  onValidityChange={(valid) =>
                    onQuantityValidityChange?.(item, valid)
                  }
                  locked={loading}
                  onChange={(q) => onQuantity?.(item, q)}
                />
                <CatalogItemRemove
                  name={item.nomeProdutoSnapshot}
                  locked={loading}
                  onRemove={() => onRemove?.(item)}
                />
              </div>
            </div>
          );
          return item.configurationSnapshot ? (
            <OperationalItemCard
              review={readOnly}
              key={item._id}
              item={item.configurationSnapshot}
              photo={productImages?.get(item.produtoId)}
              showPrice
            >
              {actions}
            </OperationalItemCard>
          ) : (
            <OrderItemCard
              review={readOnly}
              key={item._id}
              name={item.nomeProdutoSnapshot}
              photo={productImages?.get(item.produtoId)}
              quantity={item.quantidade}
              saleUnit={item.catalogSnapshot?.saleUnit}
              totalCents={Math.round(item.subtotal * 100)}
              note={
                item.observacaoItem ?? item.catalogSnapshot?.customerNote ?? ""
              }
              composition={[
                ...(item.catalogSnapshot?.productDescriptionSnapshot
                  ? [
                      {
                        description:
                          item.catalogSnapshot.productDescriptionSnapshot,
                      },
                    ]
                  : []),
                ...(item.catalogSnapshot?.complements ?? []).map((part) => ({
                  description:
                    part.groupNameSnapshot +
                    ": " +
                    formatSaleQuantity(part.quantity) +
                    " " +
                    part.itemNameSnapshot,
                })),
                ...(item.catalogSnapshot?.upgrade
                  ? [{ description: item.catalogSnapshot.upgrade.nameSnapshot }]
                  : []),
              ]}
              sections={
                item.catalogSnapshot?.pizzaConfiguration
                  ? [
                      {
                        label:
                          "1ª metade · " +
                          item.catalogSnapshot.pizzaConfiguration
                            .firstFlavorNameSnapshot,
                        additions: [],
                        removals: [],
                      },
                      ...(item.catalogSnapshot.pizzaConfiguration
                        .secondFlavorNameSnapshot
                        ? [
                            {
                              label:
                                "2ª metade · " +
                                item.catalogSnapshot.pizzaConfiguration
                                  .secondFlavorNameSnapshot,
                              additions: [],
                              removals: [],
                            },
                          ]
                        : []),
                    ]
                  : []
              }
              size={
                item.catalogSnapshot?.selectedOption?.label ??
                item.catalogSnapshot?.pizzaConfiguration?.size
              }
              sizeLabel="Opção"
            >
              {actions}
            </OrderItemCard>
          );
        })}
      </div>
      <div
        className={
          "shrink-0 space-y-3 " +
          (embedded ? "mt-4" : "border-t border-border p-4")
        }
      >
        <div
          className={
            "flex justify-between gap-3 " +
            (charges?.delivery ? "flex-wrap " : "") +
            catalogReadingTextClassName
          }
        >
          {charges?.delivery && <OrderFinancialBreakdown charges={charges} />}
          <span>Total</span>
          <strong>{formatBRL(totalLiquido)}</strong>
        </div>
        {!readOnly && showOrderActions && (
          <>
            <Button
              className="min-h-11 w-full text-inherit font-bold"
              onClick={onConfirm}
              disabled={!items.length || loading}
            >
              {loading ? "Processando..." : confirmLabel}
            </Button>
            <Button
              variant="ghost"
              className="min-h-11 w-full text-inherit"
              onClick={onCancel}
              disabled={loading}
            >
              {cancelLabel}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
