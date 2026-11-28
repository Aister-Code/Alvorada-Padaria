import type { SectorProgress } from "@/convex/catalog/trackingProgress";
import {
  catalogReadingTextClassName,
  catalogProductDescriptionToneClassName,
} from "./CatalogChoicePrimitives";

export function OperationalOrderProgress({
  sectors,
}: {
  sectors: SectorProgress[];
}) {
  if (!sectors.length) return null;
  return (
    <div
      aria-label="Progresso dos setores"
      className={`space-y-1 ${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName}`}
    >
      {sectors.map((row) => (
        <p key={row.sector}>
          <span className="font-semibold">
            {row.sector === "cozinha" ? "Cozinha" : "Separação"}
          </span>
          {" · "}
          {row.state === "complete"
            ? "Concluída"
            : row.state === "in_progress"
              ? "Em andamento"
              : "Aguardando início"}
          {" · "}
          <span className="tabular-nums">
            {row.completedItems}/{row.totalItems}
          </span>
        </p>
      ))}
    </div>
  );
}
