import { useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown, EllipsisVertical, MapPin } from "lucide-react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { formatPaymentCents } from "@/convex/operations/financeContracts";
import type { OrderCardSummary } from "@/convex/operations/orderCardContracts";
import { Button } from "@/components/ui/button";
import { OperationalItemCard } from "../catalog/_components/OperationalItemCard";
import { OrderItemCard } from "../catalog/_components/OrderItemCard";
import { OrderFinancialBreakdown } from "../catalog/_components/OrderFinancialBreakdown";
import type { FinanceScope } from "./PaymentControl";
import "./CourierHomeCard.css";

export const courierHomePaymentMethods = {
  cash: "Dinheiro",
  credit: "Cartão de crédito",
  debit: "Cartão de débito",
  pix: "Pix",
};

export function CourierHomeCard({
  stage, protocol, time, title, address, reference, history, extraActions,
  paymentProblem, children, details, expanded, onToggle,
}: {
  stage: "assigned" | "en_route" | "delivered" | "settlement";
  protocol: string;
  time?: string;
  title: string;
  address?: OrderCardSummary["deliveryAddress"];
  reference?: string;
  history?: ReactNode;
  extraActions?: ReactNode;
  paymentProblem?: () => void;
  children: ReactNode;
  details: ReactNode;
  expanded: boolean;
  onToggle: () => void;
}) {
  const headingId = useId();
  const detailsId = useId();
  const menu = useRef<HTMLDetailsElement>(null);
  const [showHistory, setShowHistory] = useState(false);
  const street = [address?.logradouro, address?.numero].filter(Boolean).join(", ");
  const destination = [street, address?.bairro].filter(Boolean).join(" · ");
  const note = [address?.complemento, reference ?? address?.referencia].filter(Boolean).join(" · ");
  return (
    <article className="courier-home-card" data-stage={stage} aria-labelledby={headingId}>
      <header className="courier-home-identity">
        <div className="courier-home-meta">
          <strong>{protocol}</strong>
          {time && <span>{time}</span>}
          <details ref={menu} className="courier-home-menu">
            <summary aria-label={stage === "settlement" ? "Ações da saída" : "Ações do pedido"}>
              <EllipsisVertical aria-hidden="true" />
            </summary>
            <div className="courier-home-menu-content">
              {history && <Button variant="ghost" onClick={() => {
                if (menu.current) menu.current.open = false;
                setShowHistory(true);
              }}>Histórico</Button>}
              {paymentProblem && <Button variant="ghost" onClick={() => {
                if (menu.current) menu.current.open = false;
                paymentProblem();
              }}>Problema no pagamento</Button>}
              {extraActions}
            </div>
          </details>
        </div>
        <h3 id={headingId}>{title}</h3>
        {stage !== "settlement" && <p className="courier-home-address">
          <MapPin aria-hidden="true" /> {destination || "Endereço pendente"}
        </p>}
        {note && <p className="courier-home-reference">{note}</p>}
      </header>
      <div className="courier-home-stage">{children}</div>
      {showHistory && history && <section className="courier-home-panel" aria-label="Histórico">
        <header className="courier-home-state">
          <h4>Histórico</h4>
          <Button variant="outline" onClick={() => setShowHistory(false)}>Fechar</Button>
        </header>
        {history}
      </section>}
      <div className="courier-home-details">
        <Button variant="ghost" className="courier-home-disclosure" aria-expanded={expanded}
          aria-controls={detailsId} onClick={onToggle}>
          {expanded ? "Ver menos" : "Ver mais"} <ChevronDown aria-hidden="true" />
        </Button>
        <div id={detailsId} hidden={!expanded}>
          {expanded && <div className="courier-home-details-body">{details}</div>}
        </div>
      </div>
    </article>
  );
}

export function CourierHomeMoney({ lines, label = "Resumo do pagamento" }: {
  lines: { label: string; value: number | string; primary?: boolean }[];
  label?: string;
}) {
  if (!lines.length) return null;
  return (
    <dl className="courier-home-money" aria-label={label}>
      {lines.map(({ label, value, primary }, index) => (
        <div key={`${label}:${index}`}>
          <dt>{label}</dt>
          <dd className={primary ? "courier-home-amount" : undefined}>
            {typeof value === "number" ? formatPaymentCents(value) : value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function CourierHomePayment({ facts, stage }: {
  facts: OrderCardSummary;
  stage: "en_route" | "delivered";
}) {
  const payment = facts.deliveryPayment;
  if (!payment) return null;
  const { received, remaining, balanceCents, totalCents, tenderCents, changeCents, status } = payment;
  const remainingMethod = remaining.length === 1 ? courierHomePaymentMethods[remaining[0].method] : "";
  const cardPayments = received.filter((part) => part.method === "credit" || part.method === "debit").length;
  const paymentStatus = status === "paid" ? [{ label: "Pago", value: totalCents, primary: true }]
    : balanceCents > 0 ? [{
      label: stage === "delivered" ? "Pagamento pendente" : remainingMethod ? `A receber · ${remainingMethod}` : "A receber",
      value: balanceCents,
      primary: true,
    }] : balanceCents < 0 ? [{ label: "Devolução pendente", value: -balanceCents, primary: true }] : [];
  if (stage === "delivered") return <CourierHomeMoney lines={[
    ...paymentStatus,
    { label: "Próxima etapa", value: "Acerto da saída" },
  ]} />;
  const lines = [
    ...paymentStatus,
    ...(balanceCents > 0 && remaining.length > 1
      ? remaining.map((part) => ({ label: courierHomePaymentMethods[part.method], value: part.amountCents })) : []),
    ...received.map((part) => ({
      label: `Recebido · ${cardPayments === 1 && (part.method === "credit" || part.method === "debit")
        ? "Cartão" : courierHomePaymentMethods[part.method]}`,
      value: part.amountCents,
    })),
    ...(balanceCents > 0 && tenderCents !== null && changeCents !== null && changeCents > 0
      ? [{ label: `Troco para ${formatPaymentCents(tenderCents)}`, value: changeCents }] : []),
  ];
  return <CourierHomeMoney lines={lines} />;
}

export function CourierHomeOrderDetails({ facts, items, scope, order }: {
  facts: OrderCardSummary;
  items: readonly { name: string; quantity: number }[];
  scope: FinanceScope;
  order: BasketOrder;
}) {
  const data = useQuery(api.operations.changes.detail,
    scope.unit === "matriz" ? { ...scope, unit: "matriz", order } : "skip");
  return (
    <>
      <h4>Itens do pedido</h4>
      {scope.unit === "matriz" && data === undefined ? <p role="status">Carregando...</p>
        : data ? data.items.map((item) => item.configuration
          ? <OperationalItemCard key={item.key} item={item.configuration} />
          : <OrderItemCard key={item.key} name={item.name} quantity={item.quantity}
              note={item.note ?? ""} sections={[]} composition={[]} />)
        : items.map((item, index) => (
          <OrderItemCard key={index} name={item.name} quantity={item.quantity} note="" sections={[]} composition={[]} />
        ))}
      {facts.charges && <div className="courier-home-totals">
        <OrderFinancialBreakdown charges={facts.charges} itemized itemLabel="Subtotal" />
        <div><span>Total</span><strong>{formatPaymentCents(facts.charges.totalCents)}</strong></div>
      </div>}
    </>
  );
}

export function courierHomeTime(at: number | null | undefined) {
  return at == null ? undefined : new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit", minute: "2-digit", timeZone: "America/Manaus",
  }).format(at);
}
