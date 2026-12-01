import { useRef, useState } from "react";
import { useQuery } from "convex/react";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import { ConvexError } from "convex/values";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, History, Plus } from "lucide-react";
import type * as StaffApi from "@/convex/operations/staffSchedules";
import { courierShiftNames, courierShifts } from "@/convex/operations/courierShiftHours";
import { dayMillis, scheduleDateEpoch, scheduledWindow, unitScheduleDay } from "@/convex/operations/courierScheduleRules";
import { staffCalendarDate, staffCalendarDates, staffNameMatches, type StaffShift } from "@/convex/operations/staffScheduleRules";
import { Button } from "@/components/ui/button";
import { catalogContactFieldClassName as field } from "@/pages/catalog/_components/CatalogContactFields";
import { OperationalDialog } from "../../_components/OperationalDialog";
import { clientRequestId, useClientRequests } from "../../../clientes/clientRequests";
import { roleLabel } from "./roleOptions";

type Api = ApiFromModules<{ staff: typeof StaffApi }>["staff"];
const staffListRef = makeFunctionReference<"query", Api["list"]["_args"], Api["list"]["_returnType"]>(
  "operations/staffSchedules:list",
);
const staffChangeRef = makeFunctionReference<"mutation", Api["change"]["_args"], Api["change"]["_returnType"]>(
  "operations/staffSchedules:change",
);
type Scope = { credential: string; unit: string };
type Data = Api["list"]["_returnType"];
type Person = Api["directory"]["_returnType"][number];
type Entry = Data["entries"][number];
type Change = Data["changes"][number];
type Source = Entry["source"];
type Mode = "week" | "month" | "history";
type Slot = { date: string; shift: StaffShift };
type Editor = Slot & {
  source: Source; current?: Entry;
  occupied: Entry["id"][];
  expectedRevision: string;
};

const weekdayLabel = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" });
const dayLabel = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
const monthLabel = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
const hourLabel = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Manaus" });
const auditDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Manaus" });
const shiftLabel = (shift: StaffShift) => shift === "custom" ? "Outros horários" : courierShiftNames[shift];
const sourceLabel = { staff: "Equipe da loja", delivery: "Entregas" } as const;
function boundaries(mode: Mode, date: string, today: string) {
  const stamp = scheduleDateEpoch(date);
  if (mode === "week") {
    const weekday = (new Date(stamp).getUTCDay() + 6) % 7;
    const monday = stamp - weekday * dayMillis;
    return { from: staffCalendarDate(monday), to: staffCalendarDate(monday + 6 * dayMillis) };
  }
  const start = new Date(stamp);
  const from = staffCalendarDate(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
  const end = staffCalendarDate(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0));
  const yesterday = staffCalendarDate(scheduleDateEpoch(today) - dayMillis);
  return { from, to: mode === "history" && end > yesterday ? yesterday : end };
}

function hoursLabel({ startAt, endAt }: Pick<Entry, "startAt" | "endAt">) {
  const start = unitScheduleDay(startAt);
  const end = unitScheduleDay(endAt);
  const suffix = start === end ? "" : ` · ${dayLabel.format(scheduleDateEpoch(end))}`;
  return `${hourLabel.format(startAt)}–${hourLabel.format(endAt)}${suffix}`;
}

