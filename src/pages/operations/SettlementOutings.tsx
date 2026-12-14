import { useRef, useState, type FormEvent } from "react";
import { pendingControl, usePendingActionNotice } from "./PendingActionNotice";
import { useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { CheckCircle2, ClipboardCheck, CreditCard } from "lucide-react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { DeliveryFilters } from "@/convex/operations/deliveryFilterContracts";
import { formatPaymentCents } from "@/convex/operations/financeContracts";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { OperationalActionsMenu } from "../dashboard/_components/OperationalActionsMenu";
import { useQueueRowsViewed, type QueueNoticeScope } from "../dashboard/_lib/useOperationalQueueNotices";
import { OrderCardStatus } from "../catalog/_components/ServiceCommunication";
import { CatalogMoneyInput } from "../catalog/_components/CatalogMoneyInput";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import { DeliverySettlementEquipment } from "./DeliverySettlementControls";
import { PaymentControl, type FinanceScope } from "./PaymentControl";

type Group = FunctionReturnType<typeof api.operations.finance.settlementOutings>["page"][number];
type Order = Group["orders"][number];
type Review = NonNullable<FunctionReturnType<typeof api.operations.finance.settlementOutingReview>>;
type ReviewOrder = Review["orders"][number];
type Payment = NonNullable<Order["planned"]>[number];
type Selection = { order: BasketOrder; number: string };
type Scope = Pick<FinanceScope, "credential" | "unit">;
const methods = {
  cash: ["Dinheiro", "border-emerald-600 dark:border-emerald-400"],
  pix: ["Pix", "border-teal-600 dark:border-teal-400"],
  credit: ["Crédito", "border-violet-600 dark:border-violet-400"],
  debit: ["Débito", "border-indigo-600 dark:border-indigo-400"],
  unknown: ["Forma pendente", "border-muted-foreground"],
} as const;
const time = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Manaus" });

function Payments({ values }: { values: Payment[] }) {
  const summed = new Map<Payment["method"], number>();
  for (const { method, amountCents } of values)
    summed.set(method, (summed.get(method) ?? 0) + amountCents);
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-2">
      {[...summed].map(([method, cents]) => (
        <div key={method} className={`min-w-0 border-s-[3px] ps-2 ${methods[method][1]}`}>
          <span className="block text-xs text-muted-foreground">{methods[method][0]}</span>
          <strong className="whitespace-nowrap tabular-nums">{formatPaymentCents(cents)}</strong>
        </div>
      ))}
    </div>
  );
}

function OrderAction({ row, onSelect }: { row: Order; onSelect: (row: Order) => void }) {
  const mobile = useIsMobile();
  const label = row.completed ? "Ver pagamento" : "Conferir acerto";
  const action = <Button type="button" variant="outline" onClick={() => onSelect(row)}>{label}</Button>;
  return mobile ? (
    <OperationalActionsMenu title={`Pedido ${row.number}`} label={`Ações do pedido ${row.number}`} orientation="vertical" closeOnAction>
      {action}
    </OperationalActionsMenu>
  ) : action;
}

function OrderPayments({ row }: { row: Order }) {
  const parts = row.planned ?? row.receivedInRoute;
  if (!parts.length && row.received?.length) {
    return (
      <>
        <span className="block text-xs text-muted-foreground">Recebido</span>
        <Payments values={row.received} />
      </>
    );
  }
  return parts.length ? (
    <>
      {!row.planned && <span className="block text-xs text-muted-foreground">Recebido em rota</span>}
      <Payments values={parts} />
    </>
  ) : <span className="text-sm text-muted-foreground">{row.planned || row.prepaid ? "Sem valor a cobrar" : "Sem registro na saída"}</span>;
}

function OrderStatus({ row }: { row: Order }) {
  if (row.paymentFailure)
    return (
      <div className="space-y-1">
        <OrderCardStatus tone="danger">Falha no pagamento</OrderCardStatus>
        <p className="text-sm font-semibold">{formatPaymentCents(row.balanceCents)} a receber</p>
        <p className="break-words text-sm">{row.paymentFailure}</p>
      </div>
    );
  return (
    <OrderCardStatus tone={row.issue ? "danger" : row.completed ? "success" : "warning"}>
      {row.issue ? "Divergência" : row.prepaid ? "Pago antes" : row.completed ? "Conferido" : "Pendente"}
    </OrderCardStatus>
  );
}

