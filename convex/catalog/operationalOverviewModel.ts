import { v, type Infer } from "convex/values";
import type { SectorProgress } from "./trackingProgress";

export const operationalSectors = [
  "atendimento",
  "preparo",
  "separacao",
  "expedicao",
  "entregas",
  "caixa",
  "arquivo",
] as const;
export const operationalSector = v.union(
  v.literal("atendimento"),
  v.literal("preparo"),
  v.literal("separacao"),
  v.literal("expedicao"),
  v.literal("entregas"),
  v.literal("caixa"),
  v.literal("arquivo"),
);
export type OperationalSector = Infer<typeof operationalSector>;
export const operationalSectorLabels: Record<OperationalSector, string> = {
  atendimento: "Atendimento",
  preparo: "Preparo",
  separacao: "Separação e conferência",
  expedicao: "Expedição",
  entregas: "Entregas",
  caixa: "Caixa",
  arquivo: "Finalizados e cancelados",
};

// A unique next physical/financial action, based on recorded facts. Parallel
// kitchen/separation progress stays on the same canonical order card.
export function operationalSectorFor(facts: {
  cancelled: boolean;
  accepted: boolean;
  sectors: SectorProgress[];
  ready: boolean;
  released: boolean;
  physicalComplete: boolean;
  dispatchState?: "assigned" | "en_route" | "delivered";
  financialState?: "pending" | "settled" | "finalized";
}): OperationalSector {
  if (facts.cancelled || facts.financialState === "finalized") return "arquivo";
  if (!facts.accepted) return "atendimento";
  if (facts.physicalComplete) return "caixa";
  if (facts.dispatchState === "en_route") return "entregas";
  if (
    !facts.ready &&
    facts.sectors.some(
      (sector) => sector.sector === "cozinha" && sector.state !== "complete",
    )
  )
    return "preparo";
  if (!facts.ready || !facts.released) return "separacao";
  return "expedicao";
}
