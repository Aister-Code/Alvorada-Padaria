import { useState } from "react";
import { CalendarDays, UserRound } from "lucide-react";
import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api";
import {
  deliveryPeriod,
  storeDay,
  type DeliveryFilters as Filter,
} from "@/convex/operations/deliveryFilterContracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import {
  CatalogChoiceMarker,
  CatalogChoiceLabel,
  catalogChoiceRowClassName,
  catalogReadingTextClassName,
  catalogSectionTitleClassName,
  catalogProductDescriptionToneClassName,
} from "../catalog/_components/CatalogChoicePrimitives";

type Couriers = FunctionReturnType<typeof api.operations.dispatch.couriers>;
const dateLabel = (value: string) => value.split("-").reverse().join("/");

export function DeliveryFilters({
  value,
  onApply,
  couriers,
  ownName,
  hideTitle = false,
}: {
  value: Filter;
  onApply: (value: Filter) => void;
  couriers?: Couriers;
  ownName?: string;
  hideTitle?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const name =
    ownName ??
    (value.courierId
      ? couriers?.find((row) => row.id === value.courierId)?.name
      : undefined) ??
    "Todos";
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        {!hideTitle && (
          <h2 className={catalogSectionTitleClassName}>Entregas</h2>
        )}
        <span
          className={`min-w-0 break-words text-right font-semibold text-[#596442] dark:text-[#d6dfbd] ${catalogReadingTextClassName}`}
        >
          {name}
        </span>
      </div>
      {!ownName && (
        <div className="space-y-2">
          <Button
            type="button"
            variant="outline"
            className={`h-auto min-h-11 w-full justify-start whitespace-normal ${catalogReadingTextClassName}`}
            onClick={() => setOpen(true)}
          >
            <CalendarDays className="h-5 w-5 shrink-0" />
            <span className="min-w-0 flex-1 text-left">
              Período ·{" "}
              {value.from && value.through
                ? `${dateLabel(value.from)} – ${dateLabel(value.through)}`
                : "Todos"}
            </span>
            <UserRound className="h-5 w-5 shrink-0" />
            <span>Filtrar</span>
          </Button>
          <p
            className={`${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName}`}
          >
            Data do pedido
          </p>
        </div>
      )}
      {open && (
        <FilterDialog
          value={value}
          couriers={couriers}
          onClose={() => setOpen(false)}
          onApply={onApply}
        />
      )}
    </>
  );
}

function FilterDialog({
  value,
  couriers,
  onApply,
  onClose,
}: {
  value: Filter;
  couriers?: Couriers;
  onApply: (value: Filter) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(value);
  let valid = true;
  try {
    deliveryPeriod(draft);
  } catch {
    valid = false;
  }
  const apply = () => {
    if (valid) {
      onApply(draft);
      onClose();
    }
  };
  const field = `mt-2 min-h-11 min-w-0 w-full rounded-[10px] ${catalogReadingTextClassName}`;
  const today = storeDay(Date.now());
  return (
    <OperationalDialog
      open
      title="Filtrar entregas"
      onClose={onClose}
      footer={
        <div className="flex gap-3">
          <Button
            type="button"
            variant="outline"
            className="min-h-11 flex-1"
            onClick={onClose}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            className="min-h-11 flex-1"
            disabled={!valid}
            onClick={apply}
          >
            Aplicar
          </Button>
        </div>
      }
    >
      <fieldset className="space-y-3">
        <legend className={catalogSectionTitleClassName}>Período</legend>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className={`flex items-center gap-3 ${catalogChoiceRowClassName}`}
            aria-pressed={!draft.from && !draft.through}
            onClick={() =>
              setDraft(draft.courierId ? { courierId: draft.courierId } : {})
            }
          >
            <CatalogChoiceMarker active={!draft.from && !draft.through} />
            <CatalogChoiceLabel>Todos</CatalogChoiceLabel>
          </button>
          <button
            type="button"
            className={`flex items-center gap-3 ${catalogChoiceRowClassName}`}
            aria-pressed={draft.from === today && draft.through === today}
            onClick={() => setDraft({ ...draft, from: today, through: today })}
          >
            <CatalogChoiceMarker
              active={draft.from === today && draft.through === today}
            />
            <CatalogChoiceLabel>Hoje</CatalogChoiceLabel>
          </button>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className={`block min-w-0 ${catalogReadingTextClassName}`}>
            Data inicial
            <Input
              type="date"
              className={field}
              value={draft.from ?? ""}
              onChange={(event) =>
                setDraft({ ...draft, from: event.target.value || undefined })
              }
            />
          </label>
          <label className={`block min-w-0 ${catalogReadingTextClassName}`}>
            Data final
            <Input
              type="date"
              className={field}
              min={draft.from}
              value={draft.through ?? ""}
              onChange={(event) =>
                setDraft({ ...draft, through: event.target.value || undefined })
              }
            />
          </label>
        </div>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className={catalogSectionTitleClassName}>Entregador</legend>
        <button
          type="button"
          aria-pressed={!draft.courierId}
          className={`flex w-full items-center gap-3 ${catalogChoiceRowClassName}`}
          onClick={() => setDraft({ ...draft, courierId: undefined })}
        >
          <CatalogChoiceMarker active={!draft.courierId} />
          <CatalogChoiceLabel>Todos</CatalogChoiceLabel>
        </button>
        {couriers === undefined ? (
          <p role="status">Carregando...</p>
        ) : (
          couriers.map((person) => (
            <button
              type="button"
              key={person.id}
              aria-pressed={draft.courierId === person.id}
              className={`flex w-full items-center gap-3 ${catalogChoiceRowClassName}`}
              onClick={() => setDraft({ ...draft, courierId: person.id })}
            >
              <CatalogChoiceMarker active={draft.courierId === person.id} />
              <CatalogChoiceLabel>
                {person.code} · {person.name}
              </CatalogChoiceLabel>
            </button>
          ))
        )}
      </fieldset>
      <Button
        type="button"
        variant="ghost"
        className="min-h-11 w-full"
        onClick={() => setDraft({})}
      >
        Limpar
      </Button>
    </OperationalDialog>
  );
}
