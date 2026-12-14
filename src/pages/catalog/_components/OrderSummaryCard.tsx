import { formatItemCount } from "@/pages/catalog/_components/catalogQuantityPresentation";
import type { OperationalQueueStatus } from "@/pages/dashboard/_components/operationalQueuePresentation";
/* eslint-disable react-refresh/only-export-components -- The shared order-items context keeps nested details consistent. */
import {
  createContext,
  isValidElement,
  useContext,
  useCallback,
  useSyncExternalStore,
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useId,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import "./orderCardSurfaces.css";
import {
  isOrderPaymentComplete,
  OrderFinancialBreakdown,
} from "./OrderFinancialBreakdown";
import {
  OrderCardStatus,
  type OrderCardStatusTone,
} from "./ServiceCommunication";
import { OrderActionRow } from "./OrderActionRow";
import { useOrderActionReveal } from "./useOrderActionReveal";
import {
  OrderCardFinancialSummary,
  type PartialOrderFinancialSummary,
} from "@/pages/operations/OrderCardFinancialSummary";
import { useOrderSearchArrival } from "./useOrderSearchArrival";
import { useSearchOrderMatch } from "@/pages/operations/OrderSearchContext";
import { useOrderQueueCard } from "@/pages/operations/OrderQueueTransition";
import { GuideWaiting } from "@/pages/operations/OperationalGuide";
import { halfGuidancePulseCss } from "./halfGuidance";
import {
  orderCardIconControlClassName,
  orderCardIconStrokeWidth,
  orderCardIconSlotClassName,
} from "./orderCardIconControl";
import {
  ArrowRight,
  ChevronDown,
  ChevronRightIcon,
  ClipboardList,
  MapPin,
  Phone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { OrderCardSummary } from "@/convex/operations/orderCardContracts";
import {
  OrderRequestHistoryButton,
  OrderRequestPendingButton,
  OrderRequestPlacement,
  type OrderRequestAccess,
} from "@/pages/dashboard/_components/OperationalRequestNavigation";
import { OperationalActionsMenu } from "@/pages/dashboard/_components/OperationalActionsMenu";
import {
  catalogReadingTextClassName,
  catalogSectionTitleClassName,
  catalogOrderMoneyClassName,
} from "./CatalogChoicePrimitives";
import { checkoutPaymentLabel, formatCheckoutMoney } from "./checkoutPayment";
import { OrderQueueWait, useMobileReceivedSummary } from "./OrderQueueWait";
import {
  OperationalOrderFacts,
  OperationalOrderAddress,
  OperationalOrderWhatsApp,
  OperationalOrderPhoneLink,
  operationalWhatsAppHref,
} from "./OperationalOrderFacts";
import { DeliveryFinanceLine, DeliveryStageFinance, OrderDeliveryPayment, OrderPreparationPayment, deliveryFinanceMethodLabel } from "./OrderDeliveryPayment";
import { OperationalSingleLineName } from "./OperationalSingleLineName";
import {
  AdministrativeOrderAttention,
  useAdministrativeOrderCorrection,
} from "@/pages/dashboard/_components/AdministrativeArrivalPlacement";
import { deliveryPendingAction, isReadyCorrection, ReadyDeliveryScope, useDeliveryOrderPendencies } from "@/pages/catalog-reception/DeliveryPendencies";
import { ReceivedDeliveryCorrections, useReceivedDelivery } from "@/pages/catalog-reception/ReceivedDelivery";
import { usePreparingDelivery } from "@/pages/catalog-reception/PreparingDelivery";
import { OrderAttendant } from "./OrderAttendant";
import {
  useOrderQueueLayout,
  useMobilePreparingSummary,
  useMobileReadySummary,
  useReceptionQueuePresentation,
  useTableQueuePresentation,
  type OrderQueueView,
} from "./OrderQueueLayout";

// DEC-334: readable operational tokens stay inside internal order cards.
// Public summaries continue inheriting the existing commercial catalog tokens.
const internalOrderReadingStyle = {
  "--catalog-reading-text": "calc(17px * var(--catalog-text-scale,1))",
  "--catalog-reading-leading": "calc(25px * var(--catalog-text-scale,1))",
  "--catalog-text-sm": "calc(15px * var(--catalog-text-scale,1))",
  "--catalog-text-title": "calc(20px * var(--catalog-text-scale,1))",
  "--catalog-text-lg": "calc(20px * var(--catalog-text-scale,1))",
  "--catalog-text-body": "calc(17px * var(--catalog-text-scale,1))",
  "--catalog-order-money": "calc(24px * var(--catalog-text-scale,1))",
  "--catalog-total-money": "calc(26px * var(--catalog-text-scale,1))",
  "--catalog-money-text": "calc(17px * var(--catalog-text-scale,1))",
  "--catalog-choice-label": "calc(17px * var(--catalog-text-scale,1))",
  "--catalog-choice-support": "calc(15px * var(--catalog-text-scale,1))",
  "--catalog-choice-price": "calc(17px * var(--catalog-text-scale,1))",
  "--catalog-choice-leading": "calc(25px * var(--catalog-text-scale,1))",
} as CSSProperties;

const readyDeliveryReadingStyle = {
  fontSize: "calc(12px * var(--catalog-text-scale,1))",
  lineHeight: "calc(16px * var(--catalog-text-scale,1))",
  fontWeight: 400,
  "--catalog-reading-text": "calc(12px * var(--catalog-text-scale,1))",
  "--catalog-reading-leading": "calc(16px * var(--catalog-text-scale,1))",
  "--catalog-text-sm": "calc(12px * var(--catalog-text-scale,1))",
  "--catalog-text-title": "calc(19px * var(--catalog-text-scale,1))",
  "--catalog-text-lg": "calc(15px * var(--catalog-text-scale,1))",
  "--catalog-text-body": "calc(12px * var(--catalog-text-scale,1))",
  "--catalog-order-money": "calc(15px * var(--catalog-text-scale,1))",
  "--catalog-total-money": "calc(15px * var(--catalog-text-scale,1))",
  "--catalog-money-text": "calc(12px * var(--catalog-text-scale,1))",
  "--catalog-choice-label": "calc(12px * var(--catalog-text-scale,1))",
  "--catalog-choice-support": "calc(12px * var(--catalog-text-scale,1))",
  "--catalog-choice-price": "calc(12px * var(--catalog-text-scale,1))",
  "--catalog-choice-leading": "calc(16px * var(--catalog-text-scale,1))",
  "--order-card-meta-text": "calc(11px * var(--catalog-text-scale,1))",
} as CSSProperties;

const OrderItemsProvidedContext = createContext(false);
const OrderFactsProvidedContext = createContext(false);
const OrderProtocolContext = createContext<string | undefined>(undefined);
export const useOrderItemsProvided = () =>
  useContext(OrderItemsProvidedContext);
export const useOrderFactsProvided = () =>
  useContext(OrderFactsProvidedContext);
export const useOrderProtocol = () => useContext(OrderProtocolContext);

type CardControls = {
  operationalHeader: boolean;
  requestAccess?: OrderRequestAccess | null;
  unifiedHeader: boolean;
  deliveryOrder: boolean;
  deliveryFocus: boolean;
  deliveryStageSummary?: boolean;
  deliveryStageHasCorrection?: boolean;
  deferDeliveryItems: boolean;
  expandedSettlement: boolean;
  compactSettlement: boolean;
  settlementPaymentInFinance: boolean;
  deliveryAddressProvided: boolean;
  deliveryAddress?: OrderCardSummary["deliveryAddress"];
  deliveryPayment?: OrderCardSummary["deliveryPayment"];
  setDeliveryPayment: (
    payment: OrderCardSummary["deliveryPayment"] | null,
  ) => void;
  hasHeaderActions: boolean;
  revealPrimaryAction: () => void;
  revealHeading: () => void;
  closePaymentSection: () => void;
  captureItemRemoval: (key: string, remaining: string[]) => () => void;
  accountOpen: boolean;
  accountHistory?: ReactNode;
  accountTracking?: ReactNode;
  accountActionsHost: HTMLDivElement | null;
  cleanReception: boolean;
  cleanTable: boolean;
  cleanCounter: boolean;
  receivedSource?: string;
  receivedDeliverySummary?: boolean;
  receivedDeliveryActions?: boolean;
  receivedPreparationBlocked?: boolean;
  preparingSummary: boolean;
  preparingDeliverySummary?: boolean;
  preparingDeliveryActions?: boolean;
  readySummary: boolean;
  readyStatus?: ReactNode;
  preparingContact?: ReactNode;
  preparationAssignmentHost: HTMLSpanElement | null;
  preparationProgressHost: HTMLSpanElement | null;
  showReceivedWait: boolean;
  counterPaymentOpen: boolean;
  setCounterPaymentOpen: (open: boolean) => void;
  paymentAvailable: boolean;
  directActions: Partial<Record<OrderCardDirectAction, number>>;
  registerDirectAction: (action: OrderCardDirectAction) => () => void;
  setOperationBusy: (busy: boolean) => void;
  counterPaymentStatusHost: HTMLSpanElement | null;
  paidPaymentStatusHost: HTMLSpanElement | null;
  financialSummary: PartialOrderFinancialSummary | null;
  setFinancialSummary: (summary: PartialOrderFinancialSummary | null) => void;
  compactCounterHeader: boolean;
  accountStatus?: string;
  itemEditorKey: string | null;
  editItem: (key: string | null) => void;
  addItemsHost: HTMLDivElement | null;
  nativePrimaryActionHost: HTMLDivElement | null;
  readyDeliveryActions?: boolean;
  readyReleaseCompactHost?: HTMLDivElement | null;
  readyReleaseSupportHost?: HTMLDivElement | null;
  readyDeliveryHasPending?: boolean;
  conferenceSupportHost: HTMLDivElement | null;
  historyActionHost: HTMLDivElement | null;
  secondaryTools?: ReactNode;
  compact: boolean;
  detailsOpen: boolean;
  headerExpansionAvailable: boolean;
  setMetadataToggleHost: (node: HTMLSpanElement | null) => void;
  timingHost: HTMLSpanElement | null;
  setTimingHost: (node: HTMLSpanElement | null) => void;
  printHost: HTMLSpanElement | null;
  setPrintHost: (node: HTMLSpanElement | null) => void;
  customerBadgeHost: HTMLSpanElement | null;
  setCustomerBadgeHost: (node: HTMLSpanElement | null) => void;
  customerDebtHost: HTMLSpanElement | null;
  setCustomerDebtHost: (node: HTMLSpanElement | null) => void;
  queueLayout?: OrderQueueView;
  queueStatus?: OperationalQueueStatus;
  retainDetails: () => void;
  returnToSummary: () => void;
  protocol?: string;
  submittedAt?: number;
  itemCount?: number;
  detailsHost: HTMLDivElement | null;
  returnHost: HTMLSpanElement | null;
  contactHost: HTMLSpanElement | null;
  phone?: string;
  attendant?: OrderCardSummary["attendant"];
  conference?: OrderCardSummary["conference"];
  service?: OrderCardSummary["service"];
  serviceIdentity?: string;
  catalogOrigin?: boolean;
  phoneHost: HTMLSpanElement | null;
  setPhoneHost: (node: HTMLSpanElement | null) => void;
  contactVisible: boolean;
  setContactVisible: (visible: boolean) => void;
  historyHost: HTMLDivElement | null;
  setHistoryHost: (node: HTMLDivElement | null) => void;
};
const OrderCardControlsContext = createContext<CardControls | null>(null);
export const useOrderCardControls = () => useContext(OrderCardControlsContext);
type OrderCardDirectAction = "edit" | "payment" | "fulfillment";

/** Register an enabled action rendered on the card so the menu can omit its duplicate. */
export function useOrderCardDirectAction(action: OrderCardDirectAction, available: boolean) {
  const register = useOrderCardControls()?.registerDirectAction;
  useLayoutEffect(() => {
    if (available) return register?.(action);
  }, [action, available, register]);
}
export const DeliveryOrderFooterScope = createContext(false);
export const DeliveryStageCardScope = createContext(false);

const operationalTimeZone = "America/Porto_Velho";
const operationalDayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: operationalTimeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
function operationalDay(timestamp: number) {
  const parts = operationalDayFormat.formatToParts(timestamp);
  return ["year", "month", "day"]
    .map((key) => parts.find((part) => part.type === key)?.value)
    .join("-");
}
const dayListeners = new Set<() => void>();
let midnightTimer: ReturnType<typeof setTimeout> | undefined;
function scheduleOperationalMidnight() {
  if (midnightTimer !== undefined) clearTimeout(midnightTimer);
  // Rondônia uses UTC−4; schedule once at its next midnight, without polling.
  const dayMs = 86_400_000;
  const timeIntoDay = (((Date.now() - 4 * 3_600_000) % dayMs) + dayMs) % dayMs;
  midnightTimer = setTimeout(
    () => {
      dayListeners.forEach((listener) => listener());
      if (dayListeners.size) scheduleOperationalMidnight();
    },
    dayMs - timeIntoDay + 25,
  );
}
function refreshOperationalDay() {
  dayListeners.forEach((listener) => listener());
  if (dayListeners.size) scheduleOperationalMidnight();
}
function subscribeOperationalDay(listener: () => void) {
  dayListeners.add(listener);
  if (dayListeners.size === 1) {
    scheduleOperationalMidnight();
    document.addEventListener("visibilitychange", refreshOperationalDay);
  }
  return () => {
    dayListeners.delete(listener);
    if (!dayListeners.size) {
      if (midnightTimer !== undefined) clearTimeout(midnightTimer);
      midnightTimer = undefined;
      document.removeEventListener("visibilitychange", refreshOperationalDay);
    }
  };
}
const currentOperationalDay = () => operationalDay(Date.now());

/** The same factual local date for every internal queue, independent of device zone. */
export function formatOperationalOrderTime(
  timestamp: number,
  now = Date.now(),
  timeOnly = false,
) {
  if (!Number.isFinite(timestamp)) return "";
  const time = new Intl.DateTimeFormat("pt-BR", {
    timeZone: operationalTimeZone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(timestamp);
  if (timeOnly) return time;
  const orderDay = operationalDay(timestamp);
  const today = operationalDay(now);
  if (orderDay === today) return time;
  const date = new Intl.DateTimeFormat("pt-BR", {
    timeZone: operationalTimeZone,
    day: "2-digit",
    month: "2-digit",
    ...(orderDay.slice(0, 4) !== today.slice(0, 4)
      ? { year: "numeric" as const }
      : {}),
  }).format(timestamp);
  return `${date} · ${time}`;
}
export function OperationalOrderTime({
  timestamp,
  timeOnly = false,
  stackDate = false,
}: {
  timestamp: number | string;
  timeOnly?: boolean;
  stackDate?: boolean;
}) {
  useSyncExternalStore(
    subscribeOperationalDay,
    currentOperationalDay,
    currentOperationalDay,
  );
  const value =
    typeof timestamp === "string" ? new Date(timestamp).getTime() : timestamp;
  if (!Number.isFinite(value)) return null;
  const label = formatOperationalOrderTime(value, Date.now(), timeOnly);
  const [date, time] = stackDate ? label.split(" · ") : [];
  return (
    <time
      dateTime={new Date(value).toISOString()}
      aria-label={label}
      data-order-card-time-stacked={Boolean(time) || undefined}
      title={new Intl.DateTimeFormat("pt-BR", {
        timeZone: operationalTimeZone,
        dateStyle: "short",
        timeStyle: "short",
      }).format(value)}
      className="text-[length:var(--order-card-meta-text,var(--catalog-text-sm,15px))] font-semibold"
    >
      {time ? (
        <>
          <span>{time}</span>
          <span data-order-card-date>{date}</span>
        </>
      ) : (
        label
      )}
    </time>
  );
}
function OrderHeaderConference() {
  const card = useOrderCardControls();
  return (
    <>
      {card?.conference && (
        <span
          data-order-card-conference
          className="col-span-2 min-w-0"
        >
          <OrderCardStatus tone={card.conference.kind === "pending" ? "warning" : "success"}>
            {card.conference.kind === "pending" ? (
              "Aguardando conferência"
            ) : (
              <>
                {card.conference.kind === "preparation"
                  ? "Preparo conferido"
                  : "Conferido"}
                {card.conference.actor && (
                  <>
                    {" · "}
                    {card.conference.actor.id && <>{card.conference.actor.id} | </>}
                    {card.conference.actor.name}
                  </>
                )}
              </>
            )}
          </OrderCardStatus>
        </span>
      )}
    </>
  );
}

export function OperationalOrderHeading({
  name,
  timestamp: providedTimestamp,
  protocolSuffix,
  collapsedProtocolDetail,
  keepProtocolDetail = false,
}: {
  name: ReactNode;
  timestamp?: number | string;
  protocolSuffix?: ReactNode;
  collapsedProtocolDetail?: ReactNode;
  keepProtocolDetail?: boolean;
}) {
  const card = useOrderCardControls();
  const protocolDetail = card?.protocol && (!card.detailsOpen || keepProtocolDetail) ? collapsedProtocolDetail : null;
  const hasProtocolDetail = Boolean(protocolDetail);
  const protocolNumber = useRef<HTMLSpanElement>(null);
  const protocolDetailElement = useRef<HTMLSpanElement>(null);
  const [detailSharesLine, setDetailSharesLine] = useState(false);
  useLayoutEffect(() => {
    const number = protocolNumber.current;
    const detail = protocolDetailElement.current;
    const row = detail?.parentElement;
    if (!hasProtocolDetail || !number || !detail || !row) return;

    const measure = () => {
      const numberBounds = number.getBoundingClientRect();
      const detailBounds = detail.getBoundingClientRect();
      setDetailSharesLine(detailBounds.top < numberBounds.bottom && detailBounds.bottom > numberBounds.top);
    };

    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    observer.observe(number);
    observer.observe(detail);
    return () => observer.disconnect();
  }, [hasProtocolDetail]);
  const request = card?.requestAccess;
  const hasPending = Boolean(request?.pending);
  const timestamp = card?.deliveryFocus && !card.deliveryStageSummary ? undefined :
    providedTimestamp ?? (card?.operationalHeader ? card.submittedAt : undefined);
  if (card?.receivedSource || card?.preparingSummary) {
    const submitted = typeof timestamp === "string" ? Date.parse(timestamp) : timestamp;
    const hasRecordedTime = submitted !== undefined && Number.isFinite(submitted);
    const compactIdentity = card.receivedDeliverySummary || card.preparingDeliverySummary || card.deliveryStageSummary;
    return (
      <>
        <div data-order-card-meta className={`row-start-1 min-w-0 items-center leading-tight text-[color:var(--order-card-secondary)] ${card.preparingSummary ? "col-start-1 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-1.5 text-[length:var(--order-card-meta-text)]" : "col-span-2 flex flex-wrap gap-x-2 gap-y-1 text-[length:var(--catalog-text-sm)]"}`}>
          <span className={`inline-flex min-w-0 items-center gap-x-1 ${card.preparingSummary ? "shrink-0 whitespace-nowrap [&_[data-order-card-protocol-print]_svg]:size-3.5" : "flex-wrap"}`}>
            {card.protocol && (
              <span ref={card.setPrintHost} data-order-card-print-host className="inline-flex items-center [&:has(button)>[data-order-card-protocol-fallback]]:hidden">
                <strong data-order-card-protocol-fallback data-order-feedback-number>Pedido {card.protocol}</strong>
              </span>
            )}
            {card.protocol && card.receivedSource && !card.receivedDeliverySummary && <span aria-hidden="true">·</span>}
            {card.receivedSource && !card.receivedDeliverySummary && <span>{card.receivedSource}</span>}
          </span>
          {card.preparingSummary ? (
            <span data-preparing-order-timing className="inline-flex min-w-0 max-w-full items-center gap-1">
              {hasRecordedTime && (
                <span data-order-card-timestamp className="shrink-0 whitespace-nowrap">
                  <OperationalOrderTime timestamp={submitted} timeOnly />
                </span>
              )}
              {card.receivedDeliverySummary ? <OrderQueueWait since={submitted} compact durationOnly /> :
                <span ref={card.setTimingHost} data-order-card-timing-host className="min-w-0 empty:hidden" />}
            </span>
          ) : (
            <span className="ml-auto flex shrink-0 items-center gap-1">
              {card.showReceivedWait && <OrderQueueWait since={submitted} compact />}
              <span ref={card.setTimingHost} data-order-card-timing-host className="contents" />
            </span>
          )}
        </div>
        <div className={`col-start-1 row-start-2 min-w-0 ${card.readySummary || compactIdentity ? "col-span-2" : ""}`}>
          <div data-preparing-customer-line={card.preparingSummary || undefined} className={card.preparingSummary ? "flex min-w-0 items-center gap-1.5" : "contents"}>
            <span ref={card.setCustomerBadgeHost} className={card.preparingSummary ? "shrink-0 empty:hidden" : "float-left mr-1.5 empty:hidden"} data-order-customer-badge-host />
            {typeof name === "string" ? compactIdentity
              ? <span data-order-customer-name={card.preparingDeliverySummary || card.deliveryStageSummary || undefined} className="min-w-0 break-words font-extrabold">{name}</span>
              : <OperationalSingleLineName name={name} /> : name}
            {card.preparingContact}
          </div>
          {card.preparingSummary && !card.readySummary && !compactIdentity && (
            <div data-order-attendant-status={card.readySummary || undefined} className="mt-0.5 flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[length:var(--order-card-meta-text)] leading-tight">
              <OrderHeaderAttendant inline />
            </div>
          )}
        </div>
        {card.deliveryAddress && (
          <span data-order-card-header-address className={`col-span-2 flex min-w-0 gap-1.5 text-[color:var(--order-card-secondary)] ${card.preparingSummary ? "row-start-3 min-h-8 items-center" : "items-start"}`}>
            <MapPin aria-hidden="true" className={`shrink-0 ${card.preparingSummary ? "size-3.5" : "mt-0.5 size-4"}`} />
            <OperationalOrderAddress address={card.deliveryAddress} compact={card.preparingSummary || !card.detailsOpen}
              plainCity={card.deliveryStageSummary} />
          </span>
        )}
        {card.deliveryStageSummary && !card.deliveryAddress && (
          <span data-order-card-header-address className="col-span-2 row-start-3 flex items-center gap-1.5 text-[color:var(--order-card-secondary)]">
            <MapPin aria-hidden="true" className="size-3.5 shrink-0" /> Endereço pendente
          </span>
        )}
        {request?.pending && (
          <span className="col-span-2">
            <OrderRequestPendingButton status={request.pending} disabled={request.disabled} onOpen={() => request.open("active")} />
          </span>
        )}
        {!card.preparingSummary && <OrderHeaderPhone />}
        <span ref={card.setCustomerDebtHost} className="col-span-2 empty:hidden" data-order-customer-debt-host />
        {card.preparingSummary && protocolDetail && <span className="col-span-2">{protocolDetail}</span>}
        {!card.preparingSummary && card.detailsOpen && <OrderHeaderAttendant />}
        {card.detailsOpen && !card.readySummary && !compactIdentity && (
          <OrderHeaderConference />
        )}
      </>
    );
  }
  const hasTime =
    timestamp !== undefined &&
    Number.isFinite(
      typeof timestamp === "string" ? new Date(timestamp).getTime() : timestamp,
    );
  const inlineAttendant = Boolean(
    !card?.deliveryFocus && (card?.protocol || hasTime) &&
    (card?.attendant?.name.trim() || card?.catalogOrigin),
  );
  const modernMetadata = card?.operationalHeader === true;
  const metadataCharacters =
    (card?.protocol
      ? card.protocol.length + (modernMetadata ? "Pedido ".length : 0)
      : 0) +
    1 +
    (hasTime
      ? modernMetadata
        ? 5
        : formatOperationalOrderTime(
            typeof timestamp === "string" ? Date.parse(timestamp) : timestamp!,
            Date.now(),
          ).length
      : 0) +
    (card?.attendant?.id?.length ?? 0) +
    (card?.attendant?.name.trim().length ?? 0);
  const attendant = inlineAttendant ? (
    <>
      {!hasPending && (
        <span
          aria-hidden="true"
          className="mx-1.5 h-[1em] w-px shrink-0 bg-[var(--order-card-divider)]"
        />
      )}
      <OrderHeaderAttendant inline />
    </>
  ) : null;
  const expansionHost = card ? (
    <span
      ref={card.setTimingHost}
      className={`ml-auto ${orderCardIconSlotClassName} ${hasProtocolDetail ? "relative self-start before:pointer-events-none before:absolute before:start-0 before:top-1/2 before:h-[1em] before:w-px before:-translate-y-1/2 before:bg-[var(--order-card-divider)] empty:before:hidden" : ""}`}
      data-order-card-timing-host
      style={hasPending || hasProtocolDetail ? { gridRow: 1 } : undefined}
    />
  ) : null;
  return (
    <span className={card?.unifiedHeader ? "contents" : "block min-w-0"}>
      <span
        className={
          card?.unifiedHeader
            ? `col-start-1 row-start-1 min-w-0 ${card.detailsOpen && card.hasHeaderActions ? "pr-12" : ""}`
            : "block min-w-0 break-words"
        }
      >
        {card?.operationalHeader && (
          <span
            ref={card.setCustomerBadgeHost}
            className="float-left mr-1.5 empty:hidden"
            data-order-customer-badge-host
          />
        )}
        {card?.unifiedHeader && typeof name === "string" ? (
          <OperationalSingleLineName name={name} />
        ) : (
          name
        )}
      </span>
      <OrderHeaderPhone />
      <OrderHeaderAddress />
      <OrderHeaderPayment />
      {card?.operationalHeader && (
        <span
          ref={card.setCustomerDebtHost}
          className="col-span-2 empty:hidden"
          data-order-customer-debt-host
        />
      )}
      {modernMetadata && (card?.protocol || hasTime || hasPending) && (
        <span
          data-order-card-meta
          data-order-card-meta-layout={card ? "print" : undefined}
          style={
            inlineAttendant
              ? ({
                  fontSize: `min(var(--order-card-summary-text,var(--catalog-text-sm,15px)), max(11px, calc((100cqi - 110px) / ${Math.max(1, metadataCharacters) * 0.56})))`,
                  "--order-card-meta-text": `min(var(--order-card-summary-text,var(--catalog-text-sm,15px)), max(11px, calc((100cqi - 110px) / ${Math.max(1, metadataCharacters) * 0.56})))`,
                } as CSSProperties)
              : undefined
          }
          className={`${card?.unifiedHeader ? "col-span-2 whitespace-nowrap" : "mt-0.5"} ${card ? "grid" : "flex"} min-h-11 min-w-0 items-center gap-y-0.5 text-[length:var(--order-card-meta-text,var(--catalog-text-sm,15px))] font-semibold leading-tight text-[color:var(--order-card-secondary)]`}
        >
          {(card?.protocol || hasPending) && (
            <span
              data-order-card-protocol
              className={`inline-flex min-w-0 items-center ${protocolDetail ? "flex-wrap gap-x-3 gap-y-1 whitespace-normal" : hasPending ? "flex-wrap gap-1.5" : "shrink-0 whitespace-nowrap"}`}
              style={hasPending || protocolDetail ? { gridColumn: "1 / -2", gridRow: 1 } : undefined}
            >
              {card?.protocol && (
                <span ref={protocolNumber} className="inline-flex min-w-0 items-center whitespace-nowrap">
                  <span
                    ref={card.setPrintHost}
                    data-order-card-print-host
                    className="inline-flex min-w-0 items-center [&:has(button)>[data-order-card-protocol-fallback]]:hidden"
                  >
                    <strong data-order-card-protocol-fallback data-order-feedback-number>
                      Pedido {card.protocol}
                    </strong>
                  </span>
                  {card.cleanTable && protocolSuffix && <> · {protocolSuffix}</>}
                </span>
              )}
              {request?.pending && (
                <OrderRequestPendingButton
                  status={request.pending}
                  disabled={request.disabled}
                  onOpen={() => request.open("active")}
                />
              )}
              {protocolDetail && (
                <span
                  ref={protocolDetailElement}
                  className={`relative inline-flex min-w-0 max-w-full basis-auto items-center font-medium [overflow-wrap:anywhere] ${detailSharesLine ? "before:pointer-events-none before:absolute before:-start-1.5 before:top-1/2 before:h-[1em] before:w-px before:-translate-y-1/2 before:bg-[var(--order-card-divider)]" : ""}`}
                >
                  {protocolDetail}
                </span>
              )}
            </span>
          )}
          {attendant && (
            <span
              data-order-card-operator
              className="flex min-w-0 items-center"
              style={hasPending ? { gridColumn: "1 / 3", gridRow: 2 } : undefined}
            >
              {attendant}
            </span>
          )}
          {hasTime && (
            <span
              data-order-card-timestamp
              className="inline-flex min-w-0 items-center justify-self-end whitespace-nowrap"
              style={hasPending ? { gridRow: 2 } : undefined}
            >
              <OperationalOrderTime
                timestamp={timestamp!}
                timeOnly={Boolean(card && !card.detailsOpen)}
                stackDate={Boolean(card?.detailsOpen)}
              />
            </span>
          )}
          {expansionHost}
        </span>
      )}
      {!modernMetadata && (card?.protocol || hasTime) && (
        <span
          data-order-card-meta
          style={
            inlineAttendant
              ? ({
                  fontSize: `min(var(--order-card-summary-text,var(--catalog-text-sm,15px)), max(11px, calc((100cqi - ${card?.detailsOpen ? 100 : 64}px) / ${Math.max(1, metadataCharacters) * 0.56})))`,
                  "--order-card-meta-text": `min(var(--order-card-summary-text,var(--catalog-text-sm,15px)), max(11px, calc((100cqi - ${card?.detailsOpen ? 100 : 64}px) / ${Math.max(1, metadataCharacters) * 0.56})))`,
                } as CSSProperties)
              : undefined
          }
          className={`${card?.unifiedHeader ? "col-span-2 flex-nowrap whitespace-nowrap" : "mt-0.5 flex-nowrap"} flex min-h-11 min-w-0 items-center gap-y-0.5 text-[length:var(--order-card-meta-text,var(--catalog-text-sm,15px))] font-semibold leading-tight text-[color:var(--order-card-secondary)]`}
        >
          {card?.protocol && (
            <span
              data-order-feedback-number
              className={
                card.cleanTable && !card.detailsOpen
                  ? "min-w-0 break-words"
                  : "shrink-0 whitespace-nowrap"
              }
            >
              {card.cleanTable ? "Pedido #" : "#"}
              {card.protocol}
              {card.cleanTable && protocolSuffix && <> · {protocolSuffix}</>}
            </span>
          )}
          {hasTime && (
            <span
              data-order-card-timestamp
              className={`inline-flex min-w-0 items-center whitespace-nowrap ${inlineAttendant || card?.unifiedHeader ? "flex-1" : "shrink-0"}`}
            >
              {card?.protocol && (
                <span
                  data-order-card-meta-divider
                  aria-hidden="true"
                  className="mx-1.5 inline-block h-[1em] w-px shrink-0 bg-[var(--order-card-divider)]"
                />
              )}
              <span className="shrink-0">
                <OperationalOrderTime
                  timestamp={timestamp!}
                  timeOnly={Boolean(card && !card.detailsOpen)}
                />
              </span>
              {attendant}
              {expansionHost}
            </span>
          )}
          {!hasTime && (
            <>
              {attendant}
              {expansionHost}
            </>
          )}
        </span>
      )}
      {!card?.deliveryFocus && !inlineAttendant && <OrderHeaderAttendant />}
      {!card?.deliveryFocus && <OrderHeaderConference />}
    </span>
  );
}

function OrderHeaderAttendant({ inline = false }: { inline?: boolean }) {
  const card = useOrderCardControls();
  if (!card) return null;
  return (
    <OrderAttendant
      attendant={card.attendant}
      catalogOrigin={card.catalogOrigin}
      compact={card.compact && !card.detailsOpen}
      inline={inline}
      className={
        inline
          ? "min-w-0 flex-1"
          : card.cleanCounter
            ? `col-span-2 ${card.detailsOpen ? "" : "row-start-3"}`
            : card.deliveryAddress
              ? "mt-1"
              : "mt-0.5"
      }
    />
  );
}

function OrderDetailsAudit() {
  const card = useOrderCardControls();
  return (
    <div data-order-details-audit className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 py-1 empty:hidden [&>*]:max-w-full">
      <OrderHeaderConference />
      <OrderAttendant attendant={card?.attendant} label="Atendimento" showLabel />
    </div>
  );
}

/** Compact visual spacing retains a full-size touch target on the phone link. */
function OrderHeaderPhone() {
  const card = useOrderCardControls();
  if (!card?.phone || card.deliveryFocus) return null;
  return (
    <span
      ref={card.setPhoneHost}
      data-order-card-header-phone
      className={`${card.unifiedHeader ? "col-span-2 -my-2" : "-my-1"} flex min-w-0 items-center font-semibold text-[length:var(--catalog-text-sm,15px)] leading-none text-[color:var(--order-card-secondary)] [&:has(button)>[data-order-card-phone-fallback]]:hidden`}
    >
      <span data-order-card-phone-fallback className="min-w-0 max-w-full">
        {operationalWhatsAppHref(card.phone) ? (
          <OperationalOrderPhoneLink phone={card.phone} />
        ) : (
          <span className="inline-flex min-h-11 max-w-full items-center gap-2">
            <Phone aria-hidden="true" className="size-5 shrink-0" />
            <span className="min-w-0 break-words">{card.phone}</span>
          </span>
        )}
      </span>
    </span>
  );
}

function OrderHeaderAddress() {
  const card = useOrderCardControls();
  if (!card?.deliveryAddress || card.deliveryFocus) return null;
  return (
    <span
      data-order-card-header-address
      className={`${card.unifiedHeader ? "col-span-2" : card.phone ? "block" : "block mt-1"} min-w-0 font-medium`}
    >
      <OperationalOrderAddress
        address={card.deliveryAddress}
        compact={!card.detailsOpen}
      />
    </span>
  );
}

function OrderHeaderPayment() {
  const card = useOrderCardControls();
  if (!card?.deliveryPayment || card.deliveryFocus) return null;
  return (
    <span
      data-order-card-header-payment
      className={`${card.unifiedHeader ? "col-span-2" : "block mt-1"} min-w-0 font-medium`}
    >
      <OrderDeliveryPayment
        payment={card.deliveryPayment}
        placement="methods"
      />
    </span>
  );
}

function receivedPaymentLabel(facts: OrderCardSummary | undefined) {
  const payment = facts?.payment;
  const method = payment?.method;
  if (facts?.deliveryPayment?.status === "attention") return "Conferir pagamento";
  if (payment?.onlinePaidAt !== undefined)
    return (payment.balanceCents ?? 0) > 0 ? "Pago online · A receber" : "Pago online";
  if (method === "mixed" || (payment?.portions?.length ?? 0) > 1) return "Pagamento dividido";
  if (!method) return "A definir";
  const label =
    method === "credit" || method === "cartao_credito" ? "Cartão de crédito" :
    method === "debit" || method === "cartao_debito" ? "Cartão de débito" :
    method === "pix" || method === "cash" ? checkoutPaymentLabel(method) :
    method === "dinheiro" ? checkoutPaymentLabel("cash") :
    method;
  if (facts?.deliveryPayment?.status === "paid") return `${label} · Pago`;
  if (payment?.publicCheckout && payment.collectionAt === "delivery") return `${label} · A receber na entrega`;
  if (payment?.collectionAt !== "delivery") return payment?.collectionAt === "counter" ? `${label} · A receber` : label;
  return method === "credit" || method === "debit" || method === "cartao_credito" || method === "cartao_debito"
    ? "Cartão na entrega"
    : `${label} na entrega`;
}

export function OrderFooterLabel({ children }: { children: ReactNode }) {
  return (
    <p className="break-words text-center text-[length:var(--catalog-text-sm,15px)] font-semibold">
      {children}
    </p>
  );
}

// Canonical clickable summary extracted from the approved OrderHistoryPage.
export function OrderSummaryCard(
  props: Omit<Parameters<typeof OrderSummaryCardBody>[0], "requestAccess">,
) {
  return (
    <OrderRequestPlacement identity={props.operational && !props.draft ? props.orderIdentity : undefined}>
      {(requestAccess) =>
        props.compact ? (
          <ResponsiveQueueCard {...props} requestAccess={requestAccess} />
        ) : (
          <OrderSummaryCardBody {...props} requestAccess={requestAccess} />
        )
      }
    </OrderRequestPlacement>
  );
}
function ResponsiveQueueCard(
  props: Parameters<typeof OrderSummaryCardBody>[0],
) {
  const { view } = useOrderQueueLayout();
  return <OrderSummaryCardBody {...props} queueLayout={view} />;
}
function OrderSummaryCardBody({
  requestAccess,
  title,
  compact = false,
  totalCents: providedTotalCents,
  onSelect,
  onNavigate,
  searchStage,
  children,
  expanded,
  actions: providedActions,
  heading,
  headingLeading,
  expandedDestination,
  tools: providedTools,
  secondaryTools: providedSecondaryTools,
  footerAction: providedFooterAction,
  footerIdentity,
  footerLabel,
  footerLabelCollapsedOnly = false,
  footerActionFullWidth = false,
  showCollapsedPrimaryAction = false,
  orderItems,
  operational = false,
  draft = false,
  onResumeDraft,
  readingPriority = "order",
  facts,
  sections,
  protocol,
  paymentControl,
  paymentOpen,
  onPaymentOpenChange,
  queueLayout,
  itemCount,
  attention,
  readyNotice,
  revealDetails = false,
  onDetailsOpenChange,
  orderIdentity,
  accountOpen: providedAccountOpen = false,
  accountActions,
  accountHistory,
  accountTracking,
  accountStatus,
  accountStatusTone,
  counterSheet = false,
  cashClient = false,
  paymentByTotal = false,
  deliveryFocus = false,
  deliveryFinanceSummary = false,
  deliveryStageSummary = false,
  deliveryStageRoute,
  deliveryStageConference,
  deferDeliveryItems = false,
  hideDuplicatePaidBadge = false,
  settlement,
  compactPaymentEditor,
  showOrderItemsLabel = true,
  queueStatus,
  attendant: providedAttendant,
  serviceSummary,
}: {
  requestAccess?: OrderRequestAccess | null;
  title: string;
  accountOpen?: boolean;
  accountActions?: ReactNode;
  accountHistory?: ReactNode;
  accountTracking?: ReactNode;
  accountStatus?: string;
  accountStatusTone?: OrderCardStatusTone;
  counterSheet?: boolean;
  cashClient?: boolean;
  paymentByTotal?: boolean;
  deliveryFocus?: boolean;
  deliveryFinanceSummary?: boolean;
  deliveryStageSummary?: boolean;
  deliveryStageRoute?: ReactNode;
  deliveryStageConference?: (showItemCount: boolean) => ReactNode;
  deferDeliveryItems?: boolean;
  hideDuplicatePaidBadge?: boolean;
  settlement?: { compact?: boolean; paymentMethod?: string; footerContent?: ReactNode };
  compactPaymentEditor?: ReactNode;
  showOrderItemsLabel?: boolean;
  queueStatus?: OperationalQueueStatus;
  attendant?: OrderCardSummary["attendant"];
  serviceSummary?: OrderCardSummary["service"];
  orderIdentity?: string;
  totalCents?: number;
  onSelect?: () => void;
  onNavigate?: () => void;
  searchStage?: ReactNode;
  children?: ReactNode;
  expanded?: boolean;
  expandedContent?: ReactNode;
  progress?: ReactNode;
  expandedProgress?: ReactNode;
  actions?: ReactNode;
  heading?: ReactNode;
  headingLeading?: ReactNode;
  expandedDestination?: ReactNode;
  tools?: ReactNode;
  secondaryTools?: ReactNode;
  contact?: ReactNode;
  footerAction?: ReactNode;
  footerIdentity?: ReactNode;
  footerLabel?: string;
  footerLabelCollapsedOnly?: boolean;
  footerActionFullWidth?: boolean;
  showCollapsedPrimaryAction?: boolean;
  orderItems?: ReactNode;
  operational?: boolean;
  draft?: boolean;
  onResumeDraft?: () => void;
  readingPriority?: "order" | "payment";
  facts?: OrderCardSummary;
  sections?: ReactNode;
  protocol?: string | number;
  paymentOpen?: boolean;
  onPaymentOpenChange?: (open: boolean) => void;
  compact?: boolean;
  queueLayout?: OrderQueueView;
  itemCount?: number;
  attention?: ReactNode;
  readyNotice?: ReactNode;
  revealDetails?: boolean;
  onDetailsOpenChange?: (open: boolean) => void;
  paymentControl?:
    ReactNode | ((onBusyChange: (busy: boolean) => void) => ReactNode);
}) {
  const draftSummary = operational && draft;
  const cleanCounter = operational && counterSheet && !draftSummary;
  const [counterPaymentOpen, setCounterPaymentOpen] = useState(false);
  const [directActions, setDirectActions] = useState<CardControls["directActions"]>({});
  const registerDirectAction = useCallback((action: OrderCardDirectAction) => {
    setDirectActions(current => ({ ...current, [action]: (current[action] ?? 0) + 1 }));
    return () => setDirectActions(current => ({ ...current, [action]: (current[action] ?? 1) - 1 }));
  }, []);
  const totalCents =
    facts?.charges?.interestCents &&
    facts.charges.totalCents - facts.charges.interestCents ===
      providedTotalCents
      ? facts.charges.totalCents
      : providedTotalCents;
  const [financialSummary, setFinancialSummary] =
    useState<PartialOrderFinancialSummary | null>(null);
  const [liveDeliveryPayment, setLiveDeliveryPayment] = useState<
    OrderCardSummary["deliveryPayment"] | null
  >(null);
  const setDeliveryPayment = useCallback(
    (next: OrderCardSummary["deliveryPayment"] | null) => {
      setLiveDeliveryPayment((current) =>
        JSON.stringify(current) === JSON.stringify(next) ? current : next,
      );
    },
    [],
  );
  const [localPaymentOpen, setLocalPaymentOpen] = useState(false);
  const [counterPaymentStatusHost, setCounterPaymentStatusHost] =
    useState<HTMLSpanElement | null>(null);
  const [paidPaymentStatusHost, setPaidPaymentStatusHost] =
    useState<HTMLSpanElement | null>(null);
  const accountOpen = providedAccountOpen && !draftSummary;
  const unifiedHeader = operational && !draftSummary && !accountOpen;
  const actions = draftSummary ? undefined : providedActions ?? (
    requestAccess?.hasResolved ? (
      <OperationalActionsMenu title="Ações do pedido" orientation="vertical" closeOnAction>
        <OrderRequestHistoryButton
          onOpen={() => requestAccess.open("closed")}
          disabled={requestAccess.disabled}
        />
      </OperationalActionsMenu>
    ) : undefined
  );
  const tools = draftSummary ? undefined : providedTools;
  const secondaryTools = draftSummary ? undefined : providedSecondaryTools;
  const footerAction = draftSummary ? undefined : providedFooterAction;
  const [paymentBusy, setPaymentBusy] = useState(false);
  const cleanReception = useReceptionQueuePresentation() && operational;
  const mobileReceived = useMobileReceivedSummary();
  const mobilePreparing = useMobilePreparingSummary();
  const mobileReady = useMobileReadySummary();
  const receivedDestination = facts?.charges?.delivery ?? Boolean(facts?.deliveryAddress || facts?.deliveryPayment);
  const receivedWork = useReceivedDelivery(cleanReception && unifiedHeader && receivedDestination ? orderIdentity : undefined);
  const receivedDeliveryActions = Boolean(receivedWork && footerAction);
  const receivedDeliverySummary = mobileReceived && receivedDeliveryActions && cleanCounter;
  const [receivedCorrectionOpen, setReceivedCorrectionOpen] = useState(false);
  const preparingWork = usePreparingDelivery(cleanReception && unifiedHeader && receivedDestination && footerAction ? orderIdentity : undefined);
  const preparingDeliveryActions = Boolean(preparingWork);
  const preparingDeliverySummary = mobilePreparing && preparingDeliveryActions && cleanCounter && !deliveryFocus;
  const [preparingCorrectionOpen, setPreparingCorrectionOpen] = useState(false);
  const readySummary = mobileReady && cleanReception && cleanCounter && unifiedHeader && !deliveryFocus && Boolean(orderIdentity);
  // Prontos shares the approved preparation layout; its workflow remains handoff.
  const preparingSummary = deliveryStageSummary || receivedDeliverySummary || (mobilePreparing || mobileReady) && cleanReception && cleanCounter && unifiedHeader && !deliveryFocus && Boolean(orderIdentity);
  const receivedSource = mobileReceived && cleanReception && unifiedHeader && orderIdentity
    ? facts?.catalogOrigin || orderIdentity.startsWith("catalog:") ? "Cardápio" : "PDV"
    : undefined;
  const cleanTable =
    (useTableQueuePresentation() || accountOpen) && operational;
  const flatSummary = cleanReception || cleanTable || cleanCounter || cashClient;
  const inDeliveryQueue = useContext(DeliveryOrderFooterScope);
  const readyDelivery = useContext(ReadyDeliveryScope);
  const deliveryActionFooter =
    inDeliveryQueue && cleanReception && unifiedHeader && Boolean(orderIdentity) && !onNavigate;
  const readyDeliveryActions = readyDelivery && deliveryActionFooter && Boolean(footerAction);
  const deliveryWork = useDeliveryOrderPendencies(deliveryActionFooter ? orderIdentity : undefined);
  const legacyCorrection = useAdministrativeOrderCorrection(deliveryActionFooter && !readyDelivery && !deliveryWork ? orderIdentity : undefined);
  const preparingProblemIds = new Set(preparingWork?.summary?.ids);
  const stageBalance = (liveDeliveryPayment ?? facts?.deliveryPayment)?.balanceCents ?? facts?.payment?.balanceCents;
  const pendingItems = deliveryWork?.items.filter(item => !preparingProblemIds.has(item.key) &&
    !(deliveryStageSummary && item.status === "delivery_receipt_pending" && !(typeof stageBalance === "number" && stageBalance > 0))) ?? [];
  const [deliveryItemsOpen, setDeliveryItemsOpen] = useState(false);
  const deliveryStageHasCorrection = deliveryStageSummary && Boolean(legacyCorrection || pendingItems.some((entry) =>
    isReadyCorrection(entry) ||
    entry.source === "delivery_pending" && entry.status === "dispatch_issue" ||
    entry.source === "fulfillment" && entry.status === "reconference",
  ));
  const preparingHasOccurrences = Boolean(preparingWork?.summary?.count);
  const preparingCanCorrect = preparingWork?.summary?.actionable === true;
  const receivedHasOccurrences = Boolean(receivedWork?.summary?.count);
  const receivedCanCorrect = receivedWork?.summary?.actionable === true;
  const receivedBlocked = receivedHasOccurrences || (receivedDeliveryActions && pendingItems.length > 0);
  const readyCorrections = readyDelivery ? pendingItems.filter(isReadyCorrection) : [];
  const [itemEditorKey, editItem] = useState<string | null>(null);
  const {
    rootRef,
    revealPrimaryAction,
    revealHeading,
    captureItemRemoval,
    cancelReveal,
  } = useOrderActionReveal();
  const [addItemsHost, setAddItemsHost] = useState<HTMLDivElement | null>(null);
  const [nativePrimaryActionHost, setNativePrimaryActionHost] =
    useState<HTMLDivElement | null>(null);
  const [readyReleaseSupportHost, setReadyReleaseSupportHost] = useState<HTMLDivElement | null>(null);
  const [readyReleaseCompactHost, setReadyReleaseCompactHost] = useState<HTMLDivElement | null>(null);
  const [conferenceSupportHost, setConferenceSupportHost] =
    useState<HTMLDivElement | null>(null);
  const [historyActionHost, setHistoryActionHost] =
    useState<HTMLDivElement | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsHost, setDetailsHost] = useState<HTMLDivElement | null>(null);
  const [metadataToggleHost, setMetadataToggleHost] =
    useState<HTMLSpanElement | null>(null);
  const [timingHost, setTimingHost] = useState<HTMLSpanElement | null>(null);
  const [printHost, setPrintHost] = useState<HTMLSpanElement | null>(null);
  const [customerBadgeHost, setCustomerBadgeHost] =
    useState<HTMLSpanElement | null>(null);
  const [customerDebtHost, setCustomerDebtHost] =
    useState<HTMLSpanElement | null>(null);
  const expansionControl = useRef<HTMLButtonElement | null>(null);
  const restoreExpansionFocus = useRef(false);
  const [returnHost, setReturnHost] = useState<HTMLSpanElement | null>(null);
  const [contactHost, setContactHost] = useState<HTMLSpanElement | null>(null);
  const [preparationAssignmentHost, setPreparationAssignmentHost] = useState<HTMLSpanElement | null>(null);
  const [preparationProgressHost, setPreparationProgressHost] = useState<HTMLSpanElement | null>(null);
  const [phoneHost, setPhoneHost] = useState<HTMLSpanElement | null>(null);
  const [contactVisible, setContactVisible] = useState(false);
  const [historyHost, setHistoryHost] = useState<HTMLDivElement | null>(null);
  const [accountActionsHost, setAccountActionsHost] =
    useState<HTMLDivElement | null>(null);
  const detailsId = useId();
  const queueCard = useOrderQueueCard(
    orderIdentity,
    operational ? facts?.journeyStage : undefined,
  );
  const searchMatch = useSearchOrderMatch(orderIdentity) && !draftSummary;
  useEffect(() => {
    if (cleanCounter || cashClient) setDetailsOpen(revealDetails || searchMatch);
    else if ((revealDetails || searchMatch) && !draftSummary)
      setDetailsOpen(true);
  }, [revealDetails, draftSummary, cleanCounter, cashClient, searchMatch]);
  const number =
    protocol === undefined
      ? undefined
      : String(protocol).replace(/^(?:Pedido\s+)?#/, "");
  const grid = queueLayout === "grid";
  const gridSummary = grid && (draftSummary || !detailsOpen) && !accountOpen;
  const showBody =
    !draftSummary &&
    (accountOpen || (flatSummary ? detailsOpen : !grid || detailsOpen));
  const inlineCorrection = readyDeliveryActions && showBody && readyCorrections.length > 0 && deliveryWork;
  const preparingCorrections = preparingDeliverySummary && !preparingHasOccurrences ? pendingItems.filter(isReadyCorrection) : [];
  const externalPending = pendingItems.some((entry) => entry.canAct || entry.canCorrect)
    ? undefined : pendingItems.find((entry) =>
      (entry.canAct === false || !entry.recipient) &&
      (entry.responsibleName || entry.responsibleSectorLabel));
  const inlinePreparingCorrection = showBody && preparingCorrections.length > 0 && deliveryWork;
  const footerItems = inlineCorrection || inlinePreparingCorrection ? pendingItems.filter((entry) => !isReadyCorrection(entry)) : pendingItems;
  const footerCorrectionPulse = deliveryStageHasCorrection || (!inlineCorrection && readyCorrections.length > 0) ||
    (!inlinePreparingCorrection && preparingCorrections.length > 0);
  const deliveryAction = deliveryWork && footerItems.length
    ? {
        label: deliveryStageHasCorrection || footerItems.length === 1 && footerCorrectionPulse ? "Corrigir"
          : footerItems.length === 1 ? deliveryPendingAction(footerItems[0]) : `Ver pendências (${footerItems.length})`,
        open: () => deliveryWork.open(footerItems),
      }
    : legacyCorrection ? { label: "Corrigir", open: legacyCorrection } : undefined;
  const deliveryActionButton = (label: string, open: () => void, pulse = false) => {
    const compact = pulse && (readySummary || receivedDeliverySummary || preparingDeliverySummary || deliveryStageSummary) && !showBody;
    return (
      <Button
        type="button"
        variant={compact ? "contextualInset" : "contextual"}
        data-delivery-correction-action
        data-operational-guide-unit="matriz"
        data-operational-guide-step={pulse && !externalPending ? 5 : undefined}
        data-ready-correction-pulse={pulse || undefined}
        data-ready-correction-compact={compact || undefined}
        aria-label={`${label} ${label === "Corrigir" ? "pedido " : "· pedido "}${number ? `#${number}` : title}`}
        disabled={paymentBusy}
        onClick={() => {
          open();
        }}
      >
        {label}
      </Button>
    );
  };
  const preparingCorrectionButton = () => deliveryActionButton(
    preparingCanCorrect ? "Corrigir" : "Ver pendência",
    () => setPreparingCorrectionOpen(true),
    preparingCanCorrect,
  );
  const phone =
    operational && showBody ? facts?.phone?.trim() || undefined : undefined;
  const headerWhatsApp =
    operational &&
    !deliveryFocus &&
    (!showBody || preparingSummary) &&
    !draftSummary &&
    (cleanReception || facts?.deliveryAddress || facts?.deliveryPayment)
      ? operationalWhatsAppHref(facts?.phone)
      : null;
  const headerContact = (
    <>
      <span
        ref={setContactHost}
        data-order-card-contact-host
        hidden={Boolean(headerWhatsApp)}
        className={headerWhatsApp ? "hidden" : "contents"}
      />
      {headerWhatsApp && <OperationalOrderWhatsApp href={headerWhatsApp} />}
    </>
  );
  const compactSettlement = Boolean(settlement?.compact);
  const resolvedHeading =
    compactSettlement || (isValidElement(heading) && heading.type === OperationalOrderHeading) ? (
      heading ?? title
    ) : (
      <>
        {heading ?? title}
        {requestAccess?.pending && (
          <OrderRequestPendingButton
            status={requestAccess.pending}
            disabled={requestAccess.disabled}
            onOpen={() => requestAccess.open("active")}
          />
        )}
        <OrderHeaderPhone />
        <OrderHeaderAddress />
        <OrderHeaderPayment />
        <OrderHeaderAttendant />
        <OrderHeaderConference />
      </>
    );
  const searchArrival = useOrderSearchArrival(
    rootRef,
    searchMatch && showBody,
    orderIdentity,
  );
  useEffect(() => {
    if (!showBody) cancelReveal();
  }, [showBody, cancelReveal]);
  useEffect(() => {
    if (cleanCounter && revealDetails && showBody) revealHeading();
  }, [cleanCounter, revealDetails, showBody, revealHeading]);
  const compactCounter = unifiedHeader && !showBody;
  const factualPayment = facts?.payment;
  const queuePartial =
    operational &&
    !draftSummary &&
    totalCents !== undefined &&
    (factualPayment?.receivedCents ?? 0) > 0 &&
    (factualPayment?.balanceCents ?? 0) > 0 &&
    factualPayment!.receivedCents! + factualPayment!.balanceCents! ===
      totalCents
      ? {
          totalCents,
          receivedCents: factualPayment!.receivedCents!,
          balanceCents: factualPayment!.balanceCents!,
        }
      : null;
  const coherentSummary = financialSummary ?? queuePartial;
  const resolvedPartial =
    coherentSummary?.totalCents === totalCents ? coherentSummary : null;
  const partialSummary = !showBody ? resolvedPartial : null;

  const headerExpansionAvailable =
    operational && !draftSummary && !accountOpen && (flatSummary || grid) && !deliveryActionFooter;
  const expansionInHeading =
    headerExpansionAvailable && !compactSettlement && showBody && metadataToggleHost !== null;
  useLayoutEffect(() => {
    if (
      restoreExpansionFocus.current &&
      expansionControl.current &&
      !expansionControl.current.disabled
    ) {
      expansionControl.current.focus({ preventScroll: true });
      restoreExpansionFocus.current = false;
    }
  }, [showBody, metadataToggleHost]);
  const visibleFooterLabel =
    (draftSummary && footerLabel === "Rascunho") ||
    (footerLabelCollapsedOnly && showBody)
      ? undefined
      : footerLabel;
  const count = itemCount ?? facts?.itemCount;
  const detailsAudit = compactSettlement || deliveryFinanceSummary || deliveryStageSummary;
  const summaryLabel = draftSummary
    ? "Rascunho"
    : count === undefined
      ? null
      : formatItemCount(count);
  const summaryLabelTone = draftSummary
    ? "text-[#85571a] dark:text-[#ebbd78]"
    : "text-[color:var(--order-card-secondary)]";
  const summaryContent = summaryLabel;
  const partialCountRow = !paymentByTotal && partialSummary && summaryLabel && (
    <span
      data-order-card-item-total
      className="flex min-w-0 w-full items-center justify-between gap-1 text-[length:var(--order-card-summary-text,var(--catalog-text-sm,13px))] font-semibold leading-tight tabular-nums"
      style={{
        minHeight: cleanCounter
          ? "var(--catalog-reading-leading,21px)"
          : "calc(var(--catalog-text-sm,13px) * 1.5)",
      }}
    >
      <span data-order-card-count className="whitespace-nowrap">
        {summaryContent}
      </span>
      <span
        data-order-card-item-total-divider
        aria-hidden="true"
        className="h-[1em] w-px shrink-0 bg-[var(--order-card-divider)]"
      />
      <strong className="ml-auto whitespace-nowrap text-right font-bold">
        {formatCheckoutMoney(partialSummary.totalCents)}
      </strong>
    </span>
  );
  const summaryReadingSize = showBody
    ? "var(--catalog-reading-text,17px)"
    : cleanCounter
      ? "var(--catalog-reading-text,14px)"
      : "var(--catalog-text-sm,13px)";
  const summaryTextSize = partialSummary
    ? `min(${summaryReadingSize}, calc((100cqi - 14px) / ${(String(summaryLabel).length + formatCheckoutMoney(partialSummary.totalCents).length) * 0.55}))`
    : summaryReadingSize;
  const fullWidthAction = footerActionFullWidth && Boolean(footerAction);
  const toggleExpansion = (event: MouseEvent<HTMLButtonElement>) => {
    if (onNavigate) {
      onNavigate();
      return;
    }
    restoreExpansionFocus.current =
      document.activeElement === event.currentTarget;
    const next = !detailsOpen;
    setDetailsOpen(next);
    onDetailsOpenChange?.(next);
    if (next && operational) revealHeading();
    else cancelReveal();
  };
  const expansionToggle =
    !draftSummary && !accountOpen && (flatSummary || grid) ? (
      <Button
        ref={expansionControl}
        type="button"
        size="default"
        variant={
          operational || expansionInHeading || cleanCounter || partialSummary
            ? "ghost"
            : "contextual"
        }
        className={
          compactSettlement
            ? "min-h-11 shrink-0 gap-1 px-2 font-semibold text-[length:var(--catalog-text-sm,13px)]"
            : deliveryActionFooter
            ? "min-h-11 w-auto shrink-0 gap-1 px-1 font-semibold text-[length:var(--catalog-text-sm,13px)]"
            : receivedSource
            ? "flex min-h-11 w-full justify-between px-0 font-semibold text-foreground"
            : operational || expansionInHeading || cleanCounter || partialSummary
            ? `${orderCardIconControlClassName} w-auto ${operational ? "gap-0 p-0" : "gap-1 px-1"} rounded-xl font-semibold text-[color:var(--order-card-secondary)] text-[length:var(--catalog-text-sm,13px)] ${operational && !onNavigate ? (detailsOpen ? "[--order-expander-color:#4d5637] dark:[--order-expander-color:#d4deb7]" : "[--order-expander-color:#a93e22] dark:[--order-expander-color:#ffb08a]") : ""}`
            : "min-h-11 w-auto shrink-0 gap-1 rounded-xl px-1 font-semibold text-[length:var(--catalog-text-sm,13px)]"
        }
        data-order-card-expansion-control
        style={
          operational && !compactSettlement && !receivedSource && !deliveryActionFooter
            ? {
                color: onNavigate
                  ? "var(--order-card-secondary)"
                  : "var(--order-expander-color)",
              }
            : undefined
        }
        data-order-card-heading-expansion={expansionInHeading || undefined}
        aria-label={compactSettlement ? `Detalhes do pedido ${number ? `#${number}` : title}` : deliveryActionFooter
          ? `${detailsOpen ? "Ver menos" : "Ver mais"} do pedido ${number ? `#${number}` : title}`
          : `${onNavigate ? "Abrir" : detailsOpen ? "Recolher" : "Expandir"} pedido ${number ? `#${number}` : title}`}
        aria-expanded={onNavigate ? undefined : detailsOpen}
        aria-controls={onNavigate ? undefined : detailsId}
        disabled={paymentBusy}
        onClick={toggleExpansion}
      >
        <span>
          {compactSettlement ? "Detalhes" : onNavigate ? "Ver pedido" : receivedSource && !deliveryActionFooter
            ? (detailsOpen ? "Recolher itens" : "Ver itens") : detailsOpen ? "Ver menos" : "Ver mais"}
        </span>
        <span
          data-order-card-expansion-icon
          className={operational ? orderCardIconSlotClassName : "contents"}
        >
          {onNavigate || (cleanTable && !detailsOpen) ? (
            <ChevronRightIcon
              aria-hidden="true"
              className="size-5"
              strokeWidth={operational ? orderCardIconStrokeWidth : 2}
            />
          ) : (
            <ChevronDown
              aria-hidden="true"
              className={`size-5 ${detailsOpen ? "rotate-180" : ""}`}
              strokeWidth={operational ? orderCardIconStrokeWidth : 2}
            />
          )}
        </span>
      </Button>
    ) : null;
  const detailsToggle = deliveryActionFooter ? null : draftSummary ? (
    <div
      data-order-card-navigation
      className="grid min-w-0 grid-cols-1 gap-1 p-1"
    >
      <Button
        type="button"
        variant="contextual"
        className="h-11 w-full rounded-lg"
        title="Retomar pedido"
        aria-label={`Retomar pedido ${number ? `#${number}` : title}`}
        disabled={paymentBusy || !onResumeDraft}
        onClick={onResumeDraft}
      >
        <ArrowRight aria-hidden="true" className="size-5" />
      </Button>
    </div>
  ) : accountOpen ? null : flatSummary ? (
    expansionInHeading ? null : (
      expansionToggle
    )
  ) : grid || operational ? (
    <div
      data-order-card-navigation
      className={
        operational
          ? `grid min-w-0 grid-cols-1 gap-1 p-1 [&:not(:has(button))]:hidden [&_button]:w-full [&_button]:rounded-lg ${grid ? "[&:has([data-order-card-return-host]>button)]:grid-cols-2" : ""}`
          : "ml-auto flex shrink-0 items-center gap-1"
      }
    >
      <span
        ref={setReturnHost}
        data-order-card-return-host
        className="contents"
      />
      {!expansionInHeading && expansionToggle}
    </div>
  ) : null;
  const deliveryMethods = operational
    ? (liveDeliveryPayment ?? facts?.deliveryPayment)
    : undefined;
  const focusedDeliveryPayment =
    deliveryFocus &&
    deliveryMethods &&
    deliveryMethods.totalCents === totalCents &&
    deliveryMethods.status !== "attention"
      ? deliveryMethods
      : null;
  const expandedSettlement = showBody ? settlement : undefined;
  const hidePaidBadge =
    focusedDeliveryPayment?.status === "paid" &&
    (expandedSettlement || (hideDuplicatePaidBadge && !showBody));
  const controls = {
    operationalHeader: operational && !draftSummary,
    requestAccess,
    unifiedHeader,
    deliveryFocus,
    deliveryStageSummary,
    deliveryStageHasCorrection,
    deferDeliveryItems,
    expandedSettlement: Boolean(expandedSettlement || compactSettlement),
    compactSettlement,
    settlementPaymentInFinance: Boolean(
      focusedDeliveryPayment && expandedSettlement?.paymentMethod,
    ),
    deliveryOrder: Boolean(
      operational && (facts?.deliveryAddress || facts?.deliveryPayment),
    ),
    deliveryAddressProvided: Boolean(
      operational && showBody && facts?.deliveryAddress,
    ),
    deliveryAddress: operational ? facts?.deliveryAddress : undefined,
    deliveryPayment: showBody ? deliveryMethods : undefined,
    setDeliveryPayment,
    hasHeaderActions: Boolean(actions),
    revealPrimaryAction,
    revealHeading,
    closePaymentSection: () => {
      setLocalPaymentOpen(false);
      onPaymentOpenChange?.(false);
    },
    captureItemRemoval,
    accountOpen,
    accountHistory,
    accountTracking,
    accountActionsHost,
    cleanReception,
    cleanTable,
    cleanCounter,
    receivedSource,
    receivedDeliverySummary,
    receivedDeliveryActions,
    receivedPreparationBlocked: receivedBlocked,
    preparingSummary,
    preparingDeliverySummary,
    preparingDeliveryActions,
    readySummary,
    readyStatus: readySummary ? attention : undefined,
    preparingContact: preparingSummary ? headerContact : undefined,
    preparationAssignmentHost,
    preparationProgressHost,
    showReceivedWait: showCollapsedPrimaryAction,
    counterPaymentOpen,
    setCounterPaymentOpen,
    paymentAvailable: Boolean(paymentControl),
    directActions,
    registerDirectAction,
    setOperationBusy: setPaymentBusy,
    counterPaymentStatusHost,
    paidPaymentStatusHost,
    financialSummary: resolvedPartial,
    setFinancialSummary,
    compactCounterHeader: compactCounter,
    accountStatus,
    itemEditorKey,
    editItem,
    addItemsHost,
    nativePrimaryActionHost,
    readyDeliveryActions,
    readyReleaseCompactHost,
    readyReleaseSupportHost,
    readyDeliveryHasPending: readyDelivery && pendingItems.length > 0,
    conferenceSupportHost,
    historyActionHost,
    secondaryTools: accountOpen ? (
      <>
        {secondaryTools}
        {tools}
      </>
    ) : (
      secondaryTools
    ),
    compact: grid || flatSummary,
    detailsOpen: showBody,
    headerExpansionAvailable,
    setMetadataToggleHost,
    timingHost,
    setTimingHost,
    printHost,
    setPrintHost,
    customerBadgeHost,
    setCustomerBadgeHost,
    customerDebtHost,
    setCustomerDebtHost,
    queueLayout,
    queueStatus,
    retainDetails: () => setDetailsOpen(true),
    returnToSummary: () => {
      cancelReveal();
      setDetailsOpen(false);
      onDetailsOpenChange?.(false);
    },
    protocol: number,
    submittedAt: operational ? facts?.submittedAt : undefined,
    itemCount: count,
    detailsHost,
    returnHost,
    contactHost,
    phone,
    conference: operational ? facts?.conference : undefined,
    attendant: operational
      ? (facts?.attendant ?? providedAttendant)
      : undefined,
    service:
      operational && !draftSummary
        ? (facts?.service ?? serviceSummary)
        : undefined,
    serviceIdentity: orderIdentity,
    catalogOrigin: operational ? facts?.catalogOrigin : undefined,
    phoneHost,
    setPhoneHost,
    contactVisible,
    setContactVisible,
    historyHost,
    setHistoryHost,
  };
  const renderAmount = (cents: number, measure = false) => (
    <strong
      aria-hidden={measure || undefined}
      data-order-card-total={
        !measure && !cleanCounter && !accountOpen ? true : undefined
      }
      className={`min-w-0 ${gridSummary || compactCounter ? "whitespace-nowrap" : "break-words"} ${preparingSummary ? "font-bold tabular-nums text-[length:calc(15px*var(--catalog-text-scale,1))]" : catalogOrderMoneyClassName}`}
      style={
        preparingSummary ? undefined : partialSummary && !measure
          ? {
              fontSize: `min(var(--catalog-order-money), calc(22px * var(--catalog-text-scale,1)), calc((100cqi - 32px) / ${Math.max(8, formatCheckoutMoney(cents).length) * 0.55}))`,
            }
          : compactCounter
            ? {
                fontSize: `min(var(--catalog-order-money), calc((100cqi - 52px) / ${Math.max(9, formatCheckoutMoney(cents).length) * 0.58}))`,
              }
            : gridSummary
              ? {
                  fontSize: `min(var(--catalog-order-money), calc((100cqi - 16px) / ${formatCheckoutMoney(cents).length * 0.65}))`,
                }
              : undefined
      }
    >
      {measure ? "\u200b" : formatCheckoutMoney(cents)}
    </strong>
  );
  const total = totalCents === undefined ? null : renderAmount(totalCents);
  const totalWithPayment =
    paymentByTotal && total && !preparingSummary ? (
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
        {total}
        <span ref={setPaidPaymentStatusHost} className="contents" />
      </span>
    ) : (
      total
    );
  const charges = operational ? facts?.charges : undefined;
  const preparingPaidPix = preparingSummary && deliveryMethods?.status === "paid" &&
    deliveryMethods.totalCents === totalCents && deliveryMethods.received.length > 0 &&
    deliveryMethods.received.every(({ method }) => method === "pix");
  const paymentComplete = isOrderPaymentComplete(
    factualPayment,
    deliveryMethods,
  );
  const currentDeliveryMethods = deliveryMethods?.totalCents === totalCents ? deliveryMethods : undefined;
  const settlementBalance = currentDeliveryMethods?.balanceCents ?? factualPayment?.balanceCents;
  const settlementPaid = (!deliveryMethods || currentDeliveryMethods) && (paymentComplete ||
    (!deliveryMethods && factualPayment?.onlinePaidAt !== undefined && (settlementBalance ?? 0) === 0));
  const settlementFinancialLabel = settlementPaid ? "Pago" :
    settlementBalance !== undefined && settlementBalance < 0 ? "A devolver" :
    (settlementBalance ?? 0) > 0 ? "A receber" : "Total";
  const settlementAmount = settlementPaid || settlementFinancialLabel === "Total"
    ? totalCents
    : Math.abs(settlementBalance ?? 0);
  const settlementMethod = compactSettlement && (settlementPaid || settlementFinancialLabel === "A receber") &&
    (!deliveryMethods || currentDeliveryMethods)
    ? deliveryFinanceMethodLabel(currentDeliveryMethods, factualPayment, Boolean(settlementPaid))
    : undefined;
  const deliveryStageFinance = deliveryStageSummary || deliveryFinanceSummary ? (
    <DeliveryStageFinance payment={deliveryMethods} preference={factualPayment} charges={charges}
      totalCents={totalCents} compact={!showBody}
      compactPaymentEditor={compactPaymentEditor} showCashAmounts={deliveryStageSummary} />
  ) : null;
  const focusedPayment = deliveryFinanceSummary && !deliveryStageSummary ? (
    <div className={`min-w-0 rounded-lg bg-[#eaf6f8] p-2.5 dark:bg-[#203740] ${catalogReadingTextClassName}`}>
      {deliveryStageFinance}
    </div>
  ) : focusedDeliveryPayment ? (
    <OrderDeliveryPayment
      payment={focusedDeliveryPayment}
      placement="deliveryFocus"
      charges={charges}
      compact={!showBody}
      compactPaymentEditor={compactPaymentEditor}
      settlement={expandedSettlement}
    />
  ) : null;
  const compactTotal = partialSummary ? (
    <OrderCardFinancialSummary
      summary={partialSummary}
      balanceAction={detailsToggle}
      receivedWithTotal={paymentByTotal}
    >
      {renderAmount(partialSummary.balanceCents)}
    </OrderCardFinancialSummary>
  ) : (
    totalWithPayment
  );
  const paymentFirst = readingPriority === "payment";
  const resolvedPaymentControl =
    typeof paymentControl === "function"
      ? paymentControl(setPaymentBusy)
      : paymentControl;
  const orderFacts = (
    <OperationalOrderFacts
      facts={
        operational && facts
          ? {
              ...facts,
              phone: undefined,
              ...(compactSettlement && { deliveryAddress: undefined }),
              payment: cleanCounter ? undefined : facts.payment,
            }
          : facts
      }
      paymentFirst={paymentFirst}
      paymentOpen={paymentOpen ?? localPaymentOpen}
      onPaymentOpenChange={(next) => {
        setLocalPaymentOpen(next);
        onPaymentOpenChange?.(next);
      }}
      paymentControl={cleanCounter ? undefined : resolvedPaymentControl}
      financialSummaryProvided={showBody && Boolean(resolvedPartial)}
      deliverySummaryProvided={Boolean(
        operational && showBody && facts?.deliveryPayment,
      )}
      compact={cleanCounter}
    />
  );
  const markedOrderItems = deliveryStageSummary ? null : orderItems ? (
    <>
      {operational && !draftSummary && !deferDeliveryItems && (count ?? 1) > 0 &&
        (showOrderItemsLabel ? (
          <div data-preparing-items-header={preparingSummary || undefined} className="mb-1 flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[length:var(--catalog-text-sm,13px)] font-semibold text-[color:var(--order-card-secondary)]">
            {readySummary ? <span data-ready-conference-host className="min-w-0">{attention}</span> : <div data-preparing-items-label={preparingSummary || undefined} className={preparingSummary ? "min-w-0" : "contents"}>
              {!preparingDeliverySummary &&
              <h4 data-order-card-items-marker className="flex min-w-0 items-center gap-1.5">
                {!receivedDeliverySummary && <ClipboardList className="size-4 shrink-0" aria-hidden="true" />}
                <span className="min-w-0 break-words">Itens do pedido{detailsAudit && summaryLabel && ` · ${summaryLabel}`}</span>
              </h4>}
              {preparingSummary && <span ref={setPreparationProgressHost} data-preparing-progress-host className="block empty:hidden" />}
            </div>}
            {receivedDeliverySummary && summaryLabel && <span className="ml-auto">{summaryLabel}</span>}
            {preparingSummary && !receivedDeliverySummary && <span ref={setPreparationAssignmentHost} data-preparing-assignment-host className="ml-auto min-w-0 max-w-full empty:hidden" />}
          </div>
        ) : (
          <span
            data-order-card-items-marker
            aria-hidden="true"
            className="mb-2 inline-flex size-5 items-center justify-center text-[color:var(--order-card-secondary)]"
          >
            <ClipboardList className="size-5" />
          </span>
        ))}
      {orderItems}
    </>
  ) : (
    orderItems
  );
  const body = (
    <>
      <div ref={setDetailsHost} />
      {orderFacts}
      <div className={`min-w-0 break-words ${catalogReadingTextClassName}`}>
        {children}
      </div>
      {markedOrderItems}
      {sections}
    </>
  );
  const separateItemsFromTotal =
    operational &&
    showBody &&
    !paymentFirst &&
    !deferDeliveryItems &&
    Boolean(orderItems) &&
    (count ?? 1) > 0;
  const compactDeliveryItemLabel =
    paymentByTotal &&
    !paymentComplete &&
    !showBody &&
    !focusedPayment &&
    charges?.delivery &&
    charges.deliveryKnown &&
    charges.consistent
      ? (summaryLabel ?? undefined)
      : undefined;
  const hasDeliveryCharge = Boolean(
    charges?.delivery || charges?.deliveryCents,
  );
  const preparationAmounts = preparingSummary && (charges || total) ? (
    <div data-order-card-total data-preparing-order-amounts className="min-w-0 space-y-0.5 border-t pt-1.5 text-[length:calc(12px*var(--catalog-text-scale,1))] leading-snug">
      {preparingDeliverySummary && !showBody && <div data-ready-collapsed-conference>
        <span ref={setPreparationProgressHost} className="block empty:hidden" />
      </div>}
      {receivedDeliverySummary && !showBody && <div data-received-status className="flex items-center justify-between gap-1">
        <span>{receivedBlocked ? "Pendência registrada" : "Aguardando aceite"}</span>
        {summaryLabel && <strong>{summaryLabel}</strong>}
      </div>}
      <OrderFinancialBreakdown charges={charges} itemized />
      {resolvedPartial && (showBody || deliveryMethods?.status !== "partial" ||
        deliveryMethods.totalCents !== totalCents || deliveryMethods.remaining.length === 0) ? (
        <OrderCardFinancialSummary summary={resolvedPartial} expanded>
          {renderAmount(resolvedPartial.balanceCents)}
        </OrderCardFinancialSummary>
      ) : total && (
        <div className="flex min-w-0 items-baseline justify-between gap-2 font-bold tabular-nums">
          <span>Total</span>
          {totalWithPayment}
        </div>
      )}
    </div>
  ) : null;
  const footerTotal = focusedPayment || (total && (
    <div
      data-order-card-total
      data-order-card-total-divider={separateItemsFromTotal || undefined}
      className={`flex min-w-0 items-baseline justify-between gap-3 ${hasDeliveryCharge ? "flex-wrap" : ""} ${separateItemsFromTotal ? `${!flatSummary && grid ? "mt-2" : "mt-4"} border-t border-[var(--order-card-divider)] pt-4 pb-1` : "py-1"} ${catalogReadingTextClassName}`}
    >
      {showBody && (
        <OrderFinancialBreakdown
          charges={charges}
          paymentComplete={paymentComplete}
          showPaidDeliveryFee={Boolean(expandedSettlement)}
        />
      )}
      {showBody && resolvedPartial ? (
        <OrderCardFinancialSummary
          summary={resolvedPartial}
          expanded
          receivedWithTotal={paymentByTotal}
        >
          {renderAmount(resolvedPartial.balanceCents)}
        </OrderCardFinancialSummary>
      ) : (
        <>
          <span className="font-semibold">Total</span>
          {totalWithPayment}
        </>
      )}
    </div>
  ));
  const deliveryFooter = showBody ? (
    <>
      {deliveryMethods && deliveryMethods.totalCents === totalCents && (
        <OrderDeliveryPayment payment={deliveryMethods} placement={deliveryFocus && deliveryMethods.status === "attention" ? "methods" : "change"} />
      )}
      {footerIdentity}
      {!compactSettlement && expandedSettlement?.footerContent && (
        <div data-order-card-primary-action className="min-w-0">
          {expandedSettlement.footerContent}
        </div>
      )}
    </>
  ) : null;
  const actionRow = (
    <>
      <div
        ref={setConferenceSupportHost}
        data-order-card-conference-support
        className="min-w-0 w-full space-y-3 empty:hidden"
      />
      <OrderActionRow
        expanded={showBody}
        secondaryHost={setAddItemsHost}
        nativePrimaryHost={setNativePrimaryActionHost}
        releaseSupportHost={readyDeliveryActions || receivedDeliveryActions || preparingDeliverySummary ? setReadyReleaseSupportHost : undefined}
        correction={preparingDeliverySummary && showBody && preparingHasOccurrences ? preparingCorrectionButton()
          : inlinePreparingCorrection ? deliveryActionButton("Corrigir", () => inlinePreparingCorrection.open(preparingCorrections), true)
          : receivedDeliveryActions && showBody && receivedHasOccurrences
          ? deliveryActionButton(receivedCanCorrect ? "Corrigir" : "Ver pendências", () => setReceivedCorrectionOpen(true), receivedCanCorrect)
          : inlineCorrection && deliveryActionButton("Corrigir", () => inlineCorrection.open(readyCorrections), true)}
        primary={receivedDeliverySummary && !showBody ? null : footerAction}
      />
    </>
  );
  const headerTotal =
    operational &&
    showBody &&
    (cleanCounter ||
      accountOpen ||
      cleanReception ||
      resolvedPartial ||
      footerAction ||
      visibleFooterLabel)
      ? null
      : compactTotal;
  const footer = cleanCounter ? (
    <div
      data-order-card-footer
      hidden={!showBody && !(showCollapsedPrimaryAction && footerAction)}
      className={`min-w-0 space-y-3 ${!showBody && showCollapsedPrimaryAction && !receivedDeliverySummary ? "mt-3" : ""} ${receivedSource && !receivedDeliverySummary ? "[&_[data-order-card-default-primary]_button]:bg-[#505536] [&_[data-order-card-default-primary]_button]:text-[#fffdf7] [&_[data-order-card-default-primary]_button:hover]:bg-[#42492e] dark:[&_[data-order-card-default-primary]_button]:bg-[#d3dbae] dark:[&_[data-order-card-default-primary]_button]:text-[#252b1b] dark:[&_[data-order-card-default-primary]_button:hover]:bg-[#e0e7c7]" : ""}`}
    >
      {deliveryStageSummary ? <>{showBody && deliveryStageFinance}{actionRow}</> : preparingSummary
        ? <>{actionRow}{showBody && <>{preparationAmounts}{!preparingPaidPix && !readySummary && !receivedDeliverySummary && !preparingDeliverySummary && <OrderHeaderPayment />}</>}</>
        : (!(showCollapsedPrimaryAction || deliveryFinanceSummary || settlement) || showBody) && footerTotal}
      {!deliveryStageSummary && deliveryFooter}
      {!preparingSummary && actionRow}
    </div>
  ) : accountOpen ? (
    <div
      data-order-card-footer
      className={`${separateItemsFromTotal ? "mt-0" : "mt-4"} min-w-0 space-y-3`}
    >
      {footerTotal}
      {deliveryFooter}
      {actionRow}
      <div
        ref={setAccountActionsHost}
        data-open-account-primary-actions
        className="space-y-2 empty:hidden"
      />
      {accountActions}
    </div>
  ) : cleanReception ? (
    <div
      data-order-card-footer
      data-order-card-primary-footer
      className={`${separateItemsFromTotal ? "mt-0" : "mt-3"} min-w-0 space-y-3`}
    >
      {showBody && footerTotal}
      {deliveryFooter}
      <div className="flex min-w-0 flex-wrap items-stretch gap-2">
        {actionRow}
        {tools}
        <span
          ref={setContactHost}
          data-order-card-contact-host
          className="contents"
        />
        {!unifiedHeader && !partialSummary && detailsToggle}
      </div>
    </div>
  ) : (
      operational
        ? Boolean(footerAction || visibleFooterLabel ||
            (showBody && (total || footerIdentity || expandedSettlement?.footerContent)))
        : grid || totalCents !== undefined || footerAction || visibleFooterLabel
    ) ? (
    <div
      data-order-card-footer
      data-order-card-primary-footer={fullWidthAction || undefined}
      className={
        operational && showBody
          ? `${separateItemsFromTotal ? "my-0" : "my-2"} flex min-w-0 flex-col items-stretch gap-2`
          : fullWidthAction || operational
            ? "mt-auto flex min-w-0 flex-col items-stretch gap-2 pt-2"
            : `flex min-w-0 flex-wrap items-center gap-1 ${gridSummary ? "mt-auto justify-end pt-1" : "mt-2 justify-between gap-x-3 gap-y-2"}`
      }
    >
      {!operational && !grid && total}
      {operational && showBody && footerTotal}
      {deliveryFooter}
      {visibleFooterLabel && (
        <OrderFooterLabel>{visibleFooterLabel}</OrderFooterLabel>
      )}
      {operational
        ? actionRow
        : footerAction && (
            <div
              data-order-card-primary-action
              className={
                fullWidthAction || operational
                  ? "w-full min-w-0 [&>button]:w-full"
                  : gridSummary
                    ? "ml-auto min-w-[5rem] max-w-full flex-1 [&>button]:w-full"
                    : grid
                      ? "ml-auto min-w-0 max-w-full"
                      : "min-w-0 max-w-full"
              }
            >
              {footerAction}
            </div>
          )}
      {!operational && !fullWidthAction && detailsToggle}
    </div>
  ) : null;
  const detailsClassName = deliveryFocus ? "mt-2 min-w-0 space-y-2" : flatSummary
    ? "mt-3 min-w-0"
    : grid
      ? "mt-2 min-w-0 space-y-2 rounded-lg bg-[#fff1e8] px-2 pb-2 dark:bg-[var(--surface-expanded)]"
      : "mt-2 min-w-0";
  if (queueCard.departed && !accountOpen) return null;
  if (operational || expanded !== undefined)
    return (
      <OrderProtocolContext.Provider
        value={
          protocol === undefined
            ? undefined
            : String(protocol).replace(/^(?:Pedido\s+)?#/, "")
        }
      >
        <OrderCardControlsContext.Provider value={controls}>
          <OrderItemsProvidedContext.Provider value={Boolean(orderItems)}>
            <OrderFactsProvidedContext.Provider value={Boolean(facts)}>
              {searchArrival && <style>{halfGuidancePulseCss}</style>}
              <article
                ref={rootRef}
                inert={paymentBusy || undefined}
                aria-label={title}
                data-operational-order-card
                data-operational-guide-active={operational && (compactSettlement || showBody && (detailsOpen || accountOpen)) || undefined}
                data-pending-responsible={externalPending?.responsibleName || externalPending?.responsibleSectorLabel}
                data-order-card-header-dense={
                  (operational && showBody) || undefined
                }
                data-order-search-arrival={searchArrival || undefined}
                data-order-card-draft={draftSummary || undefined}
                data-order-feedback-card={orderIdentity}
                data-order-feedback-order-key={orderIdentity}
                data-order-card-compact={grid || undefined}
                data-order-card-view={queueLayout}
                data-order-card-expanded={
                  ((grid || flatSummary) && detailsOpen && !draftSummary) ||
                  undefined
                }
                data-reception-order-card={cleanReception || undefined}
                data-table-order-card={cleanTable || undefined}
                data-open-account={accountOpen || undefined}
                data-counter-order-card={cleanCounter || undefined}
                data-counter-card-collapsed={compactCounter || undefined}
                style={{
                  ...(unifiedHeader
                    ? ({
                        ...internalOrderReadingStyle,
                        containerType: "inline-size",
                        padding: gridSummary ? "8px" : undefined,
                        minHeight: compactCounter && !preparingSummary && !compactSettlement ? "196px" : undefined,
                        "--catalog-receipt-gap": "8px",
                        "--catalog-reading-text": compact
                          ? "calc(14px * var(--catalog-text-scale,1))"
                          : "calc(17px * var(--catalog-text-scale,1))",
                        "--catalog-reading-leading":
                          "calc(21px * var(--catalog-text-scale,1))",
                        "--catalog-text-sm":
                          "calc(13px * var(--catalog-text-scale,1))",
                        "--catalog-text-title": preparingSummary
                          ? "calc(19px * var(--catalog-text-scale,1))"
                          : compactCounter
                            ? "calc(16px * var(--catalog-text-scale,1))"
                            : "calc(20px * var(--catalog-text-scale,1))",
                        "--order-card-meta-text": compactCounter
                          ? "calc(12px * var(--catalog-text-scale,1))"
                          : "var(--catalog-text-sm)",
                      } as CSSProperties)
                    : cleanTable
                      ? ({
                          ...internalOrderReadingStyle,
                          containerType: "inline-size",
                          "--catalog-text-title":
                            "calc(23px * var(--catalog-text-scale,1))",
                          "--catalog-text-sm":
                            "calc(13px * var(--catalog-text-scale,1))",
                          "--catalog-order-money":
                            "calc(23px * var(--catalog-text-scale,1))",
                          ...(accountOpen
                            ? {
                                "--catalog-text-title":
                                  "calc(16px * var(--catalog-text-scale,1))",
                                "--catalog-order-money":
                                  "calc(28px * var(--catalog-text-scale,1))",
                              }
                            : {}),
                        } as CSSProperties)
                      : gridSummary
                        ? ({
                            ...internalOrderReadingStyle,
                            containerType: "inline-size",
                            "--catalog-text-title":
                              "calc(18px * var(--catalog-text-scale,1))",
                            "--catalog-text-sm":
                              "calc(13px * var(--catalog-text-scale,1))",
                            "--catalog-order-money":
                              "calc(23px * var(--catalog-text-scale,1))",
                          } as CSSProperties)
                        : internalOrderReadingStyle),
                  ...(operational && !draftSummary
                    ? ({
                        ...(showBody ? { containerType: "inline-size" } : {}),
                        "--order-card-summary-text": preparingSummary ? "calc(12px * var(--catalog-text-scale,1))" : summaryTextSize,
                        "--order-card-meta-text": preparingSummary ? "calc(11px * var(--catalog-text-scale,1))" : summaryTextSize,
                        ...(readySummary || receivedDeliverySummary || preparingDeliverySummary || deliveryStageSummary ? readyDeliveryReadingStyle : {}),
                        ...(partialSummary && grid && cleanTable
                          ? { paddingInline: "8px" }
                          : {}),
                      } as CSSProperties)
                    : {}),
                }}
                data-preparing-order-card={preparingSummary || undefined}
                data-ready-order-card={readySummary || undefined}
                data-received-delivery-card={receivedDeliverySummary || undefined}
                data-preparing-delivery-card={preparingDeliverySummary || undefined}
                data-delivery-stage-card={deliveryStageSummary || undefined}
                data-preparing-expanded={preparingSummary ? showBody : undefined}
                data-order-card-surfaces={(operational && !preparingSummary) || undefined}
                data-order-card-frame={
                  (operational && !draftSummary && !preparingSummary) || undefined
                }
                className={`min-w-0 [&:has([data-order-card-correction])_[data-order-card-details]>section:first-child]:border-t-0 [&:has([data-order-card-add-items]>button)_[data-order-card-details]_[data-sale-receipt-last]]:border-b-0 [&:has([data-order-card-total-divider])_[data-order-card-details]_[data-sale-receipt-last]]:border-b-0 ${preparingSummary ? "flex flex-col" : accountOpen ? "col-span-full flex flex-col bg-background px-1 py-4" : cleanTable || unifiedHeader ? "flex flex-col rounded-[17px] border-[1.5px] border-[#c8d0c1] bg-white p-4 dark:border-[#48534b] dark:bg-[#222925]" : `rounded-[14px] ${cleanReception ? "flex flex-col bg-white p-3 sm:p-4" : `border border-[#e6dfd5] bg-white ${gridSummary ? "flex min-h-[230px] flex-col p-2 max-[359px]:p-1" : operational ? "flex flex-col p-3" : "p-3"} dark:border-white/10`} dark:bg-card`} ${grid && detailsOpen && !draftSummary ? "col-span-full" : ""} data-[order-card-draft=true]:border-[1.5px] data-[order-card-draft=true]:border-[#bd8a3f] dark:data-[order-card-draft=true]:border-[#cda05a] font-medium text-[#26281f] [--order-card-divider:#b9b6a7] [--order-card-secondary:#44463d] [&_.border-t]:border-[var(--order-card-divider)] [&_.border-b]:border-[var(--order-card-divider)] [&_.border-y]:border-[var(--order-card-divider)] [&_article]:border-[var(--order-card-divider)] dark:text-foreground dark:[--order-card-divider:var(--catalog-divider)] dark:[--order-card-secondary:var(--muted-foreground)]`}
              >
                {expansionInHeading &&
                  metadataToggleHost &&
                  createPortal(expansionToggle, metadataToggleHost)}
                {showBody && externalPending && (
                  <GuideWaiting unit="matriz"
                    responsible={externalPending.responsibleName ?? externalPending.responsibleSectorLabel ?? ""}
                    action={externalPending.status === "correction_working" && externalPending.correctionItemName
                      ? `A sequência depende da correção de ${externalPending.correctionItemName}.`
                      : `Ação necessária · ${deliveryPendingAction(externalPending)}.`} />
                )}
                {compactSettlement ? (
                  <>
                    <div data-order-card-header className="flex min-w-0 items-center gap-2 rounded-md">
                      <h3 className="min-w-0 flex-1 truncate font-extrabold" title={typeof resolvedHeading === "string" ? resolvedHeading : undefined}>
                        {resolvedHeading}
                      </h3>
                      <div data-order-card-tools className="flex shrink-0 items-center gap-1 empty:hidden">
                        {tools}{actions}
                      </div>
                    </div>
                    {headingLeading}
                    <div data-order-card-settlement-finance className="mt-2 flex min-w-0 items-center justify-between gap-2 rounded-lg border bg-muted px-2">
                      {settlementAmount !== undefined && (
                        <DeliveryFinanceLine label={settlementFinancialLabel} method={settlementMethod}
                          amountCents={settlementAmount} />
                      )}
                      {expansionToggle}
                    </div>
                  </>
                ) : unifiedHeader ? (
                  <>
                    {headingLeading && !deliveryStageSummary && <div className="mb-1.5">{headingLeading}</div>}
                    <div
                      data-order-card-header
                      className="relative grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1"
                    >
                      <div
                        className={`${heading ? "contents" : "col-start-1 row-start-1 min-w-0 break-words"} ${catalogSectionTitleClassName}`}
                      >
                        {resolvedHeading}
                      </div>
                      {preparingSummary && (
                        <div data-order-card-tools className="col-start-2 row-start-1 flex items-center justify-self-end self-start empty:hidden">
                          {actions}
                        </div>
                      )}
                      <div
                        data-order-card-tools
                        className={preparingSummary ? "contents" : `${receivedSource ? "col-start-2 row-start-2" : showBody ? "absolute right-0 top-0" : "col-start-2 row-start-1"} flex shrink-0 items-center justify-self-end gap-1 self-start empty:hidden`}
                      >
                        {(!cleanTable || showBody) && tools}
                        {!preparingSummary && <>{headerContact}{actions}</>}
                      </div>
                      {deliveryStageSummary && headingLeading && <div data-delivery-stage-heading>{headingLeading}</div>}
                    </div>
                    {readySummary && readyNotice}
                    {showBody && expandedDestination && (
                      <div data-delivery-expanded-destination className="mt-2 min-w-0">
                        {expandedDestination}
                      </div>
                    )}
                    {receivedSource && !receivedDeliverySummary && (
                      <div data-received-card-summary className="mt-3 min-w-0 border-t border-[var(--order-card-divider)] pt-2">
                        <dl className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] gap-x-2 text-[length:var(--catalog-text-sm)] leading-snug [&_dt]:text-[color:var(--order-card-secondary)] [&_dd]:font-bold">
                          <div><dt>Itens</dt><dd data-order-card-count>{count ?? "—"}</dd></div>
                          <div className="min-w-0"><dt>Pagamento</dt><dd className="break-words">{receivedPaymentLabel(facts)}</dd></div>
                          <div className="text-right"><dt>Total</dt><dd className="tabular-nums">{totalCents === undefined ? "—" : formatCheckoutMoney(totalCents)}</dd></div>
                        </dl>
                        {showBody && (
                          <span ref={setCounterPaymentStatusHost} className="contents" />
                        )}
                        {!deliveryActionFooter && expansionToggle}
                      </div>
                    )}
                    {(receivedDeliverySummary || preparingDeliverySummary) && (
                      <>
                        <div data-preparing-payment-row className="flex min-w-0 flex-wrap items-center">
                          {preparingDeliverySummary && preparingPaidPix ? (
                            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-emerald-800 dark:text-emerald-200">{facts?.payment?.onlinePaidAt !== undefined ? "Pago online" : "Pix recebido"}</span>
                              <span ref={setCounterPaymentStatusHost} className="contents" />
                            </div>
                          ) : <OrderPreparationPayment payment={preparingDeliverySummary && deliveryMethods && deliveryMethods.totalCents !== totalCents
                            ? { ...deliveryMethods, status: "attention" } : deliveryMethods} preference={facts?.payment} />}
                        </div>
                        {!showBody && <div data-preparing-order-brief>{preparationAmounts}</div>}
                      </>
                    )}
                    {preparingSummary && !receivedDeliverySummary && !preparingDeliverySummary && !deliveryStageSummary && (
                      <div data-order-card-summary className="mt-1 min-w-0">
                        {!showBody && !readySummary && (
                          <div data-preparing-order-brief>
                            <div className="mb-1.5 flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-2 border-t py-1 text-[length:calc(12px*var(--catalog-text-scale,1))] leading-snug">
                              {summaryLabel && <span data-order-card-count className="font-semibold">{summaryContent}</span>}
                              <OrderPreparationPayment
                                payment={deliveryMethods && deliveryMethods.totalCents !== totalCents
                                  ? { ...deliveryMethods, status: "attention" }
                                  : deliveryMethods}
                                preference={facts?.payment}
                              />
                            </div>
                            {preparationAmounts}
                          </div>
                        )}
                        <div data-preparing-payment-row className={`flex min-w-0 flex-wrap items-center justify-between gap-x-2 ${showBody ? "" : "mt-1 border-t"}`}>
                          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                            {children}
                            {(showBody || readySummary) && preparingPaidPix && (
                              <span className="font-semibold text-emerald-800 dark:text-emerald-200">Pix recebido</span>
                            )}
                            {readySummary && !preparingPaidPix && (
                              <OrderPreparationPayment
                                inline
                                payment={deliveryMethods && deliveryMethods.totalCents !== totalCents
                                  ? { ...deliveryMethods, status: "attention" }
                                  : deliveryMethods}
                                preference={facts?.payment}
                              />
                            )}
                            <span
                              ref={setCounterPaymentStatusHost}
                              className={readySummary ? (preparingPaidPix ? "contents" : "hidden")
                                : !showBody ? "contents [&>[data-financial-tone=paid]]:hidden" : "contents"}
                            />
                          </div>
                          {detailsToggle}
                        </div>
                        {!showBody && readySummary && (
                          <div data-preparing-order-brief>
                            <div data-ready-collapsed-conference>
                              <span data-ready-conference-host className="min-w-0">{attention}</span>
                            </div>
                            {preparationAmounts}
                          </div>
                        )}
                      </div>
                    )}
                    {!receivedSource && !preparingSummary && <div
                      data-order-card-status-row
                      className={`${showBody ? "mt-2" : "mt-1"} flex min-w-0 items-center justify-between gap-2 ${catalogReadingTextClassName} ${showBody && !children && !detailsToggle ? "[&:not(:has([data-counter-payment-status]))]:hidden" : ""}`}
                    >
                      <div
                        data-order-card-status-line
                        className={`flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 ${partialSummary ? "w-full" : ""}`}
                      >
                        {searchStage}
                        {children && (
                          <span className="min-w-0 break-words">
                            {children}
                          </span>
                        )}
                        {!showBody &&
                          summaryLabel &&
                          !compactDeliveryItemLabel &&
                          (partialCountRow || (
                            <span
                              data-order-card-count
                              className="inline-flex items-center gap-1 whitespace-nowrap font-semibold"
                            >
                              {children && <span aria-hidden="true">·</span>}
                              {summaryContent}
                            </span>
                          ))}
                        <span
                          ref={setCounterPaymentStatusHost}
                          className={
                            hidePaidBadge
                              ? "contents [&>[data-financial-tone=paid]]:hidden"
                              : "contents"
                          }
                        />
                      </div>
                      {showBody && detailsToggle}
                    </div>}
                    {showBody && !preparingSummary && (
                      <hr
                        data-order-card-header-divider
                        className={`${deliveryFocus ? "mt-1" : "mt-3"} border-0 border-t border-[var(--order-card-divider)]`}
                      />
                    )}
                    {cleanCounter && resolvedPaymentControl}
                    {!receivedSource && !preparingSummary && !showBody && !focusedPayment && (
                      <OrderFinancialBreakdown
                        charges={charges}
                        compact
                        itemLabel={compactDeliveryItemLabel}
                        paymentComplete={paymentComplete}
                      />
                    )}
                    {!receivedSource && !preparingSummary && !showBody && !draftSummary && !focusedPayment && (
                      <hr
                        data-order-card-financial-divider
                        className="mt-0.5 border-0 border-t border-[var(--order-card-divider)]"
                      />
                    )}
                    {!receivedSource && !preparingSummary && !showBody && (focusedPayment ? (
                      <div data-order-card-summary className="mt-1 grid min-w-0 justify-items-stretch gap-1">
                        {focusedPayment}
                        <div className="flex justify-end">{detailsToggle}</div>
                      </div>
                    ) : (
                      <div
                        data-order-card-summary
                        className={`mt-auto flex min-w-0 items-end gap-2 ${partialSummary ? "pt-0" : "pt-3"}`}
                      >
                        <span data-order-card-amount className="min-w-0 flex-1">
                          {headerTotal}
                        </span>
                        {!partialSummary && detailsToggle}
                      </div>
                    ))}
                  </>
                ) : cleanTable ? (
                  <>
                    <div
                      data-order-card-header
                      className="flex min-w-0 items-start justify-between gap-2"
                    >
                      <div
                        className={`min-w-0 flex-1 break-words ${catalogSectionTitleClassName}`}
                      >
                        {resolvedHeading}
                      </div>
                      {actions && (
                        <div data-order-card-tools className="shrink-0">
                          {actions}
                        </div>
                      )}
                    </div>
                    {accountOpen && accountStatus &&
                      (accountStatusTone ? (
                        <div className="mt-2 min-w-0 self-start">
                          <OrderCardStatus tone={accountStatusTone}>
                            {accountStatus}
                          </OrderCardStatus>
                        </div>
                      ) : (
                        <span className="mt-2 self-start rounded-lg bg-secondary px-2 py-1 text-sm text-muted-foreground">
                          {accountStatus}
                        </span>
                      ))}
                    {!accountOpen && (
                      <div
                        data-order-card-summary
                        className="mt-3.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"
                      >
                        {summaryLabel !== null &&
                          !(showBody && resolvedPartial) &&
                          (partialCountRow || (
                            <span
                              className={`text-[length:var(--catalog-text-sm,13px)] ${summaryLabelTone}`}
                            >
                              {summaryContent}
                            </span>
                          ))}
                        {!showBody && !draftSummary && (
                          <hr
                            data-order-card-financial-divider
                            className="basis-full border-0 border-t border-[var(--order-card-divider)]"
                          />
                        )}
                        <span className="ml-auto min-w-0 flex-1">
                          {headerTotal}
                        </span>
                        {!partialSummary && detailsToggle}
                      </div>
                    )}
                    {!accountOpen && (
                      <div
                        hidden={!showBody}
                        className="mt-2 flex min-w-0 flex-wrap items-center gap-2"
                      >
                        {tools}
                        <span
                          ref={setContactHost}
                          data-order-card-contact-host
                          className="contents"
                        />
                      </div>
                    )}
                  </>
                ) : cleanReception ? (
                  <>
                    <div
                      data-order-card-header
                      className="flex min-w-0 items-start justify-between gap-2"
                    >
                      <div
                        className={`min-w-0 flex-1 break-words ${catalogSectionTitleClassName}`}
                      >
                        {resolvedHeading}
                      </div>
                      {actions && (
                        <div
                          data-order-card-tools
                          className="flex shrink-0 items-center"
                        >
                          {actions}
                        </div>
                      )}
                    </div>
                    <div
                      data-order-card-summary
                      className="mt-3 flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1"
                    >
                      {summaryLabel !== null &&
                        !(showBody && resolvedPartial) &&
                        (partialCountRow || (
                          <p
                            className={`text-[length:var(--catalog-text-sm,15px)] ${summaryLabelTone}`}
                          >
                            {summaryContent}
                          </p>
                        ))}
                      {!showBody && !draftSummary && (
                        <hr
                          data-order-card-financial-divider
                          className="basis-full border-0 border-t border-[var(--order-card-divider)]"
                        />
                      )}
                      {headerTotal}
                    </div>
                  </>
                ) : operational ? (
                  <>
                    <div data-order-card-header className="min-w-0">
                      <div
                        className={`min-w-0 break-words pb-2 ${catalogSectionTitleClassName} ${gridSummary ? "leading-tight" : ""}`}
                      >
                        {resolvedHeading}
                      </div>
                      {(tools || actions) && (
                        <div
                          data-order-card-tools
                          className="mb-2 flex min-w-0 flex-wrap items-center justify-evenly gap-1"
                        >
                          {tools}
                          <span
                            ref={setContactHost}
                            data-order-card-contact-host
                            className="contents"
                          />
                          {actions}
                        </div>
                      )}
                    </div>
                    <div
                      data-order-card-summary
                      className={`mb-1 min-w-0 overflow-hidden rounded-xl ${draftSummary ? "bg-[#fff7ea] dark:bg-[#373022]" : "bg-[#fafaf5] dark:bg-background"}`}
                    >
                      {(summaryLabel !== null || total) && (
                        <div
                          className={`min-w-0 ${partialSummary ? "px-0" : "px-1"} py-2 text-center`}
                        >
                          {summaryLabel !== null &&
                            !(showBody && resolvedPartial) &&
                            (partialCountRow || (
                              <p
                                className={`text-[length:var(--catalog-text-sm,15px)] font-semibold ${summaryLabelTone}`}
                              >
                                {summaryContent}
                              </p>
                            ))}
                          {!showBody && !draftSummary && (
                            <hr
                              data-order-card-financial-divider
                              className="my-1 border-0 border-t border-[var(--order-card-divider)]"
                            />
                          )}
                          {total &&
                            (partialSummary ? (
                              <div className="relative min-w-0 text-left">
                                <div
                                  aria-hidden="true"
                                  className="invisible min-w-0 leading-tight"
                                >
                                  {renderAmount(totalCents!, true)}
                                </div>
                                <div aria-hidden="true" className="h-[52px]" />
                                <div className="absolute inset-0 flex min-w-0 flex-col justify-end">
                                  <span className="block min-w-0 w-full">
                                    {headerTotal}
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <div className="min-w-0 leading-tight">
                                {headerTotal}
                              </div>
                            ))}
                        </div>
                      )}
                      {!partialSummary && detailsToggle}
                    </div>
                  </>
                ) : (
                  <>
                    <div
                      data-order-card-header
                      className={
                        gridSummary
                          ? "relative flex min-w-0 flex-1 flex-col gap-1"
                          : "relative flex min-w-0 items-start gap-3"
                      }
                    >
                      <div className="min-w-0 flex-1">
                        <div
                          className={`min-w-0 break-words ${catalogSectionTitleClassName} ${gridSummary ? "leading-tight" : ""}`}
                        >
                          {resolvedHeading}
                        </div>
                        {gridSummary && (
                          <div className="mt-1 min-w-0 space-y-0.5">
                            <div
                              className={
                                fullWidthAction
                                  ? "flex min-w-0 flex-wrap items-center justify-between gap-1"
                                  : undefined
                              }
                            >
                              {count !== undefined && (
                                <p className="text-[length:var(--catalog-text-sm,13px)] font-semibold">
                                  {formatItemCount(count)}
                                </p>
                              )}
                              {fullWidthAction && detailsToggle}
                            </div>
                            {!showBody && !draftSummary && operational && (
                              <hr
                                data-order-card-financial-divider
                                className="my-1 border-0 border-t border-[var(--order-card-divider)]"
                              />
                            )}
                            <div className="leading-tight">{headerTotal}</div>
                          </div>
                        )}
                      </div>
                      {(tools || actions || (grid && detailsOpen)) && (
                        <div
                          data-order-card-tools
                          className={
                            gridSummary
                              ? "min-w-0"
                              : `min-w-0 shrink-0 self-stretch border-l border-[var(--order-card-divider)] pl-3 ${contactVisible ? "pt-11" : ""}`
                          }
                        >
                          {grid && detailsOpen && (
                            <div className="mb-1 text-right">
                              {count !== undefined && !fullWidthAction && (
                                <p className="text-[length:var(--catalog-text-sm,15px)] font-semibold">
                                  {formatItemCount(count)}
                                </p>
                              )}
                              {headerTotal}
                            </div>
                          )}
                          <div
                            className={`flex min-w-0 flex-wrap items-center ${gridSummary ? "justify-between" : "justify-end"}`}
                          >
                            {tools}
                            {actions}
                          </div>
                        </div>
                      )}
                      <span
                        ref={setContactHost}
                        data-order-card-contact-host
                        className="absolute right-0 top-0 flex shrink-0 items-start"
                      />
                    </div>
                    {grid && detailsOpen && fullWidthAction && (
                      <div className="mt-1 flex min-w-0 items-center justify-between gap-1">
                        <span className="text-[length:var(--catalog-text-sm,15px)] font-semibold">
                          {count !== undefined && formatItemCount(count)}
                        </span>
                        {detailsToggle}
                      </div>
                    )}
                  </>
                )}
                {attention && !readySummary && (
                  <div
                    className={`mt-1 min-w-0 font-semibold ${catalogReadingTextClassName}`}
                  >
                    {attention}
                  </div>
                )}
                {cleanReception && !deliveryWork && (
                  <AdministrativeOrderAttention identity={orderIdentity} hideCorrections={deliveryActionFooter} />
                )}
                {compactSettlement ? (
                  <>
                    <div id={detailsId} data-order-card-details hidden={!showBody} className="mt-2 min-w-0 space-y-2 border-t pt-2">
                      {showBody && <>
                        <div ref={setDetailsHost} />
                        <OrderDetailsAudit />
                        {markedOrderItems}
                        {orderFacts}
                        {sections}
                      </>}
                    </div>
                    {settlement?.footerContent && <div data-order-card-primary-action className="mt-2 min-w-0 empty:hidden">
                      {settlement.footerContent}
                    </div>}
                  </>
                ) : operational ? (
                  <div
                    id={detailsId}
                    data-order-card-reading-flow
                    className={
                      showBody
                        ? `${detailsClassName} ${unifiedHeader ? "[&>[data-order-card-details]>section:first-of-type]:border-t-0" : ""}`
                        : "contents"
                    }
                  >
                    {deliveryStageSummary && (
                      <>
                        <section data-delivery-stage-items>
                          {showBody && <OrderDetailsAudit />}
                          <button type="button" aria-expanded={deliveryItemsOpen}
                            onClick={() => setDeliveryItemsOpen(open => !open)}
                            className="flex min-h-11 w-full cursor-pointer items-center gap-1.5 text-left">
                            <span className="min-w-0 flex-1">{deliveryStageConference?.(showBody || deliveryItemsOpen)}</span>
                            <ChevronDown aria-hidden="true" className={`size-4 shrink-0 ${deliveryItemsOpen ? "rotate-180" : ""}`} />
                          </button>
                          {deliveryItemsOpen && orderItems && <div data-delivery-stage-items-body>{orderItems}</div>}
                        </section>
                        {!showBody && deliveryStageFinance}
                      </>
                    )}
                    {deferDeliveryItems && footer}
                    <div data-order-card-details hidden={!showBody}>
                      {showBody && detailsAudit && !deliveryStageSummary && <OrderDetailsAudit />}
                      {showBody
                        ? paymentFirst
                          ? orderFacts
                          : markedOrderItems
                        : null}
                    </div>
                    {/* Keep the action mounted in the same slot while details toggle. */}
                    {!deferDeliveryItems && footer}
                    <div
                      data-order-card-support
                      hidden={!showBody || accountOpen}
                    >
                      {showBody && !accountOpen ? (
                        <>
                          <div ref={setDetailsHost} />
                          {paymentFirst ? markedOrderItems : orderFacts}
                          {readySummary || receivedDeliverySummary || preparingDeliverySummary ? (
                            <div data-ready-support-row>
                              {sections}
                              <div ref={setHistoryActionHost} className="min-w-0 empty:hidden" />
                            </div>
                          ) : sections}
                          {cleanCounter && !readySummary && !receivedDeliverySummary && !preparingDeliverySummary && (
                            <div
                              ref={setHistoryActionHost}
                              className="min-w-0 empty:hidden"
                            />
                          )}
                        </>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <>
                    <div
                      id={detailsId}
                      hidden={!showBody}
                      data-order-card-details
                      className={detailsClassName}
                    >
                      {showBody ? body : null}
                    </div>
                    {footer}
                  </>
                )}
                {deliveryActionFooter && !compactSettlement && (
                  <div data-delivery-order-footer data-delivery-correction-available={Boolean(deliveryAction) || (!showBody && preparingCanCorrect) || undefined} data-ready-delivery-correction={footerCorrectionPulse || Boolean(inlinePreparingCorrection) || (preparingDeliverySummary && preparingCanCorrect) || undefined}>
                    {deliveryAction && (!receivedDeliverySummary || showBody || !receivedHasOccurrences) &&
                      deliveryActionButton(deliveryAction.label, deliveryAction.open, footerCorrectionPulse)}
                    {receivedDeliverySummary && !showBody && (receivedHasOccurrences
                      ? deliveryActionButton(receivedCanCorrect ? "Corrigir" : "Ver pendências", () => setReceivedCorrectionOpen(true), receivedCanCorrect)
                      : !deliveryAction && footerAction)}
                    {readyDeliveryActions && !showBody && !deliveryAction && (
                      <div ref={setReadyReleaseCompactHost} data-ready-release-compact-host className="min-w-0 empty:hidden" />
                    )}
                    {preparingHasOccurrences && (!preparingDeliverySummary || !showBody) && preparingCorrectionButton()}
                    {preparingDeliverySummary && !showBody && !deliveryAction && !preparingHasOccurrences && (
                      <div ref={setReadyReleaseCompactHost} data-ready-release-compact-host className="min-w-0 empty:hidden" />
                    )}
                    {deliveryStageSummary && !showBody && deliveryStageRoute}
                    {expansionToggle}
                  </div>
                )}
                {receivedWork && receivedCorrectionOpen && <ReceivedDeliveryCorrections scope={receivedWork.scope}
                  order={receivedWork.order} number={number} onClose={() => setReceivedCorrectionOpen(false)} />}
                {preparingWork && preparingCorrectionOpen && <ReceivedDeliveryCorrections scope={preparingWork.scope}
                  order={preparingWork.order} number={number} preparing onClose={() => setPreparingCorrectionOpen(false)} />}
              </article>
            </OrderFactsProvidedContext.Provider>
          </OrderItemsProvidedContext.Provider>
        </OrderCardControlsContext.Provider>
      </OrderProtocolContext.Provider>
    );
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={title}
      className="flex min-h-11 w-full items-center gap-3 rounded-[14px] border border-[#e6dfd5] bg-white p-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 dark:border-border/50 dark:bg-card"
    >
      <span className={`min-w-0 flex-1 ${catalogReadingTextClassName}`}>
        <span className={`block ${catalogSectionTitleClassName}`}>{title}</span>
        {children}
        {totalCents !== undefined && (
          <span className={`mt-1 block ${catalogOrderMoneyClassName}`}>
            {formatCheckoutMoney(totalCents)}
          </span>
        )}
      </span>
      <ChevronRightIcon
        className="h-5 w-5 shrink-0 text-[#596442]"
        aria-hidden="true"
      />
    </button>
  );
}
