import { useRef, useState } from "react";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import { ConvexError } from "convex/values";
import { Button } from "@/components/ui/button";
import { isPinInput, maxPinDigits } from "@/convex/auth/pinFormat";
import { scheduledWindow, unitScheduleDay } from "@/convex/operations/courierScheduleRules";
import { courierShiftNames, courierShifts } from "@/convex/operations/courierShiftHours";
import { staffFunctionLabel, type StaffAssignmentRef, type StaffShift } from "@/convex/operations/staffScheduleRules";
import { functionRoles, type FunctionRole } from "@/convex/production/functions";
import type * as StaffApi from "@/convex/operations/staffSchedules";
import type * as AgendaApi from "@/convex/agenda/staffScheduleMedia";
import { catalogContactFieldClassName as field } from "@/pages/catalog/_components/CatalogContactFields";
import { clientRequestId, useClientRequests } from "@/pages/clientes/clientRequests";
import { chatContentType } from "@/pages/chat/api";
import { ReasonMediaComposer } from "@/pages/operations/ReasonMedia";
import { reasonFileKind, type ReasonDraft } from "@/pages/operations/reasonMediaApi";
import { OperationalDialog } from "../../_components/OperationalDialog";
import { operationalUnitLabel } from "../../_lib/unitLabel";

type Api = ApiFromModules<{ staff: typeof StaffApi }>["staff"];
type Agenda = ApiFromModules<{ agenda: typeof AgendaApi }>["agenda"];
const changeRef = makeFunctionReference<"mutation", Api["change"]["_args"], Api["change"]["_returnType"]>("operations/staffSchedules:change");
const sendRef = makeFunctionReference<"mutation", Agenda["send"]["_args"], Agenda["send"]["_returnType"]>("agenda/staffScheduleMedia:send");
const uploadRef = makeFunctionReference<"mutation", Agenda["prepareUpload"]["_args"], Agenda["prepareUpload"]["_returnType"]>("agenda/staffScheduleMedia:prepareUpload");
export const staffAgendaDetailsRef = makeFunctionReference<"query", Agenda["details"]["_args"], Agenda["details"]["_returnType"]>("agenda/staffScheduleMedia:details");
export type StaffScope = { credential: string; unit: string };
export type StaffScheduleData = Api["list"]["_returnType"];
export type StaffPerson = Api["directory"]["_returnType"][number];
export type StaffEntry = StaffScheduleData["entries"][number];
export const staffShiftLabel = (shift: StaffShift) => shift === "custom" ? "Outros horários" : courierShiftNames[shift];
const timeFormatter = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Manaus", hourCycle: "h23" });
const dateLabel = (date: string) => date.split("-").reverse().join("/");
export const assignmentLabel = (row: Pick<StaffEntry, "function" | "startAt" | "endAt">) =>
  staffFunctionLabel(row.function) + " · " + timeFormatter.format(row.startAt) + "–" + timeFormatter.format(row.endAt) +
  (unitScheduleDay(row.startAt) !== unitScheduleDay(row.endAt) ? " do dia seguinte" : "");

function assignmentRef({ id, date, shift, source, function: role, startAt, endAt }: StaffEntry): StaffAssignmentRef {
  return { id, date, shift, source, ...(role ? { function: role } : {}), startAt, endAt };
}
function describeFailure(cause: unknown) {
  if (cause instanceof ConvexError) {
    if (cause.data === "dispatch_conflict") return "A escala mudou. Feche e abra a ficha para revisar.";
    if (cause.data === "staff_schedule_closed") return "Este mês está encerrado. Consulte o Histórico.";
  }
  return "Não foi possível concluir. Confira os dados e tente novamente.";
}
function SlotPicker({ rows, index, select, disabled }: {
  rows: StaffEntry[]; index: number; select: (next: number) => void; disabled: boolean;
}) {
  return <label className="block font-semibold">Função e horário
    <select className={`mt-1 ${field}`} value={index} disabled={disabled} onChange={e => select(Number(e.target.value))}>
      {rows.map((row, i) => <option key={i} value={i}>{assignmentLabel(row)}</option>)}
    </select>
  </label>;
}
export type StaffEditor = { kind: "add" | "conciliate" | "replace" | "remove"; date: string; shift: StaffShift; rows: StaffEntry[] };

