import { makeFunctionReference, type ApiFromModules } from "convex/server";
import { useQuery } from "convex/react";
import { createContext, useContext, useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { LockKeyhole, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { Id } from "@/convex/_generated/dataModel";
import { receivedProblemLabels } from "@/convex/operations/receivedDeliveryContracts";
import { preparingDeliveryProblemLabels } from "@/convex/operations/correctionTaskContracts";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { CatalogChoiceMarker } from "../catalog/_components/CatalogChoicePrimitives";
import { formatItemQuantity } from "../catalog/_components/catalogQuantityPresentation";
import { ReasonMediaComposer, ReasonMediaList } from "../operations/ReasonMedia";
import { openOrderPendingCorrection, pendingCheckbox, pendingControl, usePendingActionNotice } from "../operations/PendingActionNotice";
import { useReasonMedia } from "../operations/useReasonMedia";
import { ReadyProblemFlag } from "./ReadyDeliveryCorrection";
import { preparingChangeRef, preparingDetailRef, preparingReportRef, type PreparingOccurrence } from "./PreparingDelivery";

type Api = ApiFromModules<{ received: typeof import("@/convex/operations/receivedDelivery") }>["received"];
type Scope = { credential: string; unit: string };
type ReceivedOccurrence = NonNullable<Api["detail"]["_returnType"]>["problems"][number];
type Occurrence = ReceivedOccurrence | PreparingOccurrence;
type Reason = keyof typeof receivedProblemLabels;
const detailRef = makeFunctionReference<"query", Api["detail"]["_args"], Api["detail"]["_returnType"]>("operations/receivedDelivery:detail");
export const receivedOverviewRef = makeFunctionReference<"query", Scope, Api["overview"]["_returnType"]>("operations/receivedDelivery:overview");
const reportRef = makeFunctionReference<"mutation", Api["report"]["_args"], Api["report"]["_returnType"]>("operations/receivedDelivery:report");
const changeRef = makeFunctionReference<"mutation", Api["change"]["_args"], Api["change"]["_returnType"]>("operations/receivedDelivery:change");
type Summary = Api["overview"]["_returnType"]["orders"][number];
export const ReceivedDeliveryScope = createContext<{ scope: Scope; byOrder: ReadonlyMap<string, Summary> } | null>(null);

export function useReceivedDelivery(identity?: string) {
  const context = useContext(ReceivedDeliveryScope);
  if (!context || !identity) return null;
  const order: BasketOrder | undefined = identity?.startsWith("catalog:")
    ? { kind: "catalog", requestId: identity.slice(8) as Id<"catalogOrderRequests"> }
    : identity?.startsWith("presencial:")
      ? { kind: "presencial", pedidoId: identity.slice(11) as Id<"pedidos"> }
      : undefined;
  return order ? { scope: context.scope, order, summary: context.byOrder.get(identity) } : null;
}

export function ReceivedPrepareButton({ compact, blocked, busy, failedWithPending, errorMessage, supportHost, onSend }: {
  compact: boolean; blocked: boolean; busy: boolean; failedWithPending?: boolean; errorMessage?: string; supportHost?: HTMLElement | null; onSend: () => void;
}) {
  const { show, node } = usePendingActionNotice();
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!failedWithPending || !button.current) return;
    const anchor = button.current;
    const responsible = anchor.closest("[data-operational-order-card]")?.getAttribute("data-pending-responsible") || undefined;
    show("Resolva a pendência para enviar ao preparo.", responsible ? undefined : () => openOrderPendingCorrection(anchor), responsible);
  }, [failedWithPending, show]);
  const warning = !failedWithPending && errorMessage ? <p role="alert">{errorMessage}</p> :
    blocked && <p className="text-sm text-muted-foreground">Resolva a pendência do pedido para enviar ao preparo.</p>;
  return (
    <div className="min-w-0" data-received-prepare-wrap>
      <Button ref={button} type="button" variant="orderPrimary" data-received-prepare
        data-operational-guide-unit="matriz" data-operational-guide-step={20}
        data-received-compact={compact || undefined}
        className="h-auto min-h-11 min-w-0 whitespace-normal font-bold"
        disabled={busy}
        aria-disabled={blocked || undefined} aria-busy={busy}
        onClick={(event) => {
          if (!blocked) return onSend();
          const anchor = event.currentTarget;
          const responsible = anchor.closest("[data-operational-order-card]")?.getAttribute("data-pending-responsible") || undefined;
          show("Resolva a pendência para enviar ao preparo.", responsible ? undefined : () => openOrderPendingCorrection(anchor), responsible);
        }}>
        <span className="flex min-w-0 items-center justify-center gap-1">
          {blocked && <LockKeyhole aria-hidden="true" className="size-3 shrink-0" />}
          {busy ? "Enviando…" : "Enviar para preparo"}
        </span>
      </Button>
      {supportHost ? createPortal(warning, supportHost) : warning}
      {node}
    </div>
  );
}

