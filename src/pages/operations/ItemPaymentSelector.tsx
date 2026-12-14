import { useEffect, useRef, useState } from "react";
import { useQuery } from "convex/react";
import type { FunctionReturnType, FunctionArgs } from "convex/server";
import { api } from "@/convex/_generated/api";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { selectedItemAmounts } from "@/convex/operations/dineInContracts";
import { formatPaymentCents as money } from "@/convex/operations/financeContracts";
import { Button } from "@/components/ui/button";
import { CatalogChoiceMarker } from "../catalog/_components/CatalogChoicePrimitives";
import { useClientRequests } from "../clientes/clientRequests";
import {
  ReceiptPaymentFields,
  type ReceiptPayment,
  type ReceiptEntryDraft,
} from "./ReceiptPaymentFields";
import {
  itemPaymentContextRef,
  receiveItemsRef,
  reconcileItemsRef,
} from "./dineInReferences";
import { dineInError, dineInKey } from "./dineInPresentation";
import {
  OperationalQuantityField,
  parseOperationalQuantity,
} from "../catalog/_components/OperationalQuantityField";
import type { FinanceScope } from "./PaymentControl";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { isManagerRole } from "@/convex/auth/rolePermissions";
import { paymentPrintOffer } from "./PaymentPrintOffer";
import { TerminalResolution } from "./TerminalResolution";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
export type ItemPaymentCommand = Omit<FunctionArgs<typeof receiveItemsRef>, keyof FinanceScope | "order" | "operationId">;
export type ItemPaymentDraft = {
  choices: Record<string, string>;
  useCredit: boolean;
  fingerprint: string;
  participantId?: string;
  receipt?: ReceiptEntryDraft;
};
export function ItemPaymentSelector({
  scope,
  order,
  data,
  onRecorded,
  onBusyChange,
  blocked = false,
  participantId,
  deliveryVersion,
  initialDraft,
  onDraftChange,
  onSubmitAttempt,
}: {
  scope: FinanceScope;
  order: BasketOrder;
  data: FunctionReturnType<typeof api.operations.finance.detail>;
  onRecorded: (version: number) => void;
  onBusyChange: (busy: boolean) => void;
  blocked?: boolean;
  participantId?: string;
  deliveryVersion?: number;
  initialDraft?: ItemPaymentDraft;
  onDraftChange?: (draft: ItemPaymentDraft) => void;
  onSubmitAttempt?: (command: ItemPaymentCommand) => Promise<boolean | undefined>;
}) {
  const context = useQuery(itemPaymentContextRef, {
    ...scope,
    order,
    participantId,
  });
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback(),
    { operator } = useOperatorAccess();
  const restored = initialDraft?.participantId === participantId ? initialDraft : undefined;
  const [choices, setChoices] = useState<Record<string, string>>(restored?.choices ?? {}),
    [useCredit, setUseCredit] = useState(restored?.useCredit ?? false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(false);
  const attempt = useRef<FunctionArgs<typeof receiveItemsRef> | null>(null),
    flight = useRef(false);
  const root = useRef<HTMLElement>(null);
  const publishDraft = useRef(onDraftChange);
  publishDraft.current = onDraftChange;
  const selection = JSON.stringify([choices, useCredit]);
  const lastSelection = useRef(selection);
  const fingerprint = context?.fingerprint;
  useEffect(() => {
    if (!fingerprint || lastSelection.current === selection) return;
    lastSelection.current = selection;
    const [savedChoices, savedCredit] = JSON.parse(selection) as [Record<string, string>, boolean];
    publishDraft.current?.({ choices: savedChoices, useCredit: savedCredit, fingerprint, participantId });
  }, [selection, fingerprint, participantId]);
  if (!context) return <p role="status">Carregando itens a pagar...</p>;
  const selected = Object.entries(choices).map(([key, quantity]) => ({
    key,
    quantity: parseOperationalQuantity(
      quantity,
      context.lines.find((l) => l.key === key)?.saleUnit,
    ),
  }));
  let total = 0,
    invalid = false;
  try {
    if (selected.length)
      total = selectedItemAmounts(context.lines, selected).reduce(
        (s, i) => s + i.amountCents,
        0,
      );
  } catch {
    invalid = true;
  }
  const credit = useCredit ? Math.min(context.creditCents, total) : 0,
    target = total - credit;
  async function register(payments: ReceiptPayment[] = []) {
    if (
      flight.current ||
      !context ||
      (!attempt.current && (invalid || !selected.length)) ||
      (blocked && !attempt.current)
    )
      return;
    const command = {
      ...(participantId ? { participantId } : {}),
      expectedVersion: context.version,
      expectedFingerprint: context.fingerprint,
      choices: selected,
      creditCents: credit,
      payments,
      ...(deliveryVersion === undefined ? {} : { deliveryVersion }),
    };
    if (onSubmitAttempt) {
      if (await onSubmitAttempt(command)) {
        setChoices({});
        setUseCredit(false);
      }
      return;
    }
    const args = attempt.current ?? { ...scope, order, operationId: dineInKey(), ...command };
    attempt.current = args;
    flight.current = true;
    setBusy(true);
    onBusyChange(true);
    setError("");
    try {
      const result = await http.mutation(receiveItemsRef, args);
      attempt.current = null;
      setRetry(false);
      setChoices({});
      onRecorded(result.version);
      feedback.show({
        kind: "success",
        message: args.payments.length
          ? "Pagamento dos itens registrado."
          : "Crédito aplicado aos itens.",
        ...(args.payments.length
          ? {
              source: root.current,
              action: paymentPrintOffer(
                http,
                scope,
                order,
                args.expectedVersion,
                result.version,
              ),
            }
          : {}),
      });
    } catch (reason) {
      const known = typeof reason === "object" && reason && "data" in reason;
      if (known) attempt.current = null;
      setRetry(!known);
      setError(dineInError(reason));
    } finally {
      flight.current = false;
      setBusy(false);
      onBusyChange(Boolean(attempt.current));
    }
  }
  return (
    <section ref={root} className="min-w-0 space-y-3" aria-label="Pagamento por itens">
      {feedback.node}
      {context.blocked ? (
        <p role="alert">
          Resolva a pendência financeira ou a divisão por participantes antes de
          selecionar itens.
        </p>
      ) : context.needsReview ? (
        <>
          <p role="alert">
            Os itens pagos foram alterados. O gerente deve revisar a
            distribuição; os valores recebidos estão preservados.
          </p>
          {isManagerRole(operator?.role) && (
            <Button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await http.mutation(reconcileItemsRef, {
                    ...scope,
                    order,
                    ...(participantId ? { participantId } : {}),
                    operationId: dineInKey(),
                    expectedFingerprint: context.fingerprint,
                  });
                  setChoices({});
                } catch (e) {
                  setError(dineInError(e));
                } finally {
                  setBusy(false);
                }
              }}
            >
              Revisar distribuição dos pagamentos
            </Button>
          )}
        </>
      ) : (
        <>
          {context.lines.map((line) => {
            const remaining =
                Math.round((line.quantity - line.paidQuantity) * 1000) / 1000,
              checked = choices[line.key] !== undefined;
            return (
              <div
                key={line.key}
                className="space-y-2 border-b border-border py-3"
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  disabled={busy || blocked || remaining <= 0 || retry}
                  onClick={() =>
                    setChoices((c) => {
                      const next = { ...c };
                      if (checked) delete next[line.key];
                      else next[line.key] = String(remaining);
                      return next;
                    })
                  }
                  className="flex min-h-11 w-full items-center gap-3 text-left"
                >
                  <CatalogChoiceMarker
                    active={checked}
                    disabled={remaining <= 0}
                  />
                  <span className="min-w-0 flex-1">
                    <strong className="block break-words">{line.name}</strong>
                    {line.consumption && (
                      <span className="block">{line.consumption}</span>
                    )}
                    <span className="text-sm">
                      {line.paidQuantity > 0
                        ? `${line.paidQuantity} de ${line.quantity} pagos · `
                        : ""}
                      {remaining > 0 ? `${remaining} a pagar` : "Pago"}
                    </span>
                  </span>
                  <strong className="shrink-0 tabular-nums">
                    {money(line.totalCents)}
                  </strong>
                </button>
                {checked && (
                  <OperationalQuantityField
                    label="Quantidade a pagar"
                    ariaLabel={`Quantidade a pagar de ${line.name}`}
                    saleUnit={line.saleUnit}
                    value={choices[line.key]}
                    disabled={busy || blocked || retry}
                    onChange={(value) =>
                      setChoices((c) => ({
                        ...c,
                        [line.key]: value,
                      }))
                    }
                  />
                )}
              </div>
            );
          })}
          {context.creditCents > 0 && (
            <button
              type="button"
              role="checkbox"
              aria-checked={useCredit}
              disabled={busy || blocked || retry}
              onClick={() => setUseCredit(!useCredit)}
              className="flex min-h-11 items-center gap-3"
            >
              <CatalogChoiceMarker active={useCredit} />
              <span>
                Usar crédito já recebido · {money(context.creditCents)}
              </span>
            </button>
          )}
          {invalid && (
            <p role="alert">
              Revise a quantidade disponível antes de continuar.
            </p>
          )}
          {selected.length > 0 && !invalid && (
            <>
              <p className="flex justify-between gap-3 font-bold">
                <span>Itens selecionados</span>
                <span>{money(total)}</span>
              </p>
              {credit > 0 && <p>Crédito aplicado · {money(credit)}</p>}
              <p className="flex justify-between gap-3 text-lg font-bold">
                <span>A receber agora</span>
                <span>{money(target)}</span>
              </p>
              {target > 0 ? (
                <ReceiptPaymentFields
                  key={`${context.fingerprint}:${JSON.stringify(selected)}:${credit}`}
                  data={data}
                  availableCents={context.balanceCents}
                  targetCents={target}
                  participantId={participantId}
                  busy={busy || blocked || retry}
                  confirmDelivery={deliveryVersion !== undefined}
                  onRegister={(p) => void register(p)}
                  initialDraft={restored?.fingerprint === context.fingerprint && JSON.stringify([restored.choices, restored.useCredit]) === selection ? restored.receipt : undefined}
                  onDraftChange={receipt => onDraftChange?.({ choices, useCredit, fingerprint: context.fingerprint, participantId, receipt })}
                  terminalResolution={<TerminalResolution scope={scope} order={order} paymentMode={scope.mode} disabled={busy || retry} />}
                />
              ) : (
                <Button
                  disabled={busy || blocked || retry}
                  onClick={() => void register()}
                >
                  Aplicar crédito aos itens
                </Button>
              )}
            </>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {retry && (
        <Button disabled={busy} onClick={() => void register()}>
          Tentar novamente
        </Button>
      )}
    </section>
  );
}
