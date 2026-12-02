import { useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import { Bike, CalendarDays, ChevronDown, ClipboardCheck, Package, Wallet } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type * as CashShift from "@/convex/operations/cashShift";
import { type AttentionEntry, type AttentionFilter, type AttentionGroup } from "@/convex/administration/attentionBlocks";
import { pendingResponsible } from "@/convex/administration/pendingQueue";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OperationalNavigationContext } from "@/auth/operationalNavigation";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { hasOperationalRole } from "@/convex/auth/rolePermissions";
import { formatCheckoutMoney, parseCheckoutMoney } from "@/pages/catalog/_components/checkoutPayment";
import { CatalogChoiceMarker } from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { clientRequestId, useClientRequests } from "@/pages/clientes/clientRequests";
import { ClientReceivables } from "@/pages/operations/ClientReceivables";
import { CorrectionCompletionContext } from "@/pages/operations/CorrectionOrderDestination";
import { CourierAssignment } from "@/pages/operations/CourierAssignment";
import { DispatchControl } from "@/pages/operations/DispatchPanel";
import { EquipmentWorkspace } from "@/pages/operations/EquipmentWorkspace";
import { useCourierMinute } from "@/pages/operations/courierPeriodApi";
import { DeliveryResolution } from "@/pages/catalog-reception/DeliveryPendencies";
import { OperationalDialog } from "./OperationalDialog";
import { OperationalActionReadBoundary } from "./OperationalActionReadBoundary";
import { PendingResolution } from "./PendingEntryCard";
import { OperationalQueueBadge } from "./OperationalQueueBadge";
import { operationalUnitLabel } from "../_lib/unitLabel";

type Scope = { credential: string; unit: string };
type CashShiftChange = ApiFromModules<{ shift: typeof CashShift }>["shift"]["change"];
const changeCashShift = makeFunctionReference<"mutation", CashShiftChange["_args"], CashShiftChange["_returnType"]>("operations/cashShift:change");
const groupInfo = {
  orders: { name: "Pedidos e conferência", Icon: ClipboardCheck },
  delivery: { name: "Entregas e acerto", Icon: Bike },
  cash: { name: "Caixa e financeiro", Icon: Wallet },
  team: { name: "Equipe e agenda", Icon: CalendarDays },
};
const shiftGroups = ["orders", "delivery", "cash", "team"] as const;
const field = "min-h-11 min-w-0 max-w-full rounded-lg border border-border bg-background px-2 py-1 text-sm";
const identity = (entry: AttentionEntry) => entry.groupKey ?? entry.key;

function actionLabel(entry: AttentionEntry) {
  switch (entry.action?.kind) {
    case "courier": return "Ver recebimento";
    case "route": return "Ver saída";
    case "terminal": return "Conferir maquineta";
    case "printer": return "Ver equipamentos";
    case "difference": return "Revisar fechamento";
    case "cashTransfer": return "Conferir fechamento";
    case "receivable": return "Ver conta";
  }
  if (!entry.canAct) return "Ver detalhes";
  if (entry.source === "fulfillment") return "Conferir pedido";
  if (entry.source === "correction") return "Ver correção";
  if (entry.source === "agenda") return "Ver tarefa";
  if (entry.source === "catalog") return "Revisar cadastro";
  if (entry.status === "delivery_settlement_check") return "Conferir acerto";
  return "Ver pendência";
}

