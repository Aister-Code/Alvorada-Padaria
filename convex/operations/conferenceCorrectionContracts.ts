import { reasonAttachmentIds } from "./reasonMediaContracts";
import { v, type Infer } from "convex/values";
import { basketFact } from "./basketContracts";
import { sectorReturnTarget } from "./returnsContracts";
import { productionStation } from "../production/contracts";

export const readyDeliveryProblemCode = v.union(
  v.literal("package"), v.literal("label"), v.literal("missing"),
  v.literal("wrong"), v.literal("quantity"), v.literal("removal"),
  v.literal("extra"), v.literal("prep"), v.literal("other"),
);
export type ReadyDeliveryProblemCode = Infer<typeof readyDeliveryProblemCode>;
export const readyDeliveryProblems = {
  package: { title: "Embalagem danificada", check: "Embalagem substituída e íntegra", target: "separacao", bag: true, detail: false },
  label: { title: "Identificação errada", check: "Identificação confere com o pedido", target: "separacao", bag: true, detail: false },
  missing: { title: "Item faltando", check: "Item incluído e conferido", target: "separacao", bag: false, detail: false },
  wrong: { title: "Item errado", check: "Item correto conferido", target: "separacao", bag: false, detail: false },
  quantity: { title: "Quantidade incorreta", check: "Quantidade corrigida e conferida", target: "separacao", bag: false, detail: false },
  removal: { title: "Retirada não respeitada", check: "Retirada do pedido conferida", target: "cozinha", bag: false, detail: true },
  extra: { title: "Adicional faltando", check: "Adicional do pedido conferido", target: "cozinha", bag: false, detail: true },
  prep: { title: "Preparo incorreto", check: "Preparo corrigido e conferido", target: "cozinha", bag: false, detail: true },
  other: { title: "Outro problema", check: "Correção descrita conferida", target: "separacao", bag: false, detail: true },
} as const;
export const readyDeliveryBag = "pedido:sacola";
export const readyDeliveryProblem = v.object({
  code: readyDeliveryProblemCode,
  detail: v.optional(v.string()),
  quantity: v.optional(v.number()),
  returned: v.optional(basketFact),
});

export const conferenceCorrection = v.object({
  id: v.string(),
  itemKey: v.string(),
  itemName: v.string(),
  target: sectorReturnTarget,
  station: v.optional(productionStation),
  reason: v.string(),
  readyProblem: v.optional(readyDeliveryProblem),
  attachmentIds: reasonAttachmentIds,
  reported: basketFact,
  recipient: v.optional(
    v.object({
      operatorId: v.id("operators"),
      name: v.string(),
      role: v.string(),
      originalId: v.id("operators"),
      originalName: v.string(),
    }),
  ),
  requiresReturn: v.boolean(),
  authorized: v.optional(
    v.object({ fact: basketFact, returnId: v.id("orderSectorReturnEvents") }),
  ),
  corrected: v.optional(
    v.object({ fact: basketFact, fingerprint: v.string() }),
  ),
  verified: v.optional(basketFact),
});
export type ConferenceCorrection = Infer<typeof conferenceCorrection>;
export function activeCorrections(row: {
  corrections?: ConferenceCorrection[];
}) {
  return (row.corrections ?? []).filter((issue) => !issue.verified);
}
export function correctionReady(
  issue: ConferenceCorrection,
  fingerprint: string,
) {
  return (
    !!issue.corrected &&
    issue.corrected.fingerprint === fingerprint &&
    (!issue.requiresReturn || !!issue.authorized)
  );
}
export function correctionsPending(
  row: { corrections?: ConferenceCorrection[] },
  fingerprint: string,
) {
  return activeCorrections(row).some(
    (issue) => Boolean(issue.readyProblem) || !correctionReady(issue, fingerprint),
  );
}
