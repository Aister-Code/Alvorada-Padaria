/** One level above supporting text, below page and customer headings. */
export const operationalQueueLabelClassName =
  "text-[length:calc(15px*var(--catalog-text-scale,1))] font-semibold leading-snug";

const queueStatuses = {
  open: "Aberto",
  preparing: "Em produção",
  ready: "Pronto",
  delivered: "Entregue",
  served: "Servido",
  completed: "Concluído",
  en_route: "A caminho",
} as const;

export type OperationalQueueStatus =
  (typeof queueStatuses)[keyof typeof queueStatuses];
const repeatableStatuses: ReadonlySet<string> = new Set(
  Object.values(queueStatuses),
);

export function operationalQueueStatus(view: string | undefined) {
  return view && Object.hasOwn(queueStatuses, view)
    ? queueStatuses[view as keyof typeof queueStatuses]
    : undefined;
}

/** Only an exact operational repetition is omitted; unknown and financial facts remain. */
export function visibleOperationalStatus(
  status: string,
  queueStatus: OperationalQueueStatus | undefined,
): string | null {
  return status === queueStatus && repeatableStatuses.has(status)
    ? null
    : status;
}
