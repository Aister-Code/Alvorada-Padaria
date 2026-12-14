import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { formatPaymentCents as money } from "@/convex/operations/financeContracts";

export type PartialOrderFinancialSummary = {
  totalCents: number;
  receivedCents: number;
  balanceCents: number;
};

/** One factual financial hierarchy for compact and expanded operational cards. */
export function OrderCardFinancialSummary({
  summary,
  children,
  expanded = false,
  receivedWithTotal = false,
  balanceAction,
}: {
  summary: PartialOrderFinancialSummary;
  children: ReactNode;
  expanded?: boolean;
  receivedWithTotal?: boolean;
  balanceAction?: ReactNode;
}) {
  const received = (
    <span
      data-order-card-partial-received
      className="inline-flex max-w-full items-center gap-[0.25em] whitespace-nowrap rounded-[7px] border border-[#b6d9e6] bg-[#edf8fc] px-[0.35em] py-[0.1em] text-[#155268] dark:border-[#3b6979] dark:bg-[#17353f] dark:text-[#bae6f3]"
    >
      <Check aria-hidden="true" className="size-[0.85em] shrink-0" />
      <span>Parcial</span>
      <span className="whitespace-nowrap">{money(summary.receivedCents)}</span>
    </span>
  );
  return (
    <span
      data-order-card-partial
      data-order-card-financial-expanded={expanded || undefined}
      className="block min-w-0 w-full text-[length:var(--order-card-summary-text,var(--catalog-reading-text,14px))] font-semibold leading-tight tabular-nums"
    >
      {(expanded || receivedWithTotal) && (
        <span
          className={
            receivedWithTotal
              ? "mb-1.5 flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1"
              : "mb-1.5 flex items-baseline justify-between gap-2"
          }
        >
          {expanded && <span>Total</span>}
          <strong
            className={`${expanded ? "ml-auto text-right " : ""}whitespace-nowrap font-bold`}
          >
            {money(summary.totalCents)}
          </strong>
          {receivedWithTotal && received}
        </span>
      )}
      {!receivedWithTotal && received}
      <span
        data-order-card-balance
        className={
          expanded
            ? "mt-2 flex items-baseline justify-between gap-3"
            : "mt-0.5 flex min-h-11 items-center justify-between gap-2"
        }
      >
        {expanded ? (
          <>
            <span>Saldo a pagar</span>
            {children}
          </>
        ) : (
          <>
            <span className="flex min-w-0 items-baseline gap-1.5">
              <span className="shrink-0 text-[length:calc(12px*var(--catalog-text-scale,1))] font-medium leading-tight">
                A pagar
              </span>
              {children}
            </span>
            {balanceAction && (
              <span className="flex shrink-0 items-center justify-end [&>[data-order-card-navigation]]:shrink-0 [&>[data-order-card-navigation]]:p-0">
                {balanceAction}
              </span>
            )}
          </>
        )}
      </span>
    </span>
  );
}
