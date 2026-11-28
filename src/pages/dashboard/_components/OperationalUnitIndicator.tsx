import { Warehouse } from "lucide-react";
import { operationalUnitLabel } from "../_lib/unitLabel";

export function OperationalUnitIndicator({ unit }: { unit: string }) {
  const label = operationalUnitLabel(unit);
  return (
    <span
      role="img"
      aria-label={`Unidade: ${label}`}
      title={label}
      className="inline-flex h-11 w-11 shrink-0 items-center justify-center text-current"
    >
      <Warehouse aria-hidden="true" className="h-5 w-5 stroke-[1.8]" />
    </span>
  );
}
