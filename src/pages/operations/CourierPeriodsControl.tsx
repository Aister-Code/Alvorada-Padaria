import { catalogContactFieldClassName } from "../catalog/_components/CatalogContactFields";
import { useRef, useState, type ReactNode } from "react";
import { useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { Bike } from "lucide-react";
import { Tabs } from "radix-ui";
import type { Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import {
  courierShiftNames,
  courierShifts,
  defaultCourierShiftHours,
  sameCourierShiftHours,
  validCourierShiftHours,
  type CourierShift,
  type CourierShiftHours,
} from "@/convex/operations/courierShiftHours";
import { isManagerRole } from "@/convex/auth/rolePermissions";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { Button } from "@/components/ui/button";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import { OperationalMenuGroup } from "../dashboard/_components/OperationalMenuSection";
import {
  CatalogChoiceMarker,
  catalogChoiceRowClassName,
  catalogReadingTextClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { useClientRequests, clientRequestId } from "../clientes/clientRequests";
import {
  CourierRecurringPeriods, CourierScheduleExceptions, type CourierScheduleSelection,
} from "./CourierRecurringPeriods";

import {
  courierAvailable,
  courierActiveWindow,
  courierSchedules,
  periodList,
  periodSave,
  shiftHoursRead,
  shiftHoursSave,
  useCourierMinute,
  courierPeriodTime,
  courierPeriodInputValue,
  courierShiftRange,
  todayForCourierPeriod,
  type CourierPeriodApi as Api,
} from "./courierPeriodApi";
type Scope = { credential: string; unit: string };
type ActiveWindow = NonNullable<Api["activeWindow"]["_returnType"]>;
type Period = Api["list"]["_returnType"]["page"][number];
type PeriodEdit = { id: Period["_id"]; version: number };
const periodCard = "min-w-0 space-y-3 rounded-xl border border-border bg-card p-3";
export function CourierPeriodsControl({
  scope: { credential, unit },
  presentation = "inline",
}: {
  scope: Scope;
  presentation?: "inline" | "menu";
}) {
  const scope = { credential, unit };
  const { operator } = useOperatorAccess();
  const [open, setOpen] = useState(false);
  if (!isManagerRole(operator?.role)) return null;
  const form = open && <PeriodWorkspace scope={scope} />;
  if (presentation === "menu")
    return (
      <OperationalMenuGroup title="Turnos e horas dos entregadores" icon={Bike} open={open} onOpenChange={setOpen}>
        {form}
      </OperationalMenuGroup>
    );
  return (
    <InlineOrderSection
      title="Turnos e horas dos entregadores"
      open={open}
      onOpenChange={setOpen}
    >
      {form}
    </InlineOrderSection>
  );
}
const periodTabClassName = "min-h-11 min-w-0 rounded-lg border border-transparent px-1 py-1 text-sm font-semibold leading-tight text-muted-foreground data-[state=active]:border-border data-[state=active]:bg-[#fffdfa] data-[state=active]:text-foreground dark:data-[state=active]:bg-card";

function PeriodWorkspace({ scope }: { scope: Scope }) {
  const [frequency, setFrequency] = useState<"once" | "daily" | "weekly">("once");
  const [tab, setTab] = useState("new");
  const [selection, setSelection] = useState<CourierScheduleSelection>({
    scheduleId: null, date: todayForCourierPeriod(),
  });
  const settings = useQuery(shiftHoursRead, scope);
  const schedules = useQuery(courierSchedules, frequency !== "once" || tab === "exceptions" ? scope : "skip");
  const frequencyField = (
      <label className="block min-w-0 font-semibold">
        Frequência
        <select className={`mt-1 w-full ${catalogContactFieldClassName}`} value={frequency}
          onChange={event => setFrequency(event.target.value as typeof frequency)}>
          <option value="once">Uma vez</option><option value="daily">Diária</option><option value="weekly">Semanal</option>
        </select>
      </label>
  );
  return (
    <Tabs.Root value={tab} onValueChange={setTab} className="min-w-0 space-y-3">
      <Tabs.List aria-label="Configuração de entregadores" className="grid grid-cols-3 gap-1 border-b border-border pb-2">
        <Tabs.Trigger value="new" className={periodTabClassName}>Nova escala</Tabs.Trigger>
        <Tabs.Trigger value="exceptions" className={periodTabClassName}>Exceções e acerto</Tabs.Trigger>
        <Tabs.Trigger value="hours" className={periodTabClassName}>Horários</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="new" forceMount hidden={tab !== "new"} className="min-w-0 space-y-3">
        {frequency === "once" ? <PeriodForm scope={scope} frequencyField={frequencyField} /> : (
          <CourierRecurringPeriods key={frequency} {...{ scope, frequency, frequencyField, schedules }}
            cardClassName={periodCard} hours={settings?.hours} onSaved={setSelection} />
        )}
      </Tabs.Content>
      <Tabs.Content value="exceptions" className={periodCard}>
        <CourierScheduleExceptions {...{ scope, schedules, selection }} onSelectionChange={setSelection} />
      </Tabs.Content>
      <Tabs.Content value="hours" className={periodCard}>
        {settings ? <ShiftHoursForm scope={scope} settings={settings} /> : <p role="status">Carregando horários…</p>}
      </Tabs.Content>
    </Tabs.Root>
  );
}
export function AddCouriersToShift({
  scope,
  currentCourierId,
  excluded,
  onSaved,
}: {
  scope: Scope;
  currentCourierId?: Id<"operators">;
  excluded: readonly Id<"operators">[];
  onSaved: () => void;
}) {
  const refreshMinute = useCourierMinute();
  const window = useQuery(courierActiveWindow, { ...scope, currentCourierId, refreshMinute });
  if (window === undefined) return <p role="status">Carregando turno…</p>;
  return <PeriodForm scope={scope} initialWindow={window ?? undefined} excluded={excluded} onSaved={onSaved} />;
}

function PeriodForm({
  scope,
  frequencyField,
  initialWindow,
  excluded = [],
  onSaved,
}: {
  scope: Scope;
  frequencyField?: ReactNode;
  initialWindow?: ActiveWindow;
  excluded?: readonly Id<"operators">[];
  onSaved?: () => void;
}) {
  const minute = useCourierMinute();
  const current = useQuery(courierAvailable, {
    ...scope,
    refreshMinute: minute,
  });
  const people = useQuery(api.operations.dispatch.couriers, {
    ...scope,
    mode: "atendimento",
  });
  const shiftSettings = useQuery(shiftHoursRead, scope);
  const shiftHours = shiftSettings?.hours ?? defaultCourierShiftHours;
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback();
  const initialStart = initialWindow ? courierPeriodInputValue(initialWindow.startAt) : "";
  const [couriers, setCouriers] = useState<Id<"operators">[]>([]),
    [shift, setShift] = useState<CourierShift | "">(initialWindow?.shift ?? ""),
    [day, setDay] = useState(() => initialStart.slice(0, 10) || todayForCourierPeriod()),
    [start, setStart] = useState(initialStart),
    [end, setEnd] = useState(() => initialWindow ? courierPeriodInputValue(initialWindow.endAt) : ""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [editing, setEditing] = useState<PeriodEdit | null>(null);
  const pending = useRef<{ intent: string; args: Api["save"]["_args"] } | null>(
      null,
    ),
    locked = useRef(false);
  const choices = people?.filter((person) => !excluded.includes(person.id)) ?? [];
  const selected = choices.filter((person) => couriers.includes(person.id)).map((person) => person.id);

  function fillShift(nextShift: CourierShift, nextDay: string) {
    const range = courierShiftRange(nextDay, shiftHours[nextShift]);
    setStart(range.start);
    setEnd(range.end);
  }

  async function save(cancel?: {
    _id: Id<"deliveryCourierPeriods">;
    courierId: Id<"operators">;
    startAt: number;
    endAt: number;
  }) {
    if (!current || locked.current) return;
    const values = cancel
      ? {
          courierId: cancel.courierId,
          startAt: cancel.startAt,
          endAt: cancel.endAt,
          cancelId: cancel._id,
        }
      : {
          courierId: selected[0],
          ...(selected.length > 1 ? { additionalCourierIds: selected.slice(1) } : {}),
          startAt: Date.parse(`${start}:00-04:00`),
          endAt: Date.parse(`${end}:00-04:00`),
          ...(shift ? { shift } : {}),
        };
    if (
      !values.courierId ||
      !Number.isFinite(values.startAt) ||
      !Number.isFinite(values.endAt) ||
      values.startAt >= values.endAt
    ) {
      setError("Selecione pelo menos um entregador e confira o início e o fim.");
      return;
    }
    const intent = JSON.stringify(values);
    if (pending.current?.intent !== intent)
      pending.current = {
        intent,
        args: {
          ...scope,
          ...values,
          expectedVersion: current.version,
          operationId: clientRequestId(),
        },
      };
    locked.current = true;
    setBusy(true);
    setError("");
    feedback.clear();
    try {
      await http.mutation(periodSave, pending.current.args);
      pending.current = null;
      feedback.show({
        kind: "success",
        message: cancel ? "Período removido." : "Período salvo.",
      });
      if (!cancel) {
        setCouriers([]);
        setShift("");
        setStart("");
        setEnd("");
        onSaved?.();
      }
    } catch (e) {
      if (e instanceof ConvexError && e.data === "dispatch_conflict")
        pending.current = null;
      setError(
        "Não foi possível salvar. Confira os períodos e tente novamente.",
      );
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return (
    <div className={`space-y-3 ${catalogReadingTextClassName}`}>
      <section className={frequencyField ? periodCard : undefined} aria-label={frequencyField ? "Formulário de lançamento" : undefined}>
        {frequencyField && <h3 className="font-semibold">Formulário de lançamento</h3>}
        <fieldset disabled={busy} className="space-y-3">
          <div className={frequencyField ? "grid grid-cols-2 gap-2" : undefined}>
            {frequencyField}
            <label className="block font-semibold">
              Período
              <select
                className={`mt-1 w-full ${catalogContactFieldClassName}`}
                value={shift}
                onChange={(event) => {
                  const value = event.target.value as CourierShift | "";
                  setShift(value);
                  if (value) fillShift(value, day);
                }}
              >
                <option value="">Personalizado</option>
                {courierShifts.map((value) => (
                  <option key={value} value={value} disabled={!shiftSettings}>
                    {courierShiftNames[value]} · {shiftHours[value].start}–{shiftHours[value].end}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {shift && (
            <label className="block font-semibold">
              Data do período
              <input
                type="date"
                className={`mt-1 w-full min-w-0 ${catalogContactFieldClassName}`}
                value={day}
                onChange={(event) => {
                  setDay(event.target.value);
                  fillShift(shift, event.target.value);
                }}
              />
            </label>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block min-w-0 font-semibold">
              Início
              <input
                type="datetime-local"
                className={`mt-1 w-full min-w-0 ${catalogContactFieldClassName}`}
                value={start}
                onChange={(event) => {
                  setStart(event.target.value);
                  if (event.target.value) setDay(event.target.value.slice(0, 10));
                }}
              />
            </label>
            <label className="block min-w-0 font-semibold">
              Fim
              <input
                type="datetime-local"
                className={`mt-1 w-full min-w-0 ${catalogContactFieldClassName}`}
                value={end}
                onChange={(e) => setEnd(e.target.value)}
              />
            </label>
          </div>
          <fieldset className="min-w-0 space-y-1">
            <legend className="font-semibold">Entregadores do turno</legend>
            {people === undefined ? (
              <p role="status">Carregando entregadores…</p>
            ) : !choices.length ? (
              <p>Nenhum entregador habilitado para adicionar.</p>
            ) : choices.map((person) => {
              const checked = couriers.includes(person.id);
              return (
                <button
                  key={person.id}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  className={`flex w-full items-center gap-2 font-semibold ${catalogChoiceRowClassName}`}
                  onClick={() => setCouriers((current) => current.includes(person.id)
                    ? current.filter((id) => id !== person.id)
                    : [...current, person.id])}
                >
                  <CatalogChoiceMarker active={checked} />
                  {person.name}
                </button>
              );
            })}
          </fieldset>
          <Button
            type="button"
            variant={frequencyField ? "orderPrimary" : "default"}
            className={frequencyField ? "w-full" : undefined}
            disabled={!current || !selected.length || !start || !end || busy}
            onClick={() => void save()}
          >
            {busy ? "Salvando…" : "Salvar período"}
          </Button>
        </fieldset>
        {feedback.node}
        {error && (
          <p role="alert" className="text-red-700 dark:text-red-300">
            {error}
          </p>
        )}
      </section>
      {!onSaved && <section className={periodCard} aria-label="Períodos ativos">
        <h3 className="font-semibold">Períodos ativos</h3>
        <PeriodsPage
        scope={scope}
        busy={busy || !current}
        now={Date.now()}
        editing={editing}
        people={choices}
        onEdit={(row) => {
          if (!current) return;
          feedback.clear();
          setEditing({ id: row._id, version: current.version });
        }}
        onCloseEdit={() => setEditing(null)}
        onSavedEdit={(id) => {
          setEditing(active => active?.id === id ? null : active);
          feedback.show({ kind: "success", message: "Período atualizado." });
        }}
        onCancel={(row) => void save(row)}
        />
      </section>}
    </div>
  );
}

function ShiftHoursForm({
  scope,
  settings,
}: {
  scope: Scope;
  settings: Api["shiftHours"]["_returnType"];
}) {
  const http = useClientRequests();
  const [draft, setDraft] = useState<typeof settings | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const locked = useRef(false);
  const edit = draft ?? settings;
  const valid = validCourierShiftHours(edit.hours);
  const changed = !sameCourierShiftHours(settings.hours, edit.hours);

  function change(shift: CourierShift | "business", field: keyof CourierShiftHours["morning"], value: string) {
    const hours = { ...edit.hours[shift], [field]: value };
    setDraft({
      ...edit,
      hours: { ...edit.hours, [shift]: { start: hours.start ?? "", end: hours.end ?? "" } },
    });
    setError("");
    setStatus("");
  }

  async function save() {
    if (locked.current || !changed || !valid) return;
    locked.current = true;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      await http.mutation(shiftHoursSave, {
        ...scope,
        hours: edit.hours,
        expectedVersion: edit.version,
      });
      setDraft(null);
      setStatus("Horários salvos.");
    } catch (e) {
      if (e instanceof ConvexError && e.data === "dispatch_conflict") {
        setDraft(null);
        setError("Os horários mudaram em outra tela. Confira antes de editar novamente.");
      } else {
        setError("Não foi possível salvar os horários. Tente novamente.");
      }
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  return (
    <fieldset disabled={busy} className="space-y-3">
      <p>Os horários valem para os próximos períodos. Se o fim for antes do início, o período termina no dia seguinte.</p>
      {[...courierShifts, "business" as const].map((shift) => {
        const name = shift === "business" ? "Expediente completo" : courierShiftNames[shift];
        return (
        <fieldset key={shift} className="grid min-w-0 grid-cols-2 gap-2">
          <legend className="font-semibold">{name}</legend>
          {(["start", "end"] as const).map((field) => (
            <label key={field} className="min-w-0">
              {field === "start" ? "Início" : "Fim"}
              <input
                type="time"
                aria-label={`${name} · ${field === "start" ? "Início" : "Fim"}`}
                className={`mt-1 w-full min-w-0 ${catalogContactFieldClassName}`}
                value={edit.hours[shift]?.[field] ?? ""}
                onChange={(event) => change(shift, field, event.target.value)}
              />
            </label>
          ))}
        </fieldset>
      )})}
      {!valid && <p>Preencha horários de início e fim diferentes para cada período.</p>}
      {error && <p role="alert">{error}</p>}
      {status && <p role="status">{status}</p>}
      <Button type="button" disabled={!changed || !valid || busy} onClick={() => void save()}>
        {busy ? "Salvando…" : "Salvar horários"}
      </Button>
    </fieldset>
  );
}

type PeriodsPageProps = {
  scope: Scope;
  busy: boolean;
  now: number;
  editing: PeriodEdit | null;
  people: { id: Id<"operators">; name: string }[];
  onEdit: (row: Period) => void;
  onCloseEdit: () => void;
  onSavedEdit: (id: Period["_id"]) => void;
  onCancel: (row: Period) => void;
  cursor?: string | null;
};

function PeriodEditForm({ scope, row, now, version, people, onClose, onSaved }: {
  scope: Scope;
  row: Period;
  now: number;
  version: number;
  people: PeriodsPageProps["people"];
  onClose: () => void;
  onSaved: () => void;
}) {
  const http = useClientRequests();
  const [original] = useState(row);
  const [courier, setCourier] = useState(original.courierId);
  const [start, setStart] = useState(() => courierPeriodInputValue(original.startAt));
  const [end, setEnd] = useState(() => courierPeriodInputValue(original.endAt));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  const retry = useRef<{ intent: string; id: string } | null>(null);
  const open = !row.cancelled && original.endAt > now;
  const started = original.startAt <= now;
  const courierId = started ? original.courierId : courier;
  const originalStart = courierPeriodInputValue(original.startAt);
  const startAt = started || start === originalStart ? original.startAt : Date.parse(`${start}:00-04:00`);
  const endAt = end === courierPeriodInputValue(original.endAt) ? original.endAt : Date.parse(`${end}:00-04:00`);
  const changed = courierId !== original.courierId || startAt !== original.startAt || endAt !== original.endAt;
  const valid = Boolean(
    open && (started || (people.some(person => person.id === courierId) && startAt >= now)) &&
    endAt > now && endAt > startAt && changed,
  );

  async function save() {
    if (!valid || locked.current) return;
    const intent = JSON.stringify([courierId, startAt, endAt]);
    if (retry.current?.intent !== intent) retry.current = { intent, id: clientRequestId() };
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      await http.mutation(periodSave, {
        ...scope, editId: original._id, courierId, startAt, endAt,
        expectedVersion: version, operationId: retry.current.id,
      });
      onSaved();
    } catch (cause) {
      setError(cause instanceof ConvexError && cause.data === "dispatch_conflict"
        ? "O período mudou. Feche a edição e abra o período novamente."
        : "Não foi possível salvar a edição. Confira os horários e tente novamente.");
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  return (
    <fieldset disabled={busy} className="mt-2 min-w-0 space-y-2 border-t border-border pt-2">
      <legend className="font-semibold">Editar período</legend>
      {!open && <p>Este período não está mais aberto para edição.</p>}
      {open && started && <p>Período em andamento. Você pode ajustar o fim.</p>}
      <label className="block min-w-0 font-semibold">
        Entregador
        <select className={`mt-1 ${catalogContactFieldClassName}`} value={courierId} disabled={started || !open}
          onChange={event => setCourier(event.target.value as Id<"operators">)}>
          {!people.some(person => person.id === original.courierId) &&
            <option value={original.courierId} disabled={!started}>{original.name}</option>}
          {people.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
        </select>
      </label>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block min-w-0 font-semibold">
          Início
          <input type="datetime-local" className={`mt-1 min-w-0 ${catalogContactFieldClassName}`}
            value={started ? originalStart : start} readOnly={started || !open}
            onChange={event => setStart(event.target.value)} />
        </label>
        <label className="block min-w-0 font-semibold">
          Fim
          <input type="datetime-local" className={`mt-1 min-w-0 ${catalogContactFieldClassName}`}
            value={end} readOnly={!open} onChange={event => setEnd(event.target.value)} />
        </label>
      </div>
      {open && end && (endAt <= now || endAt <= startAt) && <p>Informe um fim futuro, depois do início.</p>}
      {open && !started && start && startAt < now && <p>Informe um início a partir de agora.</p>}
      {error && <p role="alert">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="orderPrimary" disabled={!valid || busy} onClick={() => void save()}>
          {busy ? "Salvando…" : "Salvar alterações"}
        </Button>
        <Button type="button" variant="orderOutline" onClick={onClose}>Cancelar edição</Button>
      </div>
    </fieldset>
  );
}

function PeriodsPage(props: PeriodsPageProps) {
  const { scope, busy, now, editing, people, onEdit, onCloseEdit, onSavedEdit, onCancel, cursor = null } = props;
  const data = useQuery(periodList, {
      ...scope,
      paginationOpts: { numItems: 10, cursor },
    }),
    [more, setMore] = useState<string | null>(null);
  if (!data) return <p role="status">Carregando períodos…</p>;
  const active = data.page.filter(row => !row.cancelled && row.endAt > now);
  const past = data.page.filter(row => row.cancelled || row.endAt <= now);
  const renderPeriods = (rows: Period[]) => (
      <ul className="divide-y divide-border">
        {rows.map((row) => (
          <li key={row._id} className="space-y-1 py-2">
            <p className="font-bold">{row.name}{row.shift && ` · ${courierShiftNames[row.shift]}`}</p>
            <p className="text-muted-foreground">
              {courierPeriodTime(row.startAt)} → {courierPeriodTime(row.endAt)}
            </p>
            {editing?.id === row._id ? (
              <PeriodEditForm key={row._id} {...{ scope, row, now, people }}
                version={editing.version} onClose={onCloseEdit} onSaved={() => onSavedEdit(row._id)} />
            ) : row.cancelled ? (
              <p>Removido</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {row.endAt > now && (
                  <Button type="button" variant="orderOutline" disabled={busy}
                    onClick={() => onEdit(row)}>Editar período</Button>
                )}
                <Button type="button" variant="orderOutline" disabled={busy}
                  onClick={() => onCancel(row)}>Remover período</Button>
              </div>
            )}
          </li>
        ))}
      </ul>
  );
  return (
    <>
      {active.length > 0 ? renderPeriods(active)
        : !cursor && data.isDone && <p className="text-muted-foreground">Nenhum período ativo.</p>}
      {past.length > 0 && (
        <div className="border-t border-border">
          <OperationalMenuGroup title="Períodos encerrados ou removidos" summary={past.length}>
            {renderPeriods(past)}
          </OperationalMenuGroup>
        </div>
      )}
      {more ? (
        <PeriodsPage {...props} cursor={more} />
      ) : !data.isDone ? (
        <Button variant="outline" onClick={() => setMore(data.continueCursor)}>
          Mais períodos
        </Button>
      ) : null}
    </>
  );
}