export function AttentionBlocksPanel({ scope, units, manager, onUnitChange, onHistory, onReview, onBusyChange }: {
  scope: Scope;
  units: string[];
  manager: boolean;
  onUnitChange: (unit: string) => void;
  onHistory: () => void;
  onReview?: () => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const [group, setGroup] = useState<AttentionGroup>();
  const [filter, setFilter] = useState<AttentionFilter>("open");
  const [offset, setOffset] = useState(0);
  const [target, setTarget] = useState<AttentionEntry>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const filterId = useId();
  const refreshMinute = useCourierMinute();
  const data = useQuery(api.administration.central.attentionBlocks, { ...scope, filter, group, offset, shiftOnly: true, refreshMinute });
  const counts = data;
  const current = target && data?.page.find(entry => identity(entry) === identity(target));
  const triggeringBlock = useRef<HTMLButtonElement | null>(null);
  const reportBusy = useCallback((value: boolean) => {
    setBusy(value);
    onBusyChange(value);
  }, [onBusyChange]);
  function close() {
    setTarget(undefined);
  }
  useEffect(() => {
    if (!target || busy || !data) return;
    const reassigned = target.action?.kind === "courier" && current?.action?.kind === "courier" &&
      target.action.id !== current.action.id;
    if (current?.key === target.key && !reassigned) return;
    setTarget(undefined);
    setMessage(reassigned ? "Novo entregador definido. Aguardando recebimento."
      : current ? "A pendência passou para a próxima etapa." : "A lista de pendências foi atualizada.");
    triggeringBlock.current?.focus({ preventScroll: true });
  }, [busy, current, data, target]);
  return <div className="mx-auto w-full max-w-2xl space-y-2.5 p-3">
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,10rem)] items-baseline gap-x-2 gap-y-1">
      <h2 className="font-bold leading-tight">Pendências do turno</h2>
      <label htmlFor={filterId} className="text-xs">Exibir</label>
      <select id={filterId} className={`${field} col-start-2 w-full`} value={filter} onChange={event => {
        setFilter(event.target.value as AttentionFilter);
        setOffset(0);
        setMessage("");
      }}>
        <option value="open">Em aberto</option>
        <option value="urgent">Prioridade alta</option>
        <option value="waiting">Com outra pessoa</option>
      </select>
    </div>
    {units.length > 1 && <label className="grid gap-1 text-xs">Unidade
      <select value={scope.unit} className={field} onChange={event => onUnitChange(event.target.value)}>
        {units.map(unit => <option key={unit} value={unit}>{operationalUnitLabel(unit)}</option>)}
      </select>
    </label>}
    {!counts && <p className="text-xs text-muted-foreground" role="status">Carregando pendências…</p>}
    {message && <p role="status" className="rounded-lg bg-muted p-2 text-sm">{message}</p>}
    <div className="grid gap-2">
      {shiftGroups.map(id => {
        if (counts && filter !== "open" && !counts.counts[id] && group !== id) return null;
        const { name, Icon } = groupInfo[id];
        const expanded = group === id;
        return <section key={id} aria-label={name} className="min-w-0 overflow-hidden rounded-xl border border-border bg-card">
          <h3>
            <Button type="button" variant="ghost" aria-expanded={expanded} aria-controls={"attention-block-" + id}
              className="grid h-auto min-h-14 w-full grid-cols-[1.75rem_minmax(0,1fr)_auto_1rem] justify-items-start gap-2 whitespace-normal rounded-none px-2 text-left aria-expanded:bg-muted"
              onClick={event => {
                triggeringBlock.current = event.currentTarget;
                setGroup(expanded ? undefined : id);
                setOffset(0);
                setMessage("");
              }}>
              <span className="grid size-7 place-items-center rounded-md bg-muted"><Icon aria-hidden="true" /></span>
              <span className="break-words font-semibold">{name}</span>
              <span className="rounded-md bg-muted px-2 py-0.5 tabular-nums" aria-label={counts ? counts.counts[id] + " pendências" : undefined}>{counts?.counts[id] ?? "—"}</span>
              <ChevronDown aria-hidden="true" className={expanded ? "rotate-180" : undefined} />
            </Button>
          </h3>
          <div id={"attention-block-" + id} hidden={!expanded}>
            {expanded && (!data ? <p className="p-3 text-sm" role="status">Carregando bloco…</p> :
              !data.page.length ? <p className="p-3 text-sm text-muted-foreground">Sem pendências neste recorte.</p> : (
                <div className="divide-y divide-border px-2.5">
                  {data.page.map(entry => <article key={identity(entry)} className="grid gap-1 py-2.5">
                    <div className="flex flex-wrap items-start gap-x-2 gap-y-1">
                      <p className="min-w-0 flex-1 break-words font-semibold">{entry.title}</p>
                      {entry.priority === 0 && <OperationalQueueBadge label="Prioridade alta"
                        className="shrink-0 whitespace-nowrap rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200" />}
                    </div>
                    <p className="text-xs text-muted-foreground">{[entry.orderNumber, pendingResponsible(entry)].filter(Boolean).join(" · ")}</p>
                    <Button type="button" variant="outline" className="mt-1 min-h-11 justify-self-start"
                      onClick={() => { setTarget(entry); setMessage(""); }}>{actionLabel(entry)}</Button>
                  </article>)}
                  {(data.offset > 0 || data.hasMore) && <div className="flex flex-wrap items-center justify-between gap-1 py-1">
                    {data.offset > 0 && <Button type="button" variant="ghost" className="min-h-11"
                      onClick={() => setOffset(Math.max(0, data.offset - 10))}>Anterior</Button>}
                    {data.hasMore && <Button type="button" variant="ghost" className="ml-auto min-h-11"
                      onClick={() => setOffset(data.offset + 10)}>Ver mais deste bloco</Button>}
                  </div>}
                </div>
              ))}
          </div>
        </section>;
      })}
    </div>
    <div className="grid gap-1">
      {onReview && <Button type="button" variant="outline" className="h-auto min-h-12 justify-start text-left" onClick={onReview}>
        <Package aria-hidden="true" />
        <span className="grid whitespace-normal">
          Revisões de cadastro
          <small className="text-muted-foreground">Gestão · Produtos, Estoque e Custos</small>
        </span>
      </Button>}
      <Button type="button" variant="ghost" className="min-h-11 justify-start" onClick={onHistory}>Mensagens e histórico</Button>
    </div>
    {target && <OperationalDialog open abovePage placement="bottom" title={actionLabel(target)} subtitle={target.orderNumber}
      onClose={close} busy={busy}>
      <OperationalActionReadBoundary fallback={<p role="alert">Não foi possível abrir esta pendência. Feche e tente novamente.</p>}>
        <AttentionResolution key={(current ?? target).key} entry={current ?? target} scope={scope} manager={manager}
          close={close} reportBusy={reportBusy} />
      </OperationalActionReadBoundary>
    </OperationalDialog>}
  </div>;
}

