import { OrderAttendant } from "../catalog/_components/OrderAttendant";
export function ConferenceIdentity({
  customer,
  number,
  reviewer,
}: {
  customer: string;
  number: string;
  reviewer?: { name: string; id?: string };
}) {
  return (
    <div className="min-w-0 space-y-1.5">
      <p className="break-words text-[length:var(--catalog-text-lg,18px)] font-extrabold">
        {customer}
      </p>
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <span className="shrink-0 font-semibold tabular-nums">{number}</span>
        {reviewer && (
          <>
            <span aria-hidden="true" className="h-[1em] w-px bg-border" />
            <OrderAttendant label="Conferente" attendant={reviewer} />
          </>
        )}
      </div>
    </div>
  );
}
