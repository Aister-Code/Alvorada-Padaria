import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type RefObject,
  type ReactNode,
  type UIEvent,
} from "react";
import { useTheme } from "next-themes";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  CupSodaIcon,
  DownloadIcon,
  ExternalLinkIcon,
  GiftIcon,
  HelpCircleIcon,
  HamburgerIcon,
  MessageCircleIcon,
  MoonIcon,
  PizzaIcon,
  SearchIcon,
  Share2Icon,
  ShoppingBagIcon,
  SparklesIcon,
  SoupIcon,
  StarIcon,
  StoreIcon,
  SmartphoneIcon,
  SunIcon,
  Trash2Icon,
  TrophyIcon,
  TypeIcon,
  UtensilsCrossedIcon,
  UserIcon,
  WheatIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import alvoradaInstitutionalSignature from "@/assets/branding/alvorada-signature-horizontal-v2-dark.png";
import alvoradaInstitutionalWordmark from "@/assets/branding/alvorada-wordmark-v2-dark.png";
import alvoradaHeroGastronomico from "@/assets/catalog/alvorada-hero-gastronomico-oficial-v1.png";
import pizzaDoisSaboresImage from "@/assets/catalog/pizza-dois-sabores-realista.png";
import ProductSheet from "./_components/ProductSheet.tsx";
import {
  catalogDockDividerClassName,
  catalogDockDividerFillClassName,
  catalogHeaderDividerClassName,
  catalogPanelActionDividerClassName,
  catalogPanelTitleClassName,
  catalogProductDescriptionToneClassName,
} from "./_components/CatalogChoicePrimitives.tsx";
import {
  getBagComposition,
  getBagReviewSections,
} from "./_components/bagReviewUtils";
import PizzaBuilder from "./_components/PizzaBuilder.tsx";
import { withApprovedCatalogImages } from "./_components/catalogProductImages";
import { getCustomerPanelLayout } from "./_components/customerPanelLayout";
import {
  getCustomerName,
  readVisitorContact,
  saveVisitorContact,
} from "./_components/visitorContact";
import {
  createCatalogSession,
  orderFeaturedFirst,
  orderTraditionalSandwiches,
  type CatalogDaypart,
  type CatalogMerchandising,
} from "@/convex/catalog/merchandisingUtils";
import type {
  HighlightSelection,
  PublicHighlights,
} from "@/convex/catalog/highlightsUtils";

import { HeaderSurfaceBackButton } from "./_components/HeaderSurfaceBackButton.tsx";
import type {
  PizzaCartSelection,
  Product,
  ProductCustomization,
  ProductOption,
} from "./_components/ProductSheet.tsx";
import {
  getPizzaFlavorPrice,
  getPizzaKey,
  type PizzaFlavorChoice,
  type PizzaMode,
  type PizzaSize,
} from "./_components/pizzaBuilderUtils.ts";

const CatalogHighlightsContext = createContext<HighlightSelection[] | null>(
  null,
);

type CategoryDoc = {
  _id: Id<"categories">;
  icon: string;
  name: string;
};

type ProductDoc = {
  _id: Id<"products">;
  _creationTime: number;
  documentKey?: string;
  productType?: string;
  catalogProductType?: string;
  productKind?: string;
  name: string;
  catalogDisplayName?: string;
  description?: string;
  price?: number;
  basePrice?: number;
  priceFrom?: number;
  compareAtPrice?: number;
  sellable?: boolean;
  hasOptions?: boolean;
  source?: "structured" | "legacy";
  options?: ProductOption[];
  imageUrl?: string;
  active: boolean;
  featured: boolean;
  spotlightTag?: CatalogSpotlightTagId;
  categoryId: Id<"categories">;
  hasSizes?: boolean;
  sizes?: Array<{ label: string; extraPrice: number }>;
  legacySizes?: Array<{ label: string; extraPrice: number }>;
  fallbackConfiguration?: ProductCustomization;
  cartImageComposition?: Product["cartImageComposition"];
  cartReview?: Product["cartReview"];
};

type VisualCartItem = {
  product: Product;
  quantity: number;
};

type CartAddFeedback = {
  sequence: number;
  kind: "first" | "update";
};

const CATALOG_CART_FIRST_FEEDBACK_MS = 1600;
const CATALOG_CART_UPDATE_FEEDBACK_MS = 700;
const CATALOG_WHATSAPP_HELP_URL =
  "https://wa.me/5569992720689?text=Ol%C3%A1%2C%20preciso%20de%20ajuda%20com%20o%20card%C3%A1pio%20da%20Alvorada.";

type PizzaBuilderState = {
  mode: PizzaMode;
  initialFlavor: PizzaFlavorChoice | null;
  flavors: PizzaFlavorChoice[];
  fallbackConfiguration?: ProductCustomization | null;
  heroImageUrl?: string;
  initialSelection?: PizzaCartSelection | null;
  editingCartKey?: string;
};

type PizzaKind = "savory" | "sweet";
type PizzaFlavorWithKind = PizzaFlavorChoice & {
  pizzaKind: PizzaKind;
};

type CatalogSpotlightTagId =
  "deSempre" | "maisPedido" | "promocao" | "novidade" | "feitoNaHora";

const catalogSpotlightTags: Record<
  CatalogSpotlightTagId,
  {
    label: string;
    backgroundClassName: string;
    foregroundClassName: string;
  }
> = {
  deSempre: {
    label: "De sempre",
    backgroundClassName: "bg-[#FACC15]",
    foregroundClassName: "text-[#1F2937]",
  },
  maisPedido: {
    label: "Mais pedido",
    backgroundClassName: "bg-[#2563EB]",
    foregroundClassName: "text-white",
  },
  promocao: {
    label: "Promoção",
    backgroundClassName: "bg-[#E60023]",
    foregroundClassName: "text-white",
  },
  novidade: {
    label: "Novidade",
    backgroundClassName: "bg-[#7c3aed]",
    foregroundClassName: "text-white",
  },
  feitoNaHora: {
    label: "Feito na hora",
    backgroundClassName: "bg-[#00875a]",
    foregroundClassName: "text-white",
  },
};

type CatalogCategoryKey =
  | "highlights"
  | "lanches"
  | "pizzas"
  | "bebidas"
  | "padaria"
  | "porcoes"
  | "caldos"
  | "conveniencia";

type CatalogCategorySlot = {
  key: CatalogCategoryKey;
  label: string;
  aliases: string[];
  icon: LucideIcon;
};

type SearchScopeKey = "all" | CatalogCategoryKey;

type HeaderSurface =
  | "rail"
  | "customer"
  | "promotions"
  | "actions"
  | "benefits"
  | "loyalty"
  | "status"
  | null;
type CatalogTextScale = "compact" | "normal" | "large";
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
};
type VisitorContact = {
  name: string;
  phone: string;
};
type CustomerMemberFeatureKey =
  "orders" | "promotions" | "benefits" | "actions" | "loyalty" | "account";
type CustomerMemberFeature = {
  key: CustomerMemberFeatureKey;
  label: string;
  description?: string;
  surface?: Exclude<HeaderSurface, null>;
  enabled: boolean;
  available: boolean;
};
type CatalogAnnouncementDismissPolicy =
  "next_access" | "hours" | "tomorrow" | "campaign" | "always";
type CatalogAnnouncementConfig = {
  id: string;
  enabled: boolean;
  text: string;
  dismissPolicy: CatalogAnnouncementDismissPolicy;
  repeatLimit: "unlimited" | number;
};
type CatalogPromotionState = "available" | "locked";
type CatalogPromotion = {
  id: string;
  title: string;
  description?: string;
  state: CatalogPromotionState;
  published: boolean;
};

const headerJourneyItems: Array<{
  key: Exclude<HeaderSurface, null>;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
}> = [
  {
    key: "promotions",
    label: "Promoções",
    shortLabel: "Promoções",
    icon: SparklesIcon,
  },
  {
    key: "actions",
    label: "Minhas ações",
    shortLabel: "Ações",
    icon: StarIcon,
  },
  {
    key: "benefits",
    label: "Cupons e benefícios",
    shortLabel: "Benefícios",
    icon: GiftIcon,
  },
  {
    key: "loyalty",
    label: "Fidelidade",
    shortLabel: "Fidelidade",
    icon: TrophyIcon,
  },
];
const catalogPromotionExperience: {
  unlocked: number;
  total: number;
  items: CatalogPromotion[];
} = {
  unlocked: 2,
  total: 4,
  items: [
    {
      id: "frete-gratis-60",
      title: "Frete grátis",
      description: "Em pedidos acima de R$ 60,00",
      state: "available",
      published: true,
    },
    {
      id: "combo-da-semana",
      title: "Combo da semana",
      state: "locked",
      published: true,
    },
  ],
};
const publishedCatalogPromotions = catalogPromotionExperience.items.filter(
  (promotion) => promotion.published,
);
const hasPublishedCatalogPromotions = publishedCatalogPromotions.length > 0;
const customerMemberFeatures: CustomerMemberFeature[] = [
  {
    key: "orders",
    label: "Meus pedidos",
    description: "Acompanhar",
    enabled: true,
    available: false,
  },
  {
    key: "promotions",
    label: "Promoções",
    surface: "promotions",
    enabled: true,
    available: hasPublishedCatalogPromotions,
  },
  {
    key: "benefits",
    label: "Benefícios",
    surface: "benefits",
    enabled: true,
    available: false,
  },
  {
    key: "actions",
    label: "Ações",
    surface: "actions",
    enabled: true,
    available: false,
  },
  {
    key: "loyalty",
    label: "Fidelidade",
    surface: "loyalty",
    enabled: true,
    available: false,
  },
  {
    key: "account",
    label: "Minha conta",
    enabled: true,
    available: false,
  },
];

const CATALOG_TEXT_SCALE_STORAGE_KEY = "alvorada_catalog_text_scale";
const CATALOG_VISITOR_CONTACT_STORAGE_KEY = "alvorada_catalog_visitor_contact";
const CATALOG_ANNOUNCEMENT_DISMISSED_PREFIX =
  "alvorada_catalog_announcement_dismissed:";
const CATALOG_ANNOUNCEMENT_ATTENTION_DELAYS_MS = [2200, 3650] as const;
const catalogTopAnnouncement: CatalogAnnouncementConfig = {
  id: "frete-gratis-60",
  enabled: true,
  text: "Frete grátis em pedidos acima de R$ 60,00",
  dismissPolicy: "next_access",
  repeatLimit: "unlimited",
};
const catalogTextScaleOptions: Array<{
  value: CatalogTextScale;
  label: string;
  name: string;
  factor: number;
}> = [
  { value: "compact", label: "aa", name: "compacto", factor: 0.9 },
  { value: "normal", label: "Aa", name: "padrão", factor: 1 },
  { value: "large", label: "AA", name: "ampliado", factor: 1.15 },
];
const isHeaderSurface = (
  value: string | null,
): value is Exclude<HeaderSurface, null> =>
  value === "rail" ||
  value === "customer" ||
  value === "promotions" ||
  value === "actions" ||
  value === "benefits" ||
  value === "loyalty" ||
  value === "status";

const initialCustomerNameFromUrl = () => {
  if (typeof window === "undefined") return "";
  return getCustomerName(window.location.search, initialVisitorContact());
};

const getCatalogAnnouncementDismissKey = (
  announcement: CatalogAnnouncementConfig,
) => `${CATALOG_ANNOUNCEMENT_DISMISSED_PREFIX}${announcement.id}`;

const shouldShowCatalogAnnouncement = (
  announcement: CatalogAnnouncementConfig,
) => {
  if (!announcement.enabled) return false;
  if (typeof window === "undefined") return true;
  if (announcement.dismissPolicy === "always") return true;

  const key = getCatalogAnnouncementDismissKey(announcement);
  if (announcement.dismissPolicy === "next_access") {
    return window.sessionStorage.getItem(key) !== "1";
  }

  return window.localStorage.getItem(key) !== "1";
};

const persistCatalogAnnouncementDismissal = (
  announcement: CatalogAnnouncementConfig,
) => {
  if (typeof window === "undefined") return;
  if (announcement.dismissPolicy === "always") return;

  const key = getCatalogAnnouncementDismissKey(announcement);
  const storage =
    announcement.dismissPolicy === "next_access"
      ? window.sessionStorage
      : window.localStorage;

  storage.setItem(key, "1");
};

const useCatalogVisualViewportMetrics = (active: boolean) => {
  const [metrics, setMetrics] = useState({ keyboardInset: 0, height: 0 });

  useEffect(() => {
    if (!active || typeof window === "undefined") {
      setMetrics({ keyboardInset: 0, height: 0 });
      return undefined;
    }

    const updateMetrics = () => {
      const viewport = window.visualViewport;
      const visualHeight = viewport?.height ?? window.innerHeight;
      const visualOffsetTop = viewport?.offsetTop ?? 0;
      const keyboardInset = Math.max(
        0,
        window.innerHeight - visualHeight - visualOffsetTop,
      );

      setMetrics({
        keyboardInset: Math.round(keyboardInset),
        height: Math.round(visualHeight),
      });
    };

    updateMetrics();
    window.addEventListener("resize", updateMetrics);
    window.visualViewport?.addEventListener("resize", updateMetrics);
    window.visualViewport?.addEventListener("scroll", updateMetrics);

    return () => {
      window.removeEventListener("resize", updateMetrics);
      window.visualViewport?.removeEventListener("resize", updateMetrics);
      window.visualViewport?.removeEventListener("scroll", updateMetrics);
    };
  }, [active]);

  return metrics;
};

type CatalogHelpDockSurface = "product" | "pizza" | "bag";

const useCatalogHelpDockLayout = (surface: CatalogHelpDockSurface | null) => {
  const [layout, setLayout] = useState({
    hasDock: false,
    blocked: false,
  });

  useEffect(() => {
    if (!surface || typeof window === "undefined") {
      setLayout({ hasDock: false, blocked: false });
      return undefined;
    }

    let animationFrame = 0;

    const updateLayout = () => {
      const hasDock = Boolean(
        document.querySelector(`[data-catalog-bottom-dock="${surface}"]`),
      );
      const blocked = Boolean(
        document.querySelector('[data-catalog-blocks-help="true"]'),
      );

      setLayout((current) => {
        const next = {
          hasDock,
          blocked,
        };
        return current.hasDock === next.hasDock &&
          current.blocked === next.blocked
          ? current
          : next;
      });
    };

    function scheduleUpdate() {
      window.cancelAnimationFrame(animationFrame);
      animationFrame = window.requestAnimationFrame(updateLayout);
    }

    const mutationObserver = new MutationObserver(scheduleUpdate);
    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-catalog-bottom-dock", "data-catalog-blocks-help"],
    });
    window.addEventListener("resize", scheduleUpdate);
    scheduleUpdate();

    return () => {
      window.cancelAnimationFrame(animationFrame);
      mutationObserver.disconnect();
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [surface]);

  return layout;
};

const initialVisitorContact = (): VisitorContact => {
  if (typeof window === "undefined") {
    return { name: "", phone: "" };
  }

  try {
    return readVisitorContact(
      window.localStorage,
      CATALOG_VISITOR_CONTACT_STORAGE_KEY,
    );
  } catch {
    return { name: "", phone: "" };
  }
};

const isCatalogTextScale = (value: string | null): value is CatalogTextScale =>
  value === "compact" || value === "normal" || value === "large";

const initialCatalogTextScale = (): CatalogTextScale => {
  if (typeof window === "undefined") return "normal";
  const fromUrl = new URLSearchParams(window.location.search).get("textScale");
  if (isCatalogTextScale(fromUrl)) return fromUrl;
  const stored = localStorage.getItem(CATALOG_TEXT_SCALE_STORAGE_KEY);
  return isCatalogTextScale(stored) ? stored : "normal";
};

const catalogTextScaleStyle = (scale: CatalogTextScale) => {
  const factor =
    catalogTextScaleOptions.find((option) => option.value === scale)?.factor ??
    1;

  return {
    "--catalog-text-scale": String(factor),
    "--catalog-text-micro": "calc(9.5px * var(--catalog-text-scale))",
    "--catalog-text-tiny": "calc(10px * var(--catalog-text-scale))",
    "--catalog-text-xs": "calc(11px * var(--catalog-text-scale))",
    "--catalog-text-sm": "calc(12px * var(--catalog-text-scale))",
    "--catalog-text-body": "calc(13.5px * var(--catalog-text-scale))",
    "--catalog-reading-text": "calc(14px * var(--catalog-text-scale))",
    "--catalog-reading-leading": "calc(20px * var(--catalog-text-scale))",
    "--catalog-panel-primary": "calc(15px * var(--catalog-text-scale))",
    "--catalog-text-title": "calc(14px * var(--catalog-text-scale))",
    "--catalog-cart-label": "calc(13px * var(--catalog-text-scale))",
    "--catalog-text-lg": "calc(18px * var(--catalog-text-scale))",
    "--catalog-sheet-title": "calc(26px * var(--catalog-text-scale))",
    "--catalog-sheet-title-leading": "calc(29px * var(--catalog-text-scale))",
    "--catalog-choice-label": "calc(14px * var(--catalog-text-scale))",
    "--catalog-choice-size-label": "calc(12.25px * var(--catalog-text-scale))",
    "--catalog-choice-support": "calc(14px * var(--catalog-text-scale))",
    "--catalog-choice-price": "calc(13.5px * var(--catalog-text-scale))",
    "--catalog-choice-leading": "calc(20px * var(--catalog-text-scale))",
    "--catalog-leading-body": "calc(16px * var(--catalog-text-scale))",
    "--catalog-leading-sm": "calc(14px * var(--catalog-text-scale))",
    "--catalog-product-name": "calc(16px * var(--catalog-text-scale))",
    "--catalog-product-name-leading": "calc(20px * var(--catalog-text-scale))",
    "--catalog-product-description": "calc(14px * var(--catalog-text-scale))",
    "--catalog-product-description-leading":
      "calc(18px * var(--catalog-text-scale))",
    "--catalog-product-price": "calc(16px * var(--catalog-text-scale))",
  } as CSSProperties;
};

const formatCatalogPrice = (value: number) =>
  value.toFixed(2).replace(".", ",");
const formatCatalogPublicPrice = (value: number) =>
  `R$ ${formatCatalogPrice(value)}`;
const formatCatalogItemCount = (quantity: number) =>
  `${quantity} ${quantity === 1 ? "item" : "itens"}`;
const getProductDisplayPrice = (
  product: Pick<ProductDoc, "price" | "basePrice" | "priceFrom">,
) => product.price ?? product.basePrice ?? product.priceFrom;

const getProductPublicPriceUnit = (
  product: Pick<ProductDoc, "name" | "description" | "documentKey">,
) => {
  const text = normalizeKey(
    [product.name, product.description, product.documentKey]
      .filter(Boolean)
      .join(" "),
  );
  if (/(^|\b)kg(\b|$)/.test(text) || text.includes("quilo")) return "/kg";
  if (text.includes("100g") || text.includes("100 g")) return "/100g";
  return "";
};

const normalizeText = (value: string | undefined) =>
  (value ?? "")
    .replace(/PÃ£/g, "Pã")
    .replace(/FrancÃªs/g, "Francês")
    .replace(/HambÃºrguer/g, "Hambúrguer")
    .replace(/SanduÃ­che/g, "Sanduíche")
    .replace(/PorÃ§Ã£o/g, "Porção")
    .replace(/Ãgua/g, "Água")
    .replace(/gÃ¡s/g, "gás")
    .replace(/CafÃ©/g, "Café")
    .replace(/GuaranÃ¡/g, "Guaraná")
    .replace(/MÃ©dia/g, "Média")
    .replace(/PreÃ§o/g, "Preço")
    .replace(/ObservaÃ§Ã£o/g, "Observação")
    .replace(/ConveniÃªncia/g, "Conveniência");

const getCatalogCardName = (
  product: Pick<ProductDoc, "name" | "catalogDisplayName">,
) => normalizeText(product.catalogDisplayName?.trim() || product.name);

function CatalogSingleLineProductName({ name }: { name: string }) {
  const nameRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const element = nameRef.current;
    if (!element) return;

    let animationFrame = 0;
    const fitName = () => {
      const scale =
        Number.parseFloat(
          getComputedStyle(element).getPropertyValue("--catalog-text-scale"),
        ) || 1;

      for (const size of [16, 15, 14]) {
        element.style.fontSize = `${size * scale}px`;
        if (element.scrollWidth <= element.clientWidth + 0.5) break;
      }
    };
    const scheduleFit = () => {
      window.cancelAnimationFrame(animationFrame);
      animationFrame = window.requestAnimationFrame(fitName);
    };

    scheduleFit();
    const resizeObserver = new ResizeObserver(scheduleFit);
    resizeObserver.observe(element);
    void document.fonts?.ready.then(scheduleFit);

    return () => {
      window.cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
    };
  }, [name]);

  return (
    <span
      ref={nameRef}
      data-catalog-product-name
      className="block w-full whitespace-nowrap text-[length:var(--catalog-product-name)] font-semibold leading-[var(--catalog-product-name-leading)] text-[#111827] dark:text-foreground"
    >
      {name}
    </span>
  );
}