function AttentionResolution({ entry, scope, manager, close, reportBusy }: {
  entry: AttentionEntry; scope: Scope; manager: boolean; close: () => void; reportBusy: (busy: boolean) => void;
}) {
  const navigation = useContext(OperationalNavigationContext);
  const { operator } = useOperatorAccess();
  const [receivable, setReceivable] = useState(false);
  const action = entry.action;
  if (action?.kind === "printer") return <>
    <p className="pb-2 text-sm">{entry.title} · {action.pendingJobs} na fila</p>
    <EquipmentWorkspace scope={scope} showTitle={false} initialTab="print" />
  </>;
  const readOnly = <div className="space-y-2">
    <p className="font-semibold">{entry.title}</p>
    {entry.note && <p className="whitespace-pre-wrap break-words">{entry.note}</p>}
    <p className="text-sm text-muted-foreground">{pendingResponsible(entry)}</p>
  </div>;
  if (action?.kind === "receivable") return <>
    {readOnly}<p>Saldo da parcela · {formatCheckoutMoney(action.cents)}</p>
    {entry.canAct && <Button type="button" className="min-h-11" onClick={() => setReceivable(true)}>Abrir contas do cliente</Button>}
    {receivable && <ClientReceivables scope={{ ...scope, mode: "caixa" }} clientId={action.clientId} onClose={() => setReceivable(false)} />}
  </>;
  if (action?.kind === "courier" && entry.order) {
    const reassign = hasOperationalRole(operator, ["atendente", "gerente"], scope.unit);
    return <>
      {readOnly}
      {entry.canAct && !entry.waiting && <DispatchControl {...scope} order={entry.order} receiptOnly
        showChanges={false} showProgress={false} showHistory={false} showPayment={false} onBusyChange={reportBusy} />}
      {reassign && <section className="space-y-2" aria-label="Reatribuir entregador">
        <h3 className="font-semibold">Reatribuir entregador</h3>
        <CourierAssignment scope={scope} order={entry.order} version={action.version}
          currentName={entry.responsibleName} currentId={action.id} presentation="selector" suggestUnique={false} />
      </section>}
    </>;
  }
  if (action?.kind === "route" && entry.order) return <>
    {readOnly}
    {entry.canAct && <DispatchControl {...scope} order={entry.order} receiptOnly returnOnly
      showChanges={false} showProgress={false} showHistory={false} showPayment={false} onBusyChange={reportBusy}/>}
  </>;
  if (!entry.canAct) return readOnly;
  if (action?.kind === "terminal" || action?.kind === "difference" || action?.kind === "cashTransfer" ||
      entry.source === "agenda" || (entry.source === "return" && entry.taskId))
    return <SimpleAttentionAction entry={entry} scope={scope} reportBusy={reportBusy} />;
  if (entry.source === "delivery_pending" && entry.order)
    return <DeliveryResolution entry={entry} scope={scope} order={entry.order} close={close} setBusy={reportBusy} />;
  return <OperationalNavigationContext.Provider value={navigation ? { ...navigation, openCorrectedOrder: undefined } : null}>
    <CorrectionCompletionContext.Provider value={close}>
      <PendingResolution entry={entry} scope={scope} manager={manager} onOpen={close} onClose={close} onBusyChange={reportBusy} />
    </CorrectionCompletionContext.Provider>
  </OperationalNavigationContext.Provider>;
}

