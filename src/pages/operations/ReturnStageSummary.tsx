import {
  sectorReturnTargetNames,
  type SectorReturnTarget,
} from "@/convex/operations/returnsContracts";
export function ReturnStageSummary({
  current,
  responsible,
  destination,
}: {
  current?: string;
  responsible?: string;
  destination?: SectorReturnTarget | null;
}) {
  if (!current && !responsible) return null;
  return (
    <div className="space-y-1 break-words">
      {current && (
        <p>
          <span className="font-semibold">Etapa atual:</span> {current}
        </p>
      )}
      {responsible && (
        <p>
          {destination ? (
            <>
              Reabrir{" "}
              {destination === "separacao"
                ? "Conferência"
                : sectorReturnTargetNames[destination]}
              .{" "}
            </>
          ) : (
            <>Sem retornar etapa. </>
          )}
          Correção em {responsible}.
        </p>
      )}
    </div>
  );
}
