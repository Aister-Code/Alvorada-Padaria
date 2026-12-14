import { useRef, useState, type ReactNode } from "react";
import { useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { Minus } from "lucide-react";
import type { Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import {
  courierShiftNames, courierShifts, validCourierHours,
  type CourierShift, type CourierShiftHours,
} from "@/convex/operations/courierShiftHours";
import { hasOccurrence, proportionalPeriodCents, scheduledWindow } from "@/convex/operations/courierScheduleRules";
import { Button } from "@/components/ui/button";
import {
  CatalogChoiceMarker, catalogChoiceRowClassName, catalogConferenceCheckedClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
import { catalogContactFieldClassName as field } from "../catalog/_components/CatalogContactFields";
import { formatCheckoutMoney } from "../catalog/_components/checkoutPayment";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import {
  courierScheduleDate, saveCourierSchedule, saveCourierScheduleDate,
  todayForCourierPeriod, type CourierPeriodApi,
} from "./courierPeriodApi";

type Scope = { credential: string; unit: string };
type Person = { id: Id<"operators">; name: string };
type Schedules = CourierPeriodApi["schedules"]["_returnType"];
type Schedule = Schedules["rows"][number];
export type CourierScheduleSelection = { scheduleId: Schedule["_id"] | null; date: string };
type Occurrence = NonNullable<CourierPeriodApi["scheduleDate"]["_returnType"]>;
type Adjustment = NonNullable<CourierPeriodApi["saveScheduleDate"]["_args"]["adjustment"]>;
type AdjustmentMode = Adjustment["kind"] | "replace";
const weekdays = [
  [1, "Seg", "Segunda-feira"], [2, "Ter", "Terça-feira"], [3, "Qua", "Quarta-feira"],
  [4, "Qui", "Quinta-feira"], [5, "Sex", "Sexta-feira"], [6, "Sáb", "Sábado"], [0, "Dom", "Domingo"],
] as const;

function toggle<T>(list: T[], value: T) {
  return list.includes(value) ? list.filter(item => item !== value) : [...list, value];
}

function PeoplePicker({ title, people, selected, choose, compact = false }: {
  title: string; people: Person[]; selected: Id<"operators">[]; choose: (id: Id<"operators">) => void;
  compact?: boolean;
}) {
  return (
    <fieldset className="min-w-0 space-y-1">
      <legend className="font-semibold">{title}</legend>
      {people.length ? (
        <div className={compact ? "grid grid-cols-2 gap-x-2" : undefined}>
          {people.map(person => (
            <button key={person.id} type="button" role="checkbox" aria-checked={selected.includes(person.id)}
              className={`flex w-full min-w-0 items-center gap-2 font-semibold ${catalogChoiceRowClassName}`}
              onClick={() => choose(person.id)}>
              <CatalogChoiceMarker active={selected.includes(person.id)} />
              <span className="min-w-0 break-words">{person.name}</span>
            </button>
          ))}
        </div>
      ) : <p>Nenhum entregador habilitado.</p>}
    </fieldset>
  );
}

function saveError(error: unknown) {
  return error instanceof ConvexError && error.data === "dispatch_conflict"
    ? "A escala mudou em outra tela. Confira os dados e tente novamente."
    : "Não foi possível salvar. Confira o período, os entregadores e os horários.";
}

export function CourierRecurringPeriods({ scope, frequency, frequencyField, hours, schedules, cardClassName, onSaved }: {
  scope: Scope; frequency: "daily" | "weekly"; frequencyField: ReactNode; hours?: CourierShiftHours;
  schedules?: Schedules; cardClassName: string; onSaved: (selection: CourierScheduleSelection) => void;
}) {
  const people = useQuery(api.operations.dispatch.couriers, { ...scope, mode: "atendimento" });
  const http = useClientRequests();
  const [shift, setShift] = useState<CourierShift | "business" | "custom">(frequency === "daily" ? "business" : "night");
  const [custom, setCustom] = useState({ start: "18:00", end: "00:00" });
  const [days, setDays] = useState<number[]>(weekdays.map(([day]) => day));
  const [startsOn, setStartsOn] = useState(todayForCourierPeriod);
  const [endsOn, setEndsOn] = useState("");
  const [selected, setSelected] = useState<Id<"operators">[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const flight = useRef(false);
  const retry = useRef<{ payload: string; id: string } | undefined>(undefined);
  const version = schedules?.version;
  const time = shift === "custom" ? custom : hours?.[shift];
  const valid = version !== undefined && !!time && validCourierHours(time) && !!selected.length &&
    !!startsOn && (!endsOn || endsOn >= startsOn) && (frequency === "daily" || !!days.length);

  async function save() {
    if (version === undefined || !time || !valid || flight.current) return;
    const input = {
      ...scope, frequency, days, startsOn, endsOn: endsOn || undefined, courierIds: selected,
      timing: shift === "business" ? { kind: "business" as const }
        : { kind: "fixed" as const, hours: time, ...(shift !== "custom" ? { shift } : {}) },
    };
    const payload = JSON.stringify(input);
    if (retry.current?.payload !== payload) retry.current = { payload, id: clientRequestId() };
    flight.current = true;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const id = await http.mutation(saveCourierSchedule, {
        ...input, expectedVersion: version, operationId: retry.current.id,
      });
      onSaved({ scheduleId: id, date: startsOn });
      setStatus("Escala salva.");
    } catch (cause) {
      setError(saveError(cause));
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }

  const wholeWeek = days.length === weekdays.length;
  const partialWeek = days.length > 0 && !wholeWeek;
  const today = todayForCourierPeriod();
  const activeSchedules = schedules?.rows.filter(row => row.frequency === frequency && (!row.endsOn || row.endsOn >= today));
  return (
    <>
    <section className={cardClassName} aria-label="Formulário de novo período">
      <h3 className="font-semibold">Formulário de novo período</h3>
      <fieldset disabled={busy} className="min-w-0 space-y-3" onChange={() => setStatus("")}>
        <div className="grid grid-cols-2 gap-2">
          {frequencyField}
          <label className="block min-w-0 font-semibold">
            Horário
            <select className={`mt-1 w-full ${field}`} value={shift}
              onChange={event => setShift(event.target.value as typeof shift)}>
              {frequency === "weekly" && courierShifts.map(value => <option key={value} value={value}>{courierShiftNames[value]}</option>)}
              <option value="business">Expediente completo</option>
              {frequency === "weekly" && <option value="custom">Personalizado</option>}
            </select>
          </label>
        </div>
        {shift === "custom" ? (
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="min-w-0">Início <input className={`w-full ${field}`} type="time" value={custom.start}
              onChange={event => setCustom({ ...custom, start: event.target.value })} /></label>
            <label className="min-w-0">Fim <input className={`w-full ${field}`} type="time" value={custom.end}
              onChange={event => setCustom({ ...custom, end: event.target.value })} /></label>
          </div>
        ) : time ? <p>{time.start} às {time.end}{time.end < time.start && " · termina no dia seguinte"}</p>
          : shift === "business" && <p>Cadastre o expediente da unidade na aba Horários.</p>}
        <div className="grid grid-cols-2 gap-2">
          <label className="min-w-0">A partir de <input className={`mt-1 min-w-0 ${field} px-2`} type="date" value={startsOn}
            onChange={event => setStartsOn(event.target.value)} /></label>
          <label className="min-w-0">Até (opcional) <input className={`mt-1 min-w-0 ${field} px-2`} type="date" min={startsOn} value={endsOn}
            onChange={event => setEndsOn(event.target.value)} /></label>
        </div>
        {frequency === "weekly" && (
          <fieldset className="min-w-0">
            <legend className="font-semibold">Dias da semana</legend>
            <button type="button" role="checkbox" aria-checked={partialWeek ? "mixed" : wholeWeek}
              className={`flex w-full items-center gap-2 font-semibold ${catalogChoiceRowClassName}`}
              onClick={() => {
                setStatus("");
                setDays(current => current.length === weekdays.length ? [] : weekdays.map(([day]) => day));
              }}>
              <span className="relative shrink-0">
                <CatalogChoiceMarker active={wholeWeek} emphasis={partialWeek} />
                {partialWeek && <Minus aria-hidden="true" className="absolute inset-1 size-3 text-primary" />}
              </span>
              Toda a semana
              <span aria-hidden="true" className="ml-auto text-sm font-medium tabular-nums text-muted-foreground">
                {days.length} de {weekdays.length}
              </span>
            </button>
            <div className="grid grid-cols-4 gap-1">
              {weekdays.map(([day, label, fullName]) => {
                const checked = days.includes(day);
                return (
                  <button key={day} type="button" role="checkbox" aria-label={fullName} aria-checked={checked}
                    className={`flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-lg border px-1 py-1 text-sm font-semibold ${
                      checked ? catalogConferenceCheckedClassName : "bg-muted/30"
                    }`}
                    onClick={() => {
                      setStatus("");
                      setDays(current => toggle(current, day));
                    }}>
                    <CatalogChoiceMarker active={checked} />
                    {label}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}
        <PeoplePicker compact title="Entregadores do turno" people={people ?? []} selected={selected}
          choose={id => {
            setStatus("");
            setSelected(current => toggle(current, id));
          }} />
      </fieldset>
      <footer className="space-y-2 border-t border-border bg-muted/30 pt-3">
        <p className="text-sm text-muted-foreground">
          {frequency === "weekly" && `${days.length} ${days.length === 1 ? "dia" : "dias"} · `}
          {selected.length} {selected.length === 1 ? "entregador" : "entregadores"}
        </p>
        {error && <p role="alert">{error}</p>}
        {status && <p role="status">{status}</p>}
        <Button type="button" variant="orderPrimary" className="w-full" disabled={!valid || busy} onClick={() => void save()}>
          {busy ? "Salvando…" : "Salvar escala"}
        </Button>
      </footer>
    </section>
    <section className={cardClassName} aria-label="Períodos ativos">
      <h3 className="font-semibold">Períodos ativos</h3>
      {!activeSchedules ? <p role="status">Carregando escalas…</p> : activeSchedules.length ? (
        <ul className="divide-y divide-border">
          {activeSchedules.map(row => (
            <li key={row._id} className="py-2">
              <p className="font-semibold">{row.courierIds.map(id => people?.find(person => person.id === id)?.name ?? "Entregador").join(", ")}</p>
              <p className="text-sm text-muted-foreground">
                {row.timing.kind === "business" ? "Expediente completo" : `${row.timing.hours.start}–${row.timing.hours.end}`}
                {" · "}{row.startsOn.split("-").reverse().join("/")}
                {row.endsOn && ` → ${row.endsOn.split("-").reverse().join("/")}`}
              </p>
            </li>
          ))}
        </ul>
      ) : <p className="text-muted-foreground">Nenhum período ativo.</p>}
    </section>
    </>
  );
}

export function CourierScheduleExceptions({ scope, schedules, selection, onSelectionChange }: {
  scope: Scope; schedules?: Schedules; selection: CourierScheduleSelection;
  onSelectionChange: (selection: CourierScheduleSelection) => void;
}) {
  const people = useQuery(api.operations.dispatch.couriers, { ...scope, mode: "atendimento" });
  const { scheduleId, date } = selection;
  const active = schedules?.rows.find(row => row._id === scheduleId);
  const occurs = !!active && hasOccurrence(active, date);
  const activeDate = useQuery(courierScheduleDate, active && occurs
    ? { ...scope, scheduleId: active._id, date } : "skip");
  const name = (id: Id<"operators">) => people?.find(person => person.id === id)?.name ?? "Entregador";
  if (!schedules) return <p role="status">Carregando escalas…</p>;
  if (!schedules.rows.length) return <p>Nenhuma escala cadastrada.</p>;
  return (
    <div className="space-y-2">
      <label className="block min-w-0 font-semibold">Escala para exceção ou acerto
        <select className={`mt-1 w-full ${field}`} value={active?._id ?? ""}
          onChange={event => {
            const row = schedules.rows.find(item => item._id === event.target.value);
            const today = todayForCourierPeriod();
            onSelectionChange({
              scheduleId: row?._id ?? null,
              date: row && today < row.startsOn ? row.startsOn : today,
            });
          }}>
          <option value="">Selecionar</option>
          {schedules.rows.map(row => <option key={row._id} value={row._id}>
            {row.frequency === "daily" ? "Diária" : "Semanal"} · {row.courierIds.map(name).join(", ")} · {row.startsOn}
          </option>)}
        </select>
      </label>
      {active && (
        <>
          <label className="block min-w-0 font-semibold">Data do período
            <input className={`mt-1 w-full ${field}`} type="date" min={active.startsOn} max={active.endsOn}
              value={date} onChange={event => onSelectionChange({ ...selection, date: event.target.value })} />
          </label>
          {!occurs || activeDate === null
            ? <p>Essa escala não tem período na data escolhida.</p>
            : !activeDate ? <p role="status">Carregando período…</p>
            : <ScheduleDateEditor key={`${active._id}:${date}`} {...{ scope, schedule: active,
              date, occurrence: activeDate, version: schedules.version, people: people ?? [] }} />}
        </>
      )}
    </div>
  );
}

function ScheduleDateEditor({ scope, schedule, date, occurrence, version, people }: {
  scope: Scope; schedule: Schedule; date: string; occurrence: Occurrence; version: number; people: Person[];
}) {
  const http = useClientRequests();
  const [mode, setMode] = useState<AdjustmentMode>(occurrence.adjustment.kind);
  const [selected, setSelected] = useState(occurrence.courierIds.length ? occurrence.courierIds : schedule.courierIds);
  const [end, setEnd] = useState(occurrence.adjustment.kind === "short" ? occurrence.adjustment.end : "");
  const [outgoing, setOutgoing] = useState<Id<"operators"> | "">(schedule.courierIds[0] ?? "");
  const [incoming, setIncoming] = useState<Id<"operators"> | "">("");
  const [payee, setPayee] = useState<Id<"operators"> | "">(schedule.courierIds[0] ?? "");
  const [hours, setHours] = useState<string | null>(null);
  const [value, setValue] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const lock = useRef(false);
  const currentWork = occurrence.work.find(work => work.courierId === payee);
  const agreed = value ?? (currentWork ? String(currentWork.agreedCents / 100) : "");
  const worked = hours ?? (currentWork ? String(currentWork.workedMinutes / 60) : "");
  const workedMinutes = Math.round(Number(worked) * 60);
  const agreedCents = Math.round(Number(agreed) * 100);
  const validWork = Boolean(payee && agreed !== "" && worked !== "" && agreedCents >= 0 && workedMinutes >= 0);
  const planned = currentWork?.plannedMinutes ?? occurrence.plannedMinutes;
  const shortened = scheduledWindow(date, { start: occurrence.hours.start, end }).endAt;
  const adjustment: Adjustment | undefined =
    mode === "original" || mode === "cancel" ? { kind: mode }
      : mode === "team" ? selected.length ? { kind: "team", courierIds: selected } : undefined
      : mode === "replace" ? incoming && outgoing ? {
        kind: "team", courierIds: schedule.courierIds.map(id => id === outgoing ? incoming : id),
      } : undefined : end && shortened > occurrence.startAt && shortened < occurrence.startAt + planned * 60_000
        ? { kind: "short", end } : undefined;
  const payees = [...new Set([...occurrence.participants, ...occurrence.work.map(work => work.courierId)])];
  const name = (id: Id<"operators">) => people.find(person => person.id === id)?.name ?? "Entregador";

  async function save(workOnly: boolean) {
    if (lock.current || (workOnly ? !validWork || !payee : !adjustment)) return;
    lock.current = true;
    setPending(true);
    setStatus("");
    setError("");
    try {
      await http.mutation(saveCourierScheduleDate, {
        ...scope, scheduleId: schedule._id, date, expectedVersion: version,
        ...(workOnly && payee ? { work: { courierId: payee, workedMinutes, agreedCents } } : { adjustment }),
      });
      setStatus(workOnly ? "Horas e valor proporcional registrados." : "Exceção salva para esta data.");
    } catch (cause) {
      setError(saveError(cause));
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  return (
    <fieldset disabled={pending} className="space-y-3">
      <legend className="font-bold">Exceção por data</legend>
      <label className="block font-semibold">Ajuste
        <select className={`mt-1 w-full ${field}`} value={mode} onChange={event => setMode(event.target.value as AdjustmentMode)}>
          <option value="original">Manter escala</option><option value="team">Ajustar entregadores</option>
          <option value="replace">Substituir entregador</option><option value="short">Encerrar mais cedo</option>
          <option value="cancel">Cancelar período</option>
        </select>
      </label>
      {mode === "team" && <PeoplePicker title="Disponíveis nesta data" {...{ people, selected }}
        choose={id => setSelected(toggle(selected, id))} />}
      {mode === "replace" && (
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="min-w-0">Quem sai <select className={`w-full ${field}`} value={outgoing}
            onChange={event => setOutgoing(event.target.value as Id<"operators">)}>
            {schedule.courierIds.map(id => <option key={id} value={id}>{name(id)}</option>)}
          </select></label>
          <label className="min-w-0">Quem assume <select className={`w-full ${field}`} value={incoming}
            onChange={event => setIncoming(event.target.value as Id<"operators"> | "")}>
            <option value="">Selecionar</option>
            {people.filter(person => !schedule.courierIds.includes(person.id)).map(person =>
              <option key={person.id} value={person.id}>{person.name}</option>)}
          </select></label>
        </div>
      )}
      {mode === "short" && <label className="block min-w-0">Novo horário de fim
        <input className={`mt-1 w-full ${field}`} type="time" value={end} onChange={event => setEnd(event.target.value)} />
      </label>}
      <Button type="button" variant="outline" disabled={!adjustment} onClick={() => void save(false)}>Salvar exceção</Button>
      <div className="space-y-2 border-t border-border pt-3">
        <h4 className="font-bold">Prévia do acerto por entregador</h4>
        <label className="block min-w-0">Entregador do acerto
          <select className={`mt-1 w-full ${field}`} value={payee} onChange={event => {
            setPayee(event.target.value as Id<"operators">);
            setHours(null);
            setValue(null);
          }}>
            {payees.map(id => <option key={id} value={id}>{name(id)}</option>)}
          </select>
        </label>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="min-w-0">Valor combinado (R$) <input className={`w-full ${field}`} type="number" value={agreed}
            min={0} step="0.01" inputMode="decimal" onChange={event => setValue(event.target.value)} /></label>
          <label className="min-w-0">Horas trabalhadas <input className={`w-full ${field}`} type="number" value={worked}
            min={0} step="any" inputMode="decimal" onChange={event => setHours(event.target.value)} /></label>
        </div>
        <p aria-live="polite" className="flex flex-wrap justify-between gap-2">
          <span>{(workedMinutes / 60).toLocaleString("pt-BR")} de {(planned / 60).toLocaleString("pt-BR")} h</span>
          <strong>{validWork ? formatCheckoutMoney(proportionalPeriodCents(agreedCents, workedMinutes, planned)) : "—"}</strong>
        </p>
        <Button type="button" disabled={!validWork || occurrence.startAt > Date.now()} onClick={() => void save(true)}>Confirmar horas</Button>
      </div>
      {error && <p role="alert">{error}</p>}
      {status && <p role="status">{status}</p>}
    </fieldset>
  );
}
