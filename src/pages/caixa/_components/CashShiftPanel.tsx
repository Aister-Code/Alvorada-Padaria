import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { pendingControl, usePendingActionNotice } from "../../operations/PendingActionNotice";
import { useMutation, useQuery } from "convex/react";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import { ConvexError } from "convex/values";
import { ArrowLeft, ChevronDown, ClipboardCheck, FileText, LockKeyhole, Plus, ReceiptText, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type * as ShiftModule from "@/convex/operations/cashShift";
import { handoffTaskLimit, handoffTaskTitleLimit, type CashShiftRow, type HandoffTask, type ShiftDestination } from "@/convex/operations/cashShiftContracts";
import type { Id } from "@/convex/_generated/dataModel";
import { formatPaymentCents as money } from "@/convex/operations/financeContracts";
import { storeDay } from "@/convex/operations/deliveryFilterContracts";
import { CatalogMoneyInput } from "../../catalog/_components/CatalogMoneyInput";
import { parseCheckoutMoney } from "../../catalog/_components/checkoutPayment";
import { CatalogChoiceMarker, catalogSectionTitleClassName } from "../../catalog/_components/CatalogChoicePrimitives";
import { OperationalDialog } from "../../dashboard/_components/OperationalDialog";
import { OrderFinancialHistory } from "../../operations/OrderFinancialHistory";
import { PaymentControl } from "../../operations/PaymentControl";
import { clientRequestId } from "../../clientes/clientRequests";
import { CashShiftDifference, DifferenceReviewSummary } from "./CashShiftDifference";
import { CashShiftClosingChecklist } from "./CashShiftClosingChecklist";
import { CashLedgerActions } from "./CashLedgerActions";
import { CashManualMovement } from "./CashManualMovement";
import { cashierName, pendingCashHandoff, type CashShiftWorkspace } from "../_lib/cashierPresentation";

export { useCashShiftWorkspace } from "../_lib/cashierPresentation";

type API = ApiFromModules<{ shift: typeof ShiftModule }>["shift"];
type Scope = API["workspace"]["_args"];
type Workspace = CashShiftWorkspace;
type Shift = NonNullable<Workspace["shift"]>;
type ShiftTransfer = Shift["transfers"][number];
type Change = Omit<API["change"]["_args"], keyof Scope | "operationId">;
type LedgerRow = CashShiftRow & { runningCents: number; shiftId: Id<"cashShifts"> };
type ClosingStep = "count" | "destination" | "receipt";
type ClosingFlow = { shiftId: Shift["_id"]; step: ClosingStep; expanded: boolean };
type HandoffTaskDraft = { id: number; title: string; responsible: "next" | "current"; deadline: string };
const recipientsRef = makeFunctionReference<"query", Scope, API["recipients"]["_returnType"]>("operations/cashShift:recipients");
const originRef = makeFunctionReference<"query", API["origin"]["_args"], API["origin"]["_returnType"]>("operations/cashShift:origin");
const changeRef = makeFunctionReference<"mutation", API["change"]["_args"], API["change"]["_returnType"]>("operations/cashShift:change");
const dayRef = makeFunctionReference<"query", API["dayLedger"]["_args"], API["dayLedger"]["_returnType"]>("operations/cashShift:dayLedger");
const payoutAccountsRef = makeFunctionReference<"query", Scope, API["payoutAccounts"]["_returnType"]>("operations/cashShift:payoutAccounts");
const payoutRef = makeFunctionReference<"mutation", API["recordPayout"]["_args"], API["recordPayout"]["_returnType"]>("operations/cashShift:recordPayout");
const date = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Manaus" });
const bankDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Manaus" });
const shortDate = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Manaus" });
const hour = new Intl.DateTimeFormat("pt-BR", { timeStyle: "short", timeZone: "America/Manaus" });
const methods = { cash: "Dinheiro", credit: "Cartão de crédito", debit: "Cartão de débito", pix: "Pix", bank: "Liquidação bancária", movement: "Movimentação financeira", unknown: "Meio a conferir" };
const paymentGroups = [
  { key: "cash", label: methods.cash, tone: "border-s-amber-700/70 bg-amber-50 text-amber-950 dark:border-s-amber-300/60 dark:bg-amber-950/40 dark:text-amber-100" },
  { key: "pix", label: methods.pix, tone: "border-s-teal-700/70 bg-teal-50 text-teal-950 dark:border-s-teal-300/60 dark:bg-teal-950/40 dark:text-teal-100" },
  { key: "credit", label: methods.credit, tone: "border-s-violet-700/70 bg-violet-50 text-violet-950 dark:border-s-violet-300/60 dark:bg-violet-950/40 dark:text-violet-100" },
  { key: "debit", label: methods.debit, tone: "border-s-sky-700/70 bg-sky-50 text-sky-950 dark:border-s-sky-300/60 dark:bg-sky-950/40 dark:text-sky-100" },
  { key: "none", label: "Movimentos sem pagamento", tone: "border-s-muted-foreground/50 bg-muted text-foreground" },
] as const;
const destinations = { handoff: "Repassar ao próximo atendente", safe: "Enviar ao cofre", deposit: "Registrar depósito" };
const transferNames = { handoff: "Repasse de turno", safe: "Cofre da Matriz", deposit: "Depósito bancário" };
const closingTitle = "Fechamento de caixa";
const summarySurface = "rounded-xl bg-[#eaf6f8] dark:bg-[#203740]";
const summary = "space-y-2 p-3 " + summarySurface;
const list = "divide-y rounded-xl border bg-card";
const field = "grid gap-1 text-sm font-medium";
const control = "min-h-11 rounded-xl border bg-background px-3";
const errors: Record<string, string> = {
  cash_shift_in_closing: "Conclua ou volte à conferência do turno antes de receber outro pagamento.",
  cash_shift_conflict: "O turno foi atualizado. Confira os dados e tente novamente.",
  cash_shift_mismatch: "O dinheiro contado difere do esperado. Reconte ou confira os lançamentos.",
  cash_shift_pending: "Resolva as pendências e confira a prestação de contas antes de encerrar.",
  cash_shift_amount: "Confira o valor informado.",
  cash_shift_recipient: "Selecione um atendente autorizado a assumir o Caixa.",
  cash_shift_reference: "Informe a referência do comprovante ou do cofre.",
  cash_shift_handoff_tasks: "Confira a descrição, o responsável e o prazo de cada pendência.",
  cash_shift_difference_total: "A soma do rateio precisa ser igual à diferença na gaveta.",
  cash_shift_difference_stale: "A contagem ou o rateio mudou. Confira os valores e solicite nova validação.",
  cash_shift_difference_account: "Confira se a conta está ativa e é compatível com a diferença.",
  cash_shift_difference_employee: "Selecione um colaborador ativo da unidade.",
  client_forbidden: "Este perfil não pode confirmar essa operação.",
};

function Row({ label, value, total = false }: { label: string; value: number; total?: boolean }) {
  return <div className={"flex flex-wrap justify-between gap-x-3 " + (total ? "border-t pt-2 font-bold" : "")}>
    <dt>{label}</dt><dd className="ms-auto whitespace-nowrap tabular-nums">{money(value)}</dd>
  </div>;
}

function HandoffTasks({ tasks, title, origin }: { tasks: HandoffTask[]; title: string; origin?: string }) {
  return <section className="grid gap-1.5" aria-label={title}>
    <div className="flex items-center justify-between gap-2">
      <h3 className={catalogSectionTitleClassName}>{title}</h3>
      <span className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums">{tasks.length}</span>
    </div>
    {origin && <p className="text-xs text-muted-foreground">Registrado no turno de {cashierName(origin)}.</p>}
    <ul className="divide-y border-t">
      {tasks.map((task, index) => <li key={index} className="grid gap-0.5 py-2 text-sm [overflow-wrap:anywhere]">
        <strong>{task.title}</strong>
        <span className="text-xs text-muted-foreground">
          {cashierName(task.responsible.name)} · Até <time dateTime={new Date(task.dueAt).toISOString()}>{date.format(task.dueAt)}</time>
        </span>
      </li>)}
    </ul>
  </section>;
}

function firstName(name: string) {
  return name.trim().split(/\s+/u, 1)[0] || name;
}

function destinationLabel(row: CashShiftRow) {
  if (row.origin.kind === "difference") return [row.destination, row.employee].filter(Boolean).join(" · ");
  if (row.origin.kind === "manual") return row.destination;
  if (row.method === "bank") return row.destination;
  if (row.method === "pix") return row.destination ?? "Destino a conferir";
  if (row.method !== "credit" && row.method !== "debit") return undefined;
  const acquirer = row.terminal ?? row.destination ?? "Adquirente a conferir";
  if (row.payout) return acquirer + " · Liquidado em " + row.payout.destination;
  return row.cents > 0 ? acquirer + " · Repasse a confirmar" : acquirer;
}

function isFinancialTransfer(row: CashShiftRow) {
  return row.method === "movement" && row.origin.kind === "manual" && row.origin.operation === "transfer";
}

export function CashShiftPanel({
  scope, workspace: data, period, statement = false, onOpenStatement,
  compactHandoff = false, initialHandoff = false, onReceiptFocusChange,
}: {
  workspace: Workspace | undefined;
  scope: Scope; period: "day" | "shift"; statement?: boolean;
  onOpenStatement?: () => void;
  compactHandoff?: boolean;
  initialHandoff?: boolean;
  onReceiptFocusChange?: (focused: boolean) => void;
}) {
  const today = storeDay(Date.now());
  const [statementDay, setStatementDay] = useState(today);
  const [statementAccount, setStatementAccount] = useState("");
  const showDay = statement || period === "day";
  const daily = useQuery(dayRef, showDay && statementDay ? { ...scope, day: statement ? statementDay : today } : "skip");
  const people = useQuery(recipientsRef, data?.canClose ? scope : "skip");
  const change = useMutation(changeRef);
  const [movementOpen, setMovementOpen] = useState(false);
  const [closing, setClosing] = useState<ClosingFlow | null>(null);
  const [filter, setFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [expandedGroups, setExpandedGroups] = useState<ReadonlySet<string>>(() => new Set());
  const [detail, setDetail] = useState<{ row: LedgerRow; source: boolean } | null>(null);
  const [payout, setPayout] = useState<{ shiftId: Id<"cashShifts">; row: CashShiftRow } | null>(null);
  const [counted, setCounted] = useState<{ shiftId: Id<"cashShifts">; value: string } | null>(null);
  const [editDifference, setEditDifference] = useState(false);
  const [opening, setOpening] = useState("");
  const [nextFundInput, setNextFundInput] = useState("");
  const [destination, setDestination] = useState<ShiftDestination>("handoff");
  const [reference, setReference] = useState("");
  const [recipient, setRecipient] = useState("");
  const [handoffTasks, setHandoffTasks] = useState<HandoffTaskDraft[]>([]);
  const nextTaskId = useRef(0);
  const pendingNotice = usePendingActionNotice();
  const closingFields = useRef<HTMLDivElement>(null);
  const [confirm, setConfirm] = useState<{ shiftId: Shift["_id"]; destination: ShiftDestination } | null>(null);
  const [acceptedHandoff, setAcceptedHandoff] = useState<Shift["_id"]>();
  const [received, setReceived] = useState("");
  const [cancel, setCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<{ signature: string; id: string } | null>(null);
  const saving = useRef(false);
  const closingButton = useRef<HTMLButtonElement>(null);
  const shiftButton = useRef<HTMLButtonElement>(null);
  const receiptBackButton = useRef<HTMLButtonElement>(null);
  const wasReceiptFocused = useRef(false);
  const openInitialHandoff = useRef(initialHandoff && compactHandoff && !statement);
  const closingContentId = useId();
  const receiptTitleId = useId();
  const receiptErrorId = useId();
  const result = data?.shift;
  const ledger = data?.ledger;
  const reviewed = result?.status === "open" ? result.differenceReview : undefined;
  const previous = data?.previous;
  const canCount = data?.canClose || (reviewed && data?.canReceiveSafe);
  const defaultClosingShift = (canCount || result?.counted ? result : null) ?? previous;
  const incomingHandoff = pendingCashHandoff(data);
  const incomingShiftId = incomingHandoff?.shift._id;
  const viewerId = data?.viewerId;
  const awaitingSafeShiftId = compactHandoff && !statement && viewerId && result?.status === "closing" &&
    result.transfers.some(transfer => transfer.destination === "handoff" && transfer.confirmed &&
      transfer.recipient?.operatorId === viewerId) &&
    result.transfers.some(transfer => transfer.destination === "safe" && !transfer.confirmed)
    ? result._id
    : undefined;
  const focusedReceipt = compactHandoff && !statement && closing?.expanded && closing.shiftId === incomingShiftId
    ? incomingHandoff
    : undefined;
  const receiptIsFocused = Boolean(focusedReceipt);
  const hasWorkspace = Boolean(data);

  useEffect(() => {
    if (!openInitialHandoff.current || !hasWorkspace) return;
    openInitialHandoff.current = false;
    if (incomingShiftId) {
      setClosing({ shiftId: incomingShiftId, step: "receipt", expanded: true });
      setConfirm({ shiftId: incomingShiftId, destination: "handoff" });
    }
  }, [hasWorkspace, incomingShiftId]);

  useEffect(() => {
    // Preserve the opening notice when the cashier returns before the safe is confirmed.
    if (awaitingSafeShiftId) setAcceptedHandoff(awaitingSafeShiftId);
  }, [awaitingSafeShiftId]);

  useLayoutEffect(() => {
    onReceiptFocusChange?.(receiptIsFocused);
    if (receiptIsFocused) {
      receiptBackButton.current?.focus();
    } else if (wasReceiptFocused.current) {
      (shiftButton.current ?? closingButton.current)?.focus();
    }
    wasReceiptFocused.current = receiptIsFocused;
  }, [receiptIsFocused, onReceiptFocusChange]);

  useEffect(() => {
    if (closing?.expanded && !movementOpen) {
      closingButton.current?.scrollIntoView?.({ block: "start" });
    }
  }, [closing, movementOpen]);

  async function save(payload: Change, success: () => void) {
    if (saving.current) return;
    const signature = JSON.stringify(payload);
    if (request.current?.signature !== signature) request.current = { signature, id: clientRequestId() };
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      await change({ ...scope, ...payload, operationId: request.current.id });
      request.current = null;
      success();
    } catch (problem) {
      const key = problem instanceof ConvexError ? String(problem.data) : "";
      setError(errors[key] ?? "Não foi possível concluir. Confira o turno e tente novamente.");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  function go(step: ClosingStep) {
    setError("");
    setClosing(current => current ? { ...current, step } : current);
  }

  if (!data) return <p role="status" className="p-3">Carregando turno…</p>;
  if (movementOpen) return <CashManualMovement scope={scope} onBack={() => setMovementOpen(false)} onSaved={() => {
    setExpandedGroups(current => new Set([...current, "none"]));
    setMovementOpen(false);
  }} />;
  const open = !result || result.status === "closed";
  const canStart = data.canOpen && open;
  const countInput = counted && counted.shiftId === result?._id ? counted.value : reviewed ? (reviewed.countedCents / 100).toFixed(2).replace(".", ",") : "";
  const countedCents = parseCheckoutMoney(countInput);
  const nextFund = parseCheckoutMoney(nextFundInput);
  const validFund = nextFund !== null && nextFund > 0 && countedCents !== null && nextFund <= countedCents;
  const remaining = validFund ? countedCents - nextFund : 0;
  const countDifference = countedCents === null || !ledger ? null : countedCents - ledger.expectedCents;
  const checklist = ledger?.closingChecklist;
  const hasChecklistPending = Boolean(checklist &&
    (checklist.returns.length || checklist.equipment.length || checklist.settlements.length));
  const otherPending = Boolean(ledger && (ledger.pendingCount || ledger.custodyCents < 0 || ledger.unknownCount));
  const pending = hasChecklistPending || otherPending;
  const matchingReview = reviewed && reviewed.countedCents === countedCents && reviewed.expectedCents === ledger?.expectedCents ? reviewed : undefined;
  const canProceed = data.canClose && !pending && (countDifference === 0 || Boolean(matchingReview?.approved && !editDifference));
  const selectedShift = closing && [result, previous].find(shift => shift?._id === closing.shiftId);
  const nextShiftStarted = Boolean(closing && result?.status === "open" && result.previousShiftId === closing.shiftId);
  const expanded = Boolean(closing?.expanded && (selectedShift || nextShiftStarted));
  const displayedShift = expanded && selectedShift ? selectedShift : defaultClosingShift;
  const closingAvailable = Boolean(displayedShift || (expanded && nextShiftStarted));
  const step = expanded && selectedShift
    ? selectedShift.status === "open" ? closing?.step : "receipt"
    : undefined;
  const transfer = confirm && selectedShift?._id === confirm.shiftId && selectedShift.status === "closing"
    ? selectedShift.transfers.find(item => item.destination === confirm.destination && !item.confirmed)
    : undefined;
  const shiftShortcut = incomingHandoff ? "Receber turno" : result?.status === "open" && data.canClose ? "Trocar turno" : null;
  const acceptedAndOpened = acceptedHandoff !== undefined && result?.status === "open" && result.previousShiftId === acceptedHandoff;
  const pendingConfirmations = displayedShift?.status === "closing"
    ? displayedShift.transfers.filter(item => !item.confirmed).length
    : 0;
  const closingStatus = displayedShift?.status === "closed" || (expanded && nextShiftStarted && !selectedShift) ? "Concluído"
    : pendingConfirmations > 0 ? `${pendingConfirmations} ${pendingConfirmations === 1 ? "pendente" : "pendentes"}`
    : null;
  let runningCents = 0;
  const rows: LedgerRow[] = showDay ? daily?.rows ?? [] : result && ledger ? ledger.rows.map(row => {
    if (row.method === "cash") runningCents += row.cents;
    return { ...row, runningCents, shiftId: result._id };
  }) : [];
  const accountNames = (row: CashShiftRow) => row.financialAccounts ?? [row.method === "cash" && row.origin.kind !== "difference" ? "Dinheiro" :
    row.destination ?? row.terminal ?? "Destino a conferir"];
  const accountOptions = statement ? [...new Set(rows.flatMap(accountNames))].sort((a, b) => a.localeCompare(b, "pt-BR")) : [];
  const filtered = rows.filter(row => (filter === "all" || (!isFinancialTransfer(row) && (filter === "credit" ? row.cents > 0 : row.cents < 0))) &&
    (paymentFilter === "all" || (row.paymentMethod ?? "none") === paymentFilter) &&
    (!statement || !statementAccount || accountNames(row).includes(statementAccount)));
  const groupedLedger = !statement;
  const chronological = groupedLedger ? [...filtered].sort((a, b) => a.at - b.at) : filtered;
  const emptyPeriodMessage = statement
    ? "Nenhum lançamento neste período."
    : "Nenhum lançamento disponível neste período.";
  const manager = data.canReceiveSafe;

  function toggleGroup(key: string) {
    setExpandedGroups(current => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }

  function renderEntry(row: LedgerRow) {
    const transfer = isFinancialTransfer(row);
    const name = row.name + (row.number ? " #" + row.number : "");
    return <li key={row.shiftId + ":" + row.key} className={groupedLedger
      ? "grid min-h-11 grid-cols-[2.35rem_minmax(0,1fr)_auto_2.75rem] items-center gap-1 px-1.5"
      : "grid min-h-14 grid-cols-[minmax(0,1fr)_auto_auto_2.75rem] items-center gap-2 px-2 py-1"}>
      {groupedLedger && <time dateTime={new Date(row.at).toISOString()} className="text-xs tabular-nums text-muted-foreground">
        {row.method === "bank" || storeDay(row.at) !== today ? <span className="block">{shortDate.format(row.at)}</span> : null}
        {row.method !== "bank" && hour.format(row.at)}
      </time>}
      <div className={groupedLedger ? "min-w-0 break-words py-1 text-xs sm:text-sm" : "min-w-0 break-words"}>
        <strong>{name}</strong>
        {!groupedLedger && <p className="text-xs text-muted-foreground">{(row.method === "bank" ? bankDate : date).format(row.at)} · {methods[row.method]}</p>}
        {(!groupedLedger || row.method === "bank") && destinationLabel(row) && <p className="text-xs text-muted-foreground">{destinationLabel(row)}</p>}
        {row.method === "bank" && row.payout && <p className="text-xs text-muted-foreground">{row.payout.reference}</p>}
      </div>
      <strong className={"whitespace-nowrap tabular-nums " + (groupedLedger ? "text-xs sm:text-sm " : "text-sm ") +
        (transfer ? "" : row.cents < 0 ? "text-red-800 dark:text-red-300" : "text-emerald-800 dark:text-emerald-300")}>
        {transfer ? "" : row.cents < 0 ? "−" : row.cents ? "+" : ""}{money(Math.abs(row.cents))}
      </strong>
      {!groupedLedger && <span className="whitespace-nowrap text-xs tabular-nums">{row.method === "bank" ? "—" : money(row.runningCents)}</span>}
      {row.method !== "bank" && <CashLedgerActions scope={scope} row={row} manager={manager} subtleTrigger={groupedLedger}
        onDetails={source => setDetail({ row, source })}
        onPayout={manager && !row.payout && row.terminal && row.cents > 0 && ["credit", "debit"].includes(row.method) &&
          (row.name === "Recebimento de pedido" || row.name === "Venda do PDV") ? () => setPayout({ shiftId: row.shiftId, row }) : undefined} />}
    </li>;
  }

  function openClosing(shift: Shift) {
    setConfirm(null);
    setError("");
    setClosing(current => current?.shiftId === shift._id
      ? { ...current, expanded: true }
      : { shiftId: shift._id, step: shift.status === "open" ? "count" : "receipt", expanded: true });
  }

  function openTransferConfirmation(shiftId: Shift["_id"], target: ShiftDestination) {
    setError("");
    setConfirm({ shiftId, destination: target });
    setReceived("");
  }

  function collapseClosing() {
    setConfirm(null);
    setError("");
    setClosing(current => current ? { ...current, expanded: false } : current);
    closingButton.current?.focus();
  }

  function renderTransferForm(shift: Shift, item: ShiftTransfer, focused = false) {
    const handoff = item.destination === "handoff";
    return <form data-operational-guide-scope data-operational-guide-active={focused || undefined}
      data-operational-guide-unit={scope.unit} className="grid gap-2" onSubmit={event => {
      event.preventDefault();
      const value = parseCheckoutMoney(received);
      if (value !== item.amountCents) {
        const message = focused
          ? "Confira a contagem. O repasse é de " + money(item.amountCents) + "."
          : "O valor recebido precisa bater com o valor destinado.";
        const form = event.currentTarget;
        setError(message);
        pendingNotice.show(message, () => pendingControl(form, "[data-pending-shift-received]"));
        return;
      }
      void save({ action: "confirm", shiftId: shift._id, destination: item.destination, cashCents: value }, () => {
        if (focused) {
          setAcceptedHandoff(shift._id);
          collapseClosing();
        } else {
          setConfirm(null);
        }
      });
    }}>
      {focused && <div className="mb-1 flex items-center gap-2">
        <Button ref={receiptBackButton} type="button" variant="contextual" size="icon" disabled={busy} className="size-11 shrink-0"
          aria-label="Voltar aos lançamentos" onClick={collapseClosing}>
          <ArrowLeft aria-hidden className="size-5" />
        </Button>
        <h2 id={receiptTitleId} className={catalogSectionTitleClassName}>Receber turno</h2>
      </div>}
      {handoff && <dl className={summary}>
        <Row label={focused ? "Repasse de " + cashierName(shift.owner.name) : "Valor a receber"} value={item.amountCents} />
      </dl>}
      {handoff && item.tasks && item.tasks.length > 0 && <HandoffTasks tasks={item.tasks} title="Pendências do repasse" />}
      <label className={field}>Dinheiro recebido (R$)
        <CatalogMoneyInput data-pending-shift-received data-operational-guide-step={!received ? 10 : undefined}
          className={control} value={received} aria-invalid={focused && error ? true : undefined}
          aria-describedby={focused && error ? receiptErrorId : undefined}
          onValueChange={value => { setReceived(value); if (focused && error) setError(""); }} />
      </label>
      {error && <p id={focused ? receiptErrorId : undefined} role="alert" className="text-sm text-red-800 dark:text-red-300">{error}</p>}
      <div className="flex flex-wrap gap-2">
        {!focused && <Button type="button" variant="outline" className="min-h-11" disabled={busy}
          onClick={() => { setConfirm(null); setError(""); }}>Voltar</Button>}
        <Button type="submit" data-operational-guide-step={received ? 20 : undefined} variant="contextualSelected" className="min-h-11 flex-1" disabled={busy} aria-disabled={focused && !received || undefined}>
          {focused ? "Confirmar recebimento" : "Confirmar valor recebido"}
        </Button>
      </div>
    </form>;
  }

  function close(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!result || !data?.canClose || busy) return;
    if (countedCents === null || !canProceed) {
      if (pending) {
        pendingNotice.show("Resolva as pendências antes de encerrar.", undefined, "Caixa");
      } else if (matchingReview && !matchingReview.approved && !editDifference) {
        pendingNotice.show("Aguarde a validação do rateio.", data.canReceiveSafe ? () => {
          go("count");
          requestAnimationFrame(() => pendingControl(closingFields.current, "[data-pending-shift-approval]")?.focus());
          return null;
        } : undefined, data.canReceiveSafe ? undefined : "Gerência");
      } else {
        pendingNotice.show("Confira o dinheiro contado.", () => {
          go("count");
          requestAnimationFrame(() => pendingControl(closingFields.current, "[data-pending-shift-count]")?.focus());
          return null;
        });
      }
      return;
    }
    const form = event.currentTarget;
    if (countedCents > 0 && destination === "handoff" && !validFund) {
      pendingNotice.show("Confira o valor que fica no caixa.", () => pendingControl(form, "[data-pending-shift-fund]"));
      return;
    }
    const isHandoff = destination === "handoff" && countedCents > 0 && nextFund !== null;
    const tasks = isHandoff ? handoffTasks.map(task => ({
      title: task.title.trim(),
      responsibleId: task.responsible === "next" ? recipient as Id<"operators"> : result.owner.operatorId,
      dueAt: Date.parse(task.deadline + "-04:00"), // Matriz uses the America/Manaus time zone.
    })) : [];
    if (tasks.some(task => !task.title || !task.responsibleId || !Number.isFinite(task.dueAt))) {
      const invalid = tasks.findIndex(task => !task.title || !task.responsibleId || !Number.isFinite(task.dueAt));
      const task = tasks[invalid];
      const selector = !task.responsibleId ? "[data-pending-shift-recipient]" :
        `[data-shift-task="${invalid}"] [data-pending-shift-${!task.title ? "title" : "deadline"}]`;
      pendingNotice.show(errors.cash_shift_handoff_tasks, () => pendingControl(form, selector));
      return;
    }
    void save({
      action: "close", shiftId: result._id, cashCents: countedCents, destination,
      ...(destination === "safe" && countedCents > 0 && data.soloShiftAuthorized ? { soloClose: true } : {}),
      ...(countDifference !== 0 && matchingReview?.approved ? { differenceId: matchingReview.id } : {}),
      ...(isHandoff ? { recipientId: recipient as Id<"operators">, openingCents: nextFund } : {}),
      ...(tasks.length ? { handoffTasks: tasks } : {}),
      ...(reference.trim() ? { reference: reference.trim() } : {}),
    }, () => {
      setNextFundInput("");
      setRecipient("");
      setHandoffTasks([]);
      setReference("");
      setDestination("handoff");
      go("receipt");
    });
  }

  function updateHandoffTask(id: number, change: Partial<Omit<HandoffTaskDraft, "id">>) {
    setHandoffTasks(current => current.map(task => task.id === id ? { ...task, ...change } : task));
    if (error) setError("");
  }

  if (focusedReceipt) return (
    <div className="mx-auto w-full max-w-2xl p-3 sm:p-4">
      {pendingNotice.node}
      <section className="min-w-0 rounded-xl border bg-card p-3" aria-labelledby={receiptTitleId}>
        {renderTransferForm(focusedReceipt.shift, focusedReceipt.transfer, true)}
      </section>
    </div>
  );

  return <section className="mx-auto grid w-full max-w-2xl gap-3 p-3 sm:p-4" aria-label={statement ? "Extrato" : showDay ? "Caixa do dia" : "Caixa do turno"}>
    {pendingNotice.node}
    {statement && !result && data.activeOwner &&
      <p className="rounded-xl border p-3">Turno sob responsabilidade de {data.activeOwner}.</p>}
    <>
      <div className={`flex min-w-0 items-center gap-1.5 ${groupedLedger && shiftShortcut ? "max-[447px]:gap-1" : ""}`}>
        <h2 className={`mr-auto min-w-0 truncate ${catalogSectionTitleClassName}${groupedLedger && shiftShortcut ? " max-[447px]:text-sm max-[351px]:text-[13px]" : ""}`}>{statement ? "Extrato" : "Lançamentos"}</h2>
        {groupedLedger && (
          <>
            {shiftShortcut && result && (
              <Button ref={shiftButton} type="button" variant={incomingHandoff ? "contextualSelected" : "contextual"} size="sm"
                className="min-h-11 px-1.5 text-xs sm:px-2 sm:text-sm" disabled={busy}
                aria-controls={closingContentId} aria-expanded={expanded && selectedShift?._id === result._id}
                onClick={() => {
                  openClosing(result);
                  if (incomingHandoff) {
                    openTransferConfirmation(result._id, "handoff");
                  } else if (destination !== "handoff") {
                    setDestination("handoff");
                    setReference("");
                  }
                  closingButton.current?.focus({ preventScroll: true });
                }}>
                {shiftShortcut}
              </Button>
            )}
            {onOpenStatement && (
              <Button type="button" variant="ghost" size="sm" onClick={onOpenStatement}
                className="min-h-11 gap-1 px-1.5 text-xs has-[>svg]:px-1.5 sm:px-2 sm:text-sm">
                <ReceiptText aria-hidden="true" className={`hidden size-4 ${shiftShortcut ? "min-[448px]:block" : "min-[351px]:block"}`} />
                Extrato
              </Button>
            )}
            <Button type="button" aria-label="Novo lançamento" className="min-h-11 gap-1 bg-[#515735] px-2 text-xs text-[#f7c6a8] hover:bg-[#444a2f] has-[>svg]:px-2 dark:bg-[#3d4634] dark:hover:bg-[#4b5439] sm:text-sm" onClick={() => setMovementOpen(true)}>
              <Plus aria-hidden="true" className={`size-4 ${shiftShortcut ? "max-[351px]:size-3.5" : ""}`} />
              <span className={shiftShortcut ? "max-[447px]:hidden" : undefined}>Novo lançamento</span>
              {shiftShortcut && <span aria-hidden="true" className="min-[448px]:hidden">Novo</span>}
            </Button>
          </>
        )}
      </div>
      <div className="grid grid-cols-[minmax(0,.9fr)_minmax(0,1.2fr)] gap-2">
        <label className={field + " min-w-0"}><span className={groupedLedger ? "sr-only" : undefined}>Tipo de lançamento</span>
          <select className={control + " min-w-0 w-full"} value={filter} onChange={event => setFilter(event.target.value)}>
            <option value="all">Todos</option><option value="credit">Entradas</option><option value="debit">Saídas</option>
          </select>
        </label>
        <label className={field + " min-w-0"}><span className={groupedLedger ? "sr-only" : undefined}>Forma de pagamento</span>
          <select className={control + " min-w-0 w-full"} value={paymentFilter} onChange={event => {
            const value = event.target.value;
            setPaymentFilter(value);
            if (value !== "all" && groupedLedger) setExpandedGroups(current => new Set([...current, value]));
          }}>
            <option value="all">Todas as formas</option>
            {paymentGroups.map(group => <option key={group.key} value={group.key}>{group.key === "none" ? "Sem pagamento" : group.label}</option>)}
          </select>
        </label>
      </div>
      {statement && <div className="grid gap-2 rounded-xl border bg-card p-3 sm:grid-cols-2">
        <label className={field}>Data<Input type="date" className={"w-full min-w-0 " + control} max={today} value={statementDay}
          onChange={event => { setStatementDay(event.target.value); setStatementAccount(""); }} /></label>
        <label className={field}>Conta ou destino<select className={"w-full min-w-0 " + control} value={statementAccount}
          onChange={event => setStatementAccount(event.target.value)}>
          <option value="">Todas as contas</option>
          {accountOptions.map(option => <option key={option} value={option}>{option}</option>)}
        </select></label>
      </div>}
      {showDay && !statementDay && <p className="text-sm text-muted-foreground">Selecione a data do extrato.</p>}
      {showDay && statementDay && !daily && <p role="status">Carregando lançamentos do dia…</p>}
      {statement && daily?.limited && <p className="text-sm text-muted-foreground">A lista mostra os turnos que seu perfil pode consultar.</p>}
      {groupedLedger && compactHandoff && incomingHandoff && <dl className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
        <Row label={"Repasse de " + cashierName(incomingHandoff.shift.owner.name)} value={incomingHandoff.transfer.amountCents} />
      </dl>}
      {filtered.length > 0 && (groupedLedger ? <div className="grid gap-1.5" aria-label="Lançamentos por forma de pagamento">
        {paymentGroups.map(group => {
          const entries = chronological.filter(row => (row.paymentMethod ?? "none") === group.key);
          if (!entries.length) return null;
          const net = entries.reduce((sum, row) => sum + (isFinancialTransfer(row) ? 0 : row.cents), 0);
          return <details key={group.key} open={expandedGroups.has(group.key)} className="group/payment min-w-0 overflow-hidden rounded-xl border bg-card">
            <summary className={"flex min-h-11 cursor-pointer list-none items-center gap-2 border-s-4 px-2 py-1.5 text-xs sm:text-sm [&::-webkit-details-marker]:hidden " + group.tone}
              onClick={event => { event.preventDefault(); toggleGroup(group.key); }}>
              <span className="min-w-0 flex-1"><strong>{group.label}</strong><span className="ms-1 text-muted-foreground" aria-label={`${entries.length} lançamentos`}>· {entries.length}</span></span>
              <strong className="shrink-0 whitespace-nowrap tabular-nums"><span className="sr-only">Subtotal líquido </span>{money(net)}</strong>
              <ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open/payment:rotate-180" />
            </summary>
            <ol className="divide-y border-t" aria-label={group.label}>{entries.map(renderEntry)}</ol>
          </details>;
        })}
      </div> : <>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_auto_2.75rem] gap-2 px-2 text-xs text-muted-foreground">
          <span>Lançamento</span><span>Valor</span><span>Saldo caixa</span>
        </div>
        <ol className={list}>{filtered.map(renderEntry)}</ol>
      </>)}
      {filtered.length === 0 && (!showDay || daily) && <p className="text-sm text-muted-foreground">
        {rows.length ? "Nenhum lançamento com estes filtros." : emptyPeriodMessage}
      </p>}
      {!statement && result && ledger && (result.status === "open" || ledger.custodyCents !== 0) && <dl className={summary}>
        {result.status === "open" && <Row label="Saldo esperado na gaveta" value={ledger.balanceCents} total />}
        {ledger.custodyCents < 0 && <Row label="Troco de PC em trânsito ou pendente" value={-ledger.custodyCents} />}
        {ledger.custodyCents > 0 && <Row label="Troco de PC recebido de outro turno" value={ledger.custodyCents} />}
      </dl>}
      {groupedLedger && compactHandoff && (acceptedAndOpened || awaitingSafeShiftId) &&
        <p role="status" className="rounded-xl bg-emerald-50 p-2.5 text-sm text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
          {acceptedAndOpened && result
            ? "Repasse recebido. Turno de " + cashierName(result.owner.name) + " aberto."
            : "Repasse recebido. Aguardando confirmação do cofre pela gerência."}
        </p>}
      {!statement && data.receivedHandoff && <div className="rounded-xl border bg-card p-3">
        <HandoffTasks tasks={data.receivedHandoff.tasks} title="Pendências após a troca" origin={data.receivedHandoff.from.name} />
      </div>}
    </>
    {!statement && <section className="min-w-0 rounded-xl border bg-card" aria-label={closingTitle}>
      <Button ref={closingButton} type="button" variant="contextualSelected"
        aria-expanded={closingAvailable ? expanded : undefined} aria-controls={closingAvailable ? closingContentId : undefined}
        disabled={busy || !closingAvailable}
        aria-label={closingStatus ? closingTitle + ", " + closingStatus : closingTitle}
        className="min-h-12 w-full justify-between gap-2 whitespace-normal rounded-xl px-3 text-start font-semibold text-[#f7c6a8] hover:text-[#f7c6a8] dark:bg-[#3d4634] dark:text-[#f7c6a8] dark:hover:bg-[#4b5439]"
        onClick={() => {
          if (expanded) collapseClosing();
          else if (defaultClosingShift) {
            if (defaultClosingShift.status === "open" && closing?.shiftId !== defaultClosingShift._id) setDestination("safe");
            openClosing(defaultClosingShift);
            if (compactHandoff && defaultClosingShift._id === incomingShiftId) openTransferConfirmation(defaultClosingShift._id, "handoff");
          }
        }}>
        <ClipboardCheck aria-hidden="true" className="size-5" />
        <span className="min-w-0 flex-1">{closingTitle}</span>
        {closingStatus && <span className={"shrink-0 rounded-md px-1.5 py-1 text-xs font-semibold " + (pendingConfirmations
          ? "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
          : "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200")}>{closingStatus}</span>}
        {closingAvailable
          ? <ChevronDown aria-hidden="true" className={"size-4 " + (expanded ? "rotate-180" : "")} />
          : <LockKeyhole aria-hidden="true" className="size-4" />}
      </Button>
      <div ref={closingFields} id={closingContentId} hidden={!expanded} data-operational-guide-scope
        data-operational-guide-active={expanded || undefined} data-operational-guide-unit={scope.unit}
        className={expanded ? "grid min-w-0 gap-2.5 border-t p-2.5 sm:p-3" : undefined}>
        {result && ledger && step === "count" && <>
          <CashShiftClosingChecklist scope={scope} shiftId={result._id} checklist={checklist} otherPending={otherPending} />
          <h3 className={catalogSectionTitleClassName}>2. Conferência da gaveta</h3>
          <p className="text-sm text-muted-foreground">{result.owner.name} · {date.format(result.opened.at)}</p>
          <dl className={summary}>
              {ledger.drawerSummary && <>
                <Row label="Fundo de troco" value={result.openingCents} />
                <Row label="Dinheiro recebido líquido" value={ledger.drawerSummary.cashReceiptsCents} />
                <Row label="Sangrias" value={-ledger.drawerSummary.withdrawalsCents} />
                {ledger.drawerSummary.otherCents !== 0 && <Row label="Outros movimentos em dinheiro" value={ledger.drawerSummary.otherCents} />}
              </>}
              <Row label="Saldo esperado" value={ledger.expectedCents} total />
          </dl>
          {data.canClose && <label className={field}>Dinheiro contado (R$)
            <CatalogMoneyInput data-pending-shift-count data-operational-guide-step={countDifference === null ? 10 : undefined}
              className={control} value={countInput} onValueChange={value => {
              setCounted({ shiftId: result._id, value });
              setEditDifference(false);
              setError("");
            }} />
          </label>}
          {data.canClose && countDifference === 0 && <p role="status">Contagem confere.</p>}
          {data.canClose && countDifference !== null && countDifference !== 0 && <p role="status">
            {countDifference > 0 ? "Sobra" : "Falta"} de {money(Math.abs(countDifference))}.
          </p>}
          {matchingReview && !editDifference && (data.canClose || data.canReceiveSafe) && <section className="grid gap-3 rounded-xl border bg-card p-3">
            <DifferenceReviewSummary review={matchingReview} />
            {data.canClose && <Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={() => setEditDifference(true)}>Editar rateio</Button>}
            {data.canReceiveSafe && !matchingReview.approved && <Button type="button" className="min-h-11" data-pending-shift-approval disabled={busy || pending}
              data-operational-guide-step={20}
              onClick={() => void save({ action: "approve_difference", shiftId: result._id, differenceId: matchingReview.id }, () => setEditDifference(false))}>Validar ajuste</Button>}
          </section>}
          {data.canClose && countedCents !== null && countDifference !== null && countDifference !== 0 && (!matchingReview || editDifference) &&
            <div data-pending-shift-rateio><CashShiftDifference key={[result._id, ledger.expectedCents, countedCents, matchingReview?.id].join(":")}
              scope={scope} shiftId={result._id} delta={countDifference} countedCents={countedCents} initialReview={matchingReview} busy={busy || pending}
              onRequest={(lines, reason) => void save({ action: "request_difference", shiftId: result._id, cashCents: countedCents,
                expectedCents: ledger.expectedCents, differenceLines: lines, reference: reason, ...(reviewed ? { differenceId: reviewed.id } : {}),
              }, () => setEditDifference(false))} /></div>}
          {!data.canClose && (!reviewed || !matchingReview) && <p role="status" className="text-sm text-muted-foreground">
            {reviewed ? "O saldo esperado mudou. Aguarde uma nova contagem do operador." : "A contagem é informada pelo operador do turno."}
          </p>}
          <h3 className={catalogSectionTitleClassName}>3. Repasse ao cofre</h3>
          {pending && <p className="text-sm text-muted-foreground">Resolva as pendências da etapa 1 para liberar o repasse.</p>}
          {data.canClose && (countDifference === null || countDifference === 0 || (matchingReview?.approved && !editDifference)) &&
            <Button type="button" data-operational-guide-step={30} variant="contextualSelected" className="min-h-11" disabled={busy} aria-disabled={!canProceed || undefined}
              onClick={() => {
                if (canProceed) return go("destination");
                if (pending) return pendingNotice.show("Resolva as pendências antes de encerrar.", undefined, "Caixa");
                const selector = matchingReview && !editDifference ? "[data-pending-shift-approval]" :
                  countDifference === null ? "[data-pending-shift-count]" : "[data-pending-shift-rateio] input, [data-pending-shift-rateio] textarea";
                const target = () => pendingControl(closingFields.current, selector);
                if (matchingReview && !editDifference) return pendingNotice.show("Valide o rateio antes de avançar.", target, data.canReceiveSafe ? undefined : "Gerência");
                pendingNotice.show(countDifference === null ? "Informe o dinheiro contado." : "Confira a diferença e informe o rateio.", target);
              }}>Continuar</Button>}
        </>}
        {result && ledger && step === "destination" && <>
          <p className="text-sm font-semibold">3. Repasse ao cofre</p>
          <h3 className={catalogSectionTitleClassName}>{destination === "handoff" && countedCents ? "Transferir turno" : "Destinar o dinheiro"}</h3>
          <form className="grid gap-3" onSubmit={close} onInvalidCapture={(event) => {
            if (!(event.target instanceof HTMLElement)) return;
            event.preventDefault();
            const field = event.target;
            pendingNotice.show(field.getAttribute("data-pending-shift-message") || "Confira o campo pendente.", () => field);
          }}>
            {Boolean(countedCents) && <>
              <fieldset className="grid gap-2">
                <legend className="mb-2 font-bold">Destino</legend>
                {Object.entries(destinations).map(([key, label]) => <label key={key} className="flex min-h-11 items-center gap-2 rounded-xl border bg-card p-2 focus-within:ring-2">
                  <input className="sr-only" type="radio" name="destination" checked={destination === key} onChange={() => {
                    setDestination(key as ShiftDestination);
                    setReference("");
                  }} />
                  <CatalogChoiceMarker active={destination === key} />{label}
                </label>)}
              </fieldset>
              {destination === "handoff" && <>
                <p className="rounded-xl border bg-card p-2 text-sm">
                  Operando sozinho? Utilize “Fechar Turno com Envio ao Cofre” em vez de Repasse.
                </p>
                <label className={field}>Próximo operador<select data-pending-shift-recipient data-pending-shift-message="Selecione o próximo operador." className={control} value={recipient} onChange={event => setRecipient(event.target.value)} required>
                  <option value="">Selecione</option>
                  {people?.map(person => <option key={person.id} value={person.id}>{person.name} · {person.code}</option>)}
                </select></label>
                <label className={field}>Fica no caixa (R$)<CatalogMoneyInput data-pending-shift-fund className={control} value={nextFundInput} onValueChange={setNextFundInput} /></label>
                {nextFund !== null && !validFund && <p role="status" className="text-sm text-muted-foreground">Informe um valor maior que zero e dentro do dinheiro conferido.</p>}
                <section className="grid gap-2" aria-label="Pendências para o próximo turno">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className={catalogSectionTitleClassName}>Pendências para o próximo turno</h4>
                    {handoffTasks.length > 0 && <span className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums">{handoffTasks.length}</span>}
                  </div>
                  {handoffTasks.map((task, index) => <fieldset key={task.id} data-shift-task={index} disabled={busy} className="grid min-w-0 gap-2 rounded-xl border bg-card p-2">
                    <legend className="sr-only">Pendência {index + 1}</legend>
                    <label className={field}>Pendência
                      <Input data-pending-shift-title data-pending-shift-message="Informe a descrição da pendência." className={control} value={task.title} maxLength={handoffTaskTitleLimit} required placeholder="O que precisa ser feito?"
                        onChange={event => updateHandoffTask(task.id, { title: event.target.value })} />
                    </label>
                    <label className={field}>Responsável
                      <select className={control} value={task.responsible}
                        onChange={event => updateHandoffTask(task.id, { responsible: event.target.value === "current" ? "current" : "next" })}>
                        <option value="next">{cashierName(people?.find(person => person.id === recipient)?.name ?? "Próximo operador")}</option>
                        <option value="current">{cashierName(result.owner.name)}</option>
                      </select>
                    </label>
                    <label className={field}>Prazo
                      <Input data-pending-shift-deadline data-pending-shift-message="Informe o prazo da pendência." type="datetime-local" className={control} value={task.deadline} required
                        onChange={event => updateHandoffTask(task.id, { deadline: event.target.value })} />
                    </label>
                    <Button type="button" variant="ghost" className="min-h-11 justify-self-end"
                      onClick={() => setHandoffTasks(current => current.filter(item => item.id !== task.id))}>Remover</Button>
                  </fieldset>)}
                  <Button type="button" variant="outline" className="min-h-11 justify-self-start" disabled={busy || handoffTasks.length >= handoffTaskLimit}
                    onClick={() => {
                      const task: HandoffTaskDraft = { id: ++nextTaskId.current, title: "", responsible: "next", deadline: "" };
                      setHandoffTasks(current => [...current, task]);
                    }}><Plus aria-hidden="true" />Adicionar pendência</Button>
                </section>
              </>}
              <dl className={summary}>
                <Row label="Dinheiro conferido" value={countedCents ?? 0} />
                {countDifference !== null && countDifference !== 0 && <Row label="Diferença de contagem" value={countDifference} />}
                {destination === "handoff" && remaining > 0 && <Row label="Excedente para o cofre" value={remaining} total />}
              </dl>
              {(destination !== "handoff" || remaining > 0) && <label className={field}>
                {destination === "deposit" ? "Referência do comprovante de depósito" : "Lacre ou recibo do cofre"}
                <Input data-pending-shift-message="Informe a referência do comprovante." value={reference} maxLength={120} onChange={event => setReference(event.target.value)} required className={control} />
              </label>}
            </>}
            {matchingReview && !canProceed && !pending && <p role="status">Volte à contagem para conferir a validação do rateio.</p>}
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" className="min-h-11" onClick={() => go("count")}><ArrowLeft aria-hidden="true" />Voltar à contagem</Button>
              <Button type="submit" data-operational-guide-step={30} variant="contextualSelected" className="min-h-11 flex-1" disabled={busy} aria-disabled={!canProceed ||
                (countedCents !== null && countedCents > 0 && destination === "handoff" && !validFund) || undefined}>
                {countedCents === 0 ? "Encerrar sem numerário" : destination === "deposit" ? "Registrar comprovante" : destination === "handoff" ? "Registrar repasse" :
                  data.soloShiftAuthorized ? "Fechar Turno com Envio ao Cofre" : "Registrar envio ao cofre"}
              </Button>
            </div>
          </form>
        </>}
        {step === "receipt" && selectedShift?.status === "open" && <p role="status">Atualizando fechamento…</p>}
        {expanded && nextShiftStarted && !selectedShift && result && <p role="status" className="text-sm text-emerald-800 dark:text-emerald-300">
          Turno de {firstName(result.owner.name)} aberto com {money(result.openingCents)}.
        </p>}
        {step === "receipt" && selectedShift?.counted && (() => {
          const shift = selectedShift;
          const countedAt = selectedShift.counted.fact.at;
          const confirmed = shift.transfers.filter(item => item.confirmed).reduce((sum, item) => sum + item.amountCents, 0);
          const unconfirmed = selectedShift.counted.cents - confirmed;
          return <section className="grid min-w-0 gap-2" aria-label={shift.status === "closed" ? "Comprovante do fechamento" : "Repasses e confirmações"}>
            <div aria-live="polite" className="grid gap-2">
              <dl className={"grid grid-cols-3 gap-1.5 p-2.5 " + summarySurface}>
                {([["Contado", selectedShift.counted.cents], ["Recebido", confirmed], ["A confirmar", unconfirmed]] as const)
                  .map(([label, amount]) => <div key={label} className={"grid min-w-0 content-start gap-0.5 " +
                    (label === "A confirmar" ? "border-s border-border ps-2" : "")}>
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className={"text-sm tabular-nums [overflow-wrap:anywhere] " + (label === "A confirmar" ? "font-bold" : "font-semibold")}>{money(amount)}</dd>
                  </div>)}
              </dl>
              {unconfirmed > 0 && <p className="text-xs text-muted-foreground">Responsável · {firstName(shift.owner.name)}</p>}
            </div>
            {shift.status === "closing" && !shift.transfers.some(item => item.confirmed) &&
              (shift.owner.operatorId === data.viewerId || data.canReceiveSafe) &&
              <Button type="button" variant="outline" className="min-h-11"
                onClick={() => { setError(""); setCancelReason(""); setCancel(true); }}>Voltar à conferência</Button>}
            {shift.differenceReview?.approved && <section className="rounded-xl border bg-card p-3">
              <DifferenceReviewSummary review={shift.differenceReview} />
            </section>}
            {shift.transfers.length === 0 && <p className="text-xs text-muted-foreground">{shift.owner.name} · {date.format(countedAt)}</p>}
            {shift.transfers.length > 0 && <div className="divide-y border-t">
              {shift.transfers.map((item, index) => {
                const handoff = item.destination === "handoff";
                const title = handoff && item.recipient ? "Repasse para " + firstName(item.recipient.name) : transferNames[item.destination];
                const status = item.confirmed ? handoff ? "Recebido" : "Confirmado" : handoff ? "Aguardando aceite" : "Aguardando confirmação";
                const canConfirm = !item.confirmed && (handoff ? item.recipient?.operatorId === data.viewerId :
                  item.destination === "safe" && (data.canReceiveSafe || (data.canConfirmSoloSafe && shift.owner.operatorId === data.viewerId)));
                return <div key={item.destination} className="grid min-w-0">
                  <details className="group/transfer min-w-0">
                    <summary aria-label={`${title}, ${status}, ${money(item.amountCents)}`}
                      className="grid min-h-13 cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto_0.9rem] items-center gap-2 px-0.5 py-1.5 text-sm focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                      <span className="min-w-0">
                        <strong className="break-words">{title}</strong>
                        <span className={"block text-xs font-medium " + (item.confirmed
                          ? "text-emerald-800 dark:text-emerald-300"
                          : "text-amber-800 dark:text-amber-300")}>{status}</span>
                      </span>
                      <strong className="whitespace-nowrap tabular-nums">{money(item.amountCents)}</strong>
                      <ChevronDown aria-hidden="true" className="size-3.5 group-open/transfer:rotate-180" />
                    </summary>
                    <div className="grid gap-0.5 break-words px-0.5 pb-2 text-xs text-muted-foreground">
                      {item.recipient && <p>{item.recipient.name}</p>}
                      {index === 0 && <p>Origem · {shift.owner.name} · {date.format(countedAt)}</p>}
                      {item.reference && <p>{item.destination === "safe" ? "Lacre ou recibo · " : ""}{item.reference}</p>}
                      {item.confirmed && <p>{handoff ? "Recebido por" : "Confirmado por"} {item.confirmed.actor.name} · {date.format(item.confirmed.at)}</p>}
                  {item.soloShift && <p className="text-sm text-muted-foreground">Confirmado em Operação Enxuta</p>}
                    </div>
                  </details>
                  {handoff && transfer !== item && item.tasks && item.tasks.length > 0 && <div className="px-0.5 pb-2">
                    <HandoffTasks tasks={item.tasks} title="Pendências registradas" />
                  </div>}
                  {canConfirm && <div className="grid px-0.5 pb-2">
                    {transfer === item ? renderTransferForm(shift, item) : <Button type="button" variant="contextualSelected" className="min-h-11 justify-self-start whitespace-normal" disabled={busy}
                      onClick={() => openTransferConfirmation(shift._id, item.destination)}>
                      {handoff ? "Aceitar repasse" : "Confirmar recebimento no cofre"}
                    </Button>}
                  </div>
                  }
                </div>;
              })}
            </div>}
          </section>;
        })()}
        {expanded && error && !transfer && !cancel && <p role="alert" className="text-red-800 dark:text-red-300">{error}</p>}
      </div>
    </section>}
    {!statement && previous && defaultClosingShift?._id !== previous._id && <Button type="button" variant="outline" className="min-h-11"
      onClick={() => openClosing(previous)}>Ver último fechamento</Button>}
    {!statement && canStart && <form className="grid gap-3 rounded-xl border bg-card p-3" onSubmit={event => {
      event.preventDefault();
      const value = parseCheckoutMoney(opening);
      if (value === null) { setError("Informe o fundo contado na abertura."); return; }
      void save({ action: "open", cashCents: value }, () => setOpening(""));
    }}>
      <h3 className="font-bold">Abrir turno</h3>
      <label className={field}>Fundo contado na abertura<CatalogMoneyInput className={control} value={opening} onValueChange={setOpening} /></label>
      {!expanded && error && <p role="alert" className="text-red-800 dark:text-red-300">{error}</p>}
      <Button type="submit" disabled={busy} className="min-h-11"><Wallet />Abrir turno</Button>
    </form>}
    {cancel && selectedShift?.status === "closing" && <OperationalDialog open title="Voltar à conferência" busy={busy} onClose={() => { setCancel(false); setError(""); }}>
      <form className="grid gap-3" onSubmit={event => {
        event.preventDefault();
        void save({ action: "cancel", shiftId: selectedShift._id, reference: cancelReason }, () => {
          setCancel(false);
          setCounted(null);
          setEditDifference(false);
          setNextFundInput("");
          go("count");
        });
      }}>
        <label className={field}>Motivo<Input className={control} value={cancelReason} onChange={event => setCancelReason(event.target.value)} maxLength={120} required /></label>
        {error && <p role="alert" className="text-red-800 dark:text-red-300">{error}</p>}
        <Button className="min-h-11" type="submit" disabled={busy}>Retomar turno</Button>
      </form>
    </OperationalDialog>}
    {detail && <EntryDetail scope={scope} {...detail} showRunningBalance={groupedLedger} close={() => setDetail(null)} />}
    {payout && <PayoutForm scope={scope} {...payout} close={() => setPayout(null)} />}
  </section>;
}

function EntryDetail({ scope, row, source, showRunningBalance, close }: {
  scope: Scope; row: LedgerRow; source: boolean; showRunningBalance: boolean; close: () => void;
}) {
  const data = useQuery(originRef, { ...scope, shiftId: row.shiftId, origin: row.origin });
  const reversalLink = data && "reversalLink" in data ? data.reversalLink : undefined;
  const [payment, setPayment] = useState(false);
  const order = row.origin.kind === "order" ? row.origin.order : null;
  const card = row.method === "credit" || row.method === "debit";
  const showReceiptDetail = showRunningBalance && (row.method === "pix" || card);
  const receivingAccount = row.account ? row.account.code + " · " + row.account.name : row.destination;
  return <OperationalDialog open title={source ? "Documento de origem" : "Lançamento"} subtitle={row.name} onClose={close}>
    <div className="grid gap-3">
      <dl className={summary}><Row label="Valor" value={row.cents} /><Row label="Efeito na gaveta" value={row.method === "cash" ? row.cents : 0} total={!showRunningBalance} />
        {showRunningBalance && <Row label="Saldo da gaveta naquele horário" value={row.runningCents} total />}</dl>
      {showReceiptDetail ? <div className="grid gap-1 text-sm">
        <p>Conta de recebimento · {receivingAccount ?? "A conferir"}</p>
        {card && row.terminal && row.terminal !== receivingAccount && <p>Adquirente · {row.terminal}</p>}
        {row.payout ? <>
          <p className="text-emerald-800 dark:text-emerald-300">Líquido confirmado em {row.payout.destination} · {money(row.payout.cents)}</p>
          <p className="text-xs text-muted-foreground">{bankDate.format(row.payout.at)} · {row.payout.reference}</p>
        </> : card && row.cents > 0 && <p className="text-amber-800 dark:text-amber-300">Repasse a confirmar</p>}
      </div> : <>
        {destinationLabel(row) && <p className="text-sm">{destinationLabel(row)}</p>}
        {row.payout && <p className="text-sm">Repasse de {money(row.payout.cents)} · {bankDate.format(row.payout.at)} · {row.payout.reference}</p>}
      </>}
      {data && <p className="text-sm"><FileText className="me-1 inline size-4" />{data.title} · {data.fact.actor.name} · {date.format(data.fact.at)}{data.reference && " · " + data.reference}</p>}
      {reversalLink && <p className="text-sm">
        {reversalLink.direction === "original" && "Lançamento original · "}
        {reversalLink.title} · {date.format(reversalLink.at)}{reversalLink.reference && " · " + reversalLink.reference}
      </p>}
      {source && order && <OrderFinancialHistory scope={{ ...scope, mode: "caixa" }} order={order} />}
      {source && order && <Button variant="outline" className="min-h-11" onClick={() => setPayment(value => !value)}>{payment ? "Ocultar pagamento" : "Abrir pagamento do pedido"}</Button>}
      {payment && order && <PaymentControl scope={{ ...scope, mode: "caixa" }} order={order} />}
    </div>
  </OperationalDialog>;
}

function PayoutForm({ scope, shiftId, row, close }: {
  scope: Scope; shiftId: Id<"cashShifts">; row: CashShiftRow; close: () => void;
}) {
  const accounts = useQuery(payoutAccountsRef, scope);
  const register = useMutation(payoutRef);
  const [accountId, setAccountId] = useState("");
  const [day, setDay] = useState(storeDay(Date.now()));
  const [net, setNet] = useState("");
  const [proof, setProof] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const account = accounts?.find(item => item.id === accountId);
  async function submit(event: FormEvent) {
    event.preventDefault();
    const netCents = parseCheckoutMoney(net);
    if (saving.current) return;
    if (!account || !netCents || netCents > row.cents || !day || !proof.trim()) {
      setError("Confira a conta bancária, o valor líquido, a data e o comprovante.");
      return;
    }
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      await register({ ...scope, shiftId, sourceKey: row.key, accountId: account.id, accountVersion: account.version,
        netCents, settledDay: day, reference: proof.trim() });
      close();
    } catch {
      setError("O repasse não foi registrado. Confira a data, a conta e se esse lançamento já foi liquidado.");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  return <OperationalDialog open title="Registrar repasse de cartão" subtitle={row.terminal} onClose={close}>
    <form className="grid gap-3" onSubmit={submit}>
      <p className="text-sm">Valor original {money(row.cents)}</p>
      <label className={field}>Conta bancária<select className={control} value={accountId} onChange={event => setAccountId(event.target.value)} required>
        <option value="">Selecione</option>
        {accounts?.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <label className={field}>Valor líquido<CatalogMoneyInput className={control} value={net} onValueChange={setNet} /></label>
      <label className={field}>Data do crédito<Input className={control} type="date" min={storeDay(row.at)} max={storeDay(Date.now())} value={day} onChange={event => setDay(event.target.value)} required /></label>
      <label className={field}>Referência do comprovante<Input className={control} maxLength={120} value={proof} onChange={event => setProof(event.target.value)} required /></label>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={busy || !accounts?.length}>Confirmar repasse</Button>
    </form>
  </OperationalDialog>;
}
