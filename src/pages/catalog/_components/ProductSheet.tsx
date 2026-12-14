import { formatItemQuantity } from "@/pages/catalog/_components/catalogQuantityPresentation";
import { CatalogPanelHeader } from "./CatalogPanelHeader";
import {
  CatalogActionBar,
  CatalogActionLabel,
  catalogItemDockClassName,
  catalogPrimaryActionClassName,
  catalogPricedActionContentClassName,
} from "./CatalogActionBar";
import { CatalogItemQuantity } from "./CatalogItemActions";
import {
  isValidSaleQuantity,
  saleTotalCents,
  type SaleUnit,
} from "@/convex/catalog/saleQuantity";
import { approvedProductOptionImage } from "./catalogProductImages";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { useQuery } from "convex/react";
import { Button } from "@/components/ui/button.tsx";
import { api } from "@/convex/_generated/api.js";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import type { OperationalCatalogScope } from "@/convex/catalog/productClassContracts";
import { getProductEditTitle } from "./productEditTitle";
import {
  CatalogChoiceLabel,
  CatalogChoiceMarker,
  CatalogChoicePrice,
  catalogChoiceRowClassName,
  catalogProductDescriptionToneClassName,
  catalogReadingTextClassName,
  catalogSectionHintClassName,
  catalogSectionTitleClassName,
  catalogSheetTitleClassName,
  catalogActionMoneyClassName,
} from "./CatalogChoicePrimitives.tsx";
import { CatalogHeroCloseButton } from "./CatalogHeroCloseButton.tsx";

type PriceStatus = "confirmado" | "pendente" | "aguardando_confirmacao";
type PizzaSize = "P" | "M" | "G";

export type ProductOption = {
  _id?: Id<"productOptions">;
  documentKey?: string;
  code?: string;
  label: string;
  optionType:
    | "padrao"
    | "tamanho"
    | "volume"
    | "embalagem"
    | "combinacao_suco"
    | "pizza_tamanho";
  price?: number;
  priceStatus: PriceStatus;
  metadata?: { size?: PizzaSize; displayHint?: string };
};

type ComplementItem = {
  _id?: Id<"complementItems">;
  documentKey?: string;
  name: string;
  price?: number;
  priceStatus: PriceStatus;
  maxQuantity?: number;
  sellable?: boolean;
  metadata?: Record<string, string>;
};

type ComplementGroup = {
  _id?: Id<"complementGroups">;
  documentKey?: string;
  name: string;
  description?: string;
  minSelections: number;
  maxSelections?: number;
  required: boolean;
  active?: boolean;
  rules?: Record<string, string>;
  items: ComplementItem[];
};

type UpgradeItem = {
  _id?: Id<"commercialUpgrades">;
  documentKey?: string;
  name: string;
  description?: string;
  price?: number;
  priceStatus: PriceStatus;
  operationalStatus: "pendente_modelagem" | "inativo" | "ativo";
  sellable?: boolean;
};

type PizzaConfiguration = {
  pizzaKind?: "salgada" | "doce";
  allowedSizes: PizzaSize[];
  maxFlavorsBySize: Record<PizzaSize, number>;
  secondFlavorAllowed: boolean;
  pricingPolicy: "pendente_validacao" | "media_arredondada_050";
};

type PizzaFlavor = {
  _id?: Id<"products">;
  documentKey?: string;
  name: string;
  options?: ProductOption[];
};

export type ProductCustomization = {
  complementGroups?: ComplementGroup[];
  upgrades?: UpgradeItem[];
  pizzaConfiguration?: PizzaConfiguration | null;
  pizzaFlavors?: PizzaFlavor[];
};

export type PizzaCartFlavor = {
  _id: Id<"products">;
  documentKey?: string;
  name: string;
  description?: string;
  price?: number;
  basePrice?: number;
  priceFrom?: number;
  imageUrl?: string;
  options?: ProductOption[];
  sizes?: Array<{ label: string; extraPrice: number }>;
  legacySizes?: Array<{ label: string; extraPrice: number }>;
  fallbackConfiguration?: ProductCustomization;
  pizzaKind?: "savory" | "sweet";
};

export type PizzaCartSelection = {
  mode: "single" | "double";
  selectedFlavorKind: "savory" | "sweet" | null;
  selectedSize: PizzaSize;
  flavor1Key: string;
  flavor2Key: string | null;
  borderKey: string;
  quantity: number;
  observation: string;
  removedIngredients: Record<"flavor1" | "flavor2", string[]>;
  selectedComplements: Record<string, number>;
  selectedPreviewComplements: Record<string, number>;
  availableFlavors: PizzaCartFlavor[];
  heroImageUrl?: string;
};

export type ProductCartSelection = {
  quantity: number;
  sizeIdx: number;
  selectedOptionKey: string | null;
  selectedComplements: Record<string, number>;
  selectedUpgradeKey: string | null;
  selectedSecondFlavorKey: string | null;
  observation: string;
  originalPrice?: number;
};

