import { makeFunctionReference, type ApiFromModules } from "convex/server";
import type * as Customer from "@/convex/clients/orderCustomer";
import type * as Credit from "@/convex/clients/credit";
import type * as Receivables from "@/convex/clients/receivables";
import type * as PublicCredit from "@/convex/clients/publicCredit";
import type * as ReceivablePrints from "@/convex/clients/receivablePrints";
import { ConvexError } from "convex/values";
import { hasOperationalRole } from "@/convex/auth/rolePermissions";
import type { OperatorSession } from "@/App";
type FinanceApi = ApiFromModules<{
  "clients/credit": typeof Credit;
  "clients/receivables": typeof Receivables;
  "clients/publicCredit": typeof PublicCredit;
  "clients/receivablePrints": typeof ReceivablePrints;
}>["clients"];
type CreditApi = FinanceApi["credit"];
type ReceivableApi = FinanceApi["receivables"];
type PublicApi = FinanceApi["publicCredit"];
type StatementApi = FinanceApi["receivablePrints"];
export const receivablesGeneralRef = makeFunctionReference<
  "query",
  ReceivableApi["general"]["_args"],
  ReceivableApi["general"]["_returnType"]
>("clients/receivables:general");
export const receivableDetailRef = makeFunctionReference<
  "query",
  ReceivableApi["detail"]["_args"],
  ReceivableApi["detail"]["_returnType"]
>("clients/receivables:detail");
export const receivablePrintPreviewRef = makeFunctionReference<
  "query",
  StatementApi["preview"]["_args"],
  StatementApi["preview"]["_returnType"]
>("clients/receivablePrints:preview");
export const receivablePrintEnqueueRef = makeFunctionReference<
  "mutation",
  StatementApi["enqueue"]["_args"],
  StatementApi["enqueue"]["_returnType"]
>("clients/receivablePrints:enqueue");
export type ClientFinanceScope = {
  credential: string;
  unit: string;
  mode: "atendimento" | "caixa";
};
export function clientReceivableScope(
  credential: string | null,
  operator: OperatorSession | null,
  unit: string,
): ClientFinanceScope | null {
  if (
    !credential ||
    unit !== "matriz" ||
    !operator?.units?.some((allowed) => allowed === unit || allowed === "*")
  )
    return null;
  if (hasOperationalRole(operator, ["gerente", "caixa"], unit))
    return { credential, unit, mode: "caixa" };
  if (hasOperationalRole(operator, ["atendente"], unit))
    return { credential, unit, mode: "atendimento" };
  return null;
}
export const receivableDate = (at: number | null | undefined) =>
  at == null
    ? "Não informada"
    : new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Manaus" }).format(
        at,
      );
export const creditOrderRef = makeFunctionReference<
  "query",
  CreditApi["order"]["_args"],
  CreditApi["order"]["_returnType"]
>("clients/credit:order");
export const creditSettingsRef = makeFunctionReference<
  "query",
  CreditApi["settings"]["_args"],
  CreditApi["settings"]["_returnType"]
>("clients/credit:settings");
export const creditSaveSettingsRef = makeFunctionReference<
  "mutation",
  CreditApi["saveSettings"]["_args"],
  CreditApi["saveSettings"]["_returnType"]
>("clients/credit:saveSettings");
export const creditGrantRef = makeFunctionReference<
  "mutation",
  CreditApi["grant"]["_args"],
  CreditApi["grant"]["_returnType"]
>("clients/credit:grant");
export const creditCloseRef = makeFunctionReference<
  "mutation",
  CreditApi["closeConsumption"]["_args"],
  CreditApi["closeConsumption"]["_returnType"]
>("clients/credit:closeConsumption");
export const creditReviewRef = makeFunctionReference<
  "mutation",
  CreditApi["review"]["_args"],
  CreditApi["review"]["_returnType"]
>("clients/credit:review");
export const receivablesListRef = makeFunctionReference<
  "query",
  ReceivableApi["list"]["_args"],
  ReceivableApi["list"]["_returnType"]
