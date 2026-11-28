import { v, type Infer } from "convex/values";
import { basketActor, basketFact, basketOrder } from "./basketContracts";
import { productionStation } from "../production/contracts";
import { reasonAttachmentIds } from "./reasonMediaContracts";
import { bagInputValidator } from "../catalog/bagContracts";

export const correctionTaskState = v.union(
  v.literal("pending"),
  v.literal("corrected"),
  v.literal("received"),
  v.literal("delivered"),
);
export const correctionTaskDestination = v.union(
  v.literal("sender"),
  v.literal("table"),
);
export const correctionTaskAction = v.union(
  v.literal("authorize"),
  v.literal("correct"),
  v.literal("receive"),
  v.literal("deliver"),
  v.literal("reopen"),
);
export const preparingDeliveryProblemCode = v.union(v.literal("removal"), v.literal("extra"), v.literal("prep"));
export const preparingDeliveryProblem = v.object({
  code: preparingDeliveryProblemCode,
  detail: v.string(),
  returned: v.optional(v.literal(true)),
});
export const preparingDeliveryProblemLabels = {
  removal: { name: "Retirada não respeitada", check: "Retirada respeitada" },
  extra: { name: "Adicional incorreto", check: "Adicional conferido" },
  prep: { name: "Preparo incorreto", check: "Preparo corrigido" },
} satisfies Record<Infer<typeof preparingDeliveryProblemCode>, { name: string; check: string }>;
export const correctionTaskFields = {
  unit: v.string(),
  order: basketOrder,
  orderKey: v.string(),
  version: v.number(),
  state: correctionTaskState,
  number: v.string(),
  customer: v.string(),
  channel: v.string(),
  table: v.optional(v.string()),
  itemKey: v.string(),
  productId: v.id("products"),
  itemName: v.string(),
  quantity: v.number(),
  station: productionStation,
  recipient: basketActor,
  substituteForName: v.optional(v.string()),
  destination: correctionTaskDestination,
  reason: v.string(),
  preparingProblem: v.optional(preparingDeliveryProblem),
  attachmentIds: reasonAttachmentIds,
  reported: basketFact,
  requiresAuthorization: v.boolean(),
  authorized: v.optional(basketFact),
  corrected: v.optional(basketFact),
  received: v.optional(basketFact),
  delivered: v.optional(basketFact),
  itemFingerprint: v.string(),
  updatedAt: v.number(),
  changeId: v.optional(v.id("orderChanges")),
  sourceChangeId: v.optional(v.id("orderChanges")),
  completedMessage: v.optional(v.string()),
  communicationOnly: v.optional(v.boolean()),
  replacementItemKey: v.optional(v.string()),
  replacementItemName: v.optional(v.string()),
  previousUnitCents: v.optional(v.number()),
  unitCents: v.optional(v.number()),
  previousTotalCents: v.optional(v.number()),
  totalCents: v.optional(v.number()),
  exchangeInput: v.optional(bagInputValidator),
  exchangeQuantity: v.optional(v.number()),
};
export const correctionTaskEventFields = {
  unit: v.string(),
  taskId: v.id("orderCorrectionTasks"),
  orderKey: v.string(),
  version: v.number(),
  action: v.string(),
  fact: basketFact,
  note: v.string(),
  attachmentIds: reasonAttachmentIds,
  before: v.string(),
  after: v.string(),
};
export const correctionTaskReportArgs = {
  credential: v.string(),
  unit: v.string(),
  order: basketOrder,
  itemKey: v.string(),
  recipientId: v.id("operators"),
  destination: correctionTaskDestination,
  reason: v.string(),
  attachmentIds: reasonAttachmentIds,
  expectedFingerprint: v.string(),
  operationId: v.string(),
};
export const correctionTaskReportValidator = v.object(correctionTaskReportArgs);
export type CorrectionTaskReport = Infer<typeof correctionTaskReportValidator>;
export const correctionTaskNames = {
  pending: "A corrigir",
  corrected: "A conferir",
  received: "A entregar",
  delivered: "Concluída",
} as const;