const normalizeKey = (value: string) =>
  normalizeText(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const isManagerPizzaProductType = (value?: string) => {
  if (!value) return false;
  const normalized = normalizeKey(value).replace(/[\s-]+/g, "_");
  return (
    normalized === "pizza" ||
    normalized === "pizzaria" ||
    normalized.startsWith("pizza_")
  );
};

const isPizzaProduct = (product: ProductDoc | Product) => {
  const normalizedName = normalizeKey(product.name);
  const managerMarkedAsPizza = [
    product.productType,
    product.catalogProductType,
    product.productKind,
  ].some(isManagerPizzaProductType);
  return (
    managerMarkedAsPizza ||
    Boolean(product.fallbackConfiguration?.pizzaConfiguration) ||
    Boolean(
      product.options?.some((option) => option.optionType === "pizza_tamanho"),
    ) ||
    normalizedName.includes("pizza") ||
    product.documentKey?.includes("PIZ") === true
  );
};

const getFallbackPizzaFlavors = (product: ProductDoc): PizzaFlavorChoice[] =>
  (product.fallbackConfiguration?.pizzaFlavors ?? []).map((flavor) => ({
    _id: flavor._id ?? product._id,
    documentKey: flavor.documentKey,
    name: flavor.name,
    description:
      flavor.documentKey === product.documentKey ? product.description : "",
    imageUrl:
      flavor.documentKey === product.documentKey ? product.imageUrl : "",
    options: flavor.options,
    price: product.price,
    basePrice: product.basePrice,
    priceFrom: product.priceFrom,
    fallbackConfiguration: product.fallbackConfiguration,
  }));

const buildPizzaFlavorChoices = (products: ProductDoc[]) => {
  const choices = new Map<string, PizzaFlavorChoice>();
  for (const product of products.filter(isPizzaProduct)) {
    choices.set(getPizzaKey(product), product);
    for (const flavor of getFallbackPizzaFlavors(product)) {
      choices.set(getPizzaKey(flavor), {
        ...choices.get(getPizzaKey(flavor)),
        ...flavor,
        imageUrl: choices.get(getPizzaKey(flavor))?.imageUrl || flavor.imageUrl,
        description:
          choices.get(getPizzaKey(flavor))?.description || flavor.description,
      });
    }
  }
  return Array.from(choices.values());
};

const getPizzaKind = (
  flavor: Pick<PizzaFlavorChoice, "name" | "description" | "documentKey">,
): PizzaKind => {
  const haystack = normalizeKey(
    [flavor.name, flavor.description, flavor.documentKey]
      .filter(Boolean)
      .join(" "),
  );
  const sweetHints = [
    "doce",
    "chocolate",
    "brigadeiro",
    "banana",
    "nutella",
    "morango",
    "prestigio",
    "romeu",
    "goiabada",
    "leite condensado",
  ];
  return sweetHints.some((hint) => haystack.includes(normalizeKey(hint)))
    ? "sweet"
    : "savory";
};

const withPizzaKind = (flavors: PizzaFlavorChoice[]): PizzaFlavorWithKind[] =>
  flavors.map((flavor) => ({
    ...flavor,
    pizzaKind: getPizzaKind(flavor),
  }));

const getTwoFlavorStartPrice = (
  flavors: PizzaFlavorWithKind[],
  size: PizzaSize,
) => {
  const prices = flavors
    .map((flavor) => getPizzaFlavorPrice(flavor, size))
    .filter(
      (price): price is number =>
        typeof price === "number" && Number.isFinite(price),
    );
  return prices.length > 0 ? Math.min(...prices) : undefined;
};

const catalogCategorySlots: CatalogCategorySlot[] = [
  { key: "highlights", label: "Destaques", aliases: [], icon: StarIcon },
  {
    key: "lanches",
    label: "Lanches",
    aliases: [
      "lanches",
      "lanchonete",
      "hamburgueres artesanais",
      "lanches tradicionais",
    ],
    icon: HamburgerIcon,
  },
  {
    key: "pizzas",
    label: "Pizzas",
    aliases: ["pizzas", "pizzaria", "pizzas salgadas", "pizzas doces"],
    icon: PizzaIcon,
  },
  {
    key: "bebidas",
    label: "Bebidas",
    aliases: ["bebidas", "sucos", "cervejas"],
    icon: CupSodaIcon,
  },
  { key: "padaria", label: "Padaria", aliases: ["padaria"], icon: WheatIcon },
  {
    key: "porcoes",
    label: "Porções",
    aliases: ["porcoes", "porções"],
    icon: UtensilsCrossedIcon,
  },
  { key: "caldos", label: "Caldos", aliases: ["caldos"], icon: SoupIcon },
  {
    key: "conveniencia",
    label: "Conveniência",
    aliases: ["conveniencia", "conveniência"],
    icon: StoreIcon,
  },
];

// DEC-CATALOGO-211: the frozen session period determines the two category rows.
const catalogPrimaryCategoryKeys: Record<CatalogDaypart, CatalogCategoryKey[]> =
  {
    day: ["highlights", "padaria", "lanches", "bebidas"],
    night: ["highlights", "lanches", "pizzas", "bebidas"],
  };

const orderCatalogCategories = (daypart: CatalogDaypart) => {
  const primaryKeys = catalogPrimaryCategoryKeys[daypart];
  return [
    ...primaryKeys.flatMap((key) =>
      catalogCategorySlots.filter((slot) => slot.key === key),
    ),
    ...catalogCategorySlots.filter((slot) => !primaryKeys.includes(slot.key)),
  ];
};

// DEC-CATALOGO-210: developer-only preview; live sessions use manager settings.
const getCatalogDaypartPreview = (): CatalogDaypart | undefined => {
  if (!import.meta.env.DEV || typeof window === "undefined") return undefined;
  const preview = new URLSearchParams(window.location.search).get(
    "catalogDaypartPreview",
  );
  if (preview === "night") return "night";
  if (["day", "morning", "lunch", "afternoon"].includes(preview ?? "")) {
    return "day";
  }
  return undefined;
};

const getSecondaryCategorySlotsForPrimary = (
  orderedSlots: CatalogCategorySlot[],
  primarySlots: CatalogCategorySlot[],
): CatalogCategorySlot[] => {
  const primaryKeys = new Set(primarySlots.map((slot) => slot.key));
  return orderedSlots.filter((slot) => !primaryKeys.has(slot.key));
};

const findCategoryIdForSlot = (
  categories: CategoryDoc[] | undefined,
  slot: CatalogCategorySlot,
) => {
  if (!categories || slot.key === "highlights") return null;
  return (
    categories.find((category) => {
      const current = normalizeKey(category.name);
      return slot.aliases.some(
        (alias) =>
          current === normalizeKey(alias) ||
          current.includes(normalizeKey(alias)),
      );
    })?._id ?? null
  );
};

const getProductCategoryLabel = (
  product: Pick<ProductDoc, "categoryId" | "featured">,
  categories: CategoryDoc[] | undefined,
) => {
  const categoryName = categories?.find(
    (category) => category._id === product.categoryId,
  )?.name;
  return normalizeText(
    categoryName ?? (product.featured ? "Destaques" : "Itens"),
  );
};

const getCatalogSpotlightTagId = (
  product: Pick<ProductDoc, "_id">,
  selection: HighlightSelection[] | null,
): CatalogSpotlightTagId | null => {
  return selection?.find((item) => item.productId === product._id)?.tag ?? null;
};

const getProductSearchText = (
  product: ProductDoc,
  categories: CategoryDoc[] | undefined,
) => {
  const optionText = product.options
    ?.map((option) =>
      [
        option.label,
        option.code,
        option.documentKey,
        option.metadata?.displayHint,
        option.metadata?.size,
      ]
        .filter(Boolean)
        .join(" "),
    )
    .join(" ");
  const pizzaFlavorText = product.fallbackConfiguration?.pizzaFlavors
    ?.map((flavor) =>
      [
        flavor.name,
        flavor.documentKey,
        flavor.options?.map((option) => option.label).join(" "),
      ]
        .filter(Boolean)
        .join(" "),
    )
    .join(" ");
  const complementText = product.fallbackConfiguration?.complementGroups
    ?.map((group) =>
      [
        group.name,
        group.description,
        group.items
          .map((item) =>
            [item.name, item.documentKey].filter(Boolean).join(" "),
          )
          .join(" "),
      ]
        .filter(Boolean)
        .join(" "),
    )
    .join(" ");
  const upgradeText = product.fallbackConfiguration?.upgrades
    ?.map((upgrade) =>
      [upgrade.name, upgrade.description, upgrade.documentKey]
        .filter(Boolean)
        .join(" "),
    )
    .join(" ");

  return normalizeKey(
    [
      product.name,
      product.description,
      product.documentKey,
      getProductCategoryLabel(product, categories),
      optionText,
      pizzaFlavorText,
      complementText,
      upgradeText,
    ]
      .filter(Boolean)
      .join(" "),
  );
};
const CATALOG_CATEGORY_SECONDARY_ID = "catalog-category-secondary";
const CATALOG_SEARCH_AUTO_COLLAPSE_AFTER = 36;
const CATALOG_SEARCH_SURFACE_DELTA = 52;
const CATALOG_SEARCH_PRESS_HIGHLIGHT_MS = 600;

export default function CatalogPage() {
  const { resolvedTheme, setTheme } = useTheme();
  const attendance = useQuery(api.catalog.attendance.get, {});
  const remoteCategories = useQuery(api.catalog.categories.list, {}) as
    CategoryDoc[] | undefined;
  const [activeCategoryId, setActiveCategoryId] =
    useState<Id<"categories"> | null>(null);
  const [activeCatalogKey, setActiveCatalogKey] =
    useState<CatalogCategoryKey>("highlights");
  const merchandising = useQuery(api.catalog.attendance.getMerchandising, {});
  const remoteHighlights = useQuery(api.catalog.highlights.get, {});
  const [highlightsSession, setHighlightsSession] =
    useState<PublicHighlights | null>(null);
  const [catalogOpenedAt] = useState(() => new Date());
  const [catalogSession, setCatalogSession] = useState<ReturnType<
    typeof createCatalogSession
  > | null>(null);
  const catalogDaypart = catalogSession?.daypart ?? "day";
  useEffect(() => {
    if (!merchandising || !remoteHighlights) return;
    setCatalogSession(
      (current) =>
        current ??
        createCatalogSession(
          merchandising,
          catalogOpenedAt,
          getCatalogDaypartPreview(),
        ),
    );
    setHighlightsSession((current) => current ?? remoteHighlights);
  }, [merchandising, remoteHighlights, catalogOpenedAt]);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchScopeKey, setSearchScopeKey] = useState<SearchScopeKey>("all");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [editingProductKey, setEditingProductKey] = useState<string | null>(
    null,
  );
  const [pizzaBuilder, setPizzaBuilder] = useState<PizzaBuilderState | null>(
    null,
  );
  const [categoriesExpanded, setCategoriesExpanded] = useState(false);
  const [activeHeaderSurface, setActiveHeaderSurface] = useState<HeaderSurface>(
    () => {
      if (typeof window === "undefined") return null;
      const surface = new URLSearchParams(window.location.search).get(
        "surface",
      );
      return isHeaderSurface(surface) ? surface : null;
    },
  );
  const [customerName, setCustomerName] = useState(initialCustomerNameFromUrl);
  const [visitorContact, setVisitorContact] = useState(initialVisitorContact);
  const [customerEditing, setCustomerEditing] = useState(false);
  const [customerDraftName, setCustomerDraftName] = useState(
    () => initialVisitorContact().name,
  );
  const [customerDraftPhone, setCustomerDraftPhone] = useState(
    () => initialVisitorContact().phone,
  );
  const [customerDiscardConfirmOpen, setCustomerDiscardConfirmOpen] =
    useState(false);
  const [textScale, setTextScale] = useState<CatalogTextScale>(
    initialCatalogTextScale,
  );
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [isSearchPressHighlighted, setIsSearchPressHighlighted] =
    useState(false);
  const [hasCatalogScrolled, setHasCatalogScrolled] = useState(false);
  const [visualCart, setVisualCart] = useState<VisualCartItem[]>([]);
  const [visualBagOpen, setVisualBagOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [installSheetOpen, setInstallSheetOpen] = useState(false);
  const [installPromptEvent, setInstallPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installedThisSession, setInstalledThisSession] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIosDevice, setIsIosDevice] = useState(false);
  const [isAndroidDevice, setIsAndroidDevice] = useState(false);
  const [cartAddFeedback, setCartAddFeedback] =
    useState<CartAddFeedback | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const headerRef = useRef<HTMLElement | null>(null);
  const headerSurfaceRef = useRef<HTMLDivElement | null>(null);
  const pageScrollRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const compactSearchButtonRef = useRef<HTMLButtonElement | null>(null);
  const searchHighlightTimerRef = useRef<number | null>(null);
  const cartFeedbackTimerRef = useRef<number | null>(null);
  const cartFeedbackSequenceRef = useRef(0);
  const lastCatalogScrollTopRef = useRef(0);
  const resetCatalogAfterEmptyCartRef = useRef(false);
  const suppressSearchAutoCollapseUntilRef = useRef(0);
  const themeUrlAppliedRef = useRef(false);
  const preSearchCatalogKeyRef = useRef<CatalogCategoryKey | null>(null);
  const preSearchCategoryIdRef = useRef<Id<"categories"> | null>(null);
  const preSearchScrollTopRef = useRef<number | null>(null);
  const categoryNavRef = useRef<HTMLElement | null>(null);
  const categoryRailRef = useRef<HTMLDivElement | null>(null);
  const secondaryCategoryRailRef = useRef<HTMLDivElement | null>(null);
  const lastHeaderTriggerRef = useRef<HTMLButtonElement | null>(null);
  const lastHelpTriggerRef = useRef<HTMLButtonElement | null>(null);
  const lastInstallTriggerRef = useRef<HTMLButtonElement | null>(null);
  const categories = remoteCategories;
  const orderedCategorySlots = useMemo(
    () => orderCatalogCategories(catalogDaypart),
    [catalogDaypart],
  );
  const primaryCategorySlots = useMemo(
    () => orderedCategorySlots.slice(0, 4),
    [orderedCategorySlots],
  );
  const secondaryCategorySlots = useMemo(
    () =>
      getSecondaryCategorySlotsForPrimary(
        orderedCategorySlots,
        primaryCategorySlots,
      ),
    [orderedCategorySlots, primaryCategorySlots],
  );
  const isDark = resolvedTheme === "dark";
  const showHeaderInstallAction = !isStandalone && !installedThisSession;
  const installationLabel = isStandalone
    ? "Catálogo instalado"
    : "Instalar catálogo";
  const isSchedulePreview =
    import.meta.env.DEV &&
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("catalogStatusPreview") ===
      "closed";
  const isStoreOpen = !isSchedulePreview;
  const showGuideLines =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("guides") === "1";
  const customerDisplayName = customerName.trim();
  const customerFirstName = customerDisplayName.split(/\s+/)[0] ?? "";
  const brandLockupWidthClass =
    "w-[154px] max-[390px]:w-[144px] max-[360px]:w-[130px] max-[340px]:w-[116px]";
  const headerOpticalInsetClass = "px-[7.8px]";
  const cleanCustomerDraftName = customerDraftName.trim();
  const cleanCustomerDraftPhone = customerDraftPhone.trim();
  const customerDraftDirty =
    activeHeaderSurface === "customer" &&
    (!customerDisplayName || customerEditing) &&
    (cleanCustomerDraftName !==
      (customerEditing ? customerDisplayName : visitorContact.name) ||
      cleanCustomerDraftPhone !== visitorContact.phone);
  const visualCartQuantity = visualCart.reduce(
    (total, item) => total + item.quantity,
    0,
  );
  const visualCartTotal = visualCart.reduce(
    (total, item) => total + (item.product.price ?? 0) * item.quantity,
    0,
  );
  const activeHelpDockSurface: CatalogHelpDockSurface | null = visualBagOpen
    ? "bag"
    : pizzaBuilder
      ? "pizza"
      : selectedProduct
        ? "product"
        : null;
  const helpDockLayout = useCatalogHelpDockLayout(activeHelpDockSurface);
  const catalogViewportMetrics = useCatalogVisualViewportMetrics(true);
  const catalogKeyboardOpen = catalogViewportMetrics.keyboardInset > 96;
  const helpTriggerSuppressed =
    helpOpen ||
    installSheetOpen ||
    customerDiscardConfirmOpen ||
    (activeHeaderSurface === "customer" &&
      (!customerDisplayName || customerEditing)) ||
    helpDockLayout.blocked ||
    catalogKeyboardOpen;
  useEffect(() => {
    if (
      !resetCatalogAfterEmptyCartRef.current ||
      visualCartQuantity !== 0 ||
      visualBagOpen
    ) {
      return undefined;
    }

    resetCatalogAfterEmptyCartRef.current = false;
    const resetCatalogScroll = () => {
      const catalogScroll = pageScrollRef.current;
      if (catalogScroll) {
        catalogScroll.scrollTop = 0;
        catalogScroll.scrollTo({ top: 0, left: 0, behavior: "auto" });
      }
      document.scrollingElement?.scrollTo({
        top: 0,
        left: 0,
        behavior: "auto",
      });
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    };

    resetCatalogScroll();
    const animationFrame = window.requestAnimationFrame(resetCatalogScroll);
    const settleTimer = window.setTimeout(resetCatalogScroll, 360);
    return () => {
      window.cancelAnimationFrame(animationFrame);
      window.clearTimeout(settleTimer);
    };
  }, [visualBagOpen, visualCartQuantity]);
  const closeHeaderSurface = useCallback(
    (force = false) => {
      if (!force && customerDraftDirty) {
        setCustomerDiscardConfirmOpen(true);
        return;
      }
      setCustomerDiscardConfirmOpen(false);
      setCustomerEditing(false);
      setActiveHeaderSurface(null);
      window.setTimeout(() => lastHeaderTriggerRef.current?.focus(), 0);
    },
    [customerDraftDirty],
  );
  const toggleHeaderSurface = (
    surface: Exclude<HeaderSurface, null>,
    trigger: HTMLButtonElement,
  ) => {
    lastHeaderTriggerRef.current = trigger;
    if (customerDraftDirty && activeHeaderSurface !== surface) {
      setCustomerDiscardConfirmOpen(true);
      return;
    }
    setActiveHeaderSurface((current) => {
      if (current === surface) {
        if (customerDraftDirty) {
          setCustomerDiscardConfirmOpen(true);
          return current;
        }
        setCustomerDiscardConfirmOpen(false);
        setCustomerEditing(false);
        window.setTimeout(() => lastHeaderTriggerRef.current?.focus(), 0);
        return null;
      }
      setCustomerDiscardConfirmOpen(false);
      setCustomerEditing(false);
      return surface;
    });
  };
  const openHeaderSurface = (surface: Exclude<HeaderSurface, null>) => {
    if (customerDraftDirty && activeHeaderSurface !== surface) {
      setCustomerDiscardConfirmOpen(true);
      return;
    }
    setCustomerDiscardConfirmOpen(false);
    setCustomerEditing(false);
    setActiveHeaderSurface(surface);
  };
  const openCustomerSurface = (trigger: HTMLButtonElement) => {
    lastHeaderTriggerRef.current = trigger;
    if (customerDraftDirty) {
      setCustomerDiscardConfirmOpen(true);
      return;
    }
    if (!customerDisplayName && activeHeaderSurface !== "customer") {
      setCustomerDraftName(visitorContact.name);
      setCustomerDraftPhone(visitorContact.phone);
    }
    setCustomerDiscardConfirmOpen(false);
    setActiveHeaderSurface((current) => {
      return current === "customer" ? null : "customer";
    });
  };
  const handleTextScaleChange = (
    scale: CatalogTextScale,
    closeSurface = true,
  ) => {
    setTextScale(scale);
    if (closeSurface) closeHeaderSurface(true);
  };
  const handleCatalogThemeChange = (theme: "light" | "dark") => {
    setTheme(theme);
    if (typeof window !== "undefined") {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set("theme", theme);
      window.history.replaceState(window.history.state, "", nextUrl);
    }
  };
  const openHelp = (trigger: HTMLButtonElement) => {
    lastHelpTriggerRef.current = trigger;
    setInstallSheetOpen(false);
    setHelpOpen(true);
  };
  const closeHelp = () => {
    setHelpOpen(false);
    window.setTimeout(() => lastHelpTriggerRef.current?.focus(), 0);
  };
  const openInstallSheet = (trigger?: HTMLButtonElement) => {
    if (trigger) lastInstallTriggerRef.current = trigger;
    setHelpOpen(false);
    setInstallSheetOpen(true);
  };
  const closeInstallSheet = () => {
    setInstallSheetOpen(false);
    window.setTimeout(() => lastInstallTriggerRef.current?.focus(), 0);
  };
  const handleInstallCatalog = async () => {
    if (isStandalone) {
      closeInstallSheet();
      return;
    }
    if (!installPromptEvent) return;

    const promptEvent = installPromptEvent;
    setInstallPromptEvent(null);
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice.outcome === "accepted") {
      setInstalledThisSession(true);
      setInstallSheetOpen(false);
      toast.success("Alvorada adicionada ao aparelho");
    }
  };
  const handleOpenCatalogWhatsApp = () => {
    const phone = attendance?.contacts[attendance.activeIndex]?.phone;
    const url = phone
      ? CATALOG_WHATSAPP_HELP_URL.replace("5569992720689", phone)
      : CATALOG_WHATSAPP_HELP_URL;
    window.open(url, "_blank", "noopener,noreferrer");
    setHelpOpen(false);
  };
  const handleVisitorContactSave = (contact: VisitorContact) => {
    let saved = false;
    try {
      saved = saveVisitorContact(
        window.localStorage,
        CATALOG_VISITOR_CONTACT_STORAGE_KEY,
        contact,
      );
    } catch {
      // Access to localStorage itself may be blocked by the browser.
    }
    if (!saved) {
      toast.error("Não foi possível salvar neste navegador. Tente novamente.");
      return;
    }
    setVisitorContact(contact);
    setCustomerName(contact.name);
    setCustomerDraftName(contact.name);
    setCustomerDraftPhone(contact.phone);
    closeHeaderSurface(true);
    toast.success("Dados salvos!");
  };
  const handleAddVisualItem = (product: Product, quantity = 1) => {
    if (typeof product.price !== "number") return;
    const feedbackKind = visualCartQuantity === 0 ? "first" : "update";
    cartFeedbackSequenceRef.current += 1;
    setCartAddFeedback({
      sequence: cartFeedbackSequenceRef.current,
      kind: feedbackKind,
    });
    if (cartFeedbackTimerRef.current !== null) {
      window.clearTimeout(cartFeedbackTimerRef.current);
    }
    cartFeedbackTimerRef.current = window.setTimeout(
      () => setCartAddFeedback(null),
      feedbackKind === "first"
        ? CATALOG_CART_FIRST_FEEDBACK_MS
        : CATALOG_CART_UPDATE_FEEDBACK_MS,
    );
    setVisualCart((items) => {
      const productKey = product.cartKey ?? product._id;
      const current = items.find(
        (item) => (item.product.cartKey ?? item.product._id) === productKey,
      );
      if (current) {
        return items.map((item) =>
          (item.product.cartKey ?? item.product._id) === productKey
            ? { ...item, quantity: item.quantity + quantity }
            : item,
        );
      }
      return [...items, { product, quantity }];
    });
  };
  useEffect(
    () => () => {
      if (cartFeedbackTimerRef.current !== null) {
        window.clearTimeout(cartFeedbackTimerRef.current);
      }
    },
    [],
  );
  const handleChangeVisualItemQuantity = (
    productKey: string,
    quantity: number,
  ) => {
    const safeQuantity = Math.max(1, quantity);
    setVisualCart((items) =>
      items.map((item) =>
        String(item.product.cartKey ?? item.product._id) === productKey
          ? { ...item, quantity: safeQuantity }
          : item,
      ),
    );
  };
  const handleRemoveVisualItem = (productKey: string) => {
    const removesLastItem =
      visualCart.length === 1 &&
      String(visualCart[0]?.product.cartKey ?? visualCart[0]?.product._id) ===
        productKey;
    setVisualCart((items) =>
      items.filter(
        (item) =>
          String(item.product.cartKey ?? item.product._id) !== productKey,
      ),
    );
    if (removesLastItem) {
      resetCatalogAfterEmptyCartRef.current = true;
      setVisualBagOpen(false);
      setHasCatalogScrolled(false);
      lastCatalogScrollTopRef.current = 0;
    }
  };
  const handleEditVisualItem = (item: VisualCartItem) => {
    setVisualBagOpen(false);
    const initialSelection = item.product.cartPizzaSelection;
    if (initialSelection) {
      setEditingProductKey(null);
      const initialFlavor = initialSelection.availableFlavors.find(
        (flavor) => getPizzaKey(flavor) === initialSelection.flavor1Key,
      );
      setSelectedProduct(null);
      setPizzaBuilder({
        mode: initialSelection.mode,
        initialFlavor: initialFlavor ?? item.product,
        flavors: initialSelection.availableFlavors,
        fallbackConfiguration: item.product.fallbackConfiguration,
        heroImageUrl:
          initialSelection.heroImageUrl ??
          item.product.cartImageComposition?.illustrationImageUrl ??
          item.product.imageUrl,
        initialSelection: {
          ...initialSelection,
          quantity: item.quantity,
        },
        editingCartKey: String(item.product.cartKey ?? item.product._id),
      });
      return;
    }
    setEditingProductKey(String(item.product.cartKey ?? item.product._id));
    setSelectedProduct(item.product);
  };
  const handleSaveProductEdit = (product: Product, quantity: number) => {
    if (!editingProductKey) return;
    setVisualCart((items) =>
      items.map((item) =>
        String(item.product.cartKey ?? item.product._id) === editingProductKey
          ? { product, quantity }
          : item,
      ),
    );
  };
  const handleCloseProductSheet = () => {
    const returnToBag = Boolean(editingProductKey);
    setSelectedProduct(null);
    setEditingProductKey(null);
    if (returnToBag) setVisualBagOpen(true);
  };
  const handleSavePizzaEdit = (product: Product, quantity: number) => {
    const editingCartKey = pizzaBuilder?.editingCartKey;
    if (!editingCartKey) return;
    setVisualCart((items) =>
      items.map((item) =>
        String(item.product.cartKey ?? item.product._id) === editingCartKey
          ? { product, quantity }
          : item,
      ),
    );
  };
  const handleClosePizzaBuilder = () => {
    const returnToBag = Boolean(pizzaBuilder?.editingCartKey);
    setPizzaBuilder(null);
    if (returnToBag) setVisualBagOpen(true);
  };
  const handleShareCatalog = async () => {
    if (typeof window === "undefined") return;

    const cleanUrl = new URL(window.location.pathname, window.location.origin);
    const url = cleanUrl.toString();
    const title = "Alvorada Padaria, Lanchonete e Pizzaria";
    const text = "Confira o cardápio e faça seu pedido pelo celular.";
    const message = `${title}\n${text}\n${url}`;

    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({
          title,
          text,
          url,
        });
        return;
      }

      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(message);
        toast.success("Mensagem do cardápio copiada");
        return;
      }
    } catch {
      toast.error("Não foi possível compartilhar o cardápio");
      return;
    }

    toast.info("Compartilhamento indisponível neste navegador");
  };
  const openPizzaBuilder = ({
    mode,
    initialFlavor,
    flavors,
    fallbackConfiguration,
    heroImageUrl,
    initialSelection,
    editingCartKey,
  }: PizzaBuilderState) => {
    setEditingProductKey(null);
    setSelectedProduct(null);
    setPizzaBuilder({
      mode,
      initialFlavor,
      flavors,
      fallbackConfiguration,
      heroImageUrl: heroImageUrl ?? initialFlavor?.imageUrl,
      initialSelection,
      editingCartKey,
    });
  };
  const handleSelectProduct = (product: Product) => {
    setEditingProductKey(null);
    if (isPizzaProduct(product)) {
      openPizzaBuilder({
        mode: "single",
        initialFlavor: product,
        flavors: buildPizzaFlavorChoices([product as ProductDoc]),
        fallbackConfiguration: product.fallbackConfiguration,
        heroImageUrl: product.imageUrl,
      });
      return;
    }
    setSelectedProduct(product);
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (themeUrlAppliedRef.current) return;
    themeUrlAppliedRef.current = true;
    const forcedTheme = new URLSearchParams(window.location.search).get(
      "theme",
    );
    if (forcedTheme === "dark" || forcedTheme === "light") {
      setTheme(forcedTheme);
    }
  }, [setTheme]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    localStorage.setItem(CATALOG_TEXT_SCALE_STORAGE_KEY, textScale);
  }, [textScale]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const ensureHeadElement = (selector: string, create: () => HTMLElement) => {
      if (!document.head.querySelector(selector)) {
        document.head.appendChild(create());
      }
    };

    ensureHeadElement('link[rel="manifest"]', () => {
      const link = document.createElement("link");
      link.rel = "manifest";
      link.href = "/manifest.webmanifest";
      return link;
    });
    ensureHeadElement('link[rel="apple-touch-icon"]', () => {
      const link = document.createElement("link");
      link.rel = "apple-touch-icon";
      link.href = "/icons/alvorada-pwa-192.png";
      return link;
    });
    ensureHeadElement('meta[name="theme-color"]', () => {
      const meta = document.createElement("meta");
      meta.setAttribute("name", "theme-color");
      meta.setAttribute("content", "#515735");
      return meta;
    });
    ensureHeadElement('meta[name="apple-mobile-web-app-capable"]', () => {
      const meta = document.createElement("meta");
      meta.setAttribute("name", "apple-mobile-web-app-capable");
      meta.setAttribute("content", "yes");
      return meta;
    });

    const standaloneMedia = window.matchMedia("(display-mode: standalone)");
    const updateStandalone = () => {
      const navigatorWithStandalone = navigator as Navigator & {
        standalone?: boolean;
      };
      setIsStandalone(
        standaloneMedia.matches || navigatorWithStandalone.standalone === true,
      );
    };
    const userAgent = navigator.userAgent.toLowerCase();
    const isAppleMobile =
      /iphone|ipad|ipod/.test(userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    setIsIosDevice(isAppleMobile);
    setIsAndroidDevice(/android/.test(userAgent));
    updateStandalone();

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPromptEvent(event as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setInstallPromptEvent(null);
      setInstalledThisSession(true);
      setInstallSheetOpen(false);
      updateStandalone();
      toast.success("Alvorada adicionada ao aparelho");
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    standaloneMedia.addEventListener("change", updateStandalone);

    const serviceWorkerEligible =
      window.isSecureContext ||
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";
    if (serviceWorkerEligible && "serviceWorker" in navigator) {
      void navigator.serviceWorker
        .register("/alvorada-sw.js", {
          scope: "/catalogo",
        })
        .catch(() => undefined);
    }

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt,
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
      standaloneMedia.removeEventListener("change", updateStandalone);
    };
  }, []);

  useEffect(() => {
    if (!helpOpen && !installSheetOpen) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (installSheetOpen) {
        closeInstallSheet();
        return;
      }
      closeHelp();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [helpOpen, installSheetOpen]);

  useEffect(() => {
    return () => {
      if (searchHighlightTimerRef.current) {
        window.clearTimeout(searchHighlightTimerRef.current);
      }
    };
  }, []);

  // Set first category active once loaded
  useEffect(() => {
    if (
      categories &&
      categories.length > 0 &&
      (!activeCategoryId ||
        !categories.some((cat) => cat._id === activeCategoryId))
    ) {
      setActiveCategoryId(categories[0]._id);
    }
  }, [categories, activeCategoryId]);

  useEffect(() => {
    if (!activeHeaderSurface) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!headerRef.current?.contains(target)) {
        closeHeaderSurface();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeHeaderSurface();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeHeaderSurface, customerDraftDirty, closeHeaderSurface]);

  const restorePreSearchCategory = useCallback(() => {
    if (preSearchCatalogKeyRef.current) {
      setActiveCatalogKey(preSearchCatalogKeyRef.current);
      if (preSearchCategoryIdRef.current) {
        setActiveCategoryId(preSearchCategoryIdRef.current);
      }
    }
    preSearchCatalogKeyRef.current = null;
    preSearchCategoryIdRef.current = null;
  }, []);

  const clearSearchAndRestoreCategory = useCallback(() => {
    const previousScrollTop = preSearchScrollTopRef.current;
    setSearchTerm("");
    setSearchScopeKey("all");
    restorePreSearchCategory();
    preSearchScrollTopRef.current = null;
    setSearchExpanded(false);
    const restoreScrollPosition = () => {
      if (pageScrollRef.current && previousScrollTop !== null) {
        pageScrollRef.current.scrollTop = previousScrollTop;
      }
    };
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        restoreScrollPosition();
        compactSearchButtonRef.current?.focus({ preventScroll: true });
        window.setTimeout(restoreScrollPosition, 220);
      });
    });
  }, [restorePreSearchCategory]);

  const isSearching = searchTerm.trim().length > 0;
  const showFullSearch = searchExpanded || isSearching;

  useEffect(() => {
    if (!categoriesExpanded) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!categoryNavRef.current?.contains(event.target as Node)) {
        setCategoriesExpanded(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setCategoriesExpanded(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [categoriesExpanded]);

  useEffect(() => {
    const activeButton =
      categoryRailRef.current?.querySelector(
        `[data-category-touch-key="${activeCatalogKey}"]`,
      ) ??
      secondaryCategoryRailRef.current?.querySelector(
        `[data-category-secondary-touch-key="${activeCatalogKey}"]`,
      );
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    activeButton?.scrollIntoView({
      block: "nearest",
      inline: "center",
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }, [activeCatalogKey, showFullSearch]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (categoriesExpanded) {
        setCategoriesExpanded(false);
        return;
      }
      if (searchExpanded && searchTerm.trim()) {
        clearSearchAndRestoreCategory();
        return;
      }
      if (searchExpanded) clearSearchAndRestoreCategory();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [
    categoriesExpanded,
    searchExpanded,
    searchTerm,
    clearSearchAndRestoreCategory,
  ]);

  useEffect(() => {
    if (!showFullSearch) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!categoryNavRef.current?.contains(event.target as Node)) {
        closeSearchWithoutRestoringCategory();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [showFullSearch]);

  const handleCatalogScroll = (event: UIEvent<HTMLDivElement>) => {
    const scrollTop = event.currentTarget.scrollTop;
    if (scrollTop > 8) setHasCatalogScrolled(true);
    const previousScrollTop = lastCatalogScrollTopRef.current;
    lastCatalogScrollTopRef.current = scrollTop;
    const isDescending = scrollTop > previousScrollTop + 4;
    if (
      !searchExpanded ||
      searchTerm.trim().length > 0 ||
      scrollTop < CATALOG_SEARCH_AUTO_COLLAPSE_AFTER ||
      !isDescending ||
      Date.now() < suppressSearchAutoCollapseUntilRef.current
    ) {
      return;
    }

    const restoreScrollPosition = () => {
      if (pageScrollRef.current && scrollTop > 0) {
        pageScrollRef.current.scrollTop =
          scrollTop + CATALOG_SEARCH_SURFACE_DELTA;
      }
    };
    preSearchScrollTopRef.current = null;
    setSearchExpanded(false);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        restoreScrollPosition();
        window.setTimeout(restoreScrollPosition, 220);
      });
    });
  };

  const activateSearchPressHighlight = () => {
    setIsSearchPressHighlighted(true);
    if (searchHighlightTimerRef.current) {
      window.clearTimeout(searchHighlightTimerRef.current);
    }
    searchHighlightTimerRef.current = window.setTimeout(() => {
      setIsSearchPressHighlighted(false);
      searchHighlightTimerRef.current = null;
    }, CATALOG_SEARCH_PRESS_HIGHLIGHT_MS);
  };

  const handleSearchTermChange = (value: string) => {
    const hadSearch = searchTerm.trim().length > 0;
    const hasSearch = value.trim().length > 0;
    if (hasSearch && !hadSearch) {
      preSearchCatalogKeyRef.current = activeCatalogKey;
      preSearchCategoryIdRef.current = activeCategoryId;
      setSearchScopeKey("all");
    }
    if (!hasSearch) {
      setSearchScopeKey("all");
      if (hadSearch) {
        restorePreSearchCategory();
      }
    }
    setSearchTerm(value);
  };

  const closeSearchWithoutRestoringCategory = () => {
    setSearchTerm("");
    setSearchScopeKey("all");
    preSearchCatalogKeyRef.current = null;
    preSearchCategoryIdRef.current = null;
    preSearchScrollTopRef.current = null;
    setSearchExpanded(false);
  };

  const openSearchFromCompact = () => {
    const previousScrollTop = pageScrollRef.current?.scrollTop ?? 0;
    preSearchScrollTopRef.current = previousScrollTop;
    suppressSearchAutoCollapseUntilRef.current = Date.now() + 700;
    const restoreScrollPosition = () => {
      if (pageScrollRef.current && previousScrollTop > 0) {
        pageScrollRef.current.scrollTop = Math.max(
          0,
          previousScrollTop - CATALOG_SEARCH_SURFACE_DELTA,
        );
      }
    };
    setSearchExpanded(true);
    activateSearchPressHighlight();
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        searchInputRef.current?.focus({ preventScroll: true });
        restoreScrollPosition();
        window.setTimeout(restoreScrollPosition, 220);
        window.setTimeout(restoreScrollPosition, 520);
      });
    });
  };

  const toggleCategoryExpansion = () => {
    setCategoriesExpanded((open) => !open);
  };

  const findCategoryId = (slot: CatalogCategorySlot) => {
    return findCategoryIdForSlot(categories, slot);
  };
  const activeSlot =
    catalogCategorySlots.find((slot) => slot.key === activeCatalogKey) ??
    catalogCategorySlots[0];
  const activeSlotCategoryId = findCategoryId(activeSlot);
  const handleSelectSlot = (slot: CatalogCategorySlot) => {
    setActiveCatalogKey(slot.key);
    if (isSearching) {
      setSearchScopeKey(slot.key);
    }
    const categoryId = findCategoryId(slot);
    if (categoryId) setActiveCategoryId(categoryId);
    if (showFullSearch) {
      closeSearchWithoutRestoringCategory();
    }
  };
  const headerStatusLabel = isStoreOpen ? "Aberto" : "Agendar";

  return (
    <CatalogHighlightsContext.Provider
      value={highlightsSession?.[catalogDaypart] ?? null}
    >
      <div
        ref={pageScrollRef}
        onScroll={handleCatalogScroll}
        className="scrollbar-hide relative mx-auto flex h-screen max-h-screen w-full max-w-md flex-col overflow-y-auto overflow-x-hidden bg-[#f7f7f4] text-[#171717] dark:bg-background dark:text-foreground"
        data-text-scale={textScale}
        style={catalogTextScaleStyle(textScale)}
      >
        {showGuideLines && (
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-y-0 left-1/2 z-[90] w-full max-w-md -translate-x-1/2"
          >
            <span
              className="absolute bottom-0 top-0 w-px scale-x-50 bg-cyan-500/85 dark:bg-cyan-300/85"
              style={{ left: "7.8px" }}
            />
            <span
              className="absolute bottom-0 top-0 w-px scale-x-50 bg-cyan-500/85 dark:bg-cyan-300/85"
              style={{ right: "7.8px" }}
            />
          </div>
        )}
        <CatalogOpeningVisual />
        <header
          ref={headerRef}
          className={`sticky top-0 z-40 box-border h-[65px] border-b border-[#444a2f] bg-[#515735] py-[2px] text-[#f7c6a8] shadow-[0_1px_0_rgba(255,255,255,0.04)_inset] dark:border-[#444a2f] dark:bg-[#515735] ${headerOpticalInsetClass}`}
        >
          <div className="flex h-[60px] items-center justify-between gap-1.5">
            <div className="flex min-w-0 items-center gap-2">
              {activeHeaderSurface === "rail" ? (
                <CatalogHeaderRail
                  onOpen={openHeaderSurface}
                  onClose={closeHeaderSurface}
                />
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    closeHeaderSurface(true);
                    pageScrollRef.current?.scrollTo({
                      top: 0,
                      behavior: "smooth",
                    });
                  }}
                  className="flex min-w-0 items-center justify-start focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f7c6a8]/40"
                  aria-label="Voltar ao início do catálogo"
                  aria-expanded={false}
                >
                  <span
                    className={`flex h-[36px] max-w-full shrink flex-col justify-center gap-[2px] overflow-hidden bg-transparent shadow-none ${brandLockupWidthClass}`}
                    aria-hidden="true"
                  >
                    <img
                      src={alvoradaInstitutionalWordmark}
                      alt=""
                      className="block h-auto w-full max-w-full shrink-0 object-contain"
                    />
                    <img
                      src={alvoradaInstitutionalSignature}
                      alt=""
                      className="block h-auto w-full max-w-full shrink-0 object-contain"
                    />
                  </span>
                  <span className="sr-only">
                    Alvorada - Padaria, Lanchonete e Pizzaria
                  </span>
                </button>
              )}
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={(event) =>
                  toggleHeaderSurface("status", event.currentTarget)
                }
                className="group flex h-11 max-w-[78px] shrink-0 items-center justify-center rounded-[10px] bg-transparent p-0 transition-colors hover:bg-[#69723f]/28 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f7c6a8]/40 max-[340px]:max-w-[72px]"
                aria-label={
                  isStoreOpen
                    ? "Funcionamento: aberto agora. Ver horários."
                    : "Pedidos disponíveis para agendamento. Ver horários."
                }
                aria-expanded={activeHeaderSurface === "status"}
                aria-controls="catalog-header-status-surface"
                aria-haspopup="dialog"
              >
                <span className="flex h-[25px] min-w-0 max-w-full items-center justify-center gap-1 overflow-hidden px-1.5 text-[10.5px] font-semibold leading-none transition-colors max-[340px]:gap-0.5 max-[340px]:px-1 max-[340px]:text-[10px]">
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      isStoreOpen ? "bg-[#7ee083]" : "bg-[#ff5d48]"
                    }`}
                  />
                  <span
                    className={`min-w-0 truncate ${
                      isStoreOpen ? "text-[#7ee083]" : "text-[#f7c6a8]"
                    }`}
                  >
                    {headerStatusLabel}
                  </span>
                  <ChevronDownIcon
                    className="h-3.5 w-3.5 shrink-0 stroke-[2.2] text-[#f7c6a8]/85"
                    aria-hidden="true"
                  />
                </span>
              </button>
            </div>

            <div className="flex shrink-0 items-center justify-end gap-0.5 min-[390px]:gap-1">
              <span
                data-header-actions-divider
                aria-hidden="true"
                className={`h-6 w-px shrink-0 ${catalogHeaderDividerClassName} min-[390px]:mx-0.5`}
              />
              <button
                type="button"
                onClick={handleShareCatalog}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-transparent text-[#f7c6a8]/92 transition-colors hover:bg-white/7 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f7c6a8]/40 min-[390px]:h-11 min-[390px]:w-11"
                aria-label="Compartilhar cardápio"
              >
                <Share2Icon className="h-5 w-5 stroke-[1.9] min-[390px]:h-[21px] min-[390px]:w-[21px]" />
              </button>
              {showHeaderInstallAction && (
                <button
                  type="button"
                  onClick={(event) => openInstallSheet(event.currentTarget)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-transparent text-[#f7c6a8]/92 transition-colors hover:bg-white/7 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f7c6a8]/40 min-[390px]:h-11 min-[390px]:w-11"
                  aria-label="Instalar catálogo neste aparelho"
                  aria-haspopup="dialog"
                  aria-expanded={installSheetOpen}
                  aria-controls="catalog-install-surface"
                >
                  <DownloadIcon className="h-5 w-5 stroke-[1.9] min-[390px]:h-[21px] min-[390px]:w-[21px]" />
                </button>
              )}
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={(event) => {
                  if (customerDisplayName) {
                    toggleHeaderSurface("customer", event.currentTarget);
                    return;
                  }
                  openCustomerSurface(event.currentTarget);
                }}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] text-[#f7c6a8] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f7c6a8]/40 min-[390px]:h-11 min-[390px]:w-11 ${
                  customerDisplayName
                    ? "bg-white/[0.06] hover:bg-white/[0.10]"
                    : "border border-[#f7c6a8]/65 bg-transparent hover:bg-white/7"
                }`}
                aria-label={
                  customerDisplayName
                    ? `Abrir Área de Membros de ${customerFirstName}`
                    : "Identificar cliente"
                }
                aria-expanded={activeHeaderSurface === "customer"}
                aria-controls="catalog-header-customer-surface"
                aria-haspopup="dialog"
              >
                <UserIcon
                  className="h-5 w-5 stroke-[1.9] min-[390px]:h-[22px] min-[390px]:w-[22px]"
                  aria-hidden={Boolean(customerDisplayName)}
                />
              </button>
            </div>
          </div>

          <CatalogHeaderSurface
            surface={activeHeaderSurface}
            customerName={customerDisplayName}
            customerEditing={customerEditing}
            customerDraftName={customerDraftName}
            customerDraftPhone={customerDraftPhone}
            customerDiscardConfirmOpen={customerDiscardConfirmOpen}
            onClose={closeHeaderSurface}
            onOpen={openHeaderSurface}
            onCustomerDraftNameChange={setCustomerDraftName}
            onCustomerDraftPhoneChange={setCustomerDraftPhone}
            onVisitorContactSave={handleVisitorContactSave}
            onEditCustomer={() => {
              setCustomerDraftName(customerDisplayName);
              setCustomerDraftPhone(visitorContact.phone);
              setCustomerDiscardConfirmOpen(false);
              setCustomerEditing(true);
            }}
            onSkipCustomerName={() => {
              setCustomerDraftName(visitorContact.name);
              setCustomerDraftPhone(visitorContact.phone);
              if (customerEditing) {
                setCustomerDiscardConfirmOpen(false);
                setCustomerEditing(false);
              } else {
                closeHeaderSurface(true);
              }
            }}
            onDiscardCustomerDraft={() => {
              setCustomerDraftName(visitorContact.name);
              setCustomerDraftPhone(visitorContact.phone);
              closeHeaderSurface(true);
            }}
            onContinueCustomerDraft={() => setCustomerDiscardConfirmOpen(false)}
            installationLabel={installationLabel}
            installationInstalled={isStandalone}
            onOpenInstallation={() => {
              const trigger = lastHeaderTriggerRef.current;
              closeHeaderSurface(true);
              openInstallSheet(trigger ?? undefined);
            }}
            isStoreOpen={isStoreOpen}
            isSchedulePreview={isSchedulePreview}
            surfaceRef={headerSurfaceRef}
          />
          <CatalogInstallSheet
            open={installSheetOpen}
            isStandalone={isStandalone}
            isIosDevice={isIosDevice}
            isAndroidDevice={isAndroidDevice}
            installPromptAvailable={Boolean(installPromptEvent)}
            onClose={closeInstallSheet}
            onInstall={handleInstallCatalog}
          />
        </header>

        <section
          ref={categoryNavRef}
          className={`sticky top-[64px] z-30 bg-white px-[7.8px] transition-[padding] duration-200 motion-reduce:transition-none max-[340px]:px-1 dark:bg-background ${
            showFullSearch ? "pb-2 pt-0" : "py-1"
          }`}
          aria-label="Busca e categorias do cardápio"
        >
          {!showFullSearch && (
            <>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-[7.8px] right-[7.8px] top-0 h-px bg-[#deded9] max-[340px]:left-1 max-[340px]:right-1 dark:bg-border/35"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-[7.8px] right-[7.8px] h-px bg-[#deded9] max-[340px]:left-1 max-[340px]:right-1 dark:bg-border/35"
              />
            </>
          )}
          {!showFullSearch && (
            <>
              <motion.div layout className="w-full">
                <div
                  ref={categoryRailRef}
                  data-category-primary-grid
                  className="grid h-11 min-w-0 grid-cols-[minmax(0,1fr)_40px] items-center gap-x-0.5"
                  aria-label="Categorias principais"
                >
                  {categories ? (
                    <>
                      <div
                        data-category-primary-options
                        className="flex min-w-0 items-center justify-between"
                      >
                        {primaryCategorySlots.map((slot) => (
                          <CategoryTab
                            key={slot.key}
                            slot={slot}
                            active={activeCatalogKey === slot.key}
                            onClick={() => handleSelectSlot(slot)}
                            compact
                            primary
                          />
                        ))}
                      </div>
                      <CategoryExpander
                        expanded={categoriesExpanded}
                        onClick={toggleCategoryExpansion}
                      />
                    </>
                  ) : (
                    <>
                      <div className="flex min-w-0 items-center justify-between">
                        {Array.from({ length: 4 }).map((_, i) => (
                          <Skeleton
                            key={i}
                            className="mx-1 h-8 w-12 rounded-lg"
                          />
                        ))}
                      </div>
                      <Skeleton className="mx-auto h-8 w-8 rounded-lg" />
                    </>
                  )}
                </div>
              </motion.div>

              <AnimatePresence initial={false}>
                {categoriesExpanded && categories && (
                  <motion.div
                    id={CATALOG_CATEGORY_SECONDARY_ID}
                    key="secondary-categories"
                    initial={{ opacity: 0, height: 0, y: -4 }}
                    animate={{ opacity: 1, height: "auto", y: 0 }}
                    exit={{ opacity: 0, height: 0, y: -4 }}
                    transition={{ duration: 0.18 }}
                    className="overflow-hidden"
                  >
                    <div className="w-full">
                      <div
                        ref={secondaryCategoryRailRef}
                        data-category-secondary-grid
                        className="grid h-11 min-w-0 grid-cols-[minmax(0,1fr)_40px] items-center gap-x-0.5"
                        aria-label="Categorias adicionais e busca"
                      >
                        <div
                          data-category-secondary-options
                          className="flex min-w-0 items-center justify-between"
                        >
                          {secondaryCategorySlots.map((slot) => (
                            <CategoryTab
                              key={slot.key}
                              slot={slot}
                              active={activeCatalogKey === slot.key}
                              onClick={() => handleSelectSlot(slot)}
                              secondary
                            />
                          ))}
                        </div>
                        <button
                          type="button"
                          ref={compactSearchButtonRef}
                          onClick={openSearchFromCompact}
                          data-category-search-visual="compact"
                          className="flex h-10 w-10 items-center justify-center justify-self-end rounded-[10px] border-l border-[#deded9] bg-transparent text-[#515735] transition-colors hover:bg-[#515735]/6 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 dark:border-border/35 dark:text-[#f0d0ba] dark:hover:bg-white/8"
                          aria-label="Abrir busca"
                        >
                          <SearchIcon className="h-[18px] w-[18px] stroke-[2.2]" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </>
          )}

          <AnimatePresence initial={false}>
            {showFullSearch && (
              <motion.div
                key="full-search"
                initial={{ opacity: 0, height: 0, y: -4 }}
                animate={{ opacity: 1, height: "auto", y: 0 }}
                exit={{ opacity: 0, height: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="overflow-hidden"
              >
                <div className="relative mx-auto mb-1.5 mt-1.5 flex h-11 w-full max-w-[352px] items-center px-1">
                  <SearchIcon className="absolute left-4 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-[#8a9299]" />
                  <Input
                    ref={searchInputRef}
                    aria-label="Buscar produto ou sabor"
                    placeholder="Buscar produto ou sabor..."
                    value={searchTerm}
                    onChange={(e) => handleSearchTermChange(e.target.value)}
                    onPointerDown={activateSearchPressHighlight}
                    onClick={activateSearchPressHighlight}
                    className={`h-10 rounded-[14px] border bg-white pl-10 pr-11 text-[length:var(--catalog-text-title)] font-medium text-[#202020] shadow-none transition-[border-color,box-shadow] duration-300 placeholder:text-[#8e969d] focus-visible:border-[#b7c3b3] focus-visible:ring-1 focus-visible:ring-[#0fae79]/25 motion-reduce:transition-none dark:bg-card dark:text-foreground ${
                      isSearchPressHighlighted
                        ? "border-[#f04a2a] ring-2 ring-[#f04a2a]/20 focus-visible:border-[#f04a2a] focus-visible:ring-[#f04a2a]/20 dark:border-[#f04a2a] dark:ring-[#f04a2a]/20 dark:focus-visible:border-[#f04a2a]"
                        : "border-[#e1e2de] dark:border-border/50"
                    }`}
                  />
                  <button
                    type="button"
                    className="absolute right-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-[#6e777f] transition-colors hover:bg-[#e8e2d2]/55 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 dark:hover:bg-white/[0.06]"
                    onClick={clearSearchAndRestoreCategory}
                    aria-label="Fechar busca"
                  >
                    <XIcon className="h-4 w-4" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        <main
          className={`flex-1 px-[7.8px] pt-2 ${
            visualCartQuantity > 0 ? "pb-24" : "pb-28"
          }`}
        >
          {!catalogSession ? (
            <div className="space-y-2" aria-label="Carregando cardápio">
              {Array.from({ length: 4 }).map((_, index) => (
                <ProductCardSkeleton key={index} />
              ))}
            </div>
          ) : isSearching ? (
            <SearchResults
              term={searchTerm}
              categories={categories}
              scopeKey={searchScopeKey}
              onScopeChange={setSearchScopeKey}
              onStartPizza={openPizzaBuilder}
              onSelect={handleSelectProduct}
              onAdd={handleAddVisualItem}
            />
          ) : activeCatalogKey === "highlights" ? (
            <FeaturedProducts
              onSelect={handleSelectProduct}
              onAdd={handleAddVisualItem}
              daypart={catalogDaypart}
              merchandising={catalogSession.settings}
            />
          ) : activeCatalogKey === "pizzas" && activeSlotCategoryId ? (
            <PizzaCatalogSection
              categoryId={activeSlotCategoryId}
              onStartPizza={openPizzaBuilder}
            />
          ) : activeSlotCategoryId ? (
            <CategoryProducts
              categoryId={activeSlotCategoryId}
              categoryKey={activeCatalogKey}
              daypart={catalogDaypart}
              merchandising={catalogSession.settings}
              onSelect={handleSelectProduct}
              onAdd={handleAddVisualItem}
            />
          ) : (
            <div className="flex flex-col items-center justify-center py-14 text-center text-[#74808a] dark:text-muted-foreground">
              <p className="text-[length:var(--catalog-text-title)] font-semibold">
                Nenhum produto nesta categoria
              </p>
            </div>
          )}
        </main>

        {visualCartQuantity === 0 &&
          hasCatalogScrolled &&
          !activeHelpDockSurface &&
          !helpTriggerSuppressed && (
            <CatalogHelpTrigger placement="floating" onOpen={openHelp} />
          )}

        {visualCartQuantity > 0 && (
          <motion.footer
            initial={
              prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }
            }
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0.12 : 0.28,
              ease: "easeOut",
            }}
            className="fixed bottom-[calc(env(safe-area-inset-bottom)+0.65rem)] left-1/2 z-50 w-full max-w-md -translate-x-1/2 px-[7.8px]"
          >
            <motion.div
              animate={
                cartAddFeedback?.kind === "first" && !prefersReducedMotion
                  ? { scale: [1, 1.012, 1] }
                  : { scale: 1 }
              }
              transition={{ duration: 0.56, ease: "easeOut" }}
              style={
                {
                  "--catalog-help-label": "var(--catalog-text-sm)",
                } as CSSProperties
              }
              className="relative flex h-[48px] w-full overflow-hidden rounded-[7px] border border-[#394822]/40 bg-[#4f642e] text-white shadow-[0_10px_22px_rgba(31,36,24,0.22)] dark:border-[#6f7429]/55 dark:bg-[#4f642e]"
            >
              <AnimatePresence>
                {cartAddFeedback?.kind === "first" && (
                  <motion.span
                    key={`cart-feedback-${cartAddFeedback.sequence}`}
                    aria-hidden="true"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [0, 0.18, 0] }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.72, ease: "easeOut" }}
                    className="pointer-events-none absolute inset-0 z-0 bg-white"
                  />
                )}
              </AnimatePresence>
              <button
                type="button"
                className="relative z-10 flex h-full min-w-0 flex-1 items-center gap-2.5 px-3 text-left transition-colors hover:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f04a2a]/35"
                onClick={() => setVisualBagOpen(true)}
                aria-label={`Ver sacola: ${formatCatalogItemCount(
                  visualCartQuantity,
                )}, ${formatCatalogPublicPrice(visualCartTotal)} na sacola`}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center text-white">
                  <ShoppingBagIcon className="h-[24px] w-[24px] stroke-[1.9]" />
                </span>
                <span
                  className="min-w-0 flex-1"
                  aria-live="polite"
                  aria-atomic="true"
                >
                  <span className="flex items-center gap-1.5 leading-none">
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.span
                        key={
                          cartAddFeedback?.kind === "first"
                            ? "cart-added"
                            : "cart-default"
                        }
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.16 }}
                        className="block truncate text-[length:var(--catalog-cart-label)] font-bold"
                      >
                        {cartAddFeedback?.kind === "first"
                          ? "Adicionado à sacola"
                          : "Sacola"}
                      </motion.span>
                    </AnimatePresence>
                    <motion.span
                      key={`cart-count-${visualCartQuantity}`}
                      initial={
                        prefersReducedMotion
                          ? { opacity: 0.65 }
                          : { opacity: 0.65, scale: 0.72 }
                      }
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.24, ease: "easeOut" }}
                      className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#f04a2a] px-1 text-[length:var(--catalog-text-tiny)] font-extrabold leading-none text-white"
                    >
                      {visualCartQuantity}
                    </motion.span>
                  </span>
                  <motion.span
                    key={`cart-total-${visualCartTotal}`}
                    initial={
                      prefersReducedMotion
                        ? { opacity: 0.62 }
                        : { opacity: 0.62, y: 3 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, ease: "easeOut" }}
                    className="mt-0.5 block truncate text-[length:var(--catalog-text-sm)] font-medium leading-none text-white/82"
                  >
                    {formatCatalogPublicPrice(visualCartTotal)}
                  </motion.span>
                </span>
              </button>
              {!activeHelpDockSurface && !helpTriggerSuppressed && (
                <>
                  <div
                    aria-hidden="true"
                    className={`my-2.5 w-px shrink-0 ${catalogDockDividerFillClassName}`}
                  />
                  <CatalogHelpTrigger placement="dock" onOpen={openHelp} />
                </>
              )}
            </motion.div>
          </motion.footer>
        )}

        <ProductSheet
          product={selectedProduct}
          isEditing={Boolean(editingProductKey)}
          initialSelection={selectedProduct?.cartProductSelection}
          helpControl={
            !helpTriggerSuppressed ? (
              <CatalogHelpTrigger placement="dockIcon" onOpen={openHelp} />
            ) : undefined
          }
          onAdd={handleAddVisualItem}
          onSave={editingProductKey ? handleSaveProductEdit : undefined}
          onClose={handleCloseProductSheet}
        />
        <PizzaBuilder
          open={pizzaBuilder !== null}
          mode={pizzaBuilder?.mode ?? "single"}
          initialFlavor={pizzaBuilder?.initialFlavor ?? null}
          flavors={pizzaBuilder?.flavors ?? []}
          fallbackConfiguration={pizzaBuilder?.fallbackConfiguration}
          heroImageUrl={pizzaBuilder?.heroImageUrl}
          initialSelection={pizzaBuilder?.initialSelection}
          helpControl={
            !helpTriggerSuppressed ? (
              <CatalogHelpTrigger placement="dockIcon" onOpen={openHelp} />
            ) : undefined
          }
          onAdd={handleAddVisualItem}
          onSave={
            pizzaBuilder?.editingCartKey ? handleSavePizzaEdit : undefined
          }
          onClose={handleClosePizzaBuilder}
          onBackToList={handleClosePizzaBuilder}
        />
        <VisualBagSheet
          open={visualBagOpen}
          items={visualCart}
          total={visualCartTotal}
          onClose={() => setVisualBagOpen(false)}
          onOpenHelp={openHelp}
          showHelp={!helpTriggerSuppressed}
          onChangeQuantity={handleChangeVisualItemQuantity}
          onRemove={handleRemoveVisualItem}
          onEdit={handleEditVisualItem}
        />
        {activeHelpDockSurface &&
          activeHelpDockSurface !== "bag" &&
          !helpDockLayout.hasDock &&
          !helpTriggerSuppressed && (
            <CatalogHelpTrigger placement="contextual" onOpen={openHelp} />
          )}
        <CatalogHelpSheet
          open={helpOpen}
          textScale={textScale}
          isDark={isDark}
          onClose={closeHelp}
          onTextScaleChange={(scale) => handleTextScaleChange(scale, false)}
          onThemeChange={handleCatalogThemeChange}
          onOpenWhatsApp={handleOpenCatalogWhatsApp}
        />
      </div>
    </CatalogHighlightsContext.Provider>
  );
}

