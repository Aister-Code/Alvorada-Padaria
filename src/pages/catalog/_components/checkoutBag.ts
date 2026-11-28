import { formatItemQuantity } from "@/pages/catalog/_components/catalogQuantityPresentation";
import { approvedProductOptionImage } from "./catalogProductImages";
import { addSaleQuantities } from "@/convex/catalog/saleQuantity";
import type { BagInput, BagResolvedItem } from "@/convex/catalog/bagContracts";
import { campaignComboBagKey, campaignComboItemPrefix, campaignComboProductKey } from "@/convex/catalog/campaignContracts";
import type { Product } from "./ProductSheet";
import { formatCheckoutMoney } from "./checkoutPayment";

const selections = (values: Record<string, number> = {}) =>
  Object.entries(values)
    .filter(([, quantity]) => quantity !== 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, quantity]) => ({ key, quantity }));

export function withCheckoutIdentity(product: Product): Product {
  if (product.campaignCombo && product.campaignClickId)
    return { ...product, cartKey: campaignComboBagKey(product.campaignClickId) };
  const quantities = selections(
    product.cartProductSelection?.selectedComplements,
  );
  let key = product.cartKey;
  if (product.cartProductSelection && key && quantities.length) {
    const base = key.split("|complement-quantities:")[0];
    key = `${base}|complement-quantities:${JSON.stringify(quantities)}`;
  }
  if (product.campaignClickId) {
    const suffix = `|campaign-click:${product.campaignClickId}`;
    const base = key ?? String(product._id);
    key = base.endsWith(suffix) ? base : base + suffix;
  }
  return key === product.cartKey ? product : { ...product, cartKey: key };
}
export function replaceCheckoutItem(
  items: { product: Product; quantity: number }[],
  key: string,
  product: Product,
  quantity: number,
) {
  const next = withCheckoutIdentity(product);
  const updated = items.map((item) =>
    String(item.product.cartKey ?? item.product._id) === key
      ? { product: next, quantity }
      : item,
  );
  return mergeCheckoutItems(updated);
}
export function mergeCheckoutItems(
  items: { product: Product; quantity: number }[],
) {
  const merged: typeof items = [];
  for (const item of items) {
    const same = merged.find(
      (other) =>
        String(other.product.cartKey ?? other.product._id) ===
        String(item.product.cartKey ?? item.product._id),
    );
    if (same)
      same.quantity = addSaleQuantities(
        same.quantity,
        item.quantity,
        same.product.saleUnit,
      );
    else merged.push({ ...item });
  }
  return merged;
}
export function toCheckoutBag(
  items: { product: Product; quantity: number }[],
): BagInput[] {
  return items.map(({ product, quantity }) => {
    const selection = product.cartProductSelection,
      pizza = product.cartPizzaSelection;
    const productKey = product.campaignCombo
      ? campaignComboProductKey
      : product.documentKey ?? String(product._id);
    const option = product.options?.find(
      (option) =>
        option.documentKey === selection?.selectedOptionKey ||
        String(option._id) === selection?.selectedOptionKey,
    );
    const oldPizzaSize =
      option?.optionType === "pizza_tamanho" ? option.metadata?.size : null;
    if (selection?.selectedSecondFlavorKey && !oldPizzaSize && !pizza)
      throw new Error("bag_unmapped_flavors");
    return {
      itemKey: String(product.cartKey ?? product._id),
      ...(product.campaignClickId ? { campaignClickId: product.campaignClickId } : {}),
      productKey,
      quantity,
      optionKey:
        pizza || oldPizzaSize ? null : (selection?.selectedOptionKey ?? null),
      legacySizeIndex:
        !pizza &&
        !oldPizzaSize &&
        !product.documentKey &&
        (product.legacySizes ?? product.sizes)?.length
          ? (selection?.sizeIdx ?? 0)
          : null,
      complements: selections(
        pizza?.selectedComplements ?? selection?.selectedComplements,
      ),
      upgradeKey: pizza ? null : (selection?.selectedUpgradeKey ?? null),
      note:
        pizza?.observation ??
        selection?.observation ??
        product.cartObservation ??
        "",
      expectedUnitCents:
        typeof product.price === "number"
          ? Math.round(product.price * 100)
          : -1,
      pizza: pizza
        ? {
            mode: pizza.mode,
            size: pizza.selectedSize,
            flavorKeys: [
              pizza.flavor1Key,
              ...(pizza.flavor2Key ? [pizza.flavor2Key] : []),
            ],
            borderKey: pizza.borderKey,
            removed: pizza.removedIngredients,
            previewComplements: selections(pizza.selectedPreviewComplements),
          }
        : oldPizzaSize
          ? {
              mode: selection?.selectedSecondFlavorKey ? "double" : "single",
              size: oldPizzaSize,
              flavorKeys: [
                productKey,
                ...(selection?.selectedSecondFlavorKey
                  ? [selection.selectedSecondFlavorKey]
                  : []),
              ],
              borderKey: null,
              removed: { flavor1: [], flavor2: [] },
              previewComplements: [],
            }
          : null,
    };
  });
}

