import { useId, useRef, useState } from "react";
import { useQuery } from "convex/react";
import type { Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import {
  allocationSummary,
  suggestAllocations,
} from "@/convex/clients/receivableModel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { ClientChoice } from "../clientes/CustomerAddressFields";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import { CatalogMoneyInput } from "../catalog/_components/CatalogMoneyInput";
import { PaymentMethodSelect } from "../catalog/_components/PaymentMethodSelect";
import { catalogContactFieldClassName as field } from "../catalog/_components/CatalogContactFields";
import {
  catalogReadingTextClassName,
  catalogSectionTitleClassName,
  catalogTotalMoneyClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
import {
  formatCheckoutMoney as money,
  parseCheckoutMoney,
} from "../catalog/_components/checkoutPayment";
import { useClientRequests, clientRequestId } from "../clientes/clientRequests";
import { toast } from "@/components/providers/operationToast";
import {
  ReceiptPaymentFields,
  type ReceiptPayment,
} from "./ReceiptPaymentFields";
import {
  receivablesListRef,
  receivablesReceiveRef,
  clientFinanceError,
  type ClientFinanceScope,
} from "./clientFinanceReferences";
import { HistoryRecord, HistoryGroup } from "./OperationalHistory";
import { ClientAccountsView } from "./ClientAccountsView";
const amountText = (value: number) =>
  value > 0 ? (value / 100).toFixed(2).replace(".", ",") : "";
const fieldList = new Intl.ListFormat("pt-BR");
const labels: Record<string, string> = {
  customer_linked: "Cliente vinculado ao pedido",
  credit_settings: "Condições de prazo atualizadas",
  credit_granted: "Venda a prazo registrada",
  customer_partial_received: "Pagamento parcial recebido",
  customer_debt_paid: "Contas quitadas",
  consumption_closed_on_credit: "Consumo encerrado a prazo",
  public_contract_saved: "Contrato de licitação atualizado",
  public_monthly_invoice: "Faturamento mensal registrado",
  public_delivery_invoiced: "Entrega incluída no faturamento",
  credit_reviewed: "Condição revisada após alteração",
};
export function ClientReceivables(props: {
  scope: ClientFinanceScope;
  clientId: Id<"clientRegistrations">;
  onClose: () => void;
}) {
  const [receiving, setReceiving] = useState(false);
  return receiving ? (
    <ClientReceivablesPayment {...props} onClose={() => setReceiving(false)} />
  ) : (
    <ClientAccountsView {...props} onReceive={() => setReceiving(true)} />
  );
}
export function ClientReceivablesPayment({
  scope,
  clientId,
  onClose,
}: {
  scope: ClientFinanceScope;
  clientId: Id<"clientRegistrations">;
  onClose: () => void;
}) {
  const data = useQuery(receivablesListRef, { ...scope, clientId });
  const [amount, setAmount] = useState<number | null>(null),
    [manual, setManual] = useState(false),
    [draft, setDraft] = useState<Record<string, number>>({});
  const [items, setItems] = useState<Record<string, Record<string, number>>>(
      {},
    ),
    [reason, setReason] = useState("");
  const [schedule, setSchedule] = useState(false),
    [kind, setKind] = useState<"store" | "collection">("store");
  const [date, setDate] = useState(""),
    [time, setTime] = useState(""),
    [responsible, setResponsible] = useState(""),
    [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false),
    [formKey, setFormKey] = useState(0);
  const http = useClientRequests(),
    flight = useRef(false),
    pending = useRef<{ signature: string; id: string } | null>(null),
    top = useRef<HTMLDivElement>(null);
  const agreementId = useId();
  const firstOrder = data?.accounts.find((a) => !a.blocked)?.order;
  const finance = useQuery(
    api.operations.finance.detail,
    firstOrder ? { ...scope, order: firstOrder } : "skip",
  );
  const accounts = data?.accounts ?? [];
  const suggested = suggestAllocations(
    accounts.filter((a) => !a.blocked),
    amount ?? 0,
  );
  const values: Record<string, number> = manual
    ? draft
    : Object.fromEntries(suggested.map((a) => [a.key, a.amountCents]));
  const allocations = Object.entries(values)
    .filter(([, n]) => n > 0)
    .map(([key, amountCents]) => ({ key, amountCents }));
  let summary = {
    distributedCents: 0,
    unallocatedCents: amount ?? 0,
    debtAfterCents: data?.balanceCents ?? 0,
    valid: false,
  };
  let distributionConflict = false;
  try {
    summary = allocationSummary(accounts, allocations, amount ?? 0);
  } catch {
    /* Live changes require review; no amount is silently changed. */
    distributionConflict = true;
  }
  const itemConflict = allocations.some((a) => {
    const selected = Object.values(items[a.key] ?? {});
    return (
      selected.length && selected.reduce((s, n) => s + n, 0) !== a.amountCents
    );
  });
  const hasAmount = (amount ?? 0) > 0;
  const partial = hasAmount && summary.debtAfterCents > 0;
  const agreementLength = reason.trim().length;
  const agreementMissing = partial && agreementLength < 3;
  const scheduling = partial && schedule;
  const people = useQuery(
    api.agenda.operational.collaborators,
    scheduling ? { credential: scope.credential, unit: scope.unit } : "skip",
  );
  const submitBlockers: string[] = [];
  if (!hasAmount) submitBlockers.push("Informe o valor recebido.");
  else if (!summary.valid) {
    if (distributionConflict)
      submitBlockers.push("Revise as contas e os valores da distribuição.");
    else if (summary.unallocatedCents > 0)
      submitBlockers.push(
        `Distribua mais ${money(summary.unallocatedCents)} entre as contas.`,
      );
    else
      submitBlockers.push(
        `Reduza a distribuição em ${money(-summary.unallocatedCents)}.`,
      );
  }
  if (itemConflict)
    submitBlockers.push("Ajuste a soma dos itens ao valor abatido na conta.");
  if (agreementMissing)
    submitBlockers.push(
      agreementLength
        ? "Complete o acordo do restante com pelo menos 3 caracteres."
        : "Preencha o acordo do restante.",
    );
  if (scheduling) {
    const missing = [
      !date ? "data" : "",
      !time ? "horário" : "",
      !responsible ? "responsável" : "",
      kind === "collection" && address.trim().length < 3
        ? "endereço da cobrança"
        : "",
    ].filter(Boolean);
    if (missing.length)
      submitBlockers.push(
        `Para agendar, informe ${fieldList.format(missing)}.`,
      );
  }
  const update = (key: string, value: number) => {
    setManual(true);
    setDraft({ ...values, [key]: value });
  };
  function updateItem(
    accountKey: string,
    itemKey: string,
    value: number | null,
  ) {
    const selected = { ...(items[accountKey] ?? {}) };
    if (value === null) delete selected[itemKey];
    else selected[itemKey] = value;
    setItems((s) => ({ ...s, [accountKey]: selected }));
    update(
      accountKey,
      Object.values(selected).reduce((s, n) => s + n, 0),
    );
  }
  async function register(payments: ReceiptPayment[]) {
    if (!data || flight.current || submitBlockers.length) return;
    const received = payments.reduce((s, p) => s + (p.amountCents ?? 0), 0);
    if (received !== amount) {
      toast.error("O valor do pagamento mudou. Confira a distribuição.");
      return;
    }
    const input = {
      ...scope,
      clientId,
      payments,
      reason,
      allocations: allocations.map((a) => {
        const account = accounts.find((c) => c.key === a.key)!;
        return {
          ...a,
          order: account.order,
          expectedVersion: account.version,
          fingerprint: account.fingerprint,
          items: Object.entries(items[a.key] ?? {})
            .filter(([, n]) => n > 0)
            .map(([key, amountCents]) => ({ key, amountCents })),
        };
      }),
      ...(scheduling
        ? {
            appointment: {
              kind,
              date,
              time,
              responsibleId: responsible as Id<"operators">,
              address,
            },
          }
        : {}),
    };
    const signature = JSON.stringify(input);
    if (pending.current?.signature !== signature)
      pending.current = { signature, id: clientRequestId() };
    flight.current = true;
    setBusy(true);
    try {
      await http.mutation(receivablesReceiveRef, {
        ...input,
        operationId: pending.current.id,
      });
      pending.current = null;
      toast.success(
        summary.debtAfterCents === 0
          ? "Contas quitadas."
          : "Pagamento parcial registrado. Saldo atualizado.",
      );
      if (summary.debtAfterCents === 0) onClose();
      else {
        setAmount(null);
        setDraft({});
        setItems({});
        setManual(false);
        setReason("");
        setSchedule(false);
        setFormKey((k) => k + 1);
        requestAnimationFrame(() =>
          top.current?.scrollIntoView({ block: "start" }),
        );
      }
    } catch (error) {
      toast.error(clientFinanceError(error));
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  const distribution = data && (
    <>
      <fieldset
        disabled={busy}
        aria-labelledby={`${agreementId}-distribution`}
        className="min-w-0 space-y-3 border-t border-border pt-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3
            id={`${agreementId}-distribution`}
            className={catalogSectionTitleClassName}
          >
            Distribuição por conta
          </h3>
          <Button
            variant="outline"
            className="min-h-11 whitespace-normal"
            onClick={() => {
              setManual(false);
              setDraft({});
              setItems({});
            }}
          >
            Sugerir mais antigas
          </Button>
        </div>
        <div className="divide-y divide-border rounded-xl border border-border">
          {accounts.map((a) => (
            <fieldset
              key={a.key}
              disabled={busy || a.blocked}
              className="min-w-0 px-3 pt-2"
            >
              <div className="grid grid-cols-[minmax(0,1fr)_fit-content(45%)] items-center gap-2">
                <ClientChoice
                  active={Object.hasOwn(values, a.key)}
                  onChange={() => {
                    setManual(true);
                    const next = { ...values };
                    if (Object.hasOwn(next, a.key)) {
                      delete next[a.key];
                      setItems((i) => ({ ...i, [a.key]: {} }));
                    } else
                      next[a.key] = Math.min(
                        a.balanceCents,
                        Math.max(0, summary.unallocatedCents),
                      );
                    setDraft(next);
                  }}
                >
                  <span className="min-w-0">
                    <strong>
                      Pedido {a.number}
                      {a.installment ? ` · ${a.installment}ª parcela` : ""}
                    </strong>
                    <span className="block text-[length:var(--catalog-text-sm,15px)] text-muted-foreground">
                      {a.dueAt
                        ? `${a.dueAt < data.serverNow ? "Vencida em" : "Vence em"} ${new Date(a.dueAt).toLocaleDateString("pt-BR", { timeZone: "America/Manaus" })}`
                        : a.awaitingInvoice
                          ? "Aguardando faturamento da licitação"
                          : "Sem vencimento iniciado"}
                    </span>
                    {a.blocked && (
                      <span className="block text-amber-800 dark:text-amber-200">
                        Revisar pagamento ou itens antes de receber.
                      </span>
                    )}
                  </span>
                </ClientChoice>
                <strong className="break-words text-right tabular-nums">
                  {money(a.balanceCents)}
                </strong>
              </div>
              <InlineOrderSection
                title="Ver itens"
                keepSummaryTogether
                summary={
                  Object.hasOwn(values, a.key) && (
                    <span className="inline-block rounded-md bg-emerald-50 px-2 py-0.5 text-[length:var(--catalog-text-sm,15px)] font-semibold tabular-nums text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
                      Abater {money(values[a.key] ?? 0)}
                    </span>
                  )
                }
              >
                {Object.hasOwn(values, a.key) && (
                  <>
                    <label className="block">
                      Abater nesta conta (R$)
                      <CatalogMoneyInput
                        placeholder=""
                        value={amountText(values[a.key] ?? 0)}
                        readOnly={Boolean(
                          Object.keys(items[a.key] ?? {}).length,
                        )}
                        disabled={a.blocked || busy}
                        onValueChange={(value) =>
                          update(a.key, parseCheckoutMoney(value) ?? 0)
                        }
                      />
                    </label>
                    <Button
                      variant="outline"
                      className="min-h-11"
                      disabled={
                        a.blocked ||
                        busy ||
                        Boolean(Object.keys(items[a.key] ?? {}).length)
                      }
                      onClick={() =>
                        update(
                          a.key,
                          Math.min(
                            a.balanceCents,
                            Math.max(
                              0,
                              (amount ?? 0) -
                                allocations
                                  .filter((v) => v.key !== a.key)
                                  .reduce((n, v) => n + v.amountCents, 0),
                            ),
                          ),
                        )
                      }
                    >
                      Usar restante
                    </Button>
                  </>
                )}
                {a.lines.map((line) => (
                  <div
                    key={line.key}
                    className="space-y-2 border-b border-border py-2"
                  >
                    <ClientChoice
                      active={Object.hasOwn(items[a.key] ?? {}, line.key)}
                      onChange={() => {
                        const exists = Object.hasOwn(
                          items[a.key] ?? {},
                          line.key,
                        );
                        const available = Math.max(
                          0,
                          (amount ?? 0) - summary.distributedCents,
                        );
                        updateItem(
                          a.key,
                          line.key,
                          exists
                            ? null
                            : Math.max(
                                0,
                                Math.min(
                                  line.remainingCents,
                                  a.balanceCents -
                                    Object.values(items[a.key] ?? {}).reduce(
                                      (s, n) => s + n,
                                      0,
                                    ),
                                  Math.max(available, values[a.key] ?? 0),
                                ),
                              ),
                        );
                      }}
                    >
                      <span>
                        {line.quantity} × {line.name}
                        <span className="block">
                          A abater no item: {money(line.remainingCents)}
                        </span>
                      </span>
                    </ClientChoice>
                    {Object.hasOwn(items[a.key] ?? {}, line.key) && (
                      <label className="block">
                        Abater neste item (R$)
                        <CatalogMoneyInput
                          placeholder=""
                          value={amountText(items[a.key][line.key])}
                          onValueChange={(value) =>
                            updateItem(
                              a.key,
                              line.key,
                              parseCheckoutMoney(value) ?? 0,
                            )
                          }
                        />
                      </label>
                    )}
                  </div>
                ))}
              </InlineOrderSection>
            </fieldset>
          ))}
        </div>
      </fieldset>
      <section
        aria-labelledby={`${agreementId}-summary`}
        className="space-y-3 border-t border-border pt-4"
      >
        <h3
          id={`${agreementId}-summary`}
          className={catalogSectionTitleClassName}
        >
          Resumo do recebimento
        </h3>
        <dl
          aria-live="polite"
          className="space-y-2 rounded-xl border border-border bg-muted/45 p-3"
        >
          <div className="flex justify-between gap-3">
            <dt>Recebido</dt>
            <dd className="shrink-0 font-bold tabular-nums">
              {money(amount ?? 0)}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>Falta distribuir</dt>
            <dd
              className={`shrink-0 font-bold tabular-nums ${
                summary.unallocatedCents
                  ? "text-amber-800 dark:text-amber-200"
                  : "text-emerald-800 dark:text-emerald-200"
              }`}
            >
              {money(summary.unallocatedCents)}
            </dd>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-border pt-2">
            <dt className="font-bold">Saldo após pagamento</dt>
            <dd className={catalogTotalMoneyClassName}>
              {money(summary.debtAfterCents)}
            </dd>
          </div>
        </dl>
      </section>
      {partial && (
        <fieldset
          disabled={busy}
          aria-labelledby={`${agreementId}-title`}
          className="min-w-0 space-y-2 border-t border-border pt-4"
        >
          <h3
            id={`${agreementId}-title`}
            className={catalogSectionTitleClassName}
          >
            Acordo do restante
          </h3>
          <div className="space-y-1">
            <label className="block" htmlFor={agreementId}>
              O que ficou combinado para o restante?
            </label>
            <p
              id={`${agreementId}-help`}
              className="font-semibold text-amber-900 dark:text-amber-200"
            >
              Obrigatório no pagamento parcial.
            </p>
            <Input
              id={agreementId}
              required
              minLength={3}
              aria-describedby={`${agreementId}-help`}
              aria-invalid={agreementMissing || undefined}
              value={reason}
              maxLength={500}
              onChange={(e) => setReason(e.target.value)}
              className={field}
            />
          </div>
          <ClientChoice
            active={schedule}
            onChange={() => setSchedule((s) => !s)}
          >
            Agendar pagamento do restante
          </ClientChoice>
          {scheduling && (
            <div className="space-y-3">
              <ClientChoice
                active={kind === "store"}
                onChange={() => setKind("store")}
              >
                Cliente vem à padaria
              </ClientChoice>
              <ClientChoice
                active={kind === "collection"}
                onChange={() => setKind("collection")}
              >
                Colaborador vai cobrar
              </ClientChoice>
              <div className="grid grid-cols-2 gap-3">
                <label>
                  Data
                  <Input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className={field}
                  />
                </label>
                <label>
                  Horário
                  <Input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className={field}
                  />
                </label>
              </div>
              <label className="block">
                Responsável
                <PaymentMethodSelect
                  value={responsible}
                  onChange={(e) => setResponsible(e.target.value)}
                >
                  <option value="">Selecionar responsável</option>
                  {people?.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.operatorId} · {p.name}
                    </option>
                  ))}
                </PaymentMethodSelect>
              </label>
              {kind === "collection" && (
                <label className="block">
                  Endereço da cobrança
                  <Input
                    value={address}
                    maxLength={500}
                    onChange={(e) => setAddress(e.target.value)}
                    className={field}
                  />
                </label>
              )}
            </div>
          )}
        </fieldset>
      )}
    </>
  );
  return (
    <OperationalDialog
      open
      title="Contas do cliente"
      subtitle={data?.name}
      navigation={{
        backLabel: "Voltar para o atendimento",
        subtitle: data?.name,
      }}
      onClose={() => {
        if (!busy) onClose();
      }}
      busy={busy}
    >
      <div ref={top} className={`space-y-4 ${catalogReadingTextClassName}`}>
        {!data ? (
          <p role="status">Carregando contas…</p>
        ) : (
          <>
            <section className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/45 dark:text-emerald-100">
              <p className="space-y-1">
                <span className="block font-semibold">Total a receber</span>
                <strong className="block break-words text-[length:calc(36px*var(--catalog-text-scale,1))] font-extrabold leading-tight tabular-nums">
                  {money(data.balanceCents)}
                </strong>
              </p>
              {data.overdueCents > 0 && (
                <p className="flex justify-between gap-3 font-bold text-red-800 dark:text-red-200">
                  <span>Vencido</span>
                  <span>{money(data.overdueCents)}</span>
                </p>
              )}
            </section>
            {finance && firstOrder ? (
              <ReceiptPaymentFields
                key={formKey}
                data={finance}
                availableCents={data.balanceCents}
                busy={busy}
                submitBlockers={submitBlockers}
                guided
                clientReceivables
                onAmountChange={setAmount}
                beforeSubmit={distribution}
                onRegister={(payments) => void register(payments)}
              />
            ) : data.accounts.length ? (
              <p>As contas precisam ser revisadas antes de receber.</p>
            ) : (
              <p>Cliente sem saldo a receber.</p>
            )}
            <InlineOrderSection title="Histórico do cliente">
              <HistoryGroup className="space-y-3">
                {data.history.map((e) => {
                  let detail: {
                    amountCents?: number;
                    remainingCustomerCents?: number;
                    reason?: string;
                    reference?: string;
                    dueOn?: string;
                    appointment?: {
                      date: string;
                      time: string;
                      kind: string;
                      address?: string;
                    };
                  } = {};
                  try {
                    detail = JSON.parse(e.detail);
                  } catch {
                    /* The original audit remains preserved. */
                  }
                  return (
                    <HistoryRecord
                      key={e._id}
                      eventKey={`client:${e._id}`}
                      at={e.at}
                      sequence={e._creationTime}
                      actor={e.actorName}
                      summary={`${labels[e.kind] ?? "Atualização do cliente"}${detail.amountCents !== undefined ? ` · ${money(detail.amountCents)}` : ""}`}
                      children={
                        <p>
                          {labels[e.kind] ?? "Atualização do cliente"} ·{" "}
                          {new Date(e.at).toLocaleString("pt-BR", {
                            timeZone: "America/Manaus",
                          })}
                        </p>
                      }
                      details={
                        <>
                          {detail.reason && <p>Acordo: {detail.reason}</p>}
                          {detail.remainingCustomerCents !== undefined && (
                            <p>
                              Saldo após o pagamento:{" "}
                              {money(detail.remainingCustomerCents)}
                            </p>
                          )}
                          {detail.appointment && (
                            <p>
                              Agendado para{" "}
                              {detail.appointment.date
                                .split("-")
                                .reverse()
                                .join("/")}{" "}
                              · {detail.appointment.time}
                              {detail.appointment.kind === "collection"
                                ? ` · Cobrança em ${detail.appointment.address}`
                                : " · Na padaria"}
                            </p>
                          )}
                          {detail.reference && (
                            <p>Referência: {detail.reference}</p>
                          )}
                        </>
                      }
                    />
                  );
                })}
              </HistoryGroup>
              {data.history.length === 100 && (
                <p>100 registros mais recentes.</p>
              )}
            </InlineOrderSection>
          </>
        )}
      </div>
    </OperationalDialog>
  );
}
