import { v, type Infer } from "convex/values";
import type { Id } from "../_generated/dataModel";
import { basketActor, basketFact, basketOrder } from "./basketContracts";
import { accountSnapshot } from "./accountingContracts";

export const differencePresets = {
  surplus: { code: "CX-SOBRA", name: "Sobras de caixa", kind: "revenue" },
  shortage: { code: "CX-QUEBRA", name: "Quebras de caixa", kind: "expense" },
  employee: { code: "CX-APURAR", name: "Diferenças a apurar", kind: "movement" },
} as const;
const differencePreset = v.union(v.literal("surplus"), v.literal("shortage"), v.literal("employee"));
export const differenceLineInput = v.union(
  v.object({ preset: differencePreset, cents: v.number(), employeeId: v.optional(v.id("operators")) }),
  v.object({ accountId: v.id("financialAccounts"), accountVersion: v.number(), cents: v.number() }),
);
const differenceLine = v.object({
  cents: v.number(), name: v.string(), preset: v.optional(differencePreset),
  account: v.optional(accountSnapshot), employee: v.optional(basketActor),
});
const differenceReview = v.object({
  id: v.string(), expectedCents: v.number(), countedCents: v.number(), reason: v.string(),
  lines: v.array(differenceLine), submitted: basketFact, approved: v.optional(basketFact),
});

export const shiftState = v.union(v.literal("open"), v.literal("closing"), v.literal("closed"));
export const shiftDestination = v.union(v.literal("handoff"), v.literal("safe"), v.literal("deposit"));
export const handoffTaskInput = v.object({
  title: v.string(),
  responsibleId: v.id("operators"),
  dueAt: v.number(),
});
export const handoffTaskLimit = 50;
export const handoffTaskTitleLimit = 90;
const handoffTask = v.object({
  title: v.string(),
  responsible: basketActor,
  dueAt: v.number(),
});
export const shiftTransfer = v.object({
  destination: shiftDestination,
  amountCents: v.number(),
  recipient: v.optional(basketActor),
  reference: v.optional(v.string()),
  confirmed: v.optional(basketFact),
  soloShift: v.optional(v.literal(true)),
  tasks: v.optional(v.array(handoffTask)),
});
export const cashShiftFields = {
  unit: v.string(),
  owner: basketActor,
  status: shiftState,
  opened: basketFact,
  openingCents: v.number(),
  previousShiftId: v.optional(v.id("cashShifts")),
  counted: v.optional(v.object({ cents: v.number(), fact: basketFact })),
  differenceReview: v.optional(differenceReview),
  transfers: v.array(shiftTransfer),
  closed: v.optional(basketFact),
  recounts: v.optional(v.array(v.object({ fact: basketFact, reason: v.string(), difference: v.optional(differenceReview) }))),
};
export const cashCardPayoutFields = {
  unit: v.string(),
  shiftId: v.id("cashShifts"),
  sourceKey: v.string(),
  sourceNumber: v.optional(v.string()),
  grossCents: v.number(),
  netCents: v.number(),
  account: v.object({ id: v.id("financialAccounts"), code: v.string(), name: v.string(), version: v.number() }),
  reference: v.string(),
  settledAt: v.number(),
  fact: basketFact,
};
export const manualCashOperation = v.union(v.literal("in"), v.literal("out"), v.literal("transfer"));
export const manualCashAccount = v.object({ id: v.id("financialAccounts"), version: v.number() });
export const cashManualMovementFields = {
  unit: v.string(), shiftId: v.id("cashShifts"), operationId: v.string(), fingerprint: v.string(),
  operation: manualCashOperation, cents: v.number(), drawerDeltaCents: v.number(),
  from: v.optional(accountSnapshot), to: v.optional(accountSnapshot), classification: v.optional(accountSnapshot),
  reversalOf: v.optional(v.id("cashManualMovements")),
  reference: v.string(), fact: basketFact,
};
export const manualCashLabels = { in: "Entrada avulsa", out: "Saída avulsa", transfer: "Transferência entre contas" } as const;
export const cashShiftLedgerOrigin = v.union(
  v.object({ kind: v.literal("order"), order: basketOrder, eventId: v.id("orderFinancialEvents") }),
  v.object({ kind: v.literal("legacy"), saleId: v.id("vendas"), order: basketOrder }),
  v.object({ kind: v.literal("shift"), shiftId: v.id("cashShifts"), destination: v.optional(shiftDestination) }),
  v.object({ kind: v.literal("difference"), shiftId: v.id("cashShifts"), line: v.number() }),
  v.object({ kind: v.literal("manual"), movementId: v.id("cashManualMovements"), operation: manualCashOperation }),
);
export type ShiftDestination = Infer<typeof shiftDestination>;
export type HandoffTask = Infer<typeof handoffTask>;
export type HandoffTaskInput = Infer<typeof handoffTaskInput>;
export type ShiftDifference = Infer<typeof differenceReview>;
export type DifferenceLineInput = Infer<typeof differenceLineInput>;
export type CashShiftRow = {
  key: string;
  name: string;
  at: number;
  cents: number;
  method: "cash" | "pix" | "credit" | "debit" | "bank" | "movement" | "unknown";
  origin: Infer<typeof cashShiftLedgerOrigin>;
  number?: string;
  destination?: string;
  financialAccounts?: string[];
  account?: Infer<typeof accountSnapshot>;
  employee?: string;
  terminal?: string;
  paymentMethod?: "cash" | "pix" | "credit" | "debit";
  paymentReceipt?: { index: number; amountCents: number; at: number };
  reversalOf?: Id<"cashManualMovements">;
  payout?: { cents: number; destination: string; at: number; reference: string };
};
