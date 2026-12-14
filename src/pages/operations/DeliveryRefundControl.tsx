import { useEffect, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { formatPaymentCents as money } from "@/convex/operations/financeContracts";
import type { FinanceScope } from "./PaymentControl";
import {
  deliveryRefundDetailRef,
  type DeliveryRefundDetails,
} from "./deliveryRefundReferences";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { Button } from "@/components/ui/button";
import { CatalogMoneyInput } from "../catalog/_components/CatalogMoneyInput";
import { PaymentMethodSelect } from "../catalog/_components/PaymentMethodSelect";
import {
  CatalogChoiceMarker,
  catalogReadingTextClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
import { catalogContactFieldClassName } from "../catalog/_components/CatalogContactFields";
import { parseCheckoutMoney } from "../catalog/_components/checkoutPayment";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import { OrderChangeEditor } from "./OrderChanges";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { ContextualResolution, contextualStatus } from "./ContextualResolution";

const methods = {
  cash: "Dinheiro",
  pix: "Pix",
  credit: "Cartão de crédito original",
  debit: "Cartão de débito original",
} as const;
type Credit = Pick<
  DeliveryRefundDetails,
  "recordId" | "version" | "amountCents"
>;

export function DeliveryRefundControl({
  scope,
  order,
  data,
  onClose,
  onUseProducts,
  feeOnly = false,
  inline = false,
  initialMethod,
  onBusyChange,
  onCompleted,
}: {
  scope: FinanceScope;
  order: BasketOrder;
  data: DeliveryRefundDetails;
  onClose: () => void;
  onUseProducts?: (credit: Credit) => void;
  feeOnly?: boolean;
  inline?: boolean;
  initialMethod?: keyof typeof methods;
  onBusyChange?: (busy: boolean) => void;
  onCompleted?: () => void;
}) {
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback();
  const [method, setMethod] = useState(scope.mode === "caixa" && initialMethod &&
    (initialMethod === "cash" || initialMethod === "pix" || data.cards.some(part => part.method === initialMethod)) ? initialMethod : data.originalMethod);
  const [participantId, setParticipantId] = useState(
    data.participants?.length === 1 ? data.participants[0].id : "",
  );
  const [reference, setReference] = useState("");
  const [accountId, setAccountId] = useState("");
  const financial = useQuery(api.operations.finance.detail,
    data.canRefund && method === "pix" && !feeOnly ? { ...scope, mode: "caixa" as const, order } : "skip");
  const accounts = financial?.pixAccounts ?? [];
  const [confirmed, setConfirmed] = useState(false);
  const [amount, setAmount] = useState((data.amountCents / 100).toFixed(2));
  const [feeSource, setFeeSource] = useState(
    data.cards.length === 1 ? data.cards[0].sourceKey : "",
  );
  const card = data.cards.find((part) => part.sourceKey === feeSource);
  const [fee, setFee] = useState(
    card?.fee ? (card.fee.retainedCents / 100).toFixed(2) : "",
  );
  const [feeReference, setFeeReference] = useState(card?.fee?.reference ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false),
    flight = useRef(false);
  const attempt = useRef<{ signature: string; id: string } | null>(null);
  const reporter = useRef(onBusyChange);
  reporter.current = onBusyChange;
  useEffect(() => {
    reporter.current?.(busy);
    return () => reporter.current?.(false);
  }, [busy]);
  async function save() {
    if (flight.current || !data.canRefund) return;
    const account = accounts.find(a => a.id === accountId);
    if (!feeOnly && method === "pix" && accounts.length && !account) {
      setError("Selecione a conta de onde saiu a devolução Pix.");
      return;
    }
    const cents = parseCheckoutMoney(amount),
      retainedCents = fee.trim() ? parseCheckoutMoney(fee) : null;
    if (
      (!feeOnly &&
        (!confirmed ||
          !reference.trim() ||
          cents === null ||
          cents <= 0 ||
          cents > data.amountCents ||
          (data.participants?.length &&
            (!participantId ||
              cents >
                (data.participants.find((part) => part.id === participantId)
                  ?.receivedCents ?? 0))))) ||
      ((feeOnly || fee.trim()) &&
        (!card ||
          retainedCents === null ||
          retainedCents > card.grossCents ||
          !feeReference.trim()))
    ) {
      setError("Confira o valor, a referência e a confirmação.");
      return;
    }
    const payload = {
      ...scope,
      mode: "caixa" as const,
      order,
      expectedVersion: data.version,
      action: feeOnly ? ("reconcile_fee" as const) : ("refund" as const),
      ...(!feeOnly
        ? {
            payment: {
              method,
              ...(method === "pix" && account ? { accountId: account.id, accountVersion: account.version } : {}),
              amountCents: cents!,
              reference: reference.trim(),
              confirmedExternalRefund: confirmed,
              deliveryRefund: data.deliveryOnly,
              ...(participantId ? { participantId } : {}),
            },
            note: data.deliveryOnly
              ? "Devolução da taxa de entrega realizada"
              : "Devolução do excedente recebido realizada",
          }
        : { note: "Custo real da maquineta conciliado" }),
      ...(retainedCents !== null && card
        ? {
            fee: {
              sourceKey: card.sourceKey,
              retainedCents,
              reference: feeReference.trim(),
            },
          }
        : {}),
    };
    const signature = JSON.stringify(payload);
    if (attempt.current && attempt.current.signature !== signature) {
      setError("Tente novamente a mesma operação antes de alterar os dados.");
      return;
    }
    attempt.current ??= { signature, id: clientRequestId() };
    flight.current = true;
    setBusy(true);
    setError("");
    try {
      await http.mutation(api.operations.finance.change, {
        ...payload,
        operationId: attempt.current.id,
      });
      feedback.show({
        kind: "success",
        message: feeOnly ? "Taxa conciliada." : "Devolução registrada.",
      });
      onCompleted?.();
      onClose();
    } catch {
      setError(
        "Não foi possível registrar. Confira se o pedido mudou e tente novamente.",
      );
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  return (
    <OperationalDialog
      inline={inline}
      open
      title={
        feeOnly
          ? "Taxa da maquineta"
          : data.deliveryOnly
            ? "Devolver taxa de entrega"
            : "Devolver valor"
      }
      busy={busy}
      onClose={onClose}
      footer={data.canRefund ? (
        <Button
          className="min-h-11 w-full font-bold"
          disabled={busy || (!feeOnly && !confirmed)}
          onClick={() => void save()}
        >
          {feeOnly ? "Salvar taxa comprovada" : "Confirmar devolução realizada"}
        </Button>
      ) : undefined}
    >
      <div className={`space-y-3 ${catalogReadingTextClassName}`}>
        {!feeOnly && (
          <>
            <p className="font-bold">A devolver: {money(data.amountCents)}</p>
            <ContextualResolution scope={scope} order={order} action="review_refund" />
            {data.canUseProducts && onUseProducts && (
              <Button
                variant="outline"
                className="min-h-11 w-full"
                disabled={busy}
                onClick={() =>
                  onUseProducts({
                    recordId: data.recordId,
                    version: data.version,
                    amountCents: data.amountCents,
                  })
                }
              >
                Usar em produtos
              </Button>
            )}
            {data.canRefund ? (
              <>
                {Boolean(data.participants?.length) && (
                  <label className="block">
                    Participante
                    <PaymentMethodSelect
                      value={participantId}
                      onChange={(e) => setParticipantId(e.target.value)}
                    >
                      <option value="">Selecionar</option>
                      {data.participants.map((part) => (
                        <option key={part.id} value={part.id}>
                          {part.name} · {money(part.receivedCents)} recebidos
                        </option>
                      ))}
                    </PaymentMethodSelect>
                  </label>
                )}
                {method === "pix" && Boolean(accounts.length) && (
                  <label className="block">
                    Conta da devolução Pix
                    <select className={catalogContactFieldClassName} value={accountId} disabled={busy}
                      onChange={e => setAccountId(e.target.value)}>
                      <option value="">Selecionar conta</option>
                      {accounts.map(account => <option key={account.id} value={account.id}>{account.code} · {account.name}</option>)}
                    </select>
                  </label>
                )}
                <label className="block">
                  Devolver por
                  <PaymentMethodSelect
                    value={method}
                    disabled={busy}
                    onChange={(e) => setMethod(e.target.value as typeof method)}
                  >
                    {Object.entries(methods)
                      .filter(
                        ([key]) =>
                          key === "cash" ||
                          key === "pix" ||
                          data.cards.some((part) => part.method === key),
                      )
                      .map(([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ))}
                  </PaymentMethodSelect>
                </label>
                <label className="block">
                  Valor a devolver (R$)
                  <CatalogMoneyInput
                    value={amount}
                    onValueChange={setAmount}
                    disabled={busy}
                  />
                </label>
                <label className="block">
                  Referência da devolução
                  <input
                    className={catalogContactFieldClassName}
                    value={reference}
                    maxLength={120}
                    onChange={(e) => setReference(e.target.value)}
                    disabled={busy}
                  />
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-auto min-h-11 w-full justify-start gap-3 whitespace-normal text-left"
                  role="checkbox"
                  aria-checked={confirmed}
                  disabled={busy}
                  onClick={() => setConfirmed((value) => !value)}
                >
                  <CatalogChoiceMarker active={confirmed} />
                  Confirmo que o valor foi devolvido ao cliente
                </Button>
              </>
            ) : (
              <p>O Caixa autorizado registra a devolução.</p>
            )}
          </>
        )}
        {data.canRefund && data.cards.length > 0 && (
          <details open={feeOnly}>
            <summary className="min-h-11 cursor-pointer py-2 font-semibold">
              Custo real da maquineta
            </summary>
            <div className="space-y-3">
              <label className="block">
                Pagamento original
                <PaymentMethodSelect
                  value={feeSource}
                  onChange={(e) => {
                    const selected = data.cards.find(
                      (part) => part.sourceKey === e.target.value,
                    );
                    setFeeSource(e.target.value);
                    setFee(
                      selected?.fee
                        ? (selected.fee.retainedCents / 100).toFixed(2)
                        : "",
                    );
                    setFeeReference(selected?.fee?.reference ?? "");
                  }}
                >
                  <option value="">Selecionar</option>
                  {data.cards.map((part, index) => (
                    <option key={part.sourceKey} value={part.sourceKey}>
                      {index + 1} · {methods[part.method as "credit" | "debit"]}{" "}
                      · {money(part.grossCents)}
                    </option>
                  ))}
                </PaymentMethodSelect>
              </label>
              <label className="block">
                Taxa retida comprovada (R$)
                <CatalogMoneyInput
                  value={fee}
                  onValueChange={setFee}
                  placeholder=""
                />
              </label>
              <label className="block">
                Referência da operadora
                <input
                  className={catalogContactFieldClassName}
                  value={feeReference}
                  maxLength={120}
                  onChange={(e) => setFeeReference(e.target.value)}
                />
              </label>
            </div>
          </details>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </OperationalDialog>
  );
}

export function PaymentFeeReconciliation({
  scope,
  order,
  onBusyChange,
}: {
  scope: FinanceScope;
  order: BasketOrder;
  onBusyChange?: (busy: boolean) => void;
}) {
  const data = useQuery(deliveryRefundDetailRef, { ...scope, order });
  const [open, setOpen] = useState(false);
  if (!data?.canRefund || !data.cards.length) return null;
  return (
    <>
      <Button
        variant="outline"
        className="min-h-11"
        onClick={() => setOpen(true)}
      >
        Taxa da maquineta
      </Button>
      {open && (
        <DeliveryRefundControl
          scope={scope}
          order={order}
          data={data}
          onBusyChange={onBusyChange}
          feeOnly
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

/** Cashier entry shares the exact refund workflow with the order menu. */
function RefundReviewDialog({ scope, order, amountCents, onClose, inline }: {
  scope: FinanceScope;
  order: BasketOrder;
  amountCents: number;
  inline?: boolean;
  onClose: () => void;
}) {
  return (
    <OperationalDialog inline={inline} open onClose={onClose} title="Conferir devolução">
      <p className="mb-2">Valor a conferir: {money(amountCents)}</p>
      <ContextualResolution scope={scope} order={order} action="review_refund" />
    </OperationalDialog>
  );
}

export function OrderRefundEntry({
  scope,
  order,
  reviewOnly = false,
  inline = false,
  onBusyChange,
  onCompleted,
}: {
  scope: FinanceScope;
  order: BasketOrder;
  reviewOnly?: boolean;
  inline?: boolean;
  onBusyChange?: (busy: boolean) => void;
  onCompleted?: () => void;
}) {
  const data = useQuery(deliveryRefundDetailRef, reviewOnly ? "skip" : { ...scope, order });
  const review = useQuery(contextualStatus, !data?.canRefund && !data?.canUseProducts ? {
    credential: scope.credential, unit: scope.unit, order, action: "review_refund", subject: "",
  } : "skip");
  const [open, setOpen] = useState(false),
    [credit, setCredit] = useState<Credit>();
  const [snapshot, setSnapshot] = useState<DeliveryRefundDetails>();
  const changes = useQuery(
    api.operations.changes.detail,
    credit && scope.unit === "matriz"
      ? { ...scope, unit: "matriz", order }
      : "skip",
  );
  if (!data && !credit && !snapshot && !review && !open) return null;
  return (
    <>
      {data && (data.canRefund || data.canUseProducts) && data.amountCents > 0 && (
        <Button
          variant="outline"
          className="min-h-11"
          onClick={() => {
            setSnapshot(data);
            setOpen(true);
          }}
        >
          {data.deliveryOnly ? "Devolver taxa de entrega" : "Devolver valor"}
        </Button>
      )}
      {review && (
        <Button variant="outline" className="min-h-11" onClick={() => setOpen(true)}>
          Conferir devolução
        </Button>
      )}
      {open && !snapshot && review && (
        <RefundReviewDialog inline={inline} scope={scope} order={order} amountCents={review.amountCents}
          onClose={() => setOpen(false)} />
      )}
      {open && snapshot && (
        <DeliveryRefundControl
          inline={inline}
          scope={scope}
          order={order}
          data={snapshot}
          onBusyChange={onBusyChange}
          onCompleted={onCompleted}
          onClose={() => {
            setOpen(false);
            setSnapshot(undefined);
          }}
          onUseProducts={(value) => {
            setOpen(false);
            setSnapshot(undefined);
            setCredit(value);
          }}
        />
      )}
      {credit && changes && (
        <OrderChangeEditor
          scope={{ ...scope, unit: "matriz" }}
          order={order}
          initial={changes}
          current={changes}
          refundCredit={credit}
          initialAction="add"
          onClose={() => setCredit(undefined)}
        />
      )}
    </>
  );
}
