import { v, type Infer } from "convex/values";
import { operationalSector } from "../catalog/operationalOverviewModel";
import { basketOrder } from "./basketContracts";
import { deliveryFilters } from "./deliveryFilterContracts";
import { chatStatus, chatStoredTarget } from "../chat/nativeContracts";
import { encomendaStage, encomendaPeriod } from "../encomendas/contracts";

// DEC-337: callers choose an existing queue, never an arbitrary query or customer collection.
export const stageConversationSelection = v.union(
  v.object({
    kind: v.literal("encomendas"),
    period: encomendaPeriod,
    stage: v.optional(encomendaStage),
  }),
  v.object({
    kind: v.literal("journey"),
    view: v.union(
      v.literal("ready"),
      v.literal("delivery"),
      v.literal("returning"),
      v.literal("settlement"),
      v.literal("completed"),
    ),
  }),
  v.object({
    kind: v.literal("catalog"),
    view: v.union(
      v.literal("received"),
      v.literal("accepted"),
      v.literal("preparing"),
      v.literal("started"),
      v.literal("ready"),
      v.literal("delivery"),
      v.literal("completed"),
      v.literal("history"),
      v.literal("all"),
    ),
  }),
  v.object({ kind: v.literal("sector"), sector: operationalSector }),
  v.object({
    kind: v.literal("presencial"),
    view: v.union(
      v.literal("balcao"),
      v.literal("mesa"),
      v.literal("history"),
      v.literal("open"),
      v.literal("preparing"),
      v.literal("ready"),
      v.literal("delivered"),
      v.literal("served"),
      v.literal("completed"),
    ),
    section: v.optional(v.union(v.literal("balcao"), v.literal("mesa"))),
  }),
  v.object({ kind: v.literal("conference"), history: v.optional(v.boolean()) }),
  v.object({
    kind: v.literal("dispatch"),
    view: v.union(
      v.literal("ready"),
      v.literal("assigned"),
      v.literal("en_route"),
      v.literal("delivered"),
    ),
    mode: v.union(v.literal("atendimento"), v.literal("delivery")),
    filters: v.optional(deliveryFilters),
  }),
  v.object({
    kind: v.literal("finance"),
    view: v.union(
      v.literal("receivable"),
      v.literal("check"),
      v.literal("settlement"),
      v.literal("finalized"),
      v.literal("comandas"),
      v.literal("completion"),
    ),
    mode: v.union(
      v.literal("atendimento"),
      v.literal("delivery"),
      v.literal("caixa"),
    ),
    filters: v.optional(deliveryFilters),
  }),
  v.object({
    kind: v.literal("basket"),
    view: v.union(v.literal("pending"), v.literal("received")),
  }),
  v.object({
    kind: v.literal("production"),
    origin: v.union(v.literal("catalog"), v.literal("presencial")),
    sector: v.union(v.literal("cozinha"), v.literal("atendimento")),
  }),
  v.object({ kind: v.literal("legacyCaixa") }),
);
export type StageConversationSelection = Infer<
  typeof stageConversationSelection
>;
export const stageConversation = v.object({
  order: basketOrder,
  name: v.string(),
  recipientKey: v.string(),
  target: chatStoredTarget,
  threadId: v.union(v.id("erpChatThreads"), v.null()),
  protocol: v.string(),
  submittedAt: v.optional(v.number()),
  status: v.union(chatStatus, v.null()),
  unreadCount: v.optional(v.number()),
});
export type StageConversation = Infer<typeof stageConversation>;
