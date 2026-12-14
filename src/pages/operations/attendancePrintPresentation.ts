import { ConvexError } from "convex/values";
import type { PrintJobState } from "@/convex/operations/attendancePrintContracts";
export const printKindName = {
  conference: "Pedido para conferência",
  payment: "Recibo de pagamento",
  test: "Teste de impressão",
  production: "Produção por posto",
} as const;
export const printStateName: Record<PrintJobState, string> = {
  queued: "Na fila do caixa",
  processing: "Enviando ao caixa",
  sent: "Enviado ao spooler do caixa",
  failed: "Falha no envio",
  uncertain: "Verificar impressão no caixa",
};
export const printMethodName: Record<string, string> = {
  cash: "Dinheiro",
  credit: "Crédito",
  debit: "Débito",
  pix: "Pix",
};
export function printErrorMessage(reason: unknown) {
  const code = reason instanceof ConvexError ? String(reason.data) : "";
  if (
    [
      "client_unauthenticated",
      "client_forbidden",
      "print_station_unauthorized",
    ].includes(code)
  )
    return "Acesso não autorizado. Faça login novamente.";
  if (code === "business_profile_missing")
    return "Preencha os dados em Caixa > Empresa e impressão.";
  if (code === "print_conflict")
    return "O pedido foi atualizado. Confira os dados antes de imprimir.";
  if (code === "print_payment_unavailable")
    return "Selecione um recebimento registrado e sem pendências.";
  if (code === "print_total_conflict")
    return "Os valores precisam ser conferidos pelo caixa.";
  if (code === "print_confirmation_required")
    return "Confira no caixa se o papel saiu antes de tentar novamente.";
  if (code === "print_unavailable")
    return "A impressão não está disponível para este pedido.";
  if (code === "print_production_route")
    return "Confira o posto de preparo cadastrado para os itens.";
  return "Não foi possível confirmar o envio. Tente novamente.";
}
export function printQueuedMessage(station: {
  online: boolean;
  ready: boolean;
}) {
  return station.online && station.ready
    ? "Enviado para impressão no caixa."
    : "Solicitação salva. Aguardando a estação do caixa.";
}