function CatalogHelpTrigger({
  placement,
  onOpen,
}: {
  placement: "floating" | "contextual" | "dock" | "dockIcon";
  onOpen: (trigger: HTMLButtonElement) => void;
}) {
  if (placement === "dock" || placement === "dockIcon") {
    const compact = placement === "dockIcon";
    return (
      <button
        type="button"
        data-catalog-help-trigger={placement}
        onClick={(event) => onOpen(event.currentTarget)}
        className={
          compact
            ? "relative z-10 flex h-10 w-[72px] shrink-0 items-center justify-center gap-1 px-2 text-white transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/60"
            : "relative z-10 flex h-full w-[92px] shrink-0 items-center justify-center gap-1 px-2 text-white transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/60"
        }
        aria-label="Abrir ajuda"
      >
        <HelpCircleIcon
          aria-hidden="true"
          className="h-4 w-4 shrink-0 stroke-[2]"
        />
        <span className="text-[length:var(--catalog-help-label,var(--catalog-text-sm))] font-bold leading-none">
          Ajuda
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      data-catalog-help-trigger={placement}
      onClick={(event) => onOpen(event.currentTarget)}
      className={`fixed bottom-[calc(env(safe-area-inset-bottom)+1.35rem)] right-[max(12px,calc((100vw-28rem)/2+12px))] ${
        placement === "contextual"
          ? "z-[70] h-11 min-w-11"
          : "z-40 h-12 min-w-12"
      } flex items-center justify-center gap-2 rounded-full border border-emerald-300/70 bg-emerald-500 px-3 text-white shadow-[0_12px_24px_rgba(16,185,129,0.28)] transition-[bottom,background-color] duration-200 hover:bg-emerald-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 motion-reduce:transition-none dark:border-emerald-300/35 dark:bg-emerald-500 dark:hover:bg-emerald-400`}
      aria-label="Abrir ajuda"
    >
      <HelpCircleIcon className="h-5 w-5 stroke-[2]" />
      <span className="hidden text-[length:var(--catalog-text-sm)] font-extrabold leading-none min-[360px]:inline">
        Ajuda
      </span>
    </button>
  );
}

function CatalogHelpSheet({
  open,
  textScale,
  isDark,
  onClose,
  onTextScaleChange,
  onThemeChange,
  onOpenWhatsApp,
}: {
  open: boolean;
  textScale: CatalogTextScale;
  isDark: boolean;
  onClose: () => void;
  onTextScaleChange: (scale: CatalogTextScale) => void;
  onThemeChange: (theme: "light" | "dark") => void;
  onOpenWhatsApp: () => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            aria-hidden="true"
            className="fixed inset-0 z-[80] bg-black/35 backdrop-blur-[1px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.section
            data-catalog-help-sheet
            role="dialog"
            aria-modal="true"
            aria-labelledby="catalog-help-title"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 18 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="fixed bottom-[calc(env(safe-area-inset-bottom)+0.65rem)] left-1/2 z-[81] w-[min(27rem,calc(100vw-15.6px))] -translate-x-1/2 overflow-hidden rounded-[16px] border border-[#ded9cf] bg-[#fffdfa] text-[#27251f] shadow-[0_18px_40px_rgba(25,25,20,0.22)] dark:border-white/12 dark:bg-[#171712] dark:text-[#f4eee4]"
          >
            <div className="flex min-h-14 items-center justify-between gap-3 px-4 py-2.5">
              <div className="min-w-0">
                <h2
                  id="catalog-help-title"
                  className={catalogPanelTitleClassName}
                >
                  Ajuda
                </h2>
              </div>
              <HeaderSurfaceCloseButton onClose={onClose} />
            </div>

            <button
              type="button"
              onClick={onOpenWhatsApp}
              className="grid min-h-14 w-full grid-cols-[40px_minmax(0,1fr)_24px] items-center gap-2 border-t border-[#e6e0d5] px-4 py-2 text-left transition-colors hover:bg-black/[0.035] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#5f8f3a]/30 dark:border-white/10 dark:hover:bg-white/[0.05]"
              aria-label="Falar com atendente"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e8f2e0] text-[#4f642e] dark:bg-[#5f8f3a]/25 dark:text-[#b8d99d]">
                <MessageCircleIcon className="h-[18px] w-[18px] stroke-[2]" />
              </span>
              <span className="min-w-0">
                <span className="block text-[length:var(--catalog-choice-label)] font-bold leading-tight">
                  Falar com atendente
                </span>
              </span>
              <ExternalLinkIcon
                className="h-4 w-4 justify-self-end stroke-[1.9] text-[#6f6a5d] dark:text-muted-foreground"
                aria-hidden="true"
              />
            </button>

            <section
              className="grid min-h-14 grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-2 border-t border-[#e6e0d5] px-4 py-2 dark:border-white/10"
              aria-label="Texto"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f3eadc] text-[#6b703d] dark:bg-white/10 dark:text-[#d9dba9]">
                <TypeIcon className="h-[18px] w-[18px] stroke-[1.9]" />
              </span>
              <FieldLabel>Texto</FieldLabel>
              <TextScaleSelector
                value={textScale}
                onChange={onTextScaleChange}
                surface
              />
            </section>

            <section
              className="grid min-h-14 grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-2 border-t border-[#e6e0d5] px-4 py-2 dark:border-white/10"
              aria-label="Aparência"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f3eadc] text-[#6b703d] dark:bg-white/10 dark:text-[#d9dba9]">
                {isDark ? (
                  <MoonIcon className="h-[18px] w-[18px] stroke-[1.9]" />
                ) : (
                  <SunIcon className="h-[18px] w-[18px] stroke-[1.9]" />
                )}
              </span>
              <FieldLabel>Aparência</FieldLabel>
              <ThemeModeSelector isDark={isDark} onChange={onThemeChange} />
            </section>
          </motion.section>
        </>
      )}
    </AnimatePresence>
  );
}

