import { useState } from "react";
import { useQuery } from "convex/react";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { OperationalSaleReceipt } from "../catalog/_components/OperationalSaleReceipt";
import { orderItemNotePresentation } from "../catalog/_components/orderItemSectionPresentation";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { formatCheckoutMoney as money } from "../catalog/_components/checkoutPayment";
import {
  receivableDetailRef,
  receivableDate,
  type ClientFinanceScope,
} from "./clientFinanceReferences";
import { FinancialHistory } from "./FinanceQueue";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";

export function ClientReceivableDetails({
  scope,
  clientId,
  accountKey,
  onClose,
}: {
  scope: ClientFinanceScope;
  clientId: Id<"clientRegistrations">;
  accountKey: string;
  onClose: () => void;
}) {
  const data = useQuery(receivableDetailRef, {
    ...scope,
    clientId,
    accountKey,
  });
  const [origin, setOrigin] = useState(false);
  const methods: Record<string, string> = {
    cash: "Dinheiro",
    pix: "Pix",
    credit: "Crédito",
    debit: "Débito",
  };
  const stage: Record<string, string> = {
    received: "Recebido",
    open: "Aberto",
    preparing: "Em preparo",
    ready: "Pronto",
    delivery: "Em entrega",
    delivered: "Entregue",
    served: "Atendido",
    completed: "Concluído",
    cancelled: "Cancelado",
  };
  return (
    <OperationalDialog
      open
      title={origin ? "Pedido de origem" : "Detalhe da conta"}
      navigation={{
        backLabel: origin ? "Voltar à conta" : "Voltar às contas",
        subtitle: data
          ? `${data.client.name} | ${data.account.number}`
          : undefined,
      }}
      onClose={origin ? () => setOrigin(false) : onClose}
      footer={
        !origin && data ? (
          <Button
            className="w-full"
            size="lg"
            variant="outline"
            onClick={() => setOrigin(true)}
          >
            Abrir pedido de origem
          </Button>
        ) : undefined
      }
    >
      <div className={`space-y-4 ${catalogReadingTextClassName}`}>
        {data === null ? (
          <p>
            A conta foi atualizada ou quitada. Volte às contas para conferir o
            saldo atual.
          </p>
        ) : !data ? (
          <p role="status">Carregando conta…</p>
        ) : (
          <>
            <section className="border-b border-border pb-4 space-y-2">
              <p className="font-bold">
                {data.modality} · Compra{" "}
                {data.account.purchasedAt === null
                  ? "Não informada"
                  : new Intl.DateTimeFormat("pt-BR", {
                      timeZone: "America/Manaus",
                      dateStyle: "short",
                      timeStyle: "short",
                    }).format(data.account.purchasedAt)}
              </p>
              <p>
                Vendeu:{" "}
                <strong>
                  {data.seller
                    ? `${data.seller.id ? data.seller.id + " | " : ""}${data.seller.name}`
                    : "Não registrado"}
                </strong>
              </p>
              {data.journeyStage && stage[data.journeyStage] && (
                <p>Etapa: {stage[data.journeyStage]}</p>
              )}
              {!origin && (
                <p>
                  {data.account.dueAt === null
                    ? "Vencimento não iniciado"
                    : `Vencimento: ${receivableDate(data.account.dueAt)}`}
                </p>
              )}
            </section>
            {data.account.installment > 0 && (
              <p className="text-sm text-muted-foreground">
                Itens da venda completa. Esta conta corresponde à parcela{" "}
                {data.account.installment}.
              </p>
            )}
            <OperationalSaleReceipt
              compact
              lines={data.items.map((i) => ({
                key: i.key,
                name: i.name,
                quantity: i.quantity,
                saleUnit: i.saleUnit === "kg" ? "kg" : "unidade",
                unitCents: Math.round(i.subtotalCents / i.quantity),
                totalCents: i.subtotalCents,
                readOnly: true,
                ...orderItemNotePresentation(
                  i.details.map((d) => ({
                    label: d.text ? `${d.label}:` : undefined,
                    text: d.text || d.label,
                  })),
                ),
              }))}
            />
            <section className="border-t border-border pt-4 space-y-2">
              {origin && (
                <>
                  <p className="flex justify-between gap-3">
                    <span>Subtotal</span>
                    <strong>{money(data.orderTotals.subtotalCents)}</strong>
                  </p>
                  {data.orderTotals.deliveryCents > 0 && (
                    <p className="flex justify-between gap-3">
                      <span>Entrega</span>
                      <strong>{money(data.orderTotals.deliveryCents)}</strong>
                    </p>
                  )}
                  {data.orderTotals.discountCents > 0 && (
                    <p className="flex justify-between gap-3">
                      <span>Desconto</span>
                      <strong>{money(data.orderTotals.discountCents)}</strong>
                    </p>
                  )}
                  {data.orderTotals.interestCents > 0 && (
                    <p className="flex justify-between gap-3">
                      <span>Juros</span>
                      <strong>{money(data.orderTotals.interestCents)}</strong>
                    </p>
                  )}
                </>
              )}
              <p className="flex justify-between gap-3">
                <span>
                  {origin
                    ? "Total da venda"
                    : data.account.installment
                      ? "Valor da parcela"
                      : "Valor da venda"}
                </span>
                <strong>
                  {money(
                    origin
                      ? data.orderTotals.totalCents
                      : data.account.amountCents,
                  )}
                </strong>
              </p>
              <p className="flex justify-between gap-3 text-emerald-800 dark:text-emerald-200">
                <span>Recebido</span>
                <strong>
                  {money(
                    origin
                      ? data.orderTotals.receivedCents
                      : data.account.appliedCents,
                  )}
                </strong>
              </p>
              <p className="flex justify-between gap-3 font-bold">
                <span>Saldo a pagar</span>
                <span className="text-xl">
                  {money(
                    origin
                      ? data.orderTotals.balanceCents
                      : data.account.balanceCents,
                  )}
                </span>
              </p>
            </section>
            {data.payments.length > 0 && (
              <InlineOrderSection title="Pagamentos da venda">
                {data.payments.map((p) => (
                  <p key={p.key} className="border-b border-border py-3">
                    {methods[p.method] ?? p.method} · {money(p.amountCents)}
                    <br />
                    Recebeu: {p.actor.id ? p.actor.id + " | " : ""}
                    {p.actor.name} · {receivableDate(p.at)}
                  </p>
                ))}
              </InlineOrderSection>
            )}
            {origin && (
              <InlineOrderSection title="Histórico do pedido">
                <FinancialHistory scope={scope} order={data.account.order} />
              </InlineOrderSection>
            )}
          </>
        )}
      </div>
    </OperationalDialog>
  );
}
