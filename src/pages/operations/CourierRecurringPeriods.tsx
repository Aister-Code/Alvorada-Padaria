import { useRef, useState } from "react";
import { useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import type { Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import {
  courierShiftNames, courierShifts, validCourierHours,
  type CourierShift, type CourierShiftHours,
} from "@/convex/operations/courierShiftHours";
import { hasOccurrence, proportionalPeriodCents, scheduledWindow } from "@/convex/operations/courierScheduleRules";
import { Button } from "@/components/ui/button";
import { CatalogChoiceMarker, catalogChoiceRowClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { catalogContactFieldClassName as field } from "../catalog/_components/CatalogContactFields";
import { formatCheckoutMoney } from "../catalog/_components/checkoutPayment";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import {
  courierSchedules, courierScheduleDate, saveCourierSchedule, saveCourierScheduleDate,
  todayForCourierPeriod, type CourierPeriodApi,
} from "./courierPeriodApi";

type Scope = { credential: string; unit: string };
type Person = { id: Id<"operators">; name: string };
type Schedule = CourierPeriodApi["schedules"]["_returnType"]["rows"][number];
type Occurrence = NonNullable<CourierPeriodApi["scheduleDate"]["_returnType"]>;
type Adjustment = NonNullable<CourierPeriodApi["saveScheduleDate"]["_args"]["adjustment"]>;
type AdjustmentMode = Adjustment["kind"] | "replace";
const weekdays = [[1, "Seg"], [2, "Ter"], [3, "Qua"], [4, "Qui"], [5, "Sex"], [6, "Sáb"], [0, "Dom"]] as const;

function toggle<T>(list: T[], value: T) {
  return list.includes(value) ? list.filter(item => item !== value) : [...list, value];
}

function PeoplePicker({ title, people, selected, choose }: {
  title: string; people: Person[]; selected: Id<"operators">[]; choose: (id: Id<"operators">) => void;
}) {
  return (
    <fieldset className="min-w-0 space-y-1">
      <legend className="font-semibold">{title}</legend>
      {people.length ? people.map(person => (
        <button key={person.id} type="button" role="checkbox" aria-checked={selected.includes(person.id)}
          className={`flex w-full items-center gap-2 font-semibold ${catalogChoiceRowClassName}`}
          onClick={() => choose(person.id)}>
          <CatalogChoiceMarker active={selected.includes(person.id)} />
          {person.name}
        </button>
      )) : <p>Nenhum entregador habilitado.</p>}
    </fieldset>
  );
}

function saveError(error: unknown) {
  return error instanceof ConvexError && error.data === "dispatch_conflict"
    ? "A escala mudou em outra tela. Confira os dados e tente novamente."
    : "Não foi possível salvar. Confira o período, os entregadores e os horários.";
}

export function CourierRecurringPeriods({ scope, frequency, hours }: {
  scope: Scope; frequency: "daily" | "weekly"; hours?: CourierShiftHours;
}) {
  const data = useQuery(courierSchedules, scope);
  const people = useQuery(api.operations.dispatch.couriers, { ...scope, mode: "atendimento" });
  const http = useClientRequests();
  const [shift, setShift] = useState<CourierShift | "business" | "custom">(frequency === "daily" ? "business" : "night");
  const [custom, setCustom] = useState({ start: "18:00", end: "00:00" });
  const [days, setDays] = useState<number[]>(weekdays.map(([day]) => day));
  const [startsOn, setStartsOn] = useState(todayForCourierPeriod);
  const [endsOn, setEndsOn] = useState("");
  const [selected, setSelected] = useState<Id<"operators">[]>([]);
  const [opened, setOpened] = useState<Id<"deliveryCourierSchedules"> | null>(null);
  const [exceptionDate, setExceptionDate] = useState(todayForCourierPeriod);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const flight = useRef(false);
  const retry = useRef<{ payload: string; id: string } | undefined>(undefined);
  const time = shift === "custom" ? custom : hours?.[shift];
  const valid = !!data && !!time && validCourierHours(time) && !!selected.length &&
    !!startsOn && (!endsOn || endsOn >= startsOn) && (frequency === "daily" || !!days.length);

  async function save() {
    if (!data || !time || !valid || flight.current) return;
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
        ...input, expectedVersion: data.version, operationId: retry.current.id,
      });
      setOpened(id);
      setExceptionDate(startsOn);
      setStatus("Escala salva.");
    } catch (cause) {
      setError(saveError(cause));
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }

  const active = data?.rows.find(row => row._id === opened);
  const activeDate = useQuery(courierScheduleDate, active && hasOccurrence(active, exceptionDate)
    ? { ...scope, scheduleId: active._id, date: exceptionDate } : "skip");
  const name = (id: Id<"operators">) => people?.find(person => person.id === id)?.name ?? "Entregador";
  return (
    <div className="space-y-3">
      <fieldset disabled={busy} className="min-w-0 space-y-3">
        <label className="block min-w-0 font-semibold">
          Horário
          <select className={`mt-1 w-full ${field}`} value={shift}
            onChange={event => setShift(event.target.value as typeof shift)}>
            {frequency === "weekly" && courierShifts.map(value => <option key={value} value={value}>{courierShiftNames[value]}</option>)}
            <option value="business">Expediente completo</option>
            {frequency === "weekly" && <option value="custom">Personalizado</option>}
          </select>
        </label>
        {shift === "custom" ? (
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="min-w-0">Início <input className={`w-full ${field}`} type="time" value={custom.start}
              onChange={event => setCustom({ ...custom, start: event.target.value })} /></label>
            <label className="min-w-0">Fim <input className={`w-full ${field}`} type="time" value={custom.end}
              onChange={event => setCustom({ ...custom, end: event.target.value })} /></label>
          </div>
        ) : time ? <p>{time.start} às {time.end}{time.end < time.start && " · termina no dia seguinte"}</p>
          : shift === "business" && <p>Cadastre o expediente da unidade em Configurar horários.</p>}
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="min-w-0">A partir de <input className={`w-full ${field}`} type="date" value={startsOn}
            onChange={event => setStartsOn(event.target.value)} /></label>
          <label className="min-w-0">Até (opcional) <input className={`w-full ${field}`} type="date" min={startsOn} value={endsOn}
            onChange={event => setEndsOn(event.target.value)} /></label>
        </div>
        {frequency === "weekly" && (
          <fieldset className="min-w-0">
            <legend className="font-semibold">Dias da semana</legend>
            <div className="flex flex-wrap gap-1">
              {weekdays.map(([day, label]) => <Button key={day} type="button" variant="outline"
                className="min-h-11" aria-pressed={days.includes(day)}
                onClick={() => setDays(toggle(days, day))}>{label}</Button>)}
            </div>
          </fieldset>
        )}
        <PeoplePicker title="Entregadores do turno" people={people ?? []} selected={selected}
          choose={id => setSelected(toggle(selected, id))} />
        <Button type="button" disabled={!valid || busy} onClick={() => void save()}>Salvar escala</Button>
        {error && <p role="alert">{error}</p>}
        {status && <p role="status">{status}</p>}
      </fieldset>
      {data?.rows.length ? (
        <div className="space-y-2 border-t border-border pt-3">
          <label className="block min-w-0 font-semibold">Escala para exceção ou acerto
            <select className={`mt-1 w-full ${field}`} value={opened ?? ""}
              onChange={event => {
                const row = data.rows.find(item => item._id === event.target.value);
                setOpened(row?._id ?? null);
                if (row) setExceptionDate(todayForCourierPeriod() < row.startsOn ? row.startsOn : todayForCourierPeriod());
              }}>
              <option value="">Selecionar</option>
              {data.rows.map(row => <option key={row._id} value={row._id}>
                {row.frequency === "daily" ? "Diária" : "Semanal"} · {row.courierIds.map(name).join(", ")} · {row.startsOn}
              </option>)}
            </select>
          </label>
          {active && (
            <>
              <label className="block min-w-0 font-semibold">Data do período
                <input className={`mt-1 w-full ${field}`} type="date" min={active.startsOn} max={active.endsOn}
                  value={exceptionDate} onChange={event => setExceptionDate(event.target.value)} />
              </label>
              {!hasOccurrence(active, exceptionDate) || activeDate === null
                ? <p>Essa escala não tem período na data escolhida.</p>
                : !activeDate ? <p role="status">Carregando período…</p>
                : <ScheduleDateEditor key={`${active._id}:${exceptionDate}`} {...{ scope, schedule: active,
                  date: exceptionDate, occurrence: activeDate, version: data.version, people: people ?? [] }} />}
            </>
          )}
        </div>
      ) : null}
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
