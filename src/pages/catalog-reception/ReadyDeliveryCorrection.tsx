import { useId, useRef, useState, type FormEvent } from "react";
import { useQuery } from "convex/react";
import { makeFunctionReference, type ApiFromModules, type FunctionArgs } from "convex/server";
import { Flag, Plus, TriangleAlert } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { PendingEntry } from "@/convex/administration/pendingQueue";
import { readyDeliveryBag, readyDeliveryProblems, type ReadyDeliveryProblemCode } from "@/convex/operations/conferenceCorrectionContracts";
import { operationalReasonLabel } from "@/convex/operations/reasonMediaContracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/providers/operationToast";
import { CatalogChoiceMarker } from "../catalog/_components/CatalogChoicePrimitives";
import { formatItemQuantity } from "../catalog/_components/catalogQuantityPresentation";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { DeliveryActionButton } from "../operations/DeliveryActionButton";
import { pendingCheckbox, pendingControl, usePendingActionNotice } from "../operations/PendingActionNotice";
import { ReasonMediaComposer, ReasonMediaList } from "../operations/ReasonMedia";
import { useReasonMedia } from "../operations/useReasonMedia";
import { GuideWaiting } from "../operations/OperationalGuide";

type FulfillmentApi = ApiFromModules<{ fulfillment: typeof import("@/convex/operations/fulfillment") }>["fulfillment"];
type ReviewArgs = FunctionArgs<FulfillmentApi["reviewReadyDeliveryCorrection"]>;
type BatchArgs = FunctionArgs<FulfillmentApi["confirmReadyDeliveryCorrections"]>;
type ReportArgs = FunctionArgs<FulfillmentApi["reportReadyDeliveryProblem"]>;
type Target = BatchArgs["marked"][number];
const review = makeFunctionReference<"mutation", ReviewArgs, { version: number }>("operations/fulfillment:reviewReadyDeliveryCorrection");
const confirm = makeFunctionReference<"mutation", BatchArgs, { count: number }>("operations/fulfillment:confirmReadyDeliveryCorrections");
const report = makeFunctionReference<"mutation", ReportArgs, { version: number }>("operations/fulfillment:reportReadyDeliveryProblem");
const groups = [
  { label: "Embalagem e identificação", codes: ["package", "label"] },
  { label: "Itens e quantidades", codes: ["missing", "wrong", "quantity"] },
  { label: "Preparo e personalização", codes: ["removal", "extra", "prep"] },
] as const;
type Row = {
  id: string;
  title: string;
  item: string;
  reason?: string;
  check: string;
  responsible: string;
  state: "open" | "awaiting" | "returned" | "confirmed";
  selectionProof: string;
  target: Target;
  attachments?: PendingEntry["attachmentIds"];
};

function labelForLegacyProblem(reason: string) {
  const match = Object.values(readyDeliveryProblems).find((definition) => definition.title === reason);
  return match?.check ?? "Correção do problema conferida";
}

function legacyReasonText(text: string) {
  const reason = text.trim();
  return reason && !/^(?:Preparar novamente|Motivo em áudio)$/iu.test(reason) ? reason : undefined;
}

export function ReadyProblemFlag() {
  return (
    <span className="relative inline-flex size-5 shrink-0" aria-hidden="true">
      <Flag className="size-5" />
      <Plus className="absolute -top-1.5 -right-1.5 size-3.5 rounded-sm bg-[#fffdfa] stroke-[2.5] dark:bg-card" />
    </span>
  );
}

