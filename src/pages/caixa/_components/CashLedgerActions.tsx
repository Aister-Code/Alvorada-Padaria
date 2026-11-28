import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import { ConvexError } from "convex/values";
import { EllipsisVertical } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type * as Cash from "@/convex/operations/cashShift";
import type { CashShiftRow } from "@/convex/operations/cashShiftContracts";
import { formatPaymentCents as money } from "@/convex/operations/financeContracts";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/providers/operationToast";
import { clientRequestId } from "../../clientes/clientRequests";
import { OperationalActionsMenu } from "../../dashboard/_components/OperationalActionsMenu";
import { OperationalDialog } from "../../dashboard/_components/OperationalDialog";
import { OperationalReasonField } from "../../dashboard/_components/OperationalReasonField";
import { DeliverySettlementDialog } from "../../operations/DeliverySettlementControls";
import { PaymentControl } from "../../operations/PaymentControl";
import { DeliveryRefundControl } from "../../operations/DeliveryRefundControl";
import { deliveryRefundDetailRef, type DeliveryRefundDetails } from "../../operations/deliveryRefundReferences";

type API = ApiFromModules<{ cash: typeof Cash }>["cash"];
type Eligibility = API["manualReversal"];
type Reverse = API["reverseManualMovement"];
type Scope = API["workspace"]["_args"];
const eligibilityRef = makeFunctionReference<"query", Eligibility["_args"], Eligibility["_returnType"]>("operations/cashShift:manualReversal");
const reverseRef = makeFunctionReference<"mutation", Reverse["_args"], Reverse["_returnType"]>("operations/cashShift:reverseManualMovement");
const actionClass = "min-h-11 w-full justify-start whitespace-normal text-left";
type Selected = { kind: "correct" | "card"; settlement: boolean } | { kind: "refund"; refund: DeliveryRefundDetails | null } |
  { kind: "manual"; shiftId: Reverse["_args"]["shiftId"] };

