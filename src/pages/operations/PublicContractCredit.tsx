import { useRef, useState } from "react";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import { ClientChoice } from "../clientes/CustomerAddressFields";
import { useClientRequests, clientRequestId } from "../clientes/clientRequests";
import { CatalogMoneyInput } from "../catalog/_components/CatalogMoneyInput";
import { catalogContactFieldClassName as field } from "../catalog/_components/CatalogContactFields";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import {
  formatCheckoutMoney as money,
  parseCheckoutMoney,
} from "../catalog/_components/checkoutPayment";
import { toast } from "@/components/providers/operationToast";
import {
  publicCreditDetailRef,
  publicCreditSaveRef,
  publicCreditInvoiceRef,
  clientFinanceError,
  type ClientFinanceScope,
} from "./clientFinanceReferences";
type Contract = FunctionReturnType<
  typeof publicCreditDetailRef
>["contracts"][number];
const today = () =>
  new Date(Date.now() - 4 * 3600000).toISOString().slice(0, 10);
export function PublicContractCredit({
  scope,
  clientId,
  onClose,
}: {
  scope: ClientFinanceScope;
  clientId: Id<"clientRegistrations">;
  onClose: () => void;
}) {
  const data = useQuery(publicCreditDetailRef, { ...scope, clientId });
  const [editing, setEditing] = useState<Contract | "new" | null>(null),
    [billing, setBilling] = useState<Contract | null>(null);
  return (
    <>
      <OperationalDialog
        open
        title="Licitação"
        subtitle={data?.name}
        navigation={{
          backLabel: "Voltar para o atendimento",
          subtitle: data?.name,
        }}
        onClose={onClose}
      >
        {!data ? (
          <p role="status">Carregando contratos…</p>
        ) : (
          <div className={`space-y-4 ${catalogReadingTextClassName}`}>
            {data.canConfigure && (
              <Button
                variant="outline"
                className="min-h-11 w-full"
                onClick={() => setEditing("new")}
              >
                Cadastrar contrato
              </Button>
            )}
            {!data.contracts.length && (
              <p>Nenhum contrato cadastrado para este cliente.</p>
            )}
            {data.contracts.map((c) => (
              <section
                key={c._id}
                className="space-y-3 rounded-xl border border-border p-3"
              >
                <strong className="block">{c.organization}</strong>
                <p>
                  {c.reference} · {c.active ? "Ativo" : "Inativo"}
                </p>
                <div className="space-y-1">
                  <Row label="Limite do contrato" cents={c.limitCents} />
                  <Row label="Entregue" cents={c.deliveredCents} />
                  <Row label="Faturado" cents={c.invoicedCents} />
                  <Row label="Recebido" cents={c.receivedCents} />
                  <Row
                    label={c.balanceCents < 0 ? "Adiantamento" : "A receber"}
                    cents={Math.abs(c.balanceCents)}
                  />
                </div>
                <InlineOrderSection title="Entregas e faturamentos">
                  {c.deliveries.map((d) => (
                    <div
                      key={d.key}
                      className="space-y-1 border-b border-border py-3"
                    >
                      <strong>
                        {d.number} · {money(d.totalCents)}
                      </strong>
                      <p>
                        {d.cancelled
                          ? "Cancelado"
                          : !d.deliveredAt
                            ? "Entrega em andamento"
                            : d.invoiceId
                              ? "Entrega faturada"
                              : "Entregue · a faturar"}
                      </p>
                      {d.items.map((item, i) => (
                        <p key={i}>
                          {item.quantity} × {item.name}
                        </p>
                      ))}
                    </div>
                  ))}
                  {c.invoices.map((i) => (
                    <p key={i._id} className="border-b border-border py-3">
                      {i.reference} · {i.month}
                      <br />
                      {money(i.totalCents)} · vencimento{" "}
                      {i.dueOn.split("-").reverse().join("/")}
                    </p>
                  ))}
                </InlineOrderSection>
                {data.canInvoice && (
                  <Button
                    className="min-h-11 w-full whitespace-normal"
                    onClick={() => setBilling(c)}
                    disabled={
                      !c.deliveries.some(
                        (d) => d.deliveredAt && !d.invoiceId && !d.cancelled,
                      )
                    }
                  >
                    Registrar faturamento mensal
                  </Button>
                )}
                {data.canConfigure && (
                  <Button
                    variant="outline"
                    className="min-h-11 w-full"
                    onClick={() => setEditing(c)}
                  >
                    Editar contrato
                  </Button>
                )}
              </section>
            ))}
          </div>
        )}
      </OperationalDialog>
      {editing && (
        <ContractForm
          scope={scope}
          clientId={clientId}
          contract={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {billing && (
        <InvoiceForm
          scope={scope}
          contract={billing}
          onClose={() => setBilling(null)}
        />
      )}
    </>
  );
}
function Row({ label, cents }: { label: string; cents: number }) {
  return (
    <p className="flex justify-between gap-3">
      <span>{label}</span>
      <strong className="whitespace-nowrap">{money(cents)}</strong>
    </p>
  );
}
function ContractForm({
  scope,
  clientId,
  contract,
  onClose,
}: {
  scope: ClientFinanceScope;
  clientId: Id<"clientRegistrations">;
  contract: Contract | null;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(() => ({
    reference: contract?.reference ?? "",
    organization: contract?.organization ?? "",
    document: contract?.document ?? "",
    startsOn: contract?.startsOn ?? "",
    endsOn: contract?.endsOn ?? "",
    amount: contract
      ? (contract.limitCents / 100).toFixed(2).replace(".", ",")
      : "",
    days: contract ? String(contract.dueDays) : "",
    active: contract?.active ?? true,
  }));
  const [busy, setBusy] = useState(false),
    flight = useRef(false),
    http = useClientRequests();
  const patch = (key: keyof typeof draft, value: string) =>
    setDraft((d) => ({ ...d, [key]: value }));
  async function save() {
    if (flight.current) return;
    const cents = parseCheckoutMoney(draft.amount);
    if (
      cents === null ||
      cents <= 0 ||
      !draft.reference.trim() ||
      !draft.organization.trim() ||
      draft.document.replace(/\D/g, "").length !== 14 ||
      !draft.startsOn ||
      !draft.endsOn ||
      !Number.isInteger(Number(draft.days)) ||
      Number(draft.days) < 1
    ) {
      toast.error(
        "Preencha o contrato, o órgão, CNPJ, vigência, limite e prazo de recebimento.",
      );
      return;
    }
    flight.current = true;
    setBusy(true);
    try {
      await http.mutation(publicCreditSaveRef, {
        ...scope,
        clientId,
        ...(contract ? { id: contract._id } : {}),
        expectedVersion: contract?.version ?? 0,
        reference: draft.reference,
        organization: draft.organization,
        document: draft.document,
        startsOn: draft.startsOn,
        endsOn: draft.endsOn,
        limitCents: cents,
        dueDays: Number(draft.days),
        active: draft.active,
      });
      toast.success("Contrato registrado.");
      onClose();
    } catch (error) {
      toast.error(clientFinanceError(error));
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  return (
    <OperationalDialog
      open
      title={contract ? "Editar contrato" : "Cadastrar contrato"}
      navigation={{
        backLabel: "Voltar para licitação",
        subtitle: contract?.reference,
      }}
      busy={busy}
      onClose={onClose}
      footer={
        <Button
          className="min-h-11 w-full"
          disabled={busy}
          onClick={() => void save()}
        >
          Salvar contrato
        </Button>
      }
    >
      <fieldset
        disabled={busy}
        className={`space-y-3 ${catalogReadingTextClassName}`}
      >
        {(
          [
            ["organization", "Órgão público"],
            ["document", "CNPJ do órgão"],
            ["reference", "Número do contrato / licitação"],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="block">
            {label}
            <Input
              className={field}
              value={draft[key]}
              onChange={(e) => patch(key, e.target.value)}
            />
          </label>
        ))}
        <div className="grid grid-cols-2 gap-3">
          <label>
            Início da vigência
            <Input
              className={field}
              type="date"
              value={draft.startsOn}
              onChange={(e) => patch("startsOn", e.target.value)}
            />
          </label>
          <label>
            Fim da vigência
            <Input
              className={field}
              type="date"
              value={draft.endsOn}
              onChange={(e) => patch("endsOn", e.target.value)}
            />
          </label>
        </div>
        <label className="block">
          Limite do contrato (R$)
          <CatalogMoneyInput
            placeholder=""
            value={draft.amount}
            onValueChange={(value) => patch("amount", value)}
          />
        </label>
        <label className="block">
          Prazo após faturamento · dias
          <Input
            type="number"
            min={1}
            step={1}
            className={field}
            value={draft.days}
            onChange={(e) => patch("days", e.target.value)}
          />
        </label>
        <ClientChoice
          active={draft.active}
          onChange={() => setDraft((d) => ({ ...d, active: !d.active }))}
        >
          Contrato ativo
        </ClientChoice>
      </fieldset>
    </OperationalDialog>
  );
}
function InvoiceForm({
  scope,
  contract,
  onClose,
}: {
  scope: ClientFinanceScope;
  contract: Contract;
  onClose: () => void;
}) {
  const [month, setMonth] = useState(today().slice(0, 7)),
    [reference, setReference] = useState("");
  const [issuedOn, setIssuedOn] = useState(today()),
    [dueOn, setDueOn] = useState(() =>
      new Date(Date.parse(today() + "T12:00:00Z") + contract.dueDays * 86400000)
        .toISOString()
        .slice(0, 10),
    );
  const [selected, setSelected] = useState<string[]>([]),
    [busy, setBusy] = useState(false);
  const flight = useRef(false),
    pending = useRef<{ signature: string; id: string } | null>(null),
    http = useClientRequests();
  const deliveries = contract.deliveries.filter(
    (d) =>
      d.deliveredAt &&
      !d.invoiceId &&
      !d.cancelled &&
      new Date(d.deliveredAt - 4 * 3600000).toISOString().slice(0, 7) === month,
  );
  async function save() {
    if (flight.current) return;
    const chosen = deliveries.filter((d) => selected.includes(d.key));
    if (!chosen.length || !reference.trim() || !issuedOn || !dueOn) {
      toast.error(
        "Selecione as entregas e informe a referência e as datas do faturamento.",
      );
      return;
    }
    const input = {
      ...scope,
      contractId: contract._id,
      expectedVersion: contract.version,
      month,
      reference,
      issuedOn,
      dueOn,
      deliveries: chosen.map((d) => ({
        orderKey: d.key,
        fingerprint: d.fingerprint,
      })),
    };
    const signature = JSON.stringify(input);
    if (pending.current?.signature !== signature)
      pending.current = { signature, id: clientRequestId() };
    flight.current = true;
    setBusy(true);
    try {
      await http.mutation(publicCreditInvoiceRef, {
        ...input,
        operationId: pending.current.id,
      });
      pending.current = null;
      toast.success("Faturamento registrado. Recebimento continua pendente.");
      onClose();
    } catch (error) {
      toast.error(clientFinanceError(error));
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  return (
    <OperationalDialog
      open
      title="Faturamento mensal"
      subtitle={contract.reference}
      navigation={{
        backLabel: "Voltar para licitação",
        subtitle: contract.reference,
      }}
      busy={busy}
      onClose={onClose}
      footer={
        <Button
          className="min-h-11 w-full whitespace-normal"
          disabled={busy || !selected.length}
          onClick={() => void save()}
        >
          Registrar faturamento ·{" "}
          {money(
            deliveries
              .filter((d) => selected.includes(d.key))
              .reduce((n, d) => n + d.totalCents, 0),
          )}
        </Button>
      }
    >
      <fieldset
        disabled={busy}
        className={`space-y-3 ${catalogReadingTextClassName}`}
      >
        <label className="block">
          Mês das entregas
          <Input
            type="month"
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              setSelected([]);
            }}
            className={field}
          />
        </label>
        {deliveries.map((d) => (
          <ClientChoice
            key={d.key}
            active={selected.includes(d.key)}
            onChange={() =>
              setSelected((s) =>
                s.includes(d.key)
                  ? s.filter((k) => k !== d.key)
                  : [...s, d.key],
              )
            }
          >
            {d.number} · {money(d.totalCents)}
          </ClientChoice>
        ))}
        {!deliveries.length && (
          <p>Nenhuma entrega concluída a faturar neste mês.</p>
        )}
        <label className="block">
          Referência do faturamento
          <Input
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            className={field}
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label>
            Data do faturamento
            <Input
              type="date"
              value={issuedOn}
              onChange={(e) => setIssuedOn(e.target.value)}
              className={field}
            />
          </label>
          <label>
            Vencimento
            <Input
              type="date"
              value={dueOn}
              onChange={(e) => setDueOn(e.target.value)}
              className={field}
            />
          </label>
        </div>
        <p className="text-sm">
          O faturamento reúne as entregas selecionadas. O recebimento será
          registrado nas contas do cliente.
        </p>
      </fieldset>
    </OperationalDialog>
  );
}