export function StaffScheduleEditor({ scope, editor, data, directory, today, preferredId, onClose, onSaved }: {
  scope: StaffScope; editor: StaffEditor; data: StaffScheduleData; directory?: StaffPerson[]; today: string;
  preferredId?: StaffEntry["id"]; onClose: () => void; onSaved: (message: string) => void;
}) {
  const http = useClientRequests();
  const [snapshot] = useState(data);
  const initialShift = editor.shift === "custom" ? "morning" : editor.shift;
  const initialHours = snapshot.hours[initialShift];
  const [shift, setShift] = useState<StaffShift>(editor.shift);
  const [start, setStart] = useState(initialHours.start);
  const [end, setEnd] = useState(initialHours.end);
  const [role, setRole] = useState<FunctionRole | "">("");
  const fixedPerson = editor.kind === "conciliate" ? editor.rows[0]?.id : undefined;
  const [person, setPerson] = useState<string>(fixedPerson ?? (editor.kind === "add" ? preferredId ?? "" : ""));
  const [index, setIndex] = useState(0);
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const attempt = useRef<{ key: string; id: string }>(null);
  const modifying = editor.kind === "replace" || editor.kind === "remove";
  const selected = modifying ? editor.rows[index] : undefined;
  const source = selected?.source ?? (role === "delivery" ? "delivery" : "staff");
  const choices = (directory ?? []).filter(row => row.active && row.id !== selected?.id && (source !== "delivery" || row.delivery));
  const choice = choices.find(row => row.id === person);
  const functions = functionRoles.filter(fn => shift !== "custom" || fn === "delivery");
  const canSave = modifying ? Boolean(selected && (editor.kind === "remove" || choice)) : Boolean(choice && role && start && end && start !== end);
  const retroactive = editor.date < today;
  const title = { add: "Escalar colaborador", conciliate: "Conciliar função", replace: "Trocar colaborador", remove: "Remover da escala" }[editor.kind];

  async function save() {
    if (!canSave || inFlight.current) return;
    setError("");
    if (retroactive && !confirmPin) { setConfirmPin(true); return; }
    if (retroactive && !isPinInput(pin)) return;
    const selectedShift = selected?.shift ?? shift;
    let assignment: Api["change"]["_args"]["assignment"];
    if (!modifying && role) {
      const { startAt, endAt } = scheduledWindow(editor.date, { start, end });
      assignment = { function: role, startAt, endAt };
    }
    const prev = snapshot.changes.filter(row => row.date === editor.date && row.shift === selectedShift).at(-1)?.id ?? "";
    const args = {
      ...scope, date: editor.date, shift: selectedShift, source, expectedRevision: JSON.stringify([prev, snapshot.version]),
      ...(editor.kind !== "remove" && choice ? { addId: choice.id } : {}),
      ...(selected ? { removeId: selected.id, selected: { startAt: selected.startAt, endAt: selected.endAt,
        ...(selected.function ? { function: selected.function } : {}) } } : {}),
      ...(assignment ? { assignment } : {}),
    };
    const key = JSON.stringify(args);
    if (attempt.current?.key !== key) attempt.current = { key, id: clientRequestId() };
    inFlight.current = true;
    setBusy(true);
    try {
      const saved = await http.mutation(changeRef, { ...args, operationId: attempt.current.id, ...(retroactive ? { pin } : {}) });
      setPin("");
      if (!saved) { setError("PIN inválido ou limite de tentativas atingido."); return; }
      onSaved(retroactive ? "Ajuste retroativo autorizado e salvo." : {
        add: "Colaborador escalado.", conciliate: "Função conciliada.", replace: "Troca registrada.", remove: "Função removida da escala.",
      }[editor.kind]);
    } catch (cause) {
      setError(describeFailure(cause));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const setDefaultHours = (next: StaffShift) => {
    setShift(next);
    if (next === "custom") return;
    setStart(snapshot.hours[next].start);
    setEnd(snapshot.hours[next].end);
  };
  return <OperationalDialog open title={confirmPin ? "Autorizar ajuste retroativo" : title}
    subtitle={dateLabel(editor.date) + " · " + staffShiftLabel(shift)} busy={busy} onClose={onClose}
    footer={<Button type="button" variant="orderPrimary" className="w-full"
      disabled={!canSave || busy || confirmPin && !isPinInput(pin)} onClick={() => void save()}>
      {busy ? "Salvando…" : confirmPin ? "Autorizar e salvar" : editor.kind === "remove" ? "Remover função" : "Salvar"}
    </Button>}>
    <div className="space-y-3">
      {confirmPin ? <>
        <p>Confirme com o PIN do Dono ou Gerente conectado.</p>
        <label className="block font-semibold">PIN
          <input className={`mt-1 ${field}`} type="password" inputMode="numeric" autoComplete="off"
            maxLength={maxPinDigits} value={pin} disabled={busy} onChange={e => setPin(e.target.value.replace(/\D/g, ""))} />
        </label>
        <Button type="button" variant="outline" disabled={busy} onClick={() => { setConfirmPin(false); setPin(""); setError(""); }}>Voltar</Button>
      </> : <>
        {selected && <SlotPicker rows={editor.rows} index={index} disabled={busy} select={next => { setIndex(next); setPerson(""); }} />}
        {(editor.kind === "add" || editor.kind === "replace") && <label className="block font-semibold">
          {modifying ? "Quem vai assumir" : "Colaborador"}
          <select className={`mt-1 ${field}`} value={choice?.id ?? ""} disabled={busy} onChange={e => setPerson(e.target.value)}>
            <option value="">Selecionar</option>
            {choices.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select>
        </label>}
        {fixedPerson && <p className="font-semibold">{editor.rows[0].name}</p>}
        {!modifying && <>
          {editor.kind === "add" && <label className="block font-semibold">Turno
            <select className={`mt-1 ${field}`} value={shift} onChange={e => setDefaultHours(e.target.value as StaffShift)} disabled={busy}>
              {courierShifts.map(key => <option key={key} value={key}>{staffShiftLabel(key)}</option>)}
              {shift === "custom" && <option value="custom">{staffShiftLabel("custom")}</option>}
            </select>
          </label>}
          <label className="block font-semibold">Função
            <select className={`mt-1 ${field}`} value={role} onChange={e => setRole(e.target.value as FunctionRole)} disabled={busy}>
              <option value="">Selecionar</option>
              {functions.filter(fn => fn !== "delivery" || !fixedPerson || directory?.some(row => row.id === fixedPerson && row.delivery))
                .map(fn => <option key={fn} value={fn}>{staffFunctionLabel(fn)}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="min-w-0 font-semibold">Início<input type="time" className={`mt-1 ${field}`} value={start} disabled={busy} onChange={e => setStart(e.target.value)} /></label>
            <label className="min-w-0 font-semibold">Fim<input type="time" className={`mt-1 ${field}`} value={end} disabled={busy} onChange={e => setEnd(e.target.value)} /></label>
          </div>
          {end < start && <p className="text-sm text-muted-foreground">Termina no dia seguinte.</p>}
        </>}
        {selected && editor.kind === "remove" && <p>Retirar {selected.name} desta função e horário?</p>}
        {retroactive && <p className="text-sm font-semibold">Ajuste retroativo · requer PIN</p>}
      </>}
      {error && <p role="alert">{error}</p>}
    </div>
  </OperationalDialog>;
}

const routines: readonly string[] = ["Conferir pedidos da rotina", "Organizar a área de trabalho", "Conferir estoque e insumos", "Outra tarefa"];
type AgendaAttachment = Agenda["send"]["_args"]["attachments"][number];

export function StaffScheduleCommunication({ scope, kind, rows, onClose, onSaved }: {
  scope: StaffScope; kind: "task" | "media"; rows: StaffEntry[]; onClose: () => void; onSaved: (message: string) => void;
}) {
  const http = useClientRequests();
  const [index, setIndex] = useState(0);
  const [routine, setRoutine] = useState("");
  const [time, setTime] = useState(timeFormatter.format(rows[0].startAt));
  const [text, setText] = useState("");
  const [mediaKind, setMediaKind] = useState<"guidance" | "correction">("guidance");
  const [priority, setPriority] = useState<"info" | "attention" | "critical">("info");
  const [files, setFiles] = useState<ReasonDraft[]>([]);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const saving = useRef(false);
  const attempt = useRef<{ key: string; id: string; attachments: Map<string, AgendaAttachment> }>(null);
  const row = rows[index];
  const task = kind === "task";
  const selectedText = task && routine !== "Outra tarefa" ? routine : text.trim();
  async function send() {
    if (saving.current || recording || (!selectedText && !files.length)) return;
    const request = {
      ...scope, slot: assignmentRef(row), kind: task ? "task" as const : mediaKind,
      text: selectedText, ...(task ? { time } : {}), priority,
    };
    const key = JSON.stringify([request, files.map(file => file.key)]);
    if (attempt.current?.key !== key) attempt.current = { key, id: clientRequestId(), attachments: new Map() };
    const active = attempt.current;
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      const attachments: AgendaAttachment[] = [];
      for (const draft of files) {
        let attachment = active.attachments.get(draft.key);
        if (!attachment) {
          const mediaType = reasonFileKind(draft.file);
          if (!mediaType) throw new Error("Formato inválido");
          const contentType = chatContentType(draft.file.type);
          const hash = await crypto.subtle.digest("SHA-256", await draft.file.arrayBuffer());
          const sha256 = btoa(String.fromCharCode(...new Uint8Array(hash)));
          const { uploadId, url } = await http.mutation(uploadRef, {
            ...scope, slot: request.slot, operationId: active.id, kind: mediaType,
            fileName: draft.file.name, contentType, size: draft.file.size,
            sha256, ...(draft.durationMs !== undefined ? { durationMs: draft.durationMs } : {}),
          });
          const response = await fetch(url, { method: "POST", body: draft.file, headers: { "Content-Type": contentType } });
          if (!response.ok) throw new Error("Não foi possível enviar o anexo");
          const uploaded = await response.json() as { storageId?: AgendaAttachment["storageId"] };
          if (!uploaded.storageId) throw new Error("Não foi possível enviar o anexo");
          attachment = { uploadId, storageId: uploaded.storageId };
          active.attachments.set(draft.key, attachment);
        }
        attachments.push(attachment);
      }
      await http.mutation(sendRef, { ...request, operationId: active.id, attachments });
      onSaved(task ? "Tarefa criada na Agenda." : mediaKind === "correction" ? "Correção enviada pela Agenda." : "Orientação enviada pela Agenda.");
    } catch (cause) {
      if (cause instanceof ConvexError && cause.data === "staff_agenda_invalid_media") attempt.current = null;
      setError(describeFailure(cause));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  return <OperationalDialog open title={task ? "Solicitar tarefa" : "Enviar correção ou orientação"}
    subtitle={row.name + " · " + operationalUnitLabel(scope.unit) + " · " + dateLabel(row.date) + " · " + staffShiftLabel(row.shift)}
    onClose={onClose} busy={busy || recording}
    footer={<Button type="button" variant="orderPrimary" className="w-full" onClick={() => void send()}
      disabled={busy || recording || (!selectedText && !files.length)}>
      {busy ? "Enviando…" : task ? "Criar tarefa na Agenda" : "Enviar"}
    </Button>}>
    <div className="space-y-3">
      <SlotPicker rows={rows} index={index} disabled={busy || recording} select={next => { setIndex(next); setTime(timeFormatter.format(rows[next].startAt)); }} />
      {task ? <>
        <label className="block font-semibold">Tarefa da rotina
          <select className={`mt-1 ${field}`} value={routine} disabled={busy} onChange={e => setRoutine(e.target.value)}>
            <option value="">Selecionar</option>
            {routines.map(name => <option key={name}>{name}</option>)}
          </select>
        </label>
        {routine === "Outra tarefa" && <label className="block font-semibold">Tarefa
          <input className={`mt-1 ${field}`} value={text} maxLength={300} disabled={busy} onChange={e => setText(e.target.value)} />
        </label>}
        <div className="grid grid-cols-2 gap-2">
          <label className="min-w-0 font-semibold">Horário<input type="time" className={`mt-1 ${field}`} value={time} disabled={busy} onChange={e => setTime(e.target.value)} /></label>
          <label className="min-w-0 font-semibold">Prioridade
            <select className={`mt-1 ${field}`} value={priority} disabled={busy} onChange={e => setPriority(e.target.value as typeof priority)}>
              <option value="info">Normal</option><option value="attention">Atenção</option><option value="critical">Urgente</option>
            </select>
          </label>
        </div>
      </> : <>
        <label className="block font-semibold">Tipo
          <select className={`mt-1 ${field}`} value={mediaKind} disabled={busy || recording} onChange={e => setMediaKind(e.target.value as typeof mediaKind)}>
            <option value="guidance">Orientação</option><option value="correction">Correção</option>
          </select>
        </label>
        <label className="block font-semibold">Mensagem
          <textarea className={`mt-1 ${field}`} rows={3} value={text} maxLength={2000} disabled={busy} onChange={e => setText(e.target.value)} />
        </label>
        <ReasonMediaComposer files={files} onChange={setFiles} onRecordingChange={setRecording} disabled={busy} />
      </>}
      {error && <p role="alert">{error}</p>}
    </div>
  </OperationalDialog>;
}
