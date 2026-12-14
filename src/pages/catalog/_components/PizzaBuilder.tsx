import {
  formatItemQuantity,
  formatItemCount,
} from "@/pages/catalog/_components/catalogQuantityPresentation";
import { CatalogItemQuantity } from "./CatalogItemActions";
import { OrderItemSectionText } from "./OrderItemDetailText";
import { rankNameOrLiteralMatch } from "@/convex/textSearch";
import { NameSearchResults } from "./NameSearchResults";
import { halfGuidancePulseCss, halfPulseRgb } from "./halfGuidance";
import { afterPizzaScrollSettles, revealPizzaTarget } from "./pizzaViewport";
import {
  pizzaDisplayName,
  type PizzaNameContext,
} from "./catalogPizzaProducts";
import {
  CatalogActionBar,
  CatalogActionLabel,
  catalogItemDockClassName,
  catalogPrimaryActionClassName,
  catalogPricedActionContentClassName,
} from "./CatalogActionBar";
import { AnimatePresence, motion } from "motion/react";
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  Maximize2Icon,
  Minimize2Icon,
  SearchIcon,
  XIcon,
} from "lucide-react";
import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
  type CSSProperties,
  type UIEvent,
} from "react";
import { useQuery } from "convex/react";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { api } from "@/convex/_generated/api.js";
import pizzaDoisSaboresImage from "@/assets/catalog/pizza-dois-sabores-realista.png";
import type {
  PizzaCartSelection,
  ProductCustomization,
  Product,
} from "./ProductSheet.tsx";
import { CatalogHeroCloseButton } from "./CatalogHeroCloseButton.tsx";
import { pizzaAddonsPreviewComplementGroups } from "./pizzaBuilderPreviewFixtures.ts";
import { HeaderSurfaceBackButton } from "./HeaderSurfaceBackButton.tsx";
import { CatalogPanelHeader } from "./CatalogPanelHeader";
import {
  CatalogChoiceLabel,
  CatalogChoiceMarker,
  CatalogChoicePrice,
  CatalogChoiceQuantity,
  CatalogChoiceSupport,
  catalogChoiceRowClassName,
  catalogProductDescriptionToneClassName,
  catalogReadingTextClassName,
  catalogSectionHintClassName,
  catalogSectionTitleClassName,
  catalogSheetTitleClassName,
  catalogActionMoneyClassName,
} from "./CatalogChoicePrimitives.tsx";
import {
  buildPizzaSummary,
  canExitPizzaBuilderWithoutConfirmation,
  calculatePizzaFlavorUnitPrice,
  defaultPizzaConfiguration,
  arePizzaFlavorsCompatible,
  filterPizzaFlavorsByKind,
  getAllowedPizzaSizes,
  getPizzaAddonGroupsForScope,
  getPizzaAddonSelectedItems,
  getPizzaAddonSelectionTotal,
  getPizzaBorderPrice,
  getPizzaFlavorKind,
  getPizzaCompletionState,
  getPizzaCurrentSummaryStatus,
  getPizzaFlavorPrice,
  getPizzaKey,
  getPizzaPrimaryActionLabel,
  pizzaSizeLabels,
  shouldShowPizzaQuantity,
  type PizzaBorderChoice,
  type PizzaAddonGroupForScope,
  type PizzaBuilderUiStep,
  type PizzaFlavorChoice,
  type PizzaFlavorKind,
  type PizzaMode,
  type PizzaSize,
} from "./pizzaBuilderUtils.ts";

type Props = {
  open: boolean;
  nameContext?: PizzaNameContext;
  mode: PizzaMode;
  initialFlavor: PizzaFlavorChoice | null;
  flavors: PizzaFlavorChoice[];
  fallbackConfiguration?: ProductCustomization | null;
  heroImageUrl?: string;
  initialSelection?: PizzaCartSelection | null;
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
  floatingHelpControl?: ReactNode;
  onClose: () => void;
  onBackToList: () => void;
  onAdd: (product: Product) => void;
  onSave?: (product: Product, quantity: number) => void;
};

type PizzaSingleEditSection =
  "size" | "border" | "addons" | "removals" | "observation";

type PizzaComplementGroup = NonNullable<
  ProductCustomization["complementGroups"]
>[number];
type PizzaComplementItem = PizzaComplementGroup["items"][number];
type ScopedPizzaComplementItem = PizzaComplementItem & {
  metadata?: Record<string, string>;
};
type ScopedPizzaComplementGroup = PizzaComplementGroup &
  PizzaAddonGroupForScope<ScopedPizzaComplementItem> & {
    rules?: Record<string, string>;
    items: ScopedPizzaComplementItem[];
  };

const getCustomizationKey = (item: {
  _id?: string;
  documentKey?: string;
  name?: string;
}) => item.documentKey ?? item.name ?? item._id ?? "";

const SELECTION_FEEDBACK_DURATION_MS = 260;
const NEXT_HALF_GUIDANCE_DURATION_MS = 1500;
const PRICE_FEEDBACK_DURATION_MS = 900;
const OBSERVATION_GUIDANCE_DURATION_MS = 1800;
const selectionFeedbackClass =
  "motion-safe:animate-[pizzaSelectionFeedback_260ms_ease-out_1]";
const nextHalfGuidanceClass =
  "motion-safe:animate-[pizzaHalfGuidancePulse_750ms_ease-out_1]";
const nextHalfTitleGuidanceClass =
  "motion-safe:animate-[pizzaHalfTitleGuidance_1300ms_ease-in-out_1_both]";
const pizzaSectionTitleClass = catalogSectionTitleClassName;
const formatPizzaPrice = (value: number) => value.toFixed(2).replace(".", ",");
const getPizzaAddonMaxQuantity = (item: { maxQuantity?: number }) => {
  const maxQuantity = Math.floor(Number(item.maxQuantity ?? 1));
  return Number.isFinite(maxQuantity) && maxQuantity > 1 ? maxQuantity : 1;
};
const setPizzaAddonQuantity = (
  current: Record<string, number>,
  item: {
    _id?: string;
    documentKey?: string;
    name?: string;
    maxQuantity?: number;
  },
  quantity: number,
) => {
  const itemKey = getCustomizationKey(item);
  if (!itemKey) return current;
  const maxQuantity = getPizzaAddonMaxQuantity(item);
  const safeQuantity = Math.max(0, Math.min(maxQuantity, Math.floor(quantity)));
  const next = { ...current };
  if (safeQuantity <= 0) {
    delete next[itemKey];
    return next;
  }
  next[itemKey] = safeQuantity;
  return next;
};
const duplicatePizzaAddonGroupsForHalf = (
  groups: ScopedPizzaComplementGroup[],
  scope: "flavor1" | "flavor2",
): ScopedPizzaComplementGroup[] =>
  groups.map((group) => {
    const groupKey = group.documentKey ?? group.name;
    return {
      ...group,
      documentKey: `${scope}:${groupKey}`,
      rules: { ...(group.rules ?? {}), pizzaAddonScope: scope },
      items: group.items.map((item) => {
        const itemKey = item.documentKey ?? item.name ?? item._id;
        return {
          ...item,
          documentKey: `${scope}:${itemKey}`,
          metadata: { ...(item.metadata ?? {}), pizzaAddonScope: scope },
        };
      }),
    };
  });

const modeHeaderLabel = {
  single: "UM SABOR",
  double: "DOIS SABORES",
} satisfies Record<PizzaMode, string>;

type PizzaActiveStep = PizzaBuilderUiStep;
type SingleProgressScrollTarget = "border" | "observation";

const pizzaFlavorKindLabels = {
  savory: "Salgada",
  sweet: "Doce",
} satisfies Record<PizzaFlavorKind, string>;

function hasLocalConfiguration(product: PizzaFlavorChoice | null) {
  return Boolean(product?.fallbackConfiguration);
}

