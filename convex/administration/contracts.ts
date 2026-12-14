import type { Id } from "../_generated/dataModel";
import { v } from "convex/values";
import type { AttentionArea } from "../catalog/managerIssueContracts";
import type { BasketOrder } from "../operations/basketContracts";
export const centralKind = v.union(v.literal("notice"), v.literal("request"));
export type CentralEntry = {
  key: string;
  fingerprint: string;
  source:
    | "message"
    | "catalog"
    | "pin"
    | "agenda"
    | "result"
    | "return"
    | "fulfillment"
    | "correction"
    | "cancellation"
    | "refund"
    | "delivery_pending"
    | "authorization";
  requiresAuthorization?: boolean;
  // Presentation only; mutations continue to enforce their native permissions.
  canAct?: boolean;
  canCorrect?: boolean;
  attachmentIds?: Id<"operationalReasonAttachments">[];
  originKeys?: string[];
  preparationComplete?: boolean;
  responsibleId?: string;
  deciderId?: string;
  requestedDate?: string;
  previousTotalCents?: number;
  totalCents?: number;
  financialAuthorization?: boolean;
  // Physical receipt remains owned by Dispatch; this entry is attention only.
  kind: "notice" | "request" | "task" | "result" | "issue";
  area: AttentionArea;
  title: string;
  note: string;
  date: string;
  sender: string;
  senderId: string;
  recipient: boolean;
  sent: boolean;
  closed: boolean;
  priority: number;
  version: number;
  messageId?: string;
  resetId?: string;
  taskId?: string;
  conferenceId?: string;
  changeId?: string;
  pendingDecision?: boolean;
  cancellationReply?: boolean;
  pendingFinance?: boolean;
  refundReply?: boolean;
  financialRecordId?: string;
  refundChangeId?: string;
  order?: BasketOrder;
  orderNumber?: string;
  customerName?: string;
  orderSectorLabel?: string;
  responsibleSectorLabel?: string;
  responsibleName?: string;
  substituteForName?: string;
  correctionReason?: string;
  correctionItemName?: string;
  conferenceDifference?: boolean;
  conferenceLabel?: string;
  conferenceReady?: boolean;
  conferenceResponsibleName?: string;
  conferenceSelfAssigned?: boolean;
  forwardedAt?: string;
  status: string;
  acknowledged: boolean;
  assumed: boolean;
  response: string;
  archived: boolean;
  recipients: { id: string; name: string; response: string; date: string }[];
};
// Notice receipt is separate from the entry's business response/assignment.
export type CentralNotification = Pick<
  CentralEntry,
  "key" | "fingerprint" | "title" | "area" | "sender" | "kind" | "date"
> & {
  acknowledged: boolean;
  source?: CentralEntry["source"];
  note?: string;
  conferenceDifference?: boolean;
  conferenceLabel?: string;
  conferenceReady?: boolean;
  conferenceResponsibleName?: string;
  conferenceSelfAssigned?: boolean;
  order?: BasketOrder;
  orderNumber?: string;
  customerName?: string;
  mesaNumero?: number;
  mesaArea?: string;
  orderSectorLabel?: string;
  responsibleSectorLabel?: string;
  responsibleName?: string;
  substituteForName?: string;
  correctionReason?: string;
  priority?: number;
  status?: string;
  canAcknowledge?: boolean;
  canCorrect?: boolean;
  changeId?: string;
  pendingDecision?: boolean;
  requiresAuthorization?: boolean;
  financialAuthorization?: boolean;
  correctionItemName?: string;
};
export const centralKindLabels = {
  notice: "Comunicado",
  request: "Solicitação",
  task: "Tarefa",
  result: "Resultado",
  issue: "Pendência",
};
export const centralStatusLabels: Record<string, string> = {
  delivery_receipt_pending: "Aguardando recebimento do entregador",
  refund_pending: "Devolução pendente",
  refund_check: "A conferir",
  refund_completed: "Devolução conferida",
  open: "A responder",
  correction_waiting: "Aguardando autorização da gerência",
  correction_working: "A corrigir",
  correction_preparation: "Aguardando preparo",
  correction_check: "A conferir",
  correction_delivery: "A entregar",
  reconference: "Aguardando nova conferência",
  correction_pending: "Correção pendente",
  analysis: "Em análise",
  resolved: "Resolvida",
  cancelled: "Cancelada",
  archived: "Arquivada",
  pending: "Aguardando resposta",
  approved: "Aprovada",
  rejected: "Recusada",
  pendente: "Pendente",
  em_andamento: "Em andamento",
  concluida: "Concluída",
  cancelada: "Cancelada",
  atrasada: "Atrasada",
};
export function centralEntryStatusLabel(
  entry: Pick<CentralEntry, "source" | "status"> &
    Partial<Pick<CentralEntry, "conferenceDifference" | "acknowledged">>,
) {
  if (entry.conferenceDifference)
    return entry.acknowledged ? "Ciente" : "Aguardando ciência";
  if (entry.source === "fulfillment") {
    const taskStatuses: Record<string, string> = {
      correction_pending: "Correção pendente",
      reconference: "Aguardando nova conferência",
      open: "A conferir",
      analysis: "Responsável definido",
      resolved: "Liberada",
      cancelled: "Cancelada",
    };
    return (
      taskStatuses[entry.status] ??
      centralStatusLabels[entry.status] ??
      entry.status
    );
  }
  return centralStatusLabels[entry.status] ?? entry.status;
}
