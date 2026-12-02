import { useState } from "react";
import { usePaginatedQuery, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DeliveryLocationControl } from "../../operations/DeliveryLocationControl";
import { InlineOrderSection } from "../../catalog/_components/InlineOrderSection";
import {
  formatCheckoutMoney as money,
  parseCheckoutMoney,
} from "../../catalog/_components/checkoutPayment";
import { OperationalDialog } from "./OperationalDialog";
import { useClientRequests } from "../../clientes/clientRequests";
import { operationalUnitLabel } from "../_lib/unitLabel";
import { CommercialCommissions } from "./BusinessResults";
import { OperationalActionReadBoundary } from "./OperationalActionReadBoundary";

type Scope = { credential: string; unit: string };
type Rules = FunctionReturnType<typeof api.operations.commissions.settings>;
export type Commission = FunctionReturnType<
  typeof api.operations.commissions.list
>["page"][number];
const statuses = {
  pending: "Em análise",
  due: "A receber",
  review: "Em revisão",
  paid: "Pago",
  cancelled: "Cancelada",
};
const fields = {
  name: "Nome",
  phone: "Telefone",
  document: "Documento cadastral",
};
const decimal = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

export function CommissionManagement({
  scope: initialScope,
  units,
  onClose,
}: {
  scope: Scope;
  units: string[];
  onClose: () => void;
}) {
  const [unit, setUnit] = useState(initialScope.unit);
  const availableUnits = Array.from(
    new Set([initialScope.unit, ...units.flatMap(value => value === "*" ? ["matriz", "filial-1"] : [value])]),
  );
  const scope = { ...initialScope, unit };
  const settings = useQuery(api.operations.commissions.settings, scope);
  const corrections = useQuery(
    api.operations.deliveryCorrections.pending,
    scope,
  );
  const entries = usePaginatedQuery(
    api.operations.commissions.list,
    { ...scope, view: "manager" },
    { initialNumItems: 20 },
  );
  return (
    <OperationalDialog open title="Comissões" onClose={onClose}>
      <div className="space-y-3">
        {availableUnits.length > 1 && (
          <Select value={unit} onValueChange={setUnit}>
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
        <InlineOrderSection title="Comissões comerciais">
          <OperationalActionReadBoundary key={unit} fallback={<p role="alert">Não foi possível consultar as comissões comerciais.</p>}>
            <CommercialCommissions scope={scope} />
          </OperationalActionReadBoundary>
        </InlineOrderSection>
        {settings === undefined ? (
          <p role="status">Carregando regras…</p>
        ) : (
          <InlineOrderSection title="Regras por ação" defaultOpen>
            <RulesForm
              key={`${unit}:${settings?.version ?? 0}`}
              scope={scope}
              settings={settings}
            />
          </InlineOrderSection>
        )}
        <InlineOrderSection
          title="Correções para validar"
          summary={corrections?.length ? String(corrections.length) : undefined}
        >
          {corrections?.length ? (
            corrections.map((entry) => (
              <InlineOrderSection
                key={entry.id}
                title={
                  entry.protocol
                    ? `Pedido #${entry.protocol}`
                    : "Correção de localização"
                }
                summary={entry.submittedBy}
              >
                <DeliveryLocationControl
                  scope={{ ...scope, mode: "atendimento" }}
                  order={entry.order}
                  placement="review"
                />
              </InlineOrderSection>
            ))
          ) : (
            <p role="status">
              {corrections
                ? "Nenhuma correção em análise."
                : "Carregando correções…"}
            </p>
          )}
        </InlineOrderSection>
        <InlineOrderSection title="Comissões por pedido">
          {entries.results.length === 0 && (
            <p role="status">
              {entries.status === "LoadingFirstPage"
                ? "Carregando lançamentos…"
                : "Nenhuma comissão lançada."}
            </p>
          )}
          {entries.results.map((entry) => (
            <InlineOrderSection
              key={entry._id}
              title={entry.protocol ? `Pedido #${entry.protocol}` : "Comissão"}
              summary={`${entry.collaboratorName} · ${statuses[entry.status]}`}
            >
              <EntryReview
                key={entry.version + entry.sale.revision}
                scope={scope}
                entry={entry}
              />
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
        </InlineOrderSection>
        <InlineOrderSection title="Informes e cadastros">
          <ManageCollaborators scope={scope} />
        </InlineOrderSection>
      </div>
    </OperationalDialog>
  );
}

function RulesForm({ scope, settings }: { scope: Scope; settings: Rules }) {
  const http = useClientRequests();
  const [delivery, setDelivery] = useState(
    decimal(settings?.deliveryCents ?? 0),
  );
  const [correction, setCorrection] = useState(
    decimal(settings?.correctionCents ?? 0),
  );
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  return (
    <form
      className="space-y-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const deliveryCents = parseCheckoutMoney(delivery),
          correctionCents = parseCheckoutMoney(correction);
        if (deliveryCents === null || correctionCents === null) {
          setFeedback("Confira os valores informados.");
          return;
        }
        if (busy) return;
        setBusy(true);
        try {
          await http.mutation(api.operations.commissions.saveRules, {
            ...scope,
            expectedVersion: settings?.version ?? 0,
            deliveryCents,
            correctionCents,
          });
          setFeedback("Regras salvas.");
        } catch {
          setFeedback(
            "Não foi possível salvar. Confira as regras atuais e tente novamente.",
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      <label className="block space-y-1">
        Entrega concluída (R$)
        <Input
          inputMode="decimal"
          value={delivery}
          onChange={(event) => setDelivery(event.target.value)}
        />
      </label>
      <label className="block space-y-1">
        Correção de localização validada (R$)
        <Input
          inputMode="decimal"
          value={correction}
          onChange={(event) => setCorrection(event.target.value)}
        />
      </label>
      <p className="text-sm text-muted-foreground">
        As regras valem para novos registros. Valor zero pausa a comissão da
        ação.
      </p>
      <Button type="submit" className="min-h-11 w-full" disabled={busy}>
        Salvar regras
      </Button>
      {feedback && <p role="status">{feedback}</p>}
    </form>
  );
}

function EntryReview({ scope, entry }: { scope: Scope; entry: Commission }) {
  const http = useClientRequests();
  const [amount, setAmount] = useState(decimal(entry.amountCents));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const open = entry.status === "due" || entry.status === "review";
  async function update(action: "keep" | "adjust" | "cancel" | "pay") {
    if (busy || !note.trim()) return;
    const amountCents = parseCheckoutMoney(amount);
    if (action === "adjust" && (!amountCents || amountCents <= 0)) {
      setFeedback("Informe o novo valor ou cancele a comissão.");
      return;
    }
    setBusy(true);
    try {
      await http.mutation(api.operations.commissions.change, {
        ...scope,
        entryId: entry._id,
        expectedVersion: entry.version,
        expectedSale: entry.sale.revision,
        action,
        note,
        ...(action === "adjust" && amountCents ? { amountCents } : {}),
      });
    } catch {
      setFeedback(
        "O lançamento pode ter mudado. Confira a situação e tente novamente.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-2">
      <CommissionFacts entry={entry} manager />
      {entry.status === "review" && (
        <p className="text-sm font-semibold">
          A venda foi alterada. Revise o valor antes de registrar o pagamento.
        </p>
      )}
      {open && (
        <>
          <label className="block space-y-1">
            Novo valor da comissão (R$)
            <Input
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </label>
          <label className="block space-y-1">
            Motivo do ajuste ou referência do pagamento
            <Textarea
              value={note}
              maxLength={500}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {entry.status === "review" && (
              <Button
                type="button"
                variant="outline"
                disabled={busy || !note.trim()}
                onClick={() => void update("keep")}
              >
                Manter valor
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              disabled={busy || !note.trim()}
              onClick={() => void update("adjust")}
            >
              Ajustar valor
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy || !note.trim()}
              onClick={() => void update("cancel")}
            >
              Cancelar comissão
            </Button>
          </div>
          <Button
            type="button"
            className="min-h-11 w-full"
            disabled={busy || entry.status !== "due" || !note.trim()}
            onClick={() => void update("pay")}
          >
            Registrar pagamento da comissão
          </Button>
        </>
      )}
      {feedback && <p role="status">{feedback}</p>}
      <InlineOrderSection title="Histórico de ajustes">
        <CommissionHistory scope={scope} entry={entry} />
      </InlineOrderSection>
      {entry.entrepreneurImpact && (
        <InlineOrderSection title="Impacto após pagamento">
          <SaleImpacts scope={scope} entryId={entry._id} />
        </InlineOrderSection>
      )}
    </div>
  );
}

export function CommissionFacts({
  entry,
  manager = false,
}: {
  entry: Commission;
  manager?: boolean;
}) {
  return (
    <div className="space-y-1">
      <p className="font-semibold">
        {entry.kind === "delivery"
          ? "Entrega concluída"
          : "Correção de localização"}
      </p>
      <p>
        {statuses[entry.status]} · {money(entry.amountCents)}
      </p>
      {entry.paid && (
        <p>
          Pagamento registrado em{" "}
          {new Date(entry.paid.at).toLocaleDateString("pt-BR")}
          {entry.paymentReference ? ` · ${entry.paymentReference}` : ""}
        </p>
      )}
      {manager && entry.entrepreneurImpact && (
        <p className="rounded-lg bg-amber-50 p-2 font-semibold text-amber-900 dark:bg-amber-950/50 dark:text-amber-100">
          Alteração da venda após o pagamento · Impacto por conta do
          empreendedor
        </p>
      )}
    </div>
  );
}

export function CommissionHistory({
  scope,
  entry,
}: {
  scope: Scope;
  entry: Commission;
}) {
  const history = useQuery(api.operations.commissions.history, {
    ...scope,
    entryId: entry._id,
  });
  const actions: Record<string, string> = {
    adjust: "Valor ajustado",
    keep: "Valor mantido",
    cancel: "Comissão cancelada",
    pay: "Pagamento registrado",
    validated: "Correção validada",
    cancelled: "Comissão cancelada",
  };
  return (
    <ul className="divide-y divide-border text-sm">
      {history?.map((event) => (
        <li key={event._id} className="break-words py-2">
          <p className="font-semibold">
            {actions[event.action] ?? event.action}
          </p>
          <p>
            {event.fact.actor.name} ·{" "}
            {new Date(event.fact.at).toLocaleString("pt-BR")}
          </p>
          <p>
            {money(event.previousCents)} → {money(event.amountCents)}
          </p>
          {event.note && <p>{event.note}</p>}
        </li>
      ))}
      <li className="py-2">
        Lançamento original · {money(entry.originalCents)} · Regra{" "}
        {entry.ruleVersion}
      </li>
    </ul>
  );
}

function SaleImpacts({
  scope,
  entryId,
}: {
  scope: Scope;
  entryId: Commission["_id"];
}) {
  const changes = useQuery(api.operations.commissions.saleImpacts, {
    ...scope,
    entryId,
  });
  if (changes === undefined) return <p role="status">Carregando alterações…</p>;
  if (!changes.length)
    return <p>O estado atual da venda mudou depois do registro da comissão.</p>;
  return (
    <ul className="divide-y divide-border text-sm">
      {changes.map((change) => (
        <li key={change.id} className="break-words py-2">
          <p>
            {change.name} · {new Date(change.at).toLocaleString("pt-BR")}
          </p>
          {change.note && <p>{change.note}</p>}
        </li>
      ))}
    </ul>
  );
}

type Notice = FunctionReturnType<
  typeof api.operators.collaboratorArea.manage
>["notices"][number];

function ManageCollaborators({ scope }: { scope: Scope }) {
  const data = useQuery(api.operators.collaboratorArea.manage, scope);
  const http = useClientRequests();
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-3">
      <InlineOrderSection title="Publicar informe">
        <NoticeForm scope={scope} />
      </InlineOrderSection>
      {data?.notices.map((notice) => (
        <InlineOrderSection
          key={notice._id}
          title={notice.title}
          summary={notice.active ? "Publicado" : "Arquivado"}
        >
          <NoticeForm key={notice.version} scope={scope} notice={notice} />
        </InlineOrderSection>
      ))}
      <InlineOrderSection title="Solicitações de cadastro">
        <p className="text-sm text-muted-foreground">
          Confira a solicitação em Usuários e acessos antes de concluir a
          revisão.
        </p>
        {data?.requests.map((request) => (
          <div
            className="space-y-2 border-t border-border py-2"
            key={request._id}
          >
            <p className="font-semibold">
              {request.fact.actor.name} · {fields[request.field]}
            </p>
            <p className="break-words">{request.note}</p>
            <div className="flex flex-wrap gap-2">
              {(["reviewed", "rejected"] as const).map((action) => (
                <Button
                  key={action}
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
                          requestId: request._id,
                          expectedVersion: request.version,
                          action,
                        },
                      );
                      setFeedback(
                        action === "reviewed"
                          ? "Revisão concluída."
                          : "Solicitação recusada.",
                      );
                    } catch {
                      setFeedback(
                        "A solicitação mudou. Confira a lista atual.",
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {action === "reviewed" ? "Concluir revisão" : "Recusar"}
                </Button>
              ))}
            </div>
          </div>
        ))}
        {data?.requests.length === 0 && <p>Nenhuma solicitação pendente.</p>}
        {feedback && <p role="status">{feedback}</p>}
      </InlineOrderSection>
    </div>
  );
}

function NoticeForm({ scope, notice }: { scope: Scope; notice?: Notice }) {
  const http = useClientRequests();
  const [title, setTitle] = useState(notice?.title ?? "");
  const [body, setBody] = useState(notice?.body ?? "");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  async function send(active: boolean) {
    if (busy || !title.trim() || !body.trim()) return;
    setBusy(true);
    try {
      await http.mutation(api.operators.collaboratorArea.saveNotice, {
        ...scope,
        ...(notice ? { noticeId: notice._id } : {}),
        expectedVersion: notice?.version ?? 0,
        title,
        body,
        active,
      });
      if (!notice) {
        setTitle("");
        setBody("");
      }
      setFeedback(active ? "Informe salvo." : "Informe arquivado.");
    } catch {
      setFeedback("Não foi possível salvar o informe. Confira a versão atual.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        void send(true);
      }}
    >
      <label className="block">
        Título
        <Input
          value={title}
          maxLength={90}
          onChange={(event) => setTitle(event.target.value)}
          required
        />
      </label>
      <label className="block">
        Comunicado
        <Textarea
          value={body}
          maxLength={700}
          onChange={(event) => setBody(event.target.value)}
          required
        />
      </label>
      <Button type="submit" disabled={busy}>
        {notice?.active ? "Salvar informe" : "Publicar informe"}
      </Button>
      {notice?.active && (
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => void send(false)}
        >
          Arquivar informe
        </Button>
      )}
      {feedback && <p role="status">{feedback}</p>}
    </form>
  );
}
