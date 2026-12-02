import {
  CalendarPlus,
  Check,
  ChevronRight,
  Settings2,
  Wallet,
} from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { useQuery } from "convex/react";
import { toast } from "@/components/providers/operationToast";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useOperatorAccess } from "@/auth/sessionCredential";
import {
  CatalogChoiceMarker,
  catalogPanelTitleClassName,
  catalogSectionTitleClassName,
  catalogProductDescriptionToneClassName,
} from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { cn } from "@/lib/utils";
import { agendaDate, type AgendaView } from "../_lib/agenda";
import { OperationalDialog } from "./OperationalDialog";
import { ClientReceivables } from "../../operations/ClientReceivables";
import { clientReceivableScope } from "../../operations/clientFinanceReferences";
import { useOperationalDraft } from "../../venda/_components/useSaleDraft";
import type { InterfaceScale } from "./InterfaceScalePopover";
import { assignmentLabel, staffAgendaDetailsRef, staffShiftLabel } from "../usuarios/_components/StaffScheduleActions";

export type TodayAgendaItem = {
  _id: Id<"tarefasAgenda">;
  titulo: string;
  dataReferencia: string;
  horario: string;
  prioridade: "info" | "attention" | "important" | "critical";
  status: string;
  responsavelId: Id<"operators">;
  responsavelNome: string;
  criadoPorNome: string;
  criadaEm: string;
  atualizadaEm: string;
  version: number;
  clientCollectionId?: Id<"clientRegistrations">;
  scheduleLinked?: true;
};
export type AgendaInput = {
  titulo: string;
  dataReferencia: string;
  horario: string;
  responsavelId: Id<"operators">;
  prioridade: "info" | "attention" | "critical";
  operationId: string;
};
type Collaborator = {
  _id: Id<"operators">;
  operatorId: string;
  name: string;
  role: string;
};
type Props = {
  items: TodayAgendaItem[];
  loading?: boolean;
  collaborators?: Collaborator[];
  currentOperatorName?: string;
  currentOperatorId?: Id<"operators">;
  canCreateForOthers?: boolean;
  unit: string;
  view: AgendaView;
  full?: boolean;
  className?: string;
  scale?: InterfaceScale;
  onConfigure: () => void;
  onViewFullAgenda?: () => void;
  onCreateAgenda: (input: AgendaInput) => Promise<void>;
  onUpdateAgenda: (
    input: AgendaInput & {
      taskId: Id<"tarefasAgenda">;
      expectedVersion: number;
    },
  ) => Promise<void>;
  onCompleteAgenda: (input: {
    taskId: Id<"tarefasAgenda">;
    expectedVersion: number;
    operationId: string;
  }) => Promise<void>;
  onNext?: () => void;
  onPrevious?: () => void;
  hasNext?: boolean;
  hasPrevious?: boolean;
};
const inputClass =
  "mt-1 min-h-11 w-full rounded-[12px] border border-[#ddd6ca] bg-white px-3 py-2 text-inherit outline-none focus:ring-2 focus:ring-[#f04a2a]/25 dark:border-white/15 dark:bg-[#24241f]";
const buttonClass =
  "min-h-11 rounded-[12px] px-3 py-2 font-bold disabled:opacity-45";
