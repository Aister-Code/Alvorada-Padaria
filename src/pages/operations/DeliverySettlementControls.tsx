import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import { Check, CreditCard, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { formatPaymentCents, netReceived } from "@/convex/operations/financeContracts";
import type { TerminalAction } from "@/convex/operations/terminalsContracts";
import { Button } from "@/components/ui/button";
import { CatalogMoneyInput } from "../catalog/_components/CatalogMoneyInput";
import { CatalogChoiceMarker, catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { useOrderCardControls } from "../catalog/_components/OrderSummaryCard";
import { parseCheckoutMoney } from "../catalog/_components/checkoutPayment";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { OperationalReasonField } from "../dashboard/_components/OperationalReasonField";
import type { FinanceScope } from "./PaymentControl";

type Outing = NonNullable<FunctionReturnType<typeof api.operations.terminals.settlement>>;
type Equipment = Outing["equipment"][number];
type Finance = FunctionReturnType<typeof api.operations.finance.detail>;
type FinancialEvent = FunctionReturnType<typeof api.operations.finance.events>["page"][number];
export type SettlementDialog = "payment" | "return" | "history";
type CashReceiptTarget = { index: number; at: number; amountCents: number; method: keyof typeof methods; action: "correct" | "card"; number?: string };

const terminalLabels: Record<string, string> = {
  keep_for_outing: "Mantida para as próximas saídas",
  request_return: "Devolução solicitada ao Caixa",
  undo_return_request: "Solicitação desfeita",
  return: "Recebimento confirmado pelo Caixa",
  correct_return: "Devolução corrigida",
};
const methods = { credit: "Cartão de crédito", debit: "Cartão de débito", pix: "Pix", cash: "Dinheiro" };
const dateTime = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short", timeStyle: "short", timeZone: "America/Manaus",
});
const field = `min-h-11 w-full rounded-lg border border-border bg-background px-2 ${catalogReadingTextClassName}`;

function correctionDetails(event: FinancialEvent) {
  const before: Finance["record"] = JSON.parse(event.before);
  const after: Finance["record"] = JSON.parse(event.after);
  if (event.action === "record_delivery_refund") {
    const refund = after?.refunds?.at(-1);
    return refund ? `${methods[refund.method]} · ${formatPaymentCents(refund.amountCents)} · Comprovante ${refund.reference}` : undefined;
  }
  const previous = [before?.receipt, ...(before?.supplements ?? [])];
  const current = [after?.receipt, ...(after?.supplements ?? [])];
  const changed = current.findIndex((part, index) =>
    part?.amountCents !== previous[index]?.amountCents || part?.method !== previous[index]?.method);
  const original = previous[changed];
  const updated = current[changed];
  return original && updated
    ? `${methods[original.method]} · ${formatPaymentCents(original.amountCents)} → ${methods[updated.method]} · ${formatPaymentCents(updated.amountCents)}`
    : undefined;
}