export function CashLedgerActions({ scope, row, manager, onDetails, onPayout, subtleTrigger = false }: {
  scope: Scope; row: CashShiftRow; manager: boolean; onDetails: (source: boolean) => void; onPayout?: () => void; subtleTrigger?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Selected | null>(null);
  const financeScope = { ...scope, mode: "caixa" as const };
  const order = row.origin.kind === "order" && row.cents > 0 ? row.origin.order : null;
  const manual = row.origin.kind === "manual" && !row.reversalOf ? row.origin : null;
  const anchor = row.paymentReceipt;
  const method = row.paymentMethod;
  const detail = useQuery(api.operations.finance.detail, order && anchor && (open || selected) ? { ...financeScope, order } : "skip");
  const refund = useQuery(deliveryRefundDetailRef, order && anchor && open ? { ...financeScope, order } : "skip");
  const reversal = useQuery(eligibilityRef, manual && open ? { ...scope, movementId: manual.movementId } : "skip");
  const record = detail?.record;
  const part = anchor && (anchor.index === 0 ? record?.receipt : record?.supplements?.[anchor.index - 1]);
  const matches = !!(anchor && part && part.method === method && part.fact.at === anchor.at && part.amountCents === anchor.amountCents);
  const ofPart = matches && anchor ? (record?.refunds ?? []).filter(refund =>
    refund.receiptIndex === anchor.index || (refund.receiptIndex === undefined && refund.method === method)) : [];
  const remaining = matches && part ? part.amountCents - ofPart.reduce((total, refund) => total + refund.amountCents, 0) : 0;
  const returned = !!(matches && detail?.delivery && detail.dispatchState === "delivered" && detail.storeReturn &&
    !detail.cancelled && !detail.credit?.needsReview && !record?.tableSplit);
  const ordinaryCorrection = matches && anchor?.index === 0 && manager && record?.receipt && !record.saleId &&
    !detail?.cancelled && !record.adjustmentVersion && !record.supplements?.length;
  const canCorrect = (returned || ordinaryCorrection) && !ofPart.length;
  const canReverseCard = returned && (method === "credit" || method === "debit") && remaining > 0;
  const participants = refund?.participants?.filter(participant => participant.id === part?.participantId);
  const refundLimit = refund?.canRefund && matches && (!refund.participants?.length || participants?.length)
    ? Math.min(refund.amountCents, remaining, participants?.[0]?.receivedCents ?? Infinity) : 0;
  const splitRefund = matches && record?.tableSplit && part?.participantId && (detail?.balanceCents ?? 0) < 0 && remaining > 0;
  const descriptor = row.number ? `${row.name} #${row.number}` : row.name;
  const menuLabel = `Ações de ${descriptor}`;
  const close = () => setSelected(null);

  return <>
    <OperationalActionsMenu title={descriptor} label={menuLabel} orientation="vertical" closeOnAction onOpenChange={setOpen}
      trigger={subtleTrigger ? <Button type="button" variant="ghost" size="icon" className="size-11 rounded-xl text-muted-foreground" aria-label={menuLabel}>
        <EllipsisVertical aria-hidden="true" className="size-4" />
      </Button> : undefined}>
      <Button variant="ghost" className={actionClass} onClick={() => onDetails(false)}>Ver lançamento</Button>
      <Button variant="ghost" className={actionClass} onClick={() => onDetails(true)}>Abrir documento de origem</Button>
      {canCorrect && <Button variant="ghost" className={actionClass} onClick={() => setSelected({ kind: "correct", settlement: returned })}>Corrigir pagamento</Button>}
      {(refundLimit > 0 || splitRefund) && <Button variant="ghost" className={actionClass} onClick={() => setSelected({
        kind: "refund", refund: refund && refundLimit > 0 ? { ...refund, amountCents: refundLimit,
          ...(participants?.length ? { participants } : {}) } : null,
      })}>Registrar devolução</Button>}
      {canReverseCard && <Button variant="ghost" className={actionClass} onClick={() => setSelected({ kind: "card", settlement: true })}>Registrar estorno de cartão</Button>}
      {reversal && <Button variant="ghost" className={actionClass} onClick={() => setSelected({ kind: "manual", shiftId: reversal.shiftId })}>Estornar lançamento avulso</Button>}
      {onPayout && <Button variant="ghost" className={actionClass} onClick={onPayout}>Registrar repasse</Button>}
    </OperationalActionsMenu>
    {selected?.kind === "manual" && manual && <ReverseManual scope={scope} row={row} movementId={manual.movementId} shiftId={selected.shiftId} onClose={close} />}
    {selected && selected.kind !== "manual" && order && (matches ? (
      selected.kind === "refund" && selected.refund ? <DeliveryRefundControl scope={financeScope} order={order}
        initialMethod={method} data={selected.refund} onClose={close} /> :
      selected.kind !== "refund" && selected.settlement && anchor && method ? <DeliverySettlementDialog kind="payment"
        scope={financeScope} order={order} cashTarget={{ ...anchor, method, action: selected.kind, number: row.number }} onClose={close} /> :
      <OperationalDialog open title={selected.kind === "refund" ? "Registrar devolução" : "Corrigir pagamento"} subtitle={descriptor} onClose={close}>
        <PaymentControl scope={financeScope} order={order} initialCashAction={selected.kind === "refund" ? "refund" : "correct"}
          initialCashParticipant={part?.participantId}
          showHistory={false} showProgress={false} showService={false} />
      </OperationalDialog>
    ) : <OperationalDialog open title="Pagamento atualizado" onClose={close}>
      <p role="status" className="text-sm">Reabra as ações do lançamento para conferir o pagamento atual.</p>
    </OperationalDialog>)}
  </>;
}

function ReverseManual({ scope, row, movementId, shiftId, onClose }: {
  scope: Scope; row: CashShiftRow; movementId: Reverse["_args"]["movementId"]; shiftId: Reverse["_args"]["shiftId"]; onClose: () => void;
}) {
  const reverse = useMutation(reverseRef);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const saving = useRef(false);
  const pending = useRef<{ reason: string; operationId: string } | null>(null);
  async function submit(event: FormEvent) {
    event.preventDefault();
    const note = reason.trim();
    if (saving.current || note.length < 3) return;
    if (pending.current?.reason !== note) pending.current = { reason: note, operationId: clientRequestId() };
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      await reverse({ ...scope, movementId, shiftId, ...pending.current });
      toast.success("Estorno registrado e vinculado ao lançamento original.");
      onClose();
    } catch (failure) {
      const code = failure instanceof ConvexError ? failure.data : null;
      setError(code === "cash_movement_already_reversed" ? "Este lançamento já foi estornado." :
        code === "cash_movement_balance" ? "O estorno excede o saldo disponível na gaveta." :
        code === "cash_shift_conflict" ? "O turno mudou. Reabra o lançamento para conferir." :
        "Não foi possível registrar o estorno. Confira os dados e tente novamente.");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  return <OperationalDialog open title="Estornar lançamento avulso" subtitle={row.name} onClose={onClose} busy={busy}>
    <form className="grid gap-3" onSubmit={event => void submit(event)}>
      <div className="grid gap-1 rounded-xl bg-muted p-3 text-sm">
        <div className="flex flex-wrap justify-between gap-2"><span>Valor do estorno</span><strong>{money(Math.abs(row.cents))}</strong></div>
        {row.destination && <p className="text-muted-foreground">{row.destination}</p>}
      </div>
      <OperationalReasonField label="Motivo do estorno" value={reason} onChange={value => setReason(value.slice(0, 120))} disabled={busy} multiline />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="min-h-11" disabled={busy || reason.trim().length < 3}>Registrar estorno</Button>
    </form>
  </OperationalDialog>;
}
