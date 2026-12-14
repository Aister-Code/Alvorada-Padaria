import { useState } from "react";
import {
  CatalogChoiceMarker,
  catalogSectionTitleClassName,
} from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { OperationalDialog } from "./OperationalDialog";
import type { AgendaView } from "../_lib/agenda";
import type { InterfaceScale } from "./InterfaceScalePopover";
export default function WidgetConfigPanel({
  open,
  value,
  manager,
  onClose,
  onSave,
  scale,
}: {
  open: boolean;
  value: AgendaView;
  manager: boolean;
  onClose: () => void;
  onSave: (value: AgendaView) => void;
  scale?: InterfaceScale;
}) {
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState(false);
  return (
    <OperationalDialog
      open={open}
      title="Configurar Agenda"
      onClose={onClose}
      scale={scale}
      footer={
        <button
          type="button"
          onClick={() => {
            try {
              onSave(draft);
              onClose();
            } catch {
              setError(true);
            }
          }}
          className="min-h-11 w-full rounded-[12px] bg-[#f04a2a] px-3 py-2 font-bold text-white"
        >
          Aplicar
        </button>
      }
    >
      {error && (
        <p role="alert" className="text-red-700 dark:text-red-300">
          Não foi possível salvar. Tente novamente.
        </p>
      )}
      <fieldset>
        <legend className={catalogSectionTitleClassName}>Período</legend>
        <div role="group" className="mt-2 space-y-1">
          {(
            [
              { key: "today", label: "Hoje" },
              { key: "week", label: "Semana" },
              { key: "month", label: "Mensal" },
            ] as const
          ).map((option) => (
            <button
              type="button"
              aria-pressed={draft.period === option.key}
              key={option.key}
              onClick={() => setDraft({ ...draft, period: option.key })}
              className="flex min-h-11 w-full items-center gap-3 py-2"
            >
              <CatalogChoiceMarker active={draft.period === option.key} />
              {option.label}
            </button>
          ))}
        </div>
      </fieldset>
      {manager && (
        <fieldset>
          <legend className={catalogSectionTitleClassName}>Colaborador</legend>
          <div role="group" className="mt-2 space-y-1">
            {(
              [
                { key: "own", label: "Para mim" },
                { key: "unit", label: "Equipe" },
              ] as const
            ).map((option) => (
              <button
                type="button"
                aria-pressed={draft.scope === option.key}
                key={option.key}
                onClick={() => setDraft({ ...draft, scope: option.key })}
                className="flex min-h-11 w-full items-center gap-3 py-2"
              >
                <CatalogChoiceMarker active={draft.scope === option.key} />
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>
      )}
    </OperationalDialog>
  );
}
