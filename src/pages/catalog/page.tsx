import { formatControlQuantity } from "@/pages/catalog/_components/catalogQuantityPresentation";
import {
  DineInGuestProvider,
  DineInGuestBanner,
  DineInGuestCheckout,
  useDineInGuest,
} from "./_components/DineInGuest";
import { EditIconButton } from "@/components/ui/EditIconButton";
import {
  useOperatorAppearance,
  interfaceScaleFactors,
} from "@/components/providers/operatorAppearance";
import { AppearanceControls } from "@/pages/dashboard/_components/AppearanceControls";
import { catalogTotalMoneyClassName } from "./_components/CatalogChoicePrimitives";
import {
  OrderItemDetailLabel,
  OrderItemSectionText,
  orderItemDetailLabelClassName,
} from "./_components/OrderItemDetailText";
import { CatalogPanelHeader } from "./_components/CatalogPanelHeader";
import { CatalogCheckoutHelp, type CatalogCheckoutTopic } from "./_components/CatalogCheckoutHelp";
import { DeliveryCartEstimate } from "./_components/DeliveryCartEstimate";
import { HeaderSurfaceCloseButton } from "./_components/HeaderSurfaceCloseButton";
export { HeaderSurfaceCloseButton } from "./_components/HeaderSurfaceCloseButton";
import { CatalogFooterHelp } from "./_components/CatalogFooterHelp";
import { CatalogSearchField } from "./_components/CatalogSearchField";
import {
  catalogCategoryPrimaryRailClassName,
  catalogCategorySecondaryRailClassName,
  useCatalogCategoryRail,
} from "./_components/useCatalogCategoryRail";
import { rankNameOrLiteralMatch } from "@/convex/textSearch";
import { NameSearchResults } from "./_components/NameSearchResults";
import {
  CatalogActionBar,
  catalogPrimaryActionClassName,
} from "./_components/CatalogActionBar";
import { CheckoutSubmissionStatus } from "./_components/CheckoutSubmissionStatus";
import {
  isValidSaleQuantity,
  addSaleQuantities,
  saleTotalCents,
} from "@/convex/catalog/saleQuantity";
import {
  CatalogItemQuantity,
  CatalogItemRemove,
  CatalogItemEdit,
  CatalogBagButton,
  catalogBagDockClassName,
} from "./_components/CatalogItemActions";
import {
  isPizzaProduct,
  pizzaDisplayName,
  buildPizzaFlavorChoices,
  withPizzaKind,
} from "./_components/catalogPizzaProducts";
import { useQuery } from "convex/react";
import { makeFunctionReference } from "convex/server";
import { ConvexError } from "convex/values";
import type { ReceivingMethod } from "@/convex/business/receivingSetupContracts";
import { cn } from "@/lib/utils";
import { api } from "@/convex/_generated/api.js";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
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
import { useCatalogOpeningScroll } from "./_components/useCatalogOpeningScroll";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { catalogSuccessDurationMs } from "./_components/CheckoutSaveFeedback";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  CupSodaIcon,
  DownloadIcon,
  GiftIcon,
  HelpCircleIcon,
  HamburgerIcon,
  MessageCircleIcon,
  PizzaIcon,
  SearchIcon,
  Share2Icon,
  SparklesIcon,
  SoupIcon,
  StarIcon,
  StoreIcon,
  SmartphoneIcon,
  TrophyIcon,
  UtensilsCrossedIcon,
  UserIcon,
  WheatIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import { toast } from "@/components/providers/operationToast";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import alvoradaInstitutionalSignature from "@/assets/branding/alvorada-signature-horizontal-v2-dark.png";
