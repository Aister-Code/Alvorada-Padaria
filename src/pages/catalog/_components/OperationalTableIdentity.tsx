/* eslint-disable react-refresh/only-export-components -- The canonical table heading and its textual notice label share one factual identity. */
/** Factual table identity shared by queues, accounts and correction notices. */
export function operationalTableLabel(number: number) {
  return `Mesa ${String(number).padStart(2, "0")}`;
}

export function OperationalTableIdentity({
  number,
  customer,
  area,
}: {
  number: number;
  customer?: string;
  area?: string;
}) {
  return (
    <span className="block min-w-0">
      <span className="block">{operationalTableLabel(number)}</span>
      <span className="mt-1 block break-words text-[length:var(--catalog-text-sm,15px)] font-medium text-muted-foreground">
        {[
          customer,
          area === "salao"
            ? "Salão"
            : area === "calcada"
              ? "Calçada"
              : undefined,
        ]
          .filter(Boolean)
          .join(" · ")}
      </span>
    </span>
  );
}
