import { useRef, useState } from "react";
import { useQuery } from "convex/react";
import { makeFunctionReference } from "convex/server";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import { OperationalActionsMenu } from "../dashboard/_components/OperationalActionsMenu";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";

// eslint-disable-next-line react-refresh/only-export-components -- Shared labels for the authorization form.
export const contextualActionLabels = {
  verify_correction: "Conferir correção",
  resolve_delivery_issue: "Resolver pendência de entrega",
  review_refund: "Conferir devolução",
} as const;
export type ContextualAction = keyof typeof contextualActionLabels;
type Scope = { credential: string; unit: string };
type Key = Scope & { order: BasketOrder; action: ContextualAction; subject: string };
type Access = Scope & { operatorId: Id<"operators"> };
// eslint-disable-next-line react-refresh/only-export-components -- Shared Convex reference.
export const listContextualExtras = makeFunctionReference<
  "query", Access, { action: ContextualAction; enabled: boolean }[]
>("operations/contextualAccess:listExtras");
// eslint-disable-next-line react-refresh/only-export-components -- Shared Convex reference.
export const setContextualExtra = makeFunctionReference<
  "mutation", Access & { action: ContextualAction; enabled: boolean }
>("operations/contextualAccess:setExtra");
// eslint-disable-next-line react-refresh/only-export-components -- Shared Convex reference.
export const contextualStatus = makeFunctionReference<"query", Key, {
  version: number;
  amountCents: number;
  operators: { id: Id<"operators">; name: string; code: string }[];
  canAct: boolean;
  review: { operatorName: string; note: string } | null;
} | null>("operations/contextualAccess:status");
const grant = makeFunctionReference<
  "mutation", Key & { operatorId: Id<"operators">; version: number; reason: string }
>("operations/contextualAccess:grant");
const reviewRefund = makeFunctionReference<
  "mutation", Scope & { order: BasketOrder; version: number; note: string }
>("operations/contextualAccess:reviewRefund");

export function ContextualResolution({
  scope, order, action, subject = "", inActionsMenu = false,
}: {
  scope: Scope;
  order: BasketOrder;
  action: ContextualAction;
  subject?: string;
  inActionsMenu?: boolean;
}) {
  const key = { credential: scope.credential, unit: scope.unit, order, action, subject };
  const data = useQuery(contextualStatus, key);
  const http = useClientRequests();
  const [operatorId, setOperator] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const pending = useRef<{ signature: string; id: string } | null>(null);
  if (!data?.operators || (!data.operators.length && action === "verify_correction")) return null;
  if (inActionsMenu && !data.canAct) return null;
  const selectedOperator = data.operators.find(person => person.id === operatorId);
  const { credential, unit } = key;

  async function save() {
    if (!data || busy || note.trim().length < 3 || (action === "verify_correction" && !selectedOperator))
      return;
    setBusy(true);
    setMessage("");
    try {
      if (selectedOperator) {
        await http.mutation(grant, { ...key, operatorId: selectedOperator.id, version: data.version, reason: note });
        setMessage("Autorização concedida para um uso neste pedido, por 15 minutos.");
      } else if (action === "review_refund") {
        await http.mutation(reviewRefund, { credential, unit, order, version: data.version, note });
        setMessage("Conferência registrada para o Caixa.");
      } else {
        const signature = JSON.stringify([order, data.version, note]);
        if (pending.current?.signature !== signature)
          pending.current = { signature, id: clientRequestId() };
        await http.mutation(api.operations.dispatch.change, {
          credential, unit, order, mode: "atendimento", action: "resolve_issue", contextual: true,
          expectedVersion: data.version, operationId: pending.current.id, note,
        });
        pending.current = null;
        setMessage("Pendência resolvida.");
      }
    } catch {
      setMessage("Não foi possível concluir. Confira a autorização e a situação do pedido.");
    } finally {
      setBusy(false);
    }
  }
  if (data.review)
    return <p role="status">Conferido por {data.review.operatorName} · {data.review.note}</p>;
  const fields = (
      <div className="space-y-2">
        {action === "review_refund" && <p>A execução e o registro financeiro ficam com o Caixa.</p>}
        {!!data.operators.length && (
          <label className="block">
            Autorizar colaborador neste pedido
            <select className="block min-h-11 w-full rounded-lg border border-border bg-background px-2"
              value={operatorId} disabled={busy} onChange={event => setOperator(event.target.value)}>
              <option value="">{action === "verify_correction" ? "Selecionar" : "Resolver eu mesmo"}</option>
              {data.operators.map(person => <option key={person.id} value={person.id}>{person.name} · {person.code}</option>)}
            </select>
          </label>
        )}
        {(selectedOperator || action !== "verify_correction") && (
          <>
            <label className="block">
              {selectedOperator ? "Motivo da autorização" : action === "review_refund" ? "Observação da conferência" : "Solução"}
              <Input value={note} disabled={busy} maxLength={500} onChange={event => setNote(event.target.value)} />
            </label>
            <Button type="button" disabled={busy || !data.canAct || note.trim().length < 3} onClick={() => void save()}>
              {selectedOperator ? "Autorizar só este pedido" : contextualActionLabels[action]}
            </Button>
          </>
        )}
        {message && <p role="status">{message}</p>}
      </div>
  );
  return inActionsMenu ? (
    <OperationalActionsMenu title="Mais ações">
      <InlineOrderSection title="Autorizar colaborador">{fields}</InlineOrderSection>
    </OperationalActionsMenu>
  ) : (
    <InlineOrderSection title="Resolver aqui">{fields}</InlineOrderSection>
  );
}