export function checkoutComboTotal(product: Product, items: BagResolvedItem[] | undefined) {
  if (!product.campaignCombo || !product.cartKey || !items) return undefined;
  const prefix = campaignComboItemPrefix(product.cartKey);
  const components = items.filter((item) => item.itemKey.startsWith(prefix));
  return components.length ? components.reduce((sum, item) => sum + item.totalCents, 0) : undefined;
}
const removal = (name: string) =>
  `Sem ${name.charAt(0).toLocaleLowerCase("pt-BR")}${name.slice(1)}`;

// Rebuild presentation from the immutable server snapshot, including after reload.
export function receiptBagProduct(item: BagResolvedItem): Product {
  const pizza = item.pizza;
  return applyBagSnapshot(
    {
      _id: item.productId,
      documentKey: item.productKey,
      cartKey: item.itemKey,
      name: item.name,
      saleUnit: item.saleUnit,
      ...(pizza
        ? {
            cartPizzaSelection: {
              mode: pizza.flavors.length === 2 ? "double" : "single",
              selectedFlavorKind: pizza.kind === "salgada" ? "savory" : "sweet",
              selectedSize: pizza.size,
              flavor1Key: pizza.flavors[0].key,
              flavor2Key: pizza.flavors[1]?.key ?? null,
              borderKey: pizza.border?.key ?? "",
              quantity: item.quantity,
              observation: item.note,
              removedIngredients: { flavor1: [], flavor2: [] },
              selectedComplements: {},
              selectedPreviewComplements: {},
              availableFlavors: pizza.flavors.map((flavor) => ({
                _id: flavor.id,
                documentKey: flavor.key,
                name: flavor.name,
                description: flavor.description,
                price: flavor.unitCents / 100,
              })),
            },
          }
        : {}),
    },
    item,
  );
}
export function applyBagSnapshot(
  product: Product,
  item: BagResolvedItem,
): Product {
  const sections: NonNullable<Product["cartReview"]>["sections"] = [];
  if (item.pizza) {
    for (const [index, flavor] of item.pizza.flavors.entries()) {
      const scope = index === 0 ? "flavor1" : "flavor2";
      sections.push({
        label:
          item.pizza.flavors.length > 1
            ? `${index + 1}ª metade · ${flavor.name.replace(/^Pizza\s+/i, "")}`
            : "",
        additions: item.complements
          .filter(
            (part) => part.scope === scope && part.operation === "addition",
          )
          .map(
            (part) =>
              `${part.quantity > 1 ? `${formatItemQuantity(part.quantity)} ` : ""}${part.name} (+${formatCheckoutMoney(part.unitCents * part.quantity)})`,
          ),
        removals: [
          ...flavor.removals.map((part) => removal(part.name)),
          ...item.complements
            .filter(
              (part) => part.scope === scope && part.operation === "removal",
            )
            .map((part) => removal(part.name)),
        ],
      });
    }
    const global = item.complements.filter((part) => part.scope === "global");
    if (global.length)
      sections.push({
        label: "Pizza inteira",
        additions: global.map(
          (part) =>
            `${part.quantity > 1 ? `${formatItemQuantity(part.quantity)} ` : ""}${part.name} (+${formatCheckoutMoney(part.unitCents * part.quantity)})`,
        ),
        removals: [],
      });
  } else {
    for (const group of new Set(item.complements.map((part) => part.groupId))) {
      const parts = item.complements.filter((part) => part.groupId === group);
      sections.push({
        label:
          parts[0].operation === "removal" ? "Retiradas" : parts[0].groupName,
        additions: parts
          .filter((part) => part.operation === "addition")
          .map(
            (part) =>
              `${part.quantity > 1 ? `${formatItemQuantity(part.quantity)} ` : ""}${part.name}`,
          ),
        removals: parts
          .filter((part) => part.operation === "removal")
          .map((part) => removal(part.name)),
      });
    }
  }
  if (item.upgrade)
    sections.push({
      label: "Upgrade",
      additions: [item.upgrade.name],
      removals: [],
    });
  const size = item.pizza?.size
    ? { P: "Pequena", M: "Média", G: "Grande" }[item.pizza.size]
    : (item.option?.label ?? item.legacySizeLabel ?? undefined);
  return {
    ...product,
    name: item.name,
    saleUnit: item.saleUnit,
    imageUrl: approvedProductOptionImage(product, item.option ?? undefined),
    description: item.description,
    price: item.unitCents / 100,
    cartObservation: item.note || undefined,
    cartReview: {
      sizeLabel:
        item.option && item.option.type !== "tamanho" ? "Opção" : "Tamanho",
      size,
      border: item.pizza?.border
        ? `${item.pizza.border.name} (+${formatCheckoutMoney(item.pizza.border.amountCents)})`
        : undefined,
      sections: sections.filter(
        (part) => part.additions.length || part.removals.length,
      ),
    },
    cartPizzaSelection:
      product.cartPizzaSelection && item.pizza
        ? {
            ...product.cartPizzaSelection,
            availableFlavors: product.cartPizzaSelection.availableFlavors.map(
              (flavor) => {
                const saved = item.pizza!.flavors.find(
                  (saved) =>
                    saved.key === (flavor.documentKey ?? String(flavor._id)),
                );
                return saved
                  ? {
                      ...flavor,
                      name: saved.name,
                      description: saved.description,
                    }
                  : flavor;
              },
            ),
          }
        : product.cartPizzaSelection,
  };
}