export type Product = {
  hasCustomizations?: boolean;
  catalogPizzaKind?: "salgada" | "doce";
  saleUnit?: SaleUnit;
  _id: Id<"products">;
  documentKey?: string;
  productType?: string;
  catalogProductType?: string;
  productKind?: string;
  name: string;
  description?: string;
  price?: number;
  basePrice?: number;
  priceFrom?: number;
  hasOptions?: boolean;
  source?: "structured" | "legacy";
  imageUrl?: string;
  hasSizes?: boolean;
  sizes?: Array<{ label: string; extraPrice: number }>;
  legacySizes?: Array<{ label: string; extraPrice: number }>;
  options?: ProductOption[];
  fallbackConfiguration?: ProductCustomization;
  cartKey?: string;
  campaignClickId?: Id<"catalogCampaignClicks">;
  campaignCombo?: boolean;
  cartObservation?: string;
  cartImageComposition?: {
    illustrationImageUrl: string;
    leftImageUrl?: string;
    rightImageUrl?: string;
  };
  cartReview?: {
    summary?: string;
    sizeLabel?: string;
    size?: string;
    border?: string;
    sections: Array<{
      label: string;
      additions: string[];
      removals: string[];
    }>;
  };
  cartPizzaSelection?: PizzaCartSelection;
  cartProductSelection?: ProductCartSelection;
};

type Props = {
  product: Product | null;
  catalogScope?: OperationalCatalogScope;
  isEditing?: boolean;
  initialSelection?: ProductCartSelection | null;
  initialDraftFields?: { quantity: number; note: string };
  onDraftFieldsChange?: (fields: { quantity: number; note: string }) => void;
  helpControl?: ReactNode;
  footerHelpControl?: ReactNode;
  editBackLabel?: string;
  editActionLabel?: string;
  editHeaderActions?: ReactNode;
  editActions?: ReactNode;
  closeAfterSave?: boolean;
  persistedUnitCents?: number;
  onAdd?: (product: Product, quantity?: number) => void;
  onSave?: (product: Product, quantity: number) => void;
  onClose: () => void;
};

const formatSheetDecimalPrice = (value: number) =>
  value.toFixed(2).replace(".", ",");
const formatSheetPrice = (value: number) =>
  `R$ ${formatSheetDecimalPrice(value)}`;
const formatSheetDeltaPrice = (value: number) =>
  value < 0
    ? `- ${formatSheetPrice(Math.abs(value))}`
    : `+${formatSheetPrice(value)}`;
const keyOf = (item: {
  _id?: string;
  documentKey?: string;
  code?: string;
  label?: string;
  name?: string;
}) =>
  item.documentKey ?? item.code ?? item.label ?? item.name ?? item._id ?? "";
const isConfirmedPrice = (price: number | undefined, priceStatus?: string) =>
  priceStatus === "confirmado" &&
  typeof price === "number" &&
  Number.isFinite(price);
const optionPrice = (option: ProductOption | undefined) =>
  isConfirmedPrice(option?.price, option?.priceStatus)
    ? option?.price
    : undefined;
const roundPriceToHalf = (value: number) => Math.round(value * 2) / 2;
const pizzaFlavorPriceForSize = (
  flavor: PizzaFlavor | undefined,
  size: PizzaSize | undefined,
) =>
  size
    ? optionPrice(
        flavor?.options?.find(
          (option) =>
            option.optionType === "pizza_tamanho" &&
            option.metadata?.size === size,
        ),
      )
    : undefined;
const productDisplayBasePrice = (product: Product) =>
  product.price ?? product.basePrice ?? product.priceFrom;
const hasLocalConfiguration = (product: Product) =>
  product.fallbackConfiguration !== undefined;
const normalizeSheetUnitSource = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
const isRemovalGroup = (group: ComplementGroup) =>
  group.rules?.interactionType === "removal";
const formatRemovalLabel = (name: string) =>
  `Sem ${name.charAt(0).toLocaleLowerCase("pt-BR")}${name.slice(1)}`;
const getComplementPriceAdjustment = (
  item: ComplementItem,
  group: ComplementGroup,
) => {
  if (!isConfirmedPrice(item.price, item.priceStatus)) return 0;
  if (!isRemovalGroup(group)) return item.price ?? 0;
  const configuredReduction = Number(item.metadata?.managerPriceReduction ?? 0);
  return Number.isFinite(configuredReduction) && configuredReduction > 0
    ? -configuredReduction
    : 0;
};
const getSheetPriceUnit = (
  product: Pick<Product, "name" | "description" | "documentKey" | "saleUnit">,
) => {
  if (product.saleUnit === "kg") return "/kg";
  const text = normalizeSheetUnitSource(
    [product.name, product.description, product.documentKey]
      .filter(Boolean)
      .join(" "),
  );
  if (/(^|\b)kg(\b|$)/.test(text) || text.includes("quilo")) return "/kg";
  if (text.includes("100g") || text.includes("100 g")) return "/100g";
  return "";
};

