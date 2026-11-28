import { useState } from "react";

export const deliveryStages = [
  ["received", "Recebidos", undefined],
  ["preparing", "Em preparo", undefined],
  ["ready", "Prontos", undefined],
  ["delivery", "Entrega", "delivery_route"],
  ["settlement", "Acerto", "settlement"],
  ["completed", "Concluídos", "delivery_completed"],
] as const;

export type CatalogStage = (typeof deliveryStages)[number][0] | "accepted" | "returning";
export type PresencialStage =
  "open" | "preparing" | "ready" | "delivered" | "served" | "completed";
export type PresencialSection = "balcao" | "mesa";
export type OrderDestination =
  | { origin: "catalog"; stage: CatalogStage }
  | {
      origin: "presencial";
      stage: PresencialStage;
      section?: PresencialSection;
    };
export function useSettlementQueueCompletion(
  pendingSettlements: number | undefined,
  pendingReturns: number | undefined,
) {
  const [hadSettlement, setHadSettlement] = useState(false);
  if (pendingSettlements !== undefined && pendingSettlements > 0 && !hadSettlement) {
    setHadSettlement(true);
  }
  return hadSettlement && pendingSettlements === 0 && pendingReturns === 0;
}
