import { useRef, useState } from "react";
import { ConvexError } from "convex/values";
import { Bike, ClipboardCheck, CreditCard } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { readCashClosing } from "@/convex/operations/cashShiftClosing";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "../../dashboard/_components/OperationalDialog";
import { OperationalActionReadBoundary } from "../../dashboard/_components/OperationalActionReadBoundary";
import { clientRequestId, useClientRequests } from "../../clientes/clientRequests";
import { PaymentControl } from "../../operations/PaymentControl";

type Checklist = Awaited<ReturnType<typeof readCashClosing>>;
type Scope = { credential: string; unit: string };

export function CashShiftClosingChecklist({ scope, shiftId, checklist, otherPending }: {
  scope: Scope;
  shiftId: Id<"cashShifts">;
  checklist?: Checklist;
  otherPending: boolean;
}) {
  const client = useClientRequests();
  const [busy, setBusy] = useState<string>();
  const [failure, setFailure] = useState<{ key: string; message: string }>();
  const [activeOrder, setActiveOrder] = useState<string>();
  const [paymentBusy, setPaymentBusy] = useState(false);
  const requests = useRef(new Map<string, string>());
  const inFlight = useRef(false);
  const returns = checklist?.returns ?? [];
  const equipment = checklist?.equipment ?? [];
  const settlements = checklist?.settlements ?? [];
  const selected = settlements.find(row => row.key === activeOrder);
  const pending = returns.length + equipment.length + settlements.length;

  async function perform(key: string, fingerprint: string, run: (operationId: string) => Promise<unknown>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(key);
    setFailure(undefined);
    const operationId = requests.current.get(fingerprint) ?? clientRequestId();
    requests.current.set(fingerprint, operationId);
    try {
      await run(operationId);
      requests.current.delete(fingerprint);
    } catch (error) {
      const code = error instanceof ConvexError ? error.data : undefined;
      const message = code === "dispatch_outing_pending" ? "Ainda há pedidos em entrega nesta saída."
        : code === "terminal_needed_on_route" ? "Aguarde a maquineta voltar da rota."
        : code === "cash_shift_in_closing" ? "Volte à conferência do turno para registrar a volta."
        : code === "client_forbidden" ? "Peça ao Caixa responsável ou à gerência."
        : code === "dispatch_conflict" || code === "terminal_conflict" || code === "terminal_invalid_state"
          ? "A situação mudou. Confira o estado atualizado antes de tentar novamente."
          : "Não foi possível registrar a ação. Tente novamente.";
      setFailure({ key, message });
    } finally {
      inFlight.current = false;
      setBusy(undefined);
    }
  }

  return <section aria-label="Pendências para fechar" className="grid gap-2 rounded-xl border bg-card p-3">
    <header className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-bold">1. Pendências para fechar</h3>
      <span className="rounded-full bg-muted px-2.5 py-1 text-sm font-semibold">
        {pending ? `${pending} ${pending === 1 ? "pendente" : "pendentes"}` : otherPending ? "A conferir" : "Tudo resolvido"}
      </span>
    </header>
    {returns.map(row => <div key={row.key} className="grid gap-1.5 border-t pt-2">
      <p className="font-semibold">Volta à loja</p>
      <p className="text-sm text-muted-foreground">{row.courier}</p>
      {row.ready ? <Button type="button" variant="outline" className="min-h-11 justify-self-start" disabled={Boolean(busy)}
        onClick={() => void perform(row.key, `return:${row.key}:${row.version}`, operationId =>
          client.mutation(api.operations.dispatch.change, {
            ...scope, mode: "atendimento", cashShiftId: shiftId, order: row.order, action: "return_store",
            operationId, expectedVersion: row.version,
          }))}><Bike aria-hidden="true" />{busy === row.key ? "Registrando…" : "Registrar volta"}</Button>
        : <p className="text-sm">Aguarde a conclusão das entregas ou a resolução de problemas da saída.</p>}
      {failure?.key === row.key && <p role="alert">{failure.message}</p>}
    </div>)}
    {equipment.map(row => <div key={row.id} className="grid gap-1.5 border-t pt-2">
      <p className="font-semibold">Maquineta {row.name}</p>
      <p className="text-sm text-muted-foreground">Com {row.courier}</p>
      {!row.blocker ? <>
        <Button type="button" variant="outline" className="min-h-11 justify-self-start whitespace-normal" disabled={Boolean(busy)}
          onClick={() => void perform(row.id, `terminal:${row.id}:${row.version}`, operationId =>
            client.mutation(api.operations.terminals.change, {
              ...scope, action: "return", terminalId: row.id, expectedVersion: row.version, operationId,
              ...(row.order ? { settlementOrder: row.order } : {}),
            }))}><CreditCard aria-hidden="true" />{busy === row.id ? "Confirmando…" : "Confirmar recebimento físico"}</Button>
        <p className="text-sm text-muted-foreground">Confirme com a maquineta em mãos.</p>
      </> : <p className="text-sm">{row.blocker}</p>}
      {failure?.key === row.id && <p role="alert">{failure.message}</p>}
    </div>)}
    {settlements.map(row => <div key={row.key} className="grid gap-1.5 border-t pt-2">
      <p className="font-semibold">Acerto da entrega</p>
      <p className="text-sm text-muted-foreground">Pedido #{row.number.replace(/^#+/, "")} · {row.courier}</p>
      {row.blocker && <p className="text-sm">{row.blocker}</p>}
      {(!row.blocker || /pagamento|devolução de valor/.test(row.blocker)) &&
        <Button type="button" variant="outline" className="min-h-11 justify-self-start" onClick={() => setActiveOrder(row.key)}>
          <ClipboardCheck aria-hidden="true" />{row.blocker ? "Conferir pagamento" : "Concluir acerto"}
        </Button>}
    </div>)}
    {otherPending && <p role="status" className="text-sm">Confira também os lançamentos com pagamento ou troco pendente neste turno.</p>}
    {selected && <OperationalDialog open title="Concluir acerto" subtitle={selected.number} busy={paymentBusy}
      onClose={() => { if (!paymentBusy) setActiveOrder(undefined); }}>
      <OperationalActionReadBoundary key={selected.key} fallback={<p role="alert">Não foi possível consultar este acerto. Feche e abra novamente.</p>}>
        <PaymentControl scope={{ ...scope, mode: "caixa" }} order={selected.order}
          settlementReview={!selected.blocker} showHistory={false} showProgress={false}
          onBusyChange={setPaymentBusy} />
      </OperationalActionReadBoundary>
    </OperationalDialog>}
  </section>;
}
