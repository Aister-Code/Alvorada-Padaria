import { v, type Infer } from "convex/values";
import { attendanceSector } from "./attendanceContracts";

export const preparationState = v.union(
  v.literal("pending"),
  v.literal("in_progress"),
  v.literal("complete"),
);
export const preparationMode = v.union(
  v.literal("producao"),
  v.literal("atendimento"),
);
export const preparationActor = v.object({
  operatorId: v.id("operators"),
  name: v.string(),
  role: v.string(),
});
export const preparationItemState = v.object({
  itemKey: v.string(),
  state: preparationState,
  version: v.number(),
  startedAt: v.optional(v.number()),
  startedBy: v.optional(preparationActor),
  completedAt: v.optional(v.number()),
  completedBy: v.optional(preparationActor),
});
export const preparationEvent = v.object({
  orderId: v.id("catalogOperationalOrders"),
  requestId: v.id("catalogOrderRequests"),
  unit: v.literal("matriz"),
  origin: v.literal("catalog"),
  sector: attendanceSector,
  mode: preparationMode,
  actor: preparationActor,
  itemKey: v.string(),
  action: v.union(v.literal("start"), v.literal("complete")),
  previousState: preparationState,
  nextState: preparationState,
  version: v.number(),
  sourceVersion: v.number(),
  workVersion: v.number(),
  timestamp: v.number(),
});
export type PreparationEvent = Infer<typeof preparationEvent>;
export const publicPreparationStage = v.union(
  v.literal("accepted"),
  v.literal("separating"),
  v.literal("picked_up"),
  v.literal("cancelled"),
  v.literal("changed"),
  v.literal("submitted"),
  v.literal("preparing"),
  v.literal("ready"),
  v.literal("pickup_ready"),
  v.literal("en_route"),
  v.literal("delivered"),
);

// Operational projection contains choices and recipe only. Prices and customer data stay private.
export const preparationProduct = v.object({
  itemKey: v.string(),
  productKey: v.string(),
  name: v.string(),
  description: v.string(),
  quantity: v.number(),
  saleUnit: v.optional(v.union(v.literal("unidade"), v.literal("kg"))),
  note: v.string(),
  size: v.union(v.string(), v.null()),
  sizeLabel: v.string(),
  border: v.union(v.string(), v.null()),
  compositions: v.array(
    v.object({ label: v.union(v.string(), v.null()), description: v.string() }),
  ),
  sections: v.array(
    v.object({
      label: v.string(),
      description: v.union(v.string(), v.null()),
      additions: v.array(v.string()),
      removals: v.array(v.string()),
    }),
  ),
});
export type PreparationProduct = Infer<typeof preparationProduct>;
export const preparationDetail = v.object({
  orderId: v.id("catalogOperationalOrders"),
  protocol: v.string(),
  fulfillment: v.union(v.literal("delivery"), v.literal("pickup")),
  acceptedAt: v.number(),
  sector: attendanceSector,
  workVersion: v.number(),
  items: v.array(
    v.object({ product: preparationProduct, progress: preparationItemState }),
  ),
});
export type PreparationDetail = Infer<typeof preparationDetail>;
