import { useState, useRef } from "react";
import { useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { Clock3 } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { EstimatePeriod } from "@/convex/operations/deliveryEstimatesModel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { useClientRequests } from "../clientes/clientRequests";
import {
  catalogReadingTextClassName,
  catalogSectionTitleClassName,
} from "../catalog/_components/CatalogChoicePrimitives";

type Scope = { credential: string; unit: string };
const clock = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
const minute = (time: string) => {
  const [hour, minutes] = time.split(":").map(Number);
  return hour * 60 + minutes;
};
type Draft = {
  id: "day" | "night";
  from: string;
  through: string;
  prep: string;
  check: string;
  min: string;
  max: string;
};

export function DeliveryEstimateSettings({ scope }: { scope: Scope }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="min-h-11 gap-2 whitespace-normal"
        onClick={() => setOpen(true)}
      >
        <Clock3 className="size-4" aria-hidden="true" />
        Prazos de entrega
      </Button>
      <OperationalDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Prazos de entrega"
      >
        {open && <Settings scope={scope} onSaved={() => setOpen(false)} />}
      </OperationalDialog>
    </>
  );
}
function Settings({ scope, onSaved }: { scope: Scope; onSaved: () => void }) {
  const data = useQuery(api.operations.deliveryEstimates.settings, scope);
  return data ? (
    <Form scope={scope} initial={data} onSaved={onSaved} />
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
  initial: { version: number; periods: EstimatePeriod[] };
  onSaved: () => void;
}) {
  const http = useClientRequests();
  const inFlight = useRef(false);
  const [drafts, setDrafts] = useState<Draft[]>(() =>
    (["day", "night"] as const).map((id) => {
      const period = initial.periods.find((p) => p.id === id);
      return {
        id,
        from: clock(period?.startMinute ?? (id === "day" ? 480 : 1020)),
        through: clock(period?.endMinute ?? (id === "day" ? 1020 : 120)),
        prep: period ? String(period.preparationMinutes) : "",
        check: period ? String(period.conferenceMinutes) : "",
        min: period ? String(period.travelMinMinutes) : "",
        max: period ? String(period.travelMaxMinutes) : "",
      };
    }),
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const update = (id: Draft["id"], key: keyof Draft, value: string) =>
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
          await http.mutation(api.operations.deliveryEstimates.save, {
            ...scope,
            expectedVersion: initial.version,
            periods: drafts.map((row) => ({
              id: row.id,
              startMinute: minute(row.from),
              endMinute: minute(row.through),
              preparationMinutes: Number(row.prep),
              conferenceMinutes: Number(row.check),
              travelMinMinutes: Number(row.min),
              travelMaxMinutes: Number(row.max),
            })),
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
        Cadastre os tempos de cada turno para informar a previsão ao cliente.
      </p>
      {drafts.map((row) => (
        <fieldset
          key={row.id}
          className="space-y-3 rounded-xl border border-border p-3"
          disabled={busy}
        >
          <legend className={`px-1 ${catalogSectionTitleClassName}`}>
            {row.id === "day" ? "Dia" : "Noite"}
          </legend>
          <div className="grid grid-cols-2 gap-3">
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
                { key: "prep", label: "Preparo (min)", min: 0, max: 240 },
                { key: "check", label: "Conferência (min)", min: 0, max: 120 },
                { key: "min", label: "Deslocamento mínimo", min: 1, max: 240 },
                { key: "max", label: "Deslocamento máximo", min: 1, max: 240 },
              ] as const
            ).map((field) => (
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
          </div>
        </fieldset>
      ))}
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
