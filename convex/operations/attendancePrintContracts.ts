import { v, type Infer } from "convex/values";
import { basketActor, basketOrder } from "./basketContracts";
import { businessIdentity } from "../business/contracts";

export const attendancePrintKind = v.union(
  v.literal("conference"),
  v.literal("payment"),
  v.literal("test"),
  v.literal("production"),
);
export const printJobState = v.union(
  v.literal("queued"),
  v.literal("processing"),
  v.literal("sent"),
  v.literal("failed"),
  v.literal("uncertain"),
);
export const printFailure = v.union(
  v.literal("printer_unavailable"),
  v.literal("print_failed"),
  v.literal("confirmation_lost"),
);
const printedActor = v.object({ name: v.string(), id: v.optional(v.string()) });
export const printedPayment = v.object({
  key: v.string(),
  method: v.string(),
  amountCents: v.number(),
  at: v.number(),
  actor: printedActor,
  tenderCents: v.union(v.number(), v.null()),
  changeCents: v.union(v.number(), v.null()),
  tipCents: v.optional(v.number()),
});
export const attendancePrintDocument = v.object({
  kind: attendancePrintKind,
  number: v.string(),
  issuedAt: v.number(),
  company: v.union(businessIdentity, v.null()),
  orderNumber: v.string(),
  customer: v.string(),
  modality: v.string(),
  attendant: v.union(printedActor, v.null()),
  receivables: v.optional(
    v.object({
      clientCode: v.string(),
      format: v.union(v.literal("summary"), v.literal("detailed")),
      overdueCents: v.number(),
      accounts: v.array(
        v.object({
          key: v.string(),
          number: v.string(),
          installment: v.number(),
          purchasedAt: v.union(v.number(), v.null()),
          dueAt: v.union(v.number(), v.null()),
          amountCents: v.number(),
          appliedCents: v.number(),
          balanceCents: v.number(),
          seller: v.union(printedActor, v.null()),
          modality: v.string(),
          items: v.array(
            v.object({
              key: v.string(),
              name: v.string(),
              quantity: v.number(),
              saleUnit: v.string(),
              subtotalCents: v.number(),
              details: v.array(
                v.object({ label: v.string(), text: v.string() }),
              ),
            }),
          ),
        }),
      ),
    }),
  ),
  conferenceReviewer: v.optional(v.union(printedActor, v.null())),
  deliveryPayment: v.optional(
    v.object({
      parts: v.array(v.object({ method: v.string(), amountCents: v.number() })),
      tenderCents: v.union(v.number(), v.null()),
      changeCents: v.number(),
      cashCents: v.number(),
      invalid: v.boolean(),
      fundCents: v.number(),
      acknowledged: v.boolean(),
    }),
  ),
  issuedBy: printedActor,
  items: v.array(
    v.object({
      key: v.string(),
      name: v.string(),
      quantity: v.number(),
      saleUnit: v.string(),
      subtotalCents: v.number(),
      details: v.array(v.object({ label: v.string(), text: v.string() })),
    }),
  ),
  subtotalCents: v.number(),
  interestCents: v.optional(v.number()),
  discountCents: v.number(),
  deliveryCents: v.number(),
  totalCents: v.number(),
  receivedCents: v.number(),
  refundedCents: v.number(),
  balanceCents: v.number(),
  paymentIssue: v.boolean(),
  payments: v.array(printedPayment),
  selectedPaymentKeys: v.array(v.string()),
  paidItems: v.optional(
    v.array(
      v.object({
        name: v.string(),
        quantity: v.number(),
        amountCents: v.number(),
        valueOnly: v.optional(v.boolean()),
      }),
    ),
  ),
  appliedCreditCents: v.optional(v.number()),
  balanceCreditCents: v.optional(v.number()),
  paperWidthMm: v.literal(80),
  printableWidthMm: v.literal(72),
  production: v.optional(
    v.object({
      revision: v.number(),
      complement: v.boolean(),
      currentItems: v.array(v.string()),
      parts: v.array(
        v.object({
          station: v.string(),
          responsible: v.union(printedActor, v.null()),
          items: v.array(
            v.object({
              key: v.string(),
              name: v.string(),
              quantity: v.number(),
              saleUnit: v.string(),
              action: v.union(
                v.literal("prepare"),
                v.literal("replace"),
                v.literal("cancel"),
              ),
              details: v.array(
                v.object({ label: v.string(), text: v.string() }),
              ),
            }),
          ),
        }),
      ),
    }),
  ),
});
export type AttendancePrintDocument = Infer<typeof attendancePrintDocument>;
export type PrintedPayment = Infer<typeof printedPayment>;
export type PrintJobState = Infer<typeof printJobState>;

export const cashPrintDocumentFields = {
  unit: v.string(),
  order: v.optional(basketOrder),
  orderKey: v.string(),
  fingerprint: v.string(),
  document: attendancePrintDocument,
  issuedBy: basketActor,
};
export const cashPrintJobFields = {
  unit: v.string(),
  order: v.optional(basketOrder),
  orderKey: v.string(),
  documentId: v.id("cashPrintDocuments"),
  requestId: v.string(),
  requestFingerprint: v.string(),
  actorId: v.id("operators"),
  requestedBy: basketActor,
  createdAt: v.number(),
  updatedAt: v.number(),
  state: printJobState,
  copies: v.number(),
  reprint: v.boolean(),
  attempt: v.number(),
  attemptId: v.optional(v.string()),
  leaseUntil: v.optional(v.number()),
  stationId: v.optional(v.id("cashPrintStations")),
  failure: v.optional(printFailure),
  sentAt: v.optional(v.number()),
};
export const cashPrintStationFields = {
  unit: v.string(),
  label: v.string(),
  model: v.literal("Elgin i9"),
  printerName: v.string(),
  paperWidthMm: v.literal(80),
  copies: v.number(),
  enabled: v.boolean(),
  productionOnSend: v.optional(v.boolean()),
  version: v.number(),
  secretHash: v.string(),
  updatedAt: v.number(),
  updatedBy: basketActor,
  lastSeenAt: v.optional(v.number()),
  ready: v.optional(v.boolean()),
  failure: v.optional(printFailure),
};
export const cashPrintEventFields = {
  unit: v.string(),
  orderKey: v.string(),
  jobId: v.id("cashPrintJobs"),
  at: v.number(),
  action: v.union(
    v.literal("queued"),
    v.literal("retry"),
    v.literal("claimed"),
    v.literal("sent"),
    v.literal("failed"),
    v.literal("uncertain"),
  ),
  actorName: v.string(),
  attempt: v.number(),
  requestId: v.optional(v.string()),
};
export const cashPrintScope = { credential: v.string(), unit: v.string() };
export const cashPrintOrderScope = { ...cashPrintScope, order: basketOrder };

export function canReadAttendancePrints(
  actor:
    | {
        role: string;
        functionsByUnit?: { unit: string; functions: string[] }[];
      }
    | null
    | undefined,
  unit: string,
) {
  if (!actor) return false;
  const roles = [
    "proprietaria",
    "proprietario",
    "gerente",
    "caixa",
    "atendente",
    "financeiro",
    "delivery",
  ];
  return (
    roles.includes(actor.role) ||
    (
      actor.functionsByUnit?.find((row) => row.unit === unit)?.functions ?? []
    ).some((role) => roles.includes(role))
  );
}
