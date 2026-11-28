import { useRef, useState } from "react";
import { useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { formatPaymentCents as money } from "@/convex/operations/financeContracts";
import { Button } from "@/components/ui/button";
import {
  CatalogChoiceMarker,
  catalogReadingTextClassName,
  catalogTotalMoneyClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { cashHandoffDetail, cashHandoffChange } from "./cashHandoffApi";
import { courierPeriodTime } from "./courierPeriodApi";
import { DepartureCheckRow } from "./DepartureCheckRow";
const methods: Record<string, string> = {
  cash: "Dinheiro",
  pix: "Pix",
  credit: "Crédito",
  debit: "Débito",
};
export function CashChangeHandoff({
  credential,
  unit,
  order,
  summary = true,
  showTotals = true,
  checklist = false,
  expedition = false,
  courierHome = false,
  deliveryStage = false,
}: {
  credential: string;
  unit: string;
  order: BasketOrder;
  summary?: boolean;
  showTotals?: boolean;
  checklist?: boolean;
  expedition?: boolean;
  courierHome?: boolean;
  deliveryStage?: boolean;
}) {
  const data = useQuery(
    cashHandoffDetail,
    unit === "matriz" ? { credential, unit, order } : "skip",
  );
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback();
  const [busy, setBusy] = useState(false);
  const flight = useRef(false),
    pending = useRef<{ key: string; id: string } | null>(null);
  async function act(action: "deliver" | "receive") {
    if (!data || flight.current) return;
    const args = {
      credential,
      unit,
      order,
      action,
      expectedVersion: data.version,
      fingerprint: data.fingerprint,
    };
    const key = JSON.stringify(args);
    if (pending.current?.key !== key)
      pending.current = { key, id: clientRequestId() };
    flight.current = true;
    setBusy(true);
    try {
      await http.mutation(cashHandoffChange, {
        ...args,
        operationId: pending.current.id,
      });
      pending.current = null;
      feedback.show({
        kind: "success",
        message:
          action === "deliver"
            ? "Entrega do troco registrada."
            : "Recebimento do troco confirmado.",
      });
    } catch (e) {
      feedback.show({
        kind: "error",
        message:
          e instanceof ConvexError && e.data === "finance_conflict"
            ? "Pedido ou troco atualizado. Confira os valores."
            : "Não foi possível registrar. Confira o troco e tente novamente.",
      });
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  if (!data) return expedition ? <p role="status">Conferindo o troco...</p> : null;
  if (checklist) {
    if (data.invalid) return <DepartureCheckRow label="Troco" status={deliveryStage ? "Valor a confirmar" : "Revisar pagamento"} compactStatus={deliveryStage} />;
    if (!data.required) return null;
    const value = money(data.changeCents > 0 ? data.changeCents : data.fundCents);
    const checked = data.acknowledged && !data.blocked;
    return (
      <>
        <DepartureCheckRow
          label={deliveryStage ? `Troco · ${value}` : courierHome ? `Recebi ${value} de troco` : `Recebi o troco · ${value}`}
          checked={checked}
          compactStatus={deliveryStage}
          status={
            checked ? "Confirmado" : busy ? "Registrando…" :
            deliveryStage && !data.canReceive ? "Pendente" :
            data.fundCents < data.changeCents ? "Aguardando o Caixa entregar" :
              data.canReceive ? courierHome ? "Registrado pelo Caixa" : "Toque após receber" : "Aguardando o entregador confirmar"
          }
          onCheck={data.canReceive && !busy ? () => void act("receive") : undefined}
        />
        {data.canDeliver && (
          <Button type="button" variant="outline" className="min-h-11 w-full"
            disabled={busy} onClick={() => void act("deliver")}>
            Entregar troco · {money(data.changeCents - data.fundCents)}
          </Button>
        )}
        {feedback.node}
      </>
    );
  }
  if (expedition) {
    if (!data.required && !data.invalid) return null;
    if (data.invalid) return <p className="text-amber-900 dark:text-amber-200">Revise o dinheiro e o troco na forma de pagamento do pedido.</p>;
    const amount = money(data.changeCents > 0 ? data.changeCents : data.fundCents);
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2">
          <span className={data.acknowledged ? "text-emerald-800 dark:text-emerald-200" : "text-muted-foreground"}>
            {data.acknowledged ? "Recebido pelo entregador" : data.fundCents >= data.changeCents
              ? "Entregue · aguardando confirmação" : "A entregar no Caixa"}
          </span>
          <strong className="tabular-nums">{amount}</strong>
        </div>
        {data.tenderCents !== null && (
          <p className="text-muted-foreground">Cliente pagará com {money(data.tenderCents)} para a parte de {money(data.cashCents)} em dinheiro.</p>
        )}
        {data.canDeliver && (
          <Button type="button" variant="outline" className="min-h-11 w-full" disabled={busy} onClick={() => void act("deliver")}>
            Entregar troco · {money(data.changeCents - data.fundCents)}
          </Button>
        )}
        {feedback.node}
      </div>
    );
  }
  if (!summary && !data.required && !data.invalid) return null;
  return (
    <section
      aria-label="Pagamento e troco da entrega"
      className={`min-w-0 space-y-3 border-t border-border pt-3 ${catalogReadingTextClassName}`}
    >
      {summary && (
        <>
          {showTotals && (
            <>
              <div className="flex justify-between gap-3">
                <span>Total</span>
                <strong className="tabular-nums">
                  {money(data.totalCents)}
                </strong>
              </div>
              {data.receivedCents > 0 && (
                <div className="flex justify-between gap-3 text-emerald-800 dark:text-emerald-200">
                  <span>Recebido</span>
                  <strong className="tabular-nums">
                    {money(data.receivedCents)}
                  </strong>
                </div>
              )}
              <div className="flex items-baseline justify-between gap-3">
                <strong>
                  {data.balanceCents > 0 ? "A receber na entrega" : "Pago"}
                </strong>
                <strong className={catalogTotalMoneyClassName}>
                  {money(data.balanceCents)}
                </strong>
              </div>
            </>
          )}
          {data.parts.map((p, i) => (
            <div key={i} className="flex justify-between gap-3">
              <span>{methods[p.method]}</span>
              <strong className="tabular-nums">{money(p.amountCents)}</strong>
            </div>
          ))}
          {data.tenderCents !== null && (
            <div className="flex justify-between gap-3">
              <span>Cliente pagará com</span>
              <strong className="tabular-nums">
                {money(data.tenderCents)}
              </strong>
            </div>
          )}
        </>
      )}
      {data.invalid ? (
        <p className="font-semibold text-amber-900 dark:text-amber-200">
          Confirme o valor em dinheiro e o troco na forma de pagamento.
        </p>
      ) : data.required ? (
        <>
          <div className="flex justify-between gap-3">
            <strong>{data.changeCents > 0 ? "Troco" : "Fundo de troco"}</strong>
            <strong className="tabular-nums">
              {money(data.changeCents > 0 ? data.changeCents : data.fundCents)}
            </strong>
          </div>
          <p className="font-semibold">
            {data.acknowledged
              ? "Troco recebido pelo entregador"
              : data.fundCents >= data.changeCents
                ? "Troco entregue · aguardando recebimento"
                : "Aguardando entrega do troco pelo caixa"}
          </p>
          {data.courier && (
            <p className="text-sm">Entregador · {data.courier.name}</p>
          )}
          {data.delivered && (
            <p className="text-sm text-muted-foreground">
              Caixa ·{" "}
              {data.delivered.actor?.id ? `${data.delivered.actor.id} · ` : ""}
              {data.delivered.actor?.name} ·{" "}
              {courierPeriodTime(data.delivered.at)}
            </p>
          )}
          {data.received && (
            <p className="text-sm text-muted-foreground">
              Recebido · {data.received.actor?.name} ·{" "}
              {courierPeriodTime(data.received.at)}
            </p>
          )}
          {data.canDeliver && (
            <Button
              type="button"
              variant="contextual"
              className="min-h-12 w-full whitespace-normal font-bold"
              disabled={busy}
              data-operational-guide-unit={unit} data-operational-guide-step={15}
              onClick={() => void act("deliver")}
            >
              Entregar troco · {money(data.changeCents - data.fundCents)}
            </Button>
          )}
          {data.canReceive && (
            <button
              type="button"
              role="checkbox"
              aria-checked={false}
              data-operational-guide-unit={unit} data-operational-guide-step={15}
              className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-border px-3 py-2 text-left font-bold"
              disabled={busy}
              onClick={() => void act("receive")}
            >
              <CatalogChoiceMarker active={false} disabled={busy} />
              Recebi {money(data.fundCents)} de troco
            </button>
          )}
        </>
      ) : data.cashCents > 0 ? (
        <p className="font-semibold">Sem troco</p>
      ) : null}
      {feedback.node}
    </section>
  );
}
