import { v, type Infer } from "convex/values";
import { basketOrder } from "./basketContracts";
import { orderCardSummary } from "./orderCardContracts";

export const orderSearchScope = {
  credential: v.string(),
  unit: v.string(),
  context: v.union(
    v.literal("balcao"),
    v.literal("mesa"),
    v.literal("presencial"),
    v.literal("encomendas"),
    v.literal("catalog"),
    v.literal("deliveryQueue"),
    v.literal("dispatch"),
  ),
  mode: v.union(v.literal("atendimento"), v.literal("delivery")),
};
export const orderSearchScopeValidator = v.object(orderSearchScope);
export type OrderSearchScope = Infer<typeof orderSearchScopeValidator>;
export const orderSearchSource = v.union(
  v.literal("presencial"),
  v.literal("catalog"),
  v.literal("dispatch"),
);
export type OrderSearchSource = Infer<typeof orderSearchSource>;
export const orderSearchTarget = v.union(
  v.object({
    kind: v.literal("presencial"),
    section: v.union(v.literal("balcao"), v.literal("mesa")),
    stage: v.union(
      v.literal("open"),
      v.literal("preparing"),
      v.literal("ready"),
      v.literal("delivered"),
      v.literal("served"),
      v.literal("completed"),
      v.literal("history"),
    ),
  }),
  v.object({
    kind: v.literal("encomenda"),
    stage: v.union(
      v.literal("confirm"),
      v.literal("scheduled"),
      v.literal("preparing"),
      v.literal("ready"),
      v.literal("completed"),
      v.literal("cancelled"),
    ),
  }),
  v.object({
    kind: v.literal("catalog"),
    stage: v.union(
      v.literal("received"),
      v.literal("preparing"),
      v.literal("ready"),
      v.literal("delivery"),
      v.literal("returning"),
      v.literal("settlement"),
      v.literal("completed"),
      v.literal("history"),
    ),
  }),
  v.object({
    kind: v.literal("dispatch"),
    stage: v.union(
      v.literal("assigned"),
      v.literal("en_route"),
      v.literal("delivered"),
      v.literal("settlement"),
      v.literal("finalized"),
    ),
  }),
);
export type OrderSearchTarget = Infer<typeof orderSearchTarget>;
export const orderSearchEntry = v.object({
  key: v.string(),
  order: basketOrder,
  protocol: v.string(),
  name: v.string(),
  submittedAt: v.optional(v.number()),
  summary: orderCardSummary,
  target: orderSearchTarget,
  stageLabel: v.string(),
  rank: v.number(),
  matchedProduct: v.optional(v.string()),
  matchedField: v.optional(v.union(
    v.literal("name"),
    v.literal("phone"),
    v.literal("protocol"),
    v.literal("protocolPrefix"),
    v.literal("product"),
  )),
  active: v.boolean(),
  sortAt: v.number(),
});
export type OrderSearchEntry = Infer<typeof orderSearchEntry>;

export function orderSearchUsesNativePages(
  scope: Pick<OrderSearchScope, "context" | "mode">,
) {
  return (
    scope.context === "catalog" ||
    scope.context === "deliveryQueue" ||
    (scope.context === "dispatch" && scope.mode === "atendimento")
  );
}

export function orderSearchSources(
  scope: Pick<OrderSearchScope, "context" | "mode">,
): OrderSearchSource[] {
  if (scope.context === "dispatch" && scope.mode === "delivery")
    return ["dispatch"];
  return scope.context === "catalog" || scope.context === "deliveryQueue" || scope.context === "dispatch"
    ? ["presencial", "catalog"]
    : ["presencial"];
}

export function orderSearchLocation({ target, stageLabel }: Pick<OrderSearchEntry, "target" | "stageLabel">) {
  const sector = target.kind === "presencial" ? (target.section === "mesa" ? "Mesas" : "Balcão")
    : target.kind === "encomenda" ? "Encomendas" : "Delivery";
  const stage = target.kind === "catalog" && target.stage === "returning" ? "settlement" : target.stage;
  const label = stage === "history" ? "Histórico"
    : stage === "open" ? "Abertos"
    : target.kind === "catalog" && stage === "settlement" ? "Acerto" : stageLabel;
  return { sector, stage, label, title: `${sector} · ${label}` };
}

/** Sort only fetched candidates; pagination remains explicit and never truncates. */
export function sortOrderSearchResults(rows: readonly OrderSearchEntry[]) {
  return [...new Map(rows.map((row) => [row.key, row])).values()].sort(
    (a, b) =>
      a.rank - b.rank ||
      Number(b.active) - Number(a.active) ||
      b.sortAt - a.sortAt ||
      a.key.localeCompare(b.key),
  );
}
