import { useId, useState, type ReactNode } from "react";
import { useQuery } from "convex/react";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import { ChevronDown, ChevronLeft, ChevronRight, Ellipsis, History, Lock, Plus, Settings2 } from "lucide-react";
import type * as StaffApi from "@/convex/operations/staffSchedules";
import { courierShifts } from "@/convex/operations/courierShiftHours";
import { dayMillis, scheduleDateEpoch, unitScheduleDay } from "@/convex/operations/courierScheduleRules";
import { staffCalendarDate, staffCalendarDates, staffNameMatches, type StaffShift } from "@/convex/operations/staffScheduleRules";
import { Button } from "@/components/ui/button";
import { catalogContactFieldClassName as field } from "@/pages/catalog/_components/CatalogContactFields";
import { OperationalDialog } from "../../_components/OperationalDialog";
import { OperationalMenuGroup } from "../../_components/OperationalMenuSection";
import { CorrectionCoverage } from "./CorrectionCoverage";
import {
  assignmentLabel, staffShiftLabel, StaffScheduleCommunication, StaffScheduleEditor,
  type StaffEditor, type StaffEntry, type StaffPerson, type StaffScheduleData, type StaffScope,
} from "./StaffScheduleActions";

type Api = ApiFromModules<{ staff: typeof StaffApi }>["staff"];
const listRef = makeFunctionReference<"query", Api["list"]["_args"], Api["list"]["_returnType"]>("operations/staffSchedules:list");
type Mode = "day" | "week" | "month" | "history";
type Slot = { date: string; shift: StaffShift };
type Change = StaffScheduleData["changes"][number];
const modes: readonly (readonly [Mode, string])[] = [["day", "Dia"], ["week", "Semana"], ["month", "Mês"], ["history", "Histórico"]];
const dayLabel = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
const weekday = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" });
const monthLabel = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
const auditDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Manaus" });
const dayText = (day: string) => dayLabel.format(scheduleDateEpoch(day));
const moveDay = (day: string, offset: number) => staffCalendarDate(scheduleDateEpoch(day) + offset * dayMillis);

function moveMonth(value: string, offset: number) {
  const date = new Date(scheduleDateEpoch(value));
  return staffCalendarDate(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1));
}
function boundaries(mode: Mode, date: string) {
  if (mode === "day") return { from: date, to: date };
  if (mode === "week") {
    const from = moveDay(date, -((new Date(scheduleDateEpoch(date)).getUTCDay() + 6) % 7));
    return { from, to: moveDay(from, 6) };
  }
  return { from: moveMonth(date, 0), to: moveDay(moveMonth(date, 1), -1) };
}
function groupPeople(entries: StaffEntry[]) {
  const groups = new Map<StaffEntry["id"], StaffEntry[]>();
  for (const entry of entries) {
    const group = groups.get(entry.id);
    if (group) group.push(entry);
    else groups.set(entry.id, [entry]);
  }
  return [...groups.values()].map(group => group.sort((a, b) => a.startAt - b.startAt))
    .sort((a, b) => a[0].startAt - b[0].startAt || a[0].name.localeCompare(b[0].name, "pt-BR"));
}

