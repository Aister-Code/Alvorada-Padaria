import {
  Banknote,
  CreditCard,
  MessageCircle,
  Phone,
  QrCode,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { OrderCardSummary } from "@/convex/operations/orderCardContracts";
import {
  catalogProductDescriptionToneClassName,
  catalogReadingTextClassName,
} from "./CatalogChoicePrimitives";
import { formatCheckoutMoney } from "./checkoutPayment";
import { useState, type ReactNode } from "react";
import { InlineOrderSection } from "./InlineOrderSection";
import { OrderPaymentSectionContext } from "./orderPaymentSection";
import { defaultClientCity, defaultClientUf } from "@/convex/clients/contracts";

const paymentNames: Record<string, string> = {
  credit: "Crédito",
  debit: "Débito",
  pix: "Pix",
  cash: "Dinheiro",
  dinheiro: "Dinheiro",
  cartao_credito: "Crédito",
  cartao_debito: "Débito",
  mixed: "Pagamento dividido",
};
const factDividerClassName =
  "border-t border-[var(--order-card-divider,#e6dfd5)] dark:border-[color:var(--order-card-divider,color-mix(in_srgb,var(--border)_50%,transparent))]";

/** Uses the registered Brazilian DDD, or an explicitly supplied country code. */
// eslint-disable-next-line react-refresh/only-export-components -- Card and contact control share URL validation to avoid duplicate contact icons.
export function operationalWhatsAppHref(phone?: string | null) {
  if (!phone?.trim() || !/^[+\d\s().-]+$/.test(phone)) return null;
  const digits = phone.replace(/\D/g, "");
  const international = phone.trim().startsWith("+");
  const number =
    !international && /^\d{10,11}$/.test(digits) ? `55${digits}` : digits;
  return /^[1-9]\d{9,14}$/.test(number) ? `https://wa.me/${number}` : null;
}

export function OperationalOrderWhatsApp({ href }: { href: string }) {
  return (
    <Button
      asChild
      variant="ghost"
      size="icon"
      className="size-11 shrink-0 rounded-full [--order-whatsapp-color:#26714a] dark:[--order-whatsapp-color:#86efac]"
      style={{ color: "var(--order-whatsapp-color)" }}
    >
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Abrir WhatsApp do cliente"
        title="Abrir WhatsApp do cliente"
      >
        <MessageCircle aria-hidden="true" className="size-5" />
      </a>
    </Button>
  );
}

/** A registered phone is an explicit WhatsApp link, without sending any text. */
export function OperationalOrderPhoneLink({ phone, displayPhone = phone }: {
  phone: string;
  displayPhone?: string;
}) {
  const href = operationalWhatsAppHref(phone);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Abrir WhatsApp do cliente: ${displayPhone}`}
      className="inline-flex min-h-11 max-w-full items-center gap-2 text-[length:var(--catalog-text-sm,15px)] font-semibold text-[#256a9b] no-underline hover:no-underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary dark:text-[#9fd4f3]"
    >
      <MessageCircle aria-hidden="true" className="size-5 shrink-0" />
      <span className="min-w-0 break-words">{displayPhone}</span>
    </a>
  );
}

export function OperationalOrderContact({
  phone,
  divider = false,
}: {
  phone: string;
  divider?: boolean;
}) {
  return (
    <a
      href={`tel:${phone.replace(/[^+\d]/g, "")}`}
      className={`flex min-h-11 min-w-0 items-center gap-2 break-words py-2 font-semibold underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 ${divider ? factDividerClassName : ""}`}
    >
      <Phone className="h-5 w-5 shrink-0" aria-hidden="true" />
      <span className="min-w-0 break-words">{phone}</span>
    </a>
  );
}

/** Read-only queue facts. A chosen method never implies payment was received. */
export function OperationalOrderFacts({
  facts,
  paymentControl,
  paymentOpen,
  onPaymentOpenChange,
  paymentFirst = false,
  compact = false,
  financialSummaryProvided = false,
  deliverySummaryProvided = false,
}: {
  facts?: Pick<OrderCardSummary, "phone" | "payment">;
  paymentControl?: ReactNode;
  paymentOpen?: boolean;
  onPaymentOpenChange?: (open: boolean) => void;
  paymentFirst?: boolean;
  compact?: boolean;
  financialSummaryProvided?: boolean;
  deliverySummaryProvided?: boolean;
}) {
  const [bodyHost, setBodyHost] = useState<HTMLDivElement | null>(null);
  const payment: OrderCardSummary["payment"] =
    facts?.payment ??
    (paymentControl
      ? {
          method: "",
          cashChange: null,
          cashTenderCents: null,
          changeCents: null,
        }
      : undefined);
  const MethodIcon =
    payment?.method === "pix"
      ? QrCode
      : ["cash", "dinheiro"].includes(payment?.method ?? "")
        ? Banknote
        : ["credit", "debit", "cartao_credito", "cartao_debito"].includes(
              payment?.method ?? "",
            )
          ? CreditCard
          : Wallet;
  if (!facts?.phone && !payment) return null;
  const contact = facts?.phone && (
    <OperationalOrderContact phone={facts.phone} divider />
  );
  const paymentSection = payment && (
    <section aria-label="Pagamento" className="min-w-0">
      <OrderPaymentSectionContext.Provider value={{ bodyHost }}>
        <InlineOrderSection
          title="Pagamento"
          actions={paymentControl}
          open={paymentOpen}
          onOpenChange={onPaymentOpenChange}
          chevronOnly
          headerDetails={
            !deliverySummaryProvided && (
              <div className="space-y-1">
                {payment.cashChange === "exact" && <p>Sem troco</p>}
                {payment.cashTenderCents !== null && (
                  <p>
                    Troco para {formatCheckoutMoney(payment.cashTenderCents)}
                  </p>
                )}
                {payment.changeCents !== null && (
                  <p>Troco · {formatCheckoutMoney(payment.changeCents)}</p>
                )}
              </div>
            )
          }
          titleContent={
            <span className="flex min-w-0 items-start gap-2">
              <MethodIcon
                className="mt-1 h-5 w-5 shrink-0"
                aria-hidden="true"
              />
              <span
                className={
                  compact
                    ? "flex min-w-0 flex-wrap items-baseline gap-x-3"
                    : undefined
                }
              >
                {compact && <span className="font-semibold">Pagamento</span>}
                <span className="block font-semibold">
                  {payment.onlinePaidAt !== undefined ? "Pago online" : <>
                  {deliverySummaryProvided
                    ? "Pagamento"
                    : (paymentNames[payment.method] ??
                      (payment.method ||
                        (compact ? "A definir" : "Pagamento")))}
                  {!deliverySummaryProvided &&
                    (payment.collectionAt === "delivery"
                      ? payment.publicCheckout ? " · A receber na entrega" : " · na entrega"
                      : payment.collectionAt === "counter"
                        ? " · no balcão"
                        : null)}
                  </>}
                </span>
                {payment.receivedCents !== undefined &&
                  !financialSummaryProvided && (
                    <span className="block font-semibold">
                      Recebido · {formatCheckoutMoney(payment.receivedCents)}
                      {payment.balanceCents !== undefined &&
                      payment.balanceCents > 0
                        ? ` · Falta ${formatCheckoutMoney(payment.balanceCents)}`
                        : ""}
                    </span>
                  )}
              </span>
            </span>
          }
        >
          <div className="min-w-0 space-y-2 break-words pb-2">
            {!deliverySummaryProvided &&
              payment.portions?.map((p, index) => (
                <p key={index}>
                  {paymentNames[p.method] ?? p.method} ·{" "}
                  {formatCheckoutMoney(p.amountCents)}
                </p>
              ))}
            <div ref={setBodyHost} />
          </div>
        </InlineOrderSection>
      </OrderPaymentSectionContext.Provider>
    </section>
  );
  return (
    <div className={`min-w-0 ${catalogReadingTextClassName}`}>
      {paymentFirst ? paymentSection : contact}
      {paymentFirst ? contact : paymentSection}
    </div>
  );
}

/** Delivery disclosures contain only the destination registered for the order. */
export function OperationalOrderAddress({
  address,
  compact = false,
  plainCity = false,
}: {
  compact?: boolean;
  plainCity?: boolean;
  address?: {
    logradouro: string;
    numero?: string | null;
    bairro: string;
    complemento?: string | null;
    referencia?: string | null;
    cidade?: string | null;
    uf?: string | null;
  } | null;
}) {
  if (!address) return null;
  const normalizeCity = (value: string) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("pt-BR")
      .replace(/\bd['’]\s*oeste\b/g, "do oeste")
      .replace(/[^a-z0-9]/g, "");
  const city = address.cidade?.trim();
  const uf = address.uf?.trim().toUpperCase();
  const externalCity =
    city &&
    (normalizeCity(city) !== normalizeCity(defaultClientCity) ||
      (uf && uf !== defaultClientUf));
  const cityLabel = externalCity ? [city, uf].filter(Boolean).join(" - ") : "";
  if (compact)
    return (
      <span
        data-order-card-address-compact
        title={`${address.logradouro}${address.numero ? `, ${address.numero}` : ""} · ${address.bairro}${externalCity ? ` · ${plainCity ? cityLabel : `Outra cidade: ${city}`}` : ""}`}
        className="block min-w-0 truncate text-[length:var(--catalog-text-sm,13px)] font-medium leading-snug"
      >
        {address.logradouro}
        {address.numero ? `, ${address.numero}` : ""} · {address.bairro}
        {externalCity && (plainCity ? (
          <span data-delivery-stage-city>{cityLabel}</span>
        ) : (
          <strong
            data-order-card-other-city
            className="ml-1 text-amber-800 dark:text-amber-200"
          >
            · Outra cidade: {city}
          </strong>
        ))}
      </span>
    );
  return (
    <div
      className={`min-w-0 space-y-1 break-words ${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName}`}
    >
      <p>
        {address.logradouro}
        {address.numero ? `, ${address.numero}` : ""}
      </p>
      <p>{address.bairro}</p>
      {externalCity && (
        <p
          data-order-card-other-city
          className="font-bold text-amber-800 dark:text-amber-200"
        >
          Outra cidade · {city}
          {address.uf?.trim() ? ` / ${address.uf.trim().toUpperCase()}` : ""}
        </p>
      )}
      {address.complemento && <p>Complemento: {address.complemento}</p>}
      {address.referencia && <p>Referência: {address.referencia}</p>}
    </div>
  );
}
