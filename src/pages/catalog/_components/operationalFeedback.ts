import { ConvexError } from "convex/values";
import { bagUnavailableMessage } from "@/convex/catalog/bagContracts";

/** Return actionable copy without exposing the transport or server error text. */
export function operationalSaveErrorMessage(error: unknown): string {
  const code =
    error instanceof ConvexError
      ? String(error.data)
      : error instanceof Error
        ? error.message
        : "";
  const messages: Record<string, string> = {
    encomenda_invalid: "Confira o prazo e as especificações da encomenda.",
    encomenda_conflict: "Encomenda atualizada. Revise antes de continuar.",
    encomenda_invalid_photo:
      "Escolha uma imagem JPG, PNG ou WebP de até 10 MB.",
    encomenda_photo_limit: "Limite de cinco referências por encomenda.",
    change_conflict: "Pedido alterado. Revise antes de salvar.",
    mesas_conflict: "Pedido alterado. Revise antes de salvar.",
    client_unauthenticated: "Sessão encerrada. Faça login novamente.",
    client_forbidden: "Acesso não autorizado. Confira suas permissões.",
    change_rejected:
      "Alteração recusada. Confira o histórico antes de reenviar.",
    change_invalid: "Confira os valores antes de salvar.",
    change_note_required: "Informe o motivo.",
    cancellation_responsible_unavailable:
      "Responsável indisponível. Selecione uma pessoa autorizada.",
    cancellation_settings_conflict:
      "Configuração atualizada. Revise o responsável antes de salvar.",
    client_reason_required: "Informe o motivo.",
    change_unavailable: "Pedido indisponível para alteração. Atualize a fila.",
    client_unavailable: "Pedido indisponível para alteração. Atualize a fila.",
    mesas_registered:
      "Rodada já registrada. Adicione o consumo na próxima rodada.",
    mesas_closed: "Comanda fechada para alterações.",
    mesas_route: "Setor de preparo pendente. Solicite revisão ao gerente.",
    bag_review_required: "Preço atualizado. Revise antes de salvar.",
    mesas_price: "Preço indisponível. Confira o produto.",
    client_operation_pending: "Aguarde a operação em andamento.",
    operation_result_unconfirmed:
      "Não foi possível confirmar o salvamento. Tente novamente.",
  };
  if (messages[code]) return messages[code];
  if (code.startsWith("bag_")) return bagUnavailableMessage;
  if (
    !(error instanceof ConvexError) &&
    /^(?:failed to fetch|networkerror.*|load failed|offline|network request failed)$/i.test(
      code,
    )
  )
    return "Não foi possível confirmar o salvamento. Verifique a conexão e tente novamente.";
  return "Não foi possível salvar. Tente novamente.";
}

export const operationalSavedMessage = "Alteração salva.";
