import { describe, expect, it } from "vitest";
import { ConvexError } from "convex/values";
import { operationalSaveErrorMessage } from "./operationalFeedback";
import { bagUnavailableMessage } from "@/convex/catalog/bagContracts";

describe("DEC-347 — erro de salvamento operacional", () => {
  it.each([
    ["client_unauthenticated", "Sessão encerrada. Faça login novamente."],
    ["client_forbidden", "Acesso não autorizado. Confira suas permissões."],
    ["change_conflict", "Pedido alterado. Revise antes de salvar."],
    ["mesas_conflict", "Pedido alterado. Revise antes de salvar."],
    [
      "change_rejected",
      "Alteração recusada. Confira o histórico antes de reenviar.",
    ],
    [
      "change_unavailable",
      "Pedido indisponível para alteração. Atualize a fila.",
    ],
    ["bag_review_required", "Preço atualizado. Revise antes de salvar."],
    ["change_invalid", "Confira os valores antes de salvar."],
    ["change_note_required", "Informe o motivo."],
    [
      "cancellation_responsible_unavailable",
      "Responsável indisponível. Selecione uma pessoa autorizada.",
    ],
    [
      "cancellation_settings_conflict",
      "Configuração atualizada. Revise o responsável antes de salvar.",
    ],
  ])("reconhece %s sem mascarar sua ação", (code, message) => {
    expect(operationalSaveErrorMessage(new ConvexError(code))).toBe(message);
  });

  it.each([
    "bag_unmapped_flavors",
    "bag_option_unavailable",
    "bag_invalid_price",
  ])("trata produto indisponível %s sem publicar dados internos", (code) => {
    expect(operationalSaveErrorMessage(new ConvexError(code))).toBe(
      bagUnavailableMessage,
    );
  });

  it("distingue falha de transporte de uma alteração confirmada", () => {
    expect(operationalSaveErrorMessage(new TypeError("Failed to fetch"))).toBe(
      "Não foi possível confirmar o salvamento. Verifique a conexão e tente novamente.",
    );
  });

  it("não expõe mensagens desconhecidas nem presume erro de conexão", () => {
    const message = "Detalhes internos de uma falha inesperada";
    expect(operationalSaveErrorMessage(new Error(message))).toBe(
      "Não foi possível salvar. Tente novamente.",
    );
    expect(operationalSaveErrorMessage(new ConvexError(message))).toBe(
      "Não foi possível salvar. Tente novamente.",
    );
  });
});
