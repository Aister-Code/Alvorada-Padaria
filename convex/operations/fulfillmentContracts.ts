import type { Doc } from "../_generated/dataModel";
import { isManagerRole } from "../auth/rolePermissions";
import { correctionsPending } from "./conferenceCorrectionContracts";
export function isConferenceRecipient(
  row: Pick<Doc<"orderConferences">, "owner" | "designated">,
  actor: Doc<"operators">,
) {
  return (
    isManagerRole(actor.role) ||
    (row.owner
      ? row.owner.actor.operatorId === actor._id
      : row.designated?.operatorId === actor._id)
  );
}

/** Current confirmation, with the previous combined release retained for history. */
export function confirmedConference(
  row: Pick<
    Doc<"orderConferences">,
    | "confirmation"
    | "version"
    | "state"
    | "fingerprint"
    | "courierReview"
    | "released"
    | "impediment"
    | "corrections"
  >,
  fingerprint: string,
) {
  if (correctionsPending(row, fingerprint)) return null;
  const released =
    ["released", "served", "picked_up"].includes(row.state) &&
    (row.fingerprint === fingerprint ||
      row.courierReview?.fingerprint === fingerprint);
  if (released && row.released) return row.confirmation?.fact ?? row.released;
  return !row.impediment &&
    row.confirmation?.version === row.version &&
    row.confirmation.fingerprint === fingerprint
    ? row.confirmation.fact
    : null;
}

export const conferenceStateNames = {
  pending: "A conferir",
  claimed: "Em conferência",
  released: "Liberado",
  served: "Servido",
  picked_up: "Retirado",
};
export const conferenceActionNames: Record<string, string> = {
  assign: "Responsável pela conferência designado",
  forwarded: "Encaminhado para conferência",
  returned: "Retornado para o setor",
  claim: "Pedido assumido",
  impediment: "Impedimento informado",
  refresh: "Conferência atualizada",
  number: "Cestinhas numeradas",
  prepare: "Preparo confirmado fisicamente",
  check: "Item conferido",
  confirm: "Pedido conferido",
  correction_reported: "Problema encaminhado ao setor",
  correction_authorized: "Retorno autorizado pela gerência",
  corrected: "Correção concluída",
  correction_invalidated: "Correção precisa ser confirmada novamente",
  release: "Pedido conferido e liberado",
  service: "Serviço confirmado",
  print: "Ficha preparada para impressão",
};

/** Authorized, factual production sheet. Printing does not record physical preparation. */
export type ProductionPrintDocument = {
  number: string;
  label: string;
  version: number;
  printedAt: number;
  printedBy: string;
  numbers: string[];
  preliminary?: "awaiting_acceptance" | "awaiting_forwarding";
  items: {
    name: string;
    quantity: number;
    saleUnit?: "unidade" | "kg";
    sector: "cozinha" | "atendimento";
    details: string[];
  }[];
};
export type ProductionPrintContext = {
  version: number;
  printFingerprint: string;
};
