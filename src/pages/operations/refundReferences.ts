import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionReturnType,
} from "convex/server";
import type * as Refunds from "@/convex/operations/refunds";
import type { OrderCardSummary } from "@/convex/operations/orderCardContracts";
import type { Doc } from "@/convex/_generated/dataModel";
type Endpoints = ApiFromModules<{ refunds: typeof Refunds }>["refunds"];
export const refundSnapshotRef = makeFunctionReference<
  "query",
  Endpoints["snapshot"]["_args"],
  Endpoints["snapshot"]["_returnType"]
>("operations/refunds:snapshot");
export const refundDetailRef = makeFunctionReference<
  "query",
  Endpoints["detail"]["_args"],
  Endpoints["detail"]["_returnType"]
>("operations/refunds:detail");
export const refundMineSnapshotRef = makeFunctionReference<
  "query",
  Endpoints["mineSnapshot"]["_args"],
  Endpoints["mineSnapshot"]["_returnType"]
>("operations/refunds:mineSnapshot");
export const refundResultDetailRef = makeFunctionReference<
  "query",
  Endpoints["resultDetail"]["_args"],
  Endpoints["resultDetail"]["_returnType"]
>("operations/refunds:resultDetail");
export const refundResultReadRef = makeFunctionReference<
  "mutation",
  Endpoints["readResult"]["_args"],
  Endpoints["readResult"]["_returnType"]
>("operations/refunds:readResult");
export type RefundSnapshot = FunctionReturnType<Endpoints["snapshot"]>;
export type RefundMineSnapshot = FunctionReturnType<Endpoints["mineSnapshot"]>;
export type RefundResult = NonNullable<
  FunctionReturnType<Endpoints["resultDetail"]>
>;

/** Refund views show the confirmed receipt rather than the customer's payment choice. */
export function refundPaymentFacts(
  facts: OrderCardSummary | undefined,
  record: Doc<"orderFinancialRecords"> | null,
) {
  if (!facts || !record?.receipt) return facts;
  if (facts.payment?.receivedCents !== undefined) return facts;
  const receipt = record.receipt;
  return {
    ...facts,
    payment: {
      method: receipt.method,
      cashChange:
        receipt.method === "cash"
          ? (receipt.changeCents ?? 0) > 0
            ? ("change" as const)
            : ("exact" as const)
          : null,
      cashTenderCents: receipt.tenderCents,
      changeCents: receipt.changeCents,
    },
  };
}

export function refundRecordedAmount(
  record: Doc<"orderFinancialRecords"> | null,
) {
  if (!record?.refunds?.length) return null;
  const offset = record.refundNotice?.refundOffset ?? record.refunds.length - 1;
  const refunds = record.refunds.slice(offset);
  return refunds.length
    ? refunds.reduce((sum, refund) => sum + refund.amountCents, 0)
    : null;
}

export function refundIsComplete(record: Doc<"orderFinancialRecords"> | null) {
  return Boolean(
    record &&
    record.state !== "pending" &&
    record.checked?.differenceCents === 0 &&
    refundRecordedAmount(record) !== null,
  );
}

export function refundPresentedAmount(
  record: Doc<"orderFinancialRecords"> | null,
  status: { amountCents: number } | null,
  totalCents: number,
) {
  return (
    status?.amountCents ??
    (refundIsComplete(record) ? refundRecordedAmount(record)! : totalCents)
  );
}
