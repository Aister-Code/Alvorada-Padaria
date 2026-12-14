import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { FunctionReturnType } from "convex/server";
import type { Infer } from "convex/values";
import { Banknote, Plus, Trash2 } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { paymentInput } from "@/convex/operations/financeContracts";
import { Button } from "@/components/ui/button";
import { CatalogMoneyInput } from "../catalog/_components/CatalogMoneyInput";
import { PaymentMethodSelect } from "../catalog/_components/PaymentMethodSelect";
import {
  CatalogChoiceMarker,
  CatalogChoiceLabel,
  catalogChoiceRowClassName,
  catalogSectionTitleClassName,
  catalogReadingTextClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
import {
  halfGuidancePulseCss,
  orderSearchArrivalGuidanceMs,
} from "../catalog/_components/halfGuidance";
import { parseCheckoutMoney } from "../catalog/_components/checkoutPayment";
import { DeliveryActionButton } from "./DeliveryActionButton";
import { remainingPaymentPlan } from "@/convex/operations/paymentPlan";
import { PaymentSubmitDock } from "./PaymentSubmitDock";
import { UnavailableTerminal } from "./TerminalResolution";

export type ReceiptPayment = Infer<typeof paymentInput>;
type Details = FunctionReturnType<typeof api.operations.finance.detail>;
const methods = [
  ["cash", "Dinheiro"],
  ["credit", "Crédito"],
  ["debit", "Débito"],
  ["pix", "Pix"],
] as const;
const field = `mt-2 min-h-11 w-full rounded-[10px] border border-[#ded9cf] bg-background px-3 py-2 dark:border-border ${catalogReadingTextClassName}`;
type Row = {
  key: number;
  method: ReceiptPayment["method"];
  amount: string;
  tender: string;
  change: string;
  terminal: "Sipag" | "Cielo";
  equipmentId: string;
  equipmentVersion?: number;
  reference: string;
  accountId: string;
  accountVersion?: number;
  exactCash: boolean;
};
export type ReceiptEntryDraft = {
  rows: Row[];
  leaveChange: Record<number, "balance" | "tip" | undefined>;
  totalKey: number | null;
  participantId?: string;
};

/** Actual receipts only. Checkout preferences retain their complete-plan contract. */
export function ReceiptPaymentFields({
  data,
  availableCents,
  targetCents,
  participantId,
  busy,
  disabled,
  guided = false,
  clientReceivables = false,
  onRegister,
  beforeSubmit,
  onAmountChange,
  submitBlockers,
  onPixAccount,
  integratedPix = false,
  terminalResolution,
  confirmDelivery = false,
  initialDraft,
  onDraftChange,
}: {
  data: Details;
  availableCents: number;
  targetCents?: number;
  participantId?: string;
  busy: boolean;
  disabled?: boolean;
  guided?: boolean;
  clientReceivables?: boolean;
  onRegister: (payments: ReceiptPayment[]) => void;
  beforeSubmit?: ReactNode;
  onAmountChange?: (cents: number | null) => void;
  submitBlockers?: readonly string[];
  onPixAccount?: () => void;
  integratedPix?: boolean;
  terminalResolution?: ReactNode;
  confirmDelivery?: boolean;
  initialDraft?: ReceiptEntryDraft;
  onDraftChange?: (value: ReceiptEntryDraft) => void;
}) {
  const plannedMethod =
    remainingPaymentPlan(data.paymentPlan, data.record)?.[0]?.method ??
    data.record?.supplements?.at(-1)?.method ??
    data.record?.receipt?.method ??
    (methods.some(([m]) => m === data.preference)
      ? (data.preference as ReceiptPayment["method"])
      : "cash");
  const availableMethods = methods.filter(([method]) =>
    (!data.receivingPolicy || data.receivingPolicy.methods.includes(method)) &&
    (!integratedPix || method !== "pix"));
  const initialMethod = availableMethods.find(([method]) => method === plannedMethod)?.[0] ??
    availableMethods[0]?.[0] ?? plannedMethod;
  const create = (key: number, value = ""): Row => ({
    key,
    method: initialMethod,
    amount: value,
    tender: value,
    change: "0,00",
    terminal: "Sipag",
    equipmentId: "",
    reference: "",
    accountId: "",
    exactCash: true,
  });
  const restored = initialDraft?.participantId === participantId ? initialDraft : undefined;
  const [rows, setRows] = useState<Row[]>(() => restored?.rows ?? [
    create(
      0,
      targetCents === undefined
        ? ""
        : (targetCents / 100).toFixed(2).replace(".", ","),
    ),
  ]);
  const [leaveChange, setLeaveChange] = useState<
    Record<number, "balance" | "tip" | undefined>
  >(restored?.leaveChange ?? {});
  const id = useId();
  const submitDisabled = Boolean(submitBlockers?.length);
  const feedbackId = submitDisabled ? `${id}-submit-feedback` : undefined;
  const form = useRef<HTMLDivElement>(null);
  const [totalKey, setTotalKey] = useState<number | null>(restored?.totalKey ?? null);
  const draftChange = useRef(onDraftChange);
  draftChange.current = onDraftChange;
  const lastDraft = useRef(JSON.stringify([rows, leaveChange, totalKey]));
  useEffect(() => {
    const next = JSON.stringify([rows, leaveChange, totalKey]);
    if (next === lastDraft.current) return;
    lastDraft.current = next;
    draftChange.current?.({ rows, leaveChange, totalKey, participantId });
  }, [rows, leaveChange, totalKey, participantId]);
  const effectiveRows = rows.map((row) => {
    if (row.key !== totalKey) return row;
    const other = rows
      .filter((item) => item.key !== totalKey)
      .reduce((sum, item) => sum + (parseCheckoutMoney(item.amount) ?? 0), 0);
    const amount = (Math.max(0, (targetCents ?? availableCents) - other) / 100)
      .toFixed(2)
      .replace(".", ",");
    return { ...row, amount, ...(row.exactCash ? { tender: amount } : {}) };
  });
  const [error, setError] = useState("");
  const parsedRows = effectiveRows.map((row) => {
    const amount = parseCheckoutMoney(row.amount);
    if (amount === null) return null;
    const tender = row.exactCash ? amount : parseCheckoutMoney(row.tender);
    return row.method === "cash" &&
      leaveChange[row.key] === "balance" &&
      tender !== null
      ? Math.max(amount, tender)
      : amount;
  });
  const reportedAmount = parsedRows.some((n) => n === null)
    ? null
    : parsedRows.reduce<number>((sum, n) => sum + (n ?? 0), 0);
  useEffect(() => {
    onAmountChange?.(reportedAmount);
  }, [reportedAmount, onAmountChange]);
  const [pulse, setPulse] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(
      () => setPulse(false),
      orderSearchArrivalGuidanceMs,
    );
    return () => window.clearTimeout(timer);
  }, [guided]);
  const update = (key: number, patch: Partial<Row>) =>
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  const cardTerminal = (row: Row) => {
    const rows = data.equipment?.rows ?? [];
    return rows.find((item) => item.id === row.equipmentId) ??
      (!row.equipmentId && data.requiresLinkedTerminal && row.method !== "pix" ? rows[0] : undefined);
  };
  const unavailableLinkedCard = Boolean(data.requiresLinkedTerminal && !data.equipment?.rows.length &&
    rows.some((row) => row.method === "credit" || row.method === "debit"));
  const submit = () => {
    if (submitDisabled || busy || disabled || unavailableLinkedCard) return;
    const payments: ReceiptPayment[] = [];
    for (const row of effectiveRows) {
      if (!availableMethods.some(([method]) => method === row.method)) {
        setError("Selecione uma forma disponível neste canal e revise o recebimento.");
        return;
      }
      const value = parseCheckoutMoney(row.amount);
      if (value === null || value <= 0) {
        setError("Informe um valor maior que zero em cada forma de pagamento.");
        return;
      }
      const equipment = cardTerminal(row);
      if (row.method === "pix" && data.pixAccounts?.length &&
        !data.pixAccounts.some(a => a.id === row.accountId && a.version === row.accountVersion)) {
        setError("Selecione a conta que recebeu o Pix e revise antes de salvar.");
        return;
      }
      const tender = row.exactCash ? value : parseCheckoutMoney(row.tender);
      const surplus = Math.max(0, (tender ?? 0) - value);
      const destination = leaveChange[row.key];
      const change =
        row.exactCash || destination ? 0 : parseCheckoutMoney(row.change);
      const tip = destination === "tip" ? surplus : 0;
      const received = destination === "balance" ? value + surplus : value;
      if (
        row.method === "cash" &&
        (tender === null ||
          change === null ||
          tender - change !== received + tip)
      ) {
        setError(
          "O dinheiro recebido menos o troco deve corresponder ao valor a receber.",
        );
        return;
      }
      if (
        ["credit", "debit"].includes(row.method) &&
        (data.equipment?.configured || data.requiresLinkedTerminal) &&
        !equipment
      ) {
        setError(
          "Selecione uma maquineta disponível e revise antes de salvar.",
        );
        return;
      }
      payments.push({
        method: row.method,
        ...(row.method === "pix" && row.accountId ? {
          accountId: row.accountId as ReceiptPayment["accountId"],
          accountVersion: row.accountVersion,
        } : {}),
        amountCents: received,
        ...(row.method === "cash" && destination
          ? {
              changeDestination: destination,
              ...(tip > 0 ? { tipCents: tip } : {}),
            }
          : {}),
        ...(participantId ? { participantId } : {}),
        ...(row.method === "cash"
          ? { tenderCents: tender!, changeCents: change! }
          : equipment
            ? {
                equipmentId: equipment.id,
                equipmentVersion: row.equipmentId ? row.equipmentVersion : equipment.version,
                terminal: equipment.brand,
              }
            : ["credit", "debit"].includes(row.method) &&
                !data.equipment?.configured
              ? { terminal: row.terminal }
              : {}),
        ...(row.reference.trim() ? { reference: row.reference.trim() } : {}),
      });
    }
    if (
      payments.reduce((sum, payment) => sum + payment.amountCents!, 0) >
      availableCents
    ) {
      setError(
        "Confira os valores: o recebimento não pode ultrapassar o saldo disponível.",
      );
      return;
    }
    const received = payments.reduce((sum, p) => sum + (p.amountCents ?? 0), 0);
    if (
      targetCents !== undefined &&
      (received < targetCents ||
        (received > targetCents &&
          !payments.some((p) => p.changeDestination === "balance")))
    ) {
      setError(
        "O valor deve cobrir os itens selecionados. Confira o troco ou o crédito para o saldo.",
      );
      return;
    }
    setError("");
    onRegister(payments);
  };
  const terminalUnavailable =
    (data.equipment?.configured || data.requiresLinkedTerminal) &&
    (data.equipment?.rows.length ?? 0) === 0;
  const terminalField = (row: Row) =>
    terminalUnavailable && (row.method === "credit" || row.method === "debit") ? (
      <UnavailableTerminal>{terminalResolution}</UnavailableTerminal>
    ) :
    data.requiresLinkedTerminal && (row.method === "credit" || row.method === "debit") &&
      (data.equipment?.rows.length ?? 0) <= 1 ? (
      <div className={`space-y-1 ${catalogReadingTextClassName}`}>
        <p className="font-semibold">Maquineta da entrega</p>
        {cardTerminal(row) ? (
          <p>{cardTerminal(row)!.name} · {cardTerminal(row)!.brand}</p>
        ) : (
          <p role="status" className="font-semibold text-amber-800 dark:text-amber-200">
            Vincule a maquineta ao entregador na Expedição para cobrar no cartão.
          </p>
        )}
      </div>
    ) :
    row.method !== "cash" && data.equipment?.configured ? (
      <label className={`block min-w-0 ${catalogReadingTextClassName}`}>
        {row.method === "pix" ? "Maquineta (opcional)" : "Maquineta"}
        <PaymentMethodSelect
          containerClassName="mt-2"
          className={field}
          value={cardTerminal(row)?.id ?? row.equipmentId}
          disabled={busy}
          onChange={(event) =>
            update(row.key, {
              equipmentId: event.target.value,
              equipmentVersion: data.equipment?.rows.find(
                (item) => item.id === event.target.value,
              )?.version,
            })
          }
        >
          <option value="">
            {row.method === "pix" ? "Pix na conta" : "Selecionar"}
          </option>
          {data.equipment.rows.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} · {item.brand} · {item.terminalNumber}
            </option>
          ))}
        </PaymentMethodSelect>
      </label>
    ) : (
      ["credit", "debit"].includes(row.method) && (
        <label className={`block min-w-0 ${catalogReadingTextClassName}`}>
          Maquineta
          <PaymentMethodSelect
            containerClassName="mt-2"
            className={field}
            value={row.terminal}
            disabled={busy}
            onChange={(event) =>
              update(row.key, {
                terminal: event.target.value as Row["terminal"],
              })
            }
          >
            <option>Sipag</option>
            <option>Cielo</option>
          </PaymentMethodSelect>
        </label>
      )
    );
  return (
    <div
      ref={form}
      className="min-w-0 space-y-4"
      aria-label="Registrar recebimento"
    >
      <style>{halfGuidancePulseCss}</style>
      {clientReceivables && (
        <h3 className={catalogSectionTitleClassName}>Pagamento</h3>
      )}
      {effectiveRows.map((row, index) => (
        <fieldset
          key={row.key}
          className={`min-w-0 space-y-3 ${clientReceivables && index > 0 ? "border-t border-border pt-3" : ""}`}
          disabled={busy}
        >
          <div
            className={
              clientReceivables
                ? `grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-3 ${terminalUnavailable && row.method !== "pix" ? "items-start" : "items-end"}`
                : undefined
            }
          >
            <label className={`block min-w-0 ${catalogReadingTextClassName}`}>
              {rows.length === 1 ? "Forma de pagamento" : `Forma ${index + 1}`}
              <PaymentMethodSelect
                className={field}
                containerClassName="mt-2"
                data-order-search-arrival={
                  index === 0 && pulse && !guided ? "true" : undefined
                }
                value={row.method}
                aria-label={
                  rows.length === 1
                    ? "Forma recebida"
                    : `Forma recebida ${index + 1}`
                }
                disabled={busy}
                onChange={(event) => {
                  if (event.target.value === "pix_account") onPixAccount?.();
                  else update(row.key, { method: event.target.value as ReceiptPayment["method"] });
                }}
              >
                {availableMethods.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
                {onPixAccount && rows.length === 1 && <option value="pix_account">Pix na conta</option>}
              </PaymentMethodSelect>
            </label>
            {clientReceivables && terminalField(row)}
          </div>
          {row.method === "pix" && Boolean(data.pixAccounts?.length) && (
            <label className={`block ${catalogReadingTextClassName}`}>
              Conta que recebeu o Pix
              <select className={field} value={row.accountId} disabled={busy || disabled}
                onChange={e => {
                  const selected = data.pixAccounts?.find(a => a.id === e.target.value);
                  update(row.key, { accountId: e.target.value, accountVersion: selected?.version });
                }}>
                <option value="">Selecionar conta</option>
                {data.pixAccounts?.map(account => <option key={account.id} value={account.id}>{account.code} · {account.name}</option>)}
              </select>
            </label>
          )}
          <div className="flex items-end gap-2">
            <div
              className={`block min-w-0 flex-1 rounded-[10px] ${catalogReadingTextClassName}`}
              data-order-search-arrival={
                index === 0 && pulse && guided ? "true" : undefined
              }
            >
              <div className="flex flex-wrap items-center justify-between gap-x-2">
                <label htmlFor={`${id}-amount-${row.key}`}>
                  {clientReceivables
                    ? "Valor recebido (R$)"
                    : "Valor a receber (R$)"}
                </label>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={totalKey === row.key}
                  aria-label={
                    rows.length === 1
                      ? "Saldo total"
                      : `Saldo total na forma ${index + 1}`
                  }
                  className={`ml-auto inline-flex min-h-11 shrink-0 items-center gap-2 ${catalogChoiceRowClassName}`}
                  disabled={busy || disabled || availableCents <= 0}
                  onClick={() =>
                    setTotalKey((current) =>
                      current === row.key ? null : row.key,
                    )
                  }
                >
                  <CatalogChoiceMarker
                    active={totalKey === row.key}
                    disabled={busy || disabled || availableCents <= 0}
                  />
                  <CatalogChoiceLabel>Saldo total</CatalogChoiceLabel>
                </button>
              </div>
              <CatalogMoneyInput
                id={`${id}-amount-${row.key}`}
                className={field}
                placeholder=""
                value={row.amount}
                disabled={busy}
                onValueChange={(value) => {
                  if (totalKey === row.key) setTotalKey(null);
                  update(row.key, {
                    amount: value,
                    ...((row.exactCash || row.tender === row.amount) &&
                    parseCheckoutMoney(row.change) === 0
                      ? { tender: value }
                      : {}),
                  });
                }}
              />
            </div>
            {rows.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="mb-1 min-h-11 min-w-11"
                aria-label={`Remover forma ${index + 1}`}
                disabled={busy}
                onClick={() => {
                  if (totalKey === row.key) setTotalKey(null);
                  setRows((current) =>
                    current.filter((item) => item.key !== row.key),
                  );
                }}
              >
                <Trash2 className="size-5" aria-hidden="true" />
              </Button>
            )}
          </div>
          {row.method === "cash" && (
            <section className="space-y-2 border-t border-[#e6dfd5] pt-3 dark:border-border/50">
              <h3 className={catalogSectionTitleClassName}>Troco</h3>
              <button
                type="button"
                role="checkbox"
                aria-checked={row.exactCash}
                disabled={busy}
                className={`flex items-center gap-3 ${catalogChoiceRowClassName}`}
                onClick={() =>
                  update(row.key, {
                    exactCash: !row.exactCash,
                    ...(!row.exactCash
                      ? { tender: row.amount, change: "0,00" }
                      : {}),
                  })
                }
              >
                <CatalogChoiceMarker active={row.exactCash} disabled={busy} />
                <CatalogChoiceLabel>Sem troco</CatalogChoiceLabel>
              </button>
              {!row.exactCash && (
                <>
                  <label className={`block ${catalogReadingTextClassName}`}>
                    Dinheiro recebido
                    <CatalogMoneyInput
                      className={field}
                      value={row.tender}
                      disabled={busy}
                      onValueChange={(value) =>
                        update(row.key, { tender: value })
                      }
                    />
                  </label>
                  <label className={`block ${catalogReadingTextClassName}`}>
                    Troco devolvido
                    <CatalogMoneyInput
                      className={field}
                      value={row.change}
                      disabled={busy}
                      onValueChange={(value) =>
                        update(row.key, { change: value })
                      }
                    />
                  </label>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={Boolean(leaveChange[row.key])}
                    disabled={busy}
                    className={`flex min-h-11 items-center gap-3 ${catalogChoiceRowClassName}`}
                    onClick={() =>
                      setLeaveChange((c) => ({
                        ...c,
                        [row.key]: c[row.key] ? undefined : "balance",
                      }))
                    }
                  >
                    <CatalogChoiceMarker
                      active={Boolean(leaveChange[row.key])}
                    />
                    <CatalogChoiceLabel>Deixar troco</CatalogChoiceLabel>
                  </button>
                  {leaveChange[row.key] && (
                    <div className="space-y-2">
                      {(
                        [
                          ["balance", "Abater do saldo"],
                          ["tip", "Gorjeta"],
                        ] as const
                      ).map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          role="checkbox"
                          aria-checked={leaveChange[row.key] === value}
                          disabled={busy}
                          className={`flex min-h-11 items-center gap-3 ${catalogChoiceRowClassName}`}
                          onClick={() =>
                            setLeaveChange((c) => ({ ...c, [row.key]: value }))
                          }
                        >
                          <CatalogChoiceMarker
                            active={leaveChange[row.key] === value}
                          />
                          <CatalogChoiceLabel>{label}</CatalogChoiceLabel>
                        </button>
                      ))}
                      <p className="text-sm">
                        {leaveChange[row.key] === "tip"
                          ? "A gorjeta fica separada do consumo."
                          : "O valor será recebido como crédito da conta, limitado ao saldo."}
                      </p>
                    </div>
                  )}
                </>
              )}
            </section>
          )}
          {!clientReceivables && terminalField(row)}
          {row.method !== "cash" && (
            <label className={`block ${catalogReadingTextClassName}`}>
              Referência da transação (opcional)
              <input
                className={field}
                value={row.reference}
                maxLength={120}
                disabled={busy}
                onChange={(event) =>
                  update(row.key, { reference: event.target.value })
                }
              />
            </label>
          )}
        </fieldset>
      ))}
      {data.receivingPolicy?.split !== false && <Button
        type="button"
        variant="outline"
        className="min-h-11 gap-2"
        disabled={busy}
        onClick={() =>
          setRows((current) => [
            ...current,
            create(Math.max(...current.map((row) => row.key)) + 1),
          ])
        }
      >
        <Plus className="size-5" aria-hidden="true" />
        Adicionar forma
      </Button>}
      {beforeSubmit}
      {error && (
        <p
          role="alert"
          className={`font-semibold text-red-700 dark:text-red-300 ${catalogReadingTextClassName}`}
        >
          {error}
        </p>
      )}
      <PaymentSubmitDock form={form}>
        {submitDisabled && (
          <div
            id={feedbackId}
            data-payment-submit-feedback
            role="status"
            className="mb-2 space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-2 text-[length:var(--catalog-text-sm,15px)] leading-snug text-amber-950 dark:border-amber-800 dark:bg-amber-950/35 dark:text-amber-100"
          >
            <p className="font-semibold">Para registrar o pagamento</p>
            <ul className="list-disc space-y-0.5 pl-5">
              {submitBlockers?.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          </div>
        )}
        {data.delivery ? (
          <DeliveryActionButton
            tone="payment"
            icon={<Banknote aria-hidden="true" />}
            disabled={busy || disabled || submitDisabled || unavailableLinkedCard}
            aria-describedby={feedbackId}
            onClick={submit}
          >
            {confirmDelivery && reportedAmount === data.balanceCents
              ? "Registrar pagamento e entrega"
              : "Registrar pagamento"}
          </DeliveryActionButton>
        ) : (
          <Button
            type="button"
            size="lg"
            className={`h-auto min-h-11 w-full whitespace-normal py-2 font-bold ${catalogReadingTextClassName}`}
            disabled={busy || disabled || submitDisabled || unavailableLinkedCard}
            aria-describedby={feedbackId}
            onClick={submit}
          >
            Registrar pagamento
          </Button>
        )}
      </PaymentSubmitDock>
    </div>
  );
}