export function ReadyDeliveryCorrection({ scope, entry, entries = [], order, orderNumber, startInReport = false, onClose }: {
  scope: { credential: string; unit: string };
  entry?: PendingEntry;
  entries?: PendingEntry[];
  order: BasketOrder;
  orderNumber?: string;
  startInReport?: boolean;
  onClose: () => void;
}) {
  const reasonIdPrefix = useId();
  const pendingNotice = usePendingActionNotice();
  const conference = useQuery(api.operations.fulfillment.detail, { ...scope, order });
  const pendingEntries = entry ? [entry, ...entries] : entries;
  const hasTask = pendingEntries.some((item) => item.source === "correction" && item.key.split(":").length === 2);
  const tasks = useQuery(api.operations.fulfillment.correctionTaskList, hasTask ? { ...scope, order } : "skip");
  const transport = useClientRequests();
  const flight = useRef(false);
  const operation = useRef<{ key: string; id: string }>(null);
  const [busy, setBusy] = useState(false);
  const [reporting, setReporting] = useState(startInReport);
  const media = useReasonMedia(reporting ? {
    ...scope, order, mode: "separacao", purpose: "report", readyDeliveryReport: true,
  } : null);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [finished, setFinished] = useState<Record<string, Row>>({});
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [code, setCode] = useState<ReadyDeliveryProblemCode>("package");
  const [targetKey, setTargetKey] = useState("");
  const [quantityText, setQuantity] = useState("");
  const [detail, setDetail] = useState("");
  const [recipient, setRecipient] = useState("");
  const rows: Row[] = [];
  const scopeArgs = { ...scope, order };
  const conferenceFingerprint = conference?.reviewFingerprint;
  // A returned occurrence can advance the order version before the query catches up.
  const conferenceVersion = Object.values(finished).reduce((version, row) =>
    row.state === "returned" && row.target.correction.kind === "conference" &&
      row.target.expectedFingerprint === conferenceFingerprint
      ? Math.max(version, row.target.expectedVersion)
      : version, conference?.version ?? 0);

  for (const issue of conference?.corrections ?? []) {
    const id = `correction:${conference!.id}:${issue.id}`;
    const pending = pendingEntries.find((value) => value.key === id || value.key.split(":").slice(2).join(":") === issue.id);
    if (!pending && !issue.visible && !(conference?.canAct && issue.readyProblem)) continue;
    const problem = issue.readyProblem;
    const definition = problem ? readyDeliveryProblems[problem.code] : undefined;
    const item = conference!.items.find((value) => value.key === issue.itemKey);
    const quantity = problem?.quantity ?? item?.quantity;
    const checkable = problem ? issue.ready && conference!.canAct : issue.canCorrect && !issue.canAuthorize;
    const storedReason = issue.reason?.trim() || pending?.correctionReason?.trim() || "";
    const title = definition?.title ?? operationalReasonLabel(storedReason || pending?.note || "");
    rows.push({
      id, title,
      item: quantity === undefined ? issue.itemName : `${item?.name ?? issue.itemName} · ${formatItemQuantity(quantity, item?.saleUnit)}`,
      reason: problem ? problem.detail?.trim() : legacyReasonText(storedReason),
      check: problem?.code === "removal" && problem.detail ? `${problem.detail} · conferido` : definition?.check ?? labelForLegacyProblem(title),
      responsible: [pending?.responsibleSectorLabel ?? issue.label, pending?.responsibleName ?? issue.recipient?.name].filter(Boolean).join(" · "),
      state: checkable ? "open" : problem?.returned ? "returned" : issue.ready && !problem ? "confirmed" : "awaiting",
      selectionProof: JSON.stringify([
        conferenceFingerprint, issue.itemKey, issue.reason, issue.reported, issue.corrected,
        issue.authorized, issue.recipient, problem, issue.attachmentIds,
      ]),
      target: { correction: { kind: "conference", id: issue.id }, expectedVersion: conferenceVersion, expectedFingerprint: conference!.reviewFingerprint },
      attachments: issue.attachmentIds,
    });
  }
  for (const task of tasks?.page ?? []) {
    if (!(task.canCorrect || task.canReceive) || task.exchangeInput) continue;
    const id = `correction:${task._id}`;
    const pending = pendingEntries.find((item) => item.key === id);
    if (!pending) continue;
    const title = operationalReasonLabel(task.reason);
    rows.push({
      id, title, reason: legacyReasonText(task.reason), check: labelForLegacyProblem(title),
      item: `${task.replacementItemName ?? task.itemName} · ${formatItemQuantity(task.quantity, task.saleUnit)}`,
      responsible: [pending?.responsibleSectorLabel, pending?.responsibleName].filter(Boolean).join(" · "),
      state: "open", attachments: task.attachmentIds,
      selectionProof: JSON.stringify([task.version, task.fingerprint, task.canReceive]),
      target: { correction: { kind: "task", id: task._id, stage: task.canReceive ? "receipt" : "execution" }, expectedVersion: task.version, expectedFingerprint: task.fingerprint },
    });
  }
  const visibleRows = [
    ...rows.map((row) => {
      const saved = finished[row.id];
      return saved && saved.target.expectedVersion >= row.target.expectedVersion ? saved : row;
    }),
    ...Object.values(finished).filter((saved) => !rows.some((row) => row.id === saved.id)),
  ];
  const openRows = visibleRows.filter((row) => row.state === "open");
  const marked = openRows.filter((row) => marks[row.id] === row.selectionProof);
  const items = conference?.items ?? [];
  const canReport = Boolean(conference?.canAct && items.length);
  const item = items.find((value) => value.key === targetKey) ?? items[0];
  const definition = readyDeliveryProblems[code];
  const bag = targetKey === readyDeliveryBag && definition.bag;
  const weight = item?.saleUnit === "kg";
  const defaultQuantity = item ? (weight ? item.quantity : 1) : 1;
  const options = conference?.problemItems?.find((value) => value.key === item?.key)
    ?.recipientOptions.filter((value) => value.target === definition.target) ?? [];
  const recipientId = options.length > 1 ? options.find((value) => value.id === recipient)?.id : options[0]?.id;
  const control = "w-full min-w-0 rounded-md border border-border bg-background px-2 text-base";

  async function save<T>(payload: object, apply: (id: string) => Promise<T>, applyResult: (result: T) => void) {
    if (flight.current) return;
    const key = JSON.stringify(payload);
    if (operation.current?.key !== key) operation.current = { key, id: clientRequestId() };
    flight.current = true;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      applyResult(await apply(operation.current.id));
      operation.current = null;
    } catch (failure) {
      const message = String(failure);
      setError(message.includes("correction_recipient_unavailable")
        ? "O setor ainda não tem um responsável disponível para esta correção."
        : "Não foi possível registrar. Confira as pendências antes de tentar novamente.");
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }

  function saveMarked() {
    if (!marked.length) return;
    const payload = { ...scopeArgs, marked: marked.map((row) => row.target) };
    void save(payload, (operationId) => transport.mutation(confirm, { ...payload, operationId }), ({ count }) => {
      toast.success(count === 1 ? "Correção confirmada com sucesso." : `${count} correções confirmadas com sucesso.`);
      onClose();
    });
  }
  function returnRow(row: Row) {
    if (row.state !== "open" || marks[row.id] === row.selectionProof) return;
    const payload = { ...scopeArgs, ...row.target, decision: "return" as const };
    void save(payload, (operationId) => transport.mutation(review, { ...payload, operationId }), ({ version }) => {
      setFinished((current) => ({ ...current, [row.id]: { ...row, state: "returned", target: { ...row.target, expectedVersion: version } } }));
      setMarks((current) => {
        const next = { ...current };
        delete next[row.id];
        return next;
      });
      if (!row.responsible) setNotice("Pendência devolvida ao responsável.");
    });
  }
  function register(event: FormEvent) {
    event.preventDefault();
    if (!conference || !canReport || media.recording || (!bag && !item) || (options.length > 1 && !recipientId)) return;
    const payload = {
      ...scopeArgs, code, itemKey: bag ? readyDeliveryBag : item!.key,
      ...(!bag && item ? { quantity: Number(quantityText || defaultQuantity) } : {}),
      ...(detail.trim() ? { detail: detail.trim() } : {}),
      ...(recipientId ? { recipientId } : {}),
      expectedVersion: conferenceVersion, expectedFingerprint: conference.reviewFingerprint,
    };
    const draftKeys = media.drafts.map((draft) => draft.key);
    void save({ ...payload, draftKeys }, async (operationId) => {
      const attachmentIds = await media.upload();
      return transport.mutation(report, {
        ...payload, ...(attachmentIds.length ? { attachmentIds } : {}), operationId,
      });
    }, () => {
      media.committed();
      if (startInReport) {
        toast.success("Problema registrado.");
        onClose();
      } else {
        setReporting(false);
        setNotice("Problema registrado.");
      }
    });
  }
  function closeReport() {
    media.reset();
    setError("");
    if (startInReport) onClose();
    else setReporting(false);
  }
  function openReport() {
    setCode("package");
    setTargetKey(items[0]?.key ?? "");
    setQuantity("");
    setRecipient("");
    setDetail("");
    setNotice("");
    setError("");
    setReporting(true);
  }

  const loading = conference === undefined || (hasTask && tasks === undefined);
  const number = orderNumber ?? entry?.orderNumber ?? conference?.number;
  const count = openRows.length ? `${marked.length} de ${openRows.length} marcadas` : "Sem correções para conferir";
  const waiting = !openRows.length ? visibleRows.find((row) => row.state === "awaiting" || row.state === "returned") : undefined;
  return (
    <OperationalDialog
      open
      abovePage
      compact
      title={reporting ? "Registrar problema" : "Conferir correções"}
      subtitle={
        <span className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-xs">
          {number && <span className="whitespace-nowrap">Pedido #{number.replace(/^#/, "")}</span>}
          {!reporting && !loading && (
            <span className="whitespace-nowrap font-normal text-muted-foreground" data-ready-correction-count aria-live="polite">
              {number && <span className="mr-1.5" aria-hidden="true">·</span>}
              {count}
            </span>
          )}
        </span>
      }
      headerActions={!reporting && !loading && canReport && (
        <Button type="button" variant="ghost" size="icon" className="relative size-11 rounded-full text-[#8b3e23] dark:text-[#f3b393]"
          aria-label="Registrar problema" title="Registrar problema" onClick={openReport}>
          <ReadyProblemFlag />
        </Button>
      )}
      onClose={onClose}
      busy={busy || media.recording}
      footer={!reporting && !loading && (
        <div className="space-y-2">
          {visibleRows.length > 0 && visibleRows.every((row) => row.state === "confirmed") &&
            <p className="text-xs text-muted-foreground">Próximo passo · Conferência final</p>}
          <DeliveryActionButton type="button" tone="completed" disabled={busy || !visibleRows.length}
            data-operational-guide-unit={scope.unit} data-operational-guide-step={marked.length ? 20 : undefined}
            aria-disabled={!marked.length || undefined} onClick={(event) => {
              if (marked.length) return saveMarked();
              const dialog = event.currentTarget.closest("[role='dialog']");
              if (openRows.length) {
                pendingNotice.show("Confira o item e marque a correção.", () => pendingControl(dialog, pendingCheckbox));
              } else {
                const pending = visibleRows.find((row) => row.state === "awaiting" || row.state === "returned");
                if (pending) pendingNotice.show("Aguarde a correção do item.", undefined, pending.responsible || "Setor da correção");
              }
            }}
            className="disabled:!bg-[#ebede5] disabled:!text-[#565b4e] dark:disabled:!bg-[#3a4236] dark:disabled:!text-[#c9cebf] aria-disabled:!bg-[#ebede5] aria-disabled:!text-[#565b4e] dark:aria-disabled:!bg-[#3a4236] dark:aria-disabled:!text-[#c9cebf]">
            Confirmar correções ({marked.length})
          </DeliveryActionButton>
        </div>
      )}
    >
      {pendingNotice.node}
      {!reporting && !loading && waiting && <GuideWaiting unit={scope.unit}
        responsible={waiting.responsible || "Setor da correção"}
        action={`A sequência depende de corrigir ${waiting.item}.`} />}
      <div className="min-w-0 space-y-3">
        {loading ? <p role="status">{reporting ? "Carregando pedido…" : "Carregando correções…"}</p> : reporting && !canReport ? (
          <p role="status">Registro disponível para o responsável pela conferência do pedido.</p>
        ) : reporting ? (
          <form onSubmit={register} className="space-y-2.5 text-sm">
            <label className="grid gap-1">
              Problema
              <select className={`min-h-11 ${control}`} disabled={busy} value={code} onChange={(event) => {
                setCode(event.target.value as ReadyDeliveryProblemCode);
                setRecipient("");
              }}>
                {groups.map((group) => <optgroup key={group.label} label={group.label}>
                  {group.codes.map((choice) => <option key={choice} value={choice}>{readyDeliveryProblems[choice].title}</option>)}
                </optgroup>)}
                <option value="other">Outro problema</option>
              </select>
            </label>
            <label className="grid gap-1">
              Onde ocorreu
              <select className={`min-h-11 ${control}`} disabled={busy} value={bag ? readyDeliveryBag : item?.key ?? ""} onChange={(event) => {
                setTargetKey(event.target.value);
                setQuantity("");
                setRecipient("");
              }}>
                {items.map((value) => <option key={value.key} value={value.key}>{value.name} · {formatItemQuantity(value.quantity, value.saleUnit)}</option>)}
                {definition.bag && <option value={readyDeliveryBag}>Pedido inteiro · sacola de entrega</option>}
              </select>
            </label>
            {!bag && item && (weight || item.quantity > 1) && <label className="grid gap-1">
              {weight ? "Quantidade afetada (kg)" : "Unidades afetadas"}
              <Input type="number" min={weight ? 0.001 : 1} max={item.quantity} step={weight ? 0.001 : 1} disabled={busy}
                value={quantityText || defaultQuantity} required onChange={(event) => setQuantity(event.target.value)} />
            </label>}
            <label className="grid gap-1">
              {definition.detail ? "O que precisa ser corrigido" : "Detalhe do problema (opcional)"}
              <Input disabled={busy} value={detail} required={definition.detail} maxLength={72} onChange={(event) => setDetail(event.target.value)} />
            </label>
            <div className="space-y-1 border-t border-border pt-2">
              <p className="font-semibold">Mídias do problema</p>
              <ReasonMediaComposer files={media.drafts} onChange={media.changeDrafts}
                onRecordingChange={media.setRecording} disabled={busy} />
            </div>
            {options.length > 1 ? <label className="grid gap-1">
              Responsável
              <select className={`min-h-11 ${control}`} disabled={busy} required value={recipient} onChange={(event) => setRecipient(event.target.value)}>
                <option value="">Selecione o responsável</option>
                {options.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
              </select>
            </label> : <p className="text-xs text-muted-foreground">
              Responsável · {options[0]?.name ?? (definition.target === "cozinha" ? "Cozinha" : "Separação/embalo")}
            </p>}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button type="button" variant="outline" className="min-h-11" disabled={busy || media.recording} onClick={closeReport}>Voltar</Button>
              <DeliveryActionButton type="submit" tone="completed" disabled={busy || media.recording || (!bag && !item)}>Registrar problema</DeliveryActionButton>
            </div>
          </form>
        ) : (
            <div className="divide-y divide-border">
              {visibleRows.map((row) => {
                const checked = marks[row.id] === row.selectionProof;
                const status = { open: "", awaiting: "Aguardando correção", confirmed: "Confirmada", returned: row.responsible ? "" : "Devolvida" }[row.state];
                const titleIsReason = row.reason === row.title;
                const mediaOnly = !row.reason && Boolean(row.attachments?.length);
                const reasonId = row.reason || mediaOnly ? `${reasonIdPrefix}-${row.id}` : undefined;
                const heading = (
                  <h3 className="flex min-w-0 items-start gap-1.5 break-words text-sm font-bold text-[#8b3e23] dark:text-[#f3b393]">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span className="min-w-0">{row.title}</span>
                  </h3>
                );
                return <section key={row.id} className="min-w-0 space-y-1 py-2 first:pt-0 last:pb-0">
                  {(!titleIsReason || status) && <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                    {!titleIsReason && heading}
                    {status && <span className={`text-xs ${row.state === "confirmed" ? "text-green-800 dark:text-green-200" : "text-[#8b3e23] dark:text-[#f3b393]"}`}>{status}</span>}
                  </div>}
                  <p className="break-words text-xs text-muted-foreground">{row.item}</p>
                  {reasonId && <div className="min-w-0 space-y-1 rounded-lg border-s-2 border-[#8b3e23] bg-[#fff1e8] px-3 py-2 dark:border-[#f3b393] dark:bg-[var(--surface-expanded)]">
                    <div id={reasonId} className="min-w-0 space-y-1">
                      <p className="text-xs font-semibold text-[#8b3e23] dark:text-[#f3b393]">Motivo registrado</p>
                      {titleIsReason ? heading : <p className="break-words text-sm">{row.reason || "Motivo em texto indisponível."}</p>}
                    </div>
                    <ReasonMediaList ids={row.attachments} openLabel={mediaOnly ? "Abrir anexo do motivo" : undefined}
                      scope={{ ...scope, order, mode: "separacao", purpose: row.target.correction.kind === "conference" ? "report" : "correction_task" }} />
                  </div>}
                  {row.state === "open" && <button type="button" role="checkbox" aria-checked={checked}
                    data-operational-guide-unit={scope.unit} data-operational-guide-step={!checked ? 10 : undefined}
                    aria-label={`${row.check} · ${row.item}`} aria-describedby={reasonId} disabled={busy}
                    onClick={() => setMarks((current) => ({ ...current, [row.id]: checked ? "" : row.selectionProof }))}
                    className="flex min-h-11 w-full items-center gap-2 text-left text-sm font-semibold">
                    <CatalogChoiceMarker active={checked} disabled={busy} emphasis />
                    <span className="min-w-0 break-words">{row.check}</span>
                  </button>}
                  {row.state !== "confirmed" && <div className="flex flex-wrap items-center justify-between gap-2">
                    {row.responsible && <p className="text-xs text-muted-foreground" aria-live="polite">{row.state === "returned" ? "Devolvida para " : ""}{row.responsible}</p>}
                    {row.state === "open" && <Button type="button" variant="outline" className="min-h-11 disabled:bg-muted" disabled={busy || checked}
                      aria-label={`Devolver ${row.title} · ${row.item}`} onClick={() => returnRow(row)}>Devolver</Button>}
                  </div>}
                </section>;
              })}
            </div>
        )}
        {notice && <p role="status" className="text-xs text-green-800 dark:text-green-200">{notice}</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
    </OperationalDialog>
  );
}