function normalizePizzaTerm(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function cleanPizzaFlavorName(name: string) {
  return name.replace(/^pizza\s+/i, "").trim();
}

function formatCompactSize(size: PizzaSize | null) {
  if (!size) return "Escolher";
  return `${size} \u00b7 ${pizzaSizeLabels[size].slices.toLowerCase()}`;
}

function formatReadableSize(size: PizzaSize) {
  return size === "P" ? "Pequena" : size === "M" ? "Média" : "Grande";
}

function titleCaseIngredient(value: string) {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .replace(/^./, (letter) => letter.toUpperCase());
}

function getRemovableIngredients(flavor: PizzaFlavorChoice | undefined) {
  const descriptionParts = (flavor?.description ?? "")
    .replace(/\.$/, "")
    .split(/,|\se\s/gi)
    .map(titleCaseIngredient)
    .filter((item) => item.length > 2);
  if (descriptionParts.length > 0) return Array.from(new Set(descriptionParts));

  return cleanPizzaFlavorName(flavor?.name ?? "")
    .split(/\s+com\s+|\se\s+|\/|-/gi)
    .map(titleCaseIngredient)
    .filter((item) => item.length > 2 && !/^quatro$/i.test(item));
}

function buildRemovedSummaryLines(
  removed: Record<"flavor1" | "flavor2", string[]>,
) {
  return [
    removed.flavor1.length > 0
      ? `Metade 1: sem ${removed.flavor1.join(", ")}`
      : null,
    removed.flavor2.length > 0
      ? `Metade 2: sem ${removed.flavor2.join(", ")}`
      : null,
  ].filter((line): line is string => Boolean(line));
}

function mergePizzaFlavors({
  products,
  configuration,
  initialFlavor,
}: {
  products: PizzaFlavorChoice[];
  configuration?: ProductCustomization | null;
  initialFlavor: PizzaFlavorChoice | null;
}) {
  const map = new Map<string, PizzaFlavorChoice>();
  for (const product of products) {
    map.set(getPizzaKey(product), product);
  }
  if (initialFlavor) {
    map.set(getPizzaKey(initialFlavor), initialFlavor);
  }
  for (const flavor of configuration?.pizzaFlavors ?? []) {
    const key = getPizzaKey({
      _id: flavor._id,
      documentKey: flavor.documentKey,
      name: flavor.name,
    });
    const existing = map.get(key);
    const fallbackId = flavor._id ?? existing?._id ?? initialFlavor?._id;
    if (!fallbackId) continue;
    map.set(key, {
      ...existing,
      _id: fallbackId,
      documentKey: flavor.documentKey ?? existing?.documentKey,
      name: flavor.name,
      options: flavor.options ?? existing?.options,
      description: existing?.description,
      imageUrl: existing?.imageUrl,
      price: existing?.price,
      basePrice: existing?.basePrice,
      priceFrom: existing?.priceFrom,
      sizes: existing?.sizes,
      legacySizes: existing?.legacySizes,
    });
  }
  return Array.from(map.values()).filter((flavor) => flavor.name);
}

function buildBorderChoices({
  configuration,
  includeDevPricedBorder,
}: {
  configuration?: ProductCustomization | null;
  includeDevPricedBorder: boolean;
}) {
  const choices: PizzaBorderChoice[] = [];

  for (const upgrade of configuration?.upgrades ?? []) {
    if (upgrade.sellable === false || upgrade.operationalStatus !== "ativo") {
      continue;
    }
    choices.push({
      key: upgrade.documentKey ?? upgrade._id ?? upgrade.name,
      name: upgrade.name,
      price: upgrade.price,
      priceStatus: upgrade.priceStatus,
      sellable: true,
    });
  }

  if (includeDevPricedBorder && choices.length === 0) {
    choices.push({
      key: "dev-borda-catupiry",
      name: "Borda de catupiry",
      price: 8,
      priceStatus: "confirmado",
      sellable: true,
    });
  }

  return choices;
}

export default function PizzaBuilder({
  open,
  nameContext = "category",
  mode,
  initialFlavor,
  flavors,
  fallbackConfiguration,
  heroImageUrl,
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
  floatingHelpControl,
  onClose,
  onBackToList,
  onAdd,
  onSave,
}: Props) {
  const [selectedFlavorKind, setSelectedFlavorKind] =
    useState<PizzaFlavorKind | null>(null);
  const [selectedSize, setSelectedSize] = useState<PizzaSize | null>(
    mode === "double" ? null : "M",
  );
  const [flavor1Key, setFlavor1Key] = useState<string | null>(null);
  const [flavor2Key, setFlavor2Key] = useState<string | null>(null);
  const [borderKey, setBorderKey] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [observation, setObservation] = useState("");
  function changeObservation(note: string) {
    setObservation(note);
    onDraftFieldsChange?.({ quantity, note });
  }
  function changeQuantity(quantity: number) {
    setQuantity(quantity);
    onDraftFieldsChange?.({ quantity, note: observation });
  }
  const [removedIngredients, setRemovedIngredients] = useState<
    Record<"flavor1" | "flavor2", string[]>
  >({ flavor1: [], flavor2: [] });
  const [selectedComplements, setSelectedComplements] = useState<
    Record<string, number>
  >({});
  const [selectedPreviewComplements, setSelectedPreviewComplements] = useState<
    Record<string, number>
  >({});
  const [confirmedHalves, setConfirmedHalves] = useState<
    Record<"flavor1" | "flavor2", boolean>
  >({ flavor1: false, flavor2: false });
  const [, setTransitionMessage] = useState("");
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [exitConfirmationOpen, setExitConfirmationOpen] = useState(false);
  const [summaryExpanded, setSummaryExpanded] = useState(false);
  const [flavorSearch, setFlavorSearch] = useState("");
  const [observationExpanded, setObservationExpanded] = useState(false);
  const [half1EditPending, setHalf1EditPending] = useState(false);
  const [half2EditPending, setHalf2EditPending] = useState(false);
  const [openGlobalEditor, setOpenGlobalEditor] = useState<
    "type" | "size" | "border" | "addons" | "removals" | "observation" | null
  >(null);
  const [activeStep, setActiveStep] = useState<PizzaActiveStep>(
    mode === "double" ? "type" : initialFlavor ? "observation" : "flavor1",
  );
  const typeRef = useRef<HTMLDivElement | null>(null);
  const sizeRef = useRef<HTMLDivElement | null>(null);
  const firstFlavorRef = useRef<HTMLDivElement | null>(null);
  const secondFlavorRef = useRef<HTMLDivElement | null>(null);
  const borderRef = useRef<HTMLDivElement | null>(null);
  const contentScrollRef = useRef<HTMLDivElement | null>(null);
  const surfaceRef = useRef<HTMLElement | null>(null);
  const directFooterRef = useRef<HTMLElement | null>(null);
  const addonsRef = useRef<HTMLDivElement | null>(null);
  const observationRef = useRef<HTMLDivElement | null>(null);
  const observationSummaryButtonRef = useRef<HTMLButtonElement | null>(null);
  const finalizationContentRef = useRef<HTMLDivElement | null>(null);
  const pendingExitActionRef = useRef<(() => void) | null>(null);
  const typeAdvanceTimerRef = useRef<number | null>(null);
  const selectionFeedbackTimerRef = useRef<number | null>(null);
  const halfGuidanceTimerRef = useRef<number | null>(null);
  const observationGuidanceTimerRef = useRef<number | null>(null);
  const observationRevealPendingRef = useRef(false);
  const [selectionFeedbackKey, setSelectionFeedbackKey] = useState<
    string | null
  >(null);
  const [halfGuidanceKey, setHalfGuidanceKey] = useState<
    "flavor1" | "flavor2" | null
  >(null);
  const [observationGuidanceActive, setObservationGuidanceActive] =
    useState(false);
  const [singleProgressScrollRequest, setSingleProgressScrollRequest] =
    useState<{
      target: SingleProgressScrollTarget;
      sequence: number;
    } | null>(null);
  const singleProgressScrollSequenceRef = useRef(0);

  const remoteConfiguration = useQuery(
    api.catalog.customizations.getProductConfiguration,
    initialFlavor && !hasLocalConfiguration(initialFlavor)
      ? { productId: initialFlavor._id }
      : "skip",
  ) as ProductCustomization | null | undefined;
  const configuration =
    fallbackConfiguration ??
    initialFlavor?.fallbackConfiguration ??
    remoteConfiguration ??
    null;
  const pizzaConfiguration =
    configuration?.pizzaConfiguration ?? defaultPizzaConfiguration;
  const isEditing = Boolean(initialSelection && onSave);
  const allFlavors = useMemo(
    () =>
      mergePizzaFlavors({ products: flavors, configuration, initialFlavor }),
    [configuration, flavors, initialFlavor],
  );
  const compatibleFlavors = useMemo(
    () =>
      mode === "double"
        ? filterPizzaFlavorsByKind(allFlavors, selectedFlavorKind)
        : allFlavors,
    [allFlavors, mode, selectedFlavorKind],
  );
  const borderChoices = useMemo(
    () =>
      buildBorderChoices({
        configuration,
        includeDevPricedBorder:
          hasLocalConfiguration(initialFlavor) ||
          allFlavors.some(hasLocalConfiguration),
      }),
    [allFlavors, configuration, initialFlavor],
  );
  const flavor1 =
    allFlavors.find((flavor) => getPizzaKey(flavor) === flavor1Key) ??
    undefined;
  const flavor2 =
    allFlavors.find((flavor) => getPizzaKey(flavor) === flavor2Key) ??
    undefined;
  const singleFlavor =
    mode === "single" ? (flavor1 ?? initialFlavor ?? undefined) : undefined;
  const selectedBorder =
    borderChoices.find((border) => border.key === borderKey) ?? undefined;
  const borderPrice = getPizzaBorderPrice(selectedBorder);
  const pizzaAddonsPreviewEnabled =
    import.meta.env.DEV &&
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("pizzaAddonsPreview") ===
      "1";
  const realComplementGroups = (
    (configuration?.complementGroups ?? []) as ScopedPizzaComplementGroup[]
  ).filter((group) => group.rules?.interactionType !== "removal");
  const previewComplementGroups = useMemo(
    () =>
      pizzaAddonsPreviewEnabled
        ? (pizzaAddonsPreviewComplementGroups as unknown as ScopedPizzaComplementGroup[])
        : [],
    [pizzaAddonsPreviewEnabled],
  );
  const complementGroups = realComplementGroups;
  const previewHalf1ComplementGroups = useMemo(
    () => getPizzaAddonGroupsForScope(previewComplementGroups, "flavor1"),
    [previewComplementGroups],
  );
  const previewHalf2ComplementGroups = useMemo(
    () => getPizzaAddonGroupsForScope(previewComplementGroups, "flavor2"),
    [previewComplementGroups],
  );
  const previewGlobalComplementGroups = useMemo(
    () => getPizzaAddonGroupsForScope(previewComplementGroups, "global"),
    [previewComplementGroups],
  );
  const half1ComplementGroups = useMemo(
    () => getPizzaAddonGroupsForScope(complementGroups, "flavor1"),
    [complementGroups],
  );
  const half2ComplementGroups = useMemo(
    () => getPizzaAddonGroupsForScope(complementGroups, "flavor2"),
    [complementGroups],
  );
  const globalComplementGroups = useMemo(
    () => getPizzaAddonGroupsForScope(complementGroups, "global"),
    [complementGroups],
  );
  const useGlobalAddonsPerHalf =
    mode === "double" &&
    half1ComplementGroups.length === 0 &&
    half2ComplementGroups.length === 0 &&
    globalComplementGroups.length > 0;
  const half1GlobalFallbackComplementGroups = useMemo(
    () => duplicatePizzaAddonGroupsForHalf(globalComplementGroups, "flavor1"),
    [globalComplementGroups],
  );
  const half2GlobalFallbackComplementGroups = useMemo(
    () => duplicatePizzaAddonGroupsForHalf(globalComplementGroups, "flavor2"),
    [globalComplementGroups],
  );
  const scopedComplementGroups = useMemo(
    () => [
      ...half1ComplementGroups,
      ...half2ComplementGroups,
      ...globalComplementGroups,
    ],
    [globalComplementGroups, half1ComplementGroups, half2ComplementGroups],
  );
  const visualHalf1ComplementGroups =
    half1ComplementGroups.length > 0
      ? half1ComplementGroups
      : useGlobalAddonsPerHalf
        ? half1GlobalFallbackComplementGroups
        : previewHalf1ComplementGroups;
  const visualHalf2ComplementGroups =
    half2ComplementGroups.length > 0
      ? half2ComplementGroups
      : useGlobalAddonsPerHalf
        ? half2GlobalFallbackComplementGroups
        : previewHalf2ComplementGroups;
  const visualGlobalComplementGroups = useGlobalAddonsPerHalf
    ? []
    : globalComplementGroups.length > 0
      ? globalComplementGroups
      : previewGlobalComplementGroups;
  const visualSelectedComplements =
    scopedComplementGroups.length > 0
      ? selectedComplements
      : selectedPreviewComplements;
  const visualAddonsArePreview =
    pizzaAddonsPreviewEnabled && scopedComplementGroups.length === 0;
  const useVisualComplementSelections =
    visualAddonsArePreview || useGlobalAddonsPerHalf;
  const visualSelectedHalf1ComplementItems = getPizzaAddonSelectedItems(
    visualHalf1ComplementGroups,
    visualSelectedComplements,
  );
  const visualSelectedHalf2ComplementItems = getPizzaAddonSelectedItems(
    visualHalf2ComplementGroups,
    visualSelectedComplements,
  );
  const visualSelectedGlobalComplementItems = getPizzaAddonSelectedItems(
    visualGlobalComplementGroups,
    visualSelectedComplements,
  );
  const visualComplementTotal = getPizzaAddonSelectionTotal(
    [
      ...visualHalf1ComplementGroups,
      ...visualHalf2ComplementGroups,
      ...visualGlobalComplementGroups,
    ],
    visualSelectedComplements,
  );
  const complementTotal = getPizzaAddonSelectionTotal(
    scopedComplementGroups,
    selectedComplements,
  );
  const selectedComplementItems = getPizzaAddonSelectedItems(
    scopedComplementGroups,
    selectedComplements,
  );
  const selectedHalf1ComplementItems = getPizzaAddonSelectedItems(
    half1ComplementGroups,
    selectedComplements,
  );
  const selectedHalf2ComplementItems = getPizzaAddonSelectedItems(
    half2ComplementGroups,
    selectedComplements,
  );
  const selectedGlobalComplementItems = getPizzaAddonSelectedItems(
    globalComplementGroups,
    selectedComplements,
  );
  const effectiveComplementTotal = useVisualComplementSelections
    ? visualComplementTotal
    : complementTotal;
  const effectiveSelectedComplementItems = useVisualComplementSelections
    ? getPizzaAddonSelectedItems(
        [
          ...visualHalf1ComplementGroups,
          ...visualHalf2ComplementGroups,
          ...visualGlobalComplementGroups,
        ],
        visualSelectedComplements,
      )
    : selectedComplementItems;
  const effectiveHalf1ComplementItems = useVisualComplementSelections
    ? visualSelectedHalf1ComplementItems
    : selectedHalf1ComplementItems;
  const effectiveHalf2ComplementItems = useVisualComplementSelections
    ? visualSelectedHalf2ComplementItems
    : selectedHalf2ComplementItems;
  const effectiveGlobalComplementItems = useVisualComplementSelections
    ? visualSelectedGlobalComplementItems
    : selectedGlobalComplementItems;
  const flavorUnitPrice = selectedSize
    ? calculatePizzaFlavorUnitPrice({
        mode,
        size: selectedSize,
        flavor1,
        flavor2,
        configuration: pizzaConfiguration,
      })
    : undefined;
  const catalogUnitPrice =
    flavorUnitPrice !== undefined && borderPrice !== undefined
      ? flavorUnitPrice + borderPrice + effectiveComplementTotal
      : undefined;
  const selectionMap = (values: Record<string, number>) =>
    JSON.stringify(
      Object.entries(values)
        .filter(([, value]) => value > 0)
        .sort(([a], [b]) => a.localeCompare(b)),
    );
  const removedMap = (values: { flavor1: string[]; flavor2: string[] }) =>
    JSON.stringify({
      flavor1: [...values.flavor1].sort(),
      flavor2: [...values.flavor2].sort(),
    });
  const unchangedCommercialSelection =
    Boolean(initialSelection) &&
    mode === initialSelection?.mode &&
    selectedSize === initialSelection?.selectedSize &&
    flavor1Key === initialSelection?.flavor1Key &&
    flavor2Key === initialSelection?.flavor2Key &&
    (borderKey ?? "none") === (initialSelection?.borderKey ?? "none") &&
    removedMap(removedIngredients) ===
      removedMap(
        initialSelection?.removedIngredients ?? { flavor1: [], flavor2: [] },
      ) &&
    selectionMap(selectedComplements) ===
      selectionMap(initialSelection?.selectedComplements ?? {}) &&
    selectionMap(selectedPreviewComplements) ===
      selectionMap(initialSelection?.selectedPreviewComplements ?? {});
  const persistedPrice =
    unchangedCommercialSelection &&
    persistedUnitCents !== undefined &&
    Number.isSafeInteger(persistedUnitCents) &&
    persistedUnitCents >= 0
      ? persistedUnitCents / 100
      : undefined;
  const unitPrice = persistedPrice ?? catalogUnitPrice;
  const total = unitPrice !== undefined ? unitPrice * quantity : undefined;
  const reviewComplementTotal = useVisualComplementSelections
    ? visualComplementTotal
    : complementTotal;
  const reviewUnitPrice =
    persistedPrice ??
    (flavorUnitPrice !== undefined && borderPrice !== undefined
      ? flavorUnitPrice + borderPrice + reviewComplementTotal
      : undefined);
  const reviewTotal =
    reviewUnitPrice !== undefined ? reviewUnitPrice * quantity : undefined;
  const doubleSuggestedFlavorUnitPrice =
    mode === "double" && selectedSize && flavor1
      ? flavor2
        ? flavorUnitPrice
        : getPizzaFlavorPrice(flavor1, selectedSize)
      : undefined;
  const doubleSuggestedUnitPrice =
    doubleSuggestedFlavorUnitPrice !== undefined && borderPrice !== undefined
      ? doubleSuggestedFlavorUnitPrice + borderPrice + reviewComplementTotal
      : undefined;
  const doubleSuggestedTotal =
    doubleSuggestedUnitPrice !== undefined
      ? doubleSuggestedUnitPrice * quantity
      : undefined;
  const completion = getPizzaCompletionState({
    mode,
    size: selectedSize ?? undefined,
    flavor1,
    flavor2,
    border: selectedBorder,
  });
  const allowedSizes = getAllowedPizzaSizes(mode, pizzaConfiguration);
  const singleFlavorSizePrices = useMemo(() => {
    if (!singleFlavor) return {};

    return allowedSizes.reduce<Partial<Record<PizzaSize, number>>>(
      (prices, size) => {
        const price = getPizzaFlavorPrice(singleFlavor, size);
        if (price !== undefined) prices[size] = price;
        return prices;
      },
      {},
    );
  }, [allowedSizes, singleFlavor]);
  const filteredFlavors = compatibleFlavors
    .map((flavor) => ({
      flavor,
      rank: rankNameOrLiteralMatch(
        flavor.name,
        normalizePizzaTerm(flavorSearch.trim()),
        flavor.description ?? "",
      ),
    }))
    .filter((entry) => entry.rank !== null)
    .sort((a, b) => a.rank! - b.rank!)
    .map((entry) => entry.flavor);

  const flavor1RemovableIngredients = getRemovableIngredients(flavor1);
  const flavor2RemovableIngredients = getRemovableIngredients(flavor2);
  const removedSummary =
    buildRemovedSummaryLines(removedIngredients).join(" | ");
  const formatComplementSelections = (
    selections: typeof selectedComplementItems,
  ) =>
    selections
      .map(
        ({ item, quantity }) =>
          `${item.name}${quantity > 1 ? ` · ${formatItemQuantity(quantity)}` : ""}`,
      )
      .join(", ");
  const half1ComplementSummary = formatComplementSelections(
    effectiveHalf1ComplementItems,
  );
  const half2ComplementSummary = formatComplementSelections(
    effectiveHalf2ComplementItems,
  );
  const globalComplementSummary = formatComplementSelections(
    effectiveGlobalComplementItems,
  );

  const flavorSequenceConfirmed =
    mode === "single"
      ? Boolean(flavor1 && confirmedHalves.flavor1)
      : Boolean(
          selectedFlavorKind &&
          flavor1 &&
          flavor2 &&
          confirmedHalves.flavor1 &&
          confirmedHalves.flavor2,
        );
  const canRenderGlobalAddons =
    visualGlobalComplementGroups.length > 0 && flavorSequenceConfirmed;
  const canAdd = completion.complete && unitPrice !== undefined;
  const showQuantity = shouldShowPizzaQuantity({
    step: activeStep,
    complete: completion.complete,
  });
  const finalizationOpen = !isEditing && summaryExpanded && completion.complete;
  const singleOptionalChoicesUnlocked =
    mode === "single" && Boolean(selectedSize && singleFlavor);
  const showDoublePizzaSheet = mode === "double" && !finalizationOpen;
  const doubleOptionalChoicesUnlocked =
    mode === "double" && flavorSequenceConfirmed;
  const expandDoubleFlavorChoice =
    showDoublePizzaSheet &&
    Boolean(selectedFlavorKind && selectedSize) &&
    !doubleOptionalChoicesUnlocked &&
    activeStep === "flavor1";
  const focusedDirectFooterOpen =
    mode === "single"
      ? completion.complete
      : showDoublePizzaSheet && completion.complete && flavorSequenceConfirmed;
  const showHalfTabs =
    (activeStep === "flavor1" ||
      activeStep === "flavor1Adjust" ||
      activeStep === "flavor2" ||
      activeStep === "flavor2Adjust") &&
    Boolean(selectedSize) &&
    (mode === "single" || Boolean(selectedFlavorKind));
  const activeHalf =
    activeStep === "flavor2" || activeStep === "flavor2Adjust"
      ? "flavor2"
      : "flavor1";
  const half2Unlocked = mode === "single" || confirmedHalves.flavor1;
  const lockHalfChoiceHeader =
    mode === "double" &&
    !showDoublePizzaSheet &&
    Boolean(selectedFlavorKind && selectedSize && showHalfTabs);
  const canShowBorderControl =
    borderChoices.length > 0 &&
    Boolean(selectedSize) &&
    (mode === "double" ? Boolean(selectedFlavorKind) : flavorSequenceConfirmed);
  const showSinglePizzaSheet =
    mode === "single" &&
    Boolean(singleFlavor) &&
    activeStep !== "flavor1" &&
    activeStep !== "flavor1Adjust";
  const showConfirmedHalvesContext =
    mode === "double" &&
    flavorSequenceConfirmed &&
    (activeStep === "addons" ||
      activeStep === "border" ||
      activeStep === "observation" ||
      openGlobalEditor === "addons" ||
      openGlobalEditor === "border" ||
      openGlobalEditor === "observation");

  useEffect(() => {
    if (
      !open ||
      mode !== "double" ||
      !selectedFlavorKind ||
      !selectedSize ||
      !["addons", "observation"].includes(activeStep)
    ) {
      return;
    }
    if (!flavor1 || !confirmedHalves.flavor1) {
      setActiveStep(flavor1 ? "flavor1Adjust" : "flavor1");
      return;
    }
    if (!flavor2 || !confirmedHalves.flavor2) {
      setActiveStep(flavor2 ? "flavor2Adjust" : "flavor2");
    }
  }, [
    activeStep,
    confirmedHalves.flavor1,
    confirmedHalves.flavor2,
    flavor1,
    flavor2,
    mode,
    open,
    selectedFlavorKind,
    selectedSize,
  ]);

  useEffect(() => {
    if (!open || (activeStep !== "addons" && openGlobalEditor !== "addons")) {
      return;
    }
    if (canRenderGlobalAddons) return;

    setOpenGlobalEditor(null);
    if (mode === "double") {
      if (!flavor1 || !confirmedHalves.flavor1) {
        setActiveStep(flavor1 ? "flavor1Adjust" : "flavor1");
        return;
      }
      if (!flavor2 || !confirmedHalves.flavor2) {
        setActiveStep(flavor2 ? "flavor2Adjust" : "flavor2");
        return;
      }
    }
    setActiveStep("observation");
  }, [
    activeStep,
    canRenderGlobalAddons,
    confirmedHalves.flavor1,
    confirmedHalves.flavor2,
    flavor1,
    flavor2,
    mode,
    open,
    openGlobalEditor,
  ]);
  useEffect(() => {
    if (!open) return;
    setSelectedFlavorKind(
      initialSelection?.selectedFlavorKind ??
        (mode === "double"
          ? null
          : getPizzaFlavorKind(initialFlavor ?? undefined)),
    );
    setSelectedSize(
      initialSelection?.selectedSize ?? (mode === "double" ? null : "M"),
    );
    setFlavor1Key(
      initialSelection?.flavor1Key ??
        (initialFlavor ? getPizzaKey(initialFlavor) : null),
    );
    setFlavor2Key(initialSelection?.flavor2Key ?? null);
    setBorderKey(
      initialSelection?.borderKey && initialSelection.borderKey !== "none"
        ? initialSelection.borderKey
        : null,
    );
    setQuantity(initialDraftFields?.quantity ?? initialSelection?.quantity ?? 1);
    setObservation(initialDraftFields?.note ?? initialSelection?.observation ?? "");
    setRemovedIngredients(
      initialSelection?.removedIngredients ?? { flavor1: [], flavor2: [] },
    );
    setSelectedComplements(initialSelection?.selectedComplements ?? {});
    setSelectedPreviewComplements(
      initialSelection?.selectedPreviewComplements ?? {},
    );
    setConfirmedHalves(
      initialSelection
        ? { flavor1: true, flavor2: mode === "double" }
        : { flavor1: Boolean(initialFlavor), flavor2: false },
    );
    setHalfGuidanceKey(null);
    setObservationGuidanceActive(false);
    setTransitionMessage("");
    setExitConfirmationOpen(false);
    if (typeAdvanceTimerRef.current) {
      window.clearTimeout(typeAdvanceTimerRef.current);
      typeAdvanceTimerRef.current = null;
    }
    setSummaryExpanded(false);
    setFlavorSearch("");
    setObservationExpanded(false);
    setHalf1EditPending(false);
    setHalf2EditPending(false);
    setOpenGlobalEditor(null);
    setSingleProgressScrollRequest(null);
    setActiveStep(
      initialSelection
        ? "observation"
        : mode === "double"
          ? "type"
          : initialFlavor
            ? "observation"
            : "flavor1",
    );
  }, [initialDraftFields, initialFlavor, initialSelection, mode, open]);

  useEffect(() => {
    if (open) return;
    setSingleProgressScrollRequest(null);
  }, [open]);

  useEffect(() => {
    return () => {
      if (typeAdvanceTimerRef.current) {
        window.clearTimeout(typeAdvanceTimerRef.current);
      }
      if (selectionFeedbackTimerRef.current) {
        window.clearTimeout(selectionFeedbackTimerRef.current);
      }
      if (halfGuidanceTimerRef.current) {
        window.clearTimeout(halfGuidanceTimerRef.current);
      }
      if (observationGuidanceTimerRef.current) {
        window.clearTimeout(observationGuidanceTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setPrefersReducedMotion(mediaQuery.matches);
    updatePreference();
    mediaQuery.addEventListener("change", updatePreference);
    return () => mediaQuery.removeEventListener("change", updatePreference);
  }, []);

  useEffect(() => {
    if (!selectedSize) return;
    if (allowedSizes.includes(selectedSize)) return;
    setSelectedSize(null);
  }, [allowedSizes, selectedSize]);

  useEffect(() => {
    if (mode === "single") setFlavor2Key(null);
  }, [mode]);

  useEffect(() => {
    if (mode !== "double" || !selectedFlavorKind) return;
    if (flavor1 && getPizzaFlavorKind(flavor1) !== selectedFlavorKind) {
      setFlavor1Key(null);
    }
    if (flavor2 && getPizzaFlavorKind(flavor2) !== selectedFlavorKind) {
      setFlavor2Key(null);
    }
  }, [flavor1, flavor2, mode, selectedFlavorKind]);

  const toggleRemovedIngredient = (
    slot: "flavor1" | "flavor2",
    ingredient: string,
  ) => {
    setRemovedIngredients((current) => {
      const selected = current[slot].includes(ingredient);
      return {
        ...current,
        [slot]: selected
          ? current[slot].filter((item) => item !== ingredient)
          : [...current[slot], ingredient],
      };
    });
  };

  const toggleComplement = (
    item: PizzaComplementItem,
    group: PizzaComplementGroup,
  ) => {
    const itemKey = getCustomizationKey(item);
    if (!itemKey) return;
    setSelectedComplements((current) => {
      const active = (current[itemKey] ?? 0) > 0;
      if (active) {
        const next = { ...current };
        delete next[itemKey];
        return next;
      }
      const selectedInGroup = group.items.reduce(
        (count, candidate) =>
          count + ((current[getCustomizationKey(candidate)] ?? 0) > 0 ? 1 : 0),
        0,
      );
      if (
        group.maxSelections !== undefined &&
        selectedInGroup >= group.maxSelections
      ) {
        const firstSelected = group.items.find(
          (candidate) => (current[getCustomizationKey(candidate)] ?? 0) > 0,
        );
        if (firstSelected) {
          const next = { ...current };
          delete next[getCustomizationKey(firstSelected)];
          return { ...next, [itemKey]: 1 };
        }
      }
      return { ...current, [itemKey]: 1 };
    });
  };

  const togglePreviewComplement = (
    item: ScopedPizzaComplementItem,
    group: ScopedPizzaComplementGroup,
  ) => {
    const itemKey = getCustomizationKey(item);
    if (!itemKey) return;
    setSelectedPreviewComplements((current) => {
      const active = (current[itemKey] ?? 0) > 0;
      if (active) {
        const next = { ...current };
        delete next[itemKey];
        return next;
      }
      const selectedInGroup = group.items.reduce(
        (count, candidate) =>
          count + ((current[getCustomizationKey(candidate)] ?? 0) > 0 ? 1 : 0),
        0,
      );
      if (
        group.maxSelections !== undefined &&
        selectedInGroup >= group.maxSelections
      ) {
        const firstSelected = group.items.find(
          (candidate) => (current[getCustomizationKey(candidate)] ?? 0) > 0,
        );
        if (firstSelected) {
          const next = { ...current };
          delete next[getCustomizationKey(firstSelected)];
          return { ...next, [itemKey]: 1 };
        }
      }
      return { ...current, [itemKey]: 1 };
    });
  };

  const changeComplementQuantity = (
    item: PizzaComplementItem,
    group: PizzaComplementGroup,
    nextQuantity: number,
  ) => {
    void group;
    setSelectedComplements((current) =>
      setPizzaAddonQuantity(current, item, nextQuantity),
    );
  };

  const changePreviewComplementQuantity = (
    item: ScopedPizzaComplementItem,
    group: ScopedPizzaComplementGroup,
    nextQuantity: number,
  ) => {
    void group;
    setSelectedPreviewComplements((current) =>
      setPizzaAddonQuantity(current, item, nextQuantity),
    );
  };

  const clearComplementSelectionsForGroups = (
    groups: ScopedPizzaComplementGroup[],
  ) => {
    const keys = new Set(
      groups.flatMap((group) =>
        group.items.map((item) => getCustomizationKey(item)).filter(Boolean),
      ),
    );
    if (keys.size === 0) return;

    const clearSelections = (current: Record<string, number>) => {
      const next = { ...current };
      for (const key of keys) {
        delete next[key];
      }
      return next;
    };

    setSelectedComplements(clearSelections);
    setSelectedPreviewComplements(clearSelections);
  };

  const handleAdd = () => {
    if (
      !selectedSize ||
      !flavor1 ||
      !completion.complete ||
      unitPrice === undefined
    )
      return;
    const summary = buildPizzaSummary({
      mode,
      size: selectedSize,
      flavor1,
      flavor2,
      border: selectedBorder,
      quantity,
    });
    const cartName =
      mode === "double" && flavor2
        ? `Pizza ${selectedSize} - ${flavor1?.name.replace(/^Pizza /, "")} / ${flavor2.name.replace(/^Pizza /, "")}`
        : `Pizza ${selectedSize} - ${flavor1?.name.replace(/^Pizza /, "")}`;
    const cartDescription = [
      selectedBorder?.name,
      removedSummary ? `Retiradas: ${removedSummary}` : null,
      half1ComplementSummary
        ? `Adicionais da Metade 1: ${half1ComplementSummary}`
        : null,
      half2ComplementSummary
        ? `Adicionais da Metade 2: ${half2ComplementSummary}`
        : null,
      globalComplementSummary
        ? `Adicionais da pizza: ${globalComplementSummary}`
        : null,
      observation.trim() ? `Obs.: ${observation.trim()}` : null,
    ]
      .filter(Boolean)
      .join(" | ");
    const cartImageComposition =
      mode === "double" && flavor2
        ? {
            illustrationImageUrl: pizzaDoisSaboresImage,
            leftImageUrl: flavor1.imageUrl,
            rightImageUrl: flavor2.imageUrl,
          }
        : undefined;
    const formatCartAdditions = (selections: typeof selectedComplementItems) =>
      selections.map(({ item, quantity }) => {
        const selectionPrice = (item.price ?? 0) * quantity;
        const quantityLabel =
          quantity > 1 ? ` · ${formatItemQuantity(quantity)}` : "";
        const priceLabel =
          selectionPrice > 0
            ? ` (+ R$ ${formatPizzaPrice(selectionPrice)})`
            : "";
        return `${item.name}${quantityLabel}${priceLabel}`;
      });
    const cartReviewSections = [
      {
        label:
          mode === "double"
            ? `1ª metade · ${cleanPizzaFlavorName(flavor1.name)}`
            : "",
        additions: formatCartAdditions(effectiveHalf1ComplementItems),
        removals: removedIngredients.flavor1.map(
          (ingredient) => `Sem ${ingredient.toLocaleLowerCase("pt-BR")}`,
        ),
      },
      ...(mode === "double" && flavor2
        ? [
            {
              label: `2ª metade · ${cleanPizzaFlavorName(flavor2.name)}`,
              additions: formatCartAdditions(effectiveHalf2ComplementItems),
              removals: removedIngredients.flavor2.map(
                (ingredient) => `Sem ${ingredient.toLocaleLowerCase("pt-BR")}`,
              ),
            },
          ]
        : []),
      {
        label: mode === "double" ? "Pizza inteira" : "",
        additions: formatCartAdditions(effectiveGlobalComplementItems),
        removals: [],
      },
    ].filter(
      (section) => section.additions.length > 0 || section.removals.length > 0,
    );
    const cartReview = {
      size: formatReadableSize(selectedSize),
      border: selectedBorder
        ? `${selectedBorder.name}${
            (borderPrice ?? 0) > 0
              ? ` (+ R$ ${formatPizzaPrice(borderPrice ?? 0)})`
              : ""
          }`
        : undefined,
      sections: cartReviewSections,
    };
    const cartPizzaSelection: PizzaCartSelection = {
      mode,
      selectedFlavorKind,
      selectedSize,
      flavor1Key: getPizzaKey(flavor1),
      flavor2Key: flavor2 ? getPizzaKey(flavor2) : null,
      borderKey: borderKey ?? "none",
      quantity,
      observation,
      removedIngredients,
      selectedComplements,
      selectedPreviewComplements,
      availableFlavors: allFlavors,
      heroImageUrl,
    };
    const cartProduct = {
      ...flavor1,
      name: cartName,
      description: cartDescription,
      cartObservation: observation.trim() || undefined,
      cartImageComposition,
      cartReview,
      cartPizzaSelection,
      price: catalogUnitPrice ?? unitPrice,
      cartKey: [
        "pizza-builder",
        mode,
        selectedSize,
        flavor1Key,
        flavor2Key,
        borderKey,
        half1ComplementSummary,
        half2ComplementSummary,
        globalComplementSummary,
        removedSummary,
        observation.trim(),
      ]
        .filter(Boolean)
        .join("|"),
      fallbackConfiguration: {
        ...flavor1.fallbackConfiguration,
        pizzaConfiguration,
      },
    } as Product;
    if (isEditing && onSave) {
      onSave(cartProduct, quantity);
      if (closeAfterSave) onClose();
      return;
    }
    onAdd(cartProduct);
    for (let index = 1; index < quantity; index += 1) {
      onAdd({
        ...flavor1,
        name: cartName,
        description: cartDescription,
        cartObservation: observation.trim() || undefined,
        cartImageComposition,
        cartReview,
        cartPizzaSelection,
        price: unitPrice,
        cartKey: [
          "pizza-builder",
          mode,
          selectedSize,
          flavor1Key,
          flavor2Key,
          borderKey,
          half1ComplementSummary,
          half2ComplementSummary,
          globalComplementSummary,
          removedSummary,
          observation.trim(),
        ]
          .filter(Boolean)
          .join("|"),
      } as Product);
    }
    void summary;
    onClose();
  };

  const hasDiscardableChoices =
    !canExitPizzaBuilderWithoutConfirmation({
      flavorKind: selectedFlavorKind,
      size: selectedSize,
      flavor1,
      flavor2,
      border: borderKey && borderKey !== "none" ? selectedBorder : null,
      observation: observation.trim(),
    }) ||
    removedIngredients.flavor1.length > 0 ||
    removedIngredients.flavor2.length > 0 ||
    effectiveSelectedComplementItems.length > 0;

  const requestExit = useCallback(
    (action: () => void) => {
      if (!hasDiscardableChoices) {
        action();
        return;
      }
      pendingExitActionRef.current = action;
      setExitConfirmationOpen(true);
    },
    [hasDiscardableChoices],
  );

  const confirmExit = () => {
    const action = pendingExitActionRef.current ?? onClose;
    pendingExitActionRef.current = null;
    setExitConfirmationOpen(false);
    action();
  };

  const confirmHalf1 = () => {
    setConfirmedHalves((current) => ({ ...current, flavor1: true }));
    setHalf1EditPending(false);
    setHalf2EditPending(false);
    if (mode === "double") {
      setActiveStep("flavor2");
      setTransitionMessage("Agora escolha a Metade 2.");
      triggerHalfGuidance("flavor2");
      window.setTimeout(() => {
        setTransitionMessage("");
      }, NEXT_HALF_GUIDANCE_DURATION_MS);
      return;
    }
    setActiveStep(
      visualGlobalComplementGroups.length > 0 ? "addons" : "observation",
    );
  };

  const confirmHalf2 = () => {
    observationRevealPendingRef.current = true;
    setConfirmedHalves((current) => ({ ...current, flavor2: true }));
    setHalf2EditPending(false);
    setActiveStep("observation");
  };

  const triggerSelectionFeedback = (key: string) => {
    if (prefersReducedMotion) return;
    if (selectionFeedbackTimerRef.current) {
      window.clearTimeout(selectionFeedbackTimerRef.current);
      selectionFeedbackTimerRef.current = null;
    }
    setSelectionFeedbackKey(null);
    window.requestAnimationFrame(() => {
      setSelectionFeedbackKey(key);
      selectionFeedbackTimerRef.current = window.setTimeout(() => {
        setSelectionFeedbackKey(null);
        selectionFeedbackTimerRef.current = null;
      }, SELECTION_FEEDBACK_DURATION_MS);
    });
  };
  const triggerHalfGuidance = (half: "flavor1" | "flavor2") => {
    if (prefersReducedMotion) return;
    if (halfGuidanceTimerRef.current) {
      window.clearTimeout(halfGuidanceTimerRef.current);
      halfGuidanceTimerRef.current = null;
    }
    setHalfGuidanceKey(null);
    window.requestAnimationFrame(() => {
      setHalfGuidanceKey(half);
      halfGuidanceTimerRef.current = window.setTimeout(() => {
        setHalfGuidanceKey(null);
        halfGuidanceTimerRef.current = null;
      }, NEXT_HALF_GUIDANCE_DURATION_MS);
    });
  };
  const triggerObservationGuidance = useCallback(() => {
    if (observationGuidanceTimerRef.current) {
      window.clearTimeout(observationGuidanceTimerRef.current);
      observationGuidanceTimerRef.current = null;
    }
    setObservationGuidanceActive(true);
    observationGuidanceTimerRef.current = window.setTimeout(() => {
      setObservationGuidanceActive(false);
      observationGuidanceTimerRef.current = null;
    }, OBSERVATION_GUIDANCE_DURATION_MS);
  }, []);
  const runAfterSelectionFeedback = (action: () => void) => {
    if (typeAdvanceTimerRef.current) {
      window.clearTimeout(typeAdvanceTimerRef.current);
      typeAdvanceTimerRef.current = null;
    }
    typeAdvanceTimerRef.current = window.setTimeout(
      () => {
        action();
        typeAdvanceTimerRef.current = null;
      },
      prefersReducedMotion ? 0 : SELECTION_FEEDBACK_DURATION_MS,
    );
  };
  const requestSingleProgressScroll = (target: SingleProgressScrollTarget) => {
    singleProgressScrollSequenceRef.current += 1;
    setSingleProgressScrollRequest({
      target,
      sequence: singleProgressScrollSequenceRef.current,
    });
  };
  const jumpTo = (target: PizzaActiveStep) => {
    setSummaryExpanded(false);
    const refs = {
      type: typeRef,
      size: sizeRef,
      flavor1: firstFlavorRef,
      flavor1Adjust: firstFlavorRef,
      flavor2: secondFlavorRef,
      flavor2Adjust: secondFlavorRef,
      border: borderRef,
      addons: addonsRef,
      observation: observationRef,
    };
    if (
      target === "type" ||
      target === "size" ||
      target === "border" ||
      target === "addons" ||
      target === "observation"
    ) {
      setOpenGlobalEditor(target);
    } else {
      setOpenGlobalEditor(null);
    }
    setActiveStep(target);
    refs[target].current?.scrollIntoView({
      block: "start",
      behavior: "smooth",
    });
  };

  const concludeObservation = () => {
    setOpenGlobalEditor(null);
    setObservationExpanded(false);
    if (completion.complete) {
      setSummaryExpanded(true);
      return;
    }
    window.requestAnimationFrame(() => {
      observationSummaryButtonRef.current?.focus();
    });
  };

  const handleBack = () => {
    if (isEditing) {
      onBackToList();
      return;
    }
    if (finalizationOpen) {
      setSummaryExpanded(false);
      return;
    }
    requestExit(onBackToList);
  };

  const primaryCtaLabel =
    canAdd && total !== undefined
      ? `${isEditing ? editActionLabel : "Incluir"} · R$ ${formatPizzaPrice(total)}`
      : getPizzaPrimaryActionLabel({
          step: activeStep,
          total,
          readyForObservation: false,
        });
  const primaryCtaEnabled = canAdd;

  const handlePrimaryAction = () => {
    if (canAdd) {
      handleAdd();
      return;
    }
    if (activeStep === "flavor1Adjust") {
      confirmHalf1();
      return;
    }
    if (activeStep === "flavor2Adjust") {
      confirmHalf2();
      return;
    }
  };

  const summaryStatus = getPizzaCurrentSummaryStatus({
    mode,
    flavorKind: selectedFlavorKind,
    size: selectedSize,
    complete: completion.complete,
  });
  const summaryFooterStatus = completion.complete
    ? isEditing
      ? "Conferir antes de salvar"
      : "Conferir antes de adicionar"
    : summaryStatus;
  const finalizationSubtitle =
    mode === "double" && selectedFlavorKind
      ? `${pizzaFlavorKindLabels[selectedFlavorKind].toUpperCase()} · 2 SABORES`
      : modeHeaderLabel[mode];
  useEffect(() => {
    if (!completion.complete && summaryExpanded) {
      setSummaryExpanded(false);
    }
  }, [completion.complete, summaryExpanded]);

  useEffect(() => {
    if (!finalizationOpen) return;
    finalizationContentRef.current?.scrollTo({ top: 0, behavior: "auto" });
  }, [finalizationOpen]);

  useEffect(() => {
    if (!open || !isEditing) return;
    const frame = window.requestAnimationFrame(() => {
      contentScrollRef.current?.scrollTo({ top: 0, behavior: "auto" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [initialSelection, isEditing, open]);

  useEffect(() => {
    if (!open || isEditing) return;
    const frame = window.requestAnimationFrame(() => {
      contentScrollRef.current?.scrollTo({ top: 0, behavior: "auto" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [initialFlavor, isEditing, mode, open]);

  useEffect(() => {
    if (
      !open ||
      mode !== "single" ||
      !singleOptionalChoicesUnlocked ||
      !singleProgressScrollRequest ||
      finalizationOpen ||
      isEditing
    ) {
      return;
    }

    let cancelGuidance: (() => void) | undefined;
    const timeout = window.setTimeout(
      () => {
        const scrollContainer = contentScrollRef.current;
        const footerNode = directFooterRef.current;
        if (!scrollContainer || !footerNode) return;

        if (singleProgressScrollRequest.target === "border") {
          const borderNode = borderRef.current;
          if (!borderNode) return;
          const scrollContainerTop =
            scrollContainer.getBoundingClientRect().top;
          const borderTop = borderNode.getBoundingClientRect().top;
          scrollContainer.scrollTo({
            top: Math.max(
              0,
              scrollContainer.scrollTop + borderTop - scrollContainerTop - 12,
            ),
            behavior: prefersReducedMotion ? "auto" : "smooth",
          });
          return;
        }

        const observationNode = observationRef.current;
        if (!observationNode) return;
        const field = observationNode.querySelector("textarea") ?? observationNode;
        const footerGap = 12;

        revealPizzaTarget(
          scrollContainer,
          field,
          footerNode,
          prefersReducedMotion ? "auto" : "smooth",
          "end",
          footerGap,
        );
        cancelGuidance = afterPizzaScrollSettles(
          scrollContainer,
          field,
          footerNode,
          triggerObservationGuidance,
          footerGap,
        );
      },
      prefersReducedMotion ? 0 : 90,
    );

    return () => {
      window.clearTimeout(timeout);
      cancelGuidance?.();
    };
  }, [
    borderKey,
    finalizationOpen,
    isEditing,
    mode,
    open,
    prefersReducedMotion,
    singleProgressScrollRequest,
    singleOptionalChoicesUnlocked,
    triggerObservationGuidance,
  ]);

  useEffect(() => {
    if (
      !open ||
      mode !== "double" ||
      activeStep !== "observation" ||
      !confirmedHalves.flavor2 ||
      finalizationOpen ||
      !observationRevealPendingRef.current
    )
      return;
    setObservationGuidanceActive(false);
    let cancelGuidance: (() => void) | undefined;
    const timeout = window.setTimeout(
      () => {
        const container = contentScrollRef.current,
          target = observationRef.current;
        const dock =
          surfaceRef.current?.querySelector(
            '[data-catalog-bottom-dock="pizza"]',
          ) ?? null;
        if (!container || !target) return;
        observationRevealPendingRef.current = false;
        revealPizzaTarget(
          container,
          target,
          dock,
          prefersReducedMotion ? "auto" : "smooth",
          "center",
        );
        cancelGuidance = afterPizzaScrollSettles(
          container,
          target,
          dock,
          triggerObservationGuidance,
        );
      },
      prefersReducedMotion ? 0 : 90,
    );
    return () => {
      window.clearTimeout(timeout);
      cancelGuidance?.();
    };
  }, [
    open,
    mode,
    activeStep,
    confirmedHalves.flavor2,
    finalizationOpen,
    prefersReducedMotion,
    triggerObservationGuidance,
  ]);

  useEffect(() => {
    if (!open || mode !== "double" || finalizationOpen) return;
    if (expandDoubleFlavorChoice) {
      contentScrollRef.current?.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    if (
      activeStep !== "size" &&
      activeStep !== "border" &&
      activeStep !== "flavor1" &&
      activeStep !== "flavor1Adjust" &&
      activeStep !== "flavor2" &&
      activeStep !== "flavor2Adjust"
    ) {
      return;
    }

    let targetRef = firstFlavorRef;
    let block: ScrollLogicalPosition = "center";
    if (activeStep === "size") {
      targetRef = sizeRef;
    } else if (activeStep === "border") {
      targetRef = borderRef;
    } else if (activeStep === "flavor2" || activeStep === "flavor2Adjust") {
      const enteringSecondHalf =
        activeStep === "flavor2" && confirmedHalves.flavor1 && !flavor2;
      targetRef = enteringSecondHalf ? firstFlavorRef : secondFlavorRef;
      block = enteringSecondHalf ? "start" : "center";
    }
    const timeout = window.setTimeout(
      () => {
        const container = contentScrollRef.current;
        const section = targetRef.current;
        if (!container || !section) return;
        const confirmation = section.querySelector<HTMLButtonElement>(
          "[data-pizza-half-confirm]",
        );
        revealPizzaTarget(
          container,
          confirmation ?? section,
          surfaceRef.current?.querySelector(
            '[data-catalog-bottom-dock="pizza"]',
          ),
          prefersReducedMotion ? "auto" : "smooth",
          confirmation ? "nearest" : block === "start" ? "start" : "center",
        );
      },
      prefersReducedMotion ? 0 : 90,
    );

    return () => window.clearTimeout(timeout);
  }, [
    activeStep,
    confirmedHalves.flavor1,
    expandDoubleFlavorChoice,
    finalizationOpen,
    flavor2,
    mode,
    open,
    prefersReducedMotion,
  ]);

  useLayoutEffect(() => {
    if (!open || !showDoublePizzaSheet) return;
    const container = contentScrollRef.current;
    const dock = surfaceRef.current?.querySelector<HTMLElement>(
      '[data-catalog-bottom-dock="pizza"]',
    );
    if (!container || !dock) return;
    const measure = () => {
      const rect = dock.getBoundingClientRect();
      const overlap = Math.max(
        0,
        container.getBoundingClientRect().bottom - rect.top,
      );
      container.style.setProperty(
        "--pizza-overlay-inset",
        `${Math.ceil(overlap)}px`,
      );
      const confirmation = container.querySelector<HTMLButtonElement>(
        "[data-pizza-half-confirm]",
      );
      if (confirmation)
        revealPizzaTarget(container, confirmation, dock, "auto");
    };
    measure();
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(measure);
    observer?.observe(dock);
    observer?.observe(container);
    window.visualViewport?.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("scroll", measure);
    return () => {
      observer?.disconnect();
      window.visualViewport?.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("scroll", measure);
      container.style.removeProperty("--pizza-overlay-inset");
    };
  }, [
    open,
    showDoublePizzaSheet,
    focusedDirectFooterOpen,
    activeStep,
    expandDoubleFlavorChoice,
  ]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Escape handled by another modal (e.g. operational Help) belongs to it.
      if (
        event.defaultPrevented &&
        !(
          event.target instanceof Node &&
          surfaceRef.current?.contains(event.target)
        )
      )
        return;
      if (
        surfaceRef.current?.closest(
          '[data-operational-editor-layer][aria-busy="true"]',
        )
      )
        return;
      if (finalizationOpen) {
        setSummaryExpanded(false);
        return;
      }
      requestExit(onClose);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [finalizationOpen, onClose, open, requestExit]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="pizza-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/58"
            onClick={() => requestExit(onClose)}
          />
          <motion.section
            key="pizza-builder"
            ref={surfaceRef}
            data-catalog-help-surface="pizza"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            style={{
              top: "var(--operational-editor-top,0px)",
              height: "var(--operational-editor-height,100dvh)",
              minHeight: "var(--operational-editor-height,100dvh)",
              maxHeight: "var(--operational-editor-height,100dvh)",
              bottom: "auto",
            }}
            className="fixed bottom-0 left-0 right-0 z-50 mx-auto flex h-[100dvh] max-h-[100dvh] min-h-[100dvh] max-w-md flex-col overflow-hidden bg-[#fbfaf7] font-sans tracking-normal text-[#191815] shadow-2xl dark:bg-card dark:text-card-foreground"
            aria-label={
              mode === "single"
                ? "Personalizar pizza"
                : finalizationOpen
                  ? "Pizza Atual"
                  : "Monte sua pizza"
            }
          >
            <style>{`
              @keyframes pizzaSelectionFeedback {
                0% { box-shadow: inset 0 0 0 1px rgba(240, 74, 42, 0.28), 0 0 0 0 rgba(240, 74, 42, 0.16); }
                58% { box-shadow: inset 0 0 0 1px rgba(240, 74, 42, 0.32), 0 0 0 4px rgba(240, 74, 42, 0.08); }
                100% { box-shadow: inset 0 0 0 1px rgba(240, 74, 42, 0), 0 0 0 0 rgba(240, 74, 42, 0); }
              }
              ${halfGuidancePulseCss}
              @keyframes pizzaHalfTitleGuidance {
                0%, 42%, 100% { color: #e85a3a; background-color: rgba(240, 74, 42, 0); box-shadow: 0 0 0 0 rgba(240, 74, 42, 0); opacity: 1; transform: scale(1); text-shadow: none; }
                20%, 68% { color: #f04a2a; background-color: rgba(240, 74, 42, 0.16); box-shadow: 0 0 0 4px rgba(240, 74, 42, 0.08); opacity: 0.88; transform: scale(1.08); text-shadow: 0 0 14px rgba(240, 74, 42, 0.58); }
              }
              @keyframes pizzaFlavorSearchGuidance {
                0%, 100% { box-shadow: 0 0 0 0 rgba(240, 74, 42, 0); opacity: 1; }
                42% { box-shadow: 0 0 0 4px rgba(240, 74, 42, 0.08); opacity: 0.96; }
              }
              @keyframes pizzaPriceDockFeedback {
                0%, 100% { color: #ffffff; background-color: rgba(255, 228, 154, 0); box-shadow: 0 0 0 0 rgba(255, 228, 154, 0); }
                36% { color: #fff8df; background-color: rgba(255, 228, 154, 0.16); box-shadow: 0 0 0 4px rgba(255, 228, 154, 0.08); }
              }
              @keyframes pizzaObservationGuidance {
                0%, 45%, 100% { box-shadow: 0 0 0 2px rgba(240, 74, 42, 0.20), 0 0 10px rgba(240, 74, 42, 0.08); }
                22%, 70% { box-shadow: 0 0 0 4px rgba(240, 74, 42, 0.30), 0 0 24px rgba(240, 74, 42, 0.35); }
              }
            `}</style>
            {isEditing ? (
              <div className="shrink-0 bg-[#f7f3ea] dark:bg-card">
                <CatalogPanelHeader
                  title="Editar pizza"
                  onBack={handleBack}
                  backLabel={editBackLabel}
                  actions={editHeaderActions ?? helpControl}
                />
              </div>
            ) : (
              mode !== "single" &&
              !showDoublePizzaSheet && (
                <div className="sticky top-0 z-10 grid grid-cols-[44px_minmax(0,1fr)_44px] items-center gap-3 border-b border-[#eee6da]/60 bg-[#f7f3ea] px-3 pb-2 pt-[calc(env(safe-area-inset-top)+0.5rem)] dark:border-border/45 dark:bg-card">
                  <HeaderSurfaceBackButton
                    onBack={handleBack}
                    ariaLabel={
                      isEditing
                        ? "Voltar para a sacola"
                        : finalizationOpen
                          ? "Voltar para a montagem"
                          : "Sair da montagem"
                    }
                  />
                  <div className="min-w-0 flex-1 text-center">
                    <h2 className="text-[16px] font-extrabold leading-5 text-[#151410] dark:text-[#f7f2ec]">
                      {isEditing
                        ? "Editar pizza"
                        : finalizationOpen
                          ? "Pizza Atual"
                          : "Monte sua pizza"}
                    </h2>
                    {!isEditing && (
                      <p className="mt-[1px] text-center text-[9px] font-semibold uppercase tracking-[0.085em] text-[#A65312] dark:text-[#e58f55]">
                        <span>
                          {finalizationOpen
                            ? finalizationSubtitle
                            : modeHeaderLabel[mode]}
                        </span>
                      </p>
                    )}
                  </div>
                  <div className="flex h-11 w-11 items-center justify-center">
                    {helpControl}
                  </div>
                </div>
              )
            )}

            <div
              ref={contentScrollRef}
              data-pizza-content-scroll
              className={`flex-1 ${
                finalizationOpen
                  ? "min-h-0 overflow-hidden"
                  : `px-[7.8px] ${mode === "single" || showDoublePizzaSheet ? "pt-0" : "pt-3.5"} ${
                      lockHalfChoiceHeader || expandDoubleFlavorChoice
                        ? "flex min-h-0 flex-col overflow-hidden pb-0"
                        : showDoublePizzaSheet
                          ? "overflow-x-hidden overflow-y-auto pb-0"
                          : mode === "single"
                            ? "overflow-x-hidden overflow-y-auto pb-5"
                            : "overflow-y-auto pb-4"
                    }`
              }`}
            >
              <AnimatePresence mode="wait" initial={false}>
                {finalizationOpen ? (
                  <motion.div
                    key="pizza-finalization-view"
                    ref={finalizationContentRef}
                    initial={
                      prefersReducedMotion ? false : { opacity: 0, y: 6 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    exit={
                      prefersReducedMotion ? undefined : { opacity: 0, y: -4 }
                    }
                    transition={{
                      duration: prefersReducedMotion ? 0 : 0.2,
                      ease: "easeOut",
                    }}
                    className="h-full overflow-y-auto px-3 py-3"
                    aria-label="Conferência da pizza atual"
                  >
                    <div className="grid gap-2">
                      {selectedSize && (
                        <FinalReviewCompactGroup
                          rows={[
                            {
                              label: "Tamanho",
                              value: formatCompactSize(selectedSize),
                              ariaLabel: "Editar tamanho",
                              onEdit: () => jumpTo("size"),
                            },
                          ]}
                        />
                      )}

                      <FinalHalfSummary
                        label="Metade 1"
                        flavorName={flavor1?.name}
                        removed={removedIngredients.flavor1}
                        addons={visualSelectedHalf1ComplementItems}
                        onEdit={() => jumpTo("flavor1Adjust")}
                      />
                      {mode === "double" && (
                        <FinalHalfSummary
                          label="Metade 2"
                          flavorName={flavor2?.name}
                          removed={removedIngredients.flavor2}
                          addons={visualSelectedHalf2ComplementItems}
                          onEdit={() => jumpTo("flavor2Adjust")}
                        />
                      )}

                      {visualSelectedGlobalComplementItems.length > 0 && (
                        <FinalGlobalAddonsSummary
                          items={visualSelectedGlobalComplementItems}
                          preview={visualAddonsArePreview}
                          onEdit={() => jumpTo("addons")}
                        />
                      )}

                      <FinalReviewCompactGroup
                        rows={[
                          ...(selectedBorder
                            ? [
                                {
                                  label: "Borda",
                                  value: selectedBorder.name,
                                  ariaLabel: "Editar borda",
                                  onEdit: () => jumpTo("border"),
                                },
                              ]
                            : []),
                          ...(observation.trim()
                            ? [
                                {
                                  label: "Observação",
                                  value:
                                    formatFinalObservationLine(observation),
                                  ariaLabel: "Editar observação",
                                  onEdit: () => jumpTo("observation"),
                                },
                              ]
                            : []),
                        ]}
                      />

                      <FinalPriceSummary
                        mode={mode}
                        flavorUnitPrice={flavorUnitPrice}
                        borderPrice={borderPrice}
                        half1Addons={visualSelectedHalf1ComplementItems}
                        half2Addons={visualSelectedHalf2ComplementItems}
                        globalAddons={visualSelectedGlobalComplementItems}
                        total={reviewUnitPrice}
                        preview={visualAddonsArePreview}
                      />
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="pizza-assembly-view"
                    initial={
                      prefersReducedMotion ? false : { opacity: 0, y: -4 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    exit={
                      prefersReducedMotion ? undefined : { opacity: 0, y: 6 }
                    }
                    transition={{
                      duration: prefersReducedMotion ? 0 : 0.2,
                      ease: "easeOut",
                    }}
                    className={
                      lockHalfChoiceHeader || expandDoubleFlavorChoice
                        ? "flex min-h-0 flex-1 flex-col"
                        : ""
                    }
                  >
                    {showSinglePizzaSheet && singleFlavor && (
                      <PizzaSingleCustomizationSheet
                        editActions={isEditing ? editActions : undefined}
                        flavor={singleFlavor}
                        nameContext={nameContext}
                        heroImageUrl={heroImageUrl}
                        helpControl={helpControl}
                        onClose={
                          isEditing ? onBackToList : () => requestExit(onClose)
                        }
                        editing={isEditing}
                        prefersReducedMotion={prefersReducedMotion}
                        observationGuidanceActive={observationGuidanceActive}
                        editSection={
                          isEditing
                            ? (openGlobalEditor as PizzaSingleEditSection | null)
                            : null
                        }
                        sizeRef={sizeRef}
                        borderRef={borderRef}
                        addonsRef={addonsRef}
                        observationRef={observationRef}
                        allowedSizes={allowedSizes}
                        selectedSize={selectedSize}
                        sizePrices={singleFlavorSizePrices}
                        borderChoices={borderChoices}
                        selectedBorderKey={borderKey}
                        optionalChoicesUnlocked={singleOptionalChoicesUnlocked}
                        addonGroups={visualGlobalComplementGroups}
                        selectedComplements={visualSelectedComplements}
                        preview={visualAddonsArePreview}
                        removableIngredients={flavor1RemovableIngredients}
                        removedIngredients={removedIngredients.flavor1}
                        observation={observation}
                        feedbackKey={selectionFeedbackKey}
                        onSelectSize={(size) => {
                          triggerSelectionFeedback(`size:${size}`);
                          setSelectedSize(size);
                          setFlavorSearch("");
                          setConfirmedHalves((current) => ({
                            ...current,
                            flavor1: true,
                          }));
                          setOpenGlobalEditor(null);
                          setActiveStep("observation");
                          requestSingleProgressScroll(
                            borderChoices.length > 0 ? "border" : "observation",
                          );
                        }}
                        onSelectBorder={(key) => {
                          triggerSelectionFeedback(`border:${key}`);
                          setBorderKey((current) =>
                            current === key ? null : key,
                          );
                          setOpenGlobalEditor(null);
                          setActiveStep("observation");
                          requestSingleProgressScroll("observation");
                        }}
                        onToggleAddon={
                          visualAddonsArePreview
                            ? togglePreviewComplement
                            : toggleComplement
                        }
                        onAddonQuantityChange={
                          visualAddonsArePreview
                            ? changePreviewComplementQuantity
                            : changeComplementQuantity
                        }
                        onToggleRemoval={(ingredient) =>
                          toggleRemovedIngredient("flavor1", ingredient)
                        }
                        onObservationChange={changeObservation}
                        onEditSection={setOpenGlobalEditor}
                        onConcludeEditSection={() => setOpenGlobalEditor(null)}
                      />
                    )}

                    {showDoublePizzaSheet && (
                      <PizzaDoubleCustomizationSheet
                        editActions={isEditing ? editActions : undefined}
                        imageUrl={pizzaDoisSaboresImage}
                        expandedFlavorChoice={expandDoubleFlavorChoice}
                        editing={isEditing}
                        helpControl={helpControl}
                        footerHelpControl={footerHelpControl}
                        onClose={
                          isEditing ? onBackToList : () => requestExit(onClose)
                        }
                        typeRef={typeRef}
                        sizeRef={sizeRef}
                        firstFlavorRef={firstFlavorRef}
                        secondFlavorRef={secondFlavorRef}
                        borderRef={borderRef}
                        addonsRef={addonsRef}
                        observationRef={observationRef}
                        selectedKind={selectedFlavorKind}
                        allowedSizes={allowedSizes}
                        selectedSize={selectedSize}
                        flavor1={flavor1}
                        flavor2={flavor2}
                        flavor1Key={flavor1Key}
                        flavor2Key={flavor2Key}
                        flavor1Confirmed={confirmedHalves.flavor1}
                        flavor2Confirmed={confirmedHalves.flavor2}
                        filteredFlavors={filteredFlavors}
                        flavorSearch={flavorSearch}
                        borderChoices={borderChoices}
                        selectedBorderKey={borderKey}
                        suggestedTotal={
                          focusedDirectFooterOpen
                            ? undefined
                            : doubleSuggestedTotal
                        }
                        optionalChoicesUnlocked={doubleOptionalChoicesUnlocked}
                        half1AddonGroups={visualHalf1ComplementGroups}
                        half2AddonGroups={visualHalf2ComplementGroups}
                        addonGroups={visualGlobalComplementGroups}
                        selectedComplements={visualSelectedComplements}
                        preview={visualAddonsArePreview}
                        flavor1RemovableIngredients={
                          flavor1RemovableIngredients
                        }
                        flavor2RemovableIngredients={
                          flavor2RemovableIngredients
                        }
                        removedIngredients={removedIngredients}
                        observation={observation}
                        feedbackKey={selectionFeedbackKey}
                        activeStep={activeStep}
                        firstHalfGuidanceActive={halfGuidanceKey === "flavor1"}
                        secondHalfGuidanceActive={halfGuidanceKey === "flavor2"}
                        observationGuidanceActive={observationGuidanceActive}
                        prefersReducedMotion={prefersReducedMotion}
                        onSelectKind={(kind) => {
                          triggerSelectionFeedback(`type:${kind}`);
                          setSelectedFlavorKind(kind);
                          setSelectedSize(null);
                          setBorderKey(null);
                          setFlavor1Key(null);
                          setFlavor2Key(null);
                          setConfirmedHalves({
                            flavor1: false,
                            flavor2: false,
                          });
                          setRemovedIngredients({ flavor1: [], flavor2: [] });
                          setFlavorSearch("");
                          setHalf1EditPending(false);
                          setHalf2EditPending(false);
                          runAfterSelectionFeedback(() => {
                            setOpenGlobalEditor(null);
                            setActiveStep("size");
                          });
                        }}
                        onSelectSize={(size) => {
                          triggerSelectionFeedback(`size:${size}`);
                          setSelectedSize(size);
                          setBorderKey(null);
                          setFlavorSearch("");
                          runAfterSelectionFeedback(() => {
                            setOpenGlobalEditor(null);
                            setActiveStep(
                              borderChoices.length > 0 ? "border" : "flavor1",
                            );
                            if (borderChoices.length === 0) {
                              triggerHalfGuidance("flavor1");
                            }
                          });
                        }}
                        onEditFlavor1={() => {
                          setFlavorSearch("");
                          setActiveStep("flavor1");
                        }}
                        onEditFlavor2={() => {
                          if (!flavor1) return;
                          setFlavorSearch("");
                          setActiveStep("flavor2");
                        }}
                        onSearchChange={setFlavorSearch}
                        onSelectFlavor1={(key) => {
                          const sameFlavor = flavor1Key === key;
                          triggerSelectionFeedback(`flavor1:${key}`);
                          setFlavor1Key(key);
                          setHalf1EditPending(false);
                          if (flavor2Key === key) setFlavor2Key(null);
                          setConfirmedHalves((current) => ({
                            flavor1: false,
                            flavor2:
                              flavor2Key === key ? false : current.flavor2,
                          }));
                          setRemovedIngredients((current) => ({
                            flavor1: sameFlavor ? current.flavor1 : [],
                            flavor2: flavor2Key === key ? [] : current.flavor2,
                          }));
                          if (!sameFlavor) {
                            clearComplementSelectionsForGroups(
                              visualHalf1ComplementGroups,
                            );
                          }
                          if (flavor2Key === key) {
                            clearComplementSelectionsForGroups(
                              visualHalf2ComplementGroups,
                            );
                          }
                          setFlavorSearch("");
                          runAfterSelectionFeedback(() => {
                            setActiveStep("flavor1Adjust");
                          });
                        }}
                        onSelectFlavor2={(key) => {
                          const selectedFlavor = compatibleFlavors.find(
                            (flavor) => getPizzaKey(flavor) === key,
                          );
                          if (
                            !arePizzaFlavorsCompatible(flavor1, selectedFlavor)
                          ) {
                            return;
                          }
                          const sameFlavor = flavor2Key === key;
                          triggerSelectionFeedback(`flavor2:${key}`);
                          setFlavor2Key(key);
                          setHalf2EditPending(false);
                          setConfirmedHalves((current) => ({
                            ...current,
                            flavor2: false,
                          }));
                          setRemovedIngredients((current) => ({
                            ...current,
                            flavor2: sameFlavor ? current.flavor2 : [],
                          }));
                          if (!sameFlavor) {
                            clearComplementSelectionsForGroups(
                              visualHalf2ComplementGroups,
                            );
                          }
                          setFlavorSearch("");
                          runAfterSelectionFeedback(() => {
                            setActiveStep("flavor2Adjust");
                          });
                        }}
                        onSelectBorder={(key) => {
                          triggerSelectionFeedback(`border:${key}`);
                          setBorderKey((current) =>
                            current === key ? null : key,
                          );
                          runAfterSelectionFeedback(() => {
                            setOpenGlobalEditor(null);
                            if (!flavor1 || !confirmedHalves.flavor1) {
                              setActiveStep("flavor1");
                              triggerHalfGuidance("flavor1");
                              return;
                            }
                            if (!flavor2 || !confirmedHalves.flavor2) {
                              setActiveStep("flavor2");
                              return;
                            }
                            setActiveStep(
                              visualGlobalComplementGroups.length === 0
                                ? "observation"
                                : "addons",
                            );
                          });
                        }}
                        onEditGlobals={() => {
                          setOpenGlobalEditor(null);
                          setActiveStep("type");
                        }}
                        onConfirmFlavor1={confirmHalf1}
                        onConfirmFlavor2={confirmHalf2}
                        onToggleAddon={
                          visualAddonsArePreview
                            ? togglePreviewComplement
                            : toggleComplement
                        }
                        onAddonQuantityChange={
                          visualAddonsArePreview
                            ? changePreviewComplementQuantity
                            : changeComplementQuantity
                        }
                        onToggleRemoval={toggleRemovedIngredient}
                        onObservationChange={changeObservation}
                      />
                    )}

                    {mode === "double" &&
                      !showDoublePizzaSheet &&
                      (!selectedFlavorKind || openGlobalEditor === "type") && (
                        <PizzaTypeStep
                          refTarget={typeRef}
                          selectedKind={selectedFlavorKind}
                          feedbackKey={selectionFeedbackKey}
                          presentation="intro"
                          onSelect={(kind) => {
                            triggerSelectionFeedback(`type:${kind}`);
                            setSelectedFlavorKind(kind);
                            setSelectedSize(null);
                            setBorderKey(null);
                            setConfirmedHalves({
                              flavor1: false,
                              flavor2: false,
                            });
                            setFlavorSearch("");
                            setHalf1EditPending(false);
                            setHalf2EditPending(false);
                            if (
                              flavor1 &&
                              getPizzaFlavorKind(flavor1) !== kind
                            ) {
                              setFlavor1Key(null);
                            }
                            if (
                              flavor2 &&
                              getPizzaFlavorKind(flavor2) !== kind
                            ) {
                              setFlavor2Key(null);
                            }
                            runAfterSelectionFeedback(() => {
                              setOpenGlobalEditor("size");
                              setActiveStep("size");
                            });
                          }}
                        />
                      )}

                    {mode === "double" &&
                      !showDoublePizzaSheet &&
                      selectedFlavorKind &&
                      openGlobalEditor !== "type" && (
                        <CompactTypeSummary
                          kind={selectedFlavorKind}
                          onEdit={() => {
                            setOpenGlobalEditor("type");
                            setActiveStep("type");
                          }}
                        />
                      )}

                    {mode === "double" &&
                      !showDoublePizzaSheet &&
                      selectedFlavorKind &&
                      openGlobalEditor !== "size" && (
                        <CompactGlobalSettings
                          selectedSize={selectedSize}
                          className={
                            openGlobalEditor === "type" ? "mt-2.5" : "mt-0"
                          }
                          onOpenSize={() => {
                            setActiveStep("size");
                            setOpenGlobalEditor("size");
                          }}
                        />
                      )}

                    {mode === "double" &&
                      !showDoublePizzaSheet &&
                      selectedFlavorKind &&
                      (openGlobalEditor === "size" ||
                        (activeStep === "size" && !selectedSize)) &&
                      activeStep !== "type" && (
                        <PizzaSizeStep
                          refTarget={sizeRef}
                          mode={mode}
                          allowedSizes={allowedSizes}
                          selectedSize={selectedSize}
                          feedbackKey={selectionFeedbackKey}
                          onSelect={(size) => {
                            triggerSelectionFeedback(`size:${size}`);
                            setSelectedSize(size);
                            if (size === "P") setFlavor2Key(null);
                            setBorderKey(null);
                            setFlavorSearch("");
                            runAfterSelectionFeedback(() => {
                              setOpenGlobalEditor(null);
                              if (mode === "double") {
                                if (!flavor1 || !confirmedHalves.flavor1) {
                                  setActiveStep(
                                    flavor1 ? "flavor1Adjust" : "flavor1",
                                  );
                                  triggerHalfGuidance("flavor1");
                                  return;
                                }
                                if (!flavor2 || !confirmedHalves.flavor2) {
                                  setActiveStep(
                                    flavor2 ? "flavor2Adjust" : "flavor2",
                                  );
                                  return;
                                }
                                setActiveStep(
                                  borderChoices.length > 0
                                    ? "border"
                                    : visualGlobalComplementGroups.length > 0
                                      ? "addons"
                                      : "observation",
                                );
                                return;
                              }
                              setActiveStep(
                                flavor1 && borderChoices.length > 0
                                  ? "border"
                                  : flavor1
                                    ? "observation"
                                    : "flavor1",
                              );
                            });
                          }}
                        />
                      )}

                    {mode === "double" &&
                      !showDoublePizzaSheet &&
                      selectedSize &&
                      selectedFlavorKind &&
                      showHalfTabs && (
                        <PizzaHalvesStage
                          activeHalf={activeHalf}
                          choosingHalf={
                            activeStep === "flavor1"
                              ? "flavor1"
                              : activeStep === "flavor2"
                                ? "flavor2"
                                : null
                          }
                          flavor1Name={flavor1?.name}
                          flavor2Name={flavor2?.name}
                          flavor1Confirmed={confirmedHalves.flavor1}
                          flavor2Confirmed={confirmedHalves.flavor2}
                          flavor1EditPending={half1EditPending}
                          flavor2EditPending={half2EditPending}
                          half2Unlocked={half2Unlocked}
                          guidanceHalf={halfGuidanceKey}
                          searchValue={flavorSearch}
                          onSearchChange={setFlavorSearch}
                          onSelectFlavor1={() => {
                            setFlavorSearch("");
                            if (confirmedHalves.flavor1) {
                              setHalf1EditPending(true);
                            }
                            setHalf2EditPending(false);
                            setActiveStep(
                              activeHalf === "flavor1" && flavor1
                                ? "flavor1"
                                : flavor1
                                  ? "flavor1Adjust"
                                  : "flavor1",
                            );
                          }}
                          onSelectFlavor2={() => {
                            if (!half2Unlocked) return;
                            setFlavorSearch("");
                            setHalf1EditPending(false);
                            if (confirmedHalves.flavor2) {
                              setHalf2EditPending(true);
                            }
                            setActiveStep(
                              activeHalf === "flavor2" && flavor2
                                ? "flavor2"
                                : flavor2
                                  ? "flavor2Adjust"
                                  : "flavor2",
                            );
                          }}
                        >
                          {activeHalf === "flavor1" ? (
                            activeStep === "flavor1" || !flavor1 ? (
                              <FlavorStep
                                refTarget={firstFlavorRef}
                                title="Metade 1"
                                searchLabel="Metade 1"
                                hint="Escolha o sabor da primeira metade."
                                flavors={filteredFlavors}
                                selectedKey={flavor1Key}
                                selectedSize={selectedSize}
                                searchValue={flavorSearch}
                                onSearchChange={setFlavorSearch}
                                hideSearchHeader
                                onSelect={(key) => {
                                  const sameFlavor = flavor1Key === key;
                                  setFlavor1Key(key);
                                  setHalf1EditPending(false);
                                  if (flavor2Key === key) setFlavor2Key(null);
                                  setConfirmedHalves((current) => ({
                                    flavor1: false,
                                    flavor2:
                                      flavor2Key === key
                                        ? false
                                        : current.flavor2,
                                  }));
                                  setRemovedIngredients((current) => ({
                                    flavor1: sameFlavor ? current.flavor1 : [],
                                    flavor2:
                                      flavor2Key === key ? [] : current.flavor2,
                                  }));
                                  setFlavorSearch("");
                                  setActiveStep("flavor1Adjust");
                                }}
                              />
                            ) : (
                              <HalfAdjustmentStep
                                refTarget={firstFlavorRef}
                                ingredients={flavor1RemovableIngredients}
                                selected={removedIngredients.flavor1}
                                addonGroups={visualHalf1ComplementGroups}
                                selectedComplements={visualSelectedComplements}
                                preview={visualAddonsArePreview}
                                slot="flavor1"
                                editPending={half1EditPending}
                                onToggle={toggleRemovedIngredient}
                                onToggleComplement={
                                  visualAddonsArePreview
                                    ? togglePreviewComplement
                                    : toggleComplement
                                }
                                onQuantityChange={
                                  visualAddonsArePreview
                                    ? changePreviewComplementQuantity
                                    : changeComplementQuantity
                                }
                                onConfirm={confirmHalf1}
                                confirmLabel="Confirmar Metade 1"
                              />
                            )
                          ) : activeStep === "flavor2" || !flavor2 ? (
                            <FlavorStep
                              refTarget={secondFlavorRef}
                              title="Metade 2"
                              searchLabel="Metade 2"
                              hint="Escolha o sabor da segunda metade."
                              flavors={filteredFlavors.filter(
                                (flavor) => getPizzaKey(flavor) !== flavor1Key,
                              )}
                              selectedKey={flavor2Key}
                              selectedSize={selectedSize}
                              searchValue={flavorSearch}
                              onSearchChange={setFlavorSearch}
                              hideSearchHeader
                              onSelect={(key) => {
                                const selectedFlavor = compatibleFlavors.find(
                                  (flavor) => getPizzaKey(flavor) === key,
                                );
                                if (
                                  !arePizzaFlavorsCompatible(
                                    flavor1,
                                    selectedFlavor,
                                  )
                                ) {
                                  return;
                                }
                                const sameFlavor = flavor2Key === key;
                                setFlavor2Key(key);
                                setHalf2EditPending(false);
                                setConfirmedHalves((current) => ({
                                  ...current,
                                  flavor2: false,
                                }));
                                setRemovedIngredients((current) => ({
                                  ...current,
                                  flavor2: sameFlavor ? current.flavor2 : [],
                                }));
                                setFlavorSearch("");
                                setActiveStep("flavor2Adjust");
                              }}
                            />
                          ) : (
                            <HalfAdjustmentStep
                              refTarget={secondFlavorRef}
                              ingredients={flavor2RemovableIngredients}
                              selected={removedIngredients.flavor2}
                              addonGroups={visualHalf2ComplementGroups}
                              selectedComplements={visualSelectedComplements}
                              preview={visualAddonsArePreview}
                              slot="flavor2"
                              onToggle={toggleRemovedIngredient}
                              onToggleComplement={
                                visualAddonsArePreview
                                  ? togglePreviewComplement
                                  : toggleComplement
                              }
                              onQuantityChange={
                                visualAddonsArePreview
                                  ? changePreviewComplementQuantity
                                  : changeComplementQuantity
                              }
                              onConfirm={confirmHalf2}
                              confirmLabel="Confirmar Metade 2"
                            />
                          )}
                        </PizzaHalvesStage>
                      )}

                    {mode === "single" &&
                      selectedSize &&
                      !showSinglePizzaSheet &&
                      (activeStep === "flavor1" || !flavor1 ? (
                        <FlavorStep
                          refTarget={firstFlavorRef}
                          title="Metade 1"
                          searchLabel="Sabor 1"
                          hint="Escolha o sabor da primeira metade."
                          flavors={filteredFlavors}
                          selectedKey={flavor1Key}
                          selectedSize={selectedSize}
                          searchValue={flavorSearch}
                          onSearchChange={setFlavorSearch}
                          onSelect={(key) => {
                            const sameFlavor = flavor1Key === key;
                            setFlavor1Key(key);
                            if (flavor2Key === key) setFlavor2Key(null);
                            setConfirmedHalves((current) => ({
                              flavor1: false,
                              flavor2:
                                flavor2Key === key ? false : current.flavor2,
                            }));
                            setRemovedIngredients((current) => ({
                              flavor1: sameFlavor ? current.flavor1 : [],
                              flavor2:
                                flavor2Key === key ? [] : current.flavor2,
                            }));
                            setFlavorSearch("");
                            setActiveStep("flavor1Adjust");
                          }}
                        />
                      ) : activeStep === "flavor1Adjust" ? (
                        <HalfAdjustmentStep
                          refTarget={firstFlavorRef}
                          ingredients={flavor1RemovableIngredients}
                          selected={removedIngredients.flavor1}
                          addonGroups={visualHalf1ComplementGroups}
                          selectedComplements={visualSelectedComplements}
                          preview={visualAddonsArePreview}
                          slot="flavor1"
                          editPending={half1EditPending}
                          onToggle={toggleRemovedIngredient}
                          onToggleComplement={
                            visualAddonsArePreview
                              ? togglePreviewComplement
                              : toggleComplement
                          }
                          onQuantityChange={
                            visualAddonsArePreview
                              ? changePreviewComplementQuantity
                              : changeComplementQuantity
                          }
                          onConfirm={confirmHalf1}
                          confirmLabel="Confirmar sabor"
                        />
                      ) : null)}

                    {!showDoublePizzaSheet && showConfirmedHalvesContext && (
                      <ConfirmedHalvesContext
                        flavor1Name={flavor1?.name}
                        flavor2Name={flavor2?.name}
                        flavor1Details={buildConfirmedHalfDetails(
                          removedIngredients.flavor1.length,
                          half1ComplementSummary,
                        )}
                        flavor2Details={buildConfirmedHalfDetails(
                          removedIngredients.flavor2.length,
                          half2ComplementSummary,
                        )}
                        onEditFlavor1={() => jumpTo("flavor1Adjust")}
                        onEditFlavor2={() => jumpTo("flavor2Adjust")}
                      />
                    )}

                    {mode !== "single" &&
                      !showDoublePizzaSheet &&
                      canShowBorderControl &&
                      activeStep !== "border" &&
                      openGlobalEditor !== "border" && (
                        <div className="mt-2">
                          <CompactSettingRow
                            label="Borda"
                            value={selectedBorder?.name ?? "Escolher"}
                            onClick={() => {
                              setOpenGlobalEditor("border");
                              setActiveStep("border");
                            }}
                          />
                        </div>
                      )}

                    {mode !== "single" &&
                      !showDoublePizzaSheet &&
                      (activeStep === "border" ||
                        openGlobalEditor === "border") &&
                      borderChoices.length > 0 && (
                        <BorderStep
                          refTarget={borderRef}
                          choices={borderChoices}
                          selectedKey={borderKey}
                          feedbackKey={selectionFeedbackKey}
                          onSelect={(key) => {
                            triggerSelectionFeedback(`border:${key}`);
                            setBorderKey((current) =>
                              current === key ? null : key,
                            );
                            runAfterSelectionFeedback(() => {
                              setOpenGlobalEditor(null);
                              setActiveStep(
                                visualGlobalComplementGroups.length === 0
                                  ? "observation"
                                  : "addons",
                              );
                              setSummaryExpanded(true);
                            });
                          }}
                        />
                      )}

                    {canRenderGlobalAddons &&
                      mode !== "single" &&
                      !showDoublePizzaSheet &&
                      (activeStep === "addons" ||
                        openGlobalEditor === "addons") && (
                        <>
                          <AddonsStep
                            refTarget={addonsRef}
                            title="Adicionais"
                            groups={visualGlobalComplementGroups}
                            selected={visualSelectedComplements}
                            preview={visualAddonsArePreview}
                            showGroupTitles={false}
                            onToggle={
                              visualAddonsArePreview
                                ? togglePreviewComplement
                                : toggleComplement
                            }
                            onQuantityChange={
                              visualAddonsArePreview
                                ? changePreviewComplementQuantity
                                : changeComplementQuantity
                            }
                          />
                        </>
                      )}

                    {mode !== "single" &&
                      !showDoublePizzaSheet &&
                      activeStep === "observation" &&
                      openGlobalEditor !== "observation" && (
                        <ObservationSummaryStep
                          refTarget={observationRef}
                          buttonRef={observationSummaryButtonRef}
                          value={observation}
                          onOpen={() => setOpenGlobalEditor("observation")}
                        />
                      )}

                    {mode !== "single" &&
                      !showDoublePizzaSheet &&
                      openGlobalEditor === "observation" && (
                        <ObservationStep
                          refTarget={observationRef}
                          value={observation}
                          expanded={observationExpanded}
                          onChange={changeObservation}
                          onExpandedChange={setObservationExpanded}
                          onClose={concludeObservation}
                        />
                      )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {finalizationOpen || focusedDirectFooterOpen ? (
              (showQuantity || primaryCtaEnabled) && (
                <footer
                  ref={directFooterRef}
                  data-catalog-bottom-dock="pizza"
                  className={catalogItemDockClassName}
                >
                  <CatalogActionBar
                    helpControl={footerHelpControl}
                    quantity={
                      showQuantity && (
                        <CatalogItemQuantity
                          name="pizza"
                          quantity={quantity}
                          onChange={changeQuantity}
                        />
                      )
                    }
                  >
                    {primaryCtaEnabled ? (
                      <div
                        data-catalog-dock-action-group
                        className="flex min-w-min flex-1"
                      >
                        <Button
                          className={catalogPrimaryActionClassName}
                          onClick={handlePrimaryAction}
                          aria-label={
                            canAdd && reviewTotal !== undefined
                              ? `${isEditing ? editActionLabel : "Incluir"} · R$ ${formatPizzaPrice(reviewTotal)}`
                              : undefined
                          }
                        >
                          {canAdd && reviewTotal !== undefined ? (
                            mode === "single" ? (
                              <PizzaPriceFeedbackValue
                                total={reviewTotal}
                                feedbackValue={reviewComplementTotal}
                                feedbackMultiplier={quantity}
                                prefersReducedMotion={prefersReducedMotion}
                                idleLabel={
                                  <CatalogActionLabel
                                    label={
                                      isEditing ? editActionLabel : "Incluir ·"
                                    }
                                  />
                                }
                                inline
                              />
                            ) : (
                              <span
                                className={catalogPricedActionContentClassName}
                              >
                                <CatalogActionLabel
                                  label={
                                    isEditing ? editActionLabel : "Incluir ·"
                                  }
                                />
                                <span className={catalogActionMoneyClassName}>
                                  R$ {formatPizzaPrice(reviewTotal)}
                                </span>
                              </span>
                            )
                          ) : (
                            primaryCtaLabel
                          )}
                        </Button>
                      </div>
                    ) : null}
                  </CatalogActionBar>
                </footer>
              )
            ) : mode === "single" || showDoublePizzaSheet ? null : (
              <footer
                data-catalog-bottom-dock="pizza"
                className="shrink-0 border-t border-[#6f7429] bg-[#626a2d] px-[7.8px] pb-[calc(env(safe-area-inset-bottom)+0.55rem)] pt-2 text-white dark:border-border/60"
              >
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (completion.complete) setSummaryExpanded(true);
                    }}
                    className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-[14px] px-3 py-1.5 text-left text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/55"
                    aria-expanded={finalizationOpen}
                    aria-disabled={!completion.complete}
                  >
                    <span className="flex min-w-0 flex-col leading-tight">
                      <span className="text-[length:var(--catalog-text-sm)] font-extrabold">
                        Pizza Atual
                      </span>
                      <span className="truncate text-[length:var(--catalog-text-sm)] font-semibold text-white/78">
                        {summaryFooterStatus}
                      </span>
                    </span>
                    <ChevronDownIcon className="h-4 w-4 shrink-0" />
                  </button>
                  {footerHelpControl}
                </div>
              </footer>
            )}
            {(finalizationOpen || focusedDirectFooterOpen
              ? !(showQuantity || primaryCtaEnabled)
              : mode === "single" || showDoublePizzaSheet
                ? mode === "single" || doubleSuggestedTotal === undefined
                : false) && floatingHelpControl}
          </motion.section>
          {exitConfirmationOpen && (
            <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/35 px-5">
              <div
                data-catalog-blocks-help="true"
                role="dialog"
                aria-modal="true"
                aria-labelledby="pizza-exit-title"
                className="w-full max-w-[340px] rounded-[18px] bg-[#fbfaf7] p-4 text-[#191815] shadow-2xl dark:bg-card dark:text-card-foreground"
              >
                <h3
                  id="pizza-exit-title"
                  className="text-[length:var(--catalog-text-title)] font-extrabold"
                >
                  Sair da montagem?
                </h3>
                <p className="mt-1 text-[length:var(--catalog-text-sm)] font-medium text-[#716c60] dark:text-muted-foreground">
                  As escolhas feitas serão descartadas.
                </p>
                <div className="mt-4 grid gap-2">
                  <Button
                    type="button"
                    className="h-10 rounded-[13px] text-[length:var(--catalog-text-sm)] font-extrabold"
                    onClick={() => {
                      pendingExitActionRef.current = null;
                      setExitConfirmationOpen(false);
                    }}
                  >
                    Continuar montando
                  </Button>
                  <button
                    type="button"
                    onClick={confirmExit}
                    className="h-10 rounded-[13px] border border-[#e0d7c9] text-[length:var(--catalog-text-sm)] font-extrabold text-[#716c60] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 dark:border-border/50 dark:text-muted-foreground"
                  >
                    Sair da montagem
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </AnimatePresence>
  );
}

function StepShell({
  refTarget,
  children,
  muted = false,
}: {
  refTarget?: RefObject<HTMLDivElement | null>;
  children: ReactNode;
  muted?: boolean;
}) {
  return (
    <section
      ref={refTarget}
      className={`mt-3 rounded-[14px] border border-[#e5e2dc] bg-white p-3 transition-opacity dark:border-border/40 dark:bg-background/55 ${
        muted ? "opacity-55" : ""
      }`}
    >
      {children}
    </section>
  );
}

function SelectionSquare({
  active,
  disabled = false,
}: {
  active: boolean;
  disabled?: boolean;
}) {
  return <CatalogChoiceMarker active={active} disabled={disabled} />;
}

function CompactTypeSummary({
  kind,
  onEdit,
}: {
  kind: PizzaFlavorKind;
  onEdit: () => void;
}) {
  return (
    <div className="mb-2">
      <CompactSettingRow
        label="Tipo"
        value={pizzaFlavorKindLabels[kind]}
        onClick={onEdit}
      />
    </div>
  );
}

function CompactGlobalSettings({
  selectedSize,
  className = "mt-0",
  onOpenSize,
}: {
  selectedSize: PizzaSize | null;
  className?: string;
  onOpenSize: () => void;
}) {
  return (
    <div className={`${className} grid gap-2`}>
      <CompactSettingRow
        label="Tamanho"
        value={formatCompactSize(selectedSize)}
        onClick={onOpenSize}
      />
    </div>
  );
}

function PizzaSingleProductHero({
  flavor,
  nameContext,
  heroImageUrl,
  onClose,
  showClose = true,
  helpControl,
}: {
  flavor: PizzaFlavorChoice;
  nameContext: PizzaNameContext;
  heroImageUrl?: string;
  onClose: () => void;
  showClose?: boolean;
  helpControl?: ReactNode;
}) {
  const imageUrl = heroImageUrl || flavor.imageUrl;
  return (
    <section className="overflow-hidden bg-[#fffdfa] dark:bg-[#181814]">
      <div className="relative h-[232px] overflow-hidden bg-[#f3eadf] dark:bg-[#1b1713]">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={flavor.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[#fde5d6] dark:bg-[var(--card)]">
            <span className="font-serif text-[72px] font-bold text-[#6a742b] dark:text-[#cbd8a8]">
              A
            </span>
          </div>
        )}
        {showClose && (
          <CatalogHeroCloseButton
            onClose={onClose}
            ariaLabel="Fechar ficha da pizza"
            helpControl={helpControl}
          />
        )}
      </div>
      <div className="border-b border-[#ddd4c6] px-4 pb-3 pt-3 dark:border-[var(--catalog-divider)]">
        <h3 className={catalogSheetTitleClassName}>
          {pizzaDisplayName(flavor.name, nameContext)}
        </h3>
        {flavor.description && (
          <p
            className={`mt-1 ${catalogReadingTextClassName} font-medium ${catalogProductDescriptionToneClassName}`}
          >
            {flavor.description}
          </p>
        )}
      </div>
    </section>
  );
}

function PizzaSingleCustomizationSheet({
  editActions,
  flavor,
  nameContext,
  heroImageUrl,
  helpControl,
  onClose,
  editing,
  prefersReducedMotion,
  observationGuidanceActive,
  editSection,
  sizeRef,
  borderRef,
  addonsRef,
  observationRef,
  allowedSizes,
  selectedSize,
  sizePrices,
  borderChoices,
  selectedBorderKey,
  optionalChoicesUnlocked,
  addonGroups,
  selectedComplements,
  preview,
  removableIngredients,
  removedIngredients,
  observation,
  feedbackKey,
  onSelectSize,
  onSelectBorder,
  onToggleAddon,
  onAddonQuantityChange,
  onToggleRemoval,
  onObservationChange,
  onEditSection,
  onConcludeEditSection,
}: {
  editActions?: ReactNode;
  flavor: PizzaFlavorChoice;
  nameContext: PizzaNameContext;
  heroImageUrl?: string;
  helpControl?: ReactNode;
  onClose: () => void;
  editing: boolean;
  prefersReducedMotion: boolean;
  observationGuidanceActive: boolean;
  editSection: PizzaSingleEditSection | null;
  sizeRef: RefObject<HTMLDivElement | null>;
  borderRef: RefObject<HTMLDivElement | null>;
  addonsRef: RefObject<HTMLDivElement | null>;
  observationRef: RefObject<HTMLDivElement | null>;
  allowedSizes: PizzaSize[];
  selectedSize: PizzaSize | null;
  sizePrices: Partial<Record<PizzaSize, number>>;
  borderChoices: PizzaBorderChoice[];
  selectedBorderKey: string | null;
  optionalChoicesUnlocked: boolean;
  addonGroups: ScopedPizzaComplementGroup[];
  selectedComplements: Record<string, number>;
  preview: boolean;
  removableIngredients: string[];
  removedIngredients: string[];
  observation: string;
  feedbackKey: string | null;
  onSelectSize: (size: PizzaSize) => void;
  onSelectBorder: (key: string) => void;
  onToggleAddon: (
    item: ScopedPizzaComplementItem,
    group: ScopedPizzaComplementGroup,
  ) => void;
  onAddonQuantityChange: (
    item: ScopedPizzaComplementItem,
    group: ScopedPizzaComplementGroup,
    quantity: number,
  ) => void;
  onToggleRemoval: (ingredient: string) => void;
  onObservationChange: (value: string) => void;
  onEditSection: (section: PizzaSingleEditSection) => void;
  onConcludeEditSection: () => void;
}) {
  const selectedBorder = borderChoices.find(
    (choice) => choice.key === selectedBorderKey,
  );
  const selectedAddons = addonGroups.flatMap((group) =>
    group.items.flatMap((item) => {
      const key = getCustomizationKey(item);
      const quantity = key ? (selectedComplements[key] ?? 0) : 0;
      if (quantity <= 0) return [];
      return [
        quantity > 1
          ? `${formatItemQuantity(quantity)} ${item.name}`
          : item.name,
      ];
    }),
  );
  const removalSummary = removedIngredients
    .map(formatPizzaRemovalOptionLabel)
    .join(" · ");

  return (
    <div className="-mx-[7.8px] overflow-x-hidden bg-[#fffdfa] dark:bg-[#181814]">
      <PizzaSingleProductHero
        flavor={flavor}
        nameContext={nameContext}
        heroImageUrl={heroImageUrl}
        helpControl={helpControl}
        onClose={onClose}
        showClose={!editing}
      />
      <div
        className={`px-4 pt-3 ${
          optionalChoicesUnlocked
            ? "pb-[calc(env(safe-area-inset-bottom)+88px)]"
            : "pb-4"
        }`}
      >
        {editActions && <div className="mb-3">{editActions}</div>}
        {editing ? (
          <>
            <PizzaSingleEditStage
              title="Tamanho"
              summary={
                selectedSize ? formatCompactSize(selectedSize) : "Escolher"
              }
              expanded={editSection === "size"}
              prefersReducedMotion={prefersReducedMotion}
              onEdit={() => onEditSection("size")}
              onConclude={onConcludeEditSection}
              autoConclude
            >
              <PizzaSingleSizeSection
                refTarget={sizeRef}
                allowedSizes={allowedSizes}
                selectedSize={selectedSize}
                sizePrices={sizePrices}
                feedbackKey={feedbackKey}
                onSelect={onSelectSize}
              />
            </PizzaSingleEditStage>

            {borderChoices.length > 0 && (
              <PizzaSingleDivider>
                <PizzaSingleEditStage
                  title="Borda"
                  summary={selectedBorder?.name ?? "Opcional"}
                  expanded={editSection === "border"}
                  prefersReducedMotion={prefersReducedMotion}
                  onEdit={() => onEditSection("border")}
                  onConclude={onConcludeEditSection}
                  autoConclude
                  optional
                >
                  <PizzaSingleBorderSection
                    refTarget={borderRef}
                    choices={borderChoices}
                    selectedKey={selectedBorderKey}
                    feedbackKey={feedbackKey}
                    onSelect={onSelectBorder}
                  />
                </PizzaSingleEditStage>
              </PizzaSingleDivider>
            )}

            {addonGroups.length > 0 && (
              <PizzaSingleDivider>
                <PizzaSingleEditStage
                  title="Adicionais"
                  summary={selectedAddons.join(" · ") || "Sem adicionais"}
                  expanded={editSection === "addons"}
                  prefersReducedMotion={prefersReducedMotion}
                  onEdit={() => onEditSection("addons")}
                  onConclude={onConcludeEditSection}
                  optional
                >
                  <PizzaSingleAddonsSection
                    refTarget={addonsRef}
                    groups={addonGroups}
                    selected={selectedComplements}
                    preview={preview}
                    onToggle={onToggleAddon}
                    onQuantityChange={onAddonQuantityChange}
                  />
                </PizzaSingleEditStage>
              </PizzaSingleDivider>
            )}

            {removableIngredients.length > 0 && (
              <PizzaSingleDivider>
                <PizzaSingleEditStage
                  title="Quer tirar algo?"
                  summary={removalSummary || "Sem retiradas"}
                  expanded={editSection === "removals"}
                  prefersReducedMotion={prefersReducedMotion}
                  onEdit={() => onEditSection("removals")}
                  onConclude={onConcludeEditSection}
                  optional
                >
                  <PizzaSingleRemovalSection
                    ingredients={removableIngredients}
                    selected={removedIngredients}
                    onToggle={onToggleRemoval}
                  />
                </PizzaSingleEditStage>
              </PizzaSingleDivider>
            )}

            <PizzaSingleDivider>
              <PizzaSingleEditStage
                title="Observação"
                summary={formatFinalObservationLine(observation)}
                expanded={editSection === "observation"}
                prefersReducedMotion={prefersReducedMotion}
                onEdit={() => onEditSection("observation")}
                onConclude={onConcludeEditSection}
                optional
              >
                <PizzaSingleObservationSection
                  refTarget={observationRef}
                  value={observation}
                  onChange={onObservationChange}
                />
              </PizzaSingleEditStage>
            </PizzaSingleDivider>
          </>
        ) : (
          <>
            <PizzaSingleSizeSection
              refTarget={sizeRef}
              allowedSizes={allowedSizes}
              selectedSize={selectedSize}
              sizePrices={sizePrices}
              feedbackKey={feedbackKey}
              onSelect={onSelectSize}
            />
            {borderChoices.length > 0 && (
              <PizzaSingleDivider>
                <PizzaSingleBorderSection
                  refTarget={borderRef}
                  choices={borderChoices}
                  selectedKey={selectedBorderKey}
                  feedbackKey={feedbackKey}
                  onSelect={onSelectBorder}
                />
              </PizzaSingleDivider>
            )}
            {!optionalChoicesUnlocked && (
              <PizzaSingleInactiveOptionsPreview
                hasAddons={addonGroups.length > 0}
                hasRemovals={removableIngredients.length > 0}
              />
            )}
            {optionalChoicesUnlocked && (
              <div>
                {addonGroups.length > 0 && (
                  <PizzaSingleDivider>
                    <PizzaSingleAddonsSection
                      refTarget={addonsRef}
                      groups={addonGroups}
                      selected={selectedComplements}
                      preview={preview}
                      onToggle={onToggleAddon}
                      onQuantityChange={onAddonQuantityChange}
                    />
                  </PizzaSingleDivider>
                )}
                {removableIngredients.length > 0 && (
                  <PizzaSingleDivider>
                    <PizzaSingleRemovalSection
                      ingredients={removableIngredients}
                      selected={removedIngredients}
                      onToggle={onToggleRemoval}
                    />
                  </PizzaSingleDivider>
                )}
                <PizzaSingleDivider>
                  <PizzaSingleObservationSection
                    refTarget={observationRef}
                    value={observation}
                    onChange={onObservationChange}
                    guidanceActive={observationGuidanceActive}
                    prefersReducedMotion={prefersReducedMotion}
                  />
                </PizzaSingleDivider>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function PizzaDoubleCustomizationSheet({
  editActions,
  expandedFlavorChoice,
  imageUrl,
  editing,
  helpControl,
  footerHelpControl,
  onClose,
  typeRef,
  sizeRef,
  firstFlavorRef,
  secondFlavorRef,
  borderRef,
  addonsRef,
  observationRef,
  selectedKind,
  allowedSizes,
  selectedSize,
  flavor1,
  flavor2,
  flavor1Key,
  flavor2Key,
  flavor1Confirmed,
  flavor2Confirmed,
  filteredFlavors,
  flavorSearch,
  borderChoices,
  selectedBorderKey,
  suggestedTotal,
  optionalChoicesUnlocked,
  half1AddonGroups,
  half2AddonGroups,
  addonGroups,
  selectedComplements,
  preview,
  flavor1RemovableIngredients,
  flavor2RemovableIngredients,
  removedIngredients,
  observation,
  feedbackKey,
  activeStep,
  firstHalfGuidanceActive,
  secondHalfGuidanceActive,
  observationGuidanceActive,
  prefersReducedMotion,
  onSelectKind,
  onSelectSize,
  onEditFlavor1,
  onEditFlavor2,
  onSearchChange,
  onSelectFlavor1,
  onSelectFlavor2,
  onSelectBorder,
  onEditGlobals,
  onConfirmFlavor1,
  onConfirmFlavor2,
  onToggleAddon,
  onAddonQuantityChange,
  onToggleRemoval,
  onObservationChange,
}: {
  editActions?: ReactNode;
  expandedFlavorChoice: boolean;
  imageUrl: string;
  editing: boolean;
  helpControl?: ReactNode;
  footerHelpControl?: ReactNode;
  onClose: () => void;
  typeRef: RefObject<HTMLDivElement | null>;
  sizeRef: RefObject<HTMLDivElement | null>;
  firstFlavorRef: RefObject<HTMLDivElement | null>;
  secondFlavorRef: RefObject<HTMLDivElement | null>;
  borderRef: RefObject<HTMLDivElement | null>;
  addonsRef: RefObject<HTMLDivElement | null>;
  observationRef: RefObject<HTMLDivElement | null>;
  selectedKind: PizzaFlavorKind | null;
  allowedSizes: PizzaSize[];
  selectedSize: PizzaSize | null;
  flavor1?: PizzaFlavorChoice;
  flavor2?: PizzaFlavorChoice;
  flavor1Key: string | null;
  flavor2Key: string | null;
  flavor1Confirmed: boolean;
  flavor2Confirmed: boolean;
  filteredFlavors: PizzaFlavorChoice[];
  flavorSearch: string;
  borderChoices: PizzaBorderChoice[];
  selectedBorderKey: string | null;
  suggestedTotal?: number;
  optionalChoicesUnlocked: boolean;
  half1AddonGroups: ScopedPizzaComplementGroup[];
  half2AddonGroups: ScopedPizzaComplementGroup[];
  addonGroups: ScopedPizzaComplementGroup[];
  selectedComplements: Record<string, number>;
  preview: boolean;
  flavor1RemovableIngredients: string[];
  flavor2RemovableIngredients: string[];
  removedIngredients: Record<"flavor1" | "flavor2", string[]>;
  observation: string;
  feedbackKey: string | null;
  activeStep: PizzaActiveStep;
  firstHalfGuidanceActive: boolean;
  secondHalfGuidanceActive: boolean;
  observationGuidanceActive: boolean;
  prefersReducedMotion: boolean;
  onSelectKind: (kind: PizzaFlavorKind) => void;
  onSelectSize: (size: PizzaSize) => void;
  onEditFlavor1: () => void;
  onEditFlavor2: () => void;
  onSearchChange: (value: string) => void;
  onSelectFlavor1: (key: string) => void;
  onSelectFlavor2: (key: string) => void;
  onSelectBorder: (key: string) => void;
  onEditGlobals: () => void;
  onConfirmFlavor1: () => void;
  onConfirmFlavor2: () => void;
  onToggleAddon: (
    item: ScopedPizzaComplementItem,
    group: ScopedPizzaComplementGroup,
  ) => void;
  onAddonQuantityChange: (
    item: ScopedPizzaComplementItem,
    group: ScopedPizzaComplementGroup,
    quantity: number,
  ) => void;
  onToggleRemoval: (slot: "flavor1" | "flavor2", ingredient: string) => void;
  onObservationChange: (value: string) => void;
}) {
  const flavor1Selected = Boolean(flavor1 && flavor1Key);
  const flavor2Selected = Boolean(flavor2 && flavor2Key);
  const flavor1Done = Boolean(flavor1Selected && flavor1Confirmed);
  const flavor2Done = Boolean(flavor2Selected && flavor2Confirmed);
  const canChooseBorder =
    borderChoices.length > 0 && Boolean(selectedKind && selectedSize);
  const canChooseFlavor1 = Boolean(selectedKind && selectedSize);
  const canChooseFlavor2 = Boolean(flavor1 && flavor1Key && flavor1Confirmed);
  const showCompactGlobals =
    Boolean(selectedKind && selectedSize) &&
    activeStep !== "type" &&
    activeStep !== "size" &&
    activeStep !== "border";
  const selectedBorder = borderChoices.find(
    (choice) => choice.key === selectedBorderKey,
  );
  const flavor2Options = filteredFlavors.filter(
    (flavor) => getPizzaKey(flavor) !== flavor1Key,
  );
  const contentBottomPadding = "pb-[calc(var(--pizza-overlay-inset,0px)+24px)]";
  const anchorPendingSecondHalf = !canChooseFlavor2 && !optionalChoicesUnlocked;
  const contentLayout = anchorPendingSecondHalf ? "flex flex-1 flex-col" : "";
  return (
    <div
      className={`-mx-[7.8px] flex flex-col overflow-x-hidden bg-[#fffdfa] dark:bg-[#181814] ${expandedFlavorChoice ? "min-h-0 flex-1" : "min-h-full"}`}
    >
      <PizzaDoubleProductHero
        reducedImageHeight={showCompactGlobals}
        illustrationImageUrl={imageUrl}
        helpControl={helpControl}
        flavor1={flavor1}
        flavor2={flavor2}
        flavor1Confirmed={flavor1Confirmed}
        flavor2Confirmed={flavor2Confirmed}
        onClose={onClose}
        showClose={!editing}
      />
      <div
        className={`px-4 pt-3 ${contentBottomPadding} ${
          expandedFlavorChoice ? "flex min-h-0 flex-1 flex-col" : contentLayout
        }`}
      >
        {editActions && <div className="mb-3">{editActions}</div>}
        {showCompactGlobals ? (
          <PizzaDoubleGlobalSummary
            selectedKind={selectedKind}
            selectedSize={selectedSize}
            selectedBorder={selectedBorder}
            onEdit={onEditGlobals}
          />
        ) : (
          <>
            <PizzaDoubleTypeSection
              refTarget={typeRef}
              selectedKind={selectedKind}
              feedbackKey={feedbackKey}
              onSelect={onSelectKind}
            />

            {selectedKind ? (
              <PizzaSingleDivider>
                <PizzaSingleSizeSection
                  refTarget={sizeRef}
                  allowedSizes={allowedSizes}
                  selectedSize={selectedSize}
                  sizePrices={{}}
                  feedbackKey={feedbackKey}
                  onSelect={onSelectSize}
                />
              </PizzaSingleDivider>
            ) : (
              <PizzaDoubleStandbySection
                title="Tamanho"
                description="Escolha salgada ou doce para continuar."
              />
            )}

            {borderChoices.length > 0 &&
              (canChooseBorder ? (
                <PizzaSingleDivider>
                  <PizzaSingleBorderSection
                    refTarget={borderRef}
                    choices={borderChoices}
                    selectedKey={selectedBorderKey}
                    feedbackKey={feedbackKey}
                    onSelect={onSelectBorder}
                  />
                </PizzaSingleDivider>
              ) : (
                <PizzaDoubleStandbySection
                  title="Borda"
                  description="Escolha o tamanho para continuar."
                />
              ))}
          </>
        )}

        {canChooseFlavor1 ? (
          <PizzaSingleDivider
            fillAvailableSpace={
              expandedFlavorChoice && activeStep === "flavor1"
            }
          >
            {flavor1 && flavor1Key && activeStep === "flavor1Adjust" ? (
              <PizzaDoubleHalfOptionsSection
                refTarget={firstFlavorRef}
                title="1ª metade"
                flavor={flavor1}
                selectedSize={selectedSize}
                addonGroups={half1AddonGroups}
                selectedComplements={selectedComplements}
                preview={preview}
                ingredients={flavor1RemovableIngredients}
                selectedRemovals={removedIngredients.flavor1}
                slot="flavor1"
                confirmLabel="Confirmar 1ª metade"
                onEditFlavor={onEditFlavor1}
                onToggleAddon={onToggleAddon}
                onAddonQuantityChange={onAddonQuantityChange}
                onToggleRemoval={onToggleRemoval}
                onConfirm={onConfirmFlavor1}
              />
            ) : (
              <PizzaDoubleFlavorSection
                refTarget={firstFlavorRef}
                title="1ª metade"
                selectedFlavor={flavor1}
                selectedKey={flavor1Key}
                selectedSize={selectedSize}
                selectedRemovals={removedIngredients.flavor1}
                selectedAddons={getPizzaAddonSelectedItems(
                  half1AddonGroups,
                  selectedComplements,
                )}
                flavors={filteredFlavors}
                searchValue={flavorSearch}
                feedbackKey={feedbackKey}
                active={activeStep === "flavor1" || !flavor1Done}
                fillAvailableSpace={
                  expandedFlavorChoice && activeStep === "flavor1"
                }
                guidanceActive={firstHalfGuidanceActive}
                onSearchChange={onSearchChange}
                onSelect={onSelectFlavor1}
                onEdit={onEditFlavor1}
              />
            )}
          </PizzaSingleDivider>
        ) : (
          <PizzaDoubleStandbySection
            title="1ª metade"
            description="Escolha o tamanho para liberar os sabores."
          />
        )}

        {canChooseFlavor2 ? (
          <PizzaSingleDivider>
            {flavor2 && flavor2Key && activeStep === "flavor2Adjust" ? (
              <PizzaDoubleHalfOptionsSection
                refTarget={secondFlavorRef}
                title="2ª metade"
                flavor={flavor2}
                selectedSize={selectedSize}
                addonGroups={half2AddonGroups}
                selectedComplements={selectedComplements}
                preview={preview}
                ingredients={flavor2RemovableIngredients}
                selectedRemovals={removedIngredients.flavor2}
                slot="flavor2"
                confirmLabel="Confirmar 2ª metade"
                onEditFlavor={onEditFlavor2}
                onToggleAddon={onToggleAddon}
                onAddonQuantityChange={onAddonQuantityChange}
                onToggleRemoval={onToggleRemoval}
                onConfirm={onConfirmFlavor2}
              />
            ) : (
              <PizzaDoubleFlavorSection
                refTarget={secondFlavorRef}
                title="2ª metade"
                selectedFlavor={flavor2}
                selectedKey={flavor2Key}
                selectedSize={selectedSize}
                selectedRemovals={removedIngredients.flavor2}
                selectedAddons={getPizzaAddonSelectedItems(
                  half2AddonGroups,
                  selectedComplements,
                )}
                flavors={flavor2Options}
                searchValue={flavorSearch}
                feedbackKey={feedbackKey}
                active={activeStep === "flavor2" || !flavor2Done}
                guidanceActive={secondHalfGuidanceActive}
                onSearchChange={onSearchChange}
                onSelect={onSelectFlavor2}
                onEdit={onEditFlavor2}
              />
            )}
          </PizzaSingleDivider>
        ) : (
          <PizzaDoubleStandbySection
            title="2ª metade"
            description="Finalize a 1ª metade para continuar."
            anchorToBottom={anchorPendingSecondHalf}
          />
        )}

        {optionalChoicesUnlocked && addonGroups.length > 0 && (
          <PizzaSingleDivider>
            <PizzaSingleAddonsSection
              refTarget={addonsRef}
              groups={addonGroups}
              selected={selectedComplements}
              preview={preview}
              onToggle={onToggleAddon}
              onQuantityChange={onAddonQuantityChange}
            />
          </PizzaSingleDivider>
        )}
        {optionalChoicesUnlocked && (
          <PizzaSingleDivider>
            <PizzaSingleObservationSection
              refTarget={observationRef}
              value={observation}
              onChange={onObservationChange}
              guidanceActive={observationGuidanceActive}
              prefersReducedMotion={prefersReducedMotion}
            />
          </PizzaSingleDivider>
        )}
      </div>
      <PizzaDoubleSuggestedPriceDock
        total={suggestedTotal}
        prefersReducedMotion={prefersReducedMotion}
        helpControl={footerHelpControl}
      />
    </div>
  );
}

function PizzaDoubleProductHero({
  reducedImageHeight = false,
  illustrationImageUrl,
  flavor1,
  flavor2,
  flavor1Confirmed,
  flavor2Confirmed,
  onClose,
  showClose = true,
  helpControl,
}: {
  reducedImageHeight?: boolean;
  illustrationImageUrl: string;
  flavor1?: PizzaFlavorChoice;
  flavor2?: PizzaFlavorChoice;
  flavor1Confirmed: boolean;
  flavor2Confirmed: boolean;
  onClose: () => void;
  showClose?: boolean;
  helpControl?: ReactNode;
}) {
  const confirmedFlavor1Image = flavor1Confirmed
    ? flavor1?.imageUrl
    : undefined;
  const confirmedFlavor2Image = flavor2Confirmed
    ? flavor2?.imageUrl
    : undefined;
  const confirmedFlavorNames = [
    confirmedFlavor1Image ? flavor1?.name : undefined,
    confirmedFlavor2Image ? flavor2?.name : undefined,
  ].filter(Boolean);
  const heroLabel = confirmedFlavorNames.length
    ? `Pizza com ${confirmedFlavorNames.join(" e ")}`
    : "Pizza com duas metades em destaque";

  return (
    <section className="shrink-0 overflow-hidden bg-[#fffdfa] dark:bg-[#181814]">
      <div
        className={`relative overflow-hidden bg-[#f3eadf] dark:bg-[#1b1713] ${reducedImageHeight ? "h-[114px]" : "h-[232px]"}`}
        role="img"
        aria-label={heroLabel}
      >
        <img
          src={illustrationImageUrl}
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover saturate-[1.12] contrast-[1.08]"
        />
        {confirmedFlavor1Image ? (
          <div className="absolute inset-y-0 left-0 w-1/2 overflow-hidden">
            <img
              src={confirmedFlavor1Image}
              alt=""
              aria-hidden="true"
              className="absolute inset-y-0 left-0 h-full w-[200%] max-w-none object-cover saturate-[1.12] contrast-[1.08] transition-opacity duration-300"
            />
          </div>
        ) : null}
        {confirmedFlavor2Image ? (
          <div className="absolute inset-y-0 right-0 w-1/2 overflow-hidden">
            <img
              src={confirmedFlavor2Image}
              alt=""
              aria-hidden="true"
              className="absolute inset-y-0 right-0 h-full w-[200%] max-w-none object-cover saturate-[1.12] contrast-[1.08] transition-opacity duration-300"
            />
          </div>
        ) : null}
        {showClose && (
          <CatalogHeroCloseButton
            onClose={onClose}
            ariaLabel="Fechar ficha da pizza"
            helpControl={helpControl}
          />
        )}
      </div>
      <div className="border-b border-[#ddd4c6] px-4 pb-3 pt-3 dark:border-[var(--catalog-divider)]">
        <h3 className={catalogSheetTitleClassName}>Pizza com 2 sabores</h3>
        <p className="mt-1 text-[length:var(--catalog-reading-text)] font-medium leading-[var(--catalog-reading-leading)] text-[#5f6258] dark:text-[#ddd5c8]">
          Personalize do seu jeito.
        </p>
      </div>
    </section>
  );
}

function PizzaDoubleGlobalSummary({
  selectedKind,
  selectedSize,
  selectedBorder,
  onEdit,
}: {
  selectedKind: PizzaFlavorKind | null;
  selectedSize: PizzaSize | null;
  selectedBorder?: PizzaBorderChoice;
  onEdit: () => void;
}) {
  const kindLabel = selectedKind ? pizzaFlavorKindLabels[selectedKind] : "Tipo";
  const sizeLabel = selectedSize ? formatReadableSize(selectedSize) : "Tamanho";
  const borderPrice = selectedBorder?.price ?? 0;

  return (
    <section className="mb-3 rounded-[10px] border border-[#ddd4c6] bg-[#fcfaf6] px-3 py-2 dark:border-[#3a342c] dark:bg-[#1b1b17]">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[length:var(--catalog-reading-text)] font-extrabold leading-tight text-[#24241f] dark:text-[#efe3d1]">
            {kindLabel} · {sizeLabel}
          </p>
          {selectedBorder && (
            <p className="mt-1 flex min-w-0 items-baseline gap-2 text-[length:var(--catalog-reading-text)] font-semibold leading-tight text-[#5f6258] dark:text-[#ddd5c8]">
              <span className="truncate">{selectedBorder.name}</span>
              {borderPrice > 0 && (
                <span className="shrink-0 font-extrabold text-[#3d402f] dark:text-[#efe3d1]">
                  + R$ {formatPizzaPrice(borderPrice)}
                </span>
              )}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onEdit}
          className="shrink-0 rounded-full px-2 py-1 text-[length:var(--catalog-text-sm)] font-bold text-[#A65312] transition-colors hover:bg-[#f4eadf] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 dark:text-[#f0a36e] dark:hover:bg-white/10"
        >
          Alterar
        </button>
      </div>
    </section>
  );
}

function PizzaDoubleSuggestedPriceDock({
  total,
  prefersReducedMotion,
  helpControl,
}: {
  total?: number;
  prefersReducedMotion: boolean;
  helpControl?: ReactNode;
}) {
  if (total === undefined) return null;

  return (
    <div
      data-catalog-bottom-dock="pizza"
      className="pointer-events-none fixed bottom-0 left-1/2 z-[55] w-full max-w-md -translate-x-1/2 border-t border-[#6f7429] bg-[#626a2d] px-4 pb-[calc(env(safe-area-inset-bottom)+0.4rem)] pt-1.5 text-white"
    >
      <div className="flex min-h-10 items-center justify-between gap-3">
        <span className="min-w-0 truncate text-[length:var(--catalog-text-sm)] font-semibold text-white/86">
          Pizza em montagem
        </span>
        <PizzaPriceFeedbackValue
          total={total}
          prefersReducedMotion={prefersReducedMotion}
        />
        {helpControl && (
          <span className="pointer-events-auto shrink-0 self-stretch">
            {helpControl}
          </span>
        )}
      </div>
    </div>
  );
}

function PizzaPriceFeedbackValue({
  total,
  feedbackValue = total,
  feedbackMultiplier = 1,
  prefersReducedMotion,
  idleLabel,
  inline = false,
}: {
  total: number;
  feedbackValue?: number;
  feedbackMultiplier?: number;
  prefersReducedMotion: boolean;
  idleLabel?: ReactNode;
  inline?: boolean;
}) {
  const previousFeedbackValueRef = useRef<number | undefined>(feedbackValue);
  const feedbackMultiplierRef = useRef(feedbackMultiplier);
  const feedbackSequenceRef = useRef(0);
  const feedbackTimerRef = useRef<number | null>(null);
  const [priceFeedback, setPriceFeedback] = useState<{
    delta: number;
    sequence: number;
  } | null>(null);

  feedbackMultiplierRef.current = feedbackMultiplier;

  useEffect(() => {
    const previousFeedbackValue = previousFeedbackValueRef.current;
    previousFeedbackValueRef.current = feedbackValue;
    if (
      previousFeedbackValue === undefined ||
      feedbackValue === undefined ||
      feedbackValue === previousFeedbackValue
    ) {
      return;
    }

    if (feedbackTimerRef.current) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackSequenceRef.current += 1;
    setPriceFeedback({
      delta:
        (feedbackValue - previousFeedbackValue) * feedbackMultiplierRef.current,
      sequence: feedbackSequenceRef.current,
    });
    feedbackTimerRef.current = window.setTimeout(() => {
      setPriceFeedback(null);
      feedbackTimerRef.current = null;
    }, PRICE_FEEDBACK_DURATION_MS);
  }, [feedbackValue]);

  useEffect(
    () => () => {
      if (feedbackTimerRef.current) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    },
    [],
  );

  return (
    <span
      className={`flex items-center tabular-nums ${
        inline
          ? `max-w-full ${catalogPricedActionContentClassName}`
          : "shrink-0 justify-end gap-2"
      }`}
      aria-live="polite"
      aria-atomic="true"
    >
      <span
        className={
          idleLabel
            ? inline
              ? "relative grid min-w-0 max-w-full justify-items-center"
              : "relative grid min-w-[3.45rem] shrink-0 justify-items-end"
            : "contents"
        }
      >
        <AnimatePresence initial={false}>
          {priceFeedback ? (
            <motion.span
              key={priceFeedback.sequence}
              initial={
                prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 3 }
              }
              animate={{ opacity: 1, y: 0 }}
              exit={
                prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -2 }
              }
              transition={{
                duration: prefersReducedMotion ? 0.12 : 0.18,
                ease: "easeOut",
              }}
              className={`${
                inline
                  ? "col-start-1 row-start-1 text-[10px]"
                  : "text-[length:var(--catalog-text-xs)]"
              } font-extrabold leading-none ${
                inline
                  ? "rounded-[4px] bg-[#f3f5e8] px-1 py-0.5 text-[#4f5734] ring-1 ring-inset ring-[#d9dfc5]"
                  : priceFeedback.delta > 0
                    ? "text-[#ffe49a]"
                    : "text-white/70"
              }`}
            >
              {priceFeedback.delta > 0 ? "+" : "−"} R${" "}
              {formatPizzaPrice(Math.abs(priceFeedback.delta))}
            </motion.span>
          ) : idleLabel ? (
            <motion.span
              key="idle-label"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
              className={`col-start-1 row-start-1 shrink-0 ${inline ? "min-w-0 max-w-full text-center leading-tight" : "leading-none"}`}
            >
              {idleLabel}
            </motion.span>
          ) : null}
        </AnimatePresence>
      </span>
      <span
        className={`relative grid justify-items-end ${
          inline ? "min-w-0 max-w-full" : "min-w-[4.5rem] whitespace-nowrap"
        }`}
      >
        <AnimatePresence initial={false}>
          <motion.span
            key={total}
            initial={
              prefersReducedMotion ? { opacity: 0.72 } : { opacity: 0.72, y: 3 }
            }
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0.12 : 0.18,
              ease: "easeOut",
            }}
            className={`col-start-1 row-start-1 rounded-[4px] ${inline ? "p-0" : "px-1 py-0.5"} ${catalogActionMoneyClassName} ${
              priceFeedback
                ? "[animation:pizzaPriceDockFeedback_650ms_ease-out_1_both]"
                : ""
            }`}
          >
            R$ {formatPizzaPrice(total)}
          </motion.span>
        </AnimatePresence>
      </span>
    </span>
  );
}

function PizzaDoubleTypeSection({
  refTarget,
  selectedKind,
  feedbackKey,
  onSelect,
}: {
  refTarget: RefObject<HTMLDivElement | null> | null;
  selectedKind: PizzaFlavorKind | null;
  feedbackKey: string | null;
  onSelect: (kind: PizzaFlavorKind) => void;
}) {
  const options: PizzaFlavorKind[] = ["savory", "sweet"];

  return (
    <section ref={refTarget ?? undefined}>
      <PizzaSingleSectionTitle>Tipo</PizzaSingleSectionTitle>
      <div className="grid gap-1">
        {options.map((kind) => {
          const active = selectedKind === kind;
          return (
            <button
              key={kind}
              type="button"
              onClick={() => onSelect(kind)}
              aria-pressed={active}
              className={`flex items-center gap-3 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 ${catalogChoiceRowClassName} ${feedbackKey === `type:${kind}` ? selectionFeedbackClass : ""}`}
            >
              <SelectionSquare active={active} />
              <CatalogChoiceLabel>
                {pizzaFlavorKindLabels[kind]}
              </CatalogChoiceLabel>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function PizzaDoubleFlavorSection({
  fillAvailableSpace = false,
  refTarget,
  title,
  selectedFlavor,
  selectedKey,
  selectedSize,
  selectedRemovals,
  selectedAddons,
  flavors,
  searchValue,
  feedbackKey,
  active,
  guidanceActive = false,
  onSearchChange,
  onSelect,
  onEdit,
}: {
  fillAvailableSpace?: boolean;
  refTarget: RefObject<HTMLDivElement | null>;
  title: "1ª metade" | "2ª metade";
  selectedFlavor?: PizzaFlavorChoice;
  selectedKey: string | null;
  selectedSize: PizzaSize | null;
  selectedRemovals: string[];
  selectedAddons: PizzaAddonSelection[];
  flavors: PizzaFlavorChoice[];
  searchValue: string;
  feedbackKey: string | null;
  active: boolean;
  guidanceActive?: boolean;
  onSearchChange: (value: string) => void;
  onSelect: (key: string) => void;
  onEdit: () => void;
}) {
  const keepSearchVisible = () => {
    if (fillAvailableSpace) return;
    refTarget.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    window.setTimeout(() => {
      refTarget.current?.scrollIntoView({
        block: "center",
        behavior: "smooth",
      });
    }, 260);
  };

  if (selectedFlavor && !active) {
    return (
      <section ref={refTarget}>
        <PizzaSingleSectionTitle>{title}</PizzaSingleSectionTitle>
        <button
          type="button"
          onClick={onEdit}
          className="flex min-h-[66px] w-full items-center gap-2 rounded-[10px] border border-[#ddd4c6] bg-white px-2.5 py-2 text-left transition-colors hover:bg-[#fbf7f0] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)] dark:hover:bg-[#22221d]"
        >
          <PizzaFlavorImage flavor={selectedFlavor} />
          <span className="min-w-0 flex-1">
            <CatalogChoiceLabel className="block font-extrabold">
              {selectedFlavor.name}
            </CatalogChoiceLabel>
            {selectedFlavor.description && (
              <CatalogChoiceSupport className="mt-1 block break-words">
                {selectedFlavor.description}
              </CatalogChoiceSupport>
            )}
            {selectedRemovals.length > 0 && (
              <CatalogChoiceSupport className="mt-1 block break-words">
                <span className="font-extrabold">Retiradas: </span>
                {selectedRemovals
                  .map(formatPizzaRemovalOptionLabel)
                  .join(" · ")}
              </CatalogChoiceSupport>
            )}
            {selectedAddons.length > 0 && (
              <CatalogChoiceSupport className="mt-1 block break-words">
                <span className="font-extrabold">Adicionais: </span>
                {selectedAddons.map(formatAddonSelectionName).join(" · ")}
              </CatalogChoiceSupport>
            )}
          </span>
          <span className="shrink-0 text-[length:var(--catalog-text-sm)] font-bold text-[#A65312] dark:text-[#f0a36e]">
            Trocar
          </span>
        </button>
      </section>
    );
  }

  return (
    <section
      ref={refTarget}
      className={
        fillAvailableSpace ? "flex min-h-0 flex-1 flex-col" : undefined
      }
    >
      <PizzaSingleSectionTitle active guidance={guidanceActive}>
        {title}
      </PizzaSingleSectionTitle>
      <label
        className={`relative mb-2 block h-9 shrink-0 rounded-[10px] border bg-white dark:bg-[#181814] ${
          guidanceActive
            ? "border-[#e87950] [animation:pizzaFlavorSearchGuidance_850ms_ease-out_1_both] motion-reduce:animate-none dark:border-[#e99a72]"
            : "border-[#d9d1c4] dark:border-[var(--catalog-control-border)]"
        }`}
      >
        <span className="sr-only">Buscar {title.toLowerCase()}</span>
        <SearchIcon
          className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#716c60] dark:text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          value={searchValue}
          onChange={(event) => onSearchChange(event.target.value)}
          onFocus={keepSearchVisible}
          placeholder="Digite ou role para escolher"
          aria-label={`Buscar ${title.toLowerCase()}`}
          className="h-full border-0 bg-transparent pl-8 pr-8 text-[length:var(--catalog-reading-text)] shadow-none focus-visible:ring-0 dark:text-foreground dark:placeholder:text-[#aaa294]"
        />
        {searchValue.trim() && (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            className="absolute right-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[#716c60] hover:bg-black/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 dark:text-muted-foreground dark:hover:bg-white/10"
            aria-label="Limpar busca de sabores"
          >
            <XIcon className="h-3.5 w-3.5" />
          </button>
        )}
      </label>
      <div
        className={`rounded-[10px] bg-white pr-1 dark:bg-[#181814] ${fillAvailableSpace ? "min-h-0 flex-1 overflow-y-auto overscroll-contain" : "max-h-[224px] overflow-y-auto"}`}
      >
        {flavors.length > 0 ? (
          <NameSearchResults
            rows={flavors}
            rank={(flavor) =>
              rankNameOrLiteralMatch(
                flavor.name,
                searchValue,
                flavor.description ?? "",
              )
            }
          >
            {(matches) =>
              matches.map((flavor, index) => {
                const flavorKey = getPizzaKey(flavor);
                const selected = selectedKey === flavorKey;
                const price = selectedSize
                  ? getPizzaFlavorPrice(flavor, selectedSize)
                  : undefined;
                return (
                  <Fragment key={flavorKey}>
                    {index > 0 && (
                      <div
                        className="h-px bg-[#eee6da] dark:bg-[var(--catalog-control-surface)]"
                        aria-hidden="true"
                      />
                    )}
                    <button
                      type="button"
                      disabled={price === undefined}
                      onClick={() => onSelect(flavorKey)}
                      aria-pressed={selected}
                      className={`flex min-h-[72px] w-full items-center gap-2 rounded-[9px] border border-transparent px-2.5 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 ${feedbackKey === `${title === "1ª metade" ? "flavor1" : "flavor2"}:${flavorKey}` ? selectionFeedbackClass : ""} ${selected ? "bg-[#fff4ee] ring-1 ring-inset ring-[#f04a2a] dark:bg-[var(--surface-expanded)] dark:ring-[#e98a6d]" : "bg-transparent hover:bg-[#fbf7f0] dark:hover:bg-[#22221d]"}`}
                    >
                      <PizzaFlavorImage flavor={flavor} />
                      <span className="min-w-0 flex-1">
                        <CatalogChoiceLabel className="block font-extrabold">
                          {flavor.name}
                        </CatalogChoiceLabel>
                        {flavor.description && (
                          <CatalogChoiceSupport className="mt-0.5 line-clamp-2 font-medium">
                            {flavor.description}
                          </CatalogChoiceSupport>
                        )}
                      </span>
                      <CatalogChoicePrice>
                        {price !== undefined
                          ? `R$ ${formatPizzaPrice(price)}`
                          : "pendente"}
                      </CatalogChoicePrice>
                    </button>
                  </Fragment>
                );
              })
            }
          </NameSearchResults>
        ) : (
          <p className="rounded-[10px] border border-[#ddd4c6] bg-white px-3 py-3 text-[length:var(--catalog-text-sm)] font-medium text-[#716c60] dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)] dark:text-[#c9c1b4]">
            Nenhum sabor disponível.
          </p>
        )}
      </div>
    </section>
  );
}

function PizzaDoubleHalfOptionsSection({
  refTarget,
  title,
  flavor,
  selectedSize,
  addonGroups,
  selectedComplements,
  preview,
  ingredients,
  selectedRemovals,
  slot,
  confirmLabel,
  onEditFlavor,
  onToggleAddon,
  onAddonQuantityChange,
  onToggleRemoval,
  onConfirm,
}: {
  refTarget: RefObject<HTMLDivElement | null>;
  title: "1ª metade" | "2ª metade";
  flavor: PizzaFlavorChoice;
  selectedSize: PizzaSize | null;
  addonGroups: ScopedPizzaComplementGroup[];
  selectedComplements: Record<string, number>;
  preview: boolean;
  ingredients: string[];
  selectedRemovals: string[];
  slot: "flavor1" | "flavor2";
  confirmLabel: string;
  onEditFlavor: () => void;
  onToggleAddon: (
    item: ScopedPizzaComplementItem,
    group: ScopedPizzaComplementGroup,
  ) => void;
  onAddonQuantityChange: (
    item: ScopedPizzaComplementItem,
    group: ScopedPizzaComplementGroup,
    quantity: number,
  ) => void;
  onToggleRemoval: (slot: "flavor1" | "flavor2", ingredient: string) => void;
  onConfirm: () => void;
}) {
  const hasAddons = addonGroups.length > 0;
  const hasRemovals = ingredients.length > 0;
  const price = selectedSize
    ? getPizzaFlavorPrice(flavor, selectedSize)
    : undefined;

  return (
    <section ref={refTarget}>
      <PizzaSingleSectionTitle active>{title}</PizzaSingleSectionTitle>
      <button
        type="button"
        onClick={onEditFlavor}
        className="flex min-h-[66px] w-full items-center gap-2 rounded-[10px] border border-[#ddd4c6] bg-white px-2.5 py-2 text-left transition-colors hover:bg-[#fbf7f0] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)] dark:hover:bg-[#22221d]"
      >
        <PizzaFlavorImage flavor={flavor} />
        <span className="min-w-0 flex-1">
          <span className="block text-[length:var(--catalog-text-sm)] font-bold text-[#716c60] dark:text-[#c9c1b4]">
            Sabor escolhido
          </span>
          <CatalogChoiceLabel className="mt-0.5 block font-extrabold">
            {flavor.name}
          </CatalogChoiceLabel>
          {flavor.description && (
            <CatalogChoiceSupport className="mt-1 block break-words">
              {flavor.description}
            </CatalogChoiceSupport>
          )}
          {price !== undefined && (
            <CatalogChoicePrice className="mt-0.5 block text-left">
              R$ {formatPizzaPrice(price)}
            </CatalogChoicePrice>
          )}
        </span>
        <span className="shrink-0 text-[length:var(--catalog-text-sm)] font-bold text-[#A65312] dark:text-[#f0a36e]">
          Trocar
        </span>
      </button>

      {hasAddons && (
        <div className="mt-4 border-t border-[#ddd4c6] pt-4 dark:border-[var(--catalog-divider)]">
          <PizzaSingleAddonsSection
            refTarget={null}
            groups={addonGroups}
            selected={selectedComplements}
            preview={preview}
            onToggle={onToggleAddon}
            onQuantityChange={onAddonQuantityChange}
          />
        </div>
      )}

      {hasRemovals && (
        <div className="mt-4 border-t border-[#ddd4c6] pt-4 dark:border-[var(--catalog-divider)]">
          <PizzaSingleRemovalSection
            ingredients={ingredients}
            selected={selectedRemovals}
            onToggle={(ingredient) => onToggleRemoval(slot, ingredient)}
          />
        </div>
      )}

      {!hasAddons && !hasRemovals && (
        <p className="mt-3 rounded-[10px] border border-[#ddd4c6] bg-[#fbf7f0] px-3 py-2 text-[length:var(--catalog-text-body)] leading-[var(--catalog-choice-leading)] font-medium text-[#716c60] dark:border-[#3a342c] dark:bg-[#22221d] dark:text-[#c9c1b4]">
          Sem opcionais para esta metade.
        </p>
      )}

      <Button
        type="button"
        data-pizza-half-confirm={slot}
        onClick={onConfirm}
        className="mt-4 min-h-11 w-full rounded-[10px] bg-[#e85a3a] text-[length:var(--catalog-text-sm)] font-extrabold text-white shadow-none hover:bg-[#d64c2f]"
      >
        <OrderItemSectionText text={confirmLabel} />
      </Button>
    </section>
  );
}

function PizzaDoubleStandbySection({
  title,
  description,
  anchorToBottom = false,
}: {
  title: string;
  description: string;
  anchorToBottom?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none shrink-0 select-none border-t border-[#ddd4c6] pt-4 opacity-45 dark:border-[var(--catalog-divider)] ${
        anchorToBottom ? "mt-auto" : "mt-4"
      }`}
    >
      <p className="text-[length:var(--catalog-text-title)] font-extrabold leading-tight text-[#191815] dark:text-[#f7f2ec]">
        <OrderItemSectionText text={title} />
      </p>
      <p className="mt-0.5 text-[length:var(--catalog-text-body)] leading-[var(--catalog-choice-leading)] font-medium text-[#8a8579] dark:text-[#aaa294]">
        <OrderItemSectionText text={description} />
      </p>
    </div>
  );
}

function PizzaSingleInactiveOptionsPreview({
  hasAddons,
  hasRemovals,
  description = "Disponíveis após o tamanho",
}: {
  hasAddons: boolean;
  hasRemovals: boolean;
  description?: string;
}) {
  const rows = [
    hasAddons ? "Adicionais" : null,
    hasRemovals ? "Quer tirar algo?" : null,
    "Observação",
  ].filter(Boolean) as string[];

  if (!rows.length) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none mt-4 select-none border-t border-[#ddd4c6] pt-4 opacity-45 dark:border-[var(--catalog-divider)]"
    >
      <div className="mb-2">
        <p className="text-[length:var(--catalog-text-sm)] font-extrabold uppercase tracking-wide text-[#716c60] dark:text-[#c9c1b4]">
          Opcionais
        </p>
        <p className="mt-0.5 text-[length:var(--catalog-text-body)] leading-[var(--catalog-choice-leading)] font-medium text-[#8a8579] dark:text-[#aaa294]">
          {description}
        </p>
      </div>
      <div className="grid gap-1">
        {rows.map((label) => (
          <div
            key={label}
            className="flex min-h-[32px] items-center justify-between gap-3 rounded-[8px] px-0.5"
          >
            <span className="text-[length:var(--catalog-text-body)] leading-[var(--catalog-choice-leading)] font-medium text-[#716c60] dark:text-[#aaa294]">
              {label}
            </span>
            <span className="h-px w-10 bg-[#d8d0c2] dark:bg-[var(--catalog-quantity-surface)]" />
          </div>
        ))}
      </div>
    </div>
  );
}

function PizzaSingleEditStage({
  title,
  summary,
  expanded,
  prefersReducedMotion,
  optional = false,
  autoConclude = false,
  onEdit,
  onConclude,
  children,
}: {
  title: string;
  summary: string;
  expanded: boolean;
  prefersReducedMotion: boolean;
  optional?: boolean;
  autoConclude?: boolean;
  onEdit: () => void;
  onConclude: () => void;
  children: ReactNode;
}) {
  const stageRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!expanded) return;

    const timeout = window.setTimeout(
      () => {
        const stageNode = stageRef.current;
        const scrollContainer = stageNode?.closest<HTMLElement>(
          "[data-pizza-content-scroll]",
        );
        if (!stageNode || !scrollContainer) return;

        const stageTop =
          scrollContainer.scrollTop +
          stageNode.getBoundingClientRect().top -
          scrollContainer.getBoundingClientRect().top;
        scrollContainer.scrollTo({
          top: Math.max(0, stageTop - 12),
          behavior: prefersReducedMotion ? "auto" : "smooth",
        });
      },
      prefersReducedMotion ? 0 : 60,
    );

    return () => window.clearTimeout(timeout);
  }, [expanded, prefersReducedMotion]);

  if (expanded) {
    return (
      <section
        ref={stageRef}
        aria-label={`Editando ${title.toLocaleLowerCase("pt-BR")}`}
      >
        {children}
        {!autoConclude && (
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={onConclude}
              className="inline-flex min-h-9 items-center gap-1 rounded-[8px] px-2 text-[length:var(--catalog-text-sm)] font-extrabold text-[#A65312] transition-colors hover:bg-[#f4eadf] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 dark:text-[#f0a36e] dark:hover:bg-white/10"
            >
              <CheckIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Concluir
            </button>
          </div>
        )}
      </section>
    );
  }

  return (
    <section ref={stageRef} aria-label={`${title}: ${summary}`}>
      <PizzaSingleSectionTitle
        trailing={
          <span className="flex shrink-0 items-center gap-2">
            {optional ? <PizzaSingleOptionalLabel /> : null}
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex min-h-8 items-center gap-0.5 rounded-[8px] px-1.5 text-[length:var(--catalog-text-sm)] font-extrabold text-[#A65312] transition-colors hover:bg-[#f4eadf] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 dark:text-[#f0a36e] dark:hover:bg-white/10"
              aria-label={`Alterar ${title.toLocaleLowerCase("pt-BR")}`}
            >
              Alterar
              <ChevronRightIcon className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </span>
        }
      >
        {title}
      </PizzaSingleSectionTitle>
      <p className="line-clamp-2 pr-2 text-[length:var(--catalog-reading-text)] font-medium leading-[var(--catalog-reading-leading)] text-[#5f6258] dark:text-[#ddd5c8]">
        {summary}
      </p>
    </section>
  );
}

function PizzaSingleDivider({
  children,
  fillAvailableSpace = false,
}: {
  children: ReactNode;
  fillAvailableSpace?: boolean;
}) {
  return (
    <div
      className={`mt-4 border-t border-[#ddd4c6] pt-4 dark:border-[var(--catalog-divider)] ${fillAvailableSpace ? "flex min-h-0 flex-1 flex-col" : "shrink-0"}`}
    >
      {children}
    </div>
  );
}

function PizzaSingleSectionTitle({
  children,
  trailing,
  active = false,
  guidance = false,
}: {
  children: ReactNode;
  trailing?: ReactNode;
  active?: boolean;
  guidance?: boolean;
}) {
  return (
    <div className="mb-2 flex min-h-[21px] items-center justify-between gap-3">
      <p
        className={`${catalogSectionTitleClassName} inline-block origin-left ${
          active ? "!text-[#e85a3a] dark:!text-[#f0a36e]" : ""
        } ${guidance ? `-mx-1 rounded-[6px] px-1 motion-reduce:bg-[#f04a2a]/15 motion-reduce:ring-2 motion-reduce:ring-[#f04a2a]/25 ${nextHalfTitleGuidanceClass}` : ""}`}
      >
        {typeof children === "string" ? (
          <OrderItemSectionText text={children} />
        ) : (
          children
        )}
      </p>
      {trailing}
    </div>
  );
}

function PizzaSingleOptionalLabel() {
  return <span className={catalogSectionHintClassName}>Opcional</span>;
}

function PizzaSingleTitleTrailing({ preview }: { preview?: boolean }) {
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      <PizzaSingleOptionalLabel />
      {preview ? <DevPreviewBadge /> : null}
    </span>
  );
}

function PizzaSingleSizeSection({
  refTarget,
  allowedSizes,
  selectedSize,
  sizePrices,
  feedbackKey,
  onSelect,
}: {
  refTarget: RefObject<HTMLDivElement | null> | null;
  allowedSizes: PizzaSize[];
  selectedSize: PizzaSize | null;
  sizePrices: Partial<Record<PizzaSize, number>>;
  feedbackKey: string | null;
  onSelect: (size: PizzaSize) => void;
}) {
  return (
    <section ref={refTarget ?? undefined}>
      <PizzaSingleSectionTitle>Tamanho</PizzaSingleSectionTitle>
      <div className="grid grid-cols-1 min-[350px]:grid-cols-3 gap-2">
        {allowedSizes.map((size) => {
          const active = selectedSize === size;
          const price = sizePrices[size];
          const label =
            size === "P" ? "Pequena" : size === "M" ? "Média" : "Grande";
          return (
            <button
              key={size}
              type="button"
              onClick={() => onSelect(size)}
              aria-pressed={active}
              className={`relative flex min-h-[84px] flex-col rounded-[8px] border px-1 py-2 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 ${feedbackKey === `size:${size}` ? selectionFeedbackClass : ""} ${active ? "border-[#f04a2a] bg-[#fff4ee] dark:border-[#e98a6d] dark:bg-[var(--surface-expanded)]" : "border-[#d9d1c4] bg-white dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)]"}`}
            >
              <span className="min-w-0 pr-4">
                <CatalogChoiceLabel sizeCard className="block">
                  {label}
                </CatalogChoiceLabel>
                <CatalogChoiceSupport className="mt-0.5 block">
                  {pizzaSizeLabels[size].slices.toLowerCase()}
                </CatalogChoiceSupport>
              </span>
              <span className="absolute right-1 top-2">
                <SelectionSquare active={active} />
              </span>
              {price !== undefined && (
                <CatalogChoicePrice className="mt-auto block text-left">
                  R$ {formatPizzaPrice(price)}
                </CatalogChoicePrice>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function PizzaSingleBorderSection({
  refTarget,
  choices,
  selectedKey,
  feedbackKey,
  onSelect,
}: {
  refTarget: RefObject<HTMLDivElement | null>;
  choices: PizzaBorderChoice[];
  selectedKey: string | null;
  feedbackKey: string | null;
  onSelect: (key: string) => void;
}) {
  return (
    <section ref={refTarget}>
      <PizzaSingleSectionTitle trailing={<PizzaSingleOptionalLabel />}>
        Borda
      </PizzaSingleSectionTitle>
      <div className="grid gap-1">
        {choices.map((choice) => {
          const active = selectedKey === choice.key;
          return (
            <button
              key={choice.key}
              type="button"
              onClick={() => onSelect(choice.key)}
              aria-pressed={active}
              className={`flex items-center justify-between gap-3 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 ${catalogChoiceRowClassName} ${feedbackKey === `border:${choice.key}` ? selectionFeedbackClass : ""}`}
            >
              <span className="flex min-w-0 items-center gap-3">
                <SelectionSquare active={active} />
                <CatalogChoiceLabel>{choice.name}</CatalogChoiceLabel>
              </span>
              {choice.price ? (
                <CatalogChoicePrice>
                  + R$ {formatPizzaPrice(choice.price)}
                </CatalogChoicePrice>
              ) : null}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function PizzaSingleAddonsSection({
  refTarget,
  groups,
  selected,
  preview,
  onToggle,
  onQuantityChange,
}: {
  refTarget: RefObject<HTMLDivElement | null> | null;
  groups: ScopedPizzaComplementGroup[];
  selected: Record<string, number>;
  preview: boolean;
  onToggle: (
    item: ScopedPizzaComplementItem,
    group: ScopedPizzaComplementGroup,
  ) => void;
  onQuantityChange: (
    item: ScopedPizzaComplementItem,
    group: ScopedPizzaComplementGroup,
    quantity: number,
  ) => void;
}) {
  return (
    <section ref={refTarget ?? undefined}>
      <PizzaSingleSectionTitle
        trailing={<PizzaSingleTitleTrailing preview={preview} />}
      >
        Adicionais
      </PizzaSingleSectionTitle>
      <div className="grid gap-1">
        {groups.map((group) => (
          <Fragment key={group.documentKey ?? group.name}>
            {groups.length > 1 && (
              <p className="pt-1 text-[length:var(--catalog-text-sm)] font-bold text-[#716c60] dark:text-muted-foreground">
                {group.name}
              </p>
            )}
            {group.items.map((item) => {
              const key = getCustomizationKey(item);
              const quantity = key ? (selected[key] ?? 0) : 0;
              const active = quantity > 0;
              const maxQuantity = getPizzaAddonMaxQuantity(item);
              const showQuantityStepper = maxQuantity > 1;
              const stepperQuantity = active ? quantity : 0;
              return (
                <div
                  key={key || item.name}
                  className={`grid grid-cols-[minmax(0,1fr)_auto_minmax(58px,auto)] items-center gap-x-3 gap-y-1 ${catalogChoiceRowClassName}`}
                >
                  <button
                    type="button"
                    onClick={() => onToggle(item, group)}
                    aria-pressed={active}
                    className="flex min-w-0 items-center gap-2 rounded-[8px] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
                  >
                    <SelectionSquare active={active} />
                    <CatalogChoiceLabel>{item.name}</CatalogChoiceLabel>
                  </button>
                  {showQuantityStepper && (
                    <CatalogChoiceQuantity>
                      <PizzaAddonQuantityStepper
                        itemName={item.name}
                        quantity={stepperQuantity}
                        maxQuantity={maxQuantity}
                        minQuantity={0}
                        onChange={(nextQuantity) =>
                          onQuantityChange(item, group, nextQuantity)
                        }
                      />
                    </CatalogChoiceQuantity>
                  )}
                  {!showQuantityStepper && (
                    <span className="h-6 w-14" aria-hidden="true" />
                  )}
                  <CatalogChoicePrice className="min-w-[58px]">
                    + R$ {formatPizzaPrice(item.price ?? 0)}
                  </CatalogChoicePrice>
                </div>
              );
            })}
          </Fragment>
        ))}
      </div>
    </section>
  );
}

function PizzaSingleRemovalSection({
  ingredients,
  selected,
  onToggle,
}: {
  ingredients: string[];
  selected: string[];
  onToggle: (ingredient: string) => void;
}) {
  return (
    <section>
      <PizzaSingleSectionTitle trailing={<PizzaSingleOptionalLabel />}>
        Quer tirar algo?
      </PizzaSingleSectionTitle>
      <div className="grid gap-1">
        {ingredients.map((ingredient) => {
          const active = selected.includes(ingredient);
          return (
            <button
              key={ingredient}
              type="button"
              onClick={() => onToggle(ingredient)}
              aria-pressed={active}
              className={`flex items-center gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 ${catalogChoiceRowClassName}`}
            >
              <SelectionSquare active={active} />
              <CatalogChoiceLabel
                className={active ? "line-through decoration-[#A65312]/50" : ""}
              >
                {formatPizzaRemovalOptionLabel(ingredient)}
              </CatalogChoiceLabel>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function PizzaSingleObservationSection({
  refTarget,
  value,
  onChange,
  guidanceActive = false,
  prefersReducedMotion = false,
}: {
  refTarget: RefObject<HTMLDivElement | null>;
  value: string;
  onChange: (value: string) => void;
  guidanceActive?: boolean;
  prefersReducedMotion?: boolean;
}) {
  return (
    <section ref={refTarget}>
      <PizzaSingleSectionTitle
        active={guidanceActive}
        guidance={guidanceActive}
        trailing={<PizzaSingleOptionalLabel />}
      >
        Observação
      </PizzaSingleSectionTitle>
      <textarea
        aria-label="Observação"
        data-pizza-observation-guidance={guidanceActive || undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Ex.: Alguma observação sobre seu pedido?"
        className={`min-h-[calc(var(--catalog-reading-leading)+var(--catalog-reading-leading)+18px)] w-full resize-none rounded-[8px] border border-[#d9d1c4] bg-white px-3 py-2 text-[length:var(--catalog-reading-text)] font-medium leading-[var(--catalog-reading-leading)] text-[#24241f] outline-none placeholder:text-[#9aa0a6] focus-visible:border-[#d9c7b6] focus-visible:ring-2 focus-visible:ring-primary/20 dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)] dark:text-[#f7f2ec] dark:placeholder:text-[#aaa294] ${
          guidanceActive
            ? prefersReducedMotion
              ? "!border-[#e85a3a] ring-4 ring-[#f04a2a]/30 bg-[#fff9f5] dark:!border-[#f0a36e] dark:bg-[var(--card)]"
              : "!border-[#e85a3a] bg-[#fff9f5] [animation:pizzaObservationGuidance_1800ms_ease-in-out_1_both] dark:!border-[#f0a36e] dark:bg-[var(--card)]"
            : ""
        }`}
      />
    </section>
  );
}

function formatPizzaRemovalOptionLabel(ingredient: string) {
  return `Sem ${ingredient.trim().toLowerCase()}`;
}

function CompactSettingRow({
  label,
  value,
  onClick,
  buttonRef,
  ariaLabel,
}: {
  label: string;
  value: string;
  onClick: () => void;
  buttonRef?: RefObject<HTMLButtonElement | null>;
  ariaLabel?: string;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className="flex min-h-[32px] w-full items-center justify-between gap-3 rounded-[10px] border border-[#eee6da] bg-[#fcfaf6] px-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 dark:border-border/35 dark:bg-background/55"
    >
      <span className="text-[10.5px] font-medium text-[#716c60] dark:text-muted-foreground">
        {label}
      </span>
      <span className="flex min-w-0 items-center gap-1 text-right text-[10.5px] font-semibold text-[#191815] dark:text-foreground">
        <span className="truncate">{value}</span>
        <ChevronDownIcon className="h-3 w-3 shrink-0 text-[#ff6747]" />
      </span>
    </button>
  );
}

function PizzaHalvesStage({
  activeHalf,
  choosingHalf,
  flavor1Name,
  flavor2Name,
  flavor1Confirmed,
  flavor2Confirmed,
  flavor1EditPending,
  flavor2EditPending,
  half2Unlocked,
  guidanceHalf,
  searchValue,
  onSearchChange,
  onSelectFlavor1,
  onSelectFlavor2,
  children,
}: {
  activeHalf: "flavor1" | "flavor2";
  choosingHalf: "flavor1" | "flavor2" | null;
  flavor1Name?: string;
  flavor2Name?: string;
  flavor1Confirmed: boolean;
  flavor2Confirmed: boolean;
  flavor1EditPending: boolean;
  flavor2EditPending: boolean;
  half2Unlocked: boolean;
  guidanceHalf: "flavor1" | "flavor2" | null;
  searchValue: string;
  onSearchChange: (value: string) => void;
  onSelectFlavor1: () => void;
  onSelectFlavor2: () => void;
  children: ReactNode;
}) {
  const searchHalf = choosingHalf ?? activeHalf;
  const searchVisual = getPizzaHalfVisualStateClasses(
    searchHalf,
    searchHalf === "flavor1" ? "activeHalf1" : "activeHalf2",
  );
  const searchHasText = searchValue.trim().length > 0;
  const [halfSearchCollapsed, setHalfSearchCollapsed] = useState(false);
  const flavorListRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setHalfSearchCollapsed(false);
    flavorListRef.current?.scrollTo({ top: 0 });
  }, [choosingHalf]);

  useEffect(() => {
    if (searchHasText) setHalfSearchCollapsed(false);
  }, [searchHasText]);

  const handleFlavorListScroll = (event: UIEvent<HTMLDivElement>) => {
    if (!choosingHalf || searchHasText) return;
    if (event.currentTarget.scrollTop > 28) setHalfSearchCollapsed(true);
  };

  const firstHalfCard = (
    <HalfChoiceCard
      label="Metade 1"
      tone="flavor1"
      flavorName={flavor1Name}
      active={activeHalf === "flavor1"}
      choosing={choosingHalf === "flavor1"}
      editPending={flavor1EditPending}
      confirmed={flavor1Confirmed}
      disabled={false}
      highlight={guidanceHalf === "flavor1"}
      searchCollapsed={
        halfSearchCollapsed && choosingHalf === "flavor1" && !flavor1Name
      }
      onSearchOpen={() => {
        flavorListRef.current?.scrollTo({ top: 0 });
        setHalfSearchCollapsed(false);
      }}
      onClick={onSelectFlavor1}
    />
  );
  const secondHalfCard = (
    <HalfChoiceCard
      label="Metade 2"
      tone="flavor2"
      flavorName={flavor2Name}
      active={activeHalf === "flavor2"}
      choosing={choosingHalf === "flavor2"}
      editPending={flavor2EditPending}
      confirmed={flavor2Confirmed}
      disabled={!half2Unlocked}
      searchCollapsed={
        halfSearchCollapsed && choosingHalf === "flavor2" && !flavor2Name
      }
      onSearchOpen={() => {
        flavorListRef.current?.scrollTo({ top: 0 });
        setHalfSearchCollapsed(false);
      }}
      highlight={guidanceHalf === "flavor2"}
      onClick={onSelectFlavor2}
    />
  );
  const halfGridClass = "grid w-full grid-cols-2";
  const halfGridSurfaceClass = `${halfGridClass} overflow-hidden rounded-[13px]`;
  const activeHalfLabel = choosingHalf === "flavor2" ? "Metade 2" : "Metade 1";

  const renderTopHalf = (
    slot: "flavor1" | "flavor2",
    label: "Metade 1" | "Metade 2",
    flavorName: string | undefined,
    disabled: boolean,
    onClick: () => void,
  ) => {
    const tone = getHalfTone(slot);
    const isChoosing = choosingHalf === slot;
    const confirmed = slot === "flavor1" ? flavor1Confirmed : flavor2Confirmed;
    const editPending =
      slot === "flavor1" ? flavor1EditPending : flavor2EditPending;
    const visual = getPizzaHalfVisualStateClasses(
      slot,
      resolvePizzaHalfVisualState(slot, {
        active: activeHalf === slot,
        choosing: isChoosing,
        confirmed,
        disabled,
        editPending,
      }),
    );
    const flavorLabel = flavorName?.replace(/^Pizza\s+/i, "");
    const showFlavorSummary = Boolean(
      flavorLabel && (!isChoosing || editPending),
    );
    const ariaLabel =
      confirmed && flavorLabel
        ? `${label} concluída, sabor ${flavorLabel}. Toque para alterar.`
        : flavorName
          ? `${label}: ${flavorName}`
          : disabled
            ? label
            : `${label}: escolher sabor`;

    return (
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        aria-label={ariaLabel}
        title={flavorName}
        className={`flex h-[26px] min-w-0 flex-col justify-center px-2.5 text-left transition-colors disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 ${slot === "flavor1" ? "border-r border-[#e8dfd2] dark:border-[#332f28]" : ""} ${visual.surface}`}
      >
        <span
          className={`block w-full truncate text-[8px] font-extrabold uppercase tracking-wide ${visual.title}`}
        >
          {label}
        </span>
        {showFlavorSummary && (
          <span className="mt-[1px] flex w-full min-w-0 items-center gap-1">
            <span className="block min-w-0 flex-1 truncate text-[10px] font-bold leading-[11px] text-[#2f2b25] dark:text-[#f7f2ec]">
              {flavorLabel}
            </span>
            {!isChoosing && (
              <ChevronDownIcon
                className={`h-3 w-3 shrink-0 ${tone.title}`}
                aria-hidden="true"
              />
            )}
          </span>
        )}
      </button>
    );
  };

  return (
    <section className="mt-2 flex min-h-0 flex-1 flex-col">
      <style>{`
      `}</style>
      {choosingHalf ? (
        <>
          <div
            className={`overflow-hidden rounded-[13px] ${searchVisual.contextualSurface} ${
              halfSearchCollapsed
                ? "border-0"
                : `border ${searchVisual.border} ${searchVisual.elevation}`
            } ${guidanceHalf === searchHalf ? nextHalfGuidanceClass : ""}`}
            style={
              guidanceHalf === searchHalf
                ? ({
                    "--pizza-half-pulse-rgb": searchVisual.pulseRgb,
                  } as CSSProperties)
                : undefined
            }
          >
            {halfSearchCollapsed ? (
              <div className={halfGridSurfaceClass}>
                {firstHalfCard}
                {secondHalfCard}
              </div>
            ) : (
              <div>
                <div className={halfGridClass}>
                  {renderTopHalf(
                    "flavor1",
                    "Metade 1",
                    flavor1Name,
                    false,
                    onSelectFlavor1,
                  )}
                  {renderTopHalf(
                    "flavor2",
                    "Metade 2",
                    flavor2Name,
                    !half2Unlocked,
                    onSelectFlavor2,
                  )}
                </div>
                <label
                  className={`relative flex h-[30px] items-center border-t ${searchVisual.border} ${searchVisual.contextualSurface} px-2.5 transition-colors`}
                >
                  <span className="sr-only">
                    Buscar sabor para {activeHalfLabel}
                  </span>
                  <SearchIcon
                    className={`h-4 w-4 shrink-0 ${searchVisual.title}`}
                    aria-hidden="true"
                  />
                  <input
                    value={searchValue}
                    onChange={(event) => onSearchChange(event.target.value)}
                    placeholder="Digite ou role para escolher"
                    aria-label={`Buscar sabor para ${activeHalfLabel}`}
                    className="h-full min-w-0 flex-1 border-0 bg-transparent pl-2 pr-7 text-[length:var(--catalog-reading-text)] font-medium text-[#2f2b25] outline-none placeholder:text-[#9aa2aa] focus-visible:outline-none dark:text-foreground dark:placeholder:text-[#aaa294]"
                    autoFocus
                  />
                  {searchValue.trim() && (
                    <button
                      type="button"
                      onClick={() => onSearchChange("")}
                      className="absolute right-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[#716c60] hover:bg-black/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 dark:text-muted-foreground dark:hover:bg-white/10"
                      aria-label="Limpar busca de sabores"
                    >
                      <XIcon className="h-3.5 w-3.5" />
                    </button>
                  )}
                </label>
              </div>
            )}
          </div>
          <div
            ref={flavorListRef}
            onScroll={handleFlavorListScroll}
            className="mt-3 min-h-0 flex-1 overflow-y-auto pb-4"
          >
            {children}
          </div>
        </>
      ) : (
        <>
          <div className={halfGridSurfaceClass}>
            {firstHalfCard}
            {secondHalfCard}
          </div>
          <div className="mt-2 min-h-0 flex-1 overflow-y-auto pb-4">
            {children}
          </div>
        </>
      )}
    </section>
  );
}

function HalfChoiceCard({
  label,
  tone,
  flavorName,
  active,
  choosing,
  editPending = false,
  confirmed,
  disabled,
  highlight = false,
  searchCollapsed = false,
  onSearchOpen,
  onClick,
}: {
  label: "Metade 1" | "Metade 2";
  tone: "flavor1" | "flavor2";
  flavorName?: string;
  active: boolean;
  choosing: boolean;
  editPending?: boolean;
  confirmed: boolean;
  disabled: boolean;
  highlight?: boolean;
  searchCollapsed?: boolean;
  onSearchOpen?: () => void;
  onClick: () => void;
}) {
  const halfTone = getHalfTone(tone);
  const visual = getPizzaHalfVisualStateClasses(
    tone,
    resolvePizzaHalfVisualState(tone, {
      active,
      choosing,
      confirmed,
      disabled,
      editPending,
    }),
  );
  const flavorLabel = flavorName?.replace(/^Pizza\s+/i, "");
  const isCurrent = (active || choosing) && !disabled;
  const detailLabel =
    flavorLabel ?? (isCurrent && searchCollapsed ? "Escolher sabor" : "");
  const externalRadiusClass =
    tone === "flavor1" ? "rounded-l-[13px]" : "rounded-r-[13px]";
  const ariaLabel =
    confirmed && flavorLabel && !editPending
      ? `${label} concluída, sabor ${flavorLabel}. Toque para alterar.`
      : `${label}${flavorName ? `: ${flavorName}` : isCurrent ? ": escolher sabor" : ""}`;

  return (
    <div
      className={`relative min-w-0 overflow-hidden border-b transition-colors ${externalRadiusClass} ${visual.border} ${visual.surface} ${visual.elevation} ${
        highlight ? nextHalfGuidanceClass : ""
      }`}
      style={
        highlight
          ? ({ "--pizza-half-pulse-rgb": halfTone.pulseRgb } as CSSProperties)
          : undefined
      }
      aria-current={active ? "step" : undefined}
    >
      <button
        type="button"
        disabled={disabled}
        onClick={searchCollapsed && onSearchOpen ? onSearchOpen : onClick}
        className="relative flex h-[46px] w-full flex-col justify-center gap-[2px] px-2 py-1 text-left transition-colors disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
        title={flavorName}
        aria-label={ariaLabel}
      >
        <span className="flex min-w-0 items-center gap-1">
          <span
            className={`block min-w-0 flex-1 truncate text-[9px] font-extrabold uppercase tracking-wide ${visual.title}`}
          >
            {label}
          </span>
        </span>
        <span className="flex min-w-0 items-center gap-1">
          <span
            className={`block min-w-0 flex-1 truncate text-[10px] font-bold leading-[12px] ${detailLabel ? "text-[#2f2b25] dark:text-[#f7f2ec]" : "text-transparent"}`}
          >
            {detailLabel || "-"}
          </span>
          {searchCollapsed && isCurrent ? (
            <SearchIcon
              className={`h-3.5 w-3.5 shrink-0 ${halfTone.title}`}
              aria-hidden="true"
            />
          ) : flavorLabel && !disabled ? (
            <ChevronDownIcon
              className={`h-3.5 w-3.5 shrink-0 ${halfTone.title}`}
              aria-hidden="true"
            />
          ) : null}
        </span>
      </button>
    </div>
  );
}

function PizzaTypeStep({
  refTarget,
  selectedKind,
  feedbackKey,
  presentation = "default",
  onSelect,
}: {
  refTarget: RefObject<HTMLDivElement | null>;
  selectedKind: PizzaFlavorKind | null;
  feedbackKey: string | null;
  presentation?: "default" | "intro";
  onSelect: (kind: PizzaFlavorKind) => void;
}) {
  const options: PizzaFlavorKind[] = ["savory", "sweet"];
  const intro = presentation === "intro";
  const renderOptions = () =>
    options.map((kind) => {
      const active = selectedKind === kind;
      return (
        <button
          key={kind}
          type="button"
          onClick={() => onSelect(kind)}
          aria-pressed={intro ? undefined : active}
          className={
            intro
              ? `flex min-h-[52px] w-full items-center justify-between gap-3 rounded-[12px] border px-3 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 ${feedbackKey === `type:${kind}` ? selectionFeedbackClass : ""} ${active ? "border-[#f04a2a] bg-[#fff0e9] text-[#24140d] dark:border-[#dd7349] dark:bg-[var(--surface-expanded)] dark:text-[#fff4ec]" : "border-[#eadfce] bg-[#fcfaf6] text-[#27241f] dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)] dark:text-[#f1ece4]"}`
              : `flex min-h-[45px] w-full items-center gap-3 px-3 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 ${feedbackKey === `type:${kind}` ? selectionFeedbackClass : ""} ${active ? "bg-[#fff0e9] text-[#24140d] dark:bg-[var(--surface-expanded)] dark:text-[#fff4ec]" : "bg-transparent text-[#38342d] dark:text-[#f1ece4]"}`
          }
        >
          <span className="flex min-w-0 items-center gap-3">
            <SelectionSquare active={active} />
            <span className="font-extrabold text-[length:var(--catalog-text-sm)]">
              {pizzaFlavorKindLabels[kind]}
            </span>
          </span>
          {intro && (
            <ChevronRightIcon
              className="h-4 w-4 shrink-0 text-[#f04a2a]"
              aria-hidden="true"
            />
          )}
        </button>
      );
    });

  return (
    <section ref={refTarget} className={intro ? "mt-0" : "mt-3"}>
      {intro ? (
        <div className="overflow-hidden rounded-[18px] border border-[#eee1d5] bg-white shadow-[0_10px_26px_rgba(43,32,22,0.10)] dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)]">
          <div className="relative h-[168px] overflow-hidden bg-[#f3eadf] dark:bg-[#1b1713]">
            <img
              src={pizzaDoisSaboresImage}
              alt="Pizza com duas metades em destaque"
              className="h-full w-full object-cover"
            />
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/82 via-black/46 to-transparent px-3 pb-3 pt-14 text-white">
              <h3 className="text-[19px] font-extrabold leading-[21px]">
                Pizza com 2 sabores
              </h3>
              <p className="mt-1 max-w-[250px] text-[12px] font-bold leading-[15px] text-white">
                Escolha salgada ou doce para começar.
              </p>
            </div>
          </div>
          <div className="px-3 pb-3 pt-3">
            <p className={pizzaSectionTitleClass}>Escolha o estilo</p>
            <div className="mt-2 grid gap-2">{renderOptions()}</div>
          </div>
        </div>
      ) : (
        <>
          <p className={pizzaSectionTitleClass}>Tipo</p>
          <div className="mt-2 overflow-hidden rounded-[13px] border border-[#e8dfd2] dark:border-[#3a342c] dark:bg-[#151513]">
            {renderOptions()}
          </div>
        </>
      )}
    </section>
  );
}

function PizzaSizeStep({
  refTarget,
  mode,
  allowedSizes,
  selectedSize,
  feedbackKey,
  priceBySize,
  layout = "list",
  onSelect,
}: {
  refTarget: RefObject<HTMLDivElement | null>;
  mode: PizzaMode;
  allowedSizes: PizzaSize[];
  selectedSize: PizzaSize | null;
  feedbackKey: string | null;
  priceBySize?: Partial<Record<PizzaSize, number>>;
  layout?: "list" | "cards";
  onSelect: (size: PizzaSize) => void;
}) {
  void mode;

  return (
    <section ref={refTarget} className="mt-3">
      <p className={pizzaSectionTitleClass}>Tamanho</p>
      <div
        className={
          layout === "cards"
            ? "mt-2 grid grid-cols-1 min-[350px]:grid-cols-3 gap-2"
            : "mt-2 overflow-hidden rounded-[13px] border border-[#e8dfd2] dark:border-[#3a342c] dark:bg-[#151513]"
        }
      >
        {allowedSizes.map((size) => {
          const active = selectedSize === size;
          const price = priceBySize?.[size];
          const label =
            size === "P" ? "Pequena" : size === "M" ? "Média" : "Grande";
          const slices = pizzaSizeLabels[size].slices.toLowerCase();
          if (layout === "cards") {
            return (
              <button
                key={size}
                type="button"
                onClick={() => onSelect(size)}
                aria-pressed={active}
                className={`relative flex min-h-[70px] flex-col justify-between rounded-[12px] border px-2.5 py-2 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 ${feedbackKey === `size:${size}` ? selectionFeedbackClass : ""} ${active ? "border-[#e95532] bg-[#fff3ed] text-[#24140d] dark:border-[#e98a6d] dark:bg-[var(--surface-expanded)] dark:text-[#fff4ec]" : "border-[#e8dfd2] bg-[#fffdfa] text-[#38342d] dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)] dark:text-[#f1ece4]"}`}
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block truncate text-[length:var(--catalog-text-sm)] font-extrabold">
                      {label}
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] font-semibold text-[#716c60] dark:text-[#c9c1b4]">
                      {slices}
                    </span>
                  </span>
                  <SelectionSquare active={active} />
                </span>
                {price !== undefined && (
                  <span className="mt-1 block text-[length:var(--catalog-text-sm)] font-extrabold leading-tight text-[#3d402f] dark:text-[#efe3d1]">
                    R$ {formatPizzaPrice(price)}
                  </span>
                )}
              </button>
            );
          }
          return (
            <button
              key={size}
              type="button"
              onClick={() => onSelect(size)}
              aria-pressed={active}
              className={`flex min-h-[45px] w-full items-center gap-3 border-t border-[#eee6da] px-3 text-left first:border-t-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 dark:border-[var(--catalog-divider)] ${feedbackKey === `size:${size}` ? selectionFeedbackClass : ""} ${active ? "bg-[#fff0e9] text-[#24140d] dark:bg-[var(--surface-expanded)] dark:text-[#fff4ec]" : "bg-transparent text-[#38342d] dark:text-[#f1ece4]"}`}
            >
              <SelectionSquare active={active} />
              <span className="min-w-0 flex-1">
                <span className="block text-[length:var(--catalog-text-sm)] font-extrabold">
                  {label}
                </span>
                <span className="block text-[length:var(--catalog-text-sm)] font-semibold text-[#716c60] dark:text-muted-foreground">
                  {slices}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function FlavorStep({
  refTarget,
  title,
  searchLabel,
  hint,
  flavors,
  selectedKey,
  selectedSize,
  searchValue,
  onSearchChange,
  onSelect,
  hideSearchHeader = false,
}: {
  refTarget: RefObject<HTMLDivElement | null>;
  title: string;
  searchLabel: string;
  hint: string;
  flavors: PizzaFlavorChoice[];
  selectedKey: string | null;
  selectedSize: PizzaSize | null;
  searchValue: string;
  onSearchChange: (value: string) => void;
  onSelect: (key: string) => void;
  hideSearchHeader?: boolean;
}) {
  const disabled = !selectedSize;

  return (
    <div ref={refTarget}>
      {!hideSearchHeader && (
        <StepShell>
          <p className={pizzaSectionTitleClass}>{title}</p>
          <p className="mt-0.5 text-[length:var(--catalog-text-body)] leading-[var(--catalog-choice-leading)] font-semibold text-[#716c60] dark:text-muted-foreground">
            {hint}
          </p>
          <label className="relative mt-2 block h-9 rounded-[12px] border border-[#e8dfd2] bg-[#fbfaf7] dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)]">
            <span className="sr-only">
              Buscar {searchLabel.toLowerCase()} de pizza
            </span>
            <SearchIcon
              className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#716c60] dark:text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={searchValue}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Digite ou role para escolher"
              aria-label={`Buscar ${searchLabel.toLowerCase()} de pizza`}
              className="h-full border-0 bg-transparent pl-8 pr-8 shadow-none focus-visible:ring-0 dark:text-foreground dark:placeholder:text-[#aaa294]"
            />
            {searchValue.trim() && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                className="absolute right-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[#716c60] hover:bg-black/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 dark:text-muted-foreground dark:hover:bg-white/10"
                aria-label="Limpar busca de sabores"
              >
                <XIcon className="h-3.5 w-3.5" />
              </button>
            )}
          </label>
        </StepShell>
      )}
      <div className={`${hideSearchHeader ? "mt-0" : "mt-2"} grid gap-2`}>
        <NameSearchResults
          rows={flavors}
          rank={(flavor) =>
            rankNameOrLiteralMatch(
              flavor.name,
              searchValue,
              flavor.description ?? "",
            )
          }
        >
          {(matches) =>
            matches.map((flavor) => {
              const flavorKey = getPizzaKey(flavor);
              const active = selectedKey === flavorKey;
              const price = selectedSize
                ? getPizzaFlavorPrice(flavor, selectedSize)
                : undefined;
              return (
                <button
                  key={flavorKey}
                  type="button"
                  disabled={disabled || price === undefined}
                  onClick={() => onSelect(flavorKey)}
                  className={`flex min-h-[68px] items-center gap-2 rounded-[13px] border px-2.5 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                    active
                      ? "border-[#f04a2a] bg-[#fff0e9] dark:bg-[var(--surface-expanded)]"
                      : "border-[#ece7dd] bg-[#fbfaf7] dark:border-border/40 dark:bg-card"
                  }`}
                >
                  <PizzaFlavorImage flavor={flavor} />
                  <span className="min-w-0 flex-1">
                    <span className="block line-clamp-2 text-[length:var(--catalog-text-title)] font-extrabold leading-tight text-[#191815] dark:text-foreground">
                      {flavor.name}
                    </span>
                    {flavor.description && (
                      <span
                        className={`mt-0.5 ${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName}`}
                      >
                        {flavor.description}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-right text-[length:var(--catalog-text-sm)] font-extrabold text-[#f04a2a]">
                    {price !== undefined ? formatPizzaPrice(price) : "pendente"}
                  </span>
                </button>
              );
            })
          }
        </NameSearchResults>
      </div>
    </div>
  );
}
function HalfAdjustmentStep({
  refTarget,
  ingredients,
  selected,
  addonGroups,
  selectedComplements,
  preview = false,
  slot,
  editPending = false,
  onToggle,
  onToggleComplement,
  onQuantityChange,
  onConfirm,
  confirmLabel,
}: {
  refTarget: RefObject<HTMLDivElement | null>;
  ingredients: string[];
  selected: string[];
  addonGroups: ScopedPizzaComplementGroup[];
  selectedComplements: Record<string, number>;
  preview?: boolean;
  slot: "flavor1" | "flavor2";
  editPending?: boolean;
  onToggle: (slot: "flavor1" | "flavor2", ingredient: string) => void;
  onToggleComplement: (
    item: ScopedPizzaComplementItem,
    group: ScopedPizzaComplementGroup,
  ) => void;
  onQuantityChange: (
    item: ScopedPizzaComplementItem,
    group: ScopedPizzaComplementGroup,
    quantity: number,
  ) => void;
  onConfirm: () => void;
  confirmLabel: string;
}) {
  const [removalOpen, setRemovalOpen] = useState(false);
  const [addonsOpen, setAddonsOpen] = useState(false);

  useEffect(() => {
    setRemovalOpen(false);
    setAddonsOpen(false);
  }, [slot]);

  return (
    <div
      ref={refTarget}
      className={`mt-2 rounded-[12px] px-1 pb-1 ${
        editPending
          ? "border border-[#f1d78f] bg-[#fff8e8] p-2 dark:border-[#8a6b20] dark:bg-[#272214]"
          : ""
      }`}
    >
      <IngredientRemovalChecklist
        title="Quer retirar algo?"
        slot={slot}
        ingredients={ingredients}
        selected={selected}
        open={removalOpen}
        onOpenChange={setRemovalOpen}
        onToggle={onToggle}
      />
      <HalfAddonsChecklist
        groups={addonGroups}
        selected={selectedComplements}
        open={addonsOpen}
        preview={preview}
        onOpenChange={setAddonsOpen}
        onToggle={onToggleComplement}
        onQuantityChange={onQuantityChange}
      />
      <Button
        type="button"
        onClick={onConfirm}
        className="mx-auto mt-4 flex h-[34px] w-full max-w-[236px] rounded-[11px] text-[length:var(--catalog-text-sm)] font-bold"
      >
        {confirmLabel}
      </Button>
    </div>
  );
}

function IngredientRemovalChecklist({
  title,
  slot,
  ingredients,
  selected,
  open,
  onOpenChange,
  onToggle,
}: {
  title: string;
  slot: "flavor1" | "flavor2";
  ingredients: string[];
  selected: string[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onToggle: (slot: "flavor1" | "flavor2", ingredient: string) => void;
}) {
  const hasIngredients = ingredients.length > 0;

  if (!hasIngredients) return null;

  const isHalf2 = slot === "flavor2";
  const shellClassName = isHalf2
    ? "border-[#d7deca] bg-[#f3f6ec] dark:border-[#78835d] dark:bg-[#1d2118]"
    : "border-[#edcdbb] bg-[#fff4ee] dark:border-[#8f4c1f] dark:bg-[var(--card)]";
  const titleClassName = isHalf2
    ? "text-[#626A49] dark:text-[#cbd8a8]"
    : "text-[#8a4a18] dark:text-[#f0a36e]";
  const selectedDecorationClassName = isHalf2
    ? "decoration-[#626A49]/50"
    : "decoration-[#A65312]/50";

  return (
    <div className={`overflow-hidden rounded-[12px] border ${shellClassName}`}>
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        className="flex min-h-[34px] w-full items-center justify-between gap-3 px-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
        aria-expanded={open}
      >
        <span
          className={`text-[length:var(--catalog-text-sm)] font-extrabold ${titleClassName}`}
        >
          {title}
        </span>
        <span className="flex items-center gap-2 text-[length:var(--catalog-text-sm)] font-semibold text-[#716c60] dark:text-[#c9c1b4]">
          <span>
            {selected.length > 0
              ? `${selected.length} marcado(s)`
              : "(opcional)"}
          </span>
          <ChevronDownIcon
            className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </span>
      </button>
      {open && (
        <div className="border-t border-[#e8dfd2] bg-[#fbfaf7] px-3 pb-2 pt-2 dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)]">
          <div className="grid gap-1.5">
            {ingredients.map((ingredient) => {
              const active = selected.includes(ingredient);
              return (
                <button
                  key={ingredient}
                  type="button"
                  onClick={() => onToggle(slot, ingredient)}
                  className="flex min-h-[30px] items-center gap-2 rounded-[9px] text-left text-[length:var(--catalog-reading-text)] font-semibold text-[#525846] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 dark:text-[#ddd5c8]"
                  aria-pressed={active}
                >
                  <SelectionSquare active={active} />
                  <span
                    className={
                      active
                        ? `line-through ${selectedDecorationClassName}`
                        : ""
                    }
                  >
                    {active ? `Retirar ${ingredient}` : ingredient}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function HalfAddonsChecklist({
  groups,
  selected,
  open,
  preview = false,
  onOpenChange,
  onToggle,
  onQuantityChange,
}: {
  groups: ScopedPizzaComplementGroup[];
  selected: Record<string, number>;
  open: boolean;
  preview?: boolean;
  onOpenChange: (open: boolean) => void;
  onToggle: (
    item: ScopedPizzaComplementItem,
    group: ScopedPizzaComplementGroup,
  ) => void;
  onQuantityChange: (
    item: ScopedPizzaComplementItem,
    group: ScopedPizzaComplementGroup,
    quantity: number,
  ) => void;
}) {
  const selectedCount = getPizzaAddonSelectedItems(groups, selected).reduce(
    (total, selection) => total + selection.quantity,
    0,
  );

  if (groups.length === 0) return null;

  return (
    <div className="mt-2 overflow-hidden rounded-[12px] border border-[#e8dfd2] bg-[#fbfaf7] dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)]">
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        className="flex min-h-[34px] w-full items-center justify-between gap-3 px-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
        aria-expanded={open}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="text-[length:var(--catalog-text-sm)] font-extrabold text-[#8a4a18] dark:text-[#f0a36e]">
            {selectedCount > 0 ? "Adicionais" : "Quer adicionar algo?"}
          </span>
          {preview && <DevPreviewBadge />}
        </span>
        <span className="flex items-center gap-2 text-[length:var(--catalog-text-sm)] font-semibold text-[#716c60] dark:text-[#c9c1b4]">
          <span>
            {selectedCount > 0
              ? `${selectedCount} selecionado${selectedCount > 1 ? "s" : ""}`
              : "(opcional)"}
          </span>
          <ChevronDownIcon
            className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </span>
      </button>
      {open && (
        <div className="px-3 pb-2">
          <div className="grid gap-1.5">
            {groups.map((group) => (
              <div
                key={group.documentKey ?? group.name}
                className="grid gap-1.5"
              >
                {groups.length > 1 && (
                  <p className="px-0.5 text-[10px] font-bold text-[#716c60] dark:text-muted-foreground">
                    {group.name}
                    {group.maxSelections !== undefined
                      ? ` · até ${group.maxSelections}`
                      : ""}
                  </p>
                )}
                {group.items.map((item) => {
                  const key = getCustomizationKey(item);
                  const quantity = key ? (selected[key] ?? 0) : 0;
                  const active = quantity > 0;
                  const maxQuantity = getPizzaAddonMaxQuantity(item);
                  const showQuantityStepper = active && maxQuantity > 1;
                  return (
                    <div
                      key={key || item.name}
                      className={`flex min-h-[36px] items-center justify-between gap-3 rounded-[9px] text-left text-[length:var(--catalog-reading-text)] font-semibold ${
                        active
                          ? "text-[#8a4a18] dark:text-[#f0a36e]"
                          : "text-[#525846] dark:text-[#ddd5c8]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onToggle(item, group)}
                        aria-pressed={active}
                        className="flex min-w-0 flex-1 items-center gap-2 rounded-[8px] py-1 pr-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
                      >
                        <SelectionSquare active={active} />
                        <span className="truncate">{item.name}</span>
                      </button>
                      {showQuantityStepper && (
                        <PizzaAddonQuantityStepper
                          itemName={item.name}
                          quantity={quantity}
                          maxQuantity={maxQuantity}
                          onChange={(nextQuantity) =>
                            onQuantityChange(item, group, nextQuantity)
                          }
                        />
                      )}
                      {!showQuantityStepper && (
                        <span
                          className="h-6 w-14 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span className="min-w-[58px] shrink-0 text-right font-extrabold text-[#3d402f] dark:text-[#efe3d1]">
                        + R$ {formatPizzaPrice(item.price ?? 0)}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function DevPreviewBadge() {
  return (
    <span className="inline-flex h-[16px] shrink-0 items-center rounded-full border border-[#ded6c7] bg-[#f7f4ed] px-1.5 text-[8px] font-extrabold uppercase tracking-wide text-[#716c60] dark:border-[#5a5548] dark:bg-[#24221c] dark:text-[#ddd5c8]">
      PRÉVIA DEV
    </span>
  );
}

function BorderStep({
  refTarget,
  choices,
  selectedKey,
  feedbackKey,
  onSelect,
}: {
  refTarget: RefObject<HTMLDivElement | null>;
  choices: PizzaBorderChoice[];
  selectedKey: string | null;
  feedbackKey: string | null;
  onSelect: (key: string) => void;
}) {
  return (
    <section ref={refTarget} className="mt-3">
      <p className={pizzaSectionTitleClass}>Borda</p>
      <div className="mt-2 grid gap-1.5">
        {choices.map((choice) => {
          const active = selectedKey === choice.key;
          return (
            <button
              key={choice.key}
              type="button"
              onClick={() => onSelect(choice.key)}
              aria-pressed={active}
              className={`flex min-h-[42px] items-center justify-between gap-3 rounded-[11px] border px-3 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 ${feedbackKey === `border:${choice.key}` ? selectionFeedbackClass : ""} ${active ? "border-[#f04a2a] bg-[#fff0e9] dark:bg-[var(--surface-expanded)]" : "border-[#e8dfd2] bg-[#fbfaf7] dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)]"}`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <SelectionSquare active={active} />
                <span className="truncate font-extrabold text-[length:var(--catalog-text-sm)] text-[#24241f] dark:text-foreground">
                  {choice.name}
                </span>
              </span>
              {choice.price ? (
                <span className="text-[length:var(--catalog-text-sm)] font-extrabold text-[#3d402f] dark:text-[#efe3d1]">
                  + R$ {formatPizzaPrice(choice.price)}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function ConfirmedHalvesContext({
  flavor1Name,
  flavor2Name,
  flavor1Details,
  flavor2Details,
  onEditFlavor1,
  onEditFlavor2,
}: {
  flavor1Name?: string;
  flavor2Name?: string;
  flavor1Details: string[];
  flavor2Details: string[];
  onEditFlavor1: () => void;
  onEditFlavor2: () => void;
}) {
  return (
    <section className="mt-3 grid gap-2 text-[length:var(--catalog-reading-text)]">
      <div className="grid gap-1.5">
        <GlobalAddonsHalfSummary
          label="Metade 1"
          flavorName={flavor1Name}
          details={flavor1Details}
          onEdit={onEditFlavor1}
        />
        <GlobalAddonsHalfSummary
          label="Metade 2"
          flavorName={flavor2Name}
          details={flavor2Details}
          onEdit={onEditFlavor2}
        />
      </div>
    </section>
  );
}

function formatGlobalAddonsRemovalContext(count: number) {
  if (count <= 0) return "Sem retiradas";
  if (count === 1) return "01 item retirado";
  return `${formatItemCount(count)} retirados`;
}

function buildConfirmedHalfDetails(
  removalCount: number,
  complementSummary: string,
) {
  const details = [formatGlobalAddonsRemovalContext(removalCount)];
  if (complementSummary) {
    details.push(`Adicionais: ${complementSummary}`);
  }
  return details;
}

type PizzaAddonSelection = {
  item: {
    _id?: string;
    documentKey?: string;
    name?: string;
    price?: number;
  };
  quantity: number;
};

function formatAddonSelectionName({ item, quantity }: PizzaAddonSelection) {
  return `${item.name ?? "Adicional"}${quantity > 1 ? ` · ${formatItemQuantity(quantity)}` : ""}`;
}

function FinalHalfSummary({
  label,
  flavorName,
  removed,
  addons,
  onEdit,
}: {
  label: "Metade 1" | "Metade 2";
  flavorName?: string;
  removed: string[];
  addons: PizzaAddonSelection[];
  onEdit: () => void;
}) {
  const isHalf2 = label === "Metade 2";
  const shellClassName = isHalf2
    ? "rounded-[12px] border border-[#d7deca] bg-[#f3f6ec] px-3 py-[7px] dark:border-[#78835d] dark:bg-[#1d2118]"
    : "rounded-[12px] border border-[#edcdbb] bg-[#fff4ee] px-3 py-[7px] dark:border-[#8f4c1f] dark:bg-[var(--card)]";
  const titleClassName = isHalf2
    ? "text-[#626A49] dark:text-[#cbd8a8]"
    : "text-[#8a4a18] dark:text-[#f0a36e]";
  const editLabel = `Editar ${label}`;

  return (
    <section className={shellClassName}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p
            className={`text-[length:var(--catalog-text-sm)] font-extrabold uppercase tracking-wide ${titleClassName}`}
          >
            <OrderItemSectionText text={label} />
          </p>
          <p className="mt-0.5 line-clamp-2 text-[length:var(--catalog-reading-text)] font-extrabold leading-snug text-[#24241f] dark:text-foreground">
            {flavorName ?? "pendente"}
          </p>
        </div>
        <FinalReviewChevronButton ariaLabel={editLabel} onEdit={onEdit} />
      </div>
      <div className="mt-1.5 grid gap-1 text-[length:var(--catalog-reading-text)]">
        <div>
          <p className="font-semibold leading-snug text-[#6d685d] dark:text-[#c9c1b4]">
            <span className="font-extrabold">Retiradas</span>
            <span className="text-[#8a8579] dark:text-[#aaa294]"> · </span>
            <span className="text-[#525846] dark:text-[#ddd5c8]">
              {removed.length > 0 ? removed.join(", ") : "Sem retiradas"}
            </span>
          </p>
        </div>
        {addons.length > 0 && (
          <div>
            <p className="font-semibold leading-snug text-[#6d685d] dark:text-[#c9c1b4]">
              <span className="font-extrabold">Adicionais</span>
              <span className="text-[#8a8579] dark:text-[#aaa294]"> · </span>
              <span className="text-[#525846] dark:text-[#ddd5c8]">
                {addons.map(formatAddonSelectionName).join(", ")}
              </span>
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

function FinalGlobalAddonsSummary({
  items,
  preview,
  onEdit,
}: {
  items: PizzaAddonSelection[];
  preview: boolean;
  onEdit: () => void;
}) {
  return (
    <section className="rounded-[12px] border border-[#eee6da] bg-white px-3 py-2 dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="text-[length:var(--catalog-text-sm)] font-extrabold uppercase tracking-wide text-[#716c60] dark:text-muted-foreground">
              {items.length > 1 ? "Adicionais da pizza" : "Adicional da pizza"}
            </p>
            {preview && <DevPreviewBadge />}
          </div>
          <div className="mt-1 grid gap-0.5 text-[length:var(--catalog-reading-text)] font-semibold text-[#525846] dark:text-[#ddd5c8]">
            {items.map((selection) => (
              <p key={getCustomizationKey(selection.item)}>
                {formatAddonSelectionName(selection)}
              </p>
            ))}
          </div>
        </div>
        <FinalReviewChevronButton
          ariaLabel="Editar adicionais da pizza"
          onEdit={onEdit}
        />
      </div>
    </section>
  );
}
function FinalPriceSummary({
  mode,
  flavorUnitPrice,
  borderPrice,
  half1Addons,
  half2Addons,
  globalAddons,
  total,
  preview,
}: {
  mode: PizzaMode;
  flavorUnitPrice?: number;
  borderPrice?: number;
  half1Addons: PizzaAddonSelection[];
  half2Addons: PizzaAddonSelection[];
  globalAddons: PizzaAddonSelection[];
  total?: number;
  preview: boolean;
}) {
  const sumSelections = (items: PizzaAddonSelection[]) =>
    items.reduce(
      (sum, selection) =>
        sum + (selection.item.price ?? 0) * selection.quantity,
      0,
    );
  const half1AddonsTotal = sumSelections(half1Addons);
  const half2AddonsTotal = sumSelections(half2Addons);
  const globalAddonsTotal = sumSelections(globalAddons);
  const rows = [
    flavorUnitPrice !== undefined
      ? {
          label: mode === "double" ? "Sabores pela média" : "Pizza",
          value: flavorUnitPrice,
          prefix: "",
        }
      : null,
    borderPrice !== undefined && borderPrice > 0
      ? {
          label: "Borda",
          value: borderPrice,
          prefix: "+",
        }
      : null,
    half1AddonsTotal > 0
      ? {
          label: "Adicionais da Metade 1",
          value: half1AddonsTotal,
          prefix: "+",
        }
      : null,
    half2AddonsTotal > 0
      ? {
          label: "Adicionais da Metade 2",
          value: half2AddonsTotal,
          prefix: "+",
        }
      : null,
    globalAddonsTotal > 0
      ? {
          label: "Adicional da pizza",
          value: globalAddonsTotal,
          prefix: "+",
        }
      : null,
  ].filter(Boolean) as Array<{ label: string; value: number; prefix: string }>;

  return (
    <section className="rounded-[13px] border border-[#eee6da] bg-white px-3 py-3 dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)]">
      <div className="flex items-end justify-between gap-3">
        <p className="text-[length:var(--catalog-text-sm)] font-extrabold uppercase tracking-wide text-[#716c60] dark:text-muted-foreground">
          {preview ? "Total da prévia" : "Total da pizza"}
        </p>
        {total !== undefined && (
          <p className={`text-[#f04a2a] ${catalogActionMoneyClassName}`}>
            {formatPizzaPrice(total)}
          </p>
        )}
      </div>
      <div className="mt-3 grid gap-1 border-t border-[#eee6da] pt-2 text-[length:var(--catalog-reading-text)] leading-[var(--catalog-reading-leading)] dark:border-[var(--catalog-divider)]">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between gap-3"
          >
            <span className="font-medium text-[#756f63] dark:text-[#c9c1b4]">
              <OrderItemSectionText text={row.label} />
            </span>
            <span className="shrink-0 font-bold text-[#3a3831] dark:text-foreground">
              {row.prefix}
              {formatPizzaPrice(row.value)}
            </span>
          </div>
        ))}
        {total !== undefined && (
          <div className="mt-1 flex items-center justify-between gap-3 border-t border-[#eee6da] pt-2 dark:border-[var(--catalog-divider)]">
            <span className="font-extrabold text-[#24241f] dark:text-foreground">
              Total
            </span>
            <span
              className={`shrink-0 text-[#f04a2a] ${catalogActionMoneyClassName}`}
            >
              {formatPizzaPrice(total)}
            </span>
          </div>
        )}
      </div>
    </section>
  );
}

type FinalReviewCompactRow = {
  label: string;
  value: string;
  ariaLabel: string;
  onEdit: () => void;
};

function FinalReviewCompactGroup({ rows }: { rows: FinalReviewCompactRow[] }) {
  if (rows.length === 0) return null;

  return (
    <section className="overflow-hidden rounded-[12px] border border-[#eee6da] bg-white dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)]">
      {rows.map((row, index) => (
        <Fragment key={row.label}>
          {index > 0 && (
            <div
              className="h-px bg-[#eee6da] dark:bg-[var(--catalog-control-surface)]"
              aria-hidden="true"
            />
          )}
          <FinalReviewCompactLine {...row} />
        </Fragment>
      ))}
    </section>
  );
}

function FinalReviewCompactLine({
  label,
  value,
  ariaLabel,
  onEdit,
}: {
  label: string;
  value: string;
  ariaLabel: string;
  onEdit: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onEdit}
      className="grid min-h-[42px] w-full grid-cols-[82px_minmax(0,1fr)_auto] items-center gap-2 px-3 py-2 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
      aria-label={ariaLabel}
    >
      <span className="text-[length:var(--catalog-reading-text)] font-bold text-[#716c60] dark:text-muted-foreground">
        <OrderItemSectionText text={label} />
      </span>
      <span className="min-w-0 break-words text-[length:var(--catalog-reading-text)] font-semibold text-[#525846] dark:text-[#ddd5c8]">
        {value}
      </span>
      <FinalReviewChevronRightIcon />
    </button>
  );
}

function FinalReviewChevronButton({
  ariaLabel,
  onEdit,
}: {
  ariaLabel: string;
  onEdit: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onEdit}
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#f04a2a] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
      aria-label={ariaLabel}
    >
      <FinalReviewChevronRightIcon />
    </button>
  );
}

function FinalReviewChevronRightIcon() {
  return (
    <ChevronRightIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
  );
}

function formatFinalObservationLine(value: string) {
  const firstLine = value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find(Boolean);
  return firstLine || "Sem observação";
}

function GlobalAddonsHalfSummary({
  label,
  flavorName,
  details,
  onEdit,
}: {
  label: "Metade 1" | "Metade 2";
  flavorName?: string;
  details: string[];
  onEdit: () => void;
}) {
  const isHalf2 = label === "Metade 2";
  const shellClassName = isHalf2
    ? "rounded-[12px] border border-[#d7deca] bg-[#f3f6ec] px-3 py-2 dark:border-[#78835d] dark:bg-[#1d2118]"
    : "rounded-[12px] border border-[#eee6da] bg-[#fcfaf6] px-3 py-2 dark:border-[#8f4c1f] dark:bg-[var(--card)]";
  const ariaFlavorName = flavorName ?? "pendente";

  return (
    <button
      type="button"
      onClick={onEdit}
      aria-label={`Editar ${label}, sabor ${ariaFlavorName}`}
      className={`${shellClassName} w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p
            className={`text-[length:var(--catalog-text-sm)] font-extrabold uppercase tracking-wide ${
              isHalf2
                ? "text-[#626A49] dark:text-[#cbd8a8]"
                : "text-[#8a4a18] dark:text-[#f0a36e]"
            }`}
          >
            {label}
          </p>
          <p className="mt-0.5 line-clamp-2 text-[length:var(--catalog-reading-text)] font-extrabold leading-snug text-[#24241f] dark:text-foreground">
            {flavorName ?? "pendente"}
          </p>
          <div className="mt-1 grid gap-0.5">
            {details.map((detail) => (
              <p
                key={detail}
                className="break-words text-[length:var(--catalog-reading-text)] font-semibold text-[#716c60] dark:text-[#c9c1b4]"
              >
                {detail}
              </p>
            ))}
          </div>
        </div>
        <ChevronDownIcon
          className="mt-4 h-3.5 w-3.5 shrink-0 text-[#f04a2a]"
          aria-hidden="true"
        />
      </div>
    </button>
  );
}

function AddonsStep({
  refTarget,
  title,
  groups,
  selected,
  preview = false,
  showGroupTitles = true,
  onToggle,
  onQuantityChange,
}: {
  refTarget: RefObject<HTMLDivElement | null>;
  title: string;
  groups: ScopedPizzaComplementGroup[];
  selected: Record<string, number>;
  preview?: boolean;
  showGroupTitles?: boolean;
  onToggle: (
    item: ScopedPizzaComplementItem,
    group: ScopedPizzaComplementGroup,
  ) => void;
  onQuantityChange: (
    item: ScopedPizzaComplementItem,
    group: ScopedPizzaComplementGroup,
    quantity: number,
  ) => void;
}) {
  if (groups.length === 0) return null;

  return (
    <section ref={refTarget} className="mt-3">
      <div className="flex items-center gap-1.5">
        <p className={pizzaSectionTitleClass}>{title}</p>
        {preview && <DevPreviewBadge />}
      </div>
      <div className="mt-2 grid gap-2">
        {groups.map((group) => (
          <div key={group.name} className="grid gap-1.5">
            {showGroupTitles && (
              <p className="text-[length:var(--catalog-text-sm)] font-bold text-[#716c60] dark:text-muted-foreground">
                {group.name}
              </p>
            )}
            {group.items.map((item) => {
              const key = getCustomizationKey(item);
              const quantity = key ? (selected[key] ?? 0) : 0;
              const active = quantity > 0;
              const maxQuantity = getPizzaAddonMaxQuantity(item);
              const showQuantityStepper = active && maxQuantity > 1;
              return (
                <div
                  key={key || item.name}
                  className={`flex min-h-[42px] items-center gap-3 rounded-[10px] border px-2.5 py-1.5 text-left transition-colors ${active ? "border-[#efb8a7] bg-[#fff7f2] dark:border-[#744033] dark:bg-[var(--surface-expanded)]" : "border-[#e8dfd2] bg-[#fbfaf7] dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)]"}`}
                >
                  <button
                    type="button"
                    onClick={() => onToggle(item, group)}
                    aria-pressed={active}
                    className="flex min-w-0 flex-1 items-center gap-2 rounded-[8px] py-1 pr-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
                  >
                    <SelectionSquare active={active} />
                    <span className="break-words font-bold text-[length:var(--catalog-reading-text)] text-[#24241f] dark:text-foreground">
                      {item.name}
                    </span>
                  </button>
                  {showQuantityStepper && (
                    <PizzaAddonQuantityStepper
                      itemName={item.name}
                      quantity={quantity}
                      maxQuantity={maxQuantity}
                      onChange={(nextQuantity) =>
                        onQuantityChange(item, group, nextQuantity)
                      }
                    />
                  )}
                  {!showQuantityStepper && (
                    <span className="h-6 w-14 shrink-0" aria-hidden="true" />
                  )}
                  <span className="min-w-[58px] text-right font-extrabold text-[length:var(--catalog-text-sm)] text-[#3d402f] dark:text-[#efe3d1]">
                    {item.price
                      ? `+ R$ ${formatPizzaPrice(item.price)}`
                      : "R$ 0,00"}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}

function PizzaAddonQuantityStepper({
  itemName,
  quantity,
  maxQuantity,
  minQuantity = 1,
  onChange,
}: {
  itemName: string;
  quantity: number;
  maxQuantity: number;
  minQuantity?: number;
  onChange: (quantity: number) => void;
}) {
  return (
    <CatalogItemQuantity
      name={itemName}
      quantity={quantity}
      minQuantity={minQuantity}
      maxQuantity={maxQuantity}
      onChange={onChange}
    />
  );
}

function ObservationSummaryStep({
  refTarget,
  buttonRef,
  value,
  onOpen,
}: {
  refTarget: RefObject<HTMLDivElement | null>;
  buttonRef: RefObject<HTMLButtonElement | null>;
  value: string;
  onOpen: () => void;
}) {
  const summaryValue = formatObservationSummaryValue(value);

  return (
    <div ref={refTarget} className="mt-2">
      <CompactSettingRow
        buttonRef={buttonRef}
        label="Observação"
        value={summaryValue}
        ariaLabel={formatObservationSummaryAriaLabel(value)}
        onClick={onOpen}
      />
    </div>
  );
}

function formatObservationSummaryValue(value: string) {
  const firstLine = value.split(/\r?\n/)[0].replace(/\s+/g, " ").trim();
  return firstLine || "Sem observação";
}

function formatObservationSummaryAriaLabel(value: string) {
  const normalizedValue = value.replace(/\s+/g, " ").trim();
  if (!normalizedValue) {
    return "Sem observação. Toque para editar.";
  }
  return `Observação: ${normalizedValue}. Toque para editar.`;
}

function ObservationStep({
  refTarget,
  value,
  expanded,
  onChange,
  onExpandedChange,
  onClose,
}: {
  refTarget: RefObject<HTMLDivElement | null>;
  value: string;
  expanded: boolean;
  onChange: (value: string) => void;
  onExpandedChange: (expanded: boolean) => void;
  onClose: () => void;
}) {
  return (
    <section ref={refTarget} className="mt-3">
      <p className={pizzaSectionTitleClass}>Observação</p>
      <div className="relative mt-2">
        <textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Algum detalhe para esta pizza?"
          className={`w-full resize-none rounded-[12px] border border-[#e4dbcf] bg-[#fbfaf7] px-3 py-2 pb-8 pr-11 text-[length:var(--catalog-reading-text)] font-medium outline-none transition-[height,border-color] duration-200 ease-out placeholder:text-[#8f948b] focus-visible:border-[#d9c7b6] focus-visible:ring-2 focus-visible:ring-primary/20 motion-reduce:transition-none dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)] dark:text-foreground dark:placeholder:text-[#aaa294] dark:focus-visible:border-[#6d5c4c] ${
            expanded ? "h-[132px]" : "h-[68px]"
          }`}
        />
        <button
          type="button"
          onClick={() => onExpandedChange(!expanded)}
          aria-label={expanded ? "Recolher observação" : "Expandir observação"}
          className="absolute bottom-1.5 right-1.5 flex h-8 w-8 items-center justify-center rounded-full text-[#716c60] transition-colors hover:bg-[#eee6da] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 dark:text-muted-foreground dark:hover:bg-white/10"
        >
          {expanded ? (
            <Minimize2Icon className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Maximize2Icon className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>
      <div className="mt-2 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[34px] rounded-[11px] border border-[#e1d8c8] bg-[#fbfaf7] px-3 text-[length:var(--catalog-text-sm)] font-bold text-[#626a49] transition-colors hover:bg-[#f3eee5] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)] dark:text-[#cbd8a8] dark:hover:bg-[#22221d]"
        >
          Concluir
        </button>
      </div>
    </section>
  );
}

type PizzaHalfTone = "flavor1" | "flavor2";

type PizzaHalfVisualState =
  | "activeHalf1"
  | "activeHalf2"
  | "confirmedInactiveHalf1"
  | "confirmedInactiveHalf2"
  | "unavailable"
  | "editPending";

function resolvePizzaHalfVisualState(
  tone: PizzaHalfTone,
  state: {
    active: boolean;
    choosing: boolean;
    confirmed: boolean;
    disabled: boolean;
    editPending: boolean;
  },
): PizzaHalfVisualState {
  if (state.editPending) return "editPending";
  if (state.disabled) return "unavailable";
  if (state.active || state.choosing)
    return tone === "flavor1" ? "activeHalf1" : "activeHalf2";
  if (state.confirmed)
    return tone === "flavor1"
      ? "confirmedInactiveHalf1"
      : "confirmedInactiveHalf2";
  return "unavailable";
}

function getPizzaHalfVisualStateClasses(
  tone: PizzaHalfTone,
  visualState: PizzaHalfVisualState,
) {
  const halfTone = getHalfTone(tone);

  if (visualState === "editPending") {
    return {
      surface: "bg-[#fff8e8] dark:bg-[#272214]",
      contextualSurface: "bg-[#fff8e8] dark:bg-[#272214]",
      border: "border-[#f1d78f] dark:border-[#8a6b20]",
      title: "text-[#8a5a0a] dark:text-[#f0ca6a]",
      elevation: "",
      pulseRgb: halfTone.pulseRgb,
    };
  }

  if (visualState === "unavailable") {
    return {
      surface:
        "bg-[#ebe8df] text-[#777164] dark:bg-[#1a1a17] dark:text-[#aaa294]",
      contextualSurface: "bg-[#f6f4ef] dark:bg-[#171713]",
      border: "border-transparent dark:border-[#2a2923]",
      title: "text-[#777164] dark:text-[#aaa294]",
      elevation: "",
      pulseRgb: halfTone.pulseRgb,
    };
  }

  if (visualState === "activeHalf1" || visualState === "activeHalf2") {
    return {
      surface: halfTone.activeSurface,
      contextualSurface: halfTone.contentSurface,
      border: halfTone.border,
      title: halfTone.activeTitle,
      elevation: halfTone.activeElevation,
      pulseRgb: halfTone.pulseRgb,
    };
  }

  return {
    surface: halfTone.confirmedSurface,
    contextualSurface: halfTone.confirmedSurface,
    border: halfTone.border,
    title: halfTone.title,
    elevation: "",
    pulseRgb: halfTone.pulseRgb,
  };
}

function getHalfTone(tone: PizzaHalfTone) {
  if (tone === "flavor2") {
    return {
      border: "border-[#d7deca]",
      activeSurface: "bg-[#e7ebdd] dark:bg-[#24271e]",
      contentSurface: "bg-[#f3f6ec] dark:bg-[#1d2118]",
      confirmedSurface: "bg-[#f8faf3] dark:bg-[#191d15]",
      title: "text-[#626A49] dark:text-[#cbd8a8]",
      activeTitle: "text-[#4f5734] dark:text-[#dce8bd]",
      activeElevation:
        "shadow-[0_2px_8px_rgba(98,106,73,0.12)] dark:shadow-[0_2px_8px_rgba(148,161,105,0.14)]",
      pulseRgb: halfPulseRgb.flavor2.day,
    };
  }
  return {
    border: "border-[#edcdbb] dark:border-[#8f4c1f]",
    activeSurface: "bg-[#ffeadf] dark:bg-[var(--surface-expanded)]",
    contentSurface: "bg-[#fff4ee] dark:bg-[var(--card)]",
    confirmedSurface: "bg-[#fff8f4] dark:bg-[#1f1b17]",
    title: "text-[#A65312] dark:text-[#f0a36e]",
    activeTitle: "text-[#8c410d] dark:text-[#ffc19b]",
    activeElevation:
      "shadow-[0_2px_8px_rgba(166,83,18,0.11)] dark:shadow-[0_2px_8px_rgba(224,130,74,0.13)]",
    pulseRgb: halfPulseRgb.flavor1.day,
  };
}
function PizzaFlavorImage({ flavor }: { flavor: PizzaFlavorChoice }) {
  if (flavor.imageUrl) {
    return (
      <span className="h-10 w-10 shrink-0 overflow-hidden rounded-[9px] bg-[#fde5d6]">
        <img
          src={flavor.imageUrl}
          alt={flavor.name}
          className="h-full w-full object-cover"
          loading="lazy"
        />
      </span>
    );
  }
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[9px] bg-[#fde5d6]">
      <span className="font-serif text-[18px] font-bold text-[#6a742b]">A</span>
    </span>
  );
}