function Outing({ group, onSelect, onReview, reviewedOrder }: {
  group: Group;
  onSelect: (row: Order) => void;
  onReview: (order: BasketOrder) => void;
  reviewedOrder?: BasketOrder;
}) {
  const mobile = useIsMobile();
  const pending = group.orders.filter((row) => !row.completed).length;
  const received = group.orders.flatMap((row) => row.received ?? []);
  const planned = group.orders.flatMap((row) => row.planned ?? []);
  const legacy = group.orders.flatMap((row) => row.planned ? [] : row.receivedInRoute);
  const cash = group.orders.reduce((sum, row) => sum + row.cashToCheck, 0);
  const fund = group.orders.reduce((sum, row) => sum + row.cashFund, 0);
  return (
    <article data-operational-guide-scope className="space-y-2 rounded-xl border bg-card p-3">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h3 className="font-bold">{group.courier}</h3>
        <p className="text-sm text-muted-foreground">Saída {group.label} · {group.orders.length} {group.orders.length === 1 ? "pedido" : "pedidos"}</p>
      </div>
      <OrderCardStatus tone={pending || group.equipmentPending ? "warning" : "success"}>
        {pending ? `${pending} ${pending === 1 ? "pendência" : "pendências"}` : group.equipmentPending ? "Maquineta pendente" : "Conferida"}
      </OrderCardStatus>
    </div>
    {(pending > 0 || group.equipmentPending) && (
      <div className="space-y-2">
        {received.length > 0 && <Payments values={received} />}
        <Button type="button" data-operational-guide-step={10} className="min-h-11 w-full" onClick={() => onReview(group.orders[0].order)}>
          <ClipboardCheck aria-hidden="true" /> Conferir saída
        </Button>
      </div>
    )}
    <details
      open={pending > 0 || group.orders.some((row) =>
        JSON.stringify(row.order) === JSON.stringify(reviewedOrder))}
      className="rounded-lg border bg-card"
    >
      <summary className="min-h-11 px-3 py-2">
        <strong>Pedidos da saída</strong>
        <span className="block ps-4 text-xs text-muted-foreground">
          {group.departedAt ? `Ida ${time.format(group.departedAt)}` : "Ida sem registro"}
          {group.returnedAt ? ` · Volta ${time.format(group.returnedAt)}` : ""}
        </span>
      </summary>
      <div className="space-y-2 border-y bg-muted/45 px-3 py-2">
        {planned.length > 0 && <div className="space-y-1"><p className="text-sm font-semibold">A cobrar na saída</p><Payments values={planned} /></div>}
        {legacy.length > 0 && <div className="space-y-1"><p className="text-sm font-semibold">Recebido em rota · sem valor previsto registrado</p><Payments values={legacy} /></div>}
        {pending > 0 && (
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <span>Dinheiro esperado no acerto <strong className="tabular-nums">{formatPaymentCents(cash)}</strong></span>
            {fund > 0 && <span>Troco entregue <strong className="tabular-nums">{formatPaymentCents(fund)}</strong></span>}
          </div>
        )}
      </div>
      {mobile ? (
        <ul className="divide-y">
          {group.orders.map((row) => (
            <li key={JSON.stringify(row.order)} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2 p-2">
              <div className="min-w-0 break-words">
                <strong className="block">{row.customer}</strong>
                <span className="block text-xs text-muted-foreground">{row.number}</span>
                {!row.paymentFailure && <OrderStatus row={row} />}
              </div>
              <OrderPayments row={row} />
              <OrderAction row={row} onSelect={onSelect} />
              {row.paymentFailure && <div className="col-span-full"><OrderStatus row={row} /></div>}
            </li>
          ))}
        </ul>
      ) : (
        <table className="w-full table-auto text-left text-sm">
          <thead><tr className="border-b text-muted-foreground">
            <th scope="col" className="p-2">Cliente / pedido</th>
            <th scope="col" className="p-2">Forma e valor</th>
            <th scope="col" className="p-2">Conferência</th>
            <th scope="col" className="p-2">Ação</th>
          </tr></thead>
          <tbody className="divide-y">{group.orders.map((row) => (
            <tr key={JSON.stringify(row.order)}>
              <td className="p-2"><strong>{row.customer}</strong><span className="block text-xs text-muted-foreground">{row.number}</span></td>
              <td className="p-2"><OrderPayments row={row} /></td>
              <td className="p-2"><OrderStatus row={row} /></td>
              <td className="p-2"><OrderAction row={row} onSelect={onSelect} /></td>
            </tr>
          ))}</tbody>
        </table>
      )}
    </details>
    </article>
  );
}