export default function ProductSheet({
  product,
  catalogScope,
  isEditing = false,
  initialSelection,
  initialDraftFields,
  onDraftFieldsChange,
  helpControl,
  footerHelpControl,
  editBackLabel = "Voltar para a sacola",
  editActionLabel = "Salvar alterações",
  editHeaderActions,
  editActions,
  closeAfterSave = true,
  persistedUnitCents,
  onAdd,
  onSave,
  onClose,
}: Props) {
  const [qty, setQty] = useState(1);
  const [weightValid, setWeightValid] = useState(true);
  const [sizeIdx, setSizeIdx] = useState(0);
  const [selectedOptionKey, setSelectedOptionKey] = useState<string | null>(
    null,
  );
  const [selectedComplements, setSelectedComplements] = useState<
    Record<string, number>
  >({});
  const [selectedUpgradeKey, setSelectedUpgradeKey] = useState<string | null>(
    null,
  );
  const [selectedSecondFlavorKey, setSelectedSecondFlavorKey] = useState<
    string | null
  >(null);
  const [observation, setObservation] = useState("");

  useEffect(() => {
    if (!product) return;
    setQty(initialDraftFields?.quantity ?? initialSelection?.quantity ?? 1);
    setWeightValid(true);
    setSizeIdx(initialSelection?.sizeIdx ?? 0);
    setSelectedOptionKey(initialSelection?.selectedOptionKey ?? null);
    setSelectedComplements(initialSelection?.selectedComplements ?? {});
    setSelectedUpgradeKey(initialSelection?.selectedUpgradeKey ?? null);
    setSelectedSecondFlavorKey(
      initialSelection?.selectedSecondFlavorKey ?? null,
    );
    setObservation(initialDraftFields?.note ?? initialSelection?.observation ?? "");
  }, [initialDraftFields, initialSelection, product]);

  const isOpen = product !== null;
  const remoteConfiguration = useQuery(
    api.catalog.customizations.getProductConfiguration,
    product && !hasLocalConfiguration(product)
      ? { productId: product._id, operational: catalogScope }
      : "skip",
  ) as ProductCustomization | null | undefined;
  const configuration =
    product?.fallbackConfiguration ?? remoteConfiguration ?? undefined;
  const complementGroups = configuration?.complementGroups ?? [];
  const productOptions = product?.options ?? [];
  const legacySizes = product?.legacySizes ?? product?.sizes;
  const pricedOptions = productOptions.filter((option) =>
    isConfirmedPrice(option.price, option.priceStatus),
  );
  const currentStructuredOption =
    productOptions.find((option) => keyOf(option) === selectedOptionKey) ??
    pricedOptions[0];
  const currentLegacySize =
    product?.hasSizes && legacySizes ? legacySizes[sizeIdx] : undefined;
  const pizzaConfiguration = configuration?.pizzaConfiguration ?? null;
  const currentPizzaSize = getCurrentPizzaSize(
    currentStructuredOption,
    currentLegacySize,
    sizeIdx,
  );
  const selectedSecondFlavor = (configuration?.pizzaFlavors ?? []).find(
    (flavor) => keyOf(flavor) === selectedSecondFlavorKey,
  );
  const productBasePrice =
    initialSelection?.originalPrice ??
    (product ? productDisplayBasePrice(product) : undefined);
  const primaryPizzaPrice =
    optionPrice(currentStructuredOption) ??
    (productBasePrice !== undefined
      ? productBasePrice + (currentLegacySize?.extraPrice ?? 0)
      : undefined);
  const selectedSecondFlavorPrice = pizzaFlavorPriceForSize(
    selectedSecondFlavor,
    currentPizzaSize,
  );
  const basePrice = product
    ? pizzaConfiguration?.pricingPolicy === "media_arredondada_050" &&
      selectedSecondFlavor &&
      primaryPizzaPrice !== undefined &&
      selectedSecondFlavorPrice !== undefined
      ? roundPriceToHalf((primaryPizzaPrice + selectedSecondFlavorPrice) / 2)
      : primaryPizzaPrice
    : undefined;
  const hasTwoFlavorAverage =
    pizzaConfiguration?.pricingPolicy === "media_arredondada_050" &&
    Boolean(selectedSecondFlavor);

  const complementTotal = complementGroups.reduce(
    (total, group) =>
      total +
      group.items.reduce((groupTotal, item) => {
        const quantity = selectedComplements[keyOf(item)] ?? 0;
        return (
          groupTotal + getComplementPriceAdjustment(item, group) * quantity
        );
      }, 0),
    0,
  );
  const selectedUpgrade = (configuration?.upgrades ?? []).find(
    (upgrade) => keyOf(upgrade) === selectedUpgradeKey,
  );
  const upgradePrice =
    selectedUpgrade &&
    isConfirmedPrice(selectedUpgrade.price, selectedUpgrade.priceStatus)
      ? (selectedUpgrade.price ?? 0)
      : 0;
  const maxPizzaFlavors =
    currentPizzaSize && pizzaConfiguration
      ? pizzaConfiguration.maxFlavorsBySize[currentPizzaSize]
      : 1;
  const secondFlavorSelected = Boolean(selectedSecondFlavorKey);
  const pizzaMultiFlavorBlocked =
    Boolean(pizzaConfiguration) &&
    secondFlavorSelected &&
    pizzaConfiguration?.pricingPolicy === "pendente_validacao";
  const catalogUnitPrice =
    basePrice !== undefined && !pizzaMultiFlavorBlocked
      ? basePrice + complementTotal + upgradePrice
      : undefined;
  const selectionMap = (values: Record<string, number>) =>
    JSON.stringify(
      Object.entries(values)
        .filter(([, value]) => value > 0)
        .sort(([a], [b]) => a.localeCompare(b)),
    );
  const unchangedCommercialSelection =
    Boolean(initialSelection) &&
    sizeIdx === initialSelection?.sizeIdx &&
    selectedOptionKey === initialSelection?.selectedOptionKey &&
    selectedUpgradeKey === initialSelection?.selectedUpgradeKey &&
    selectedSecondFlavorKey === initialSelection?.selectedSecondFlavorKey &&
    selectionMap(selectedComplements) ===
      selectionMap(initialSelection?.selectedComplements ?? {});
  const persistedPrice =
    unchangedCommercialSelection &&
    persistedUnitCents !== undefined &&
    Number.isSafeInteger(persistedUnitCents) &&
    persistedUnitCents >= 0
      ? persistedUnitCents / 100
      : undefined;
  const unitPrice = persistedPrice ?? catalogUnitPrice;
  const total =
    unitPrice !== undefined && isValidSaleQuantity(qty, product?.saleUnit)
      ? saleTotalCents(Math.round(unitPrice * 100), qty, product?.saleUnit) /
        100
      : undefined;
  const productImage = product
    ? approvedProductOptionImage(product, currentStructuredOption)
    : undefined;
  const hasVariableSheetPrice = Boolean(
    product &&
    !pizzaConfiguration &&
    (product.priceFrom !== undefined ||
      product.hasOptions ||
      productOptions.length > 0 ||
      (product.hasSizes && legacySizes && legacySizes.length > 0)),
  );
  const showStartingPrice =
    !isEditing &&
    hasVariableSheetPrice &&
    selectedOptionKey === null &&
    sizeIdx === 0;
  const basePriceText =
    (persistedPrice ?? basePrice) !== undefined
      ? formatSheetPrice((persistedPrice ?? basePrice)!)
      : "Preço indisponível";
  const basePriceUnit =
    product && basePrice !== undefined && !hasVariableSheetPrice
      ? getSheetPriceUnit(product)
      : "";
  const selectedSizePriceText =
    pizzaConfiguration && primaryPizzaPrice !== undefined
      ? formatSheetPrice(primaryPizzaPrice)
      : undefined;
  const primaryPizzaPriceText =
    primaryPizzaPrice !== undefined
      ? formatSheetPrice(primaryPizzaPrice)
      : null;
  const secondFlavorPriceText =
    selectedSecondFlavorPrice !== undefined
      ? formatSheetPrice(selectedSecondFlavorPrice)
      : null;
  const validationMessage = getValidationMessage({
    groups: complementGroups,
    selectedComplements,
    pizzaConfiguration,
    currentPizzaSize,
    secondFlavorSelected,
  });
  const canAdd = total !== undefined && !validationMessage && weightValid;
  const cartPrimaryValue =
    currentStructuredOption?.label ?? currentLegacySize?.label;
  const cartPrimaryLabel = currentStructuredOption
    ? currentStructuredOption.optionType === "tamanho" ||
      currentStructuredOption.optionType === "pizza_tamanho"
      ? "Tamanho"
      : "Opção"
    : currentLegacySize
      ? "Tamanho"
      : undefined;
  const cartReviewSections = [
    ...(selectedSecondFlavor
      ? [
          {
            label: "Sabores",
            additions: [product?.name, selectedSecondFlavor.name].filter(
              (value): value is string => Boolean(value),
            ),
            removals: [],
          },
        ]
      : []),
    ...complementGroups.flatMap((group) => {
      const selectedItems = group.items.flatMap((item) => {
        const quantity = selectedComplements[keyOf(item)] ?? 0;
        if (quantity <= 0) return [];
        const label = isRemovalGroup(group)
          ? formatRemovalLabel(item.name)
          : item.name;
        return [
          quantity > 1 ? `${formatItemQuantity(quantity)} ${label}` : label,
        ];
      });
      return selectedItems.length > 0
        ? [
            {
              label: isRemovalGroup(group) ? "Retiradas" : group.name,
              additions: isRemovalGroup(group) ? [] : selectedItems,
              removals: isRemovalGroup(group) ? selectedItems : [],
            },
          ]
        : [];
    }),
    ...(selectedUpgrade
      ? [
          {
            label: "Upgrade",
            additions: [selectedUpgrade.name],
            removals: [],
          },
        ]
      : []),
  ];
  const cartReview: Product["cartReview"] =
    cartPrimaryValue || cartReviewSections.length > 0
      ? {
          summary: cartPrimaryValue,
          sizeLabel: cartPrimaryLabel,
          size: cartPrimaryValue,
          sections: cartReviewSections,
        }
      : undefined;

  const handleOpen = () => {
    setQty(1);
    setSizeIdx(0);
    setSelectedOptionKey(null);
    setSelectedComplements({});
    setSelectedUpgradeKey(null);
    setSelectedSecondFlavorKey(null);
    setObservation("");
  };

  const toggleComplement = (item: ComplementItem, group: ComplementGroup) => {
    const itemKey = keyOf(item);
    if (!item.sellable || !isConfirmedPrice(item.price, item.priceStatus))
      return;
    setSelectedComplements((current) => {
      const currentQty = current[itemKey] ?? 0;
      if (currentQty > 0) {
        const next = { ...current };
        delete next[itemKey];
        return next;
      }
      const groupSelected = group.items.reduce(
        (total, candidate) => total + (current[keyOf(candidate)] ?? 0),
        0,
      );
      if (
        group.maxSelections !== undefined &&
        groupSelected >= group.maxSelections
      )
        return current;
      return { ...current, [itemKey]: 1 };
    });
  };

  return (
    <AnimatePresence onExitComplete={handleOpen}>
      {isOpen && product && (
        <>
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/65"
            onClick={onClose}
          />

          <motion.div
            key="sheet"
            data-catalog-help-surface="product"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            style={{
              top: "var(--operational-editor-top,0px)",
              height: "var(--operational-editor-height,100dvh)",
              bottom: "auto",
            }}
            className="fixed inset-0 z-50 mx-auto flex h-dvh max-w-md flex-col overflow-hidden bg-[#f6f1e9] text-[#171b12] shadow-lg dark:bg-[#16140f] dark:text-[#f7eadf]"
          >
            {isEditing && (
              <CatalogPanelHeader
                title={getProductEditTitle(
                  product,
                  Boolean(pizzaConfiguration),
                )}
                onBack={onClose}
                backLabel={editBackLabel}
                actions={editHeaderActions ?? helpControl}
              />
            )}
            <div
              className="relative h-[42dvh] min-h-[184px] max-h-[255px] shrink-0 bg-muted"
              style={{
                height: "var(--operational-editor-hero-height,42dvh)",
                minHeight: "var(--operational-editor-hero-height,184px)",
                maxHeight: "var(--operational-editor-hero-height,255px)",
              }}
            >
              {productImage ? (
                <img
                  src={productImage}
                  alt={product.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[length:var(--catalog-text-sm)] font-semibold text-muted-foreground">
                  Produto
                </div>
              )}
              {!isEditing && (
                <CatalogHeroCloseButton
                  onClose={onClose}
                  ariaLabel="Fechar ficha do produto"
                  helpControl={helpControl}
                />
              )}
            </div>

            <div className="relative -mt-5 flex min-h-0 flex-1 flex-col rounded-t-[18px] bg-[#fffdfa] shadow-[0_-8px_22px_rgba(27,24,18,0.10)] dark:bg-[#171711]">
              <div
                className="min-h-0 flex-1 space-y-3 overflow-y-auto overflow-x-hidden px-3.5 pb-3 pt-3"
                data-rvl-scroll
              >
                <div>
                  <h2 className={catalogSheetTitleClassName}>{product.name}</h2>
                  {product.description && (
                    <p
                      className={`mt-1 ${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName}`}
                    >
                      {product.description}
                    </p>
                  )}
                </div>

                {isEditing && editActions}

                <div className="border-b border-[#ebe3d9] pb-2 dark:border-white/10">
                  {(hasTwoFlavorAverage ||
                    pizzaConfiguration ||
                    showStartingPrice) && (
                    <p className="text-[length:var(--catalog-text-xs)] font-bold uppercase tracking-wide text-muted-foreground">
                      {hasTwoFlavorAverage
                        ? "Total"
                        : pizzaConfiguration
                          ? "Preço do tamanho"
                          : "A partir de"}
                    </p>
                  )}
                  <p className="mt-0.5 flex flex-wrap items-baseline gap-x-1 text-[length:var(--catalog-product-price)] font-extrabold leading-tight text-foreground">
                    <span className="whitespace-nowrap">{basePriceText}</span>
                    {basePriceUnit && (
                      <span className="whitespace-nowrap text-[length:var(--catalog-text-xs)] font-bold text-muted-foreground">
                        {basePriceUnit}
                      </span>
                    )}
                  </p>
                </div>

                {productOptions.length > 0 && (
                  <ChoiceGroup
                    title={pizzaConfiguration ? "Tamanho" : "Opções"}
                  >
                    {productOptions.map((option) => {
                      const optionKey = keyOf(option);
                      const active =
                        keyOf(currentStructuredOption ?? {}) === optionKey;
                      const disabled = !isConfirmedPrice(
                        option.price,
                        option.priceStatus,
                      );
                      return (
                        <button
                          key={optionKey}
                          type="button"
                          onClick={() => {
                            setSelectedOptionKey(optionKey);
                            if (option.metadata?.size === "P")
                              setSelectedSecondFlavorKey(null);
                          }}
                          disabled={disabled}
                          className={`flex items-center gap-2 rounded-xl border px-3 transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${catalogChoiceRowClassName} ${
                            active
                              ? "border-[#f04a2a] bg-[#fff4ee] dark:border-[#e98a6d] dark:bg-[var(--surface-expanded)]"
                              : "border-[#d9d1c4] bg-white dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)]"
                          }`}
                        >
                          <CatalogChoiceMarker
                            active={active}
                            disabled={disabled}
                          />
                          <CatalogChoiceLabel>
                            {option.label}
                          </CatalogChoiceLabel>
                          {option.price !== undefined && (
                            <CatalogChoicePrice className="ml-1">
                              {formatSheetPrice(option.price)}
                            </CatalogChoicePrice>
                          )}
                        </button>
                      );
                    })}
                  </ChoiceGroup>
                )}

                {productOptions.length === 0 &&
                  product.hasSizes &&
                  legacySizes &&
                  legacySizes.length > 0 && (
                    <ChoiceGroup title="Tamanho">
                      {legacySizes.map((size, index) => (
                        <button
                          key={size.label}
                          type="button"
                          onClick={() => {
                            setSizeIdx(index);
                            if (index === 0) setSelectedSecondFlavorKey(null);
                          }}
                          className={`flex items-center gap-2 rounded-xl border px-3 transition-colors ${catalogChoiceRowClassName} ${
                            sizeIdx === index
                              ? "border-[#f04a2a] bg-[#fff4ee] dark:border-[#e98a6d] dark:bg-[var(--surface-expanded)]"
                              : "border-[#d9d1c4] bg-white dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)]"
                          }`}
                        >
                          <CatalogChoiceMarker active={sizeIdx === index} />
                          <CatalogChoiceLabel>{size.label}</CatalogChoiceLabel>
                          {size.extraPrice > 0 && (
                            <CatalogChoicePrice className="ml-1">
                              {pizzaConfiguration &&
                              typeof product.price === "number"
                                ? formatSheetPrice(
                                    product.price + size.extraPrice,
                                  )
                                : formatSheetDeltaPrice(size.extraPrice)}
                            </CatalogChoicePrice>
                          )}
                        </button>
                      ))}
                    </ChoiceGroup>
                  )}

                {pizzaConfiguration && (
                  <ChoiceGroup
                    title="Sabores"
                    hint={
                      currentPizzaSize === "P"
                        ? "P permite 1 sabor."
                        : "M e G permitem até 2 sabores."
                    }
                  >
                    <div className="flex min-h-11 w-full items-center rounded-xl border border-[#d9d1c4] bg-white px-3 dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)]">
                      <CatalogChoiceLabel>{product.name}</CatalogChoiceLabel>
                    </div>
                    {maxPizzaFlavors > 1 && (
                      <select
                        value={selectedSecondFlavorKey ?? ""}
                        onChange={(event) =>
                          setSelectedSecondFlavorKey(event.target.value || null)
                        }
                        className="min-h-11 min-w-0 rounded-xl border border-[#d9d1c4] bg-white px-3 text-[length:var(--catalog-choice-label)] font-semibold text-[#191815] outline-none focus:ring-2 focus:ring-primary/25 dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)] dark:text-[#f7f2ec]"
                        aria-label="Segundo sabor"
                      >
                        <option value="">Sem segundo sabor</option>
                        {(configuration?.pizzaFlavors ?? [])
                          .filter(
                            (flavor) =>
                              flavor.documentKey !== product.documentKey,
                          )
                          .map((flavor) => (
                            <option key={keyOf(flavor)} value={keyOf(flavor)}>
                              {flavor.name}
                            </option>
                          ))}
                      </select>
                    )}
                    {pizzaMultiFlavorBlocked && (
                      <p className="w-full text-[length:var(--catalog-text-body)] font-semibold leading-[var(--catalog-choice-leading)] text-[#b45309]">
                        Dois sabores já estão modelados, mas aguardam validação
                        da regra de preço.
                      </p>
                    )}
                  </ChoiceGroup>
                )}

                {pizzaConfiguration && (
                  <div className="rounded-2xl border border-[#efe2d8] bg-[#fff7f1] px-3 py-2.5 text-[#4d4036] shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] dark:border-border/40 dark:bg-secondary/70 dark:text-foreground">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[length:var(--catalog-text-sm)] font-bold uppercase tracking-wide text-muted-foreground">
                          Preço do tamanho selecionado
                        </p>
                        <p className="mt-0.5 text-[length:var(--catalog-reading-text)] font-extrabold">
                          {selectedSizePriceText ?? "Indisponível"}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-[length:var(--catalog-text-sm)] font-bold uppercase tracking-wide text-muted-foreground">
                          Total do item
                        </p>
                        <p
                          className={`mt-0.5 text-[#f04a2a] ${catalogActionMoneyClassName}`}
                        >
                          {total !== undefined
                            ? formatSheetPrice(total)
                            : "Indisponível"}
                        </p>
                      </div>
                    </div>
                    {selectedSecondFlavor ? (
                      <>
                        <p className="mt-2 text-[length:var(--catalog-reading-text)] font-semibold leading-[var(--catalog-reading-leading)] text-muted-foreground">
                          2 sabores: média dos sabores arredondada para R$ 0,50.
                        </p>
                        {primaryPizzaPriceText && (
                          <p className="mt-1 text-[length:var(--catalog-reading-text)] leading-[var(--catalog-reading-leading)] text-muted-foreground">
                            {product.name} {primaryPizzaPriceText}
                            {secondFlavorPriceText
                              ? ` + ${selectedSecondFlavor.name} ${secondFlavorPriceText}`
                              : ""}
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="mt-2 text-[length:var(--catalog-reading-text)] font-semibold leading-[var(--catalog-reading-leading)] text-muted-foreground">
                        Preço do sabor no tamanho selecionado.
                      </p>
                    )}
                  </div>
                )}

                {complementGroups.map((group) => (
                  <ChoiceGroup
                    key={keyOf(group)}
                    title={group.name}
                    hint={group.required ? "Obrigatório" : "Opcional"}
                  >
                    {group.items.map((item) => {
                      const itemKey = keyOf(item);
                      const active = (selectedComplements[itemKey] ?? 0) > 0;
                      const priceAdjustment = getComplementPriceAdjustment(
                        item,
                        group,
                      );
                      const disabled =
                        !item.sellable ||
                        !isConfirmedPrice(item.price, item.priceStatus);
                      return (
                        <button
                          key={itemKey}
                          type="button"
                          onClick={() => toggleComplement(item, group)}
                          disabled={disabled}
                          className={`flex w-full items-center gap-2 rounded-xl border px-3 transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${catalogChoiceRowClassName} ${
                            active
                              ? "border-[#f04a2a] bg-[#fff4ee] dark:border-[#e98a6d] dark:bg-[var(--surface-expanded)]"
                              : "border-[#d9d1c4] bg-white dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)]"
                          }`}
                        >
                          <CatalogChoiceMarker
                            active={active}
                            disabled={disabled}
                          />
                          <CatalogChoiceLabel className="flex-1">
                            {isRemovalGroup(group)
                              ? formatRemovalLabel(item.name)
                              : item.name}
                          </CatalogChoiceLabel>
                          {(!isRemovalGroup(group) ||
                            priceAdjustment !== 0) && (
                            <CatalogChoicePrice>
                              {item.price !== undefined
                                ? formatSheetDeltaPrice(priceAdjustment)
                                : "pendente"}
                            </CatalogChoicePrice>
                          )}
                        </button>
                      );
                    })}
                  </ChoiceGroup>
                ))}

                {(configuration?.upgrades ?? []).length > 0 && (
                  <ChoiceGroup
                    title="Upgrade"
                    hint="Oferta comercial separada."
                  >
                    {(configuration?.upgrades ?? []).map((upgrade) => {
                      const upgradeKey = keyOf(upgrade);
                      const active = selectedUpgradeKey === upgradeKey;
                      const disabled =
                        !upgrade.sellable ||
                        !isConfirmedPrice(upgrade.price, upgrade.priceStatus);
                      return (
                        <button
                          key={upgradeKey}
                          type="button"
                          onClick={() =>
                            setSelectedUpgradeKey((current) =>
                              current === upgradeKey ? null : upgradeKey,
                            )
                          }
                          disabled={disabled}
                          className={`flex w-full items-center gap-2 rounded-xl border px-3 transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${catalogChoiceRowClassName} ${
                            active
                              ? "border-[#f04a2a] bg-[#fff4ee] dark:border-[#e98a6d] dark:bg-[var(--surface-expanded)]"
                              : "border-[#d9d1c4] bg-white dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)]"
                          }`}
                        >
                          <CatalogChoiceMarker
                            active={active}
                            disabled={disabled}
                          />
                          <CatalogChoiceLabel className="flex-1">
                            {upgrade.name}
                          </CatalogChoiceLabel>
                          <CatalogChoicePrice>
                            {upgrade.price !== undefined
                              ? formatSheetDeltaPrice(upgrade.price)
                              : "pendente"}
                          </CatalogChoicePrice>
                        </button>
                      );
                    })}
                  </ChoiceGroup>
                )}

                <div className="space-y-2">
                  <p className={catalogSectionTitleClassName}>OBSERVAÇÃO</p>
                  <textarea
                    className="min-h-10 w-full resize-none rounded-xl border border-[#d9d5cc] bg-white px-3 py-2 text-[length:var(--catalog-reading-text)] leading-[var(--catalog-reading-leading)] text-foreground shadow-[inset_0_1px_2px_rgba(17,24,39,0.045)] outline-none placeholder:text-muted-foreground/80 focus:border-primary/60 focus:ring-2 focus:ring-primary/25 dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)]"
                    placeholder="Algum detalhe para este item?"
                    rows={2}
                    value={observation}
                    onChange={(event) => {
                      const note = event.target.value;
                      setObservation(note);
                      onDraftFieldsChange?.({ quantity: qty, note });
                    }}
                  />
                </div>
              </div>

              <div
                data-catalog-bottom-dock="product"
                className={catalogItemDockClassName}
              >
                <CatalogActionBar
                  helpControl={footerHelpControl}
                  quantity={
                    <CatalogItemQuantity
                      name={product.name}
                      quantity={qty}
                      saleUnit={product.saleUnit}
                      onChange={(quantity) => {
                        setQty(quantity);
                        onDraftFieldsChange?.({ quantity, note: observation });
                      }}
                      onValidityChange={setWeightValid}
                    />
                  }
                >
                  <div
                    data-catalog-dock-action-group
                    className="flex min-w-min flex-1"
                  >
                    <Button
                      className={catalogPrimaryActionClassName}
                      disabled={!canAdd}
                      aria-label={
                        canAdd && total !== undefined
                          ? `${isEditing ? editActionLabel : "Incluir"} · ${formatSheetPrice(total)}`
                          : undefined
                      }
                      onClick={() => {
                        if (unitPrice === undefined) return;
                        const configuredProduct: Product = {
                          ...product,
                          price: catalogUnitPrice ?? unitPrice,
                          imageUrl: productImage,
                          cartObservation: observation.trim() || undefined,
                          cartReview,
                          cartProductSelection: {
                            quantity: qty,
                            sizeIdx,
                            selectedOptionKey:
                              keyOf(currentStructuredOption ?? {}) || null,
                            selectedComplements,
                            selectedUpgradeKey,
                            selectedSecondFlavorKey,
                            observation,
                            originalPrice: productBasePrice,
                          },
                          cartKey: [
                            product._id,
                            keyOf(currentStructuredOption ?? {}),
                            currentLegacySize?.label,
                            selectedSecondFlavorKey,
                            Object.entries(selectedComplements)
                              .filter(([, value]) => value > 0)
                              .map(([key]) => key)
                              .sort()
                              .join(","),
                            selectedUpgradeKey,
                            observation.trim(),
                          ]
                            .filter(Boolean)
                            .join("|"),
                        };
                        if (isEditing) {
                          onSave?.(configuredProduct, qty);
                        } else {
                          onAdd?.(configuredProduct, qty);
                        }
                        if (!isEditing || closeAfterSave) onClose();
                      }}
                    >
                      <span className={catalogPricedActionContentClassName}>
                        {validationMessage ??
                          (total === undefined ? (
                            "Indisponível"
                          ) : isEditing ? (
                            <>
                              <CatalogActionLabel label={editActionLabel} />
                              <span className={catalogActionMoneyClassName}>
                                {formatSheetPrice(total)}
                              </span>
                            </>
                          ) : (
                            <>
                              <CatalogActionLabel label="Incluir ·" />
                              <span className={catalogActionMoneyClassName}>
                                {formatSheetPrice(total)}
                              </span>
                            </>
                          ))}
                      </span>
                    </Button>
                  </div>
                </CatalogActionBar>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function ChoiceGroup({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="mb-2 flex items-end justify-between gap-2">
        <p className={catalogSectionTitleClassName}>{title}</p>
        {hint && (
          <p className={`${catalogSectionHintClassName} text-right`}>{hint}</p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function getCurrentPizzaSize(
  option: ProductOption | undefined,
  legacySize: { label: string } | undefined,
  legacyIndex: number,
) {
  if (option?.metadata?.size) return option.metadata.size;
  if (!legacySize) return undefined;
  if (legacyIndex === 0) return "P";
  if (legacyIndex === 1) return "M";
  return "G";
}

function getValidationMessage({
  groups,
  selectedComplements,
  pizzaConfiguration,
  currentPizzaSize,
  secondFlavorSelected,
}: {
  groups: ComplementGroup[];
  selectedComplements: Record<string, number>;
  pizzaConfiguration: PizzaConfiguration | null;
  currentPizzaSize?: PizzaSize;
  secondFlavorSelected: boolean;
}) {
  for (const group of groups) {
    const count = group.items.reduce(
      (total, item) => total + (selectedComplements[keyOf(item)] ?? 0),
      0,
    );
    if (group.required && count < group.minSelections)
      return `Escolha ${group.minSelections} em ${group.name}`;
    if (count < group.minSelections)
      return `Mínimo ${group.minSelections} em ${group.name}`;
    if (group.maxSelections !== undefined && count > group.maxSelections)
      return `Máximo ${group.maxSelections} em ${group.name}`;
  }
  if (pizzaConfiguration && currentPizzaSize === "P" && secondFlavorSelected)
    return "P permite 1 sabor";
  if (
    pizzaConfiguration &&
    secondFlavorSelected &&
    pizzaConfiguration.pricingPolicy === "pendente_validacao"
  ) {
    return "Preço de 2 sabores pendente";
  }
  return null;
}
