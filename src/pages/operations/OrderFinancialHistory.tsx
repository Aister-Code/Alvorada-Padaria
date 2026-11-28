/* eslint-disable react-refresh/only-export-components -- Immutable receipt extraction is verified with its canonical history reader. */
import { useContext, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { OperatorContext } from "@/auth/sessionCredential";
import { hasOperationalRole } from "@/convex/auth/rolePermissions";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { formatPaymentCents as money } from "@/convex/operations/financeContracts";
import type { FinanceScope } from "./PaymentControl";
import { Button } from "@/components/ui/button";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { HistoryGroup, HistoryRecord } from "./OperationalHistory";
import { usePaymentCashVisit } from "./paymentCashVisit";
import { CashPaymentHistoryArrival } from "./PaymentPageTools";
import { clientOrderHistoryRef } from "./clientFinanceReferences";

type ClientHistoryDetail = {
  throughVersion?: number;
  fromVersion?: number;
  amountCents?: number;
  orderNumber?: string;
  reason?: string;
  remainingCustomerCents?: number;
  items?: { key: string; name?: string; amountCents: number }[];
  appointment?: { date: string; time: string; kind: string; address?: string };
  plan?: { offsets: number[]; monthlyRateBps?: number };
  reference?: string;
  dueOn?: string;
};
function clientDetail(raw: string): ClientHistoryDetail {
  try {
    const value: unknown = JSON.parse(raw);
    return value && typeof value === "object"
      ? (value as ClientHistoryDetail)
      : {};
  } catch {
    return {};
  }
}
function ClientHistoryDetails({ detail }: { detail: ClientHistoryDetail }) {
  return (
    <div className="space-y-1">
      {detail.orderNumber && <p>Pedido {detail.orderNumber}</p>}
      {detail.reason && <p>Acordo: {detail.reason}</p>}
      {detail.items?.map((item) => (
        <p key={item.key}>
          {item.name ?? "Item do pedido"} · abatido {money(item.amountCents)}
        </p>
      ))}
      {detail.remainingCustomerCents !== undefined && (
        <p>
          Saldo do cliente após o pagamento:{" "}
          {money(detail.remainingCustomerCents)}
        </p>
      )}
      {detail.plan?.offsets && (
        <p>
          Vencimento em {detail.plan.offsets.join(" e ")} dias após
          entrega/encerramento ·{" "}
          {detail.plan.monthlyRateBps
            ? `${detail.plan.monthlyRateBps / 100}% ao mês`
            : "Sem juros"}
        </p>
      )}
      {detail.appointment && (
        <p>
          Agendado para {detail.appointment.date.split("-").reverse().join("/")}{" "}
          · {detail.appointment.time}
          {detail.appointment.kind === "collection"
            ? ` · Cobrança em ${detail.appointment.address}`
            : " · Na padaria"}
        </p>
      )}
      {detail.reference && <p>Referência: {detail.reference}</p>}
      {detail.dueOn && (
        <p>Vencimento: {detail.dueOn.split("-").reverse().join("/")}</p>
      )}
    </div>
  );
}

const names: Record<string, string> = {
  receive: "Pagamento recebido",
  receive_supplement: "Pagamento complementar recebido",
  correct_receipt: "Recebimento corrigido",
  fund: "Troco registrado",
  fund_delivered: "Troco entregue ao entregador",
  fund_received: "Troco recebido pelo entregador",
  present: "Prestação apresentada",
  check: "Conferência do Caixa",
  prepaid_closed: "Conclusão automática · pago antes da saída",
  serve: "Retirada / atendimento confirmado",
  report_issue: "Problema registrado",
  resolve_issue: "Solução registrada",
  finalized: "Atendimento finalizado",
  reopened: "Atendimento com pendência",
  release_table: "Saída confirmada · mesa liberada",
  order_adjusted: "Alteração autorizada do pedido",
  payment_preference: "Forma de pagamento atualizada",
  refund: "Devolução registrada",
  reconcile_fee: "Taxa de recebimento conciliada",
  split_account: "Conta dividida",
};
const methods: Record<string, string> = {
  cash: "Dinheiro",
  credit: "Crédito",
  debit: "Débito",
  pix: "Pix",
  mixed: "Pagamento dividido",
};

/** Reads the amount from that immutable event, never from the order's later total. */
export function financialHistoryReceipt(
  action: string,
  snapshot: string,
): {
  amountCents: number;
  method?: string;
  terminal?: string;
  reference?: string;
} | null {
  if (
    ![
      "receive",
      "receive_supplement",
      "correct_receipt",
      "refund",
      "reconcile_fee",
      "fund",
      "fund_delivered",
      "fund_received",
    ].includes(action)
  )
    return null;
  try {
    const data: unknown = JSON.parse(snapshot);
    if (!data || typeof data !== "object") return null;
    const record = data as {
      receipt?: unknown;
      paymentFees?: { retainedCents: number; reference: string }[];
      supplements?: unknown[];
      refunds?: unknown[];
      fund?: unknown;
      fundReceived?: unknown;
      additionalFunds?: unknown[];
    };
    const value =
      action === "reconcile_fee"
        ? record.paymentFees?.at(-1) && {
            amountCents: record.paymentFees.at(-1)!.retainedCents,
            reference: record.paymentFees.at(-1)!.reference,
          }
        : action === "fund_received"
          ? record.fundReceived
          : action === "refund"
            ? record.refunds?.at(-1)
            : action === "fund" || action === "fund_delivered"
              ? (record.additionalFunds?.at(-1) ?? record.fund)
              : action === "receive_supplement"
                ? record.supplements?.at(-1)
                : record.receipt;
    if (!value || typeof value !== "object") return null;
    const receipt = value as {
      amountCents?: unknown;
      method?: unknown;
      terminal?: unknown;
      reference?: unknown;
      equipment?: { name?: unknown; brand?: unknown; terminalNumber?: unknown };
    };
    const equipment = receipt.equipment;
    const terminal =
      equipment &&
      typeof equipment.name === "string" &&
      typeof equipment.brand === "string" &&
      typeof equipment.terminalNumber === "string"
        ? `${equipment.name} · ${equipment.brand} · Terminal ${equipment.terminalNumber}`
        : typeof receipt.terminal === "string"
          ? receipt.terminal
          : undefined;
    return typeof receipt.amountCents === "number" &&
      Number.isSafeInteger(receipt.amountCents) &&
      receipt.amountCents >= 0
      ? {
          amountCents: receipt.amountCents,
          ...(typeof receipt.method === "string"
            ? { method: methods[receipt.method] ?? receipt.method }
            : {}),
          ...(terminal ? { terminal } : {}),
          ...(typeof receipt.reference === "string" && receipt.reference
            ? { reference: receipt.reference }
            : {}),
        }
      : null;
  } catch {
    return null;
  }
}

export function OrderFinancialHistory({
  scope,
  order,
  cursor = null,
}: {
  scope: FinanceScope;
  order: BasketOrder;
  cursor?: string | null;
}) {
  const data = useQuery(api.operations.finance.events, {
    ...scope,
    order,
    paginationOpts: { numItems: 20, cursor },
  });
  const clientEvents = useQuery(clientOrderHistoryRef, { ...scope, order });
  const clientRows = Array.isArray(clientEvents) ? clientEvents : [];
  const [more, setMore] = useState(false);
  const visit = usePaymentCashVisit();
  const visiting =
    visit?.unit === scope.unit &&
    JSON.stringify(visit.order) === JSON.stringify(order);
  const targetIndex =
    visiting && data
      ? data.page.findIndex((event) => {
          if (
            !["receive", "receive_supplement", "correct_receipt"].includes(
              event.action,
            )
          )
            return false;
          const receipt = financialHistoryReceipt(event.action, event.after);
          return (
            event.at === visit.receipt.at &&
            receipt?.amountCents === visit.receipt.amountCents &&
            receipt?.method ===
              (methods[visit.receipt.method] ?? visit.receipt.method)
          );
        })
      : -1;
  if (!data) return <p role="status">Carregando histórico financeiro...</p>;
  return (
    <>
      <HistoryGroup
        className={`space-y-3 ${catalogReadingTextClassName}`}
        heading={
          cursor === null && data.page.length > 0 ? (
            <h3 className="font-bold">Histórico financeiro</h3>
          ) : undefined
        }
      >
        {data.page.map((event, index) => {
          const receipt = financialHistoryReceipt(event.action, event.after);
          const allocation = clientRows.find(
            (e) =>
              ["customer_partial_received", "customer_debt_paid"].includes(
                e.kind,
              ) && clientDetail(e.detail).throughVersion === event.version,
          );
          return (
            <HistoryRecord
              key={event._id}
              eventKey={`finance:${event._id}`}
              at={event.at}
              sequence={event.version}
              summary={`${names[event.action] ?? event.action}${receipt ? ` · ${money(receipt.amountCents)}` : ""}`}
              actor={`${event.actorPublicId ? `${event.actorPublicId} · ` : ""}${event.actor.name}`}
              details={
                <CashPaymentHistoryArrival
                  active={index === targetIndex}
                  identity={`finance:${event._id}`}
                >
                  {receipt?.method && <p>{receipt.method}</p>}
                  {receipt?.terminal && <p>{receipt.terminal}</p>}
                  {receipt?.reference && <p>Referência: {receipt.reference}</p>}
                  <time dateTime={new Date(event.at).toISOString()}>
                    {new Date(event.at).toLocaleString("pt-BR", {
                      timeZone: "America/Manaus",
                    })}
                  </time>
                  {event.note && <p>{event.note}</p>}
                  {allocation && (
                    <ClientHistoryDetails
                      detail={clientDetail(allocation.detail)}
                    />
                  )}
                </CashPaymentHistoryArrival>
              }
              className={`border-l-2 border-[#cbd3ba] pl-3 ${catalogReadingTextClassName}`}
            >
              <CashPaymentHistoryArrival
                active={index === targetIndex}
                identity={`finance:${event._id}`}
              >
                <p className="font-semibold">
                  {names[event.action] ?? event.action}
                  {receipt ? ` · ${money(receipt.amountCents)}` : ""}
                </p>
                {receipt?.method && <p>{receipt.method}</p>}
                {receipt?.terminal && <p>{receipt.terminal}</p>}
                {receipt?.reference && <p>Referência: {receipt.reference}</p>}
                <p>
                  {event.actor.name} ·{" "}
                  <time dateTime={new Date(event.at).toISOString()}>
                    {new Date(event.at).toLocaleString("pt-BR", {
                      timeZone: "America/Porto_Velho",
                    })}
                  </time>
                </p>
                {event.note && <p>{event.note}</p>}
                {allocation && (
                  <ClientHistoryDetails
                    detail={clientDetail(allocation.detail)}
                  />
                )}
              </CashPaymentHistoryArrival>
            </HistoryRecord>
          );
        })}
        {cursor === null &&
          clientRows
            .filter(
              (e) =>
                !["customer_partial_received", "customer_debt_paid"].includes(
                  e.kind,
                ),
            )
            .map((e) => {
              const detail = clientDetail(e.detail);
              const label =
                e.kind === "credit_granted"
                  ? "Venda a prazo registrada"
                  : e.kind === "credit_reviewed"
                    ? "Condição revisada após alteração"
                    : e.kind === "consumption_closed_on_credit"
                      ? "Consumo encerrado a prazo"
                      : e.kind === "public_delivery_invoiced"
                        ? "Entrega incluída no faturamento"
                        : "Cadastro do cliente vinculado";
              return (
                <HistoryRecord
                  key={e._id}
                  eventKey={`client:${e._id}`}
                  at={e.at}
                  sequence={e._creationTime}
                  summary={label}
                  actor={e.actorName}
                  details={<ClientHistoryDetails detail={detail} />}
                >
                  <p className="font-semibold">{label}</p>
                  <p>
                    {e.actorName} ·{" "}
                    {new Date(e.at).toLocaleString("pt-BR", {
                      timeZone: "America/Manaus",
                    })}
                  </p>
                  <ClientHistoryDetails detail={detail} />
                </HistoryRecord>
              );
            })}
      </HistoryGroup>
      {!data.isDone &&
        (more ||
        (visiting && targetIndex < 0 && data.continueCursor !== cursor) ? (
          <OrderFinancialHistory
            scope={scope}
            order={order}
            cursor={data.continueCursor}
          />
        ) : (
          <Button type="button" variant="outline" onClick={() => setMore(true)}>
            Carregar mais
          </Button>
        ))}
    </>
  );
}

/** Automatic readers retain the same financial role/unit gate; couriers use their explicit owned-order scope. */
export function AuthorizedOrderFinancialHistory({
  scope,
  order,
}: {
  scope: { credential: string; unit: string };
  order: BasketOrder;
}) {
  const access = useContext(OperatorContext);
  const operator = access?.operator;
  if (
    !access?.ready ||
    access.credential !== scope.credential ||
    !operator ||
    (!operator.units.includes(scope.unit) && !operator.units.includes("*")) ||
    scope.unit === "*" ||
    !hasOperationalRole(operator, ["gerente", "caixa", "atendente"], scope.unit)
  )
    return null;
  const mode = hasOperationalRole(operator, ["gerente", "caixa"], scope.unit)
    ? ("caixa" as const)
    : ("atendimento" as const);
  return <OrderFinancialHistory scope={{ ...scope, mode }} order={order} />;
}