>("clients/receivables:list");
export const receivablesLookupBalanceRef = makeFunctionReference<
  "query",
  ReceivableApi["lookupBalance"]["_args"],
  ReceivableApi["lookupBalance"]["_returnType"]
>("clients/receivables:lookupBalance");
export const receivablesNoticeRef = makeFunctionReference<
  "query",
  ReceivableApi["notice"]["_args"],
  ReceivableApi["notice"]["_returnType"]
>("clients/receivables:notice");
export const receivablesReceiveRef = makeFunctionReference<
  "mutation",
  ReceivableApi["receive"]["_args"],
  ReceivableApi["receive"]["_returnType"]
>("clients/receivables:receive");
export const clientOrderHistoryRef = makeFunctionReference<
  "query",
  ReceivableApi["orderHistory"]["_args"],
  ReceivableApi["orderHistory"]["_returnType"]
>("clients/receivables:orderHistory");
export const publicCreditDetailRef = makeFunctionReference<
  "query",
  PublicApi["detail"]["_args"],
  PublicApi["detail"]["_returnType"]
>("clients/publicCredit:detail");
export const publicCreditSaveRef = makeFunctionReference<
  "mutation",
  PublicApi["save"]["_args"],
  PublicApi["save"]["_returnType"]
>("clients/publicCredit:save");
export const publicCreditInvoiceRef = makeFunctionReference<
  "mutation",
  PublicApi["invoice"]["_args"],
  PublicApi["invoice"]["_returnType"]
>("clients/publicCredit:invoice");
export function clientFinanceError(error: unknown) {
  const code = error instanceof ConvexError ? String(error.data) : "";
  const messages: Record<string, string> = {
    client_forbidden: "Seu acesso não permite esta operação.",
    receivable_invalid_period: "Confira as datas inicial e final do período.",
    credit_client_required:
      "Selecione ou cadastre o cliente para vender a prazo.",
    credit_conflict:
      "As condições ou o pedido mudaram. Revise antes de salvar.",
    credit_order_changed:
      "Revise a condição de prazo após a alteração dos itens.",
    credit_interest_account_required:
      "O gerente precisa escolher uma conta de receita ativa para os juros.",
    credit_contract_limit:
      "O valor ultrapassa o saldo do contrato. Revise as entregas e o limite.",
    credit_contract_unavailable:
      "O contrato não está disponível para este cliente ou período.",
    credit_invalid_invoice:
      "Confira a referência, as datas e as entregas do faturamento.",
    credit_invoice_delivery_conflict:
      "Uma entrega mudou ou ainda não foi concluída nesse mês. Revise a seleção.",
    credit_invoice_duplicate: "Uma entrega selecionada já foi faturada.",
    receivable_conflict:
      "As contas foram atualizadas. Confira os saldos antes de registrar.",
    receivable_distribution_required:
      "Distribua todo o valor do pagamento antes de registrar.",
    receivable_partial_reason_required:
      "Informe o que ficou combinado para o pagamento parcial.",
    receivable_invalid_payment:
      "Confira os valores, o troco e a forma de pagamento.",
    receivable_table_split_review_required:
      "Esta comanda tem uma divisão por participantes. Revise a divisão no pagamento da mesa.",
  };
  return (
    messages[code] ??
    "Não foi possível confirmar a operação. Confira os dados e tente novamente."
  );
}
type CustomerApi = ApiFromModules<{
  "clients/orderCustomer": typeof Customer;
}>["clients"]["orderCustomer"];
export const customerContextRef = makeFunctionReference<
  "query",
  CustomerApi["context"]["_args"],
  CustomerApi["context"]["_returnType"]
>("clients/orderCustomer:context");
export const customerLinkRef = makeFunctionReference<
  "mutation",
  CustomerApi["link"]["_args"],
  CustomerApi["link"]["_returnType"]
>("clients/orderCustomer:link");
