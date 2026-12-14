import { useRef, useState } from "react";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import type { Id } from "@/convex/_generated/dataModel";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { CreditPlan } from "@/convex/clients/creditContracts";
import {
  creditInstallments,
  creditPlanSignature,
} from "@/convex/clients/creditModel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CalendarClock, Settings2 } from "lucide-react";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { ClientChoice } from "../clientes/CustomerAddressFields";
import { useClientRequests } from "../clientes/clientRequests";
import { toast } from "@/components/providers/operationToast";
import { CatalogMoneyInput } from "../catalog/_components/CatalogMoneyInput";
import { PaymentMethodSelect } from "../catalog/_components/PaymentMethodSelect";
import { catalogContactFieldClassName } from "../catalog/_components/CatalogContactFields";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import {
  formatCheckoutMoney as money,
  parseCheckoutMoney,
} from "../catalog/_components/checkoutPayment";
import {
  creditOrderRef,
  creditGrantRef,
  creditSettingsRef,
  creditSaveSettingsRef,
  creditCloseRef,
  creditReviewRef,
  clientFinanceError,
  type ClientFinanceScope,
} from "./clientFinanceReferences";
import { PublicContractCredit } from "./PublicContractCredit";
const termName = (plan: CreditPlan) =>
  plan.key === "2x"
    ? `2 parcelas · ${plan.offsets.join(" e ")} dias`
    : `${plan.offsets[0]} dias`;