function useSettlementSave() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const last = useRef<{ key: string; operationId: string } | null>(null);
  async function save(key: string, run: (operationId: string) => Promise<unknown>, message: string) {
    if (pending.current) return false;
    pending.current = true;
    setBusy(true);
    setError("");
    if (last.current?.key !== key) last.current = { key, operationId: clientRequestId() };
    try {
      await run(last.current.operationId);
      last.current = null;
      toast.success(message);
      return true;
    } catch (failure) {
      const code = failure instanceof ConvexError ? String(failure.data) : "";
      setError({
        terminal_conflict: "A maquineta foi atualizada. Confira a situação e tente de novo.",
        terminal_needed_on_route: "A maquineta é necessária para uma saída em andamento.",
        terminal_invalid_state: "A situação da maquineta mudou. Confira o histórico.",
        finance_conflict: "O pagamento foi atualizado. Reabra a correção para revisar os valores.",
        finance_invalid_state: "Confira o recebimento, o valor e o comprovante antes de salvar.",
        delivery_pix_confirmation_pending: "Aguarde a confirmação do Pix para corrigir o pagamento.",
        client_forbidden: "Acesso não autorizado para esta ação.",
      }[code] ?? "Não foi possível confirmar o salvamento. Tente novamente.");
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return { busy, error, save };
}

function TerminalActionRow({
  scope, order, terminal, courier, correcting = false, onCorrected, linkedOrderAction, compact = false,
}: {
  scope: FinanceScope;
  order: BasketOrder;
  terminal: Equipment;
  courier: string;
  correcting?: boolean;
  compact?: boolean;
  onCorrected?: () => void;
  linkedOrderAction?: (key: string) => (() => void) | undefined;
}) {
  const client = useClientRequests();
  const { busy, error, save } = useSettlementSave();
  const [reason, setReason] = useState("");
  const [confirmationVersion, setConfirmationVersion] = useState<number | null>(null);
  const confirmOpen = terminal.canConfirm && confirmationVersion === terminal.version;
  async function act(action: TerminalAction) {
    const args = {
      credential: scope.credential, unit: scope.unit, settlementOrder: order,
      terminalId: terminal.id, action, expectedVersion: terminal.version,
      ...(action === "correct_return" ? { note: reason.trim() } : {}),
    };
    if (await save(JSON.stringify(args), operationId =>
      client.mutation(api.operations.terminals.change, { ...args, operationId }),
      terminalLabels[action] ?? "Alteração salva.")) {
      setConfirmationVersion(null);
      if (action === "correct_return") onCorrected?.();
    }
  }
  const kept = terminal.status === "kept";
  const status = {
    kept: "Mantida para próximas saídas",
    pending: compact ? "Aguardando confirmação física pelo Caixa" : terminalLabels.request_return,
    returned: terminalLabels.return,
  }[terminal.status as "kept" | "pending" | "returned"];
  return (
    <section className="min-w-0 space-y-2 border-t border-border pt-2" aria-label={terminal.name}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong className="inline-flex items-center gap-2"><CreditCard className="size-5 shrink-0" aria-hidden="true" />{terminal.name}</strong>
        {compact && terminal.status === "ready" ? <span role="status">Aguardando devolução</span> :
          <span>{terminal.orders.length} {terminal.orders.length === 1 ? "pedido" : "pedidos"}</span>}
      </div>
      {terminal.orders.length > 0 && (
        <ul className="flex flex-wrap items-center gap-2" aria-label={`Pedidos vinculados a ${terminal.name}`}>
          {terminal.orders.map(({ key, number }) => {
            const open = linkedOrderAction?.(key);
            return <li key={key}>{open ? (
              <Button type="button" variant="outline" className="min-h-11 px-2"
                aria-label={`Ver pedido ${number}`} onClick={open}>{number}</Button>
            ) : <span className="text-muted-foreground">Pedido {number}</span>}</li>;
          })}
        </ul>
      )}
      {correcting ? (
        <>
          <p>Confirme que a maquineta permaneceu com {courier}.</p>
          <OperationalReasonField label="Motivo da correção" value={reason} onChange={setReason} disabled={busy} multiline />
          <Button type="button" className="min-h-11 w-full" disabled={busy || reason.trim().length < 3}
            onClick={() => void act("correct_return")}>Confirmar correção</Button>
        </>
      ) : (
        <>
          {status && (
            <div className="flex min-w-0 items-center gap-2">
              <p role="status" className="min-w-0 flex-1 rounded-lg bg-muted px-2 py-1 font-semibold">{status}</p>
              {kept && terminal.canChoose && (
                <Button type="button" variant="ghost" className="min-h-11" disabled={busy}
                  aria-label={`Pedir devolução de ${terminal.name}`}
                  onClick={() => void act("request_return")}>
                  <RotateCcw aria-hidden="true" />
                  Pedir devolução
                </Button>
              )}
            </div>
          )}
          {terminal.canChoose && !kept && (
            <div className={terminal.canKeep ? "grid grid-cols-2 gap-2" : "flex"}>
              <Button type="button"
                className="min-h-11" disabled={busy} aria-label={`Devolver ${terminal.name}`}
                onClick={() => void act("request_return")}><RotateCcw aria-hidden="true" />{compact ? "Devolver maquineta" : "Devolver"}</Button>
              {terminal.canKeep && (
                <Button type="button" variant="outline" className="min-h-11" disabled={busy}
                  aria-label={`Manter ${terminal.name}`} onClick={() => void act("keep_for_outing")}><Check aria-hidden="true" />Manter</Button>
              )}
            </div>
          )}
          {terminal.canUndo && (
            <Button type="button" variant="ghost" className="min-h-11" disabled={busy}
              onClick={() => void act("undo_return_request")}>Desfazer solicitação</Button>
          )}
          {terminal.canConfirm && (
            <Button type="button" className="min-h-11 w-full" disabled={busy}
              onClick={() => setConfirmationVersion(terminal.version)}>{compact ? "Recolher maquineta" : "Conferir recebimento"}</Button>
          )}
        </>
      )}
      {confirmOpen && (
        <OperationalDialog open title="Devolução de maquineta" subtitle={terminal.name} busy={busy}
          onClose={() => { if (!busy) setConfirmationVersion(null); }}>
          <div className="space-y-3">
            <p>{courier}</p>
            <p>Confirme com a maquineta em mãos.</p>
            {error && <p role="alert" className="text-destructive">{error}</p>}
            <Button type="button" className="min-h-11 w-full" disabled={busy}
              onClick={() => void act("return")}>Confirmar recebimento</Button>
          </div>
        </OperationalDialog>
      )}
      {error && !confirmOpen && <p role="alert" className="text-destructive">{error}</p>}
    </section>
  );
}

export function DeliverySettlementEquipment({ scope, order, outing, fallback, linkedOrderAction, compact = false }: {
  scope: FinanceScope; order: BasketOrder; outing?: Outing | null;
  fallback?: ReactNode;
  compact?: boolean;
  linkedOrderAction?: (key: string) => (() => void) | undefined;
}) {
  const card = useOrderCardControls();
  return (
    <section className={`space-y-3 ${catalogReadingTextClassName}`} aria-label="Maquinetas da saída">
      {!compact && !card?.expandedSettlement && <h3 className="font-semibold">Maquinetas da saída</h3>}
      {outing?.equipment.length ? outing.equipment.map(terminal => (
        <TerminalActionRow key={terminal.id} scope={scope} order={order} terminal={terminal} courier={outing.courier}
          linkedOrderAction={linkedOrderAction} compact={compact} />
      )) : fallback ?? <p className="text-muted-foreground">Nenhuma maquineta vinculada a esta saída.</p>}
    </section>
  );
}

function PaymentCorrection({ scope, order, data, onClose, cashTarget }: {
  scope: FinanceScope; order: BasketOrder; data: Finance; onClose: () => void; cashTarget?: CashReceiptTarget;
}) {
  const receipts = [data.record?.receipt, ...(data.record?.supplements ?? [])];
  const [receiptIndex, setReceiptIndex] = useState(cashTarget?.index ?? 0);
  const receipt = receipts[receiptIndex];
  if (!data.record || !receipt || data.cancelled || !data.storeReturn)
    return <p role="status">Nenhum recebimento disponível para correção.</p>;
  if (cashTarget && (receipt.method !== cashTarget.method || receipt.fact.at !== cashTarget.at || receipt.amountCents !== cashTarget.amountCents))
    return <p role="status">O pagamento foi atualizado. Reabra a ação para revisar o recebimento.</p>;
  return (
    <div className="space-y-3">
      {!cashTarget && receipts.length > 1 && (
        <label className="grid gap-1">Recebimento
          <select className={field} value={receiptIndex} onChange={event => setReceiptIndex(Number(event.target.value))}>
            {receipts.map((part, index) => part && (
              <option key={index} value={index}>{methods[part.method]} · {formatPaymentCents(part.amountCents)} · {dateTime.format(part.fact.at)}</option>
            ))}
          </select>
        </label>
      )}
      <PaymentCorrectionForm key={receiptIndex} scope={scope} order={order} receiptIndex={receiptIndex}
        receipt={receipt} record={data.record} total={data.totalCents} onClose={onClose} cashAction={cashTarget?.action} />
    </div>
  );
}

function PaymentCorrectionForm({ scope, order, receipt, record, receiptIndex, total, onClose, cashAction }: {
  scope: FinanceScope;
  order: BasketOrder;
  receipt: NonNullable<NonNullable<Finance["record"]>["receipt"]>;
  record: NonNullable<Finance["record"]>;
  receiptIndex: number;
  total: number;
  onClose: () => void;
  cashAction?: CashReceiptTarget["action"];
}) {
  const client = useClientRequests();
  const { busy, error, save } = useSettlementSave();
  const [version] = useState(record.version);
  const refunds = (record.refunds ?? []).filter(part => part.receiptIndex === receiptIndex ||
    (part.receiptIndex === undefined && part.method === receipt.method));
  const refundable = receipt.amountCents - refunds.reduce((sum, part) => sum + part.amountCents, 0);
  const canRefund = refundable > 0 && (receipt.method === "credit" || receipt.method === "debit");
  const [refund, setRefund] = useState(cashAction === "card");
  const [method, setMethod] = useState(receipt.method);
  const [amount, setAmount] = useState(((cashAction === "card" ? refundable : receipt.amountCents) / 100).toFixed(2).replace(".", ","));
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const cents = parseCheckoutMoney(amount);
  const limit = refund ? refundable : total - netReceived(record) + receipt.amountCents;
  const valid = cents !== null && cents <= limit && reason.trim().length >= 3 &&
    (refund ? canRefund && cents > 0 && confirmed && reference.trim().length > 0
      : refunds.length === 0 && (cents !== receipt.amountCents || method !== receipt.method));
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!valid || cents === null) return;
    const args = {
      ...scope, mode: "caixa" as const, order, receiptIndex, expectedVersion: version,
      action: refund ? "record_delivery_refund" as const : "correct_delivery_receipt" as const,
      note: reason.trim(),
      payment: refund ? {
        method: receipt.method, amountCents: cents,
        reference: reference.trim(), confirmedExternalRefund: confirmed,
      } : { method, amountCents: cents },
    };
    if (await save(JSON.stringify(args), operationId =>
      client.mutation(api.operations.finance.change, { ...args, operationId }),
      refund ? "Estorno registrado." : "Pagamento corrigido.")) onClose();
  }
  return (
    <form onSubmit={event => void submit(event)} className="space-y-3">
      <div className="rounded-lg bg-muted p-2">
        <p className="font-semibold">Valor registrado · {formatPaymentCents(receipt.amountCents)}</p>
        <p>{methods[receipt.method]}</p>
      </div>
      {!cashAction && <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant={refund ? "outline" : "default"} className="min-h-11 whitespace-normal" aria-pressed={!refund}
          disabled={busy} onClick={() => setRefund(false)}>Ajustar registro</Button>
        <Button type="button" variant={refund ? "default" : "outline"} className="min-h-11 whitespace-normal" aria-pressed={refund}
          disabled={busy || !canRefund} onClick={() => {
            if (!refund) setAmount((refundable / 100).toFixed(2).replace(".", ","));
            setRefund(true);
          }}>Registrar estorno</Button>
      </div>}
      {refund ? (
        <label className="grid gap-1">Comprovante do estorno
          <input className={field} maxLength={120} required value={reference} disabled={busy} onChange={event => setReference(event.target.value)} />
        </label>
      ) : (
        <label className="grid gap-1">Forma registrada
          <select className={field} disabled={busy} value={method} onChange={event => setMethod(event.target.value as keyof typeof methods)}>
            {Object.entries(methods).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
      )}
      <label className="grid gap-1">{refund ? "Valor estornado" : "Valor recebido correto"}
        <CatalogMoneyInput className={field} value={amount} onValueChange={setAmount} disabled={busy} />
      </label>
      <OperationalReasonField label="Motivo da correção" value={reason} onChange={setReason} disabled={busy} multiline />
      {refund && (
        <Button type="button" role="checkbox" aria-checked={confirmed} variant="ghost" className="min-h-11 w-full justify-start whitespace-normal text-left"
          disabled={busy} onClick={() => setConfirmed(value => !value)}>
          <CatalogChoiceMarker active={confirmed} />Estorno já realizado na maquineta
        </Button>
      )}
      {error && <p role="alert" className="text-destructive">{error}</p>}
      <Button type="submit" className="min-h-11 w-full" disabled={busy || !valid}>
        {refund ? "Salvar estorno" : "Salvar correção"}
      </Button>
    </form>
  );
}

