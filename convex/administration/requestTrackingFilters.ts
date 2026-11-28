import { v, type Infer } from "convex/values";
import { encomendaStageNames } from "../encomendas/contracts";

export const requestTrackingFilters = v.object({
  status: v.optional(
    v.union(v.literal("active"), v.literal("closed"), v.literal("all")),
  ),
  result: v.optional(
    v.union(
      v.literal("applied"),
      v.literal("rejected"),
      v.literal("corrected"),
    ),
  ),
  date: v.optional(v.union(v.literal("sent"), v.literal("updated"))),
  from: v.optional(v.string()),
  through: v.optional(v.string()),
  person: v.optional(v.id("operators")),
  role: v.optional(
    v.union(v.literal("requester"), v.literal("owner"), v.literal("decider")),
  ),
  stage: v.optional(v.string()),
});
export type RequestTrackingFilters = Infer<typeof requestTrackingFilters>;

const deliveryStages = [
  "Recebidos",
  "Em preparo",
  "Prontos",
  "Entrega",
  "Concluídos",
  "Cancelado",
];
export function requestStages(sector?: string): readonly string[] {
  if (sector === "Delivery") return deliveryStages;
  if (sector === "Balcão" || sector === "Mesas")
    return [
      "Aberto",
      "Em preparo",
      "Prontos",
      sector === "Mesas" ? "Servido" : "Entregue",
      "Concluídos",
      "Cancelado",
    ];
  if (sector === "Encomendas") return Object.values(encomendaStageNames);
  return [
    ...new Set([
      ...deliveryStages,
      "Aberto",
      "Entregue",
      "Servido",
      ...Object.values(encomendaStageNames),
    ]),
  ];
}