import alvoradaInstitutionalWordmark from "@/assets/branding/alvorada-wordmark-v2-dark.png";
import alvoradaHeroGastronomico from "@/assets/catalog/alvorada-hero-gastronomico-oficial-v1.png";
import { CatalogCampaignBanner } from "./_components/CatalogCampaignBanner";
import pizzaDoisSaboresImage from "@/assets/catalog/pizza-dois-sabores-realista.png";
import ProductSheet from "./_components/ProductSheet.tsx";
import { CatalogContactFields } from "./_components/CatalogContactFields";
import {
  CheckoutCustomerStep,
  type CheckoutCustomerDraft,
} from "./_components/CheckoutCustomerStep";
import { CheckoutPaymentStep } from "./_components/CheckoutPaymentStep";
import { CheckoutOnlinePayment, useOnlineCheckout } from "./_components/CheckoutOnlinePayment";
import {
  CheckoutReviewSummary,
  CheckoutReviewTotals,
} from "./_components/CheckoutReviewSummary";
import {
  canContinueCheckoutCustomer,
  getCheckoutPaymentIssue,
  getCheckoutTotals,
  type CheckoutPaymentDraft,
  checkoutPaymentInput,
} from "./_components/checkoutPayment";
import { useCheckoutFieldScroll } from "./_components/useCheckoutFieldScroll";
import { useDeliveryQuote } from "./_components/useDeliveryQuote";
import { useBagQuote } from "./_components/useBagQuote";
import {
  useCheckoutSubmission,
  type CheckoutSubmissionController,
} from "./_components/useCheckoutSubmission";
import { submissionIssue } from "./_components/checkoutSubmission";
import type { CatalogRequestReceipt } from "@/convex/catalog/requestContracts";
import {
  applyBagSnapshot,
  checkoutComboTotal,
  toCheckoutBag,
  withCheckoutIdentity,
  replaceCheckoutItem,
  mergeCheckoutItems,
  receiptBagProduct,
} from "./_components/checkoutBag";
import {
  bagReviewMessage,
  bagUnavailableMessage,
} from "@/convex/catalog/bagContracts";
import {
  useCustomerContext,
  type CustomerContextController,
} from "./_components/useCustomerContext";
import { customerContextIssue } from "./_components/customerContextClient";
import {
  customerContextCredentialStorageKey,
  readCustomerContextCredential,
} from "./_components/customerContextCredential";
import { CustomerOrdersSheet } from "./_components/CustomerOrdersSheet";
import { CustomerChatEntry } from "../chat/CustomerChatEntry";
import { NativeChatAlerts } from "../chat/NativeChatAlerts";
import { useNativeChat } from "../chat/NativeChatProvider";
import type { CatalogCustomerSnapshot } from "@/convex/catalog/customerContextContracts";
import {
  emptyCheckoutAddressBook,
  readCheckoutAddressBook,
  saveCheckoutAddressBook,
  type CheckoutAddressBook,
} from "./_components/checkoutAddressBook";
import { getRuralCustomerCondition } from "@/convex/catalog/deliveryFeeUtils";
import {
  catalogDockDividerClassName,
  catalogDockDividerFillClassName,
  catalogHeaderDividerClassName,
  catalogPanelActionDividerClassName,
  catalogPanelTitleClassName,
  catalogReadingTextClassName,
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
import { CatalogStaffNavigation } from "./_components/CatalogStaffNavigation";
import type {
  PizzaCartSelection,
  Product,
  ProductCustomization,
  ProductOption,
} from "./_components/ProductSheet.tsx";
import {
  getConfirmedOptionPrice,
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
  hasCustomizations?: boolean;
  catalogPizzaKind?: "salgada" | "doce";
  saleUnit?: "unidade" | "kg";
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
      published: false,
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
  enabled: false,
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
type CatalogContextualHelpState = {
  surface: CatalogHelpDockSurface | null;
  suppressed: boolean;
  hasDock: boolean;
  onOpen: (trigger: HTMLButtonElement) => void;
};
const CatalogContextualHelpContext =
  createContext<CatalogContextualHelpState | null>(null);

function CatalogHelpScope({
  children,
  highlights,
  state,
}: {
  children: ReactNode;
  highlights: HighlightSelection[] | null;
  state: CatalogContextualHelpState;
}) {
  return (
    <CatalogHighlightsContext.Provider value={highlights}>
      <CatalogContextualHelpContext.Provider value={state}>
        {children}
      </CatalogContextualHelpContext.Provider>
    </CatalogHighlightsContext.Provider>
  );
}

function CatalogContextualHelp({
  surface,
  placement = "dock",
}: {
  surface: CatalogHelpDockSurface;
  placement?: "dock" | "contextual";
}) {
  const context = useContext(CatalogContextualHelpContext);
  if (!context || context.surface !== surface || context.suppressed)
    return null;
  if (placement === "contextual" && context.hasDock) return null;
  const trigger = (
    <CatalogHelpTrigger
      placement={
        placement === "dock" && surface !== "bag" ? "dockIcon" : placement
      }
      onOpen={context.onOpen}
    />
  );
  return placement === "dock" ? (
    <div
      className={`flex shrink-0 self-stretch ${catalogDockDividerClassName}`}
    >
      {trigger}
    </div>
  ) : (
    trigger
  );
}

const useCatalogHelpDockLayout = (surface: CatalogHelpDockSurface | null) => {
  const [layout, setLayout] = useState({
    hasDock: false,
    blocked: false,
    host: null as HTMLElement | null,
  });

  useEffect(() => {
    if (!surface || typeof window === "undefined") {
      setLayout({ hasDock: false, blocked: false, host: null });
      return undefined;
    }

    let animationFrame = 0;
    const resizeObserver = new ResizeObserver(scheduleUpdate);
    let observedElements: Element[] = [];

    const updateLayout = () => {
      const host = document.querySelector<HTMLElement>(
        `[data-catalog-help-surface="${surface}"]`,
      );
      const docks = Array.from(
        host?.querySelectorAll<HTMLElement>(
          `[data-catalog-bottom-dock="${surface}"]`,
        ) ?? [],
      );
      const hasDock = docks.length > 0;
      const elements = host ? [host, ...docks] : [];
      if (
        elements.length !== observedElements.length ||
        elements.some((element, index) => element !== observedElements[index])
      ) {
        resizeObserver.disconnect();
        elements.forEach((element) => resizeObserver.observe(element));
        observedElements = elements;
      }
      const blocked = Boolean(
        document.querySelector('[data-catalog-blocks-help="true"]'),
      );

      setLayout((current) => {
        const next = {
          hasDock,
          blocked,
          host,
        };
        return current.hasDock === next.hasDock &&
          current.blocked === next.blocked &&
          current.host === next.host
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
      attributeFilter: [
        "data-catalog-bottom-dock",
        "data-catalog-blocks-help",
        "data-catalog-help-surface",
      ],
    });
    window.addEventListener("resize", scheduleUpdate);
    scheduleUpdate();

    return () => {
      window.cancelAnimationFrame(animationFrame);
      mutationObserver.disconnect();
      resizeObserver.disconnect();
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
    "--catalog-cart-label": "calc(16px * var(--catalog-text-scale))",
    "--catalog-cart-count": "calc(12px * var(--catalog-text-scale))",
    "--catalog-bag-height": "calc(64px * var(--catalog-text-scale))",
    "--catalog-feedback-text": "calc(16px * var(--catalog-text-scale))",
    "--catalog-money-text": "calc(16px * var(--catalog-text-scale))",
    "--catalog-total-money": "calc(22px * var(--catalog-text-scale))",
    "--catalog-action-money": "calc(20px * var(--catalog-text-scale))",
    "--catalog-order-money": "calc(18px * var(--catalog-text-scale))",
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
    "--catalog-product-price": "calc(18px * var(--catalog-text-scale))",
  } as CSSProperties;
};

export function CatalogReadingSurface({
  children,
  scaleFactor,
}: {
  children: ReactNode;
  scaleFactor?: string;
}) {
  const appearance = useOperatorAppearance();
  const effectiveScale =
    scaleFactor ?? (appearance ? interfaceScaleFactors[appearance.scale] : "1");
  return (
    <div
      style={
        {
          ...catalogTextScaleStyle("normal"),
          "--catalog-text-scale": effectiveScale,
        } as CSSProperties
      }
    >
      {children}
    </div>
  );
}

const formatCatalogPrice = (value: number) =>
  value.toFixed(2).replace(".", ",");
const formatCatalogPublicPrice = (value: number) =>
  `R$ ${formatCatalogPrice(value)}`;
const formatCatalogItemCount = (quantity: number) =>
  `${formatControlQuantity(quantity)} ${quantity === 1 ? "item" : "itens"}`;
const getProductDisplayPrice = (
  product: Pick<ProductDoc, "price" | "basePrice" | "priceFrom">,
) => product.price ?? product.basePrice ?? product.priceFrom;

const getProductPublicPriceUnit = (
  product: Pick<
    ProductDoc,
    "name" | "description" | "documentKey" | "saleUnit"
  >,
) => {
  if (product.saleUnit === "kg") return "/kg";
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

function useCatalogSuccessFeedback() {
  const { show, clear, node } = useCatalogOperationFeedback();
  const current = useRef<{ message: string; expiresAt: number } | null>(null);
  const showSuccess = useCallback(
    (message: string) => {
      if (
        current.current?.message === message &&
        current.current.expiresAt > Date.now()
      )
        return;
      current.current = {
        message,
        expiresAt: Date.now() + catalogSuccessDurationMs,
      };
      show({ kind: "success", message });
    },
    [show],
  );
  const clearSuccess = useCallback(() => {
    current.current = null;
    clear();
  }, [clear]);
  return { node, showSuccess, clearSuccess };
}

export default function CatalogPage(
  props: { onBackToSystem?: () => void } = {},
) {
  return (
    <DineInGuestProvider>
      <CatalogContent {...props} />
    </DineInGuestProvider>
  );
}
function CatalogContent({
  onBackToSystem,
}: { onBackToSystem?: () => void } = {}) {
  const dineInGuest = useDineInGuest();
  const { theme, resolvedTheme, setTheme } = useTheme();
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
  const {
    node: successFeedbackNode,
    showSuccess,
    clearSuccess,
  } = useCatalogSuccessFeedback();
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
  const [showSavedRequest, setShowSavedRequest] = useState(false);
  const [ordersCredential, setOrdersCredential] = useState<string | null>(null);
  const [ordersRequestId, setOrdersRequestId] = useState<
    CatalogRequestReceipt["requestId"] | null
  >(null);
  const submission = useCheckoutSubmission();
  const clearSubmission = submission.clear;
  const [customerContextEpoch, setCustomerContextEpoch] = useState(0);
  const customerContext = useCustomerContext();
  const nativeChat = useNativeChat();
  const [chatRequested, setChatRequested] = useState(false);
  const clearCustomerContext = useCallback(() => {
    setOrdersCredential(null);
    clearSubmission();
    setShowSavedRequest(false);
    setVisitorContact({ name: "", phone: "" });
    setCustomerName("");
    setCustomerDraftName("");
    setCustomerDraftPhone("");
    setCustomerEditing(false);
    setCustomerDiscardConfirmOpen(false);
    setActiveHeaderSurface(null);
    setVisualBagOpen(false);
    setCustomerContextEpoch((epoch) => epoch + 1);
  }, [clearSubmission]);
  useEffect(() => {
    const handleContextChange = (event: StorageEvent) => {
      if (
        event.key === null ||
        (event.key === customerContextCredentialStorageKey &&
          event.oldValue &&
          event.oldValue !== event.newValue)
      )
        clearCustomerContext();
    };
    window.addEventListener("storage", handleContextChange);
    return () => window.removeEventListener("storage", handleContextChange);
  }, [clearCustomerContext]);
  const exitCustomerContext = async () => {
    if (customerContext.busy) return;
    try {
      await customerContext.exit(clearCustomerContext);
    } catch {
      toast.error("Não foi possível salvar. Tente novamente.");
    }
  };
  const [helpOpen, setHelpOpen] = useState(false);
  const [checkoutHelpTopic, setCheckoutHelpTopic] = useState<CatalogCheckoutTopic>();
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
  useCatalogOpeningScroll(pageScrollRef);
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
  const restoreHelpAfterChatRef = useRef(false);
  const helpChatWasOpenRef = useRef(false);
  useEffect(() => {
    if (!restoreHelpAfterChatRef.current) return;
    if (nativeChat.activeScope?.audience === "customer") {
      helpChatWasOpenRef.current = true;
      return;
    }
    if (!helpChatWasOpenRef.current || chatRequested) return;
    restoreHelpAfterChatRef.current = false;
    helpChatWasOpenRef.current = false;
    const timer = window.setTimeout(() => {
      const trigger = lastHelpTriggerRef.current?.isConnected
        ? lastHelpTriggerRef.current
        : pageScrollRef.current?.querySelector<HTMLButtonElement>(
            "[data-catalog-help-trigger]",
          );
      trigger?.focus();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [nativeChat.activeScope, chatRequested]);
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
    ? "Cardápio instalado"
    : "Instalar cardápio";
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
    (total, item) =>
      total + (item.product.saleUnit === "kg" ? 1 : item.quantity),
    0,
  );
  const visualCartTotal = visualCart.reduce(
    (total, item) =>
      total +
      saleTotalCents(
        Math.round((item.product.price ?? 0) * 100),
        item.quantity,
        item.product.saleUnit,
      ) /
        100,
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
    nativeChat.activeScope?.audience === "customer" ||
    chatRequested ||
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
    (force = false, restoreFocus = true) => {
      if (!force && customerDraftDirty) {
        setCustomerDiscardConfirmOpen(true);
        return;
      }
      setCustomerDiscardConfirmOpen(false);
      setCustomerEditing(false);
      setActiveHeaderSurface(null);
      if (restoreFocus)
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
    setCheckoutHelpTopic(trigger.closest<HTMLElement>("[data-catalog-checkout-topic]")?.dataset.catalogCheckoutTopic as CatalogCheckoutTopic | undefined);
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
      showSuccess("Alvorada adicionada ao aparelho");
    }
  };
  const handleOpenCatalogChat = () => {
    restoreHelpAfterChatRef.current = true;
    helpChatWasOpenRef.current = false;
    setHelpOpen(false);
    setChatRequested(true);
  };
  const handleVisitorContactSave = (contact: VisitorContact) => {
    clearSuccess();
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
    showSuccess("Dados salvos!");
  };
  const handleAddVisualItem = (product: Product, quantity = 1) => {
    if (typeof product.price !== "number") return;
    product = withCheckoutIdentity(product);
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
            ? {
                ...item,
                quantity: addSaleQuantities(
                  item.quantity,
                  quantity,
                  item.product.saleUnit,
                ),
              }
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
    setVisualCart((items) =>
      items.map((item) =>
        String(item.product.cartKey ?? item.product._id) === productKey
          ? isValidSaleQuantity(quantity, item.product.saleUnit)
            ? { ...item, quantity }
            : item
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
      replaceCheckoutItem(items, editingProductKey, product, quantity),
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
      mergeCheckoutItems(
        items.map((item) =>
          String(item.product.cartKey ?? item.product._id) === editingCartKey
            ? { product, quantity }
            : item,
        ),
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
        showSuccess("Mensagem do cardápio copiada");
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

  useLayoutEffect(() => {
    if (typeof window === "undefined") return;
    if (themeUrlAppliedRef.current) return;
    themeUrlAppliedRef.current = true;
    const forcedTheme = new URLSearchParams(window.location.search).get(
      "theme",
    );
    if (forcedTheme === "dark" || forcedTheme === "light") {
      setTheme(forcedTheme);
    } else if (theme === "system") {
      setTheme("light");
    }
  }, [theme, setTheme]);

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
      showSuccess("Alvorada adicionada ao aparelho");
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
  }, [showSuccess]);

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
  const primaryCategoryRail = useCatalogCategoryRail({
    railRef: categoryRailRef,
    activeKey: activeCatalogKey,
    expanded: categoriesExpanded,
    visible: Boolean(categories) && !showFullSearch,
    items: orderedCategorySlots,
  });
  const secondaryCategoryRail = useCatalogCategoryRail({
    railRef: secondaryCategoryRailRef,
    activeKey: activeCatalogKey,
    expanded: categoriesExpanded,
    visible: Boolean(categories) && categoriesExpanded && !showFullSearch,
    items: orderedCategorySlots,
  });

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
    <CatalogHelpScope
      highlights={highlightsSession?.[catalogDaypart] ?? null}
      state={{
        surface: activeHelpDockSurface,
        suppressed: helpTriggerSuppressed,
        hasDock: helpDockLayout.hasDock,
        onOpen: openHelp,
      }}
    >
      <div
        ref={pageScrollRef}
        onScroll={handleCatalogScroll}
        className="scrollbar-hide relative mx-auto flex h-screen max-h-screen w-full max-w-md flex-col overflow-y-auto overflow-x-hidden bg-[#f7f7f4] text-[#171717] dark:bg-background dark:text-foreground"
        data-text-scale={textScale}
        style={catalogTextScaleStyle(textScale)}
      >
        {successFeedbackNode}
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
        <CatalogOpeningVisual onBackToSystem={onBackToSystem} onCampaignProduct={handleSelectProduct} onCampaignCombo={handleAddVisualItem} />
        <DineInGuestBanner />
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
                  aria-label="Voltar ao início do cardápio"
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
                  aria-label="Instalar cardápio neste aparelho"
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
            onCustomerExit={
              customerContext.hasContext ? exitCustomerContext : undefined
            }
            customerContextBusy={customerContext.busy}
            onOpenOrders={
              submission.available || customerContext.hasContext
                ? () => {
                    closeHeaderSurface(true, false);
                    if (submission.pending) {
                      setShowSavedRequest(true);
                      setVisualBagOpen(true);
                      void submission.load();
                      return;
                    }
                    try {
                      const credential = readCustomerContextCredential(
                        window.localStorage,
                      );
                      if (!credential) return;
                      setVisualBagOpen(false);
                      setOrdersRequestId(null);
                      setOrdersCredential(credential);
                    } catch {
                      toast.error("Erro ao conectar. Tente novamente.");
                    }
                  }
                : undefined
            }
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
                  data-category-primary-grid
                  className="grid h-11 min-w-0 grid-cols-[minmax(0,1fr)_40px] items-center gap-x-0.5"
                  aria-label="Categorias principais"
                >
                  {categories ? (
                    <>
                      <div
                        ref={categoryRailRef}
                        data-category-primary-options
                        data-category-scroll-rail="primary"
                        className={catalogCategoryPrimaryRailClassName}
                        {...primaryCategoryRail}
                      >
                        {(categoriesExpanded
                          ? primaryCategorySlots
                          : orderedCategorySlots
                        ).map((slot) => (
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

              <motion.div
                id={CATALOG_CATEGORY_SECONDARY_ID}
                initial={false}
                animate={{
                  opacity: categoriesExpanded && categories ? 1 : 0,
                  height: categoriesExpanded && categories ? 44 : 0,
                  y: categoriesExpanded ? 0 : -4,
                }}
                transition={{ duration: 0.18 }}
                className="overflow-hidden"
                aria-hidden={!categoriesExpanded}
              >
                {categoriesExpanded && categories && (
                  <div className="w-full">
                    <div
                      data-category-secondary-grid
                      className="grid h-11 min-w-0 grid-cols-[minmax(0,1fr)_40px] items-center gap-x-0.5"
                      aria-label="Categorias adicionais e busca"
                    >
                      <div
                        ref={secondaryCategoryRailRef}
                        data-category-secondary-options
                        data-category-scroll-rail="secondary"
                        className={catalogCategorySecondaryRailClassName}
                        {...secondaryCategoryRail}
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
                )}
              </motion.div>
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
                <CatalogSearchField
                  inputRef={searchInputRef}
                  value={searchTerm}
                  onValueChange={handleSearchTermChange}
                  onClear={() => {
                    suppressSearchAutoCollapseUntilRef.current =
                      Date.now() + 700;
                    setSearchExpanded(true);
                    handleSearchTermChange("");
                  }}
                  onActivate={activateSearchPressHighlight}
                  highlighted={isSearchPressHighlighted}
                  onClose={clearSearchAndRestoreCategory}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        <main
          className={`flex-1 px-[7.8px] pt-2 ${
            visualCartQuantity > 0
              ? "pb-[calc(var(--catalog-bag-height)+env(safe-area-inset-bottom)+3rem)]"
              : "pb-28"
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
              className={catalogBagDockClassName}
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
              <CatalogBagButton
                onOpen={() => {
                  setShowSavedRequest(false);
                  setVisualBagOpen(true);
                }}
                label={`Ver sacola: ${formatCatalogItemCount(visualCartQuantity)}, ${formatCatalogPublicPrice(visualCartTotal)} na sacola`}
              >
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
                        className="block break-words text-[length:var(--catalog-cart-label)] font-bold leading-tight"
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
                      className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#f04a2a] px-1 text-[length:var(--catalog-cart-count)] font-extrabold leading-none text-white"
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
                    className="mt-0.5 block break-words text-[length:var(--catalog-action-money)] font-extrabold tabular-nums leading-tight text-white"
                  >
                    {formatCatalogPublicPrice(visualCartTotal)}
                  </motion.span>
                </span>
              </CatalogBagButton>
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
          footerHelpControl={<CatalogContextualHelp surface="product" />}
          product={selectedProduct}
          isEditing={Boolean(editingProductKey)}
          initialSelection={selectedProduct?.cartProductSelection}
          onAdd={handleAddVisualItem}
          onSave={editingProductKey ? handleSaveProductEdit : undefined}
          onClose={handleCloseProductSheet}
        />
        <PizzaBuilder
          footerHelpControl={<CatalogContextualHelp surface="pizza" />}
          floatingHelpControl={
            <CatalogContextualHelp surface="pizza" placement="contextual" />
          }
          open={pizzaBuilder !== null}
          mode={pizzaBuilder?.mode ?? "single"}
          initialFlavor={pizzaBuilder?.initialFlavor ?? null}
          flavors={pizzaBuilder?.flavors ?? []}
          fallbackConfiguration={pizzaBuilder?.fallbackConfiguration}
          heroImageUrl={pizzaBuilder?.heroImageUrl}
          initialSelection={pizzaBuilder?.initialSelection}
          onAdd={handleAddVisualItem}
          onSave={
            pizzaBuilder?.editingCartKey ? handleSavePizzaEdit : undefined
          }
          onClose={handleClosePizzaBuilder}
          onBackToList={handleClosePizzaBuilder}
        />
        {ordersCredential && (
          <CustomerOrdersSheet
            key={ordersCredential}
            credential={ordersCredential}
            initialRequestId={ordersRequestId}
            onClose={() => {
              setOrdersCredential(null);
              setOrdersRequestId(null);
              closeHeaderSurface(true);
            }}
          />
        )}
        {dineInGuest ? (
          <DineInGuestCheckout
            open={visualBagOpen}
            items={visualCart}
            onClose={() => setVisualBagOpen(false)}
            onSent={(sent) =>
              setVisualCart((current) =>
                current.filter(
                  (item) =>
                    !sent.some(
                      (i) =>
                        i.itemKey ===
                          String(item.product.cartKey ?? item.product._id) &&
                        i.quantity === item.quantity,
                    ),
                ),
              )
            }
            onEdit={handleEditVisualItem}
            onRemove={handleRemoveVisualItem}
          />
        ) : (
          <VisualBagSheet
            footerHelpControl={<CatalogContextualHelp surface="bag" />}
            key={customerContextEpoch}
            open={visualBagOpen}
            items={visualCart}
            total={visualCartTotal}
            onClose={() => {
              if (!submission.busy) setVisualBagOpen(false);
            }}
            contact={visitorContact}
            customerContext={customerContext}
            submission={submission}
            showSavedRequest={showSavedRequest}
            onSubmitted={(receipt) => {
              setShowSavedRequest(true);
              setVisualCart((current) => {
                const sent = receipt.bag.items;
                return current.length === sent.length &&
                  current.every((item) =>
                    sent.some(
                      (entry) =>
                        entry.itemKey ===
                          String(item.product.cartKey ?? item.product._id) &&
                        entry.quantity === item.quantity,
                    ),
                  )
                  ? []
                  : current;
              });
            }}
            onTrackRequest={(request) => {
              const credential = customerContext.access?.credential;
              if (!credential) return;
              setVisualBagOpen(false);
              setOrdersRequestId(request.requestId);
              setOrdersCredential(credential);
            }}
            viewportMetrics={catalogViewportMetrics}
            onShowSuccess={showSuccess}
            onClearSuccess={clearSuccess}
            interactionBlocked={helpOpen}
            onChangeQuantity={handleChangeVisualItemQuantity}
            onRemove={handleRemoveVisualItem}
            onEdit={handleEditVisualItem}
          />
        )}
        <CatalogHelpSheet
          open={helpOpen}
          checkoutTopic={checkoutHelpTopic}
          textScale={textScale}
          isDark={isDark}
          onClose={closeHelp}
          onTextScaleChange={(scale) => handleTextScaleChange(scale, false)}
          onThemeChange={handleCatalogThemeChange}
          onOpenChat={handleOpenCatalogChat}
        />
        <CustomerChatEntry
          controller={customerContext}
          openRequested={chatRequested}
          onRequestHandled={() => setChatRequested(false)}
        />
        <NativeChatAlerts
          scope={
            customerContext.access
              ? {
                  audience: "customer",
                  credential: customerContext.access.credential,
                }
              : null
          }
        />
      </div>
    </CatalogHelpScope>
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
    return <CatalogFooterHelp placement={placement} onOpen={onOpen} />;
  }

  return (
    <button
      type="button"
      data-catalog-help-trigger={placement}
      onClick={(event) => onOpen(event.currentTarget)}
      className={`bottom-[calc(env(safe-area-inset-bottom)+1.35rem)] ${
        placement === "contextual"
          ? "absolute right-3 z-[70] h-11 min-w-11"
          : "fixed right-[max(12px,calc((100vw-28rem)/2+12px))] z-40 h-12 min-w-12"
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
  checkoutTopic,
  textScale,
  isDark,
  onClose,
  onTextScaleChange,
  onThemeChange,
  onOpenChat,
}: {
  open: boolean;
  checkoutTopic?: CatalogCheckoutTopic;
  textScale: CatalogTextScale;
  isDark: boolean;
  onClose: () => void;
  onTextScaleChange: (scale: CatalogTextScale) => void;
  onThemeChange: (theme: "light" | "dark") => void;
  onOpenChat: () => void;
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
            className="fixed bottom-[calc(env(safe-area-inset-bottom)+0.65rem)] left-1/2 z-[81] max-h-[85dvh] w-[min(27rem,calc(100vw-15.6px))] -translate-x-1/2 overflow-y-auto overscroll-contain rounded-[16px] border border-[#ded9cf] bg-[#fffdfa] text-[#27251f] shadow-[0_18px_40px_rgba(25,25,20,0.22)] dark:border-white/12 dark:bg-[#171712] dark:text-[#f4eee4]"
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

            {checkoutTopic && <CatalogCheckoutHelp topic={checkoutTopic} />}
            <button
              type="button"
              onClick={onOpenChat}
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
              <ChevronRightIcon
                className="h-4 w-4 justify-self-end stroke-[1.9] text-[#6f6a5d] dark:text-muted-foreground"
                aria-hidden="true"
              />
            </button>

            <section
              className="border-t border-[#e6e0d5] px-1 py-2 dark:border-white/10"
              aria-label="Aparência e zoom"
            >
              <AppearanceControls
                isDark={isDark}
                onThemeChange={onThemeChange}
                interfaceScale={textScale === "compact" ? "small" : textScale}
                onInterfaceScaleChange={(scale) =>
                  onTextScaleChange(scale === "small" ? "compact" : scale)
                }
              />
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
                    Instale o cardápio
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
                  Cardápio instalado neste aparelho.
                </p>
              ) : installPromptAvailable ? (
                <button
                  type="button"
                  onClick={onInstall}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#f04a2a] px-4 text-[length:var(--catalog-choice-label)] font-extrabold text-white transition-colors hover:bg-[#d93f22] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f04a2a]/30"
                >
                  <DownloadIcon className="h-[18px] w-[18px] stroke-[2]" />
                  Instalar cardápio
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

function CatalogOpeningVisual({
  onBackToSystem,
  onCampaignProduct,
  onCampaignCombo,
}: {
  onBackToSystem?: () => void;
  onCampaignProduct: (product: Product) => void;
  onCampaignCombo: (product: Product) => void;
}) {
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
      <CatalogCampaignBanner
        cover={alvoradaHeroGastronomico}
        announcementVisible={showAnnouncement}
        staffNavigation={Boolean(onBackToSystem)}
        onProduct={onCampaignProduct}
        onCombo={onCampaignCombo}
      />
      {onBackToSystem && (
        <CatalogStaffNavigation
          onBack={onBackToSystem}
          announcementVisible={showAnnouncement}
        />
      )}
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
  footerHelpControl,
  open,
  items,
  total,
  onClose,
  contact,
  customerContext,
  submission,
  showSavedRequest,
  onSubmitted,
  onTrackRequest,
  viewportMetrics,
  onShowSuccess,
  onClearSuccess,
  interactionBlocked,
  onChangeQuantity,
  onRemove,
  onEdit,
}: {
  footerHelpControl?: ReactNode;
  open: boolean;
  items: VisualCartItem[];
  total: number;
  onClose: () => void;
  contact: VisitorContact;
  customerContext: CustomerContextController;
  submission: CheckoutSubmissionController;
  showSavedRequest: boolean;
  onSubmitted: (receipt: CatalogRequestReceipt) => void;
  onTrackRequest: (receipt: CatalogRequestReceipt) => void;
  viewportMetrics: { keyboardInset: number; height: number };
  onShowSuccess: (message: string) => void;
  onClearSuccess: () => void;
  interactionBlocked: boolean;
  onChangeQuantity: (productKey: string, quantity: number) => void;
  onRemove: (productKey: string) => void;
  onEdit: (item: VisualCartItem) => void;
}) {
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [notifyByWhatsApp, setNotifyByWhatsApp] = useState(false);
  const [checkoutDraft, setCheckoutDraft] =
    useState<CheckoutCustomerDraft | null>(null);
  const [checkoutStep, setCheckoutStep] = useState<
    "customer" | "payment" | "review"
  >("customer");
  const [checkoutPayment, setCheckoutPayment] = useState<CheckoutPaymentDraft>({
    method: null,
    cashChange: null,
    cashAmount: "",
  });
  const checkoutTitleRef = useRef<HTMLHeadingElement | null>(null);
  const checkoutActionRef = useRef<HTMLButtonElement | null>(null);
  const checkoutBodyRef = useRef<HTMLDivElement | null>(null);
  const resumeReviewAfterEditRef = useRef(false);
  const customerSavePendingRef = useRef(false);
  const online = useOnlineCheckout(customerContext.access?.credential);
  const charge = online.status && !online.status.receipt ? online.status : null;
  const receipt = online.status?.receipt ?? (showSavedRequest ? submission.receipt : null);
  const handledOnlineReceipt = useRef("");
  useEffect(() => {
    const paid = online.status?.receipt;
    if (!open || !paid || handledOnlineReceipt.current === paid.requestId) return;
    handledOnlineReceipt.current = paid.requestId;
    onSubmitted(paid);
  }, [online.status?.receipt, open, onSubmitted]);
  const closeCheckout = () => {
    if (online.status?.receipt) online.clear();
    onClose();
  };
  const submissionLocked =
    submission.busy || online.busy || submission.pending || Boolean(receipt) || Boolean(charge);
  const receiptCustomer: CheckoutCustomerDraft | null = receipt
    ? {
        ...receipt.contact,
        fulfillment: receipt.delivery.fulfillment,
        addresses: receipt.delivery.destination
          ? [receipt.delivery.destination]
          : [],
        selectedAddressId: receipt.delivery.destination?.id ?? null,
        addressEditor: null,
      }
    : null;
  const receiptPayment: CheckoutPaymentDraft | null = receipt
    ? {
        method: receipt.payment.method,
        ...(receipt.payment.portions
          ? {
              portions: receipt.payment.portions.map((p) => ({
                method: p.method,
                amount: (p.amountCents / 100).toFixed(2),
              })),
            }
          : {}),
        cashChange: receipt.payment.cashChange,
        cashAmount:
          receipt.payment.cashTenderCents === null
            ? ""
            : (receipt.payment.cashTenderCents / 100).toFixed(2),
      }
    : null;
  const shownItems = receipt
    ? receipt.bag.items.map((item) => ({
        quantity: item.quantity,
        product: withApprovedCatalogImages([receiptBagProduct(item)])![0],
      }))
    : items;
  const delivery = useDeliveryQuote(
    customerContext.access,
    checkoutDraft?.fulfillment ?? null,
    checkoutDraft?.selectedAddressId ?? null,
    open && checkoutOpen && !receipt && !checkoutDraft?.addressEditor,
  );
  const bagInput = useMemo(() => {
    try {
      return toCheckoutBag(items);
    } catch {
      return null;
    }
  }, [items]);
  const bag = useBagQuote(
    customerContext.access,
    bagInput,
    open && checkoutOpen && !receipt && !checkoutDraft?.addressEditor,
  );
  const estimateKeys = [...new Set(bagInput?.flatMap(item => item.pizza?.flavorKeys ?? [item.productKey]) ?? [])];
  const checkoutAddressEditor =
    checkoutOpen &&
    checkoutStep === "customer" &&
    checkoutDraft?.fulfillment === "delivery"
      ? checkoutDraft.addressEditor
      : null;
  const checkoutTotals = getCheckoutTotals(
    checkoutStep === "customer"
      ? Math.round(total * 100)
      : (bag.current?.subtotalCents ?? 0),
    checkoutStep !== "customer"
      ? delivery.conflict || bag.conflict || !bag.current || bag.unavailable
        ? null
        : (delivery.current?.amountCents ?? null)
      : checkoutDraft?.fulfillment === "pickup"
        ? 0
        : checkoutDraft?.fulfillment === "delivery" &&
            checkoutDraft.addresses.some(
              (a) => a.id === checkoutDraft.selectedAddressId,
            )
          ? getRuralCustomerCondition(
              checkoutDraft.ruralCustomer === true,
              checkoutDraft.addresses,
              checkoutDraft.ruralOverride,
            )
            ? delivery.configured.ruralCents
            : delivery.configured.urbanCents
          : null,
  );
  const canContinueCustomer = canContinueCheckoutCustomer(checkoutDraft);
  const [checkoutClock, setCheckoutClock] = useState(() => Math.floor(Date.now() / 60_000));
  useEffect(() => {
    if (!open || !checkoutOpen) return;
    const update = () => setCheckoutClock(Math.floor(Date.now() / 60_000));
    update();
    const id = window.setInterval(update, 10_000);
    return () => window.clearInterval(id);
  }, [open, checkoutOpen]);
  const receivingPolicy = useQuery(makeFunctionReference<"query",
    { fulfillment: "delivery" | "pickup"; clockBucket: number }, { methods: ReceivingMethod[]; split: boolean; whatsappNotices?: true;
      pixOnline?: boolean; cardOnline?: boolean; onlineOnly?: boolean; open?: boolean }
  >("business/receivingSetup:catalogPublicOptions"),
    checkoutOpen && checkoutDraft?.fulfillment ? { fulfillment: checkoutDraft.fulfillment, clockBucket: checkoutClock } : "skip");
  const showWhatsAppConsent = Boolean(receivingPolicy?.whatsappNotices);
  const publicCheckout = {
    pixOnline: receivingPolicy?.pixOnline === true,
    cardOnline: receivingPolicy?.cardOnline === true,
    onlineOnly: receivingPolicy?.onlineOnly === true,
    open: receivingPolicy?.open !== false,
  };
  const paymentMatchesPolicy = !receivingPolicy || (
    (!checkoutPayment.method || (checkoutPayment.method === "pix"
      ? publicCheckout.pixOnline && !checkoutPayment.portions
      : receivingPolicy.methods.includes(checkoutPayment.method))) &&
    (!checkoutPayment.portions || (receivingPolicy.split &&
      checkoutPayment.portions.every(({ method }) => receivingPolicy.methods.includes(method))))
  );
  const canContinuePayment =
    publicCheckout.open && paymentMatchesPolicy &&
    checkoutTotals.totalCents !== null &&
    !delivery.conflict &&
    !bag.conflict &&
    !bag.unavailable &&
    bag.current?.subtotalCents !== null &&
    Boolean(bag.current) &&
    getCheckoutPaymentIssue(
      checkoutPayment,
      checkoutTotals.totalCents ?? checkoutTotals.subtotalCents,
    ) === null;
  const canSaveCheckoutAddress = Boolean(
    checkoutAddressEditor &&
    checkoutDraft?.name.trim() &&
    checkoutDraft.phone.trim() &&
    (["logradouro", "numero", "bairro"] as const).every((key) =>
      checkoutAddressEditor.values[key].trim(),
    ),
  );
  const checkoutBusy =
    submission.busy || online.busy || customerContext.busy || delivery.busy || bag.busy;
  const showCheckoutAction = Boolean(
    checkoutOpen || receipt || charge || submission.pending || showSavedRequest,
  );
  const checkoutActionDisabled =
    charge ? charge.state !== "expired" : checkoutBusy ||
    (receipt
      ? false
      : submission.pending
        ? false
        : showSavedRequest
          ? false
          : !checkoutOpen
            ? items.length === 0
            : checkoutAddressEditor
              ? !canSaveCheckoutAddress
              : checkoutStep === "customer"
                ? !canContinueCustomer || items.length === 0
                : checkoutStep === "payment"
                  ? !canContinueCustomer ||
                    !canContinuePayment ||
                    items.length === 0
                  : !canContinueCustomer ||
                    !canContinuePayment ||
                    !bag.confirmed ||
                    !delivery.confirmed ||
                    items.length === 0);
  const checkoutActionLabel = charge ? (charge.state === "expired" ? "Escolher pagamento" : "Aguardando confirmação")
    : online.busy ? "Gerando Pix…"
    : submission.sending
    ? "Enviando pedido…"
    : receipt
      ? "Acompanhar pedido"
      : submission.pending || (showSavedRequest && !receipt)
        ? "Tentar novamente"
        : checkoutAddressEditor
          ? "Salvar endereço"
          : checkoutStep === "review"
            ? (checkoutPayment.method === "pix" ? "Gerar Pix" : "Enviar pedido")
            : checkoutStep === "payment"
              ? "Revisar pedido"
              : checkoutOpen && checkoutStep === "customer"
                ? "Ir para pagamento"
                : "Fechar pedido";
  const applyCustomerSnapshot = (
    draft: CheckoutCustomerDraft,
    saved: CatalogCustomerSnapshot,
  ): CheckoutCustomerDraft => ({
    ...draft,
    name: saved.contact.name,
    phone: saved.contact.phone,
    addresses: saved.addresses,
    selectedAddressId: saved.selectedAddressId,
    ruralCustomer: saved.ruralCustomer,
    ruralOverride: saved.ruralOverride,
  });
  const cacheCustomerSnapshot = (saved: CatalogCustomerSnapshot) => {
    try {
      saveCheckoutAddressBook(window.localStorage, {
        addresses: saved.addresses,
        selectedAddressId: saved.selectedAddressId,
        ruralCustomer: saved.ruralCustomer,
        ...(saved.ruralOverride !== undefined
          ? { ruralOverride: saved.ruralOverride }
          : {}),
      });
    } catch {
      /* The persisted credential still allows recovery from the server. */
    }
  };
  const startCheckout = async () => {
    if (customerContext.busy || customerSavePendingRef.current) return;
    if (items.length === 0) return;
    let addressBook = emptyCheckoutAddressBook();
    try {
      addressBook = readCheckoutAddressBook(window.localStorage);
    } catch {
      // The browser may block access to localStorage itself.
    }
    setCheckoutDraft(
      (draft) =>
        draft ?? {
          name: contact.name,
          phone: contact.phone,
          fulfillment: null,
          ...addressBook,
          addressEditor: null,
        },
    );
    setCheckoutStep("customer");
    setCheckoutOpen(true);
    if (checkoutDraft) return;
    customerSavePendingRef.current = true;
    onClearSuccess();
    try {
      const saved = await customerContext.load();
      if (saved) {
        cacheCustomerSnapshot(saved);
        setCheckoutDraft((draft) =>
          draft ? applyCustomerSnapshot(draft, saved) : draft,
        );
      }
    } catch {
      toast.error("Não foi possível salvar. Tente novamente.");
    } finally {
      customerSavePendingRef.current = false;
    }
  };
  const reviewCustomerConflict = async () => {
    if (customerContext.busy || customerSavePendingRef.current) return;
    customerSavePendingRef.current = true;
    try {
      const saved = await customerContext.load();
      if (!saved) throw new Error("customer_context_unavailable");
      cacheCustomerSnapshot(saved);
      setCheckoutDraft((draft) =>
        draft
          ? { ...applyCustomerSnapshot(draft, saved), addressEditor: null }
          : draft,
      );
      setCheckoutStep("customer");
      setCheckoutOpen(true);
    } catch {
      toast.error("Não foi possível salvar. Tente novamente.");
    } finally {
      customerSavePendingRef.current = false;
    }
  };
  const persistCustomerDraft = async (next: CheckoutCustomerDraft) => {
    if (customerContext.busy || customerSavePendingRef.current) return false;
    customerSavePendingRef.current = true;
    onClearSuccess();
    try {
      const saved = await customerContext.save(
        {
          contact: { name: next.name, phone: next.phone },
          addresses: next.addresses,
          selectedAddressId: next.selectedAddressId,
        },
        next.ruralCustomer === true,
      );
      cacheCustomerSnapshot(saved);
      setCheckoutDraft(applyCustomerSnapshot(next, saved));
      onShowSuccess("Dados salvos!");
      return saved;
    } catch (error) {
      if (customerContextIssue(error) === "conflict") {
        toast.error("Cadastro atualizado em outra aba. Revise seus dados.", {
          action: {
            label: "Editar",
            onClick: () => {
              void reviewCustomerConflict();
            },
          },
        });
      } else {
        toast.error("Não foi possível salvar. Tente novamente.");
      }
      return false;
    } finally {
      customerSavePendingRef.current = false;
    }
  };
  const updateCheckoutDraft = (next: CheckoutCustomerDraft) => {
    if (
      customerContext.busy ||
      delivery.busy ||
      bag.busy ||
      customerSavePendingRef.current
    )
      return;
    onClearSuccess();
    const bookOf = (draft: CheckoutCustomerDraft): CheckoutAddressBook => ({
      addresses: draft.addresses,
      selectedAddressId: draft.selectedAddressId,
      ruralCustomer: getRuralCustomerCondition(
        draft.ruralCustomer === true,
        draft.addresses,
        draft.ruralOverride,
      ),
      ...(draft.ruralOverride !== undefined
        ? { ruralOverride: draft.ruralOverride }
        : {}),
    });
    const book = bookOf(next);
    if (
      checkoutDraft &&
      JSON.stringify(book) !== JSON.stringify(bookOf(checkoutDraft))
    ) {
      void persistCustomerDraft(next);
      return;
    }
    setCheckoutDraft(next);
  };
  const returnToBag = () => {
    if (submissionLocked) return;
    setCheckoutOpen(false);
    window.setTimeout(() => checkoutActionRef.current?.focus(), 0);
  };
  const returnCheckoutStep = () => {
    if (submissionLocked || showSavedRequest) return;
    if (checkoutAddressEditor && checkoutDraft) {
      setCheckoutDraft({ ...checkoutDraft, addressEditor: null });
      return;
    }
    if (checkoutStep === "customer") returnToBag();
    else setCheckoutStep(checkoutStep === "review" ? "payment" : "customer");
  };
  const saveAndAdvanceToPayment = async (draft: CheckoutCustomerDraft) => {
    const saved = await persistCustomerDraft(draft);
    if (!saved || !draft.fulfillment) return;
    try {
      await delivery.create(saved, draft.fulfillment, saved.selectedAddressId, false);
      const quotedBag = await bag.create(saved, false);
      if (quotedBag.issues.length) {
        toast.info(`${bagUnavailableMessage} ${quotedBag.issues.map((issue) => issue.productName).join(", ")}`);
        returnToBag();
        return;
      }
      if (quotedBag.priceChanged) {
        setExpandedProductKeys(new Set(items.map((item) => String(item.product.cartKey ?? item.product._id))));
        toast.info(bagReviewMessage);
      }
      setCheckoutStep("payment");
    } catch (error) {
      reportDeliveryIssue(error);
    }
  };
  const advanceCheckout = async () => {
    if (
      customerContext.busy ||
      delivery.busy ||
      bag.busy ||
      submission.busy ||
      online.busy ||
      customerSavePendingRef.current
    )
      return;
    if (receipt) {
      onTrackRequest(receipt);
      if (online.status?.receipt) online.clear();
      return;
    }
    if (charge) {
      if (charge.state === "expired") online.clear();
      return;
    }
    if (showSavedRequest && !submission.pending) {
      await submission.load();
      return;
    }
    if (submission.pending || (checkoutOpen && checkoutStep === "review")) {
      if (!submission.pending && checkoutActionDisabled) return;
      try {
        const saved = customerContext.access?.snapshot;
        const input =
          saved &&
          bag.quote &&
          delivery.quote &&
          checkoutTotals.totalCents !== null &&
          checkoutPayment.method
            ? {
                expectedContextVersion: saved.version,
                bagQuoteId: bag.quote.quoteId,
                deliveryQuoteId: delivery.quote.quoteId,
                expectedTotalCents: checkoutTotals.totalCents,
                payment: checkoutPaymentInput(checkoutPayment),
                ...(showWhatsAppConsent && notifyByWhatsApp ? { notifyByWhatsApp: true } : {}),
              }
            : undefined;
        if (!submission.pending && input && checkoutPayment.method === "pix") {
          await online.begin(input);
          return;
        }
        const sent = await submission.submit(input);
        if (sent) {
          setNotifyByWhatsApp(false);
          setExpandedProductKeys(new Set());
          onSubmitted(sent);
        }
      } catch (error) {
        const code = error instanceof ConvexError ? error.data : null;
        if (code === "catalog_checkout_closed" || code === "catalog_checkout_online_required" ||
            code === "catalog_pix_unavailable" || code === "catalog_pix_online_required" ||
            code === "catalog_payment_in_progress") {
          setCheckoutStep("payment");
          toast.info(code === "catalog_checkout_closed" ? "O catálogo está fechado no momento."
            : code === "catalog_payment_in_progress" ? "Já existe uma cobrança em andamento."
              : code === "catalog_pix_unavailable" ? "Pix indisponível no momento."
                : "Escolha uma opção de pagamento online.");
          return;
        }
        const issue = submissionIssue(error);
        if (issue === "customer" || issue === "unavailable") {
          setCheckoutStep("customer");
          reportDeliveryIssue(error);
        } else if (
          issue === "bag" ||
          issue === "delivery" ||
          issue === "payment"
        ) {
          setCheckoutStep("payment");
          toast.info(
            issue === "delivery"
              ? "Entrega atualizada. Confira o total e continue."
              : issue === "payment"
                ? "Revise o pagamento antes de enviar."
                : bagReviewMessage,
          );
        } else toast.error("Não foi possível enviar. Tente novamente.");
      }
      return;
    }
    if (items.length === 0) return;
    if (!checkoutOpen) return startCheckout();
    if (checkoutStep === "customer" && canContinueCustomer) {
      await saveAndAdvanceToPayment(checkoutDraft!);
    } else if (
      checkoutStep === "payment" &&
      canContinueCustomer &&
      canContinuePayment
    ) {
      const saved = customerContext.access?.snapshot;
      if (!saved || !checkoutDraft?.fulfillment) return;
      try {
        const quotedBag = await bag.create(saved, true);
        if (quotedBag.issues.length || quotedBag.confirmedAt === null) {
          setExpandedProductKeys(
            new Set(
              items.map((item) =>
                String(item.product.cartKey ?? item.product._id),
              ),
            ),
          );
          toast.info(
            quotedBag.issues.length ? bagUnavailableMessage : bagReviewMessage,
          );
          return;
        }
        const quoted = await delivery.create(
          saved,
          checkoutDraft.fulfillment,
          checkoutDraft.selectedAddressId,
          true,
        );
        if (quoted.confirmedAt === null) {
          toast.info("Entrega atualizada. Confira o total e continue.");
          return;
        }
      } catch (error) {
        reportDeliveryIssue(error);
        return;
      }
      setExpandedProductKeys(new Set());
      setCheckoutStep("review");
    }
  };
  const reportDeliveryIssue = (error: unknown) => {
    if (customerContextIssue(error) === "conflict") {
      toast.error("Cadastro atualizado em outra aba. Revise seus dados.", {
        action: {
          label: "Editar",
          onClick: () => {
            void reviewCustomerConflict();
          },
        },
      });
    } else toast.error("Não foi possível salvar. Tente novamente.");
  };
  useEffect(() => {
    if (!open) {
      setCheckoutOpen(false);
      return;
    }
    if (resumeReviewAfterEditRef.current) {
      resumeReviewAfterEditRef.current = false;
      setCheckoutStep("review");
      setCheckoutOpen(true);
    }
    if (!checkoutOpen && !receipt && !showSavedRequest && !submission.pending)
      return;
    const timer = window.setTimeout(() => {
      checkoutBodyRef.current?.scrollTo({ top: 0 });
      checkoutTitleRef.current?.focus();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [
    open,
    checkoutOpen,
    checkoutStep,
    receipt,
    showSavedRequest,
    submission.pending,
  ]);

  const [receiptDetailsVisible, setReceiptDetailsVisible] = useState(false);
  useEffect(() => {
    setReceiptDetailsVisible(false);
  }, [receipt?.requestId]);
  const [expandedProductKeys, setExpandedProductKeys] = useState<Set<string>>(
    () => new Set(),
  );
  const [pendingRemoval, setPendingRemoval] = useState<{
    productKey: string;
    productName: string;
  } | null>(null);

  const checkoutFieldScroll = useCheckoutFieldScroll({
    bodyRef: checkoutBodyRef,
    active:
      open &&
      checkoutOpen &&
      checkoutStep !== "review" &&
      !interactionBlocked &&
      !pendingRemoval,
    viewportHeight: viewportMetrics.height,
    keyboardInset: viewportMetrics.keyboardInset,
  });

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
            className={`fixed inset-0 z-50 ${showCheckoutAction ? "bg-[#fbfaf7] dark:bg-card" : "bg-black/40"}`}
            onClick={onClose}
          />
          <motion.section
            key="bag-sheet"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            className={`fixed bottom-0 left-1/2 z-[60] flex w-full max-w-md -translate-x-1/2 flex-col overflow-hidden bg-[#fbfaf7] text-[#171717] shadow-2xl dark:bg-card dark:text-card-foreground ${showCheckoutAction ? "h-dvh max-h-dvh rounded-none" : "max-h-[86vh] rounded-t-[22px]"}`}
            data-catalog-checkout-layout={
              showCheckoutAction ? "full-screen" : "sheet"
            }
            data-catalog-help-surface="bag"
            data-catalog-checkout-topic={charge ? "pix" : receipt ? "receipt" :
              showSavedRequest || checkoutStep === "review" ? "review" : checkoutStep === "payment" ?
                "payment" : checkoutOpen ? "address" : "estimate"}
            role="dialog"
            aria-modal="true"
            aria-labelledby="visual-bag-title"
            style={
              showCheckoutAction && viewportMetrics.height > 0
                ? {
                    bottom: viewportMetrics.keyboardInset,
                    height: viewportMetrics.height,
                    maxHeight: viewportMetrics.height,
                  }
                : undefined
            }
            onKeyDown={(event) => {
              if (
                (!checkoutOpen &&
                  !receipt &&
                  !showSavedRequest &&
                  !submission.pending) ||
                interactionBlocked ||
                pendingRemoval
              )
                return;
              if (event.key === "Escape") {
                event.stopPropagation();
                if (receipt || showSavedRequest) {
                  if (!submission.busy) closeCheckout();
                } else returnCheckoutStep();
              }
              if (event.key !== "Tab") return;
              const controls = Array.from(
                event.currentTarget.querySelectorAll<HTMLElement>(
                  'button:not(:disabled), input:not(:disabled), [tabindex="0"]',
                ),
              );
              const first = controls[0];
              const last = controls.at(-1);
              if (
                event.shiftKey &&
                (document.activeElement === first ||
                  document.activeElement === checkoutTitleRef.current)
              ) {
                event.preventDefault();
                last?.focus();
              } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first?.focus();
              }
            }}
          >
            <CatalogPanelHeader
              title={
                charge ? "Pagar com Pix" : receipt
                  ? "Confirmação"
                  : submission.sending
                    ? "Envio do pedido"
                    : checkoutOpen || submission.pending || showSavedRequest
                      ? submission.pending || showSavedRequest
                        ? "Revisar pedido"
                        : checkoutStep === "payment"
                          ? "Pagamento"
                          : checkoutStep === "review"
                            ? "Revisar pedido"
                            : "Seus dados"
                      : "Sacola"
              }
              titleId="visual-bag-title"
              titleRef={checkoutTitleRef}
              onBack={
                charge ? onClose : checkoutOpen && !submissionLocked && !showSavedRequest
                  ? returnCheckoutStep
                  : () => {
                      if (!submission.busy) closeCheckout();
                    }
              }
              backLabel={
                charge ? "Fechar Pix" : checkoutOpen && !submissionLocked && !showSavedRequest
                  ? checkoutAddressEditor ? "Voltar para seus dados" : checkoutStep === "customer"
                    ? "Voltar para a sacola"
                    : checkoutStep === "payment"
                      ? "Voltar para seus dados"
                      : "Voltar para pagamento"
                  : receipt
                    ? "Voltar"
                    : "Fechar sacola"
              }
              backDisabled={submission.busy}
              safeArea={showCheckoutAction}
            />

            <div
              ref={checkoutBodyRef}
              {...checkoutFieldScroll}
              className={`min-h-0 flex-1 space-y-2 overflow-y-auto px-3 pt-3 pb-3 ${checkoutOpen ? "overscroll-contain scroll-py-3" : ""}`}
            >
              {open && !receipt && !charge && !submissionLocked && !checkoutAddressEditor &&
                checkoutDraft?.fulfillment !== "pickup" && <DeliveryCartEstimate
                  productKeys={estimateKeys} undecided={checkoutDraft?.fulfillment !== "delivery"} />}
              {!charge && (submission.sending || online.busy) && <CheckoutSubmissionStatus />}
              {charge ? <CheckoutOnlinePayment key={charge.id} charge={charge} /> : !submission.sending && !online.busy && (
                <>
                  {receipt && receiptCustomer && receiptPayment && (
                    <>
                      <CheckoutSubmissionStatus protocol={receipt.protocol} />
                      <dl
                        className={`grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 px-1 ${catalogReadingTextClassName}`}
                      >
                        <dt className="text-muted-foreground">
                          {receiptCustomer.fulfillment === "delivery"
                            ? "Entrega"
                            : "Retirada"}
                        </dt>
                        <dd className="text-right font-semibold">
                          {receiptCustomer.fulfillment === "delivery"
                            ? receiptCustomer.addresses.find(
                                (address) =>
                                  address.id ===
                                  receiptCustomer.selectedAddressId,
                              )?.bairro
                            : "No balcão"}
                        </dd>
                        <dt className="text-muted-foreground">Pagamento</dt>
                        <dd className="text-right font-semibold">
                          {receipt.payment.onlinePaidAt !== undefined ? "Pago online · Pix" :
                            {
                              credit: "Crédito",
                              debit: "Débito",
                              pix: "Pix",
                              cash: "Dinheiro",
                            }[receiptPayment.method!]
                          }
                        </dd>
                      </dl>
                      <button
                        type="button"
                        onClick={() =>
                          setReceiptDetailsVisible((visible) => !visible)
                        }
                        aria-expanded={receiptDetailsVisible}
                        aria-controls="receipt-details"
                        className="flex min-h-11 w-full items-center justify-center gap-2 text-[length:var(--catalog-text-body)] font-bold text-[#596442] dark:text-[#cbd8a8]"
                      >
                        {receiptDetailsVisible
                          ? "Ocultar detalhes do pedido"
                          : "Ver detalhes do pedido"}
                        <ChevronDownIcon
                          aria-hidden="true"
                          className={`h-4 w-4 ${receiptDetailsVisible ? "rotate-180" : ""}`}
                        />
                      </button>
                      {receiptDetailsVisible && (
                        <div id="receipt-details">
                          <CheckoutReviewSummary
                            customer={receiptCustomer}
                            payment={receiptPayment}
                            onlinePix={receipt.payment.onlinePaidAt !== undefined}
                          />
                        </div>
                      )}
                    </>
                  )}
                  {submission.failed && !receipt && (
                    <p
                      role="alert"
                      className={catalogProductDescriptionToneClassName}
                    >
                      Não foi possível enviar. Tente novamente.
                    </p>
                  )}
                  {checkoutOpen &&
                    !receipt &&
                    checkoutStep !== "customer" &&
                    (delivery.conflict ||
                      delivery.reviewRequired ||
                      bag.conflict ||
                      bag.reviewRequired ||
                      bag.unavailable) && (
                      <p
                        role="alert"
                        className={catalogProductDescriptionToneClassName}
                      >
                        {delivery.conflict || bag.conflict
                          ? "Cadastro atualizado em outra aba. Revise seus dados."
                          : bag.unavailable
                            ? `${bagUnavailableMessage} ${bag.current?.issues.map((issue) => issue.productName).join(", ") ?? ""}`
                            : bag.reviewRequired
                              ? bagReviewMessage
                              : "Entrega atualizada. Confira o total e continue."}
                      </p>
                    )}
                  {checkoutOpen &&
                    !receipt &&
                    !submission.pending &&
                    checkoutDraft &&
                    checkoutStep === "customer" && (
                      <CheckoutCustomerStep
                        showTitle={false}
                        busy={customerContext.busy}
                        draft={checkoutDraft}
                        onChange={updateCheckoutDraft}
                        onSaveAddress={(draft) => { void saveAndAdvanceToPayment(draft); }}
                        canSaveAddress={canSaveCheckoutAddress}
                      />
                    )}
                  {checkoutOpen &&
                    !receipt &&
                    !submission.pending &&
                    checkoutDraft?.fulfillment &&
                    checkoutStep === "payment" && (
                      <CheckoutPaymentStep
                        policy={receivingPolicy}
                        publicCheckout={publicCheckout}
                        showTitle={false}
                        showTotal={false}
                        draft={checkoutPayment}
                        fulfillment={checkoutDraft.fulfillment}
                        minimumCents={
                          checkoutTotals.totalCents ??
                          checkoutTotals.subtotalCents
                        }
                        totalCents={checkoutTotals.totalCents}
                        onChange={setCheckoutPayment}
                      />
                    )}
                  {checkoutOpen &&
                    !receipt &&
                    checkoutDraft &&
                    checkoutStep === "review" && (
                      <>
                        <CheckoutReviewSummary
                          customer={checkoutDraft}
                          payment={checkoutPayment}
                          onlinePix={checkoutPayment.method === "pix"}
                          showTitle={false}
                          onEditCustomer={
                            submissionLocked
                              ? undefined
                              : () => {
                                  if (delivery.conflict)
                                    void reviewCustomerConflict();
                                  else setCheckoutStep("customer");
                                }
                          }
                          onEditPayment={
                            submissionLocked
                              ? undefined
                              : () => setCheckoutStep("payment")
                          }
                        />
                        {showWhatsAppConsent && (
                          <label className="flex min-h-11 items-center gap-2">
                            <input
                              type="checkbox"
                              checked={notifyByWhatsApp}
                              disabled={submissionLocked}
                              onChange={(event) => setNotifyByWhatsApp(event.target.checked)}
                              className="size-4 shrink-0 accent-primary"
                            />
                            Receber avisos deste pedido pelo WhatsApp
                          </label>
                        )}
                      </>
                    )}
                  {((receipt && receiptDetailsVisible) ||
                    (!receipt && !checkoutOpen) ||
                    (!receipt && checkoutStep === "review") ||
                    (!receipt &&
                      checkoutStep === "payment" &&
                      (bag.reviewRequired || bag.unavailable))) &&
                    shownItems.map((originalItem) => {
                      const snapshot =
                        checkoutOpen && !receipt
                          ? bag.current?.items.find(
                              (item) =>
                                item.itemKey ===
                                String(
                                  originalItem.product.cartKey ??
                                    originalItem.product._id,
                                ),
                            )
                          : undefined;
                      const comboTotal =
                        checkoutOpen && !receipt
                          ? checkoutComboTotal(originalItem.product, bag.current?.items)
                          : undefined;
                      const item = snapshot
                        ? {
                            ...originalItem,
                            product: applyBagSnapshot(
                              originalItem.product,
                              snapshot,
                            ),
                          }
                        : originalItem;
                      const productKey = String(
                        item.product.cartKey ?? item.product._id,
                      );
                      const productPrice =
                        typeof item.product.price === "number"
                          ? item.product.price
                          : 0;
                      const configurable =
                        !submissionLocked &&
                        !item.product.campaignCombo &&
                        Boolean(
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
                        cartReview?.sections.flatMap(
                          (section) => section.removals,
                        ) ?? [];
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
                      const detailsExpanded =
                        expandedProductKeys.has(productKey);
                      const detailsId = `bag-item-details-${productKey.replace(
                        /[^a-zA-Z0-9_-]/g,
                        "-",
                      )}`;

                      return (
                        <article
                          key={productKey}
                          className="rounded-[13px] border border-[#e2e2de] bg-white p-2.5 shadow-[0_1px_2px_rgba(30,30,20,0.025)] dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)]"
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
                                  {formatCatalogPublicPrice(
                                    (snapshot?.totalCents ?? comboTotal ??
                                      saleTotalCents(
                                        Math.round(productPrice * 100),
                                        item.quantity,
                                        item.product.saleUnit,
                                      )) / 100,
                                  )}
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
                                      onClick={() =>
                                        toggleProductDetails(productKey)
                                      }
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
                                    <CatalogItemEdit
                                      name={item.product.name}
                                      onEdit={() => {
                                        resumeReviewAfterEditRef.current =
                                          checkoutOpen &&
                                          checkoutStep === "review";
                                        onEdit(originalItem);
                                      }}
                                    />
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
                                      <dt
                                        className={
                                          orderItemDetailLabelClassName
                                        }
                                      >
                                        {cartReview.sizeLabel ?? "Tamanho"}
                                      </dt>
                                      <dd className="font-semibold text-[#30352d] dark:text-foreground">
                                        {cartReview.size}
                                      </dd>
                                    </>
                                  )}
                                  {cartReview?.border && (
                                    <>
                                      <dt
                                        className={
                                          orderItemDetailLabelClassName
                                        }
                                      >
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

                                const removalsLine = section.removals.length >
                                  0 && (
                                  <p className="mt-0.5 text-[#626a61] dark:text-muted-foreground">
                                    {!standaloneRemovalSection && (
                                      <>
                                        <OrderItemDetailLabel>
                                          Retiradas:
                                        </OrderItemDetailLabel>{" "}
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
                                      <h3
                                        className={
                                          section.label === "Retiradas" ||
                                          section.label === "Adicionais"
                                            ? orderItemDetailLabelClassName
                                            : "font-extrabold text-[#30352d] dark:text-foreground"
                                        }
                                      >
                                        <OrderItemSectionText
                                          text={section.label}
                                        />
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
                                            <OrderItemDetailLabel>
                                              Adicionais:
                                            </OrderItemDetailLabel>{" "}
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
                                  <h3 className={orderItemDetailLabelClassName}>
                                    Observação
                                  </h3>
                                  <p className="mt-0.5 text-[#626a61] dark:text-muted-foreground">
                                    {normalizeText(
                                      item.product.cartObservation,
                                    )}
                                  </p>
                                </section>
                              )}
                            </div>
                          )}

                          <div className="mt-2 flex items-center justify-between gap-2">
                            <CatalogItemQuantity
                              name={item.product.name}
                              quantity={item.quantity}
                              saleUnit={item.product.saleUnit}
                              commitOnBlur
                              readOnly={Boolean(receipt)}
                              locked={submissionLocked}
                              onChange={(quantity) =>
                                onChangeQuantity(productKey, quantity)
                              }
                            />
                            {!receipt && (
                              <CatalogItemRemove
                                name={item.product.name}
                                locked={submissionLocked}
                                onRemove={() =>
                                  setPendingRemoval({
                                    productKey,
                                    productName: normalizeText(
                                      item.product.name,
                                    ),
                                  })
                                }
                              />
                            )}
                          </div>
                        </article>
                      );
                    })}
                  {(receipt || (checkoutOpen && checkoutStep === "review")) && (
                    <CheckoutReviewTotals
                      totals={
                        receipt
                          ? getCheckoutTotals(
                              receipt.subtotalCents,
                              receipt.deliveryCents,
                            )
                          : checkoutTotals
                      }
                      payment={receiptPayment ?? checkoutPayment}
                    />
                  )}
                </>
              )}
            </div>

            <div
              data-catalog-bottom-dock="bag"
              className="border-t border-[#e6dfd5] bg-[#fbfaf7] px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-2 dark:border-border/50 dark:bg-card"
            >
              {!charge && checkoutOpen &&
                !receipt &&
                !submission.pending &&
                !showSavedRequest &&
                checkoutStep === "payment" && (
                  <div className="pb-3">
                    <CheckoutReviewTotals
                      totals={checkoutTotals}
                      payment={checkoutPayment}
                      showPaymentDetails={false}
                    />
                  </div>
                )}
              {receipt && (
                <button
                  type="button"
                  onClick={closeCheckout}
                  className="mb-2 min-h-11 w-full text-center text-[length:var(--catalog-text-body)] font-semibold text-muted-foreground"
                >
                  Voltar ao cardápio
                </button>
              )}
              {!showCheckoutAction && (
                <div className="mb-3 flex items-baseline justify-between gap-3">
                  <span className={catalogPanelTitleClassName}>Total</span>
                  <strong className={catalogTotalMoneyClassName}>
                    {formatCatalogPublicPrice(total)}
                  </strong>
                </div>
              )}
              <CatalogActionBar helpControl={footerHelpControl}>
                <motion.button
                  ref={checkoutActionRef}
                  type={
                    !charge && checkoutOpen && checkoutAddressEditor ? "submit" : "button"
                  }
                  form={
                    !charge && checkoutOpen && checkoutAddressEditor
                      ? "checkout-address-form"
                      : undefined
                  }
                  onClick={!charge && checkoutAddressEditor ? undefined : advanceCheckout}
                  disabled={checkoutActionDisabled}
                  aria-busy={checkoutBusy}
                  className={catalogPrimaryActionClassName}
                >
                  <span className="min-w-0">
                    {showCheckoutAction ? checkoutActionLabel : "Fechar pedido"}
                  </span>
                </motion.button>
              </CatalogActionBar>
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

export function CategoryTab({
  slot,
  active,
  onClick,
  spread = "center",
  compact = false,
  primary = false,
  secondary = false,
}: {
  slot: Omit<CatalogCategorySlot, "key"> & { key: string };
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

export function CategoryExpander({
  expanded,
  onClick,
  controls = CATALOG_CATEGORY_SECONDARY_ID,
  expandLabel = "Expandir categorias",
  collapseLabel = "Recolher categorias",
}: {
  expanded: boolean;
  onClick: () => void;
  controls?: string;
  expandLabel?: string;
  collapseLabel?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-category-expander-sequential
      className="flex h-11 w-10 min-w-10 items-center justify-center rounded-[10px] bg-transparent text-[#d83f25] transition-colors hover:bg-[#f04a2a]/7 active:bg-[#f04a2a]/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d83f25]/30 dark:text-[#ff765b] dark:hover:bg-white/8"
      aria-label={expanded ? collapseLabel : expandLabel}
      aria-expanded={expanded}
      aria-controls={controls}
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
    return "right-1.5 w-[min(360px,calc(100vw-12px))]";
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
  onCustomerExit,
  onOpenOrders,
  customerContextBusy,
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
  onCustomerExit?: () => void;
  onOpenOrders?: () => void;
  customerContextBusy: boolean;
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
            onExit={onCustomerExit}
            onOpenOrders={onOpenOrders}
            contextBusy={customerContextBusy}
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
  const scheduleInfoClass = "whitespace-nowrap";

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
        <dl
          className="mt-2 grid gap-2"
          style={
            {
              "--catalog-text-body":
                "min(calc(13.5px * var(--catalog-text-scale)), calc((min(360px, calc(100vw - 12px)) - 30px) / 20))",
            } as CSSProperties
          }
        >
          <div className="grid grid-cols-[1fr_max-content] gap-2">
            <SecondaryInfo as="dt" className={scheduleInfoClass}>
              Segunda a quinta
            </SecondaryInfo>
            <SecondaryInfo
              as="dd"
              className={`${scheduleInfoClass} font-semibold`}
            >
              05h às 22h
            </SecondaryInfo>
          </div>
          <div className="grid grid-cols-[1fr_max-content] gap-2">
            <SecondaryInfo as="dt" className={scheduleInfoClass}>
              Sexta a domingo
            </SecondaryInfo>
            <SecondaryInfo
              as="dd"
              className={`${scheduleInfoClass} font-semibold`}
            >
              05h às 23h
            </SecondaryInfo>
          </div>
          <div className="grid grid-cols-[max-content_minmax(0,1fr)] gap-2">
            <SecondaryInfo as="dt" className={scheduleInfoClass}>
              Feriados
            </SecondaryInfo>
            <SecondaryInfo
              as="dd"
              className={`${scheduleInfoClass} text-right font-semibold leading-snug`}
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

export function ThemeModeSelector({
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

export function TextScaleSelector({
  value,
  onChange,
  surface = false,
  lightSurface = false,
  ariaLabels,
}: {
  value: CatalogTextScale;
  onChange: (scale: CatalogTextScale) => void;
  surface?: boolean;
  lightSurface?: boolean;
  ariaLabels?: Partial<Record<CatalogTextScale, string>>;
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
              ariaLabels?.[option.value] ??
              (surface
                ? surfaceAriaLabels[option.value]
                : `Texto ${option.name}`)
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
  onExit,
  onOpenOrders,
  contextBusy,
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
  onExit?: () => void;
  onOpenOrders?: () => void;
  contextBusy: boolean;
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
          <CatalogContactFields
            idPrefix="catalog-customer"
            name={draftName}
            phone={draftPhone}
            onNameChange={onDraftNameChange}
            onPhoneChange={onDraftPhoneChange}
          />
          <p className="mt-1.5 text-[length:var(--catalog-text-body)] font-medium leading-snug text-[#7b776d] dark:text-muted-foreground">
            Fique por dentro das promoções.
          </p>
          {!editing && onOpenOrders && (
            <ActionRow
              label="Meus pedidos"
              description="Acompanhar"
              onClick={onOpenOrders}
              navigates
            />
          )}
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
        onExit={onExit}
        onOpenOrders={onOpenOrders}
        contextBusy={contextBusy}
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
          <EditIconButton label="Editar dados" onClick={onEdit} />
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

function CustomerParticipationArea({
  focus,
  compact = false,
  installationLabel,
  installationInstalled = false,
  onOpenInstallation,
  onOpen,
  onExit,
  onOpenOrders,
  contextBusy = false,
}: {
  focus?: HeaderSurface;
  compact?: boolean;
  installationLabel?: string;
  installationInstalled?: boolean;
  onOpenInstallation?: () => void;
  onOpen?: (surface: Exclude<HeaderSurface, null>) => void;
  onExit?: () => void;
  onOpenOrders?: () => void;
  contextBusy?: boolean;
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
  const showAccountActions =
    Boolean(onExit) ||
    enabledMemberFeatures.some((feature) => feature.key === "account");

  if (compact && focus === "promotions") {
    return <CustomerPromotionsPanel />;
  }

  return (
    <section className={`${compact ? "mt-1" : "mt-2"}`}>
      {!compact && focus && (
        <SectionLabel className="mb-1">{title}</SectionLabel>
      )}
      <ul className="grid gap-0">
        {onOpenOrders && (
          <li className="border-t border-[#e6e0d5] py-1.5 dark:border-white/10">
            <ActionRow
              label="Meus pedidos"
              description="Acompanhar"
              onClick={onOpenOrders}
              navigates
            />
          </li>
        )}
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
            <ActionRow
              label="Sair"
              subtle
              onClick={onExit}
              disabled={contextBusy}
            />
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
  disabled = false,
}: {
  icon?: LucideIcon;
  label: string;
  description?: string;
  onClick?: () => void;
  navigates?: boolean;
  subtle?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-action-row
      disabled={disabled}
      aria-busy={disabled || undefined}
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

export function PizzaTwoFlavorsEntryCard({
  flavors,
  onStart,
  disabled = false,
  strictSizePrices = false,
}: {
  flavors: PizzaFlavorWithKind[];
  onStart: () => void;
  disabled?: boolean;
  strictSizePrices?: boolean;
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
    const confirmedSizePrices = strictSizePrices
      ? flavors
          .map((flavor) =>
            getConfirmedOptionPrice(
              flavor.options?.find(
                (option) =>
                  option.optionType === "pizza_tamanho" &&
                  option.metadata?.size === size.value,
              ),
            ),
          )
          .filter((price): price is number => price !== undefined)
      : [];
    const price = strictSizePrices
      ? confirmedSizePrices.length > 0
        ? Math.min(...confirmedSizePrices)
        : undefined
      : (getTwoFlavorStartPrice(flavors, size.value) ??
        (import.meta.env.DEV ? size.devFallbackPrice : undefined));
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
  const canStart =
    !disabled &&
    flavors.length > 0 &&
    (!strictSizePrices || startPrice !== undefined);

  return (
    <motion.article
      whileTap={{ scale: 0.99 }}
      className="relative overflow-hidden rounded-[11px] border border-[#e2e2de] bg-white px-2.5 py-2.5 text-left shadow-[0_1px_2px_rgba(30,30,20,0.025)] transition-colors dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)] dark:shadow-none"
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
                  <span className="whitespace-nowrap text-[length:var(--catalog-product-price)] font-bold leading-[1.08] text-[#2f3326] dark:text-[#f4dfcf]">
                    {formatCatalogPublicPrice(startPrice)}
                  </span>
                </>
              ) : (
                <span className="whitespace-nowrap text-[length:var(--catalog-product-price)] font-bold leading-[1.08] text-[#2f3326] dark:text-[#f4dfcf]">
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

export function PizzaSectionHeading({
  children,
  icon,
  toneClassName,
}: {
  children: ReactNode;
  icon?: ReactNode;
  toneClassName?: string;
}) {
  return (
    <div className="flex items-center gap-2 px-1">
      <h2
        className={cn(
          "shrink-0 text-[length:var(--catalog-text-body)] font-bold leading-[1.15] text-[#20261d] dark:text-[#f4dfcf]",
          icon && "flex items-center gap-2",
          toneClassName,
        )}
      >
        {icon}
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
      className="relative overflow-hidden rounded-[11px] border border-[#e2e2de] bg-white px-2.5 py-2.5 text-left shadow-[0_1px_2px_rgba(30,30,20,0.025)] transition-colors dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)] dark:shadow-none"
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
                  <span className="whitespace-nowrap text-[length:var(--catalog-product-price)] font-bold leading-[1.08] text-[#2f3326] dark:text-[#f4dfcf]">
                    {formatCatalogPublicPrice(minPrice)}
                  </span>
                </>
              ) : (
                <span className="whitespace-nowrap text-[length:var(--catalog-product-price)] font-bold leading-[1.08] text-[#2f3326] dark:text-[#f4dfcf]">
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
  const rankProduct = useCallback(
    (product: ProductDoc) =>
      rankNameOrLiteralMatch(
        product.name,
        normalizedTerm,
        getProductSearchText(product, categories),
      ),
    [normalizedTerm, categories],
  );
  const results = useMemo(() => {
    if (!products) return undefined;
    return products
      .filter((product) => {
        if (normalizedTerm && rankProduct(product) === null) {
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
      })
      .sort((a, b) => (rankProduct(a) ?? 0) - (rankProduct(b) ?? 0));
  }, [
    activeScopeCategoryId,
    normalizedTerm,
    products,
    scopeKey,
    selection,
    rankProduct,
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
      <div className="rounded-[13px] border border-[#e2e2de] bg-white px-3 py-2 dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)]">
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

      <NameSearchResults rows={results} rank={rankProduct}>
        {(matches) => {
          const ids = new Set(matches.map((product) => product._id));
          return groupedResults.map(([label, groupProducts]) => {
            const productsInGroup = groupProducts.filter((product) =>
              ids.has(product._id),
            );
            return productsInGroup.length > 0 ? (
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
                          flavors: withPizzaKind(
                            buildPizzaFlavorChoices([product]),
                          ),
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
            ) : null;
          });
        }}
      </NameSearchResults>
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

export function ProductCard({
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
    context === "highlights" && startsPizzaBuilder
      ? pizzaDisplayName(baseCardName, "general")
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
    !product.hasCustomizations &&
    product.saleUnit !== "kg" &&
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
      className="relative overflow-hidden rounded-[11px] border border-[#e2e2de] bg-white px-2.5 py-2.5 text-left shadow-[0_1px_2px_rgba(30,30,20,0.025)] transition-colors dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)] dark:shadow-none"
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
                className={`flex min-w-0 flex-wrap items-baseline gap-x-1 overflow-visible text-[length:var(--catalog-product-price)] font-bold leading-[1.08] ${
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

export function ProductVisualImage({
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
    <div className="flex items-center gap-3 rounded-[11px] border border-[#e0e0dd] bg-white p-3 dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)]">
      <Skeleton className="h-[76px] w-[76px] shrink-0 rounded-[11px]" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-4 w-1/3" />
      </div>
    </div>
  );
}
