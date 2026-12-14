import { v, type Infer } from "convex/values";

export const basketOrder = v.union(
  v.object({
    kind: v.literal("catalog"),
    requestId: v.id("catalogOrderRequests"),
  }),
  v.object({ kind: v.literal("presencial"), pedidoId: v.id("pedidos") }),
);
export type BasketOrder = Infer<typeof basketOrder>;
export const basketState = v.union(
  v.literal("in_use"),
  v.literal("returned"),
  v.literal("received"),
);
export type BasketState = Infer<typeof basketState>;
export const basketActor = v.object({
  operatorId: v.id("operators"),
  name: v.string(),
  role: v.string(),
});
export const basketFact = v.object({ actor: basketActor, at: v.number() });
export const basketAction = v.union(
  v.literal("issue"),
  v.literal("return"),
  v.literal("receive"),
  v.literal("report_issue"),
  v.literal("resolve_issue"),
);
export type BasketAction = Infer<typeof basketAction>;

// This gate does not record payment, delivery or a sale. Their checkpoints
// must supply confirmed facts; unknown facts never mean a completed service.
export function canFinalizeService(facts: {
  deliveryOrServiceConfirmed: boolean;
  paymentConfirmed: boolean;
  settlementConfirmed: boolean;
  outstandingIssues: boolean;
  baskets: Array<{ state: BasketState; issue?: string | null }>;
}) {
  return (
    facts.deliveryOrServiceConfirmed === true &&
    facts.paymentConfirmed === true &&
    facts.settlementConfirmed === true &&
    facts.outstandingIssues === false
  );
}

export function basketCompletionGate(
  _basket: { state: BasketState; issue?: string | null } | null,
) {
  // DEC371: archived basket facts never block current service completion.
  void _basket;
  return true;
}
