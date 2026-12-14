/* eslint-disable react-refresh/only-export-components -- Controllers and the canonical selector share the same tested recipient projection. */
import { useId } from "react";
import type { CorrectionRecipientOption } from "@/convex/operations/correctionRouting";
import { catalogContactFieldClassName } from "../catalog/_components/CatalogContactFields";
export const correctionRecipientKey = (option: CorrectionRecipientOption) =>
  [option.target, option.station ?? "", option.id].join(":");
export function selectedCorrectionRecipient(
  options: CorrectionRecipientOption[] | undefined,
  key: string,
) {
  return (
    options?.find((option) => correctionRecipientKey(option) === key) ??
    (options?.length === 1 ? options[0] : undefined)
  );
}
export function CorrectionRecipient({
  options = [],
  value,
  onChange,
  disabled = false,
  invalid = false,
  actorId,
}: {
  options?: CorrectionRecipientOption[];
  value: string;
  onChange: (key: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  actorId?: string;
}) {
  const id = useId(),
    selected = selectedCorrectionRecipient(options, value);
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold">
        Para
      </label>
      {options.length > 1 ? (
        <select
          id={id}
          aria-invalid={(invalid && !selected) || undefined}
          className={catalogContactFieldClassName}
          disabled={disabled}
          value={selected ? correctionRecipientKey(selected) : ""}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="" disabled>
            Escolher quem vai corrigir
          </option>
          {options.map((option) => (
            <option
              key={correctionRecipientKey(option)}
              value={correctionRecipientKey(option)}
            >
              {option.id === actorId ? `Eu · ${option.name}` : option.name} ·{" "}
              {option.label}
              {option.id !== option.originalId
                ? ` · no lugar de ${option.originalName}`
                : ""}
            </option>
          ))}
        </select>
      ) : selected ? (
        <p className="font-semibold">
          {selected.id === actorId ? `Eu · ${selected.name}` : selected.name} ·{" "}
          {selected.label}
        </p>
      ) : (
        <p role="status" className="text-sm">
          A gerência precisa definir a disponibilidade e os substitutos deste
          posto.
        </p>
      )}
      {selected && selected.id !== selected.originalId && (
        <p className="text-sm text-muted-foreground">
          No lugar de {selected.originalName}
        </p>
      )}
      {invalid && !selected && options.length > 1 && (
        <p role="alert" className="text-sm text-destructive">
          Escolha quem vai corrigir.
        </p>
      )}
    </div>
  );
}