export function DeliverySettlementDialog({ kind, scope, order, onClose, cashTarget }: {
  kind: SettlementDialog; scope: FinanceScope; order: BasketOrder; onClose: () => void; cashTarget?: CashReceiptTarget;
}) {
  const orderProtocol = useOrderCardControls()?.protocol;
  const target = scope.mode === "caixa" ? cashTarget : undefined;
  const protocol = target?.number ?? orderProtocol;
  const data = useQuery(api.operations.finance.detail, kind === "payment" ? { ...scope, order } : "skip");
  const outing = useQuery(api.operations.terminals.settlement, kind !== "payment" && scope.unit === "matriz"
    ? { credential: scope.credential, unit: scope.unit, order, includeHistory: kind === "history" }
    : "skip");
  const financialEvents = useQuery(api.operations.finance.events, kind === "history"
    ? { ...scope, order, paginationOpts: { numItems: 50, cursor: null } } : "skip");
  const history = [
    ...(outing?.equipment.flatMap(terminal => terminal.history.map(event => ({
      id: event.id, at: event.at, title: `${terminal.name} · ${terminalLabels[event.action] ?? event.action}`,
      actor: event.actor, note: event.note, orders: event.orderNumbers, details: undefined,
    }))) ?? []),
    ...(financialEvents?.page.flatMap(event => {
      if (event.action !== "correct_delivery_receipt" && event.action !== "record_delivery_refund") return [];
      return [{
        id: event._id, at: event.at, actor: event.actor.name, note: event.note,
        orders: protocol ? [protocol] : [], details: correctionDetails(event),
        title: event.action === "correct_delivery_receipt" ? "Pagamento corrigido" : "Estorno registrado",
      }];
    }) ?? []),
  ].sort((a, b) => b.at - a.at);
  return (
    <OperationalDialog open title={{ payment: target?.action === "card" ? "Registrar estorno de cartão" : "Corrigir pagamento", return: "Corrigir devolução", history: "Histórico da saída" }[kind]}
      subtitle={kind === "payment" && protocol ? `Pedido ${protocol}` : undefined} onClose={onClose}>
      <div className={`space-y-3 ${catalogReadingTextClassName}`}>
        {kind === "payment" && (data
          ? <PaymentCorrection scope={scope} order={order} data={data} onClose={onClose} cashTarget={target} />
          : <p role="status">Carregando pagamento…</p>)}
        {kind === "return" && (outing === undefined ? <p role="status">Carregando maquinetas…</p>
          : outing?.equipment.some(terminal => terminal.canCorrect)
            ? outing.equipment.filter(terminal => terminal.canCorrect).map(terminal => (
              <TerminalActionRow correcting key={terminal.id} scope={scope} order={order}
                terminal={terminal} courier={outing.courier} onCorrected={onClose} />
            ))
            : <p role="status">Nenhuma devolução disponível para correção.</p>)}
        {kind === "history" && (history.length ? history.map(event => (
          <article key={event.id} className="space-y-1 border-b border-border pb-2">
            <p className="font-semibold">{event.title}</p>
            <p>{event.actor} · {dateTime.format(event.at)}</p>
            {event.orders.length > 0 && <p>{event.orders.map(number => `Pedido ${number}`).join(" · ")}</p>}
            {event.details && <p className="break-words">{event.details}</p>}
            {event.note && <p className="break-words text-muted-foreground">{event.note}</p>}
          </article>
        )) : <p role="status">{!financialEvents || (scope.unit === "matriz" && outing === undefined)
          ? "Carregando histórico…" : "Nenhuma correção ou movimentação registrada nesta saída."}</p>)}
      </div>
    </OperationalDialog>
  );
}