type PageProps = {
  scope: Scope; filters?: DeliveryFilters; search: string;
  onSelect: (row: Order) => void;
  onReview: (order: BasketOrder) => void;
  reviewedOrder?: BasketOrder;
  parentQueueScope?: QueueNoticeScope; outerQueueScope?: QueueNoticeScope;
};
function OutingsPage({ scope, filters, search, onSelect, onReview, reviewedOrder, parentQueueScope, outerQueueScope, cursor = null }: PageProps & { cursor?: string | null }) {
  const page = useQuery(api.operations.finance.settlementOutings, {
    ...scope, ...(filters ? { filters } : {}), ...(search.trim() ? { search } : {}),
    paginationOpts: { numItems: 5, cursor },
  });
  const [more, setMore] = useState<string | null>(null);
  const tokens = page?.page.flatMap((group) => group.orders.map((row) => row.noticeToken));
  useQueueRowsViewed(parentQueueScope ?? null, "settlement", tokens);
  useQueueRowsViewed(outerQueueScope ?? null, "delivery", tokens);
  if (!page) return <p role="status">Carregando saídas…</p>;
  return (
    <>
      {cursor === null && page.isDone && page.page.length === 0 && <p>Nenhuma saída para conferir.</p>}
      {[...page.page].sort((a, b) =>
        Number(b.equipmentPending || b.orders.some((row) => !row.completed)) -
        Number(a.equipmentPending || a.orders.some((row) => !row.completed))
      ).map((group) => <Outing key={group.id} group={group} onSelect={onSelect} onReview={onReview} reviewedOrder={reviewedOrder} />)}
      {!page.isDone && !more && <Button type="button" variant="outline" onClick={() => setMore(page.continueCursor)}>Ver mais saídas</Button>}
      {more && <OutingsPage {...{ scope, filters, search, onSelect, onReview, reviewedOrder, parentQueueScope, outerQueueScope }} cursor={more} />}
    </>
  );
}

const orderKey = (order: BasketOrder) => JSON.stringify(order);
const cashFieldClass = "min-h-11 w-full rounded-lg border border-border bg-background px-3";

function parseCountedCash(value: string) {
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(value.trim())) return undefined;
  const cents = Math.round(Number(value.trim().replace(",", ".")) * 100);
  return Number.isSafeInteger(cents) && cents <= 1_000_000_000 ? cents : undefined;
}

function CashLine({ label, cents }: { label: string; cents: number }) {
  return <div className="flex flex-wrap justify-between gap-x-2"><dt>{label}</dt>
    <dd className="font-bold tabular-nums">{formatPaymentCents(cents)}</dd></div>;
}