function SimpleAttentionAction({ entry, scope, reportBusy }: {
  entry: AttentionEntry; scope: Scope; reportBusy: (busy: boolean) => void;
}) {
  const transport = useClientRequests();
  const request = useRef<{ key: string; id: string } | undefined>(undefined);
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(false);
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const action = entry.action;
  const ack = entry.source === "return";
  const needsProof = action?.kind === "terminal" || entry.source === "agenda";
  const actionName = action?.kind === "terminal" ? "Confirmar recebimento físico"
    : action?.kind === "difference" ? "Autorizar diferença"
      : action?.kind === "cashTransfer" ? "Confirmar recebimento"
        : ack ? "Dar ciente" : "Concluir tarefa";
  async function confirm() {
    if (lock.current || !entry.canAct) return;
    if (needsProof && !verified) return;
    if (action?.kind === "cashTransfer" && parseCheckoutMoney(amount) !== action.cents) return;
    lock.current = true;
    setBusy(true);
    reportBusy(true);
    setError("");
    const key = JSON.stringify([entry.key, entry.fingerprint, entry.version]);
    if (request.current?.key !== key) request.current = { key, id: clientRequestId() };
    try {
      const operationId = request.current.id;
      if (action?.kind === "terminal")
        await transport.mutation(api.operations.terminals.change, {
          ...scope, terminalId: action.id, action: "return", expectedVersion: entry.version, operationId,
        });
      else if (action?.kind === "difference")
        await transport.mutation(changeCashShift, {
          ...scope, shiftId: action.shiftId, action: "approve_difference", differenceId: action.differenceId, operationId,
        });
      else if (action?.kind === "cashTransfer")
        await transport.mutation(changeCashShift, {
          ...scope, shiftId: action.shiftId, action: "confirm", destination: action.destination, cashCents: action.cents, operationId,
        });
      else if (ack)
        await transport.mutation(api.administration.central.respond, {
          ...scope, key: entry.key, fingerprint: entry.fingerprint, action: "acknowledge", reason: "",
        });
      else if (entry.taskId)
        await transport.mutation(api.agenda.operational.complete, {
          ...scope, taskId: entry.taskId as Id<"tarefasAgenda">, expectedVersion: entry.version, operationId,
        });
      setSaved(ack ? "Leitura registrada." : "Ação registrada.");
    } catch {
      setError("Não foi possível confirmar. Confira a pendência e tente novamente.");
    } finally {
      lock.current = false;
      setBusy(false);
      reportBusy(false);
    }
  }
  return <div className="grid gap-2">
    <p className="font-semibold">{entry.title}</p>
    {entry.note && <p className="whitespace-pre-wrap break-words">{entry.note}</p>}
    {action?.kind === "difference" && <>
      <p>Esperado · {formatCheckoutMoney(action.expected)}<br />Contado · {formatCheckoutMoney(action.counted)}</p>
      <ul className="divide-y divide-border rounded-lg border px-2">
        {action.lines.map((line, index) => <li key={index} className="flex flex-wrap justify-between gap-1 py-1">
          <span>{line.label}</span><strong>{formatCheckoutMoney(line.cents)}</strong>
        </li>)}
      </ul>
    </>}
    {action?.kind === "cashTransfer" && <label className="grid gap-1">
      Valor recebido
      <Input inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value)} disabled={busy} />
      <span className="text-xs text-muted-foreground">Repasse de {formatCheckoutMoney(action.cents)}</span>
    </label>}
    {needsProof && <label className="flex min-h-11 items-center gap-2 rounded-md focus-within:ring-2 focus-within:ring-ring">
      <input type="checkbox" className="sr-only" checked={verified} disabled={busy} onChange={event => setVerified(event.target.checked)} />
      <CatalogChoiceMarker active={verified} />
      {action?.kind === "terminal" ? "Recebi a maquineta no Caixa" : "Confirmo que a tarefa foi realizada"}
    </label>}
    <Button type="button" className="min-h-11" disabled={busy || Boolean(saved) ||
      (needsProof && !verified) ||
      (action?.kind === "cashTransfer" && parseCheckoutMoney(amount) !== action.cents)}
      onClick={() => void confirm()}>{busy ? "Confirmando…" : actionName}</Button>
    {saved && <p role="status">{saved}</p>}
    {error && <p role="alert">{error}</p>}
  </div>;
}
