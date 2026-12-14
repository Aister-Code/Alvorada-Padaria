import { v } from "convex/values";
import { basketOrder } from "./basketContracts";

export const receivedProblemReason = v.union(v.literal("quantity"), v.literal("address"), v.literal("options"));
export const receivedProblemLabels = {
  quantity: { name: "Quantidade a revisar", check: "Quantidade solicitada confirmada" },
  address: { name: "Endereço incompleto", check: "Endereço conferido e completo" },
  options: { name: "Personalização a revisar", check: "Personalização conferida" },
};
const fact = v.object({ actorId: v.id("operators"), at: v.number(), operationId: v.string() });
export const receivedProblemFields = {
  unit: v.string(), order: basketOrder, orderKey: v.string(), version: v.number(),
  reason: receivedProblemReason, itemKey: v.optional(v.string()), target: v.string(), detail: v.string(),
  attachmentIds: v.array(v.id("operationalReasonAttachments")),
  state: v.union(v.literal("awaiting"), v.literal("check"), v.literal("returned"), v.literal("confirmed")),
  reported: fact, adjusted: v.optional(fact), returned: v.optional(fact), confirmed: v.optional(fact),
};