export default function StaffSchedule({ scope, directory, query = "", role = "", operatorId, unitControl }: {
  scope: StaffScope; directory?: StaffPerson[]; query?: string; role?: string; operatorId?: StaffEntry["id"]; unitControl?: ReactNode;
}) {
  const today = unitScheduleDay(Date.now());
  const currentMonth = today.slice(0, 7);
  const [mode, setMode] = useState<Mode>("day");
  const [anchor, setAnchor] = useState(today);
  const [expandedDays, setExpandedDays] = useState<Set<string>>(() => new Set());
  const [expandedTurns, setExpandedTurns] = useState<Record<string, boolean>>({});
  const [coverageOpen, setCoverageOpen] = useState(false);
  const [shiftFilter, setShiftFilter] = useState<StaffShift | "">("");
  const [search, setSearch] = useState("");
  const [editor, setEditor] = useState<StaffEditor | null>(null);
  const [communication, setCommunication] = useState<{ kind: "task" | "media"; rows: StaffEntry[] } | null>(null);
  const [openMenu, setOpenMenu] = useState<string>();
  const [audit, setAudit] = useState<Slot | null>(null);
  const [feedback, setFeedback] = useState("");
  const scheduleId = useId();
  const range = boundaries(mode, anchor);
  const dates = staffCalendarDates(range.from, range.to);
  const data = useQuery(listRef, { ...scope, ...range });
  const roster = data?.entries ?? [];
  const people = new Map(directory?.map(person => [person.id, person]));
  const pastMonth = moveMonth(today, -1);
  const isLocked = (date: string) => mode === "history" || date.slice(0, 7) < currentMonth;
  const locked = isLocked(anchor);
  const retroactive = !locked && anchor < today;

  function go(date: string, next: Mode = mode) {
    if (next === "history" && date.slice(0, 7) >= currentMonth) return;
    setAnchor(date);
    setMode(next);
    if (next === "week") setExpandedDays(new Set([date]));
    setOpenMenu(undefined);
    setFeedback("");
  }
  function selectMode(next: Mode) {
    if (next === "history") go(moveDay(moveMonth(today, 0), -1), next);
    else go(mode === "history" ? today : anchor, next);
  }
  const dateTitle = mode === "day" ? (anchor === today ? "Hoje · " : "") + dayText(anchor)
    : mode === "week" ? dayText(range.from) + " a " + dayText(range.to)
    : monthLabel.format(scheduleDateEpoch(anchor));
  const visible = (date: string) => roster.filter(row => {
    if (row.date !== date || shiftFilter && row.shift !== shiftFilter) return false;
    if (operatorId && row.id !== operatorId) return false;
    const person = people.get(row.id);
    return staffNameMatches(query, row.name, person?.code) &&
      staffNameMatches(search, row.name, person?.code) &&
      (!role || role === row.function || person?.role === role || person?.functions.some(fn => fn === role));
  });
  function navigate(direction: number) {
    go(mode === "day" ? moveDay(anchor, direction) : mode === "week" ? moveDay(anchor, direction * 7) : moveMonth(anchor, direction));
  }
  function saveNotice(message: string) {
    setEditor(null);
    setCommunication(null);
    setFeedback(message);
  }
  function openEditor(kind: StaffEditor["kind"], date: string, shift: StaffShift, rows: StaffEntry[] = []) {
    setOpenMenu(undefined);
    setFeedback("");
    setEditor({ kind, date, shift, rows });
  }
  function toggleDay(date: string, expanded: boolean) {
    setExpandedDays(previous => {
      const next = new Set(previous);
      if (expanded) next.delete(date);
      else next.add(date);
      return next;
    });
    if (!expanded) setAnchor(date);
    setOpenMenu(current => current?.startsWith(date + ":") ? undefined : current);
  }
  function renderDay(date: string, rows: StaffEntry[]) {
    const dayLocked = isLocked(date);
    const changes = data?.changes.filter(change => change.date === date) ?? [];
    const shifts: StaffShift[] = [...courierShifts];
    if (rows.some(row => row.shift === "custom") || changes.some(row => row.shift === "custom") || shiftFilter === "custom") shifts.push("custom");
    return shifts.filter(shift => !shiftFilter || shift === shiftFilter).map(shift => {
      const groups = groupPeople(rows.filter(row => row.shift === shift));
      const turn = date + ":" + shift;
      const panelId = scheduleId + "-" + date + "-" + shift;
      const collapsible = mode !== "history";
      const expanded = !collapsible || (expandedTurns[turn] ?? (mode === "day" || shiftFilter === shift));
      const title = <><span>{staffShiftLabel(shift)}</span> <span className="text-xs font-normal text-muted-foreground">· {groups.length} {groups.length === 1 ? "pessoa" : "pessoas"}</span></>;
      return <section key={shift} aria-label={staffShiftLabel(shift)} className="space-y-1">
        <div className="flex min-h-9 items-center justify-between gap-2">
          {collapsible ? <Button type="button" variant="ghost"
            className="h-auto min-h-11 min-w-0 flex-1 justify-between whitespace-normal px-2 text-left"
            aria-expanded={expanded} aria-controls={panelId}
            onClick={() => {
              setExpandedTurns(previous => ({ ...previous, [turn]: !expanded }));
              if (expanded) setOpenMenu(current => current?.startsWith(turn + ":") ? undefined : current);
            }}>
            <span className="min-w-0 font-bold">{title}</span>
            <ChevronDown aria-hidden="true" className={expanded ? "rotate-180" : undefined} />
          </Button> : <h3 className="font-bold">{title}</h3>}
          {changes.some(change => change.shift === shift) && <Button type="button" variant="ghost" size="icon" className="size-11"
            aria-label={"Abrir alterações de " + staffShiftLabel(shift) + " em " + dayText(date)}
            onClick={() => setAudit({ date, shift })}><History /></Button>}
        </div>
        <div id={panelId} hidden={!expanded} className="space-y-2">
        {expanded && !groups.length && <p className="text-sm text-muted-foreground">Sem colaboradores escalados.</p>}
        {expanded && groups.map(group => {
          const row = group[0];
          const key = turn + ":" + row.id;
          const menuOpen = openMenu === key;
          return <article key={key} aria-label={row.name} className="min-w-0 rounded-xl border border-border bg-card px-3 pb-3">
            <div className="flex min-h-11 items-center justify-between gap-2">
              <h4 className="min-w-0 break-words font-bold">{row.name}</h4>
              {!dayLocked && <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0"
                aria-label={"Ações de " + row.name} aria-expanded={menuOpen}
                onClick={() => setOpenMenu(menuOpen ? undefined : key)}><Ellipsis /></Button>}
            </div>
            <ul className="space-y-1 text-sm">
              {group.map(item => <li key={JSON.stringify([item.function, item.source, item.startAt, item.endAt])}>{assignmentLabel(item)}</li>)}
            </ul>
            {menuOpen && !dayLocked && <div aria-label={"Ações de " + row.name} role="group" className="mt-2 grid grid-cols-2 gap-1 border-t border-border pt-2">
              <Button type="button" variant="outline" className="h-auto min-h-11 px-1 text-xs whitespace-normal"
                onClick={() => openEditor("conciliate", date, shift, group)}><Plus />Conciliar função</Button>
              <Button type="button" variant="outline" className="min-h-11" onClick={() => openEditor("replace", date, shift, group)}>Trocar</Button>
              <Button type="button" variant="outline" className="min-h-11" onClick={() => openEditor("remove", date, shift, group)}>Remover</Button>
              <Button type="button" variant="outline" className="h-auto min-h-11 px-1 text-xs whitespace-normal"
                onClick={() => { setOpenMenu(undefined); setCommunication({ kind: "task", rows: group }); }}>Solicitar tarefa</Button>
              <Button type="button" variant="outline" className="col-span-2 h-auto min-h-11 whitespace-normal"
                onClick={() => { setOpenMenu(undefined); setCommunication({ kind: "media", rows: group }); }}>Enviar correção ou orientação</Button>
            </div>}
          </article>;
        })}
        </div>
      </section>;
    });
  }

  return <section aria-label="Escala de colaboradores" className="space-y-3">
    <h2 className="font-semibold capitalize" aria-live="polite">{dateTitle}</h2>
    <div className="rounded-xl border border-border bg-card">
      <OperationalMenuGroup title="Filtros e período">
        <div className="space-y-3 border-t border-border px-3 pb-3 pt-2">
          <div role="group" aria-label="Visão da escala" className="grid grid-cols-4 gap-1 rounded-xl bg-muted p-1">
            {modes.map(([key, label]) => <Button key={key} type="button" variant={mode === key ? "default" : "ghost"}
              className="min-h-11 min-w-0 px-0 text-xs sm:text-sm" aria-pressed={mode === key} onClick={() => selectMode(key)}>{label}</Button>)}
          </div>
          <label className="block min-w-0 font-semibold">Nome ou código
            <input type="search" className={`mt-1 ${field}`} placeholder="Buscar colaborador" value={search}
              onChange={event => setSearch(event.target.value)} />
          </label>
          <div className={unitControl ? "grid grid-cols-2 gap-2" : ""}>
            {unitControl}
            <label className="block min-w-0 font-semibold">Turno
              <select className={`mt-1 ${field}`} value={shiftFilter} onChange={event => setShiftFilter(event.target.value as StaffShift | "")}>
                <option value="">Todos</option>
                {courierShifts.map(shift => <option key={shift} value={shift}>{staffShiftLabel(shift)}</option>)}
                <option value="custom">Outros horários</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
            <Button variant="outline" type="button" className="min-h-11" aria-label="Período anterior" onClick={() => navigate(-1)}><ChevronLeft /></Button>
            <span className="min-w-0 text-center text-sm font-semibold capitalize">{dateTitle}</span>
            <Button variant="outline" type="button" className="min-h-11" aria-label="Próximo período"
              disabled={mode === "history" && anchor.slice(0, 7) >= pastMonth.slice(0, 7)} onClick={() => navigate(1)}><ChevronRight /></Button>
          </div>
        </div>
      </OperationalMenuGroup>
    </div>
    {locked ? <p className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-sm"><Lock size={16} /> Somente consulta · mês encerrado</p>
      : <>
        {retroactive && <p className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-sm font-semibold"><History size={16} /> Ajuste retroativo · requer PIN</p>}
      </>}
    <p role="status" className={feedback ? "font-semibold text-primary" : "sr-only"}>{feedback}</p>
    {!data ? <p role="status">Carregando escala…</p> : <>
      {mode === "week" && <ol className="space-y-2">
        {dates.map(date => {
          const rows = visible(date);
          const count = new Set(rows.map(row => row.id)).size;
          const expanded = expandedDays.has(date);
          const panelId = scheduleId + "-day-" + date;
          return <li key={date} className="rounded-xl border border-border bg-card">
            <Button variant="ghost" type="button" className="h-auto min-h-11 w-full justify-start whitespace-normal text-left aria-expanded:bg-muted"
              aria-expanded={expanded} aria-controls={panelId} onClick={() => toggleDay(date, expanded)}>
              <span className="capitalize">{weekday.format(scheduleDateEpoch(date))} · {dayText(date)}</span>
              <span className="ml-auto shrink-0 text-xs text-muted-foreground">{count} {count === 1 ? "pessoa" : "pessoas"}</span>
              <ChevronDown aria-hidden="true" className={expanded ? "rotate-180" : undefined} />
            </Button>
            <div id={panelId} hidden={!expanded} className={expanded ? "space-y-2 px-2 pb-2" : undefined}>
              {expanded && renderDay(date, rows)}
            </div>
          </li>;
        })}
      </ol>}
      {(mode === "month" || mode === "history") && <div className="grid grid-cols-7 gap-0.5 text-center">
        {["S", "T", "Q", "Q", "S", "S", "D"].map((name, index) => <span key={index} aria-hidden="true" className="pb-1 text-xs text-muted-foreground">{name}</span>)}
        {Array.from({ length: (new Date(scheduleDateEpoch(range.from)).getUTCDay() + 6) % 7 }, (_, i) => <span key={"blank-" + i} />)}
        {dates.map(date => {
          const count = new Set(visible(date).map(row => row.id)).size;
          return <Button key={date} type="button" variant={date === anchor ? "default" : "outline"}
            className="h-auto min-h-11 min-w-0 flex-col gap-0 px-0 text-xs"
            aria-label={dayText(date) + " · " + count + (count === 1 ? " pessoa" : " pessoas")}
            onClick={() => go(date, mode === "history" ? "history" : "day")}>
            <span>{Number(date.slice(8, 10))}</span>{count > 0 && <span className="text-[10px] opacity-80">{count}</span>}
          </Button>;
        })}
      </div>}
      {(mode === "day" || mode === "history") && renderDay(anchor, visible(anchor))}
    </>}
    {!locked && <>
      <div className="flex flex-wrap items-stretch gap-2">
        <Button type="button" variant="orderPrimary" className="min-h-11 flex-1" disabled={!data}
          onClick={() => openEditor("add", anchor, shiftFilter || "morning")}><Plus />Escalar colaborador</Button>
        <Button type="button" variant="outline" className="min-h-11 px-2 text-xs"
          aria-label="Disponibilidade e substituições" aria-expanded={coverageOpen}
          aria-controls={scheduleId + "-coverage"} onClick={() => setCoverageOpen(open => !open)}>
          <Settings2 aria-hidden="true" /> Cobertura
        </Button>
      </div>
      <div id={scheduleId + "-coverage"} hidden={!coverageOpen}>
        {coverageOpen && <CorrectionCoverage {...scope} />}
      </div>
    </>}
    {editor && data && !isLocked(editor.date) && <StaffScheduleEditor scope={scope} editor={editor} data={data} directory={directory} today={today}
      preferredId={operatorId} onClose={() => setEditor(null)} onSaved={saveNotice} />}
    {communication && !isLocked(communication.rows[0].date) && <StaffScheduleCommunication scope={scope} {...communication} onClose={() => setCommunication(null)} onSaved={saveNotice} />}
    {audit && <ScheduleAudit slot={audit} changes={(data?.changes ?? []).filter(row => row.date === audit.date && row.shift === audit.shift).slice().reverse()}
      onClose={() => setAudit(null)} />}
  </section>;
}

function ScheduleAudit({ slot, changes, onClose }: { slot: Slot; changes: Change[]; onClose: () => void }) {
  return <OperationalDialog open title="Alterações do turno" onClose={onClose}
    subtitle={dayText(slot.date) + " · " + staffShiftLabel(slot.shift)}>
    <ol className="space-y-3">
      {changes.map(change => <li key={change.id} className="space-y-2 border-b border-border pb-2">
        <p>{change.actor} · {auditDate.format(change.at)}</p>
        {change.authorizedBy && <p>PIN confirmado por {change.authorizedBy}</p>}
        <dl className="space-y-2">
          {([["Antes", change.before], ["Depois", change.after]] as const).map(([label, rows]) =>
            <div key={label}><dt className="font-semibold">{label}</dt>
              <dd>{rows.length ? rows.map(row => row.name + " · " + assignmentLabel(row)).join(", ") : "Sem colaboradores"}</dd>
            </div>
          )}
        </dl>
      </li>)}
    </ol>
  </OperationalDialog>;
}