const priorityLabels = {
  info: "Info",
  attention: "Atenção",
  important: "Importante",
  critical: "Crítica",
};
const statusLabels: Record<string, string> = {
  pendente: "Pendente",
  em_andamento: "Em andamento",
  concluida: "Concluída",
  cancelada: "Cancelada",
  atrasada: "Atrasada",
};
function timestamp(value: string | number) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Manaus",
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function ScheduledTaskDetails({ credential, unit, taskId }: { credential: string; unit: string; taskId: Id<"tarefasAgenda"> }) {
  const details = useQuery(staffAgendaDetailsRef, { credential, unit, taskId });
  if (!details) return details === undefined ? <p role="status">Carregando detalhes da escala…</p> : null;
  const { slot, message, attachments } = details;
  return <section aria-label="Escala vinculada" className="space-y-2">
    <p className="font-semibold">{slot.date.split("-").reverse().join("/")} · {staffShiftLabel(slot.shift)} · {assignmentLabel(slot)}</p>
    {message && <p className="whitespace-pre-wrap break-words">{message}</p>}
    {attachments.length > 0 && <ul className="space-y-2">
      {attachments.map(file => <li key={file.id} className="min-w-0 break-words">
        {!file.url ? <span>{file.name} · Arquivo indisponível</span>
          : file.kind === "audio" ? <><span>{file.name}</span><audio controls preload="none" aria-label={file.name} src={file.url} className="w-full" /></>
          : file.kind === "video" ? <><span>{file.name}</span><video controls preload="none" aria-label={file.name} src={file.url} className="max-h-64 w-full" /></>
          : <a href={file.url} target="_blank" rel="noreferrer" className="font-semibold underline">{file.name}</a>}
      </li>)}
    </ul>}
  </section>;
}

type AgendaDraft = {
  task: Pick<TodayAgendaItem, "_id" | "version"> | null;
  titulo: string;
  date: string;
  time: string;
  owner: string;
  priority: "info" | "attention" | "critical";
  attemptId?: string;
};

