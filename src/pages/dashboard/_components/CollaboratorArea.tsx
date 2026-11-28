import { useState } from "react";
import { usePaginatedQuery, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { InlineOrderSection } from "../../catalog/_components/InlineOrderSection";
import { formatCheckoutMoney as money } from "../../catalog/_components/checkoutPayment";
import { formatRoleLabel } from "../_lib/roleLabel";
import { operationalUnitLabel } from "../_lib/unitLabel";
import { OperationalDialog } from "./OperationalDialog";
import { CommissionFacts, CommissionHistory } from "./CommissionManagement";
import { useClientRequests } from "../../clientes/clientRequests";

type Scope = { credential: string; unit: string };
const tabs = { gains: "Ganhos", notices: "Informes", profile: "Meus dados" };
const fields = {
  name: "Nome",
  phone: "Telefone",
  document: "Documento cadastral",
};
const requestStates = {
  pending: "Em análise",
  withdrawn: "Retirada",
  reviewed: "Revisada",
  rejected: "Recusada",
};
type Field = keyof typeof fields;

export function CollaboratorArea({
  scope: initialScope,
  units,
  onClose,
}: {
  scope: Scope;
  units: string[];
  onClose: () => void;
}) {
  const [tab, setTab] = useState<keyof typeof tabs>("gains");
  const [unit, setUnit] = useState(initialScope.unit);
  const scope = { ...initialScope, unit };
  const data = useQuery(api.operators.collaboratorArea.mine, scope);
  const entries = usePaginatedQuery(
    api.operations.commissions.list,
    tab === "gains" ? { ...scope, view: "mine" } : "skip",
    { initialNumItems: 20 },
  );
  const [field, setField] = useState<Field>("name");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const http = useClientRequests();
  const availableUnits = Array.from(
    new Set([initialScope.unit, ...units.filter((value) => value !== "*")]),
  );
  const due = entries.results
    .filter((entry) => entry.status === "due")
    .reduce((sum, entry) => sum + entry.amountCents, 0);
  const pending = entries.results
    .filter((entry) => entry.status === "pending" || entry.status === "review")
    .reduce((sum, entry) => sum + entry.amountCents, 0);
  const paid = entries.results
    .filter((entry) => entry.status === "paid")
    .reduce((sum, entry) => sum + entry.amountCents, 0);
  return (
    <OperationalDialog open title="Minha área" onClose={onClose}>
      <div className="space-y-3">
        {availableUnits.length > 1 && (
          <Select
            value={unit}
            onValueChange={(value) => {
              setUnit(value);
              setFeedback("");
            }}
          >
            <SelectTrigger aria-label="Unidade">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {availableUnits.map((value) => (
                <SelectItem key={value} value={value}>
                  {operationalUnitLabel(value)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <nav className="grid grid-cols-3 gap-1" aria-label="Minha área">
          {(Object.keys(tabs) as (keyof typeof tabs)[]).map((key) => (
            <Button
              key={key}
              type="button"
              aria-pressed={tab === key}
              variant={tab === key ? "default" : "outline"}
              className="min-h-11 min-w-0 whitespace-normal px-1"
              onClick={() => {
                setTab(key);
                setFeedback("");
              }}
            >
              {tabs[key]}
            </Button>
          ))}
        </nav>
        {tab === "gains" && (
          <>
            {entries.results.length > 0 && (
              <dl className="space-y-1 rounded-lg bg-muted p-3 text-sm">
                <div className="flex justify-between gap-2">
                  <dt>A receber no extrato exibido</dt>
                  <dd className="font-bold">{money(due)}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Em análise ou revisão</dt>
                  <dd>{money(pending)}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Pago no extrato exibido</dt>
                  <dd>{money(paid)}</dd>
                </div>
              </dl>
            )}
            {entries.results.length === 0 && (
              <p role="status">
                {entries.status === "LoadingFirstPage"
                  ? "Carregando ganhos…"
                  : "Nenhuma comissão lançada."}
              </p>
            )}
            {entries.results.map((entry) => (
              <InlineOrderSection
                key={entry._id}
                title={
                  entry.protocol ? `Pedido #${entry.protocol}` : "Comissão"
                }
                summary={entry.kind === "delivery" ? "Entrega" : "Localização"}
              >
                <CommissionFacts entry={entry} />
                <InlineOrderSection title="Histórico da comissão">
                  <CommissionHistory scope={scope} entry={entry} />
                </InlineOrderSection>
              </InlineOrderSection>
            ))}
            {entries.status === "CanLoadMore" && (
              <Button
                type="button"
                variant="outline"
                onClick={() => entries.loadMore(20)}
              >
                Carregar mais
              </Button>
            )}
          </>
        )}
        {tab !== "gains" && data === undefined && (
          <p role="status">Carregando minha área…</p>
        )}
        {tab === "notices" && data && (
          <>
            {data.rules && (
              <InlineOrderSection title="Regras de comissão" defaultOpen>
                <p>Entrega concluída · {money(data.rules.deliveryCents)}</p>
                <p>Correção validada · {money(data.rules.correctionCents)}</p>
              </InlineOrderSection>
            )}
            {data.notices.map((notice) => (
              <InlineOrderSection key={notice._id} title={notice.title}>
                <p className="whitespace-pre-wrap break-words">{notice.body}</p>
              </InlineOrderSection>
            ))}
            {data.notices.length === 0 && <p>Nenhum comunicado publicado.</p>}
            <InlineOrderSection title="Comprovantes de comissão">
              <p>
                Em Ganhos, abra um pedido com comissão paga para consultar o
                registro do pagamento.
              </p>
            </InlineOrderSection>
          </>
        )}
        {tab === "profile" && data && (
          <>
            <dl className="space-y-1 rounded-lg bg-muted p-3">
              <div className="flex justify-between gap-2">
                <dt>Nome</dt>
                <dd className="text-right font-semibold">{data.name}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Função</dt>
                <dd>{formatRoleLabel(data.role)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Unidade</dt>
                <dd>{operationalUnitLabel(unit)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Telefone</dt>
                <dd>{data.phone || "Pendente de cadastro"}</dd>
              </div>
            </dl>
            <InlineOrderSection title="Solicitar atualização">
              <form
                className="space-y-2"
                onSubmit={async (event) => {
                  event.preventDefault();
                  if (busy || !note.trim()) return;
                  setBusy(true);
                  try {
                    await http.mutation(
                      api.operators.collaboratorArea.requestProfile,
                      { ...scope, field, note },
                    );
                    setNote("");
                    setFeedback("Solicitação enviada para revisão.");
                  } catch {
                    setFeedback(
                      "Confira se já existe uma solicitação em análise para este dado.",
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <Select
                  value={field}
                  onValueChange={(value) => setField(value as Field)}
                >
                  <SelectTrigger aria-label="Dado a atualizar">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(fields) as Field[]).map((key) => (
                      <SelectItem key={key} value={key}>
                        {fields[key]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <label className="block">
                  O que precisa ser atualizado?
                  <Textarea
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    maxLength={300}
                    required
                  />
                </label>
                <Button type="submit" disabled={busy || !note.trim()}>
                  Enviar solicitação
                </Button>
              </form>
            </InlineOrderSection>
            {data.requests.map((row) => (
              <InlineOrderSection
                key={row._id}
                title={fields[row.field]}
                summary={requestStates[row.state]}
              >
                <p className="break-words">{row.note}</p>
                {row.state === "pending" && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await http.mutation(
                          api.operators.collaboratorArea.decideProfile,
                          {
                            ...scope,
                            requestId: row._id,
                            expectedVersion: row.version,
                            action: "withdrawn",
                          },
                        );
                        setFeedback("Solicitação retirada.");
                      } catch {
                        setFeedback(
                          "A solicitação mudou. Confira a situação atual.",
                        );
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Retirar solicitação
                  </Button>
                )}
              </InlineOrderSection>
            ))}
            {feedback && <p role="status">{feedback}</p>}
          </>
        )}
      </div>
    </OperationalDialog>
  );
}
