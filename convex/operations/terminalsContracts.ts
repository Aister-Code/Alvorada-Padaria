import { v, type Infer } from "convex/values";
import { basketFact } from "./basketContracts";

export const terminalBrand = v.union(v.literal("Sipag"), v.literal("Cielo"));
export const terminalIdentity = v.object({
  name: v.string(),
  brand: terminalBrand,
  terminalNumber: v.string(),
  active: v.boolean(),
});
export const terminalSnapshot = v.object({
  id: v.id("paymentTerminals"),
  name: v.string(),
  brand: terminalBrand,
  terminalNumber: v.string(),
  version: v.number(),
  holderId: v.optional(v.id("operators")),
  holderName: v.optional(v.string()),
});
export const terminalAction = v.union(
  v.literal("save"),
  v.literal("issue"),
  v.literal("transfer"),
  v.literal("accept"),
  v.literal("request_return"),
  v.literal("keep_for_outing"),
  v.literal("undo_return_request"),
  v.literal("return"),
  v.literal("correct_return"),
  v.literal("report_issue"),
  v.literal("resolve_issue"),
);
export type TerminalAction = Infer<typeof terminalAction>;
export const terminalSector = v.union(v.literal("caixa"), v.literal("balcao"), v.literal("mesas"), v.literal("delivery"));
export type TerminalSector = Infer<typeof terminalSector>;
export const terminalDestination = v.object({
  sector: terminalSector,
  operatorId: v.optional(v.id("operators")),
});
export const terminalHandoff = v.object({
  destination: terminalDestination,
  destinationName: v.optional(v.string()),
  requested: basketFact,
  approved: v.optional(basketFact),
});
export const terminalEventAction = v.union(
  terminalAction,
  v.literal("custody_requested"),
  v.literal("custody_approved"),
  v.literal("custody_transferred"),
  v.literal("custody_collected"),
  v.literal("custody_cancelled"),
);
export const terminalSectorLabels = { caixa: "Caixa", balcao: "Balcão", mesas: "Mesas", delivery: "Delivery" } satisfies Record<TerminalSector, string>;
export const terminalShift = v.object({
  periodId: v.id("deliveryCourierPeriods"),
  startAt: v.number(),
  endAt: v.number(),
});
export const terminalFields = {
  unit: v.string(),
  ...terminalIdentity.fields,
  version: v.number(),
  sector: v.optional(terminalSector),
  handoff: v.optional(terminalHandoff),
  holderId: v.optional(v.id("operators")),
  holderName: v.optional(v.string()),
  holderShift: v.optional(terminalShift),
  issued: v.optional(basketFact),
  custody: v.optional(v.object({
    accepted: v.optional(basketFact),
    returnRequested: v.optional(basketFact),
  })),
  returned: v.optional(basketFact),
  issue: v.optional(v.string()),
  issueFact: v.optional(basketFact),
  updated: basketFact,
};