export default function StaffSchedule({ scope, directory, query, role, operatorId }: {
  scope: Scope; directory?: Person[]; query: string; role: string; operatorId?: Entry["id"];
}) {
  const today = unitScheduleDay(Date.now());
  const [mode, setMode] = useState<Mode>("week");
  const [anchor, setAnchor] = useState(today);
  const [openDate, setOpenDate] = useState<string | null>(today);
  const [shiftFilter, setShiftFilter] = useState<StaffShift | "">("");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [audit, setAudit] = useState<Slot | null>(null);
  const [feedback, setFeedback] = useState("");
  const range = boundaries(mode, anchor, today);
  const dates = staffCalendarDates(range.from, range.to);
  const data = useQuery(staffListRef, dates.length ? { ...scope, ...range } : "skip");
  const people = new Map(directory?.map(person => [person.id, person]));
  const modeButtons = [["week", "Semana"], ["month", "Mês"], ["history", "Histórico"]] as const;
  const currentMonth = today.slice(0, 7);

  function selectMode(next: Mode) {
    setMode(next);
    const date = next === "history" ? staffCalendarDate(scheduleDateEpoch(today) - dayMillis) : today;
    setAnchor(date);
    setOpenDate(date);
  }

  function navigate(direction: number) {
    const date = new Date(scheduleDateEpoch(anchor));
    const next = mode === "week" ? date.getTime() + direction * 7 * dayMillis
      : Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + direction, 1);
    const nextDate = staffCalendarDate(next);
    if (mode === "history" && nextDate.slice(0, 7) > currentMonth) return;
    setAnchor(nextDate);
    setOpenDate(nextDate);
  }

  function viewMatches(entry: Entry) {
    if (operatorId) return entry.id === operatorId;
    const person = people.get(entry.id);
    return staffNameMatches(query, entry.name, person?.code) &&
      (!role || person?.role === role || person?.functions.some(fn => fn === role) || role === "delivery" && entry.source === "delivery");
  }

  function openEditor(slot: Slot, source: Source, group: Entry[], changes: Change[], current?: Entry) {
    if (!data) return;
    setFeedback("");
    setEditor({
      ...slot, source, current, occupied: group.map(row => row.id),
      expectedRevision: JSON.stringify([changes.at(-1)?.id ?? "", data.version]),
    });
  }

  return (
    <section aria-label="Escala de colaboradores" className="space-y-3">
      <div role="group" aria-label="Visão da escala" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
        {modeButtons.map(([key, label]) => (
          <Button key={key} type="button" variant={mode === key ? "default" : "ghost"} className="min-h-11"
            aria-pressed={mode === key} onClick={() => selectMode(key)}>{label}</Button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="min-w-0 font-semibold">Referência
          <input className={`mt-1 min-w-0 ${field}`} type={mode === "week" ? "date" : "month"}
            value={mode === "week" ? anchor : anchor.slice(0, 7)} max={mode === "history" ? currentMonth : undefined}
            onChange={event => {
              const value = event.target.value;
              if (!value || mode === "history" && value > currentMonth) return;
              const date = mode === "week" ? value : value + "-01";
              setAnchor(date);
              setOpenDate(date);
            }} />
        </label>
        <label className="min-w-0 font-semibold">Turno
          <select className={`mt-1 ${field}`} value={shiftFilter} onChange={event => setShiftFilter(event.target.value as StaffShift | "")}>
            <option value="">Todos</option>
            {courierShifts.map(shift => <option key={shift} value={shift}>{shiftLabel(shift)}</option>)}
            <option value="custom">Outros horários</option>
          </select>
        </label>
      </div>
      <div className="flex items-center justify-between gap-2">
        <Button variant="outline" type="button" className="min-h-11" aria-label="Período anterior" onClick={() => navigate(-1)}><ChevronLeft /></Button>
        <p className="min-w-0 text-center font-semibold capitalize">
          {mode === "week" ? `${dayLabel.format(scheduleDateEpoch(range.from))} a ${dayLabel.format(scheduleDateEpoch(range.to))}`
            : monthLabel.format(scheduleDateEpoch(anchor))}
        </p>
        <Button variant="outline" type="button" className="min-h-11" aria-label="Próximo período"
          disabled={mode === "history" && anchor.slice(0, 7) >= currentMonth} onClick={() => navigate(1)}><ChevronRight /></Button>
      </div>
      <p role="status" className={feedback ? "font-semibold text-primary" : "sr-only"}>{feedback}</p>
      {!dates.length ? <p>Sem dias anteriores neste mês.</p>
        : !data ? <p role="status">Carregando escala…</p> : (
          <ol className="space-y-2">
            {dates.map(date => {
              const entries = data.entries.filter(row => row.date === date);
              const visible = entries.filter(row => (!shiftFilter || row.shift === shiftFilter) && viewMatches(row));
              const changes = data.changes.filter(row => row.date === date);
              const standard: StaffShift[] = [...courierShifts];
              const shifts = entries.some(row => row.shift === "custom") || changes.some(row => row.shift === "custom")
                ? [...standard, "custom" as const] : standard;
              const shown = shifts.filter(shift => !shiftFilter || shiftFilter === shift);
              const count = new Set(visible.map(row => row.id)).size;
              const expanded = openDate === date;
              return (
                <li key={date} className="min-w-0 rounded-xl border border-border bg-card">
                  <Button variant="ghost" className="h-auto min-h-11 w-full justify-between whitespace-normal px-3 text-left"
                    aria-expanded={expanded} aria-controls={`staff-day-${date}`} onClick={() => setOpenDate(expanded ? null : date)}>
                    <span className="min-w-0 capitalize">{weekdayLabel.format(scheduleDateEpoch(date))} · {dayLabel.format(scheduleDateEpoch(date))}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{count} {count === 1 ? "pessoa" : "pessoas"}</span>
                    <ChevronDown className={expanded ? "rotate-180" : undefined} />
                  </Button>
                  <div id={`staff-day-${date}`} hidden={!expanded}>
                    {expanded && (shown.length ? shown.map(shift => {
                      const slot = { date, shift };
                      const slotEntries = entries.filter(row => row.shift === shift);
                      const slotChanges = changes.filter(row => row.shift === shift);
                      return (
                        <section key={shift} aria-label={shiftLabel(shift)} className="space-y-1 border-t border-border px-3 py-2">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <h3 className="font-bold">{shiftLabel(shift)}</h3>
                              {shift !== "custom" && <p className="text-xs text-muted-foreground">{hoursLabel(scheduledWindow(date, data.hours[shift]))}</p>}
                            </div>
                            {slotChanges.length > 0 && (
                              <Button variant="outline" type="button" className="min-h-11 min-w-11"
                                aria-label={`Abrir alterações de ${shiftLabel(shift)} em ${dayLabel.format(scheduleDateEpoch(date))}`}
                                onClick={() => setAudit(slot)}><History /></Button>
                            )}
                          </div>
                          {(["staff", "delivery"] as const).filter(source => shift !== "custom" || source === "delivery").map(source => {
                            const group = slotEntries.filter(row => row.source === source);
                            const matches = group.filter(viewMatches);
                            const distinct = [...new Map(matches.map(entry => [entry.id, entry])).values()];
                            return (
                              <div key={source} className="space-y-1 border-t border-border/60 pt-1">
                                <div className="flex items-center justify-between gap-1">
                                  <p className="text-sm font-semibold">{sourceLabel[source]}</p>
                                  <Button variant="ghost" size="sm" className="min-h-11"
                                    aria-label={`Adicionar em ${sourceLabel[source]} · ${shiftLabel(shift)}`}
                                    onClick={() => openEditor(slot, source, group, slotChanges)}><Plus /> Adicionar</Button>
                                </div>
                                {matches.length === 0 && <p className="text-sm text-muted-foreground">{group.length ? "Sem colaboradores nos filtros." : "Sem colaboradores"}</p>}
                                {distinct.map(entry => (
                                  <div key={entry.id} className="flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                      <p className="break-words font-medium">{entry.name}</p>
                                      <p className="text-xs text-muted-foreground">
                                        {matches.filter(row => row.id === entry.id).map(hoursLabel).join(" · ")}
                                      </p>
                                    </div>
                                    <Button variant="outline" type="button" className="min-h-11 shrink-0"
                                      aria-label={`Trocar ${entry.name} em ${sourceLabel[source]} · ${shiftLabel(shift)}`}
                                      onClick={() => openEditor(slot, source, group, slotChanges, entry)}>Trocar</Button>
                                  </div>
                                ))}
                              </div>
                            );
                          })}
                        </section>
                      );
                    }) : <p className="px-3 py-2">Sem horários neste filtro.</p>)}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      {editor && <ScheduleEditor {...{ scope, editor, directory }} onClose={() => setEditor(null)}
        onSaved={() => {
          setEditor(null);
          setFeedback("Alteração registrada na escala.");
        }} />}
      {audit && <ScheduleAudit slot={audit} changes={(data?.changes ?? [])
        .filter(row => row.date === audit.date && row.shift === audit.shift).slice().reverse()}
        onClose={() => setAudit(null)} />}
    </section>
  );
}

function ScheduleEditor({ scope, editor, directory, onClose, onSaved }: {
  scope: Scope; editor: Editor; directory?: Person[]; onClose: () => void; onSaved: () => void;
}) {
  const [personId, setPersonId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  const attempt = useRef<{ person: string; id: string } | undefined>(undefined);
  const http = useClientRequests();
  const choices = (directory ?? []).filter(person => person.active && !editor.occupied.includes(person.id) &&
    (editor.source !== "delivery" || person.delivery));
  const selected = choices.find(person => person.id === personId);

  async function save() {
    if (!selected || locked.current) return;
    if (attempt.current?.person !== selected.id) attempt.current = { person: selected.id, id: clientRequestId() };
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      const { date, shift, source, current, expectedRevision } = editor;
      await http.mutation(staffChangeRef, {
        ...scope, date, shift, source, addId: selected.id, ...(current ? { removeId: current.id } : {}),
        expectedRevision, operationId: attempt.current.id,
      });
      onSaved();
    } catch (cause) {
      setError(cause instanceof ConvexError && cause.data === "dispatch_conflict"
        ? "A escala mudou. Feche e abra este turno para revisar."
        : "Não foi possível salvar. Confira o colaborador e tente novamente.");
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  return (
    <OperationalDialog open title={editor.current ? `Trocar ${editor.current.name}` : "Adicionar colaborador"}
      subtitle={`${dayLabel.format(scheduleDateEpoch(editor.date))} · ${shiftLabel(editor.shift)} · ${sourceLabel[editor.source]}`}
      busy={busy} onClose={onClose}
      footer={<Button variant="orderPrimary" className="w-full" disabled={!selected || busy} onClick={() => void save()}>
        {busy ? "Salvando…" : "Salvar só neste dia"}
      </Button>}>
      <label className="block font-semibold">Colaborador
        <select disabled={busy} className={`mt-1 ${field}`} value={personId} onChange={event => setPersonId(event.target.value)}>
          <option value="">Selecionar</option>
          {choices.map(person => <option key={person.id} value={person.id}>{person.name} · {roleLabel(person.role)}</option>)}
        </select>
      </label>
      {directory && !choices.length && <p className="mt-2">Nenhum outro colaborador elegível neste turno.</p>}
      {editor.date < unitScheduleDay(Date.now()) && <p className="mt-2 text-sm text-muted-foreground">Ajuste de data passada. A alteração integra o histórico.</p>}
      {error && <p className="mt-2" role="alert">{error}</p>}
    </OperationalDialog>
  );
}

function ScheduleAudit({ slot, changes, onClose }: { slot: Slot; changes: Change[]; onClose: () => void }) {
  return (
    <OperationalDialog open title="Alterações do turno" onClose={onClose}
      subtitle={`${dayLabel.format(scheduleDateEpoch(slot.date))} · ${shiftLabel(slot.shift)}`}>
      <ol className="space-y-3">
        {changes.map(change => (
          <li key={change.id} className="space-y-2 border-b border-border pb-2">
            <p className="flex items-center gap-2 font-semibold"><CalendarDays className="size-4" aria-hidden="true" />{sourceLabel[change.source]}</p>
            <p>{change.actor} · {auditDate.format(change.at)}</p>
            <dl className="space-y-2">
              {([["Antes", change.before], ["Depois", change.after]] as const).map(([label, rows]) => (
                <div key={label}><dt className="font-semibold">{label}</dt>
                  <dd>{rows.length ? rows.map(row => `${row.name} · ${hoursLabel(row)}`).join(", ") : "Sem colaboradores"}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ol>
    </OperationalDialog>
  );
}