export function ReceivedDeliveryCorrections({ scope, order, number, startInReport = false, preparing = false, onClose }: {
  scope: Scope; order: BasketOrder; number?: string; startInReport?: boolean; preparing?: boolean; onClose: () => void;
}) {
  const pendingNotice = usePendingActionNotice();
  const args = { ...scope, order };
  const transport = useClientRequests();
  const [reporting, setReporting] = useState(startInReport);
  const receivedData = useQuery(detailRef, preparing ? "skip" : args);
  const preparingData = useQuery(preparingDetailRef, preparing ? { ...args, reporting } : "skip");
  const data = preparing ? preparingData : receivedData;
  const labelsByReason = preparing ? preparingDeliveryProblemLabels : receivedProblemLabels;
  const [reason, setReason] = useState<Reason | keyof typeof preparingDeliveryProblemLabels>(preparing ? "removal" : "quantity");
  const [itemKey, setItemKey] = useState<string>();
  const [recipient, setRecipient] = useState("");
  const [detail, setDetail] = useState("");
  const [marks, setMarks] = useState<Record<string, number>>({});
  const [updated, setUpdated] = useState<Record<string, Occurrence>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState("");
  const flight = useRef(false);
  const attempt = useRef<{ key: string; id: string } | null>(null);
  const mediaScope = { ...args, mode: "atendimento", purpose: preparing ? "correction_task" : "received_problem" } as const;
  const media = useReasonMedia(reporting ? mediaScope : null);
  const items = data?.items ?? [];
  const target = reason === "address" ? "" : itemKey ?? items[0]?.key ?? "";
  const preparingItem = preparingData?.items.find(item => item.key === target);
  const recipients = preparingItem?.recipientOptions ?? [];
  const selectedRecipient = recipients.length === 1 ? recipients[0] : recipients.find(person => person.id === recipient);
  const rows = (data?.problems ?? []).map(row => (updated[row.id]?.version ?? 0) > row.version ? updated[row.id] : row);
  const checkable = rows.filter(row => row.state === "check");
  const marked = checkable.filter(row => marks[row.id] === row.version);
  const protocol = (data?.number ?? number)?.replace(/^#/, "");

  async function save<T>(payload: object, apply: (id: string) => Promise<T>, success: (result: T) => void) {
    if (flight.current) return;
    const key = JSON.stringify(payload);
    attempt.current = attempt.current?.key === key ? attempt.current : { key, id: clientRequestId() };
    flight.current = true;
    setBusy(true);
    setError(false);
    try {
      success(await apply(attempt.current.id));
      attempt.current = null;
    } catch {
      setError(true);
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }

  function change(action: "adjust" | "return" | "confirm", occurrences: Occurrence[]) {
    const selection = occurrences.map(({ id, version }) => ({ id, version }));
    const payload = { ...args, action, selection };
    const preparingSelection = occurrences.filter((row): row is PreparingOccurrence => "fingerprint" in row)
      .map(({ id, version, fingerprint }) => ({ id, version, fingerprint }));
    const receivedSelection = occurrences.filter((row): row is ReceivedOccurrence => !("fingerprint" in row))
      .map(({ id, version }) => ({ id, version }));
    void save(payload, operationId => preparing
      ? transport.mutation(preparingChangeRef, { ...payload, selection: preparingSelection, operationId })
      : transport.mutation(changeRef, { ...payload, selection: receivedSelection, operationId }), ({ count }) => {
      if (action === "confirm") {
        toast.success(count === 1 ? "Correção confirmada com sucesso." : count + " correções confirmadas com sucesso.");
        onClose();
        return;
      }
      const row = occurrences[0];
      setUpdated(current => ({ ...current, [row.id]: {
        ...row, version: row.version + 1,
        state: action === "return" ? "returned" : preparing ? "awaiting" : "check",
        ...("canCorrect" in row ? { canCorrect: false } : {}),
      } }));
      setNotice(action === "return"
        ? `Pendência devolvida para ${"responsible" in row ? row.responsible : "Atendimento"}.`
        : "Ajuste registrado para conferência.");
    });
  }

  function report(event: FormEvent) {
    event.preventDefault();
    if (!data || media.recording || (preparing && (!preparingItem || !selectedRecipient || !detail.trim()))) return;
    const payload = { ...args, detail: detail.trim() };
    void save({ ...payload, target, reason, recipient, drafts: media.drafts.map(draft => draft.key) }, async operationId => {
      const attachmentIds = await media.upload();
      if (preparing && preparingItem && selectedRecipient && (reason === "removal" || reason === "extra" || reason === "prep"))
        return transport.mutation(preparingReportRef, { ...payload, reason, itemKey: preparingItem.key,
          recipientId: selectedRecipient.id, expectedFingerprint: preparingItem.fingerprint, attachmentIds, operationId });
      if (!preparing && (reason === "quantity" || reason === "address" || reason === "options"))
        return transport.mutation(reportRef, { ...payload, reason, ...(target ? { itemKey: target } : {}), attachmentIds, operationId });
      throw new Error("invalid_problem_reason");
    }, () => {
      media.committed();
      toast.success(preparing ? "Problema registrado." : "Problema registrado para Atendimento.");
      if (startInReport) onClose();
      else setReporting(false);
    });
  }

  function openReport() {
    setReason(preparing ? "removal" : "quantity");
    setItemKey(undefined);
    setRecipient("");
    setDetail("");
    setError(false);
    setReporting(true);
  }
  function back() {
    media.reset();
    setError(false);
    if (startInReport) onClose();
    else setReporting(false);
  }

  return (
    <OperationalDialog open abovePage compact busy={busy || media.recording}
      title={reporting ? "Registrar problema" : "Conferir correções"}
      subtitle={<span className="flex flex-wrap gap-x-2 text-xs">
        {protocol && <strong>Pedido #{protocol}</strong>}
        {!reporting && <span aria-live="polite">{marked.length} de {checkable.length} marcadas</span>}
      </span>}
      onClose={onClose}
      headerActions={!reporting && data && <Button type="button" variant="ghost" size="icon" className="size-11 text-[#8b3e23] dark:text-[#f3b393]"
        aria-label="Registrar problema" onClick={openReport}><ReadyProblemFlag /></Button>}
      footer={!reporting && <Button type="button" className="min-h-11 w-full bg-[#237345] text-white hover:bg-[#1c6139]"
        disabled={busy || !rows.length} aria-disabled={!marked.length || undefined} onClick={(event) => {
          if (marked.length) return change("confirm", marked);
          const dialog = event.currentTarget.closest("[role='dialog']");
          if (checkable.length) return pendingNotice.show("Confira o item e marque a correção.", () => pendingControl(dialog, pendingCheckbox));
          const adjust = () => pendingControl(dialog, "[data-pending-adjust]");
          const first = rows[0];
          const responsible = first && "responsible" in first ? first.responsible : "Atendimento";
          if (adjust()) return pendingNotice.show("Registre o ajuste antes de confirmar.", adjust);
          pendingNotice.show("Aguarde o ajuste da pendência.", undefined, responsible);
        }} data-operational-guide-unit={scope.unit} data-operational-guide-step={marked.length ? 20 : undefined}>Confirmar correções ({marked.length})</Button>}>
      {pendingNotice.node}
      {data === undefined && <p role="status">Carregando pedido…</p>}
      {data === null && <p role="status">{preparing ? "O pedido já saiu de Em preparo." : "O pedido já saiu de Recebidos."}</p>}
      {data && (reporting ? (
        <form className="grid min-w-0 gap-3 text-sm" onSubmit={report}>
          <label className="grid gap-1">Problema
            <select className="min-h-11 rounded-md border border-border bg-background px-2 text-base" value={reason}
              disabled={busy} onChange={event => setReason(event.target.value as typeof reason)}>
              {Object.entries(labelsByReason).map(([key, entry]) => <option key={key} value={key}>{entry.name}</option>)}
            </select>
          </label>
          <label className="grid gap-1">Onde ocorreu
            <select className="min-h-11 rounded-md border border-border bg-background px-2 text-base" value={target}
              disabled={busy || reason === "address"} onChange={event => { setItemKey(event.target.value); setRecipient(""); }}>
              {items.map(item => <option key={item.key} value={item.key}>{item.name} · {formatItemQuantity(item.quantity, item.saleUnit)}</option>)}
              {!preparing && <option value="">Pedido inteiro</option>}
            </select>
          </label>
          <label className="grid gap-1">Detalhe do problema
            <input className="min-h-11 rounded-md border border-border bg-background px-2 text-base" maxLength={72}
              disabled={busy} required={preparing} value={detail} onChange={event => setDetail(event.target.value)} />
          </label>
          <div className="border-t border-border pt-2">
            <p className="font-semibold">Mídias do problema</p>
            <ReasonMediaComposer files={media.drafts} onChange={media.changeDrafts}
              onRecordingChange={media.setRecording} disabled={busy} />
          </div>
          {preparing && recipients.length > 1 ? (
            <label className="grid gap-1">Responsável
              <select className="min-h-11 rounded-md border border-border bg-background px-2 text-base" value={recipient}
                disabled={busy} required onChange={event => setRecipient(event.target.value)}>
                <option value="">Selecione o responsável</option>
                {recipients.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
            </label>
          ) : <p className="text-xs text-muted-foreground">
            {preparing ? selectedRecipient ? `Responsável · ${selectedRecipient.label} · ${selectedRecipient.name}` : "Nenhum responsável disponível para este item." : "Responsável · Atendimento"}
          </p>}
          <div className="grid grid-cols-[1fr_1.7fr] gap-2">
            <Button type="button" variant="outline" className="min-h-11" disabled={busy || media.recording} onClick={back}>Voltar</Button>
            <Button type="submit" className="min-h-11 whitespace-normal bg-[#237345] text-white hover:bg-[#1c6139]"
              disabled={busy || media.recording || (preparing && !selectedRecipient)}>Registrar problema</Button>
          </div>
        </form>
      ) : (
        <div className="min-w-0 divide-y divide-border">
          {rows.length === 0 && <p role="status">Pendências resolvidas.</p>}
          {rows.map(row => {
            const preparingRow = "responsible" in row ? row : undefined;
            const labels = "responsible" in row ? preparingDeliveryProblemLabels[row.reason] : receivedProblemLabels[row.reason];
            const responsible = preparingRow?.responsible ?? "Atendimento";
            const checked = marks[row.id] === row.version;
            return <section key={row.id} className="min-w-0 space-y-1 py-2 first:pt-0">
              <h3 className="flex items-start gap-1.5 text-sm font-bold text-[#8b3e23] dark:text-[#f3b393]">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{labels.name}
              </h3>
              <p className="break-words text-xs text-muted-foreground">{row.target}</p>
              {row.detail && <p className="break-words text-sm">{row.detail}</p>}
              <ReasonMediaList ids={row.attachmentIds} scope={mediaScope} />
              {row.state === "check" && <button type="button" role="checkbox" aria-checked={checked} aria-label={labels.check}
                data-operational-guide-unit={scope.unit} data-operational-guide-step={!checked ? 10 : undefined}
                className="flex min-h-11 w-full items-center gap-2 text-left text-sm font-semibold" disabled={busy}
                onClick={() => setMarks(current => ({ ...current, [row.id]: checked ? 0 : row.version }))}>
                <CatalogChoiceMarker active={checked} disabled={busy} emphasis />{labels.check}
              </button>}
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <p className="text-xs text-muted-foreground">{row.state === "returned" ? `Devolvida para ${responsible}` : row.state === "awaiting" ? `Aguardando ${responsible}` : responsible}</p>
                {row.state === "check" ? <Button type="button" variant="outline" className="min-h-11"
                  disabled={busy || checked} aria-label={"Devolver " + labels.name} onClick={() => change("return", [row])}>Devolver</Button>
                  : (!preparingRow || preparingRow.canCorrect) && <Button type="button" variant="outline" className="min-h-11" data-pending-adjust
                    disabled={busy} onClick={() => change("adjust", [row])}>Registrar ajuste</Button>}
              </div>
            </section>;
          })}
        </div>
      ))}
      {notice && <p role="status" className="text-sm text-green-800 dark:text-green-200">{notice}</p>}
      {error && <p role="alert" className="text-sm text-destructive">Não foi possível salvar. Confira a pendência e tente novamente.</p>}
    </OperationalDialog>
  );
}
