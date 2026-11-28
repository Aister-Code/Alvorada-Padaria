import { productionStation } from "../production/contracts";
import { v, type Infer } from "convex/values";

// One approved routing rule for online and presencial; never infer from item names.
export function productionSectorFor(
  product: { subcategory?: string; origin?: string; productionSector?: string },
  category: { slug: string },
): "cozinha" | "atendimento" | null {
  let sector: "cozinha" | "atendimento";
  if (["pizzas", "lanches", "porcoes", "caldos"].includes(category.slug))
    sector = "cozinha";
  else if (["padaria", "conveniencia"].includes(category.slug))
    sector = "atendimento";
  else if (category.slug === "bebidas") {
    if (product.subcategory === "Sucos") sector = "cozinha";
    else if (product.origin === "revendido") sector = "atendimento";
    else return null;
  } else return null;
  return product.productionSector && product.productionSector !== sector
    ? null
    : sector;
}

export const attendanceSector = v.union(
  v.literal("cozinha"),
  v.literal("atendimento"),
);
export const attendanceRoute = v.object({
  itemKey: v.string(),
  name: v.string(),
  quantity: v.number(),
  sector: attendanceSector,
  station: v.optional(productionStation),
});
export const attendanceActor = v.object({
  operatorId: v.id("operators"),
  name: v.string(),
  role: v.string(),
});
export const acceptanceResultValidator = v.object({
  orderId: v.id("catalogOperationalOrders"),
  version: v.number(),
  sourceVersion: v.number(),
  state: v.literal("aceito"),
  acceptedAt: v.number(),
  acceptedBy: attendanceActor,
  routes: v.array(attendanceRoute),
});
export type CatalogAcceptanceResult = Infer<typeof acceptanceResultValidator>;
export const attendanceReviewValidator = v.object({
  version: v.number(),
  canAccept: v.boolean(),
  routes: v.array(attendanceRoute),
  accepted: v.union(acceptanceResultValidator, v.null()),
});
export type AttendanceReview = Infer<typeof attendanceReviewValidator>;