function OutingReview({ scope, order, onClose, onBusyChange }: {
  scope: Scope; order: BasketOrder; onClose: () => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const review = useQuery(api.operations.finance.settlementOutingReview, { ...scope, order });
  const client = useClientRequests();
  const [counted, setCounted] = useState("");
  const [individual, setIndividual] = useState<ReviewOrder>();
  const [cashReview, setCashReview] = useState<ReviewOrder>();
  const [cashValue, setCashValue] = useState("");
  const [note, setNote] = useState("");
  const [finishedOrders, setFinishedOrders] = useState(false);
  const [busy, setBusy] = useState(false);
  const [submittedSnapshot, setSubmittedSnapshot] = useState<string>();
  const [error, setError] = useState("");
  const pendingNotice = usePendingActionNotice();
  const announceTransfer = useOrderTransferNotice();
  const outingFields = useRef<HTMLDivElement>(null);
  const inFlight = useRef(false);
  const attempt = useRef<{ signature: string; operationId: string } | undefined>(undefined);
  const updating = review?.snapshot === submittedSnapshot && submittedSnapshot !== undefined;
  const pending = review?.orders.filter((row) => !row.completed) ?? [];
  const cashOrders = pending.filter((row) => row.cashCents > 0);
  const expected = cashOrders.reduce((sum, row) => sum + row.cashCents, 0);
  const countedCents = parseCountedCash(counted);
  const cashMatches = countedCents === expected && cashOrders.every((row) => !row.problem);
  const difference = countedCents !== undefined && countedCents !== expected && cashOrders.length > 0;
  const eligible = pending.filter((row) => !row.problem && (row.cashCents === 0 || cashMatches));
  const canRecordDifference = difference && cashOrders.length === 1 && !cashOrders[0].problem;
  const recorded = review?.orders.flatMap((row) => row.received) ?? [];
  const canSubmit = eligible.length > 0 || canRecordDifference;
  const saving = busy || updating;
  function setWork(next: boolean) {
    setBusy(next);
    onBusyChange?.(next);
  }

  async function save(row?: ReviewOrder, cash = countedCents) {
    if (!review || inFlight.current || updating) return;
    const payload = {
      ...scope, order, snapshot: review.snapshot,
      ...(cash === undefined ? {} : { cashCounted: cash }),
      ...(row ? { reviewOrder: row.order, note: note.trim() } : {}),
    };
    const signature = JSON.stringify(payload);
    if (attempt.current?.signature !== signature)
      attempt.current = { signature, operationId: clientRequestId() };
    inFlight.current = true;
    setError("");
    setWork(true);
    try {
      const result = await client.mutation(api.operations.finance.checkSettlementOuting, { ...payload, operationId: attempt.current.operationId });
      if (result?.confirmed > 0) announceTransfer?.({
        title: "Acerto confirmado",
        protocol: row?.number,
      });
      attempt.current = undefined;
      setSubmittedSnapshot(review.snapshot);
      if (row) {
        setCashReview(undefined);
        setCounted("");
      }
    } catch (reason) {
      const code = reason instanceof ConvexError ? reason.data : "";
      setError(code === "finance_conflict" || code === "finance_operation_conflict"
        ? "A saída foi atualizada. Revise os pedidos e confira novamente."
        : code === "cash_shift_in_closing" ? "O turno está em fechamento. Use Voltar à conferência no Caixa se o repasse ainda aguarda confirmação."
        : code === "finance_settlement_equipment_pending" ? "Confirme o recebimento físico da maquineta antes de conferir o pedido."
        : "Não foi possível confirmar o acerto. Revise as pendências e tente novamente.");
    } finally {
      inFlight.current = false;
      setWork(false);
    }
  }

  function openOrder(row: ReviewOrder) {
    setError("");
    const cashProblem = row.cashCents > 0 &&
      (row.problem === "Diferença no acerto" || (!row.problem && difference));
    if (cashProblem) {
      setCashValue(row.differenceCents
        ? ((row.cashCents + row.differenceCents) / 100).toFixed(2).replace(".", ",")
        : cashOrders.length === 1 ? counted : "");
      setNote("");
      setCashReview(row);
    } else setIndividual(row);
  }

  function saveCash(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!cashReview) return;
    const cash = parseCountedCash(cashValue);
    if (cash !== cashReview.cashCents || note.trim().length < 3) {
      const form = event.currentTarget;
      const field = cash !== cashReview.cashCents ? "[data-pending-cash-value]" : "textarea";
      pendingNotice.show(cash !== cashReview.cashCents ? "Confira o dinheiro entregue." : "Informe o motivo da correção.",
        () => pendingControl(form, field));
      return;
    }
    void save(cashReview, cash);
  }

  const back = () => {
    if (busy) return;
    setError("");
    if (cashReview) setCashReview(undefined);
    else if (individual) setIndividual(undefined);
    else if (finishedOrders) setFinishedOrders(false);
    else onClose();
  };
  const title = cashReview ? `Revisar pedido ${cashReview.number}`
    : individual ? "Conferir acerto da entrega"
    : review?.released ? finishedOrders ? "Concluídos" : "Entregador liberado"
    : "Conferir saída";
  return (
    <OperationalDialog open title={title} subtitle={individual?.number ?? (review ? `${review.courier} · Saída ${review.label}` : undefined)}
      onClose={back} busy={busy}>
      {pendingNotice.node}
      {review === undefined ? <p role="status">Carregando saída…</p> : review === null ? <p>Saída indisponível.</p>
      : review.released ? (
        <div className="space-y-3">
          {finishedOrders ? <ul className="divide-y">{review.orders.map((row) => (
            <li key={orderKey(row.order)} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div><strong>Pedido {row.number}</strong><Payments values={row.received} /></div>
              <OrderCardStatus tone="success">Conferido</OrderCardStatus>
            </li>
          ))}</ul> : (
            <>
              <p role="status" className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="shrink-0 text-green-700 dark:text-green-300" aria-hidden="true" />
                Saída conferida
              </p>
              {review.equipment.filter((item) => item.status === "kept").map((item) => (
                <p key={item.id} className="flex items-center gap-2">
                  <CreditCard className="shrink-0" aria-hidden="true" /> {item.name} · Mantida para próximas saídas
                </p>
              ))}
              <Button type="button" className="min-h-11 w-full whitespace-normal" onClick={() => setFinishedOrders(true)}>
                Ver {review.orders.length} {review.orders.length === 1 ? "pedido" : "pedidos"} em Concluídos
              </Button>
            </>
          )}
        </div>
      ) : cashReview ? (
        <form className="space-y-3" onSubmit={saveCash} onInvalidCapture={(event) => {
          if (!(event.target instanceof HTMLTextAreaElement)) return;
          event.preventDefault();
          const field = event.target;
          pendingNotice.show("Informe o motivo da correção.", () => field);
        }}>
          <dl className="space-y-1 rounded-lg bg-muted p-3">
            <CashLine label="Troco a devolver" cents={cashReview.cashFund} />
            <CashLine label="Esperado no Caixa" cents={cashReview.cashCents} />
          </dl>
          <label className="block space-y-1">Dinheiro conferido no Caixa
            <CatalogMoneyInput data-pending-cash-value data-operational-guide-unit={scope.unit}
              data-operational-guide-step={!cashValue ? 10 : undefined} className={cashFieldClass} value={cashValue} onValueChange={setCashValue} disabled={saving} />
          </label>
          <label className="block space-y-1">Motivo da correção
            <textarea className={cashFieldClass} rows={2} maxLength={500} required minLength={3}
              data-operational-guide-unit={scope.unit} data-operational-guide-step={note.trim().length < 3 ? 20 : undefined}
              value={note} onChange={(event) => setNote(event.target.value)} disabled={saving} />
          </label>
          <Button type="submit" className="min-h-11 w-full whitespace-normal" disabled={saving}
            data-operational-guide-unit={scope.unit} data-operational-guide-step={cashValue && note.trim().length >= 3 ? 30 : undefined}>
            Salvar conferência do pedido
          </Button>
          <Button type="button" variant="ghost" onClick={back} disabled={busy}>Voltar à saída</Button>
        </form>
      ) : individual ? (
        <>
          <PaymentControl scope={{ ...scope, mode: "caixa" }} order={individual.order}
            showProgress={false} showHistory={false} showReceiptMethods onBusyChange={setWork} />
          <Button type="button" variant="ghost" onClick={back} disabled={busy}>Voltar à saída</Button>
        </>
      ) : (
        <div className="space-y-3">
          <section className="space-y-2 rounded-lg bg-[#eaf6f8] p-3 dark:bg-[#203740]" aria-label="Resumo financeiro da saída">
            <div className="flex flex-wrap justify-between gap-x-2 font-bold">
              <h3>Valores registrados</h3><span>{formatPaymentCents(recorded.reduce((sum, item) => sum + item.amountCents, 0))}</span>
            </div>
            <Payments values={recorded} />
            <dl className="space-y-1 border-t pt-2">
              <CashLine label="Troco a devolver" cents={pending.reduce((sum, row) => sum + row.cashFund, 0)} />
              <CashLine label="Dinheiro esperado no Caixa" cents={expected} />
            </dl>
            {expected > 0 && <label className="block space-y-1">Dinheiro contado no Caixa
              <CatalogMoneyInput data-pending-cash-count className={cashFieldClass} value={counted} onValueChange={setCounted}
                data-operational-guide-unit={scope.unit} data-operational-guide-step={countedCents === undefined ? 10 : undefined}
                disabled={saving} placeholder="Informe o valor contado" />
            </label>}
            {difference && <p role="status" className="font-semibold text-red-800 dark:text-red-300">
              {countedCents < expected ? "Falta no dinheiro contado" : "Sobra no dinheiro contado"} · {formatPaymentCents(Math.abs(expected - countedCents))}
            </p>}
          </section>
          {review.equipmentOrder && review.equipment.length > 0 && (
            <DeliverySettlementEquipment scope={{ ...scope, mode: "caixa" }} order={review.equipmentOrder}
              outing={{ courier: review.courier, equipment: review.equipment }} />
          )}
          <section aria-label="Pedidos da saída" ref={outingFields}>
            <h3 className="font-bold">Pedidos da saída</h3>
            <ul className="divide-y">{review.orders.map((row) => {
              const cashPending = !row.completed && row.cashCents > 0 && !cashMatches;
              const problem = row.problem ?? (cashPending ? difference ? "Diferença no dinheiro contado" : "Dinheiro a conferir" : null);
              return (
                <li key={orderKey(row.order)} className="space-y-1 py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong>Pedido {row.number}</strong>
                    <OrderCardStatus tone={row.completed ? "success" : problem ? "warning" : "success"}>
                      {row.completed ? "Conferido" : problem ? "Pendente" : "Apto"}
                    </OrderCardStatus>
                  </div>
                  <Payments values={row.received} />
                  {problem && <p className="text-sm text-red-800 dark:text-red-300">
                    {row.differenceCents && problem === "Diferença no acerto"
                      ? `${row.differenceCents < 0 ? "Falta" : "Sobra"} no acerto · ${formatPaymentCents(Math.abs(row.differenceCents))}`
                      : problem}
                  </p>}
                  {!row.completed && problem && <Button type="button" variant="outline" className="min-h-11" data-pending-settlement
                    data-operational-guide-unit={scope.unit} data-operational-guide-step={20}
                    disabled={saving} onClick={() => openOrder(row)}>Revisar pedido</Button>}
                </li>
              );
            })}</ul>
          </section>
          {canSubmit && <Button type="button" className="min-h-11 w-full whitespace-normal" disabled={saving}
            data-operational-guide-unit={scope.unit} data-operational-guide-step={eligible.length ? 15 : 30}
            onClick={() => void save()}>
            <ClipboardCheck aria-hidden="true" />
            {eligible.length === pending.length ? "Confirmar acerto da saída" : eligible.length
              ? `Confirmar ${eligible.length} ${eligible.length === 1 ? "pedido apto" : "pedidos aptos"}` : "Registrar divergência"}
          </Button>}
          {!canSubmit && pending.length > 0 && <Button type="button" className="min-h-11 w-full" aria-disabled="true" disabled={saving}
            onClick={(event) => {
              const dialog = event.currentTarget.closest("[role='dialog']");
              if (expected > 0 && countedCents === undefined)
                return pendingNotice.show("Informe o dinheiro contado no Caixa.", () => pendingControl(dialog, "[data-pending-cash-count]"));
              pendingNotice.show("Revise o pedido pendente antes de confirmar.", () => pendingControl(outingFields.current, "[data-pending-settlement]"));
            }}>Confirmar acerto da saída</Button>}
          {pending.length < review.orders.length && <p role="status">
            {review.orders.length - pending.length} de {review.orders.length} pedidos concluídos. Resolva as pendências para liberar o entregador.
          </p>}
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-destructive">{error}</p>}
    </OperationalDialog>
  );
}

export function SettlementOutings({
  scope, initial, clearInitial, onBusyChange, ...props
}: Omit<PageProps, "onSelect" | "onReview" | "reviewedOrder"> & {
  initial?: Selection; clearInitial: () => void; onBusyChange?: (busy: boolean) => void;
}) {
  const [selection, setSelection] = useState<Selection | null>(null);
  const [reviewedOrder, setReviewedOrder] = useState<BasketOrder>();
  const [outing, setOuting] = useState<BasketOrder>();
  const [busy, setBusy] = useState(false);
  const order = selection ?? initial;
  return (
    <OrderTransferNoticeBoundary key={`${scope.credential}:${scope.unit}`}>
      <OutingsPage {...props} scope={scope} reviewedOrder={order?.order ?? reviewedOrder}
        onSelect={setSelection} onReview={setOuting} />
      {outing && <OutingReview key={orderKey(outing)} scope={scope} order={outing}
        onClose={() => { setReviewedOrder(outing); setOuting(undefined); }} onBusyChange={onBusyChange} />}
      {order && (
        <OperationalDialog open title="Conferir acerto da entrega" subtitle={order.number} busy={busy}
          onClose={() => {
            if (busy) return;
            setReviewedOrder(order.order);
            setSelection(null);
            clearInitial();
          }}>
          <PaymentControl order={order.order} scope={{ ...scope, mode: "caixa" }}
            showProgress={false} showHistory={false} showReceiptMethods
            onBusyChange={(next) => { setBusy(next); onBusyChange?.(next); }} />
        </OperationalDialog>
      )}
    </OrderTransferNoticeBoundary>
  );
}
import { OrderTransferNoticeBoundary, useOrderTransferNotice } from "./OrderQueueTransition";
