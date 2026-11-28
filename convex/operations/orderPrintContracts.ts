import { v, type Infer } from "convex/values";
import { basketActor, basketOrder } from "./basketContracts";

export const preliminaryPrintStage = v.union(
  v.literal("awaiting_acceptance"),
  v.literal("awaiting_forwarding"),
);
export type PreliminaryPrintStage = Infer<typeof preliminaryPrintStage>;
export const preliminaryPrintDocument = v.object({
  number: v.string(),
  label: v.string(),
  version: v.number(),
  printedAt: v.number(),
  printedBy: v.string(),
  numbers: v.array(v.string()),
  preliminary: preliminaryPrintStage,
  items: v.array(
    v.object({
      name: v.string(),
      quantity: v.number(),
      saleUnit: v.optional(v.union(v.literal("unidade"), v.literal("kg"))),
      sector: v.union(v.literal("cozinha"), v.literal("atendimento")),
      details: v.array(v.string()),
    }),
  ),
});
export const orderPrintEmissionFields = {
  unit: v.string(),
  order: basketOrder,
  orderKey: v.string(),
  actorId: v.id("operators"),
  actor: basketActor,
  operationId: v.string(),
  operationFingerprint: v.string(),
  sourceFingerprint: v.string(),
  version: v.number(),
  document: preliminaryPrintDocument,
};
export const orderPrintHistoryEvent = v.object({
  _id: v.string(),
  action: v.literal("print"),
  fact: v.object({ actor: basketActor, at: v.number() }),
  preliminary: v.optional(preliminaryPrintStage),
});
export type OrderPrintHistoryEvent = Infer<typeof orderPrintHistoryEvent>;
