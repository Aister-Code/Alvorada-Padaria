import { useState, useRef } from "react";
import { useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { Clock3 } from "lucide-react";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import type * as DeliveryEstimates from "@/convex/operations/deliveryEstimates";
import type { StageEstimateRules } from "@/convex/operations/deliveryEstimatesModel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { OperationalActionReadBoundary } from "../dashboard/_components/OperationalActionReadBoundary";
import { isManagerRole } from "@/convex/auth/rolePermissions";
import { useClientRequests } from "../clientes/clientRequests";
import {
  catalogReadingTextClassName,
  catalogSectionTitleClassName,
} from "../catalog/_components/CatalogChoicePrimitives";

type Scope = { credential: string; unit: string };
export function canManageDeliveryEstimates(
  operator: { role: string; units?: string[] } | null | undefined,
  unit: string,
  delegated?: boolean,
) {
  return Boolean(!delegated && isManagerRole(operator?.role) && unit && unit !== "*" &&
    (operator?.units?.includes(unit) || operator?.units?.includes("*")));
}
type Api = ApiFromModules<{ estimates: typeof DeliveryEstimates }>["estimates"];
type EstimateCatalogFields = "rules" | "categories" | "products";
type CurrentSettings = Api["settings"]["_returnType"];
type SettingsData = Omit<CurrentSettings, EstimateCatalogFields> &
  Partial<Pick<CurrentSettings, EstimateCatalogFields>>;
const settingsRef = makeFunctionReference<"query", Api["settings"]["_args"], SettingsData>("operations/deliveryEstimates:settings");
const saveRef = makeFunctionReference<"mutation", Api["save"]["_args"], Api["save"]["_returnType"]>("operations/deliveryEstimates:save");
const clock = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
const minute = (time: string) => {
  const [hour, minutes] = time.split(":").map(Number);
  return hour * 60 + minutes;
};
type Draft = {
  id: "day" | "night";
  enabled: boolean;
  from: string;
  through: string;
  confirm: string;
  prep: string;
  check: string;
  min: string;
  max: string;
};

export function DeliveryEstimateSettings({ scope, openFromMenu, onClose }: {
  scope: Scope; openFromMenu?: boolean; onClose?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const visible = openFromMenu ?? open;
  const close = onClose ?? (() => setOpen(false));
  return (
    <>
      {openFromMenu === undefined && <Button
        type="button"
        variant="outline"
        className="min-h-11 gap-2 whitespace-normal"
        onClick={() => setOpen(true)}
      >
        <Clock3 className="size-4" aria-hidden="true" />
        Prazos por etapa
      </Button>}
      <OperationalDialog
        open={visible}
        onClose={close}
        title="Prazos por etapa"
      >
        {visible && <OperationalActionReadBoundary
          fallback={<p role="alert">Não foi possível carregar os prazos desta unidade. Confira se a sessão de gestão está ativa e abra a opção novamente.</p>}
        >
          <Settings scope={scope} onSaved={close} />
        </OperationalActionReadBoundary>}
      </OperationalDialog>
    </>
  );
}
function Settings({ scope, onSaved }: { scope: Scope; onSaved: () => void }) {
  const data = useQuery(settingsRef, scope);
  return data ? (
    <Form key={data.version} scope={scope} initial={data} onSaved={onSaved} />
  ) : (
    <p role="status">Carregando prazos…</p>
  );
}
function Form({
  scope,
  initial,
  onSaved,
}: {
  scope: Scope;
  initial: SettingsData;
  onSaved: () => void;
}) {
  const http = useClientRequests();
  const inFlight = useRef(false);
  const supportsStageRules = initial.rules != null;
  const [drafts, setDrafts] = useState<Draft[]>(() =>
    (["day", "night"] as const).map((id) => {
      const period = initial.periods.find((p) => p.id === id);
      return {
        id,
        enabled: Boolean(period || (!initial.periods.length && id === "day")),
        from: clock(period?.startMinute ?? (id === "day" ? 480 : 1020)),
        through: clock(period?.endMinute ?? (id === "day" ? 1020 : 120)),
        confirm: String(period?.confirmationMinutes ?? 0),
        prep: period ? String(period.preparationMinutes) : "",
        check: period ? String(period.conferenceMinutes) : "",
        min: period ? String(period.travelMinMinutes) : "",
        max: period ? String(period.travelMaxMinutes) : "",
      };
    }),
  );
  const [rules, setRules] = useState<StageEstimateRules>(() =>
    initial.rules ?? { categories: [], products: [], minutesPerQueuedOrder: 2 });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const update = <K extends keyof Draft,>(id: Draft["id"], key: K, value: Draft[K]) =>
    setDrafts((current) =>
      current.map((row) => (row.id === id ? { ...row, [key]: value } : row)),
    );
  return (
    <form
      className={`space-y-4 ${catalogReadingTextClassName}`}
      onSubmit={async (event) => {
        event.preventDefault();
        if (inFlight.current) return;
        inFlight.current = true;
        setBusy(true);
        setError("");
        try {
          await http.mutation(saveRef, {
            ...scope,
            expectedVersion: initial.version,
            periods: drafts.filter(row => row.enabled).map((row) => ({
              id: row.id,
              startMinute: minute(row.from),
              endMinute: minute(row.through),
              ...(supportsStageRules && { confirmationMinutes: Number(row.confirm) }),
              preparationMinutes: Number(row.prep),
              conferenceMinutes: Number(row.check),
              travelMinMinutes: Number(row.min),
              travelMaxMinutes: Number(row.max),
            })),
            ...(supportsStageRules && { rules }),
          });
          onSaved();
        } catch (reason) {
          const code = reason instanceof ConvexError ? String(reason.data) : "";
          setError(
            code === "delivery_estimate_conflict"
              ? "Os prazos foram alterados. Reabra a configuração para conferir."
              : code === "delivery_estimate_overlap"
                ? "Os horários do dia e da noite devem estar separados."
                : "Confira os horários e os tempos. Depois tente salvar novamente.",
          );
        } finally {
          inFlight.current = false;
          setBusy(false);
        }
      }}
    >
      <p>
        Configure os minutos de cada etapa por turno.
      </p>
      {!supportsStageRules && (
        <p role="status">Este ambiente usa a configuração anterior. A atualização do servidor libera os campos de aceite e os ajustes por produto e categoria.</p>
      )}
      {drafts.map((row) => (
        <fieldset
          key={row.id}
          className="space-y-3 rounded-xl border border-border p-3"
          disabled={busy}
        >
          <legend className={`px-1 ${catalogSectionTitleClassName}`}>
            {row.id === "day" ? "Dia" : "Noite"}
          </legend>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" checked={row.enabled} onChange={event => update(row.id, "enabled", event.target.checked)} />
            Usar faixa {row.id === "day" ? "do dia" : "da noite"}
          </label>
          {row.enabled && <div className="grid grid-cols-2 gap-3">
            <label>
              Início
              <Input
                type="time"
                required
                value={row.from}
                onChange={(e) => update(row.id, "from", e.target.value)}
              />
            </label>
            <label>
              Fim
              <Input
                type="time"
                required
                value={row.through}
                onChange={(e) => update(row.id, "through", e.target.value)}
              />
            </label>
            {(
              [
                { key: "confirm", label: "Aceite / confirmação (min)", min: 0, max: 120 },
                { key: "prep", label: "Preparo (min)", min: 0, max: 240 },
                { key: "check", label: "Conferência (min)", min: 0, max: 120 },
                { key: "min", label: "Deslocamento mínimo", min: 1, max: 240 },
                { key: "max", label: "Deslocamento máximo", min: 1, max: 240 },
              ] as const
            ).filter(field => supportsStageRules || field.key !== "confirm").map((field) => (
              <label key={field.key}>
                {field.label}
                <Input
                  type="number"
                  inputMode="numeric"
                  required
                  min={field.min}
                  max={field.max}
                  value={row[field.key]}
                  onChange={(e) => update(row.id, field.key, e.target.value)}
                />
              </label>
            ))}
          </div>}
        </fieldset>
      ))}
      {supportsStageRules && <fieldset className="space-y-3 rounded-xl border border-border p-3" disabled={busy}>
        <legend className={catalogSectionTitleClassName}>Ajustes de preparo</legend>
        <PreparationOverrides title="Categoria" options={initial.categories ?? []} rows={rules.categories}
          onChange={categories => setRules(current => ({ ...current, categories }))} />
        <PreparationOverrides title="Produto" options={initial.products ?? []} rows={rules.products}
          onChange={products => setRules(current => ({ ...current, products }))} />
        <label className="block">Minutos extras por pedido na fila da cozinha
          <Input type="number" min={0} max={30} step={1} required value={rules.minutesPerQueuedOrder}
            onChange={event => setRules(current => ({ ...current, minutesPerQueuedOrder: event.target.valueAsNumber }))} />
        </label>
      </fieldset>}
      {error && (
        <p role="alert" className="text-red-700 dark:text-red-200">
          {error}
        </p>
      )}
      <Button type="submit" className="min-h-11 w-full" disabled={busy}>
        {busy ? "Salvando…" : "Salvar prazos"}
      </Button>
    </form>
  );
}

function PreparationOverrides<T extends StageEstimateRules["products"][number]["id"] | StageEstimateRules["categories"][number]["id"]>(
  { title, options, rows, onChange }: {
    title: string; options: { id: T; name: string }[]; rows: { id: T; minutes: number }[];
    onChange: (next: { id: T; minutes: number }[]) => void;
  },
) {
  const [selection, setSelection] = useState("");
  const [minutes, setMinutes] = useState("");
  const item = options.find(option => option.id === selection);
  const value = Number(minutes);
  return <div className="space-y-2">
    <label className="grid gap-1">{title}
      <select className="min-h-11 w-full rounded-md border bg-background px-3" value={selection} onChange={event => {
        const id = event.target.value;
        setSelection(id);
        const current = rows.find(row => row.id === id);
        setMinutes(current ? String(current.minutes) : "");
      }}>
        <option value="">Selecionar</option>
        {options.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
      </select>
    </label>
    {item && <div className="flex items-end gap-2">
      <label className="min-w-0 flex-1">Preparo (min)
        <Input type="number" min={0} max={240} step={1} value={minutes} onChange={event => setMinutes(event.target.value)} />
      </label>
      <Button type="button" variant="outline" className="min-h-11"
        disabled={!minutes || !Number.isInteger(value) || value < 0 || value > 240}
        onClick={() => {
          onChange([...rows.filter(row => row.id !== item.id), { id: item.id, minutes: value }]);
          setSelection("");
          setMinutes("");
        }}>Aplicar ajuste</Button>
    </div>}
    {rows.length > 0 && <ul className="divide-y">
      {rows.map(row => <li key={row.id} className="flex items-center justify-between gap-2 py-1">
        <span>{options.find(option => option.id === row.id)?.name ?? "Cadastro inativo"} · {row.minutes} min</span>
        <Button type="button" variant="ghost" className="min-h-11" onClick={() => onChange(rows.filter(value => value.id !== row.id))}>Remover</Button>
      </li>)}
    </ul>}
  </div>;
}