export function ClientCreditTerms({
  scope,
  order,
  buttonClassName,
  onReturn,
  initialOpen = false,
  hideTrigger = false,
  onExit,
  onSelectCustomer,
}: {
  scope: ClientFinanceScope;
  order: BasketOrder;
  buttonClassName?: string;
  onReturn?: () => void;
  initialOpen?: boolean;
  hideTrigger?: boolean;
  onExit?: () => void;
  onSelectCustomer?: () => void;
}) {
  const data = useQuery(creditOrderRef, { ...scope, order });
  const [open, setOpen] = useState(initialOpen),
    [settings, setSettings] = useState(false),
    [contracts, setContracts] = useState(false);
  const [selection, setSelection] = useState<CreditPlan["key"]>("15"),
    [contractId, setContractId] = useState("");
  const [busy, setBusy] = useState(false);
  const flight = useRef(false),
    http = useClientRequests();
  const plan = data?.plans.find((p) => p.key === selection);
  const contract = data?.contracts.find((c) => c._id === contractId);
  const remaining = data
    ? Math.max(0, data.baseTotalCents - data.receivedCents)
    : 0;
  let preview: ReturnType<typeof creditInstallments> = [];
  try {
    if (plan && !contract)
      preview = creditInstallments(
        remaining,
        plan,
        data?.serviceStartAt ?? undefined,
      );
  } catch {
    /* Invalid configuration is shown before granting. */
  }
  async function grant() {
    if (!data || !plan || flight.current) return;
    if (contractId && !contract) {
      toast.error("Selecione um contrato disponível.");
      return;
    }
    flight.current = true;
    setBusy(true);
    try {
      await http.mutation(creditGrantRef, {
        ...scope,
        order,
        key: selection,
        expectedVersion: data.version,
        expectedCreditVersion: data.credit?.version ?? 0,
        fingerprint: data.fingerprint,
        planFingerprint: creditPlanSignature(plan),
        ...(contract
          ? {
              contractId: contract._id,
              expectedContractVersion: contract.version,
            }
          : {}),
      });
      setOpen(false);
      toast.success(
        contract
          ? "Venda vinculada à licitação."
          : "Condição de prazo registrada.",
      );
      onReturn?.();
    } catch (error) {
      toast.error(clientFinanceError(error));
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  async function closeConsumption() {
    if (!data?.credit || flight.current) return;
    flight.current = true;
    setBusy(true);
    try {
      await http.mutation(creditCloseRef, {
        ...scope,
        order,
        expectedCreditVersion: data.credit.version,
      });
      setOpen(false);
      toast.success("Consumo encerrado. Saldo mantido a receber.");
      onReturn?.();
    } catch (error) {
      toast.error(clientFinanceError(error));
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  async function review() {
    if (!data?.credit || !data.review || flight.current) return;
    flight.current = true;
    setBusy(true);
    try {
      await http.mutation(creditReviewRef, {
        ...scope,
        order,
        expectedVersion: data.version,
        expectedCreditVersion: data.credit.version,
        fingerprint: data.fingerprint,
      });
      toast.success("Condição revisada. Vencimentos e pagamentos preservados.");
    } catch (error) {
      toast.error(clientFinanceError(error));
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      {!hideTrigger && (
        <Button
          variant="ghost"
          className={
            buttonClassName ??
            "min-h-11 w-full justify-start gap-3 whitespace-normal text-left"
          }
          onClick={() => setOpen(true)}
        >
          <CalendarClock aria-hidden="true" className="size-5 shrink-0" />
          {data?.credit?.contractId
            ? "Venda por licitação"
            : data?.credit
              ? `A prazo · ${termName(data.credit.plan)}`
              : "Venda a prazo / convênio"}
        </Button>
      )}
      <OperationalDialog
        open={open}
        title="Venda a prazo"
        subtitle={data?.name}
        navigation={{ backLabel: "Voltar para o pedido", subtitle: data?.name }}
        onClose={() => {
          if (!busy) {
            setOpen(false);
            onExit?.();
          }
        }}
        busy={busy}
      >
        {!data ? (
          <div className="space-y-3">
            <p role="status">
              {data === null
                ? "Selecione ou cadastre o cliente para vender a prazo."
                : "Carregando condições…"}
            </p>
            {data === null && onSelectCustomer && (
              <Button type="button" onClick={onSelectCustomer}>Vincular cliente</Button>
            )}
          </div>
        ) : (
          <div className={`space-y-4 ${catalogReadingTextClassName}`}>
            {data.credit && (
              <section
                className="space-y-2 rounded-xl border border-border p-3"
                aria-label="Condição registrada"
              >
                <strong>
                  {data.credit.contractId
                    ? "Licitação · faturamento pelas entregas"
                    : termName(data.credit.plan)}
                </strong>
                {data.credit.needsReview && (
                  <p
                    role="alert"
                    className="font-bold text-amber-800 dark:text-amber-200"
                  >
                    Os itens mudaram. O gerente deve revisar a condição de
                    prazo.
                  </p>
                )}
                {data.review && (
                  <section
                    className="space-y-2 border-t border-border pt-3"
                    aria-label="Revisão do prazo"
                  >
                    <p>
                      Após a alteração:{" "}
                      <strong>{money(data.review.totalCents)}</strong> ·
                      recebido {money(data.receivedCents)}.
                    </p>
                    <p>
                      Saldo revisado:{" "}
                      <strong>{money(data.review.balanceCents)}</strong>
                    </p>
                    {data.review.installments.map((p) => (
                      <p key={p.number}>
                        {p.number}ª parcela ·{" "}
                        {p.dueAt
                          ? new Date(p.dueAt).toLocaleDateString("pt-BR", {
                              timeZone: "America/Manaus",
                            })
                          : `${p.days} dias após entrega/encerramento`}{" "}
                        · <strong>{money(p.remainingCents)}</strong>
                      </p>
                    ))}
                    <p className="text-sm">
                      Mantém a taxa, o cálculo, as datas e os valores já
                      abatidos em cada parcela.
                    </p>
                    <Button
                      disabled={busy}
                      className="min-h-11 w-full whitespace-normal"
                      onClick={() => void review()}
                    >
                      Confirmar revisão do prazo
                    </Button>
                  </section>
                )}
                {data.credit.needsReview && !data.review && (
                  <p>
                    Confira os recebimentos e o faturamento antes de rever a
                    condição com o gerente.
                  </p>
                )}
                {!data.credit.contractId &&
                  data.credit.installments.map((p) => (
                    <div
                      key={p.number}
                      className="flex items-baseline justify-between gap-3"
                    >
                      <span>
                        {p.number}ª parcela ·{" "}
                        {p.dueAt
                          ? new Date(p.dueAt).toLocaleDateString("pt-BR", {
                              timeZone: "America/Manaus",
                            })
                          : `${p.days} dias após entrega/encerramento`}
                      </span>
                      <strong className="whitespace-nowrap">
                        {money(p.remainingCents)}
                      </strong>
                    </div>
                  ))}
                <p>
                  Total do pedido <strong>{money(data.totalCents)}</strong>
                </p>
                {data.credit.interestCents > 0 && (
                  <p>
                    Juros do prazo{" "}
                    <strong>{money(data.credit.interestCents)}</strong>
                  </p>
                )}
              </section>
            )}
            {data.canGrant && (
              <>
                <fieldset className="space-y-2">
                  <legend className="mb-2 font-bold">
                    Condição de recebimento
                  </legend>
                  {data.plans.map((p) => (
                    <ClientChoice
                      key={p.key}
                      active={!contractId && selection === p.key}
                      onChange={() => {
                        setSelection(p.key);
                        setContractId("");
                      }}
                    >
                      {termName(p)} ·{" "}
                      {p.monthlyRateBps
                        ? `${p.monthlyRateBps / 100}% ao mês`
                        : "Sem juros"}
                    </ClientChoice>
                  ))}
                  <ClientChoice
                    active={Boolean(contractId)}
                    onChange={() =>
                      setContractId(data.contracts[0]?._id ?? "new")
                    }
                  >
                    Licitação · contrato público
                  </ClientChoice>
                </fieldset>
                {contractId ? (
                  <label className="block">
                    Contrato
                    <PaymentMethodSelect
                      value={contractId}
                      onChange={(e) => setContractId(e.target.value)}
                    >
                      <option value="new">Selecionar contrato</option>
                      {data.contracts.map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.reference} · {c.organization}
                        </option>
                      ))}
                    </PaymentMethodSelect>
                  </label>
                ) : (
                  <section
                    className="space-y-2"
                    aria-label="Prévia das parcelas"
                  >
                    <p>
                      Valor a financiar <strong>{money(remaining)}</strong>
                    </p>
                    {preview.map((p) => (
                      <div
                        key={p.number}
                        className="flex justify-between gap-3"
                      >
                        <span>
                          {p.number}ª parcela ·{" "}
                          {p.dueAt
                            ? new Date(p.dueAt).toLocaleDateString("pt-BR", {
                                timeZone: "America/Manaus",
                              })
                            : `${p.days} dias`}
                        </span>
                        <strong className="whitespace-nowrap">
                          {money(p.totalCents)}
                        </strong>
                      </div>
                    ))}
                    {Boolean(plan?.monthlyRateBps) && (
                      <p className="text-sm">
                        Juros{" "}
                        {plan?.calculation === "compound"
                          ? "compostos"
                          : "simples"}
                        , proporcionais ao prazo, com mês de 30 dias. Total de
                        juros:{" "}
                        <strong>
                          {money(
                            preview.reduce((n, p) => n + p.interestCents, 0),
                          )}
                        </strong>
                        .
                      </p>
                    )}
                    <p className="text-sm">
                      O vencimento começa na entrega ou no encerramento do
                      consumo.
                    </p>
                  </section>
                )}
                {contract && (
                  <p>
                    Entregas graduais, limite de {money(contract.limitCents)} e
                    recebimento em {contract.dueDays} dias após o faturamento. O
                    faturamento mensal será registrado com as entregas
                    concluídas.
                  </p>
                )}
                <Button
                  className="min-h-11 w-full whitespace-normal font-bold"
                  disabled={busy || (contractId ? !contract : !preview.length)}
                  onClick={() => void grant()}
                >
                  Aplicar condição ao pedido
                </Button>
              </>
            )}
            {data.canCloseConsumption && (
              <Button
                className="min-h-11 w-full whitespace-normal"
                disabled={busy}
                onClick={() => void closeConsumption()}
              >
                Encerrar consumo e manter a receber
              </Button>
            )}
            {data.canConfigure && (
              <Button
                variant="outline"
                className="min-h-11 w-full gap-2 whitespace-normal"
                onClick={() => setSettings(true)}
                disabled={busy}
              >
                <Settings2 aria-hidden="true" className="size-5" />
                Configurar prazos e juros deste cliente
              </Button>
            )}
            <Button
              variant="outline"
              className="min-h-11 w-full whitespace-normal"
              onClick={() => setContracts(true)}
              disabled={busy}
            >
              Contratos e faturamento de licitação
            </Button>
          </div>
        )}
      </OperationalDialog>
      {settings && data && (
        <CreditSettings
          scope={scope}
          clientId={data.clientId}
          onClose={() => setSettings(false)}
        />
      )}
      {contracts && data && (
        <PublicContractCredit
          scope={scope}
          clientId={data.clientId}
          onClose={() => setContracts(false)}
        />
      )}
    </>
  );
}
function CreditSettings({
  scope,
  clientId,
  onClose,
}: {
  scope: ClientFinanceScope;
  clientId: Id<"clientRegistrations">;
  onClose: () => void;
}) {
  const data = useQuery(creditSettingsRef, { ...scope, clientId });
  const [busy, setBusy] = useState(false);
  return (
    <OperationalDialog
      open
      title="Prazos e juros"
      navigation={{
        backLabel: "Voltar para venda a prazo",
        subtitle: data?.client.name,
      }}
      onClose={onClose}
      busy={busy}
    >
      {data ? (
        <SettingsForm
          scope={scope}
          clientId={clientId}
          data={data}
          onClose={onClose}
          onBusy={setBusy}
        />
      ) : (
        <p role="status">Carregando condições…</p>
      )}
    </OperationalDialog>
  );
}
function SettingsForm({
  scope,
  clientId,
  data,
  onClose,
  onBusy,
}: {
  scope: ClientFinanceScope;
  clientId: Id<"clientRegistrations">;
  data: FunctionReturnType<typeof creditSettingsRef>;
  onClose: () => void;
  onBusy: (busy: boolean) => void;
}) {
  const [draft, setDraft] = useState(() => ({
    version: data.version,
    plans: data.plans,
  }));
  const [enabled, setEnabled] = useState(() =>
    data.plans.map((p) => Boolean(p.monthlyRateBps)),
  );
  const [busy, setBusy] = useState(false),
    flight = useRef(false),
    http = useClientRequests();
  const changed = data.version !== draft.version;
  const patch = (index: number, change: Partial<CreditPlan>) =>
    setDraft((d) => ({
      ...d,
      plans: d.plans.map((p, i) => (i === index ? { ...p, ...change } : p)),
    }));
  async function save() {
    if (!data.canConfigure || changed || flight.current) return;
    if (
      draft.plans.some(
        (p, i) =>
          enabled[i] &&
          (!p.monthlyRateBps ||
            !p.calculation ||
            p.calculation === "none" ||
            !p.interestAccountId),
      )
    ) {
      toast.error(
        "Informe a taxa mensal, o cálculo e a conta de receita para os juros.",
      );
      return;
    }
    flight.current = true;
    setBusy(true);
    onBusy(true);
    try {
      await http.mutation(creditSaveSettingsRef, {
        ...scope,
        clientId,
        expectedVersion: draft.version,
        plans: draft.plans.map((p, i) =>
          enabled[i]
            ? p
            : {
                key: p.key,
                offsets: p.offsets,
                interestCents: 0,
                calculation: "none" as const,
                monthlyRateBps: 0,
              },
        ),
      });
      toast.success(
        "Condições do cliente atualizadas para as próximas vendas.",
      );
      onClose();
    } catch (error) {
      toast.error(clientFinanceError(error));
    } finally {
      flight.current = false;
      setBusy(false);
      onBusy(false);
    }
  }
  return (
    <div className={`space-y-4 ${catalogReadingTextClassName}`}>
      {draft.plans.map((p, i) => (
        <fieldset key={p.key} className="space-y-3 border-b border-border pb-4">
          <legend className="font-bold">
            {p.key === "2x" ? "2 parcelas" : `Padrão de ${p.key} dias`}
          </legend>
          <div className="grid grid-cols-2 gap-3">
            {p.offsets.map((days, n) => (
              <label key={n}>
                {n + 1}ª parcela · dias
                <Input
                  type="number"
                  min={1}
                  step={1}
                  value={days}
                  disabled={busy || !data.canConfigure}
                  onChange={(e) =>
                    patch(i, {
                      offsets: p.offsets.map((d, index) =>
                        index === n ? Number(e.target.value) : d,
                      ),
                    })
                  }
                  className={catalogContactFieldClassName}
                />
              </label>
            ))}
          </div>
          <ClientChoice
            active={enabled[i]}
            onChange={() =>
              setEnabled((v) =>
                v.map((value, index) => (index === i ? !value : value)),
              )
            }
          >
            Cobrar juros mensais
          </ClientChoice>
          {enabled[i] && (
            <>
              <label className="block">
                Taxa mensal (%)
                <CatalogMoneyInput
                  placeholder=""
                  value={
                    p.monthlyRateBps
                      ? (p.monthlyRateBps / 100).toFixed(2).replace(".", ",")
                      : ""
                  }
                  disabled={busy || !data.canConfigure}
                  onValueChange={(value) =>
                    patch(i, { monthlyRateBps: parseCheckoutMoney(value) ?? 0 })
                  }
                />
              </label>
              <label className="block">
                Cálculo
                <PaymentMethodSelect
                  value={p.calculation === "none" ? "" : (p.calculation ?? "")}
                  onChange={(e) =>
                    patch(i, {
                      calculation: e.target.value
                        ? (e.target.value as "simple" | "compound")
                        : undefined,
                    })
                  }
                >
                  <option value="">Selecionar cálculo</option>
                  <option value="simple">
                    Simples · proporcional aos dias
                  </option>
                  <option value="compound">
                    Compostos · proporcional ao prazo
                  </option>
                </PaymentMethodSelect>
              </label>
              <p className="text-sm">Base do cálculo: mês de 30 dias.</p>
              <label className="block">
                Conta de receita dos juros
                <PaymentMethodSelect
                  value={p.interestAccountId ?? ""}
                  onChange={(e) =>
                    patch(i, {
                      interestAccountId: e.target.value
                        ? (e.target.value as Id<"financialAccounts">)
                        : undefined,
                    })
                  }
                >
                  <option value="">Selecionar conta</option>
                  {data.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.code} · {a.name}
                    </option>
                  ))}
                </PaymentMethodSelect>
              </label>
            </>
          )}
        </fieldset>
      ))}
      {changed && (
        <p role="alert">
          As condições foram alteradas. Reabra esta tela para revisar.
        </p>
      )}
      <Button
        className="min-h-11 w-full"
        disabled={busy || changed || !data.canConfigure}
        onClick={() => void save()}
      >
        Salvar condições
      </Button>
    </div>
  );
}