function CatalogInstallSheet({
  open,
  isStandalone,
  isIosDevice,
  isAndroidDevice,
  installPromptAvailable,
  onClose,
  onInstall,
}: {
  open: boolean;
  isStandalone: boolean;
  isIosDevice: boolean;
  isAndroidDevice: boolean;
  installPromptAvailable: boolean;
  onClose: () => void;
  onInstall: () => void;
}) {
  const [manualInstructionsOpen, setManualInstructionsOpen] = useState(false);

  useEffect(() => {
    if (!open) setManualInstructionsOpen(false);
  }, [open]);

  const manualInstallSteps = isIosDevice
    ? [
        "Toque em Compartilhar.",
        "Escolha Adicionar à Tela de Início.",
        "Confirme em Adicionar.",
      ]
    : isAndroidDevice
      ? [
          "Abra o menu ⋮ do navegador.",
          "Toque em Instalar app ou Adicionar à tela inicial.",
          "Confirme em Instalar.",
        ]
      : [
          "Abra o menu do navegador.",
          "Escolha Instalar aplicativo ou Adicionar à tela inicial.",
          "Confirme a instalação.",
        ];

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            aria-hidden="true"
            className="fixed inset-0 z-50 bg-transparent"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.section
            data-catalog-install-sheet
            id="catalog-install-surface"
            role="dialog"
            aria-modal="true"
            aria-labelledby="catalog-install-title"
            initial={{ opacity: 0, y: -4, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.985 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="absolute right-[7.8px] top-[3.55rem] z-[51] w-[min(17rem,calc(100vw-15.6px))] origin-top-right overflow-hidden rounded-[14px] border border-[#ded9cf] bg-[#fffdfa] p-3 text-[#27251f] shadow-[0_14px_30px_rgba(25,25,20,0.18)] max-[340px]:right-1 max-[340px]:w-[min(17rem,calc(100vw-8px))] dark:border-white/12 dark:bg-[#171712] dark:text-[#f4eee4]"
          >
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <img
                  src="/icons/alvorada-pwa-192.png"
                  alt=""
                  className="h-10 w-10 shrink-0 rounded-[9px] object-cover"
                />
                <div className="min-w-0">
                  <h2
                    id="catalog-install-title"
                    className={catalogPanelTitleClassName}
                  >
                    Instale o catálogo
                  </h2>
                  <p className="mt-0.5 text-[length:var(--catalog-text-body)] font-medium leading-snug text-[#6f6a5d] dark:text-muted-foreground">
                    Peça com mais facilidade pelo celular.
                  </p>
                </div>
              </div>
              <HeaderSurfaceCloseButton onClose={onClose} />
            </div>

            <div className="mt-3 border-t border-[#e6e0d5] pt-3 dark:border-white/10">
              {isStandalone ? (
                <p className="flex min-h-10 items-center gap-2 text-[length:var(--catalog-text-body)] font-semibold leading-snug">
                  <SmartphoneIcon className="h-[18px] w-[18px] shrink-0 text-[#5f8f3a]" />
                  Catálogo instalado neste aparelho.
                </p>
              ) : installPromptAvailable ? (
                <button
                  type="button"
                  onClick={onInstall}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#f04a2a] px-4 text-[length:var(--catalog-choice-label)] font-extrabold text-white transition-colors hover:bg-[#d93f22] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f04a2a]/30"
                >
                  <DownloadIcon className="h-[18px] w-[18px] stroke-[2]" />
                  Instalar catálogo
                </button>
              ) : !manualInstructionsOpen ? (
                <button
                  type="button"
                  onClick={() => setManualInstructionsOpen(true)}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#f04a2a] px-4 text-[length:var(--catalog-choice-label)] font-extrabold text-white transition-colors hover:bg-[#d93f22] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f04a2a]/30"
                >
                  <DownloadIcon className="h-[18px] w-[18px] stroke-[2]" />
                  Ver como instalar
                </button>
              ) : (
                <ol className="grid gap-2 text-[length:var(--catalog-reading-text)] font-semibold leading-snug text-[#4f4a40] dark:text-foreground/80">
                  {manualInstallSteps.map((step, index) => (
                    <li key={step} className="flex items-start gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#eef0df] text-[length:var(--catalog-text-sm)] font-extrabold text-[#5d642f] dark:bg-white/10 dark:text-[#d9dba9]">
                        {index + 1}
                      </span>
                      <span className="pt-0.5">{step}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </motion.section>
        </>
      )}
    </AnimatePresence>
  );
}

function CatalogOpeningVisual() {
  const [showAnnouncement, setShowAnnouncement] = useState(() =>
    shouldShowCatalogAnnouncement(catalogTopAnnouncement),
  );
  const [drawAttention, setDrawAttention] = useState(false);

  useEffect(() => {
    if (!showAnnouncement) return undefined;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return undefined;
    }

    const attentionTimers = CATALOG_ANNOUNCEMENT_ATTENTION_DELAYS_MS.map(
      (delay) =>
        window.setTimeout(() => {
          setDrawAttention(true);
        }, delay),
    );

    return () => {
      attentionTimers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [showAnnouncement]);

  const closeAnnouncement = () => {
    persistCatalogAnnouncementDismissal(catalogTopAnnouncement);
    setShowAnnouncement(false);
  };

  return (
    <section
      className="relative h-[114px] shrink-0 overflow-hidden bg-[#2f321f] text-white"
      aria-label="Promoção e destaques da Alvorada"
    >
      <div className="absolute inset-0">
        <img
          src={alvoradaHeroGastronomico}
          alt=""
          className="h-full w-full object-cover object-center"
          loading="eager"
          decoding="async"
        />
      </div>
      <AnimatePresence initial={false}>
        {showAnnouncement && (
          <motion.div
            key={catalogTopAnnouncement.id}
            initial={false}
            animate={drawAttention ? { x: [0, -2, 2, -1, 1, 0] } : { x: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.52, ease: "easeInOut" }}
            onAnimationComplete={() => setDrawAttention(false)}
            className="absolute inset-x-0 top-0 z-10 flex h-7 items-center justify-center gap-1.5 overflow-visible bg-[#f04a2a] text-[12px] font-semibold leading-none max-[340px]:text-[11px]"
          >
            <span className="flex min-w-0 items-center justify-center gap-1.5 max-[340px]:gap-1">
              <GiftIcon
                className="h-3.5 w-3.5 shrink-0 stroke-[1.9] max-[340px]:h-3 max-[340px]:w-3"
                aria-hidden="true"
              />
              <span className="whitespace-nowrap">
                {catalogTopAnnouncement.text}
              </span>
            </span>
            <button
              type="button"
              onClick={closeAnnouncement}
              className="absolute right-0 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-white/82 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/45"
              aria-label="Fechar comunicado"
            >
              <XIcon className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function VisualBagSheet({
  open,
  items,
  total,
  onClose,
  onOpenHelp,
  showHelp,
  onChangeQuantity,
  onRemove,
  onEdit,
}: {
  open: boolean;
  items: VisualCartItem[];
  total: number;
  onClose: () => void;
  onOpenHelp: (trigger: HTMLButtonElement) => void;
  showHelp: boolean;
  onChangeQuantity: (productKey: string, quantity: number) => void;
  onRemove: (productKey: string) => void;
  onEdit: (item: VisualCartItem) => void;
}) {
  const [expandedProductKeys, setExpandedProductKeys] = useState<Set<string>>(
    () => new Set(),
  );
  const [pendingRemoval, setPendingRemoval] = useState<{
    productKey: string;
    productName: string;
  } | null>(null);

  useEffect(() => {
    if (!pendingRemoval) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPendingRemoval(null);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [pendingRemoval]);

  useEffect(() => {
    if (!open) setPendingRemoval(null);
  }, [open]);

  const toggleProductDetails = (productKey: string) => {
    setExpandedProductKeys((current) => {
      const next = new Set(current);
      if (next.has(productKey)) next.delete(productKey);
      else next.add(productKey);
      return next;
    });
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="bag-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/40"
            onClick={onClose}
          />
          <motion.section
            key="bag-sheet"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            className="fixed bottom-0 left-1/2 z-[60] flex max-h-[86vh] w-full max-w-md -translate-x-1/2 flex-col overflow-hidden rounded-t-[22px] bg-[#fbfaf7] text-[#171717] shadow-2xl dark:bg-card dark:text-card-foreground"
            role="dialog"
            aria-modal="true"
            aria-labelledby="visual-bag-title"
          >
            <div className="flex items-center justify-between border-b border-[#e6dfd5] px-4 py-3 dark:border-border/50">
              <div>
                <h2
                  id="visual-bag-title"
                  className={catalogPanelTitleClassName}
                >
                  Sacola
                </h2>
                <p className="text-[length:var(--catalog-text-body)] leading-[var(--catalog-choice-leading)] font-semibold text-[#6b7280] dark:text-muted-foreground">
                  Revise seus itens antes de fechar
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-11 w-11 items-center justify-center rounded-[12px] text-[#242824] transition-colors hover:bg-black/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 dark:text-foreground dark:hover:bg-white/10"
                aria-label="Fechar sacola"
              >
                <XIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto px-3 py-3">
              {items.map((item) => {
                const productKey = String(
                  item.product.cartKey ?? item.product._id,
                );
                const productPrice =
                  typeof item.product.price === "number"
                    ? item.product.price
                    : 0;
                const configurable = Boolean(
                  item.product.cartKey ||
                  item.product.hasOptions ||
                  item.product.hasSizes,
                );
                const cartReview = item.product.cartReview;
                const additions =
                  cartReview?.sections.flatMap(
                    (section) => section.additions,
                  ) ?? [];
                const removals =
                  cartReview?.sections.flatMap((section) => section.removals) ??
                  [];
                const borderText = cartReview?.border?.trim() ?? "";
                const hasCustomBorder =
                  borderText.length > 0 &&
                  normalizeText(borderText).toLocaleLowerCase("pt-BR") !==
                    "sem borda";
                const personalizationCount =
                  additions.length +
                  removals.length +
                  (hasCustomBorder ? 1 : 0) +
                  (item.product.cartObservation ? 1 : 0);
                const composition = getBagComposition(item.product);
                const groupedHalves =
                  item.product.cartPizzaSelection?.mode === "double";
                const reviewSections = getBagReviewSections(item.product);
                const hasReviewDetails =
                  personalizationCount > 0 || composition.length > 0;
                const reviewSummary = [
                  cartReview?.summary ?? cartReview?.size,
                  item.product.cartPizzaSelection?.mode === "double"
                    ? "2 sabores"
                    : null,
                ]
                  .filter(Boolean)
                  .join(" • ");
                const detailsExpanded = expandedProductKeys.has(productKey);
                const detailsId = `bag-item-details-${productKey.replace(
                  /[^a-zA-Z0-9_-]/g,
                  "-",
                )}`;

                return (
                  <article
                    key={productKey}
                    className="rounded-[13px] border border-[#e2e2de] bg-white p-2.5 shadow-[0_1px_2px_rgba(30,30,20,0.025)] dark:border-[#f7c6a8]/[0.09] dark:bg-[#f7c6a8]/[0.035]"
                  >
                    <div className="flex items-start gap-2.5">
                      <ProductVisualImage
                        product={item.product as ProductDoc}
                      />
                      <div className="flex min-h-[74px] min-w-0 flex-1 flex-col">
                        <span className="block line-clamp-2 text-[length:var(--catalog-product-name)] font-semibold leading-[var(--catalog-product-name-leading)] text-[#111827] dark:text-foreground">
                          {normalizeText(item.product.name)}
                        </span>
                        {reviewSummary && (
                          <span className="mt-0.5 block line-clamp-2 text-[length:var(--catalog-reading-text)] font-semibold leading-[var(--catalog-reading-leading)] text-[#667078] dark:text-muted-foreground">
                            {reviewSummary}
                          </span>
                        )}
                        <div className="mt-0.5 flex min-w-0 items-center justify-between gap-2">
                          <span className="shrink-0 text-[length:var(--catalog-product-price)] font-extrabold leading-none text-[#1f2937] dark:text-foreground">
                            {formatCatalogPublicPrice(productPrice)}
                          </span>
                          {personalizationCount > 0 && (
                            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-right text-[length:var(--catalog-text-sm)] font-semibold leading-tight text-[#6b7065] dark:text-muted-foreground">
                              <span
                                className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#6a742b]"
                                aria-hidden="true"
                              />
                              {personalizationCount}{" "}
                              {personalizationCount === 1
                                ? "personalização"
                                : "personalizações"}
                            </span>
                          )}
                        </div>
                        {(hasReviewDetails || configurable) && (
                          <span
                            className={`mt-auto flex min-h-8 w-full items-end gap-3 pt-1 ${
                              hasReviewDetails
                                ? "justify-between"
                                : "justify-end"
                            }`}
                          >
                            {hasReviewDetails && (
                              <button
                                type="button"
                                onClick={() => toggleProductDetails(productKey)}
                                className="inline-flex min-h-8 items-center gap-1 text-[length:var(--catalog-text-sm)] font-bold text-[#596442] transition-colors hover:text-[#f04a2a] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 dark:text-[#cbd8a8]"
                                aria-expanded={detailsExpanded}
                                aria-controls={detailsId}
                              >
                                {detailsExpanded
                                  ? "Ocultar detalhes"
                                  : "Ver detalhes"}
                                <ChevronDownIcon
                                  className={`h-3.5 w-3.5 transition-transform ${
                                    detailsExpanded ? "rotate-180" : ""
                                  }`}
                                />
                              </button>
                            )}
                            {configurable && (
                              <button
                                type="button"
                                onClick={() => onEdit(item)}
                                className="inline-flex min-h-8 items-center text-[length:var(--catalog-text-sm)] font-bold text-[#f04a2a] transition-colors hover:text-[#d83d20] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
                                aria-label={`Editar ${item.product.name}`}
                              >
                                Editar
                              </button>
                            )}
                          </span>
                        )}
                      </div>
                    </div>

                    {detailsExpanded && hasReviewDetails && (
                      <div
                        id={detailsId}
                        className="mt-1.5 border-t border-[#ece6dc] pt-2 text-[length:var(--catalog-reading-text)] leading-[var(--catalog-reading-leading)] dark:border-border/45"
                      >
                        {!groupedHalves && composition.length > 0 && (
                          <section className="space-y-1">
                            <h3 className="font-extrabold text-[#30352d] dark:text-foreground">
                              Composição original
                            </h3>
                            {composition.map((part, index) => (
                              <div key={part.label ?? index}>
                                {part.label && (
                                  <h4 className="font-bold text-[#30352d] dark:text-foreground">
                                    {part.label}
                                  </h4>
                                )}
                                <p
                                  className={
                                    catalogProductDescriptionToneClassName
                                  }
                                >
                                  {normalizeText(part.description)}
                                </p>
                              </div>
                            ))}
                          </section>
                        )}
                        {(cartReview?.size || cartReview?.border) && (
                          <dl className="grid grid-cols-[68px_minmax(0,1fr)] gap-x-2 gap-y-1">
                            {cartReview?.size && (
                              <>
                                <dt className="font-bold text-[#6b7065] dark:text-muted-foreground">
                                  {cartReview.sizeLabel ?? "Tamanho"}
                                </dt>
                                <dd className="font-semibold text-[#30352d] dark:text-foreground">
                                  {cartReview.size}
                                </dd>
                              </>
                            )}
                            {cartReview?.border && (
                              <>
                                <dt className="font-bold text-[#6b7065] dark:text-muted-foreground">
                                  Borda
                                </dt>
                                <dd className="font-semibold text-[#30352d] dark:text-foreground">
                                  {cartReview.border}
                                </dd>
                              </>
                            )}
                          </dl>
                        )}
                        {reviewSections.map((section, sectionIndex) => {
                          const standaloneRemovalSection =
                            section.label === "Retiradas" &&
                            section.additions.length === 0 &&
                            section.removals.length > 0;

                          const removalsLine = section.removals.length > 0 && (
                            <p className="mt-0.5 text-[#626a61] dark:text-muted-foreground">
                              {!standaloneRemovalSection && (
                                <>
                                  <span className="font-bold">
                                    Retiradas:
                                  </span>{" "}
                                </>
                              )}
                              {section.removals.join(", ")}
                            </p>
                          );

                          return (
                            <section
                              key={`${section.label || "personalizacao"}-${sectionIndex}`}
                              className="mt-2 border-t border-[#f0ebe3] pt-2 dark:border-border/35"
                            >
                              {section.label && (
                                <h3 className="font-extrabold text-[#30352d] dark:text-foreground">
                                  {section.label}
                                </h3>
                              )}
                              {section.description && (
                                <p
                                  className={`mt-0.5 ${catalogProductDescriptionToneClassName}`}
                                >
                                  <span className="font-bold">
                                    Composição original:
                                  </span>{" "}
                                  {normalizeText(section.description)}
                                </p>
                              )}
                              {groupedHalves && removalsLine}
                              {section.additions.length > 0 && (
                                <p className="mt-0.5 text-[#626a61] dark:text-muted-foreground">
                                  {groupedHalves && (
                                    <>
                                      <span className="font-bold">
                                        Adicionais:
                                      </span>{" "}
                                    </>
                                  )}
                                  {section.additions.join(", ")}
                                </p>
                              )}
                              {!groupedHalves && removalsLine}
                            </section>
                          );
                        })}
                        {item.product.cartObservation && (
                          <section className="mt-2 border-t border-[#f0ebe3] pt-2 dark:border-border/35">
                            <h3 className="font-extrabold text-[#30352d] dark:text-foreground">
                              Observação
                            </h3>
                            <p className="mt-0.5 text-[#626a61] dark:text-muted-foreground">
                              {normalizeText(item.product.cartObservation)}
                            </p>
                          </section>
                        )}
                      </div>
                    )}

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="flex h-9 items-center gap-1 rounded-[11px] bg-[#f3f1eb] px-1 dark:bg-background/70">
                        <button
                          type="button"
                          disabled={item.quantity <= 1}
                          onClick={() =>
                            onChangeQuantity(productKey, item.quantity - 1)
                          }
                          className="flex h-8 w-8 items-center justify-center rounded-[9px] text-[#242824] hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-45 dark:text-foreground dark:hover:bg-white/10"
                          aria-label={`Diminuir quantidade de ${item.product.name}`}
                        >
                          -
                        </button>
                        <span
                          className="min-w-5 text-center text-[length:var(--catalog-text-sm)] font-extrabold"
                          aria-live="polite"
                        >
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onChangeQuantity(productKey, item.quantity + 1)
                          }
                          className="flex h-8 w-8 items-center justify-center rounded-[9px] text-[#242824] hover:bg-black/5 dark:text-foreground dark:hover:bg-white/10"
                          aria-label={`Aumentar quantidade de ${item.product.name}`}
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setPendingRemoval({
                            productKey,
                            productName: normalizeText(item.product.name),
                          })
                        }
                        className="flex h-9 w-9 items-center justify-center rounded-[11px] text-[#6b7280] transition-colors hover:bg-black/5 hover:text-[#f04a2a] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 dark:text-muted-foreground dark:hover:bg-white/10"
                        aria-label={`Remover ${item.product.name}`}
                      >
                        <Trash2Icon className="h-[17px] w-[17px]" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            <div
              data-catalog-bottom-dock="bag"
              className="border-t border-[#e6dfd5] bg-[#fbfaf7] px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-2 dark:border-border/50 dark:bg-card"
            >
              <div
                data-catalog-dock-action-group
                className="flex h-12 items-stretch overflow-hidden rounded-[14px] bg-[#f04a2a] shadow-[0_8px_18px_rgba(31,36,24,0.18)]"
              >
                <button
                  type="button"
                  onClick={() =>
                    toast.info(
                      "Fechamento do pedido será tratado na próxima etapa.",
                    )
                  }
                  className="flex min-w-0 flex-1 items-center justify-center bg-[#f04a2a] px-3 text-[length:var(--catalog-text-title)] font-extrabold text-white transition-colors hover:bg-[#e13f22] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/60"
                >
                  <span className="truncate">
                    Fechar pedido · {formatCatalogPublicPrice(total)}
                  </span>
                </button>
                {showHelp && (
                  <div
                    className={`w-[92px] shrink-0 ${catalogDockDividerClassName} text-white`}
                  >
                    <CatalogHelpTrigger placement="dock" onOpen={onOpenHelp} />
                  </div>
                )}
              </div>
            </div>
          </motion.section>

          <AnimatePresence>
            {pendingRemoval && (
              <>
                <motion.div
                  key="remove-confirmation-backdrop"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-[70] bg-black/45"
                  onClick={() => setPendingRemoval(null)}
                />
                <motion.section
                  key="remove-confirmation-dialog"
                  data-catalog-blocks-help="true"
                  initial={{ opacity: 0, scale: 0.96, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97, y: 6 }}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                  className="fixed left-1/2 top-1/2 z-[80] w-[calc(100%_-_2rem)] max-w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-[16px] border border-[#ded7cc] bg-[#fffdfa] p-4 text-[#171717] shadow-[0_18px_48px_rgba(18,18,14,0.22)] dark:border-white/12 dark:bg-[#1d1c17] dark:text-[#f7f2ec]"
                  role="alertdialog"
                  aria-modal="true"
                  aria-labelledby="remove-bag-item-title"
                  aria-describedby="remove-bag-item-description"
                >
                  <h2
                    id="remove-bag-item-title"
                    className={catalogPanelTitleClassName}
                  >
                    Excluir este item?
                  </h2>
                  <p
                    id="remove-bag-item-description"
                    className="mt-1.5 text-[length:var(--catalog-text-body)] leading-[var(--catalog-choice-leading)] text-[#656b62] dark:text-muted-foreground"
                  >
                    <span className="font-bold text-[#30352d] dark:text-foreground">
                      {pendingRemoval.productName}
                    </span>{" "}
                    será removido da Sacola.
                  </p>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      autoFocus
                      onClick={() => setPendingRemoval(null)}
                      className="flex h-11 items-center justify-center rounded-[10px] border border-[#d9d2c7] bg-white px-3 text-[length:var(--catalog-text-sm)] font-bold text-[#3f463a] transition-colors hover:bg-[#f5f2ec] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#596442]/30 dark:border-white/15 dark:bg-white/[0.06] dark:text-foreground dark:hover:bg-white/[0.1]"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onRemove(pendingRemoval.productKey);
                        setExpandedProductKeys((current) => {
                          const next = new Set(current);
                          next.delete(pendingRemoval.productKey);
                          return next;
                        });
                        setPendingRemoval(null);
                      }}
                      className="flex h-11 items-center justify-center rounded-[10px] bg-[#c83b24] px-3 text-[length:var(--catalog-text-sm)] font-bold text-white transition-colors hover:bg-[#b83220] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c83b24]/35"
                    >
                      Excluir
                    </button>
                  </div>
                </motion.section>
              </>
            )}
          </AnimatePresence>
        </>
      )}
    </AnimatePresence>
  );
}

function CategoryTab({
  slot,
  active,
  onClick,
  spread = "center",
  compact = false,
  primary = false,
  secondary = false,
}: {
  slot: CatalogCategorySlot;
  active: boolean;
  onClick?: () => void;
  spread?: "start" | "center";
  compact?: boolean;
  primary?: boolean;
  secondary?: boolean;
}) {
  const content = (
    <span
      className={`relative z-10 flex h-full items-center justify-center ${
        primary || secondary ? "min-w-0" : "w-full"
      }`}
    >
      <span
        data-category-label={primary || secondary ? slot.key : undefined}
        className={`relative block max-w-full whitespace-nowrap text-center ${
          primary || secondary ? "leading-4" : "leading-none"
        }`}
      >
        {slot.label}
        <span
          aria-hidden="true"
          data-category-underline={primary || secondary ? slot.key : undefined}
          className={`absolute -bottom-[5px] left-0 h-[3px] w-full rounded-full bg-[#f04a2a] ${
            active ? "opacity-100" : "opacity-0"
          }`}
        />
      </span>
    </span>
  );
  const className = `relative flex min-w-0 items-center justify-center rounded-[10px] text-center font-bold transition-colors ${
    active ? "text-[#f04a2a]" : "text-[#20261d] dark:text-foreground/88"
  } ${
    primary
      ? "p-0 text-[14px] max-[340px]:text-[13px]"
      : secondary
        ? "p-0 text-[14px] max-[340px]:text-[13px]"
        : "text-[11px] max-[340px]:text-[10px]"
  } ${compact || primary || secondary ? "h-11" : "h-12"} ${
    primary || secondary ? "w-auto min-w-11 px-2 max-[374px]:px-1" : "w-full"
  } ${
    !primary && spread === "start"
      ? "justify-self-start"
      : !primary
        ? "justify-self-stretch"
        : ""
  }`;

  return (
    <button
      type="button"
      onClick={onClick}
      data-category-key={slot.key}
      data-category-touch-key={primary ? slot.key : undefined}
      data-category-secondary-touch-key={secondary ? slot.key : undefined}
      data-category-visual={primary ? slot.key : undefined}
      data-category-secondary-visual={secondary ? slot.key : undefined}
      className={`${className} focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20`}
      aria-label={slot.label}
      aria-pressed={active}
    >
      {content}
    </button>
  );
}

function CategoryExpander({
  expanded,
  onClick,
}: {
  expanded: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-category-expander-sequential
      className="flex h-11 w-10 min-w-10 items-center justify-center rounded-[10px] bg-transparent text-[#d83f25] transition-colors hover:bg-[#f04a2a]/7 active:bg-[#f04a2a]/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d83f25]/30 dark:text-[#ff765b] dark:hover:bg-white/8"
      aria-label={expanded ? "Recolher categorias" : "Expandir categorias"}
      aria-expanded={expanded}
      aria-controls={CATALOG_CATEGORY_SECONDARY_ID}
    >
      <ChevronDownIcon
        className={`h-[18px] w-[18px] shrink-0 stroke-[2.7] transition-transform duration-200 motion-reduce:transition-none ${
          expanded ? "rotate-180" : ""
        }`}
      />
    </button>
  );
}

function CatalogHeaderRail({
  onOpen,
  onClose,
}: {
  onOpen: (surface: Exclude<HeaderSurface, null>) => void;
  onClose: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -8 }}
      transition={{ duration: 0.16 }}
      className="col-span-3 flex min-w-0 items-center gap-1 overflow-x-auto rounded-full bg-black/[0.035] px-1 py-1 scrollbar-hide dark:bg-white/[0.055]"
      aria-label="Esteira do cardápio"
    >
      {headerJourneyItems.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onOpen(item.key)}
            className="flex h-8 shrink-0 items-center gap-1 rounded-full px-2 text-[length:var(--catalog-text-tiny)] font-semibold text-[#2f2d26] hover:bg-white/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 dark:text-foreground/82 dark:hover:bg-white/10"
          >
            <Icon className="h-3.5 w-3.5 stroke-[1.8] text-[#7a6b35] dark:text-[#d7c98a]" />
            <span>{item.shortLabel}</span>
          </button>
        );
      })}
      <button
        type="button"
        onClick={onClose}
        className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#6b6557] hover:bg-white/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 dark:text-foreground/70 dark:hover:bg-white/10"
        aria-label="Fechar esteira"
      >
        <XIcon className="h-3.5 w-3.5" />
      </button>
    </motion.div>
  );
}

function getHeaderSurfaceLayout(
  surface: Exclude<HeaderSurface, null>,
  customerIdentified = true,
) {
  if (surface === "status") {
    return "right-1.5 w-[min(306px,calc(100vw-12px))]";
  }

  if (surface === "promotions") {
    return "left-1/2 w-[min(16rem,calc(100vw-15.6px))] -translate-x-1/2";
  }

  if (surface === "customer") {
    return customerIdentified
      ? "right-1.5 w-[min(18rem,calc(100vw-15.6px))]"
      : "right-1.5 w-[min(17rem,calc(100vw-24px))] max-[340px]:w-[min(16.5rem,calc(100vw-18px))]";
  }

  return "left-1/2 w-[min(12rem,calc(100vw-15.6px))] -translate-x-1/2";
}

function CatalogHeaderSurface({
  surface,
  customerName,
  customerEditing,
  customerDraftName,
  customerDraftPhone,
  customerDiscardConfirmOpen,
  onClose,
  onOpen,
  onCustomerDraftNameChange,
  onCustomerDraftPhoneChange,
  onVisitorContactSave,
  onEditCustomer,
  onSkipCustomerName,
  onDiscardCustomerDraft,
  onContinueCustomerDraft,
  installationLabel,
  installationInstalled,
  onOpenInstallation,
  isStoreOpen,
  isSchedulePreview,
  surfaceRef,
}: {
  surface: HeaderSurface;
  customerName: string;
  customerEditing: boolean;
  customerDraftName: string;
  customerDraftPhone: string;
  customerDiscardConfirmOpen: boolean;
  onClose: (force?: boolean) => void;
  onOpen: (surface: Exclude<HeaderSurface, null>) => void;
  onCustomerDraftNameChange: (name: string) => void;
  onCustomerDraftPhoneChange: (phone: string) => void;
  onVisitorContactSave: (contact: VisitorContact) => void;
  onEditCustomer: () => void;
  onSkipCustomerName: () => void;
  onDiscardCustomerDraft: () => void;
  onContinueCustomerDraft: () => void;
  installationLabel: string;
  installationInstalled: boolean;
  onOpenInstallation: () => void;
  isStoreOpen: boolean;
  isSchedulePreview: boolean;
  surfaceRef: RefObject<HTMLDivElement | null>;
}) {
  const isCustomerFormSurface =
    surface === "customer" && (!customerName || customerEditing);
  const [customerSurfaceLayout, setCustomerSurfaceLayout] =
    useState<ReturnType<typeof getCustomerPanelLayout>>();

  useEffect(() => {
    if (!isCustomerFormSurface) return;

    const updateAvailableHeight = () => {
      const panel = surfaceRef.current;
      const header = panel?.parentElement;
      if (!panel || !header) return;
      const viewport = window.visualViewport;
      const form = panel.querySelector<HTMLElement>("[data-customer-form]");
      const scrollArea = panel.querySelector<HTMLElement>(
        "[data-customer-form-scroll]",
      );
      const contentHeight =
        form && scrollArea
          ? form.offsetHeight -
            scrollArea.clientHeight +
            scrollArea.scrollHeight +
            2
          : panel.scrollHeight;
      // Use the original rem anchor, independent of the current fitted top.
      const anchorTop =
        header.getBoundingClientRect().top +
        3.55 * parseFloat(getComputedStyle(document.documentElement).fontSize);
      const next = getCustomerPanelLayout({
        anchorTop,
        contentHeight,
        viewportTop: viewport?.offsetTop ?? 0,
        viewportHeight: viewport?.height ?? window.innerHeight,
      });
      setCustomerSurfaceLayout((current) =>
        current &&
        Math.abs(current.topOffset - next.topOffset) < 0.5 &&
        Math.abs(current.maxHeight - next.maxHeight) < 0.5
          ? current
          : next,
      );
    };

    updateAvailableHeight();
    window.addEventListener("resize", updateAvailableHeight);
    window.addEventListener("scroll", updateAvailableHeight, true);
    window.visualViewport?.addEventListener("resize", updateAvailableHeight);
    window.visualViewport?.addEventListener("scroll", updateAvailableHeight);
    const resizeObserver = new ResizeObserver(updateAvailableHeight);
    const form = surfaceRef.current?.querySelector("[data-customer-form]");
    const scrollArea = surfaceRef.current?.querySelector(
      "[data-customer-form-scroll]",
    );
    if (form) resizeObserver.observe(form);
    if (scrollArea) {
      resizeObserver.observe(scrollArea);
      Array.from(scrollArea.children).forEach((child) =>
        resizeObserver.observe(child),
      );
    }
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", updateAvailableHeight);
      window.removeEventListener("scroll", updateAvailableHeight, true);
      window.visualViewport?.removeEventListener(
        "resize",
        updateAvailableHeight,
      );
      window.visualViewport?.removeEventListener(
        "scroll",
        updateAvailableHeight,
      );
    };
  }, [isCustomerFormSurface, surfaceRef]);

  if (!surface || surface === "rail") return null;

  const currentJourney = headerJourneyItems.find(
    (item) => item.key === surface,
  );
  const surfacePositionClass = `absolute top-[3.55rem] ${getHeaderSurfaceLayout(surface, Boolean(customerName) && !customerEditing)}`;
  const surfaceStyle = isCustomerFormSurface
    ? ({
        top: customerSurfaceLayout
          ? `calc(3.55rem + ${customerSurfaceLayout.topOffset}px)`
          : undefined,
        maxHeight: customerSurfaceLayout?.maxHeight,
      } as CSSProperties)
    : undefined;

  return (
    <AnimatePresence mode="wait">
      <motion.div
        ref={surfaceRef}
        id={`catalog-header-${surface}-surface`}
        key={surface}
        initial={{ opacity: 0, y: -4, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -4, scale: 0.985 }}
        transition={{ duration: 0.16 }}
        className={`z-50 overflow-hidden rounded-[16px] border border-[#e5e1da] bg-[#fffdfa] text-[#27251f] shadow-[0_10px_24px_rgba(32,28,20,0.12)] backdrop-blur dark:border-border/50 dark:bg-[#171712] dark:text-[#f4eee4] ${surfacePositionClass} ${isCustomerFormSurface ? "flex flex-col" : ""}`}
        style={surfaceStyle}
        role="dialog"
        aria-label="Superfície do cabeçalho"
      >
        {surface === "customer" && (
          <CustomerPanel
            customerName={customerName}
            editing={customerEditing}
            draftName={customerDraftName}
            draftPhone={customerDraftPhone}
            discardConfirmOpen={customerDiscardConfirmOpen}
            installationLabel={installationLabel}
            installationInstalled={installationInstalled}
            onOpenInstallation={onOpenInstallation}
            onClose={onClose}
            onOpen={onOpen}
            onDraftNameChange={onCustomerDraftNameChange}
            onDraftPhoneChange={onCustomerDraftPhoneChange}
            onVisitorContactSave={onVisitorContactSave}
            onEdit={onEditCustomer}
            onSkip={onSkipCustomerName}
            onDiscardDraft={onDiscardCustomerDraft}
            onContinueDraft={onContinueCustomerDraft}
          />
        )}

        {currentJourney && (
          <div className="p-2.5">
            <div className="mb-2 grid grid-cols-[44px_minmax(0,1fr)_44px] items-center gap-1">
              <div className="flex h-11 w-11 items-center justify-center">
                {surface === "promotions" ? (
                  <HeaderSurfaceBackButton
                    onBack={() => onOpen("customer")}
                    ariaLabel="Voltar para Área de Membros"
                    compactVisual
                  />
                ) : (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#f3eadc] text-[#77652e] dark:bg-white/10">
                    <currentJourney.icon className="h-4 w-4 stroke-[1.9]" />
                  </span>
                )}
              </div>
              <p
                className={`truncate text-center leading-tight ${
                  surface === "promotions"
                    ? "text-[length:var(--catalog-text-lg)] font-bold"
                    : "text-[length:var(--catalog-text-sm)] font-semibold"
                }`}
              >
                {currentJourney.label}
              </p>
              <div className="flex h-11 w-11 items-center justify-center">
                <HeaderSurfaceCloseButton onClose={() => onClose()} />
              </div>
            </div>
            <CustomerParticipationArea focus={surface} compact />
          </div>
        )}

        {surface === "status" && (
          <CatalogHeaderFunctioningPanel
            onClose={onClose}
            isStoreOpen={isStoreOpen}
            isSchedulePreview={isSchedulePreview}
          />
        )}
      </motion.div>
    </AnimatePresence>
  );
}

function CatalogHeaderFunctioningPanel({
  onClose,
  isStoreOpen,
  isSchedulePreview,
}: {
  onClose: (force?: boolean) => void;
  isStoreOpen: boolean;
  isSchedulePreview: boolean;
}) {
  const rowDividerClass = "border-t border-[#2d2a21]/10 dark:border-border/50";

  return (
    <div className="grid px-2.5 py-2">
      <section className="pb-2.5" aria-label="Funcionamento">
        <PopoverTitle title="Funcionamento" onClose={() => onClose()} />
        {isStoreOpen ? (
          <PrimaryInfo className="mt-2">Aberto até as 22h</PrimaryInfo>
        ) : (
          <div className="mt-1.5 grid gap-1">
            <PrimaryInfo>Fechado agora</PrimaryInfo>
            <PrimaryInfo size="compact">
              Próximo atendimento: amanhã, 05h
            </PrimaryInfo>
            <SecondaryInfo className="max-w-[26ch]">
              Você pode fazer seu pedido agora para retirar ou receber nesse
              horário ou depois.
            </SecondaryInfo>
          </div>
        )}
      </section>

      <section className={`${rowDividerClass} py-2`} aria-label="Horários">
        <SectionLabel>Horários</SectionLabel>
        <dl className="mt-2 grid gap-2">
          <div className="grid grid-cols-[1fr_max-content] gap-3">
            <SecondaryInfo as="dt">Segunda a quinta</SecondaryInfo>
            <SecondaryInfo as="dd" className="font-semibold">
              05h às 22h
            </SecondaryInfo>
          </div>
          <div className="grid grid-cols-[1fr_max-content] gap-3">
            <SecondaryInfo as="dt">Sexta a domingo</SecondaryInfo>
            <SecondaryInfo as="dd" className="font-semibold">
              05h às 23h
            </SecondaryInfo>
          </div>
          <div className="grid grid-cols-[max-content_minmax(0,1fr)] gap-3">
            <SecondaryInfo as="dt">Feriados</SecondaryInfo>
            <SecondaryInfo
              as="dd"
              className="text-right text-[length:var(--catalog-text-body)] font-semibold leading-snug"
            >
              Confira a programação do dia
            </SecondaryInfo>
          </div>
        </dl>
        {!isStoreOpen && (
          <div className="mt-2 grid gap-2">
            <SecondaryInfo>
              A data de retirada ou entrega será escolhida no pedido.
            </SecondaryInfo>
            {isSchedulePreview && (
              <button
                type="button"
                onClick={() =>
                  toast.info(
                    "Agendamento visual em prévia. A jornada operacional será definida em decisão futura.",
                  )
                }
                className="min-h-9 rounded-[10px] bg-[#f04a2a] px-3 text-[length:var(--catalog-text-body)] font-extrabold text-white transition-colors hover:bg-[#d93f22] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f04a2a]/30"
              >
                Agendar pedido
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function ThemeModeSelector({
  isDark,
  onChange,
  lightSurface = false,
}: {
  isDark: boolean;
  onChange: (theme: "light" | "dark") => void;
  lightSurface?: boolean;
}) {
  const options: Array<{ value: "light" | "dark"; label: string }> = [
    { value: "light", label: "Claro" },
    { value: "dark", label: "Noite" },
  ];

  return (
    <div
      className="inline-flex items-center gap-1"
      role="group"
      aria-label="Escolher modo visual"
    >
      {options.map((option) => {
        const active = option.value === (isDark ? "dark" : "light");

        return (
          <OptionPill
            key={option.value}
            onClick={() => onChange(option.value)}
            active={active}
            lightSurface={lightSurface}
            aria-pressed={active}
          >
            {option.label}
          </OptionPill>
        );
      })}
    </div>
  );
}

function TextScaleSelector({
  value,
  onChange,
  surface = false,
  lightSurface = false,
}: {
  value: CatalogTextScale;
  onChange: (scale: CatalogTextScale) => void;
  surface?: boolean;
  lightSurface?: boolean;
}) {
  const surfaceLabels: Record<CatalogTextScale, string> = {
    compact: "aa",
    normal: "Aa",
    large: "AA",
  };
  const surfaceAriaLabels: Record<CatalogTextScale, string> = {
    compact: "Texto menor",
    normal: "Texto padrão",
    large: "Texto maior",
  };

  return (
    <div
      className={`${
        surface
          ? "inline-flex items-center gap-1"
          : "flex items-center justify-center gap-0.5"
      }`}
      role="group"
      aria-label="Escolher tamanho do texto"
    >
      {catalogTextScaleOptions.map((option) => {
        const active = option.value === value;

        return (
          <OptionPill
            key={option.value}
            onClick={() => onChange(option.value)}
            active={active}
            lightSurface={lightSurface}
            compact={!surface}
            aria-label={
              surface ? surfaceAriaLabels[option.value] : `Texto ${option.name}`
            }
            aria-pressed={active}
          >
            <span>{surface ? surfaceLabels[option.value] : option.label}</span>
          </OptionPill>
        );
      })}
    </div>
  );
}

function CustomerPanel({
  customerName,
  editing,
  draftName,
  draftPhone,
  discardConfirmOpen,
  installationLabel,
  installationInstalled,
  onOpenInstallation,
  onClose,
  onOpen,
  onDraftNameChange,
  onDraftPhoneChange,
  onVisitorContactSave,
  onEdit,
  onSkip,
  onDiscardDraft,
  onContinueDraft,
}: {
  customerName: string;
  editing: boolean;
  draftName: string;
  draftPhone: string;
  discardConfirmOpen: boolean;
  installationLabel: string;
  installationInstalled: boolean;
  onOpenInstallation: () => void;
  onClose: (force?: boolean) => void;
  onOpen: (surface: Exclude<HeaderSurface, null>) => void;
  onDraftNameChange: (name: string) => void;
  onDraftPhoneChange: (phone: string) => void;
  onVisitorContactSave: (contact: VisitorContact) => void;
  onEdit: () => void;
  onSkip: () => void;
  onDiscardDraft: () => void;
  onContinueDraft: () => void;
}) {
  if (!customerName || editing) {
    const cleanDraftName = draftName.trim();
    const cleanDraftPhone = draftPhone.trim();
    const canSaveVisitorContact =
      cleanDraftName.length > 0 && cleanDraftPhone.length > 0;

    return (
      <div
        data-customer-form
        className="flex min-h-0 flex-1 flex-col p-2.5 pb-3"
      >
        <div
          data-customer-form-scroll
          className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto"
        >
          <PopoverTitle
            title={editing ? "Editar dados" : "Olá!"}
            onClose={() => onClose()}
          />
          <p className="mt-1 text-[length:var(--catalog-text-body)] font-semibold leading-snug text-[#6f6a5d] dark:text-muted-foreground">
            Informe seu nome e celular.
          </p>
          <div className="mt-2.5 grid gap-2">
            <label className="grid gap-1.5" htmlFor="catalog-customer-name">
              <span className="sr-only">Nome</span>
              <input
                id="catalog-customer-name"
                value={draftName}
                onChange={(event) => onDraftNameChange(event.target.value)}
                className="h-9 w-full rounded-[11px] border border-[#e1ded5] bg-white px-3 text-[length:var(--catalog-choice-label)] font-semibold text-[#28251f] outline-none transition-shadow focus:ring-2 focus:ring-primary/20 dark:border-border/50 dark:bg-white/8 dark:text-foreground"
                placeholder="Seu nome"
                autoComplete="given-name"
              />
            </label>
            <label className="grid gap-1.5" htmlFor="catalog-customer-phone">
              <span className="sr-only">Celular</span>
              <input
                id="catalog-customer-phone"
                value={draftPhone}
                onChange={(event) => onDraftPhoneChange(event.target.value)}
                className="h-9 w-full rounded-[11px] border border-[#e1ded5] bg-white px-3 text-[length:var(--catalog-choice-label)] font-semibold text-[#28251f] outline-none transition-shadow focus:ring-2 focus:ring-primary/20 dark:border-border/50 dark:bg-white/8 dark:text-foreground"
                placeholder="(69) 99999-9999"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
              />
            </label>
          </div>
          <p className="mt-1.5 text-[length:var(--catalog-text-body)] font-medium leading-snug text-[#7b776d] dark:text-muted-foreground">
            Fique por dentro das promoções.
          </p>
        </div>
        <div
          data-customer-form-actions
          className="mt-2.5 flex shrink-0 items-center gap-2"
        >
          <button
            type="button"
            onClick={() => {
              if (!canSaveVisitorContact) return;
              onVisitorContactSave({
                name: cleanDraftName,
                phone: cleanDraftPhone,
              });
            }}
            disabled={!canSaveVisitorContact}
            className="h-9 flex-1 rounded-[10px] bg-[#f04a2a] px-4 text-[length:var(--catalog-text-body)] font-bold text-white transition-colors hover:bg-[#d93f22] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f04a2a]/30 disabled:cursor-not-allowed disabled:bg-[#d9b6aa] disabled:text-white/80"
          >
            Salvar
          </button>
          <button
            type="button"
            onClick={onSkip}
            className="h-9 rounded-[10px] bg-[#f2eadb] px-3 text-[length:var(--catalog-text-body)] font-bold text-[#6b5f33] transition-colors hover:bg-[#eadfc9] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 dark:bg-white/10 dark:text-foreground/80 dark:hover:bg-white/15"
          >
            {editing ? "Cancelar" : "Agora não"}
          </button>
        </div>
        {discardConfirmOpen && (
          <div className="mt-3 shrink-0 rounded-[14px] border border-[#eadfc9] bg-[#fff7ed] p-2.5 dark:border-white/10 dark:bg-white/8">
            <p className="text-[length:var(--catalog-text-body)] font-bold text-[#3a3326] dark:text-foreground">
              Descartar dados?
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onContinueDraft}
                className="h-8 rounded-full bg-[#eadfc9] px-2 text-[length:var(--catalog-text-body)] font-bold text-[#6b5f33] dark:bg-white/10 dark:text-foreground/80"
              >
                Continuar
              </button>
              <button
                type="button"
                onClick={onDiscardDraft}
                className="h-8 rounded-full bg-[#f04a2a] px-2 text-[length:var(--catalog-text-body)] font-bold text-white"
              >
                Descartar
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="px-2.5 py-2">
      <PopoverTitle
        title={`Olá, ${customerName.trim().split(/\s+/)[0]}!`}
        onClose={onClose}
        onEdit={onEdit}
      />
      <CustomerParticipationArea
        installationLabel={installationLabel}
        installationInstalled={installationInstalled}
        onOpenInstallation={onOpenInstallation}
        onOpen={onOpen}
      />
    </div>
  );
}

function PopoverTitle({
  title,
  subtitle,
  onClose,
  onEdit,
  lightSurface = false,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  onEdit?: () => void;
  lightSurface?: boolean;
}) {
  return (
    <div
      className={`flex justify-between ${onEdit ? "items-center gap-2" : "items-start gap-3"}`}
    >
      <div className={`min-w-0 ${onEdit ? "flex-1" : ""}`}>
        <h2
          className={`${catalogPanelTitleClassName} ${
            lightSurface
              ? "text-[#202017]"
              : "text-[#202017] dark:text-foreground"
          } ${onEdit ? "truncate" : ""}`}
          title={onEdit ? title : undefined}
        >
          {title}
        </h2>
        {subtitle && (
          <p className="mt-0.5 text-[length:var(--catalog-text-body)] leading-snug text-[#7b776d] dark:text-muted-foreground">
            {subtitle}
          </p>
        )}
      </div>
      {onEdit ? (
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onEdit}
            aria-label="Editar dados"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center text-[length:var(--catalog-text-sm)] font-bold text-[#f04a2a] transition-colors hover:text-[#d83d20] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
          >
            Editar
          </button>
          <span
            aria-hidden="true"
            className={`h-5 w-px shrink-0 ${catalogPanelActionDividerClassName}`}
          />
          <HeaderSurfaceCloseButton onClose={onClose} />
        </div>
      ) : (
        <HeaderSurfaceCloseButton onClose={onClose} />
      )}
    </div>
  );
}

function SectionLabel({
  children,
  className = "",
  lightSurface = false,
  emphasis = "default",
}: {
  children: ReactNode;
  className?: string;
  lightSurface?: boolean;
  emphasis?: "default" | "subtle";
}) {
  const weightClass =
    emphasis === "subtle"
      ? "font-semibold tracking-[0.04em]"
      : "font-bold tracking-[0.06em]";

  return (
    <p
      className={`text-[length:var(--catalog-text-sm)] ${weightClass} uppercase leading-tight ${
        lightSurface
          ? "text-[#5f5a4e]"
          : "text-[#77705f] dark:text-muted-foreground"
      } ${className}`}
    >
      {children}
    </p>
  );
}

function FieldLabel({
  children,
  lightSurface = false,
}: {
  children: ReactNode;
  lightSurface?: boolean;
}) {
  return (
    <p
      className={`text-[length:var(--catalog-choice-label)] font-semibold leading-tight ${
        lightSurface
          ? "text-[#5f5a4e]"
          : "text-[#5f5a4e] dark:text-muted-foreground"
      }`}
    >
      {children}
    </p>
  );
}

function PrimaryInfo({
  children,
  className = "",
  lightSurface = false,
  size = "default",
}: {
  children: ReactNode;
  className?: string;
  lightSurface?: boolean;
  size?: "default" | "compact";
}) {
  return (
    <p
      className={`${size === "compact" ? "text-[length:var(--catalog-choice-label)]" : "text-[length:var(--catalog-panel-primary)]"} font-semibold leading-tight ${
        lightSurface ? "text-[#28261f]" : "text-[#2f2d26] dark:text-foreground"
      } ${className}`}
    >
      {children}
    </p>
  );
}

function SecondaryInfo({
  children,
  as = "p",
  className = "",
  lightSurface = false,
}: {
  children: ReactNode;
  as?: "p" | "dt" | "dd";
  className?: string;
  lightSurface?: boolean;
}) {
  const Tag = as;

  return (
    <Tag
      className={`text-[length:var(--catalog-text-body)] font-medium leading-snug ${
        lightSurface
          ? "text-[#28261f]"
          : "text-[#6f6a5d] dark:text-muted-foreground"
      } ${className}`}
    >
      {children}
    </Tag>
  );
}

function OptionPill({
  children,
  active,
  onClick,
  lightSurface = false,
  compact = false,
  ...buttonProps
}: {
  children: ReactNode;
  active: boolean;
  onClick: () => void;
  lightSurface?: boolean;
  compact?: boolean;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type" | "onClick">) {
  const inactiveClass = lightSurface
    ? "bg-[#202017]/7 text-[#202017] hover:bg-[#202017]/10"
    : "bg-[#202017]/7 text-[#202017] hover:bg-[#202017]/10 dark:bg-white/10 dark:text-foreground/80 dark:hover:bg-white/15";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center justify-center rounded-full border-0 text-[length:var(--catalog-text-body)] font-bold leading-none transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 ${
        compact ? "h-7 min-w-7 px-1.5" : "min-h-[26px] px-2"
      } ${
        active
          ? compact
            ? "bg-[#f04a2a] text-white shadow-[0_2px_5px_rgba(240,74,42,0.13)]"
            : "bg-[#515735] text-white"
          : compact
            ? "text-[#4f4a40]/70 hover:bg-black/5 dark:text-foreground/70 dark:hover:bg-white/8"
            : inactiveClass
      }`}
      {...buttonProps}
    >
      {children}
    </button>
  );
}

function CanonicalChevron() {
  return (
    <ChevronRightIcon
      className="h-4 w-4 stroke-[1.8] text-[#7b776d] dark:text-muted-foreground"
      aria-hidden="true"
    />
  );
}

function HeaderSurfaceCloseButton({ onClose }: { onClose: () => void }) {
  return (
    <span className="relative -mr-1 -mt-0.5 h-7 w-7 shrink-0">
      <button
        type="button"
        onClick={onClose}
        className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-[#7b776d] transition-colors hover:bg-black/[0.04] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7b776d]/25"
        aria-label="Fechar painel"
      >
        <XIcon className="h-4 w-4" />
      </button>
    </span>
  );
}

function CustomerParticipationArea({
  focus,
  compact = false,
  installationLabel,
  installationInstalled = false,
  onOpenInstallation,
  onOpen,
}: {
  focus?: HeaderSurface;
  compact?: boolean;
  installationLabel?: string;
  installationInstalled?: boolean;
  onOpenInstallation?: () => void;
  onOpen?: (surface: Exclude<HeaderSurface, null>) => void;
}) {
  const title =
    focus === "promotions"
      ? "Promoções"
      : focus === "actions"
        ? "Ações"
        : focus === "benefits"
          ? "Benefícios"
          : focus === "loyalty"
            ? "Fidelidade"
            : "Área de Membros";
  const enabledMemberFeatures = customerMemberFeatures.filter(
    (feature) =>
      feature.enabled && feature.available && Boolean(feature.surface),
  );
  const showAccountActions = enabledMemberFeatures.some(
    (feature) => feature.key === "account",
  );

  if (compact && focus === "promotions") {
    return <CustomerPromotionsPanel />;
  }

  return (
    <section className={`${compact ? "mt-1" : "mt-2"}`}>
      {!compact && focus && (
        <SectionLabel className="mb-1">{title}</SectionLabel>
      )}
      <ul className="grid gap-0">
        {enabledMemberFeatures.length > 0 && (
          <li className="border-t border-[#e6e0d5] py-1.5 dark:border-white/10">
            <div className="grid gap-1">
              {enabledMemberFeatures.map((feature) => (
                <ActionRow
                  key={feature.key}
                  label={feature.label}
                  description={feature.description}
                  onClick={
                    feature.surface
                      ? () => onOpen?.(feature.surface!)
                      : undefined
                  }
                  navigates={Boolean(feature.surface)}
                />
              ))}
            </div>
          </li>
        )}
        {!compact && installationLabel && onOpenInstallation && (
          <li className="border-t border-[#e6e0d5] px-1.5 py-1.5 dark:border-white/10">
            <ActionRow
              icon={installationInstalled ? SmartphoneIcon : DownloadIcon}
              label={installationLabel}
              onClick={onOpenInstallation}
              navigates
            />
          </li>
        )}
        {showAccountActions && (
          <li className="border-t border-[#e6e0d5] pt-1.5 dark:border-white/10">
            <ActionRow label="Sair" subtle />
          </li>
        )}
      </ul>
    </section>
  );
}

function CustomerPromotionsPanel() {
  const availablePromotions = publishedCatalogPromotions.filter(
    (promotion) => promotion.state === "available",
  );
  const lockedPromotions = publishedCatalogPromotions.filter(
    (promotion) => promotion.state === "locked",
  );

  return (
    <section className="mt-2 border-t border-[#e6e0d5] pt-2 dark:border-white/10">
      <div className="rounded-[12px] bg-[#f3f5ee] px-2.5 py-2.5 dark:bg-white/[0.055]">
        <div className="flex items-center justify-between gap-3">
          <PrimaryInfo className="min-w-0 flex-1" size="compact">
            Suas conquistas
          </PrimaryInfo>
          <span className="shrink-0 text-[length:var(--catalog-text-body)] font-extrabold tabular-nums text-[#536531] dark:text-[#d9dba9]">
            {catalogPromotionExperience.unlocked}/
            {catalogPromotionExperience.total}
          </span>
        </div>
        <div
          className="mt-2 grid gap-1"
          style={{
            gridTemplateColumns: `repeat(${catalogPromotionExperience.total}, minmax(0, 1fr))`,
          }}
          role="progressbar"
          aria-label={`${catalogPromotionExperience.unlocked} de ${catalogPromotionExperience.total} conquistas liberadas`}
          aria-valuemin={0}
          aria-valuemax={catalogPromotionExperience.total}
          aria-valuenow={catalogPromotionExperience.unlocked}
        >
          {Array.from({ length: catalogPromotionExperience.total }).map(
            (_, index) => (
              <span
                key={index}
                className={`h-1.5 rounded-full ${
                  index < catalogPromotionExperience.unlocked
                    ? "bg-[#667b3a]"
                    : "bg-[#d9ddcf] dark:bg-white/10"
                }`}
                aria-hidden="true"
              />
            ),
          )}
        </div>
      </div>

      {availablePromotions.length > 0 && (
        <section className="mt-2" aria-labelledby="available-promotions-title">
          <p
            id="available-promotions-title"
            className="px-1 text-[length:var(--catalog-text-body)] font-semibold leading-tight text-[#746f62] dark:text-muted-foreground"
          >
            Disponíveis agora
          </p>
          <div className="mt-1 divide-y divide-[#e6e0d5] dark:divide-white/10">
            {availablePromotions.map((promotion) => (
              <PromotionRewardRow key={promotion.id} promotion={promotion} />
            ))}
          </div>
        </section>
      )}

      {lockedPromotions.length > 0 && (
        <section className="mt-2" aria-labelledby="locked-promotions-title">
          <p
            id="locked-promotions-title"
            className="px-1 text-[length:var(--catalog-text-body)] font-semibold leading-tight text-[#746f62] dark:text-muted-foreground"
          >
            Para liberar
          </p>
          <div className="mt-1 divide-y divide-[#e6e0d5] dark:divide-white/10">
            {lockedPromotions.map((promotion) => (
              <PromotionRewardRow key={promotion.id} promotion={promotion} />
            ))}
          </div>
        </section>
      )}
    </section>
  );
}

function PromotionRewardRow({ promotion }: { promotion: CatalogPromotion }) {
  const available = promotion.state === "available";

  return (
    <div className="flex min-h-11 items-center px-1 py-2">
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="min-w-0 text-[length:var(--catalog-choice-label)] font-semibold leading-tight text-[#2f2d26] dark:text-foreground/90">
            {promotion.title}
          </p>
          {!available && (
            <span className="shrink-0 text-[length:var(--catalog-text-sm)] font-bold leading-none text-[#817b70] dark:text-muted-foreground">
              Em breve
            </span>
          )}
        </div>
        {promotion.description && (
          <p className="mt-0.5 text-[length:var(--catalog-reading-text)] font-medium leading-snug text-[#6f6a5d] dark:text-muted-foreground">
            {promotion.description}
          </p>
        )}
      </div>
    </div>
  );
}

function ActionRow({
  icon: Icon,
  label,
  description,
  onClick,
  navigates = false,
  subtle = false,
}: {
  icon?: LucideIcon;
  label: string;
  description?: string;
  onClick?: () => void;
  navigates?: boolean;
  subtle?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-action-row
      className={`relative flex ${description ? "min-h-[46px] py-1.5" : "min-h-[38px] py-1"} w-full items-center justify-between rounded-[9px] px-1.5 text-left transition-colors hover:bg-black/[0.035] active:bg-black/[0.055] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 dark:hover:bg-white/8 dark:active:bg-white/10 ${
        subtle
          ? "text-[#5f5a4e] dark:text-muted-foreground"
          : "text-[#2f2d26] dark:text-foreground/86"
      }`}
    >
      <span
        aria-hidden="true"
        data-action-row-hit-target
        className="absolute left-0 top-1/2 z-0 h-11 w-full -translate-y-1/2 rounded-[9px]"
      />
      <span className="relative z-10 flex min-w-0 items-center gap-2.5">
        {Icon && (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f3eadc] text-[#6b703d] dark:bg-white/10 dark:text-[#d9dba9]">
            <Icon className="h-4 w-4 stroke-[1.9]" aria-hidden="true" />
          </span>
        )}
        <span className="min-w-0">
          <span className="block break-words text-[length:var(--catalog-choice-label)] font-semibold leading-tight">
            {label}
          </span>
          {description && (
            <span className="mt-0.5 block truncate text-[length:var(--catalog-text-body)] font-medium leading-snug text-[#6f6a5d] dark:text-muted-foreground">
              {description}
            </span>
          )}
        </span>
      </span>
      {navigates && (
        <span className="relative z-10">
          <CanonicalChevron />
        </span>
      )}
    </button>
  );
}

function FeaturedProducts({
  onSelect,
  onAdd,
}: {
  onSelect: (p: Product) => void;
  onAdd: (p: Product) => void;
  daypart: CatalogDaypart;
  merchandising: CatalogMerchandising;
}) {
  const remoteProducts = useQuery(api.catalog.list.listProducts, {}) as
    ProductDoc[] | undefined;
  const selection = useContext(CatalogHighlightsContext);
  const products = useMemo(
    () => withApprovedCatalogImages(remoteProducts),
    [remoteProducts],
  );

  if (!products) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  const visible = (selection ?? []).flatMap((item) =>
    products.filter((product) => product._id === item.productId),
  );

  if (visible.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-14 text-center text-[#74808a] dark:text-muted-foreground">
        <p className="text-[length:var(--catalog-text-sm)] font-semibold">
          Nenhum produto disponível agora
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {visible.map((product) => (
        <ProductCard
          key={product._id}
          product={product}
          context="highlights"
          onSelect={onSelect}
          onAdd={onAdd}
        />
      ))}
    </div>
  );
}

function PizzaCatalogSection({
  categoryId,
  onStartPizza,
}: {
  categoryId: Id<"categories">;
  onStartPizza: (state: PizzaBuilderState) => void;
}) {
  const remoteProducts = useQuery(api.catalog.products.listByCategory, {
    categoryId,
  }) as ProductDoc[] | undefined;
  const products = useMemo(
    () => withApprovedCatalogImages(remoteProducts),
    [remoteProducts],
  );
  const allFlavors = useMemo(
    () =>
      products
        ? withPizzaKind(buildPizzaFlavorChoices(orderFeaturedFirst(products)))
        : [],
    [products],
  );
  const savoryFlavors = allFlavors.filter(
    (flavor) => flavor.pizzaKind === "savory",
  );
  const sweetFlavors = allFlavors.filter(
    (flavor) => flavor.pizzaKind === "sweet",
  );
  const fallbackConfiguration =
    products?.find((product) => product.fallbackConfiguration)
      ?.fallbackConfiguration ?? null;

  if (!products) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (allFlavors.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <p className="font-semibold">Nenhuma pizza disponivel agora</p>
      </div>
    );
  }

  return (
    <AnimatePresence mode="wait">
      <motion.section
        key="pizza-catalog"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.2 }}
        className="space-y-4"
        aria-label="Relação de pizzas"
      >
        <PizzaTwoFlavorsEntryCard
          flavors={allFlavors}
          onStart={() =>
            onStartPizza({
              mode: "double",
              initialFlavor: null,
              flavors: allFlavors,
              fallbackConfiguration,
            })
          }
        />

        <PizzaFlavorSection
          title="Salgadas"
          flavors={savoryFlavors}
          onStartPizza={onStartPizza}
          allFlavors={savoryFlavors}
          fallbackConfiguration={fallbackConfiguration}
        />
        <PizzaFlavorSection
          title="Doces"
          flavors={sweetFlavors}
          onStartPizza={onStartPizza}
          allFlavors={sweetFlavors}
          fallbackConfiguration={fallbackConfiguration}
        />
      </motion.section>
    </AnimatePresence>
  );
}

function PizzaTwoFlavorsEntryCard({
  flavors,
  onStart,
}: {
  flavors: PizzaFlavorWithKind[];
  onStart: () => void;
}) {
  const sizes: Array<{
    value: PizzaSize;
    slices: string;
    devFallbackPrice: number;
  }> = [
    { value: "M", slices: "6 FATIAS", devFallbackPrice: 55 },
    { value: "G", slices: "8 FATIAS", devFallbackPrice: 65 },
  ];
  const priceRows = sizes.map((size) => {
    const price =
      getTwoFlavorStartPrice(flavors, size.value) ??
      (import.meta.env.DEV ? size.devFallbackPrice : undefined);
    return { ...size, price };
  });
  const startPrice = priceRows.reduce<number | undefined>(
    (lowest, size) =>
      size.price === undefined
        ? lowest
        : lowest === undefined
          ? size.price
          : Math.min(lowest, size.price),
    undefined,
  );
  const canStart = flavors.length > 0;

  return (
    <motion.article
      whileTap={{ scale: 0.99 }}
      className="relative overflow-hidden rounded-[11px] border border-[#e2e2de] bg-white px-2.5 py-2.5 text-left shadow-[0_1px_2px_rgba(30,30,20,0.025)] transition-colors dark:border-[#f7c6a8]/[0.09] dark:bg-[#f7c6a8]/[0.035] dark:shadow-none"
    >
      <button
        type="button"
        onClick={() => {
          if (canStart) onStart();
        }}
        disabled={!canStart}
        className="block w-full text-left disabled:cursor-not-allowed"
        aria-label="Montar pizza com 2 sabores"
      >
        <CatalogSingleLineProductName name="Pizza com 2 sabores" />
      </button>

      <div className="mt-1 flex min-h-[74px] items-stretch gap-1.5">
        <button
          type="button"
          onClick={() => {
            if (canStart) onStart();
          }}
          disabled={!canStart}
          className="flex min-h-[74px] shrink-0 items-start text-left disabled:cursor-not-allowed"
          aria-label="Montar pizza com 2 sabores"
        >
          <HalfPizzaVisual />
        </button>

        <div className="grid h-[74px] w-0 min-w-0 flex-1 grid-rows-[minmax(0,1fr)_32px] gap-1">
          <button
            type="button"
            onClick={() => {
              if (canStart) onStart();
            }}
            disabled={!canStart}
            className="block min-h-0 w-full overflow-hidden text-left disabled:cursor-not-allowed"
          >
            <p className="line-clamp-2 text-[length:var(--catalog-product-description)] font-normal leading-[var(--catalog-product-description-leading)] text-[#4f5b68] dark:text-muted-foreground">
              Escolha os sabores e monte do seu jeito.
            </p>
          </button>
          <div className="grid h-8 grid-cols-[minmax(0,1fr)_auto] items-end gap-1.5">
            <div className="col-start-1 flex h-8 min-w-0 flex-col justify-end self-end overflow-visible">
              {startPrice !== undefined ? (
                <>
                  <span className="whitespace-nowrap text-[11px] font-semibold leading-[11px] text-[#51583f] dark:text-[#dec9ba]">
                    A partir de
                  </span>
                  <span className="whitespace-nowrap text-[length:var(--catalog-product-price)] font-bold leading-[1.08] text-[#2f3326] max-[360px]:text-[15px] max-[330px]:text-[14px] dark:text-[#f4dfcf]">
                    {formatCatalogPublicPrice(startPrice)}
                  </span>
                </>
              ) : (
                <span className="whitespace-nowrap text-[length:var(--catalog-product-price)] font-bold leading-[1.08] text-[#2f3326] max-[360px]:text-[15px] max-[330px]:text-[14px] dark:text-[#f4dfcf]">
                  indisponível
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                if (canStart) onStart();
              }}
              disabled={!canStart}
              className="col-start-2 inline-flex h-8 min-w-[64px] shrink-0 self-end items-center justify-center rounded-[9px] bg-[#e85a3a] px-1.5 text-[11px] font-semibold leading-none text-white transition-colors hover:bg-[#d64c2f] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:bg-[#d9a092]"
              aria-label="Montar pizza com 2 sabores"
            >
              Montar
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  );
}

function HalfPizzaVisual() {
  return (
    <div className="h-[74px] w-[84px] shrink-0 overflow-hidden rounded-[10px] bg-[#fde5d6]">
      <img
        src={pizzaDoisSaboresImage}
        alt="Pizza dividida em dois sabores"
        className="h-full w-full object-cover saturate-[1.12] contrast-[1.08]"
        loading="eager"
        onError={(event) => {
          event.currentTarget.style.display = "none";
        }}
      />
    </div>
  );
}

function PizzaFlavorSection({
  title,
  flavors,
  allFlavors,
  fallbackConfiguration,
  onStartPizza,
}: {
  title: string;
  flavors: PizzaFlavorWithKind[];
  allFlavors: PizzaFlavorWithKind[];
  fallbackConfiguration: ProductCustomization | null;
  onStartPizza: (state: PizzaBuilderState) => void;
}) {
  if (flavors.length === 0) {
    return (
      <section className="space-y-2">
        <PizzaSectionHeading>{title}</PizzaSectionHeading>
        <div className="rounded-[13px] border border-dashed border-[#e2e2de] bg-white/55 px-3 py-4 text-center text-[length:var(--catalog-text-sm)] font-semibold text-[#667078] dark:border-border/40 dark:bg-card/45 dark:text-muted-foreground">
          Nenhuma pizza {title.toLowerCase()} disponivel nesta base.
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-2">
      <PizzaSectionHeading>{title}</PizzaSectionHeading>
      {flavors.map((flavor) => (
        <PizzaFlavorCatalogCard
          key={getPizzaKey(flavor)}
          flavor={flavor}
          onStart={() =>
            onStartPizza({
              mode: "single",
              initialFlavor: flavor,
              flavors: allFlavors,
              fallbackConfiguration,
              heroImageUrl: flavor.imageUrl,
            })
          }
        />
      ))}
    </section>
  );
}

function PizzaSectionHeading({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-2 px-1">
      <h2 className="shrink-0 text-[length:var(--catalog-text-body)] font-bold leading-[1.15] text-[#20261d] dark:text-[#f4dfcf]">
        {children}
      </h2>
      <span
        aria-hidden="true"
        className="h-px min-w-0 flex-1 bg-[#deded9] dark:bg-white/12"
      />
    </div>
  );
}

function PizzaFlavorCatalogCard({
  flavor,
  onStart,
}: {
  flavor: PizzaFlavorChoice;
  onStart: () => void;
}) {
  const cleanName = normalizeText(flavor.name);
  const cardName = getCatalogCardName(flavor as ProductDoc);
  const cleanDescription = normalizeText(flavor.description);
  const prices = (["P", "M", "G"] as const)
    .map((size) => [size, getPizzaFlavorPrice(flavor, size)] as const)
    .filter(([, price]) => typeof price === "number");
  const minPrice = prices.reduce<number | undefined>(
    (lowest, [, price]) =>
      price === undefined
        ? lowest
        : lowest === undefined
          ? price
          : Math.min(lowest, price),
    undefined,
  );
  return (
    <motion.article
      whileTap={{ scale: 0.99 }}
      className="relative overflow-hidden rounded-[11px] border border-[#e2e2de] bg-white px-2.5 py-2.5 text-left shadow-[0_1px_2px_rgba(30,30,20,0.025)] transition-colors dark:border-[#f7c6a8]/[0.09] dark:bg-[#f7c6a8]/[0.035] dark:shadow-none"
    >
      <button
        type="button"
        onClick={onStart}
        className="block w-full text-left"
      >
        <CatalogSingleLineProductName name={cardName} />
      </button>

      <div className="mt-1 flex min-h-[74px] items-stretch gap-1.5">
        <button
          type="button"
          onClick={onStart}
          className="flex min-h-[74px] shrink-0 items-start text-left"
          aria-label={`Montar ${cleanName}`}
        >
          <ProductVisualImage product={flavor as ProductDoc} showSpotlightTag />
        </button>

        <div className="grid h-[74px] w-0 min-w-0 flex-1 grid-rows-[minmax(0,1fr)_32px] gap-1">
          <button
            type="button"
            onClick={onStart}
            className="block min-h-0 w-full overflow-hidden text-left"
          >
            {cleanDescription && (
              <p className="line-clamp-2 text-[length:var(--catalog-product-description)] font-normal leading-[var(--catalog-product-description-leading)] text-[#4f5b68] dark:text-muted-foreground">
                {cleanDescription}
              </p>
            )}
          </button>
          <div className="grid h-8 grid-cols-[minmax(0,1fr)_auto] items-end gap-1.5">
            <div className="col-start-1 flex h-8 min-w-0 flex-col justify-end self-end overflow-visible">
              {minPrice !== undefined ? (
                <>
                  <span className="whitespace-nowrap text-[11px] font-semibold leading-[11px] text-[#51583f] dark:text-[#dec9ba]">
                    A partir de
                  </span>
                  <span className="whitespace-nowrap text-[length:var(--catalog-product-price)] font-bold leading-[1.08] text-[#2f3326] max-[360px]:text-[15px] max-[330px]:text-[14px] dark:text-[#f4dfcf]">
                    {formatCatalogPublicPrice(minPrice)}
                  </span>
                </>
              ) : (
                <span className="whitespace-nowrap text-[length:var(--catalog-product-price)] font-bold leading-[1.08] text-[#2f3326] max-[360px]:text-[15px] max-[330px]:text-[14px] dark:text-[#f4dfcf]">
                  Preço por tamanho
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={onStart}
              className="col-start-2 inline-flex h-8 min-w-[64px] shrink-0 self-end items-center justify-center rounded-[9px] bg-[#e85a3a] px-1.5 text-[11px] font-semibold leading-none text-white transition-colors hover:bg-[#d64c2f] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
              aria-label={`Montar ${cleanName} em um sabor`}
            >
              Montar
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  );
}

// --- Search results ---
function SearchResults({
  term,
  categories,
  scopeKey,
  onScopeChange,
  onStartPizza,
  onSelect,
  onAdd,
}: {
  term: string;
  categories: CategoryDoc[] | undefined;
  scopeKey: SearchScopeKey;
  onScopeChange: (scope: SearchScopeKey) => void;
  onStartPizza: (state: PizzaBuilderState) => void;
  onSelect: (p: Product) => void;
  onAdd: (p: Product) => void;
}) {
  const remoteProducts = useQuery(api.catalog.list.listProducts, {}) as
    ProductDoc[] | undefined;
  const selection = useContext(CatalogHighlightsContext);
  const products = useMemo(
    () => withApprovedCatalogImages(remoteProducts),
    [remoteProducts],
  );
  const normalizedTerm = normalizeKey(term.trim());
  const activeScopeSlot =
    scopeKey === "all"
      ? null
      : (catalogCategorySlots.find((slot) => slot.key === scopeKey) ?? null);
  const activeScopeCategoryId = activeScopeSlot
    ? findCategoryIdForSlot(categories, activeScopeSlot)
    : null;
  const pizzaFlavors = useMemo(
    () => (products ? withPizzaKind(buildPizzaFlavorChoices(products)) : []),
    [products],
  );
  const hasPizzaIntent = [
    "pizza",
    "pizzas",
    "sabor",
    "sabores",
    "montar",
    "monte",
    "dois sabores",
  ].some((keyword) => normalizedTerm.includes(normalizeKey(keyword)));
  const results = useMemo(() => {
    if (!products) return undefined;
    return products.filter((product) => {
      if (
        normalizedTerm &&
        !getProductSearchText(product, categories).includes(normalizedTerm)
      ) {
        return false;
      }
      if (scopeKey === "all") return true;
      if (scopeKey === "highlights")
        return (
          selection?.some((item) => item.productId === product._id) ?? false
        );
      return activeScopeCategoryId
        ? product.categoryId === activeScopeCategoryId
        : false;
    });
  }, [
    activeScopeCategoryId,
    categories,
    normalizedTerm,
    products,
    scopeKey,
    selection,
  ]);
  const groupedResults = useMemo(() => {
    const groups = new Map<string, ProductDoc[]>();
    for (const product of results ?? []) {
      const label = getProductCategoryLabel(product, categories);
      const current = groups.get(label) ?? [];
      current.push(product);
      groups.set(label, current);
    }
    return Array.from(groups.entries());
  }, [categories, results]);
  const showTwoFlavorEntry =
    hasPizzaIntent &&
    pizzaFlavors.length > 0 &&
    (scopeKey === "all" || scopeKey === "pizzas");

  if (!results)
    return (
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    );

  if (results.length === 0 && !showTwoFlavorEntry)
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <SearchIcon className="w-12 h-12 mb-3 opacity-30" />
        <p className="font-semibold">Nenhum produto encontrado</p>
        <p className="text-[length:var(--catalog-text-sm)]">
          Tente outro nome ou categoria
        </p>
      </div>
    );

  return (
    <div className="space-y-3">
      <div className="rounded-[13px] border border-[#e2e2de] bg-white px-3 py-2 dark:border-[#f7c6a8]/[0.09] dark:bg-[#f7c6a8]/[0.035]">
        <p className="text-[length:var(--catalog-text-xs)] font-semibold text-[#667078] dark:text-muted-foreground">
          {results.length} resultado{results.length !== 1 ? "s" : ""} para
          &quot;{term}&quot;
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onScopeChange("all")}
            className={`rounded-full border px-2.5 py-1 text-[length:var(--catalog-text-xs)] font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 ${
              scopeKey === "all"
                ? "border-[#f04a2a] bg-[#fff0e9] text-[#f04a2a]"
                : "border-[#ece7dd] bg-[#fbfaf7] text-[#667078] dark:border-border/40 dark:bg-background dark:text-muted-foreground"
            }`}
          >
            Todos
          </button>
          {activeScopeSlot && (
            <span className="rounded-full bg-[#f3f1eb] px-2.5 py-1 text-[length:var(--catalog-text-xs)] font-bold text-[#667078] dark:bg-muted/30 dark:text-muted-foreground">
              Filtrando: {activeScopeSlot.label}
            </span>
          )}
        </div>
      </div>

      {showTwoFlavorEntry && (
        <PizzaTwoFlavorsEntryCard
          flavors={pizzaFlavors}
          onStart={() =>
            onStartPizza({
              mode: "double",
              initialFlavor: null,
              flavors: pizzaFlavors,
              fallbackConfiguration:
                products?.find((product) => product.fallbackConfiguration)
                  ?.fallbackConfiguration ?? null,
            })
          }
        />
      )}

      {groupedResults.map(([label, productsInGroup]) => (
        <section key={label} className="space-y-2">
          <p className="px-1 text-[length:var(--catalog-text-xs)] font-extrabold uppercase tracking-wide text-[#716c60] dark:text-muted-foreground">
            {label}
          </p>
          {productsInGroup.map((product) =>
            isPizzaProduct(product) ? (
              <PizzaFlavorCatalogCard
                key={product._id}
                flavor={withPizzaKind([product])[0]}
                onStart={() =>
                  onStartPizza({
                    mode: "single",
                    initialFlavor: product,
                    flavors: withPizzaKind(buildPizzaFlavorChoices([product])),
                    fallbackConfiguration: product.fallbackConfiguration,
                    heroImageUrl: product.imageUrl,
                  })
                }
              />
            ) : (
              <ProductCard
                key={product._id}
                product={product}
                onSelect={onSelect}
                onAdd={onAdd}
              />
            ),
          )}
        </section>
      ))}
    </div>
  );
}

// --- Category Products ---
function CategoryProducts({
  categoryId,
  categoryKey,
  daypart,
  merchandising,
  onSelect,
  onAdd,
}: {
  categoryId: Id<"categories">;
  categoryKey: CatalogCategoryKey;
  daypart: CatalogDaypart;
  merchandising: CatalogMerchandising;
  onSelect: (p: Product) => void;
  onAdd: (p: Product) => void;
}) {
  const remoteProducts = useQuery(api.catalog.products.listByCategory, {
    categoryId,
  }) as ProductDoc[] | undefined;
  const products = useMemo(
    () => withApprovedCatalogImages(remoteProducts),
    [remoteProducts],
  );

  if (!products)
    return (
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    );

  if (products.length === 0)
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <p className="font-semibold">Nenhum produto nesta categoria</p>
      </div>
    );

  const orderedProducts = orderFeaturedFirst(products);

  // DEC-CATALOGO-202: grupos documentais verificados, sem inferir pelo nome.
  const traditionalKey = "CATALOG-ALVORADA:PRODUCT:LAN-";
  const artisanalKey = "CATALOG-ALVORADA:PRODUCT:ART-";
  const productGroups =
    categoryKey === "lanches"
      ? [
          {
            title: "Lanches tradicionais",
            products: orderTraditionalSandwiches(
              orderedProducts.filter((p) =>
                p.documentKey?.startsWith(traditionalKey),
              ),
              merchandising,
              daypart,
            ),
          },
          {
            title: "Lanches artesanais",
            products: orderedProducts.filter((p) =>
              p.documentKey?.startsWith(artisanalKey),
            ),
          },
          {
            title: null,
            products: orderedProducts.filter(
              (p) =>
                !p.documentKey?.startsWith(traditionalKey) &&
                !p.documentKey?.startsWith(artisanalKey),
            ),
          },
        ].filter((group) => group.products.length > 0)
      : [{ title: null, products: orderedProducts }];

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={categoryId}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.2 }}
        className={categoryKey === "lanches" ? "space-y-4" : "space-y-2"}
      >
        {productGroups.map((group) => (
          <section key={group.title ?? "products"} className="space-y-2">
            {group.title && (
              <PizzaSectionHeading>{group.title}</PizzaSectionHeading>
            )}
            {group.products.map((p) => (
              <ProductCard
                key={p._id}
                product={p}
                onSelect={onSelect}
                onAdd={onAdd}
              />
            ))}
          </section>
        ))}
      </motion.div>
    </AnimatePresence>
  );
}

function CatalogSpotlightTag({
  product,
}: {
  product: Pick<
    ProductDoc,
    "_id" | "documentKey" | "name" | "featured" | "spotlightTag"
  >;
}) {
  const selection = useContext(CatalogHighlightsContext);
  const tagId = getCatalogSpotlightTagId(product, selection);
  if (!tagId) return null;

  const tag = catalogSpotlightTags[tagId];
  return (
    <span
      data-catalog-spotlight-tag={tagId}
      className={`pointer-events-none absolute left-0 top-1 z-10 inline-flex h-[19px] max-w-[78px] items-center overflow-hidden rounded-r-[5px] px-1 text-[10px] font-extrabold leading-none shadow-none ${tag.backgroundClassName} ${tag.foregroundClassName}`}
    >
      <span className="min-w-0 whitespace-nowrap">{tag.label}</span>
    </span>
  );
}

function ProductCard({
  product,
  context = "category",
  onSelect,
  onAdd,
}: {
  product: ProductDoc;
  context?: "category" | "highlights";
  onSelect: (p: Product) => void;
  onAdd: (p: Product) => void;
}) {
  const startsPizzaBuilder = isPizzaProduct(product);
  const baseCardName = getCatalogCardName(product);
  const cardName =
    context === "highlights" &&
    startsPizzaBuilder &&
    !/^pizza\b/i.test(baseCardName)
      ? `Pizza ${baseCardName}`
      : baseCardName;
  const cleanName =
    context === "highlights" ? cardName : normalizeText(product.name);
  const cleanDescription = normalizeText(product.description);
  const displayPrice = getProductDisplayPrice(product);
  const hasDisplayPrice = typeof displayPrice === "number";
  const hasPromotionalPrice = Boolean(
    hasDisplayPrice &&
    typeof product.compareAtPrice === "number" &&
    product.compareAtPrice > displayPrice,
  );
  const canAddVisualItem =
    typeof product.price === "number" &&
    !product.hasOptions &&
    !product.hasSizes;
  const isVariablePrice = Boolean(
    hasDisplayPrice &&
    (product.hasOptions || (product.hasSizes && product.sizes)),
  );
  const priceText = hasDisplayPrice
    ? formatCatalogPublicPrice(displayPrice)
    : "Preço indisponível";
  const priceUnit =
    hasDisplayPrice && !product.hasOptions && !product.hasSizes
      ? getProductPublicPriceUnit(product)
      : "";
  return (
    <motion.article
      whileTap={{ scale: 0.99 }}
      className="relative overflow-hidden rounded-[11px] border border-[#e2e2de] bg-white px-2.5 py-2.5 text-left shadow-[0_1px_2px_rgba(30,30,20,0.025)] transition-colors dark:border-[#f7c6a8]/[0.09] dark:bg-[#f7c6a8]/[0.035] dark:shadow-none"
    >
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="block w-full text-left"
      >
        <CatalogSingleLineProductName name={cardName} />
      </button>

      <div className="mt-1 flex min-h-[74px] items-stretch gap-1.5">
        <button
          type="button"
          onClick={() => onSelect(product)}
          className="flex min-h-[74px] shrink-0 items-start text-left"
          aria-label={`Ver detalhes de ${cleanName}`}
        >
          <ProductVisualImage product={product} showSpotlightTag />
        </button>

        <div className="grid h-[74px] w-0 min-w-0 flex-1 grid-rows-[minmax(0,1fr)_32px] gap-1">
          <button
            type="button"
            onClick={() => onSelect(product)}
            className="block min-h-0 w-full overflow-hidden text-left"
          >
            {cleanDescription && (
              <p className="line-clamp-2 text-[length:var(--catalog-product-description)] font-normal leading-[var(--catalog-product-description-leading)] text-[#4f5b68] dark:text-muted-foreground">
                {cleanDescription}
              </p>
            )}
          </button>
          <div className="grid h-8 grid-cols-[minmax(0,1fr)_auto] items-end gap-1.5">
            <div className="col-start-1 flex h-8 min-w-0 flex-col justify-end overflow-visible">
              {(isVariablePrice || hasPromotionalPrice) && (
                <span className="flex min-w-0 items-baseline gap-1 overflow-hidden whitespace-nowrap text-[11px] font-semibold leading-[11px] text-[#51583f] dark:text-[#dec9ba]">
                  {isVariablePrice && <span>A partir de</span>}
                  {hasPromotionalPrice && (
                    <span className="text-[9px] font-medium text-[#7b8188] line-through decoration-[1px] dark:text-[#b9b1aa]">
                      {formatCatalogPublicPrice(product.compareAtPrice!)}
                    </span>
                  )}
                </span>
              )}
              <p
                className={`flex min-w-0 flex-nowrap items-baseline gap-x-1 overflow-visible whitespace-nowrap text-[length:var(--catalog-product-price)] font-bold leading-[1.08] max-[360px]:text-[15px] max-[330px]:text-[14px] ${
                  hasPromotionalPrice
                    ? "text-[#c83b24] dark:text-[#ff9b84]"
                    : "text-[#2f3326] dark:text-[#f4dfcf]"
                }`}
              >
                <span className="whitespace-nowrap">{priceText}</span>
                {priceUnit && (
                  <span className="whitespace-nowrap text-[11px] font-semibold text-[#8a6f62] dark:text-muted-foreground">
                    {priceUnit}
                  </span>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                if (!canAddVisualItem) {
                  onSelect(product);
                  return;
                }
                onAdd(product);
              }}
              className="col-start-2 inline-flex h-8 min-w-[64px] shrink-0 self-end items-center justify-center rounded-[9px] bg-[#e85a3a] px-1.5 text-[11px] font-semibold leading-none text-white transition-colors hover:bg-[#d64c2f] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
              aria-label={`${startsPizzaBuilder ? "Montar" : "Incluir"} ${cleanName}`}
            >
              {startsPizzaBuilder ? "Montar" : "Incluir"}
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  );
}

function ProductVisualImage({
  product,
  showSpotlightTag = false,
}: {
  product: ProductDoc;
  showSpotlightTag?: boolean;
}) {
  const cleanName = normalizeText(product.name);
  const composition = product.cartImageComposition;

  if (composition) {
    return (
      <div
        className="relative h-[74px] w-[84px] shrink-0 overflow-hidden rounded-[10px] bg-[#fde5d6] dark:bg-muted"
        role="img"
        aria-label={cleanName}
      >
        <img
          src={composition.illustrationImageUrl}
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover"
          loading="lazy"
        />
        {composition.leftImageUrl && (
          <span className="absolute inset-y-0 left-0 w-1/2 overflow-hidden">
            <img
              src={composition.leftImageUrl}
              alt=""
              aria-hidden="true"
              className="absolute inset-y-0 left-0 h-full w-[200%] max-w-none object-cover"
              loading="lazy"
            />
          </span>
        )}
        {composition.rightImageUrl && (
          <span className="absolute inset-y-0 right-0 w-1/2 overflow-hidden">
            <img
              src={composition.rightImageUrl}
              alt=""
              aria-hidden="true"
              className="absolute inset-y-0 right-0 h-full w-[200%] max-w-none object-cover"
              loading="lazy"
            />
          </span>
        )}
        {showSpotlightTag && <CatalogSpotlightTag product={product} />}
      </div>
    );
  }

  if (product.imageUrl) {
    return (
      <div className="relative h-[74px] w-[84px] shrink-0 overflow-hidden rounded-[10px] bg-[#fde5d6] dark:bg-muted">
        <img
          src={product.imageUrl}
          alt={cleanName}
          className="h-full w-full object-cover"
          loading="lazy"
        />
        {showSpotlightTag && <CatalogSpotlightTag product={product} />}
      </div>
    );
  }

  return (
    <div className="relative flex h-[74px] w-[84px] shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-[#fde5d6]">
      <div className="flex h-[46px] w-[46px] items-center justify-center rounded-[3px] bg-[#ffc9ae]">
        <span className="font-serif text-[25px] font-bold leading-none text-[#6a742b]">
          A
        </span>
      </div>
      {showSpotlightTag && <CatalogSpotlightTag product={product} />}
    </div>
  );
}

function ProductCardSkeleton() {
  return (
    <div className="flex items-center gap-3 rounded-[11px] border border-[#e0e0dd] bg-white p-3 dark:border-[#f7c6a8]/[0.09] dark:bg-[#f7c6a8]/[0.035]">
      <Skeleton className="h-[76px] w-[76px] shrink-0 rounded-[11px]" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-4 w-1/3" />
      </div>
    </div>
  );
}
