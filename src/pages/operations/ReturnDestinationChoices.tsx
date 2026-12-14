import { useId } from "react";
import {
  allStations,
  stationNames,
  stationSector,
  type ProductionStation,
} from "@/convex/production/contracts";
import { catalogContactFieldClassName } from "../catalog/_components/CatalogContactFields";
import {
  sectorReturnTargetNames,
  type SectorReturnTarget,
} from "@/convex/operations/returnsContracts";
import {
  CatalogChoiceMarker,
  catalogReadingTextClassName,
} from "../catalog/_components/CatalogChoicePrimitives";

export function ReturnDestinationChoices({
  targets,
  selected,
  disabled = false,
  onSelect,
  station,
  onStationSelect,
  returnPreparation,
}: {
  targets: Array<{
    value: SectorReturnTarget;
    label: string;
    requiresStation?: boolean;
  }>;
  selected: SectorReturnTarget | null;
  disabled?: boolean;
  onSelect: (value: SectorReturnTarget) => void;
  station?: ProductionStation | null;
  onStationSelect?: (value: ProductionStation) => void;
  returnPreparation?: {
    value: boolean;
    onChange: (value: boolean) => void;
    available?: boolean;
    label?: string;
    destinations?: Array<{ value: SectorReturnTarget; label: string }>;
    destination?: SectorReturnTarget | null;
    onDestinationChange?: (value: SectorReturnTarget) => void;
  };
}) {
  const id = useId();
  const choices = (["separacao", "cozinha", "atendimento"] as const).map(
    (value) => {
      const available = targets.find((target) => target.value === value);
      return {
        value,
        label:
          available?.label ??
          (value === "separacao"
            ? "Conferência"
            : sectorReturnTargetNames[value]),
        available: Boolean(available),
      };
    },
  );
  const requiresStation = targets.find(
    (target) => target.value === selected,
  )?.requiresStation;
  return (
    <>
      {choices.map((target) => (
        <button
          key={target.value}
          type="button"
          aria-pressed={selected === target.value}
          aria-label={target.label}
          aria-describedby={
            !target.available ? `${id}-${target.value}` : undefined
          }
          disabled={disabled || !target.available}
          className={
            "flex min-h-11 w-full items-center gap-3 rounded-[14px] border border-[#ded9cf] p-2 text-left disabled:opacity-50 dark:border-white/15 " +
            catalogReadingTextClassName
          }
          onClick={() => onSelect(target.value)}
        >
          <CatalogChoiceMarker active={selected === target.value} />
          <span>
            <span className="block">{target.label}</span>
            {!target.available && (
              <span id={`${id}-${target.value}`} className="block text-sm">
                Nenhum item disponível para retornar.
              </span>
            )}
          </span>
        </button>
      ))}
      {requiresStation && onStationSelect && (
        <label className="block space-y-2 font-semibold">
          Posto
          <select
            aria-label="Posto"
            value={station ?? ""}
            disabled={disabled}
            className={catalogContactFieldClassName + " w-full"}
            onChange={(event) =>
              onStationSelect(event.target.value as ProductionStation)
            }
          >
            <option value="" disabled>
              Selecionar posto
            </option>
            {allStations
              .filter((value) => stationSector(value) === "cozinha")
              .map((value) => (
                <option key={value} value={value}>
                  {stationNames[value]}
                </option>
              ))}
          </select>
        </label>
      )}
      {returnPreparation &&
        (selected || returnPreparation.destinations) &&
        (returnPreparation.destinations ? (
          <label className="block space-y-2 font-semibold">
            Retornar para
            <select
              aria-label="Retornar para"
              className={catalogContactFieldClassName + " w-full"}
              disabled={disabled}
              value={
                returnPreparation.value
                  ? (returnPreparation.destination ?? "")
                  : "no"
              }
              onChange={(event) => {
                if (event.target.value === "no")
                  returnPreparation.onChange(false);
                else {
                  returnPreparation.onDestinationChange?.(
                    event.target.value as SectorReturnTarget,
                  );
                  returnPreparation.onChange(true);
                }
              }}
            >
              <option value="" disabled>
                Selecionar destino
              </option>
              {returnPreparation.destinations.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
              <option value="no">Somente encaminhar correção</option>
            </select>
          </label>
        ) : returnPreparation.available === false ? (
          <p>Não · correção sem retornar etapa</p>
        ) : (
          <label className="block space-y-2 font-semibold">
            Retornar etapa de preparo?
            {returnPreparation.label && (
              <span className="block font-normal">
                {returnPreparation.label}
              </span>
            )}
            <select
              aria-label="Retornar etapa de preparo?"
              value={returnPreparation.value ? "yes" : "no"}
              disabled={disabled}
              className={catalogContactFieldClassName + " w-full"}
              onChange={(event) =>
                returnPreparation.onChange(event.target.value === "yes")
              }
            >
              <option value="yes">Sim · exige autorização da gerência</option>
              <option value="no">Não · correção sem retornar etapa</option>
            </select>
          </label>
        ))}
    </>
  );
}
