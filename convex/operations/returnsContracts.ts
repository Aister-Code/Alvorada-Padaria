import { v, type Infer } from "convex/values";
import { basketFact, basketOrder } from "./basketContracts";

export const sectorReturnMode = v.union(
  v.literal("atendimento"),
  v.literal("caixa"),
  v.literal("delivery"),
  v.literal("producao"),
  v.literal("separacao"),
);
export const sectorReturnTarget = v.union(
  v.literal("cozinha"),
  v.literal("atendimento"),
  v.literal("separacao"),
);
export type SectorReturnMode = Infer<typeof sectorReturnMode>;
export type SectorReturnTarget = Infer<typeof sectorReturnTarget>;
export const sectorReturnOrderRef = v.union(
  basketOrder,
  v.object({
    kind: v.literal("catalogWork"),
    orderId: v.id("catalogOperationalOrders"),
  }),
);
export type SectorReturnOrderRef = Infer<typeof sectorReturnOrderRef>;
export const sectorReturnTargetNames: Record<SectorReturnTarget, string> = {
  cozinha: "Preparo na cozinha",
  atendimento: "Separação dos itens",
  separacao: "Separação e conferência",
};
export const sectorReturnEventFields = {
  unit: v.string(),
  order: basketOrder,
  orderKey: v.string(),
  version: v.number(),
  target: sectorReturnTarget,
  sourceStage: v.string(),
  returnTarget: v.optional(sectorReturnTarget),
  reason: v.string(),
  attachmentIds: v.optional(v.array(v.id("operationalReasonAttachments"))),
  preparationItem: v.optional(v.object({ key: v.string(), name: v.string() })),
  fact: basketFact,
  before: v.string(),
  after: v.string(),
};
export const sectorReturnResult = v.object({
  id: v.id("orderSectorReturnEvents"),
  version: v.number(),
  target: sectorReturnTarget,
});