export default function TodayAgendaCard(props: Props) {
  const { credential, operator } = useOperatorAccess();
  const receivableScope = clientReceivableScope(
    credential,
    operator,
    props.unit,
  );
  const [accountsClient, setAccountsClient] =
    useState<Id<"clientRegistrations"> | null>(null);
  const [form, setForm] = useState<AgendaDraft | null>(null);
  const draft = useOperationalDraft<AgendaDraft>(props.unit, operator?.operatorId ?? props.currentOperatorId ?? "", "agenda", "formulario");
  const [confirmed, setConfirmed] = useState(false);
  const currentTask = form?.task && props.items.find(item => item._id === form.task?._id);
  const [serverConflict, setServerConflict] = useState(false);
  const conflict = serverConflict || Boolean(currentTask && currentTask.version !== form?.task?.version);
  const [selected, setSelected] = useState<TodayAgendaItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [historyCursors, setHistoryCursors] = useState<(string | null)[]>([
    null,
  ]);
  const operation = useRef<{ fingerprint: string; id: string } | null>(null);
  const history = useQuery(
    api.agenda.operational.history,
    credential && selected
      ? {
          credential,
          unit: props.unit,
          taskId: selected._id,
          paginationOpts: {
            cursor: historyCursors.at(-1) ?? null,
            numItems: 10,
          },
        }
      : "skip",
  );
  const visible = props.full ? props.items : props.items.slice(0, 3);
  const pending = props.items.filter(
    (item) => !["concluida", "cancelada"].includes(item.status),
  ).length;
  const startForm = (task: TodayAgendaItem | null) => {
    setSelected(null);
    setError(null);
    operation.current = null;
    setConfirmed(false);
    setServerConflict(false);
    if (draft.record && draft.record.value.task?._id === task?._id) {
      setForm(draft.record.value);
      return;
    }
    setForm({
      task: task ? { _id: task._id, version: task.version } : null,
      titulo: task?.titulo ?? "",
      date: task?.dataReferencia ?? agendaDate(),
      time: task?.horario ?? "",
      owner: task?.responsavelId ?? props.currentOperatorId ?? "",
      priority:
        task?.prioridade === "important"
          ? "attention"
          : (task?.prioridade ?? "info"),
    });
  };
  function editForm(next: AgendaDraft) {
    const value = { ...next, attemptId: undefined };
    setForm(value);
    draft.save(value, String(value.task?.version ?? "novo"));
  }
  const operationId = (fingerprint: string) => {
    if (operation.current?.fingerprint !== fingerprint)
      operation.current = { fingerprint, id: crypto.randomUUID() };
    return operation.current.id;
  };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form || saving || (conflict && !form.attemptId) || !form.owner || !form.titulo.trim()) return;
    const data = {
      titulo: form.titulo,
      dataReferencia: form.date,
      horario: form.time,
      responsavelId: form.owner as Id<"operators">,
      prioridade: form.priority,
    };
    const operationIdValue = form.attemptId ?? operationId(
      JSON.stringify({
        ...data,
        task: form.task?._id,
        version: form.task?.version,
      }),
    );
    setSaving(true);
    setError(null);
    const submitted = { ...form, attemptId: operationIdValue };
    setForm(submitted);
    try {
      await draft.save(submitted, String(form.task?.version ?? "novo"), operationIdValue).saved;
      if (form.task)
        await props.onUpdateAgenda({
          ...data,
          taskId: form.task._id,
          expectedVersion: form.task.version,
          operationId: operationIdValue,
        });
      else
        await props.onCreateAgenda({ ...data, operationId: operationIdValue });
      await draft.clear(operationIdValue);
      toast.success("Compromisso salvo.");
      setConfirmed(true);
      setForm(null);
    } catch (cause) {
      const data = (cause as { data?: { code?: string } })?.data;
      const message =
        data?.code === "VERSION_CONFLICT"
          ? "Compromisso alterado. Revise antes de salvar."
          : "Não foi possível salvar o compromisso.";
      setError(message);
      if (data?.code === "VERSION_CONFLICT") {
        setServerConflict(true);
      }
      if (data?.code) editForm(form);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };
  const complete = async () => {
    if (!selected || saving) return;
    setSaving(true);
    setError(null);
    try {
      await props.onCompleteAgenda({
        taskId: selected._id,
        expectedVersion: selected.version,
        operationId: operationId(
          JSON.stringify({
            id: selected._id,
            version: selected.version,
            complete: true,
          }),
        ),
      });
      toast.success("Compromisso concluído.");
      setSelected(null);
    } catch {
      setError("Não foi possível salvar o compromisso.");
    } finally {
      setSaving(false);
    }
  };
  return (
    <section
      aria-label="Agenda"
      className={cn(
        "rounded-[14px] border border-[#e6dfd5] bg-white p-4 dark:border-white/10 dark:bg-[#181816]",
        props.className,
      )}
    >
      {confirmed && !form && <p role="status" className="mb-2 text-sm text-muted-foreground">Confirmado no servidor</p>}
      {!form && draft.record && <Button type="button" variant="outline" className="mb-2" onClick={() => {
        setError(null);
        setServerConflict(false);
        setConfirmed(false);
        setForm(draft.record!.value);
      }}>Retomar rascunho da Agenda</Button>}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-1">
        <div>
          {!props.full && (
            <h2 className={catalogPanelTitleClassName}>Agenda</h2>
          )}
          <p className={catalogProductDescriptionToneClassName}>
            {
              { today: "Hoje", week: "Semana", month: "Mensal" }[
                props.view.period
              ]
            }{" "}
            · {props.view.scope === "unit" ? "Equipe" : "Para mim"}
          </p>
        </div>
        <div className="flex shrink-0">
          <button
            type="button"
            className="flex h-11 w-11 items-center justify-center rounded-[10px] hover:bg-[#515735]/10"
            aria-label="Configurar Agenda"
            onClick={props.onConfigure}
          >
            <Settings2 className="h-5 w-5" />
          </button>
          <button
            type="button"
            className="flex h-11 w-11 items-center justify-center rounded-[10px] hover:bg-[#515735]/10"
            aria-label="Criar agenda"
            disabled={!props.currentOperatorId || !props.collaborators}
            onClick={() => startForm(null)}
          >
            <CalendarPlus className="h-5 w-5" />
          </button>
        </div>
      </div>
      {props.loading ? (
        <p role="status" className={catalogProductDescriptionToneClassName}>
          Carregando…
        </p>
      ) : visible.length === 0 ? (
        <p className={catalogProductDescriptionToneClassName}>
          Agenda livre neste período.
        </p>
      ) : (
        <ul className="divide-y divide-[#e6dfd5] dark:divide-white/10">
          {visible.map((item) => (
            <li key={item._id}>
              <button
                type="button"
                className="flex min-h-11 w-full items-start gap-3 py-3 text-left"
                onClick={() => {
                  setSelected(item);
                  setHistoryCursors([null]);
                  setError(null);
                  operation.current = null;
                }}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                    item.status === "concluida"
                      ? "text-[#515735]"
                      : item.prioridade === "critical" ||
                          item.status === "atrasada"
                        ? "bg-red-600/10 text-red-600"
                        : "bg-[#515735]/10 text-[#515735] dark:text-[#d8d1c5]",
                  )}
                >
                  {item.status === "concluida" ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <span className="h-2 w-2 rounded-full bg-current" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-bold">
                    {item.titulo}
                  </span>
                  <span
                    className={cn(
                      "block break-words",
                      catalogProductDescriptionToneClassName,
                    )}
                  >
                    {item.responsavelNome} · {priorityLabels[item.prioridade]} ·{" "}
                    {statusLabels[item.status] ?? item.status}
                  </span>
                </span>
                <span
                  className={cn(
                    "shrink-0 text-right tabular-nums",
                    catalogProductDescriptionToneClassName,
                  )}
                >
                  {props.view.period !== "today" && (
                    <span className="block">
                      {item.dataReferencia.slice(8)} /{" "}
                      {item.dataReferencia.slice(5, 7)}
                    </span>
                  )}
                  {item.horario || "--:--"}
                </span>
              </button>
              {receivableScope && item.clientCollectionId && (
                <Button
                  type="button"
                  variant="outline"
                  className="mb-3 h-auto min-h-11 max-w-full gap-2 text-left whitespace-normal"
                  onClick={() => setAccountsClient(item.clientCollectionId!)}
                >
                  <Wallet className="size-4 shrink-0" aria-hidden="true" />
                  Consultar contas do cliente
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!props.full && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#e6dfd5] pt-2 dark:border-white/10">
          <span className={catalogProductDescriptionToneClassName}>
            Pendências nesta página: {pending}
          </span>
          <button
            type="button"
            onClick={props.onViewFullAgenda}
            className={cn(
              buttonClass,
              "flex items-center gap-1 text-[#6c5f2b] dark:text-[#d8d1c5]",
            )}
          >
            Ver agenda completa
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
      {props.full && (props.hasPrevious || props.hasNext) && (
        <div className="mt-4 flex gap-2">
          <button
            className={cn(buttonClass, "bg-[#f1ecdf] dark:bg-[#27251f]")}
            disabled={!props.hasPrevious || props.loading}
            onClick={props.onPrevious}
          >
            Anterior
          </button>
          <button
            className={cn(buttonClass, "bg-[#f1ecdf] dark:bg-[#27251f]")}
            disabled={!props.hasNext || props.loading}
            onClick={props.onNext}
          >
            Próxima
          </button>
        </div>
      )}
      <OperationalDialog
        open={form !== null}
        title={form?.task ? "Ajustar compromisso" : "Criar agenda"}
        scale={props.scale}
        busy={saving}
        onClose={() => setForm(null)}
        footer={
          <button
            type="submit"
            form="agenda-task-form"
            className={cn(buttonClass, "w-full bg-[#f04a2a] text-white")}
            disabled={saving || (conflict && !form?.attemptId) || !form?.owner || !form?.titulo.trim()}
          >
            {saving ? "Salvando…" : "Salvar"}
          </button>
        }
      >
        {form && (
          <form id="agenda-task-form" onSubmit={save} className="space-y-4">
            {draft.status === "saved" && <p role="status" className="text-sm text-muted-foreground">Salvo neste aparelho</p>}
            {conflict && <div role="status" className="space-y-2">
              <p>O compromisso mudou. Seus dados digitados foram preservados.</p>
              {currentTask && currentTask.version !== form.task?.version && <Button type="button" variant="outline" disabled={saving} onClick={() => {
                setServerConflict(false);
                operation.current = null;
                editForm({ ...form, task: { _id: currentTask._id, version: currentTask.version } });
              }}>Revisar na versão atual</Button>}
            </div>}
            {form.attemptId && !saving && <p role="status" className="text-sm text-muted-foreground">Toque em Salvar para confirmar a tentativa anterior.</p>}
            <fieldset className="space-y-4" disabled={saving || Boolean(form.attemptId)}>
              <label className="block font-semibold">
                Compromisso *
                <textarea
                  required
                  autoFocus
                  maxLength={300}
                  value={form.titulo}
                  onChange={(event) =>
                    editForm({ ...form, titulo: event.target.value })
                  }
                  className={inputClass}
                  rows={2}
                />
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block min-w-0 font-semibold">
                  Data *
                  <input
                    type="date"
                    required
                    value={form.date}
                    onChange={(event) =>
                      editForm({ ...form, date: event.target.value })
                    }
                    className={cn(inputClass, "min-w-0")}
                  />
                </label>
                <label className="block min-w-0 font-semibold">
                  Horário
                  <input
                    type="time"
                    value={form.time}
                    onChange={(event) =>
                      editForm({ ...form, time: event.target.value })
                    }
                    className={cn(inputClass, "min-w-0")}
                  />
                </label>
              </div>
              <fieldset>
                <legend className={catalogSectionTitleClassName}>
                  Colaborador *
                </legend>
                <div
                  role="group"
                  aria-label="Colaborador"
                  className="mt-2 max-h-44 overflow-y-auto overscroll-contain rounded-[12px] border border-[#e6dfd5] dark:border-white/10"
                >
                  {(props.collaborators ?? []).map((person) => (
                    <button
                      type="button"
                      aria-pressed={form.owner === person._id}
                      key={person._id}
                      onClick={() => editForm({ ...form, owner: person._id })}
                      disabled={
                        !props.canCreateForOthers && person._id !== form.owner
                      }
                      className="flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left disabled:opacity-50"
                    >
                      <CatalogChoiceMarker active={form.owner === person._id} />
                      <span className="min-w-0 break-words">
                        {person.name} · {person.operatorId}
                        {person._id === props.currentOperatorId
                          ? " · Para mim"
                          : ""}
                      </span>
                    </button>
                  ))}
                </div>
                <p className={cn("mt-1", catalogProductDescriptionToneClassName)}>
                  {props.currentOperatorName}
                </p>
              </fieldset>
              <fieldset>
                <legend className={catalogSectionTitleClassName}>
                  Prioridade
                </legend>
                <div role="group" className="mt-1 flex flex-wrap gap-2">
                  {(["info", "attention", "critical"] as const).map(
                    (priority) => (
                      <button
                        type="button"
                        aria-pressed={form.priority === priority}
                        key={priority}
                        className="flex min-h-11 items-center gap-2 px-1"
                        onClick={() => editForm({ ...form, priority })}
                      >
                        <CatalogChoiceMarker
                          active={form.priority === priority}
                        />
                        {priorityLabels[priority]}
                      </button>
                    ),
                  )}
                </div>
              </fieldset>
            </fieldset>
            {error && (
              <p role="alert" className="text-red-700 dark:text-red-300">
                {error}
              </p>
            )}
          </form>
        )}
      </OperationalDialog>
      <OperationalDialog
        open={selected !== null}
        title="Compromisso"
        onClose={() => setSelected(null)}
        scale={props.scale}
        busy={saving}
        footer={
          selected && !["concluida", "cancelada"].includes(selected.status) ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                className={cn(buttonClass, "bg-[#f1ecdf] dark:bg-[#27251f]")}
                disabled={saving}
                onClick={() => startForm(selected)}
              >
                Ajustar
              </button>
              <button
                className={cn(buttonClass, "bg-[#f04a2a] text-white")}
                disabled={saving}
                onClick={complete}
              >
                {saving ? "Salvando…" : "Concluir"}
              </button>
            </div>
          ) : undefined
        }
      >
        {selected && (
          <>
            <h3 className={catalogSectionTitleClassName}>{selected.titulo}</h3>
            <dl className="space-y-2">
              <div>
                <dt className="font-semibold">Colaborador</dt>
                <dd className={catalogProductDescriptionToneClassName}>
                  {selected.responsavelNome}
                </dd>
              </div>
              <div>
                <dt className="font-semibold">Criado por</dt>
                <dd className={catalogProductDescriptionToneClassName}>
                  {selected.criadoPorNome} · {timestamp(selected.criadaEm)}
                </dd>
              </div>
              <div>
                <dt className="font-semibold">Data e horário</dt>
                <dd>
                  {selected.dataReferencia.split("-").reverse().join("/")} ·{" "}
                  {selected.horario || "--:--"}
                </dd>
              </div>
              <div>
                <dt className="font-semibold">Status</dt>
                <dd>
                  {statusLabels[selected.status] ?? selected.status} ·{" "}
                  {priorityLabels[selected.prioridade]}
                </dd>
              </div>
            </dl>
            {credential && selected.scheduleLinked && <ScheduledTaskDetails credential={credential} unit={props.unit} taskId={selected._id} />}
            {receivableScope && selected.clientCollectionId && (
              <Button
                type="button"
                variant="outline"
                className="h-auto min-h-11 max-w-full gap-2 text-left whitespace-normal"
                disabled={saving}
                onClick={() => setAccountsClient(selected.clientCollectionId!)}
              >
                <Wallet className="size-4 shrink-0" aria-hidden="true" />
                Consultar contas do cliente
              </Button>
            )}
            <h3 className={catalogSectionTitleClassName}>Histórico</h3>
            {history === undefined ? (
              <p role="status">Carregando…</p>
            ) : history.page.length === 0 ? (
              <p className={catalogProductDescriptionToneClassName}>
                Criado por {selected.criadoPorNome} ·{" "}
                {timestamp(selected.criadaEm)}
              </p>
            ) : (
              <ol className="space-y-3">
                {history.page.map((event) => (
                  <li
                    key={event.version}
                    className="rounded-[12px] border border-[#e6dfd5] p-3 dark:border-white/10"
                  >
                    <p className="font-bold">
                      {
                        {
                          created: "Criado",
                          updated: "Ajustado",
                          completed: "Concluído",
                        }[event.kind]
                      }{" "}
                      · {event.actorName}
                    </p>
                    <p className={catalogProductDescriptionToneClassName}>
                      {timestamp(event.timestamp)} · Versão {event.version}
                    </p>
                    <details className="mt-2">
                      <summary className="cursor-pointer">Ver registro</summary>
                      {[event.before, event.after]
                        .filter(Boolean)
                        .map((raw, index) => {
                          const data = JSON.parse(raw!) as TodayAgendaItem;
                          return (
                            <p key={index} className="mt-2 break-words">
                              {data.titulo} · {data.responsavelNome} ·{" "}
                              {data.dataReferencia} {data.horario} ·{" "}
                              {statusLabels[data.status] ?? data.status}
                            </p>
                          );
                        })}
                    </details>
                  </li>
                ))}
              </ol>
            )}
            {history && (
              <div className="flex gap-2">
                <button
                  className={buttonClass}
                  disabled={historyCursors.length < 2}
                  onClick={() => setHistoryCursors(historyCursors.slice(0, -1))}
                >
                  Anterior
                </button>
                <button
                  className={buttonClass}
                  disabled={history.isDone}
                  onClick={() =>
                    setHistoryCursors([
                      ...historyCursors,
                      history.continueCursor,
                    ])
                  }
                >
                  Próxima
                </button>
              </div>
            )}
            {error && (
              <p role="alert" className="text-red-700 dark:text-red-300">
                {error}
              </p>
            )}
          </>
        )}
      </OperationalDialog>
      {accountsClient && receivableScope && (
        <ClientReceivables
          scope={receivableScope}
          clientId={accountsClient}
          onClose={() => setAccountsClient(null)}
        />
      )}
    </section>
  );
}
